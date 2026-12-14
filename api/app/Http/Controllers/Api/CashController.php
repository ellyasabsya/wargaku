<?php
namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;

class CashController extends Controller
{
    private function q(Request $r) {
        abort_unless($r->user()->tenant_id, 403);
        return DB::table('cash_entries')->where('tenant_id', $r->user()->tenant_id);
    }

    private function add(Request $r, array $d) {
        return DB::table('cash_entries')->insertGetId($d + [
            'tenant_id' => $r->user()->tenant_id, 'created_by' => $r->user()->id,
            'created_at' => now(), 'updated_at' => now(),
        ]);
    }

    public function index(Request $r) {
        $m = $r->validate(['month' => 'required|date_format:Y-m'])['month'];
        $start = Carbon::parse($m . '-01');
        $range = [$start->toDateString(), $start->copy()->endOfMonth()->toDateString()];
        $sum = fn ($q, $type) => (int) $q->whereNull('voided_at')->where('type', $type)->sum('amount');
        $all = $this->q($r)->whereNull('voided_at')->get(['type', 'amount', 'date', 'due_type_id', 'method']);
        $month = $all->whereBetween('date', $range);
        $total = fn ($c, $type) => (int) $c->where('type', $type)->sum('amount');
        $fund = function ($id, $name, $active) use ($all, $month, $total) {
            $a = $all->where('due_type_id', $id); $b = $month->where('due_type_id', $id);
            return ['id' => $id, 'name' => $name, 'active' => (bool) $active,
                'balance' => $total($a, 'in') - $total($a, 'out'), 'in' => $total($b, 'in'), 'out' => $total($b, 'out')];
        };
        $funds = DB::table('due_types')->where('tenant_id', $r->user()->tenant_id)->orderBy('id')->get()
            ->map(fn ($t) => $fund($t->id, $t->name, $t->is_active))->push($fund(null, 'Lainnya', false))
            ->filter(fn ($f) => $f['active'] || $f['balance'] || $f['in'] || $f['out'])->values();
        $nos = []; $n = ['in' => 0, 'out' => 0];
        foreach ($this->q($r)->orderBy('id')->get(['id', 'type']) as $e) {
            $nos[$e->id] = ($e->type === 'in' ? 'BKM-' : 'BKK-') . str_pad((string) ++$n[$e->type], 4, '0', STR_PAD_LEFT);
        }
        return response()->json([
            'opening' => $sum($this->q($r)->where('date', '<', $range[0]), 'in') - $sum($this->q($r)->where('date', '<', $range[0]), 'out'),
            'balance' => $sum($this->q($r), 'in') - $sum($this->q($r), 'out'),
            'in' => $sum($this->q($r)->whereBetween('date', $range), 'in'),
            'out' => $sum($this->q($r)->whereBetween('date', $range), 'out'),
            'funds' => $funds, 'transfer_in' => $total($month->where('method', 'transfer'), 'in'),
            'entries' => $this->q($r)->whereBetween('date', $range)->orderByDesc('date')->orderByDesc('id')->get()->map(function ($e) use ($nos) { $e->no_bukti = $nos[$e->id]; return $e; }),
        ]);
    }

    public function store(Request $r) {
        abort_unless($r->user()->tenant_id, 403);
        $d = $r->validate([
            'type' => 'required|in:in,out', 'amount' => 'required|integer|min:1|max:1000000000',
            'note' => 'required|string|max:200', 'date' => 'required|date_format:Y-m-d',
            'due_type_id' => 'nullable|integer', 'method' => 'required|in:tunai,transfer',
        ]);
        abort_if(! empty($d['due_type_id']) && ! DB::table('due_types')->where('tenant_id', $r->user()->tenant_id)->where('id', $d['due_type_id'])->exists(), 422, 'Dana tidak ditemukan.');
        return response()->json(['id' => $this->add($r, $d)], 201);
    }

    public function void(Request $r, int $id) {
        $d = $r->validate(['reason' => 'required|string|max:200']);
        $n = $this->q($r)->where('id', $id)->whereNull('voided_at')
            ->update(['voided_at' => now(), 'void_reason' => $d['reason'], 'updated_at' => now()]);
        abort_unless($n, 404, 'Catatan tidak ditemukan.');
        return response()->json(['ok' => true]);
    }

    public function houses(Request $r) {
        $period = $r->validate(['period' => 'required|date_format:Y-m'])['period'];
        $paid = $this->q($r)->where('period', $period)->whereNull('voided_at')->get()->keyBy('household_id');
        return response()->json(DB::table('households')->where('tenant_id', $r->user()->tenant_id)
            ->orderBy('address')->get(['id', 'head_name', 'address'])
            ->map(fn ($h) => ['id' => $h->id, 'name' => $h->head_name, 'address' => $h->address, 'entry_id' => $paid->get($h->id)?->id]));
    }

    public function collect(Request $r) {
        $d = $r->validate([
            'household_id' => 'required|integer', 'amount' => 'required|integer|min:1|max:100000000',
            'date' => 'required|date_format:Y-m-d', 'collector' => 'required|string|max:80',
        ]);
        return DB::transaction(function () use ($r, $d) {
            $h = DB::table('households')->where('tenant_id', $r->user()->tenant_id)
                ->where('id', $d['household_id'])->lockForUpdate()->first();
            abort_unless($h, 404, 'Rumah tidak ditemukan.');
            $period = substr($d['date'], 0, 7);
            abort_if($this->q($r)->where('household_id', $h->id)->where('period', $period)->whereNull('voided_at')->exists(),
                409, 'Rumah ini sudah tercatat bayar bulan ini.');
            $id = $this->add($r, $d + ['type' => 'in', 'period' => $period, 'note' => 'Iuran ' . $period . ' - ' . $h->head_name]);
            return response()->json(['id' => $id], 201);
        });
    }
}
