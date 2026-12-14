<?php
namespace App\Http\Controllers\Api;
use App\Http\Controllers\Controller;
use App\Models\Tenant;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

class TransferController extends Controller
{
    private function claims(Request $r) {
        abort_unless($r->user()->tenant_id, 403);
        return DB::table('transfer_claims')->where('tenant_id', $r->user()->tenant_id);
    }
    public function index(Request $r) {
        $list = $this->claims($r)->where('status', 'menunggu')->orderBy('id')->get()->map(function ($c) {
            $h = DB::table('households')->find($c->household_id);
            return ['id' => $c->id, 'house' => trim(($h->house_no ?? '') . ' ' . ($h->head_name ?? '')), 'period' => $c->period,
                'date' => $c->date, 'total' => $c->total, 'items' => json_decode($c->items)];
        });
        $id = $r->user()->tenant_id;
        $token = DB::table('transfer_links')->where('tenant_id', $id)->value('token');
        if (! $token) DB::table('transfer_links')->insert(['tenant_id' => $id, 'token' => $token = Str::random(48)]);
        return response()->json(['token' => $token, 'claims' => $list]);
    }
    public function renew(Request $r) {
        abort_unless($r->user()->tenant_id, 403);
        DB::table('transfer_links')->where('tenant_id', $r->user()->tenant_id)->update(['token' => Str::random(48)]);
        return response()->json(['ok' => true]);
    }
    public function proof(Request $r, int $id) {
        $c = $this->claims($r)->where('id', $id)->first();
        abort_unless($c && Storage::disk('local')->exists($c->proof), 404);
        return Storage::disk('local')->response($c->proof);
    }
    public function decide(Request $r, int $id) {
        $ok = $r->validate(['approve' => 'required|boolean'])['approve'];
        return DB::transaction(function () use ($r, $id, $ok) {
            $c = $this->claims($r)->where('id', $id)->where('status', 'menunggu')->lockForUpdate()->first();
            abort_unless($c, 404, 'Sudah diproses.');
            if ($ok) {
                $h = DB::table('households')->where('id', $c->household_id)->lockForUpdate()->first();
                foreach (json_decode($c->items) as $i) {
                    abort_if(DB::table('cash_entries')->where('household_id', $c->household_id)->where('period', $c->period)
                        ->where('due_type_id', $i->type_id)->whereNull('voided_at')->exists(), 409, $i->name . ' sudah tercatat. Tolak bukti ini.');
                    DB::table('cash_entries')->insert(['tenant_id' => $c->tenant_id, 'type' => 'in', 'amount' => $i->amount,
                        'note' => "{$i->name} {$c->period} - {$h->head_name}", 'date' => $c->date, 'household_id' => $c->household_id,
                        'period' => $c->period, 'due_type_id' => $i->type_id, 'method' => 'transfer',
                        'created_by' => $r->user()->id, 'created_at' => now(), 'updated_at' => now()]);
                }
            }
            $this->claims($r)->where('id', $id)->update(['status' => $ok ? 'disetujui' : 'ditolak', 'updated_at' => now()]);
            return response()->json(['ok' => true]);
        });
    }

    // Publik: hak akses hanya dari token tautan.
    private function open(Request $r, string $token) {
        $id = DB::table('transfer_links')->where('token', $token)->value('tenant_id');
        $t = $id ? Tenant::find($id) : null;
        abort_if($t && \App\Models\Subscription::tenantExpired($t->id), 404, 'Layanan RT ini sedang tidak aktif. Hubungi pengurus RT.');
        abort_unless($t && $t->status === 'active' && isset(app(\App\Services\EntitlementService::class)->forTenant($t->id)['keuangan']), 404, 'Tautan tidak berlaku.');
        $actor = (object) ['tenant_id' => $t->id, 'id' => 0];
        $r->setUserResolver(fn () => $actor);
        return $t;
    }
    private function house(Request $r): array {
        $no = mb_strtolower(trim($r->validate(['house_no' => 'required|string|max:20'])['house_no']));
        $found = collect(app(DuesController::class)->houses($r)->getData(true))
            ->filter(fn ($h) => mb_strtolower(trim((string) $h['house_no'])) === $no)->values();
        abort_unless($found->count() === 1, 404, 'Nomor rumah tidak ditemukan. Hubungi pengurus.');
        return $found[0];
    }
    public function info(Request $r, string $token) {
        $t = $this->open($r, $token);
        return response()->json(['tenant' => $t->name, 'bank' => DB::table('dues_banks')->where('tenant_id', $t->id)->first()]);
    }
    public function check(Request $r, string $token) {
        $this->open($r, $token);
        $h = $this->house($r);
        $name = collect(explode(' ', $h['name']))->map(fn ($w) => mb_substr($w, 0, 1) . '***')->implode(' ');
        return response()->json(['name' => $name, 'items' => collect($h['items'])->whereNull('entry_id')->values()]);
    }
    public function submit(Request $r, string $token) {
        $t = $this->open($r, $token);
        $d = $r->validate(['period' => 'required|date_format:Y-m', 'type_ids' => 'required|array|min:1',
            'date' => 'required|date_format:Y-m-d|before_or_equal:' . now('Asia/Jakarta')->toDateString(),
            'proof' => 'required|file|mimes:jpg,jpeg,png,pdf|max:4096']);
        $h = $this->house($r);
        $items = collect($h['items'])->whereNull('entry_id')->whereIn('type_id', $d['type_ids'])->values();
        abort_if($items->isEmpty(), 422, 'Iuran sudah lunas.');
        abort_if(DB::table('transfer_claims')->where('household_id', $h['id'])->where('period', $d['period'])->where('status', 'menunggu')->exists(), 409, 'Bukti bulan ini sedang diperiksa pengurus.');
        DB::table('transfer_claims')->insert(['tenant_id' => $t->id, 'household_id' => $h['id'], 'period' => $d['period'], 'date' => $d['date'],
            'items' => $items->toJson(), 'total' => $items->sum('amount'), 'proof' => $r->file('proof')->store('transfer/' . $t->id, 'local'),
            'created_at' => now(), 'updated_at' => now()]);
        return response()->json(['ok' => true], 201);
    }
}
