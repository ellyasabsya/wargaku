<?php
namespace App\Http\Controllers\Api;
use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class DuesController extends Controller
{
    private function t(Request $r, string $table) {
        abort_unless($r->user()->tenant_id, 403);
        return DB::table($table)->where('tenant_id', $r->user()->tenant_id);
    }
    private function homes(Request $r) {
        $skip = $this->t($r, 'due_exemptions')->get()->groupBy('household_id');
        return $this->t($r, 'households')->orderBy('address')->get(['id', 'head_name', 'address', 'house_no', 'collect_note'])->sortBy(fn ($h) => $h->house_no ?: '~', SORT_NATURAL | SORT_FLAG_CASE)->values()
            ->map(fn ($h) => ['id' => $h->id, 'name' => $h->head_name, 'address' => $h->address, 'house_no' => $h->house_no, 'note' => $h->collect_note,
                'skip' => $skip->get($h->id, collect())->pluck('due_type_id')->values()]);
    }
    public function setup(Request $r) {
        return response()->json(['types' => $this->t($r, 'due_types')->orderBy('id')->get(), 'houses' => $this->homes($r), 'bank' => $this->t($r, 'dues_banks')->first()]);
    }
    public function saveType(Request $r, ?int $id = null) {
        $d = $r->validate(['name' => 'required|string|max:60', 'amount' => 'required|integer|min:1|max:100000000', 'is_active' => 'required|boolean']);
        if ($id) {
            abort_unless($this->t($r, 'due_types')->where('id', $id)->exists(), 404);
            $this->t($r, 'due_types')->where('id', $id)->update($d + ['updated_at' => now()]);
        } else {
            abort_unless($r->user()->tenant_id, 403);
            DB::table('due_types')->insert($d + ['tenant_id' => $r->user()->tenant_id, 'created_at' => now(), 'updated_at' => now()]);
        }
        return response()->json(['ok' => true]);
    }
    public function deleteType(Request $r, int $id) {
        abort_unless($this->t($r, 'due_types')->where('id', $id)->exists(), 404);
        abort_if($this->t($r, 'cash_entries')->where('due_type_id', $id)->exists(), 409,
            'Iuran ini sudah punya riwayat pembayaran. Hilangkan centang Aktif saja.');
        $this->t($r, 'due_exemptions')->where('due_type_id', $id)->delete();
        $this->t($r, 'due_types')->where('id', $id)->delete();
        return response()->json(['ok' => true]);
    }
    public function saveNote(Request $r, int $id) {
        $d = $r->validate(['house_no' => 'sometimes|nullable|string|max:20', 'note' => 'sometimes|nullable|string|max:150']);
        abort_unless($this->t($r, 'households')->where('id', $id)->exists(), 404);
        $set = [];
        if (array_key_exists('house_no', $d)) $set['house_no'] = $d['house_no'];
        if (array_key_exists('note', $d)) $set['collect_note'] = $d['note'];
        if ($set) $this->t($r, 'households')->where('id', $id)->update($set);
        return response()->json(['ok' => true]);
    }
    public function saveBank(Request $r) {
        $d = $r->validate(['bank_name' => 'required|string|max:60', 'account_no' => 'required|string|max:40', 'holder' => 'required|string|max:80']);
        abort_unless($r->user()->tenant_id, 403);
        DB::table('dues_banks')->updateOrInsert(['tenant_id' => $r->user()->tenant_id], $d);
        return response()->json(['ok' => true]);
    }
    public function toggle(Request $r, int $id) {
        $d = $r->validate(['due_type_id' => 'required|integer', 'join' => 'required|boolean']);
        abort_unless($this->t($r, 'households')->where('id', $id)->exists() && $this->t($r, 'due_types')->where('id', $d['due_type_id'])->exists(), 404);
        $key = ['household_id' => $id, 'due_type_id' => $d['due_type_id']];
        $d['join'] ? $this->t($r, 'due_exemptions')->where($key)->delete()
            : DB::table('due_exemptions')->updateOrInsert($key, ['tenant_id' => $r->user()->tenant_id]);
        return response()->json(['ok' => true]);
    }
    public function houses(Request $r) {
        $period = $r->validate(['period' => 'required|date_format:Y-m'])['period'];
        $types = $this->t($r, 'due_types')->where('is_active', true)->orderBy('id')->get();
        $paid = $this->t($r, 'cash_entries')->where('period', $period)->whereNull('voided_at')->get()
            ->keyBy(fn ($e) => $e->household_id . '-' . $e->due_type_id);
        return response()->json($this->homes($r)->map(fn ($h) => $h + ['items' => $types
            ->reject(fn ($t) => $h['skip']->contains($t->id))
            ->map(function ($t) use ($paid, $h) {
                $e = $paid->get($h['id'] . '-' . $t->id);
                return ['type_id' => $t->id, 'name' => $t->name, 'amount' => (int) ($e->amount ?? $t->amount), 'entry_id' => $e->id ?? null];
            })->values()]));
    }
    public function collect(Request $r) {
        $d = $r->validate(['household_id' => 'required|integer', 'type_ids' => 'required|array|min:1', 'type_ids.*' => 'integer|distinct',
            'period' => 'required|date_format:Y-m', 'date' => 'required|date_format:Y-m-d', 'collector' => 'required|string|max:80', 'method' => 'required|in:tunai,transfer']);
        return DB::transaction(function () use ($r, $d) {
            $h = $this->t($r, 'households')->where('id', $d['household_id'])->lockForUpdate()->first();
            abort_unless($h, 404, 'Rumah tidak ditemukan.');
            $types = $this->t($r, 'due_types')->where('is_active', true)->whereIn('id', $d['type_ids'])
                ->whereNotIn('id', $this->t($r, 'due_exemptions')->where('household_id', $h->id)->pluck('due_type_id'))->get();
            abort_unless($types->count() === count($d['type_ids']), 422, 'Pengaturan iuran berubah. Muat ulang halaman.');
            abort_if($this->t($r, 'cash_entries')->where('household_id', $h->id)->where('period', $d['period'])
                ->whereIn('due_type_id', $d['type_ids'])->whereNull('voided_at')->exists(), 409, 'Sudah tercatat dibayar.');
            foreach ($types as $t) {
                DB::table('cash_entries')->insert([
                    'tenant_id' => $r->user()->tenant_id, 'type' => 'in', 'amount' => $t->amount,
                    'note' => "{$t->name} {$d['period']} - {$h->head_name}", 'date' => $d['date'], 'household_id' => $h->id,
                    'period' => $d['period'], 'due_type_id' => $t->id, 'collector' => $d['collector'], 'method' => $d['method'],
                    'created_by' => $r->user()->id, 'created_at' => now(), 'updated_at' => now(),
                ]);
            }
            return response()->json(['ok' => true], 201);
        });
    }
}
