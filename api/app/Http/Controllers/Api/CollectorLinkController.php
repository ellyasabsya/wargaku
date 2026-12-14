<?php
namespace App\Http\Controllers\Api;
use App\Http\Controllers\Controller;
use App\Models\Tenant;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class CollectorLinkController extends Controller
{
    private function mine(Request $r) {
        abort_unless($r->user()->tenant_id, 403);
        return DB::table('collector_links')->where('tenant_id', $r->user()->tenant_id)->whereNull('revoked_at');
    }
    public function index(Request $r) { return response()->json($this->mine($r)->orderBy('id')->get(['id', 'name', 'token'])); }
    public function store(Request $r) {
        $d = $r->validate(['name' => 'required|string|max:80']);
        abort_unless($r->user()->tenant_id, 403);
        DB::table('collector_links')->insert($d + ['tenant_id' => $r->user()->tenant_id, 'token' => Str::random(48),
            'created_by' => $r->user()->id, 'created_at' => now(), 'updated_at' => now()]);
        return response()->json(['ok' => true], 201);
    }
    public function revoke(Request $r, int $id) {
        $this->mine($r)->where('id', $id)->update(['revoked_at' => now()]);
        return response()->json(['ok' => true]);
    }

    // Bagian publik: hak akses hanya dari token link.
    private function link(Request $r, string $token) {
        $l = DB::table('collector_links')->where('token', $token)->whereNull('revoked_at')->first();
        $tenant = $l ? Tenant::find($l->tenant_id) : null;
        abort_if($tenant && \App\Models\Subscription::tenantExpired($tenant->id), 404, 'Layanan RT ini sedang tidak aktif. Hubungi pengurus RT.');
        abort_unless($tenant && $tenant->status === 'active'
            && isset(app(\App\Services\EntitlementService::class)->forTenant($tenant->id)['keuangan']), 404, 'Link tidak berlaku. Hubungi pengurus RT.');
        $actor = (object) ['tenant_id' => $l->tenant_id, 'id' => $l->created_by];
        $r->setUserResolver(fn () => $actor);
        return [$l, $tenant];
    }
    private function today(): string { return now('Asia/Jakarta')->toDateString(); }
    private function own(object $l) {
        return DB::table('cash_entries')->where('collector_link_id', $l->id)->whereDate('date', $this->today())->whereNull('voided_at');
    }
    public function show(Request $r, string $token) {
        [$l, $tenant] = $this->link($r, $token);
        $own = $this->own($l)->pluck('id')->all();
        $houses = collect(app(DuesController::class)->houses($r)->getData(true))->map(function ($h) use ($own) {
            unset($h['skip']);
            $h['items'] = array_map(fn ($i) => $i + ['can_cancel' => in_array($i['entry_id'], $own)], $h['items']);
            return $h;
        });
        return response()->json(['tenant' => $tenant->name, 'rt' => $tenant->rt_number, 'rw' => $tenant->rw_number,
            'collector' => $l->name, 'houses' => $houses, 'bank' => DB::table('dues_banks')->where('tenant_id', $l->tenant_id)->first()])->header('Cache-Control', 'no-store');
    }
    public function pay(Request $r, string $token) {
        [$l] = $this->link($r, $token);
        $r->merge(['collector' => $l->name, 'date' => $this->today()]);
        return DB::transaction(function () use ($r, $l) {
            $res = app(DuesController::class)->collect($r);
            DB::table('cash_entries')->where('tenant_id', $l->tenant_id)->where('household_id', $r->input('household_id'))
                ->where('period', $r->input('period'))->whereIn('due_type_id', $r->input('type_ids'))
                ->whereNull('voided_at')->update(['collector_link_id' => $l->id]);
            return $res;
        });
    }
    public function cancel(Request $r, string $token, int $id) {
        [$l] = $this->link($r, $token);
        $n = $this->own($l)->where('id', $id)->update(['voided_at' => now(), 'void_reason' => 'Salah ketuk (' . $l->name . ')']);
        abort_unless($n, 403, 'Tidak bisa dibatalkan. Hubungi pengurus.');
        return response()->json(['ok' => true]);
    }
    public function note(Request $r, string $token, int $id) {
        [$l] = $this->link($r, $token);
        $d = $r->validate(['note' => 'nullable|string|max:150']);
        DB::table('households')->where('tenant_id', $l->tenant_id)->where('id', $id)->update(['collect_note' => $d['note'] ?? null]);
        return response()->json(['ok' => true]);
    }
}
