<?php
namespace App\Http\Controllers\Api;
use App\Http\Controllers\Controller;
use Carbon\Carbon;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class ReportController extends Controller
{
    private function range(Request $r): array {
        abort_unless($r->user()->tenant_id, 403);
        $d = $r->validate(['from' => 'required|date_format:Y-m', 'to' => 'required|date_format:Y-m|after_or_equal:from']);
        $a = Carbon::createFromFormat('Y-m-d', $d['from'] . '-01')->startOfDay();
        $b = Carbon::createFromFormat('Y-m-d', $d['to'] . '-01')->endOfMonth();
        abort_if($a->diffInMonths($b) > 24, 422, 'Rentang waktu maksimal 24 bulan.');
        return [$a, $b];
    }

    public function ledger(Request $r) {
        [$a, $b] = $this->range($r);
        $tid = $r->user()->tenant_id;
        $q = fn () => DB::table('cash_entries')->where('tenant_id', $tid);
        $from = $a->toDateString();
        $sg = "CASE WHEN type = 'in' THEN amount ELSE -amount END";

        $opening = (int) $q()->whereNull('voided_at')->where('date', '<', $from)->sum(DB::raw($sg));
        $fundOpen = $q()->whereNull('voided_at')->where('date', '<', $from)->groupBy('due_type_id')
            ->selectRaw("due_type_id, SUM($sg) AS s")->get()
            ->mapWithKeys(fn ($x) => [(int) $x->due_type_id => (int) $x->s])->all();

        $nos = []; $n = ['in' => 0, 'out' => 0];
        foreach ($q()->orderBy('id')->get(['id', 'type']) as $e) {
            $nos[$e->id] = ($e->type === 'in' ? 'BKM-' : 'BKK-') . str_pad((string) ++$n[$e->type], 4, '0', STR_PAD_LEFT);
        }

        $saldo = $opening; $in = 0; $out = 0; $byFund = []; $byMethod = [];
        $rows = $q()->whereBetween('date', [$from, $b->toDateString()])->orderBy('date')->orderBy('id')->get();
        foreach ($rows as $e) {
            $e->no_bukti = $nos[$e->id] ?? '';
            $amt = (int) $e->amount;
            if ($e->voided_at) { $e->saldo = null; continue; }
            $saldo += $e->type === 'in' ? $amt : -$amt;
            $e->saldo = $saldo;
            $e->type === 'in' ? $in += $amt : $out += $amt;
            $k = (int) $e->due_type_id;
            $byFund[$k] ??= ['in' => 0, 'out' => 0];
            $byFund[$k][$e->type] += $amt;
            $m = $e->method ?: 'tunai';
            $byMethod[$m] ??= ['in' => 0, 'out' => 0];
            $byMethod[$m][$e->type] += $amt;
        }

        $names = DB::table('due_types')->where('tenant_id', $tid)->pluck('name', 'id')->all();
        $ids = array_unique(array_merge(array_keys($names), array_keys($byFund), array_keys($fundOpen)));
        $funds = [];
        foreach ($ids as $id) {
            $o = $fundOpen[$id] ?? 0; $i = $byFund[$id]['in'] ?? 0; $u = $byFund[$id]['out'] ?? 0;
            if ($id === 0 && ! $o && ! $i && ! $u) continue;
            $funds[] = ['id' => $id, 'name' => $id === 0 ? 'Lain-lain' : $names[$id], 'opening' => $o, 'in' => $i, 'out' => $u, 'closing' => $o + $i - $u];
        }

        return response()->json(['opening' => $opening, 'in' => $in, 'out' => $out, 'closing' => $opening + $in - $out,
            'entries' => $rows, 'funds' => $funds, 'methods' => $byMethod]);
    }

    public function dues(Request $r) {
        [$a, $b] = $this->range($r);
        $cur = now('Asia/Jakarta')->format('Y-m');
        $months = [];
        for ($m = $a->copy(); $m <= $b; $m->addMonth()) {
            if ($m->format('Y-m') <= $cur) $months[] = $m->format('Y-m');
        }

        $rows = []; $types = [];
        foreach ($months as $p) {
            $req = Request::create('/', 'GET', ['period' => $p]);
            $req->setUserResolver(fn () => $r->user());
            $houses = collect(app(DuesController::class)->houses($req)->getData(true));
            foreach ($houses as $h) {
                $id = $h['id'];
                $rows[$id] ??= ['id' => $id, 'house_no' => $h['house_no'] ?? null, 'name' => $h['name'] ?? '', 'address' => $h['address'] ?? '', 'months' => []];
                $due = 0; $paid = 0;
                foreach ($h['items'] ?? [] as $i) {
                    $amt = (int) $i['amount'];
                    $due += $amt;
                    $types[$i['name']] ??= ['name' => $i['name'], 'due' => 0, 'paid' => 0];
                    $types[$i['name']]['due'] += $amt;
                    if (! empty($i['entry_id'])) { $paid += $amt; $types[$i['name']]['paid'] += $amt; }
                }
                $rows[$id]['months'][$p] = ['due' => $due, 'paid' => $paid];
            }
        }

        $out = []; $tDue = 0; $tPaid = 0;
        foreach ($rows as $row) {
            $row['due'] = array_sum(array_column($row['months'], 'due'));
            $row['paid'] = array_sum(array_column($row['months'], 'paid'));
            if (! $row['due']) continue;
            $tDue += $row['due']; $tPaid += $row['paid'];
            $out[] = $row;
        }
        usort($out, fn ($x, $y) => strnatcasecmp(($x['house_no'] ?: '~') . $x['name'], ($y['house_no'] ?: '~') . $y['name']));

        return response()->json(['months' => $months, 'rows' => $out, 'types' => array_values($types),
            'total_due' => $tDue, 'total_paid' => $tPaid, 'arrears' => $tDue - $tPaid,
            'percent' => $tDue ? round($tPaid / $tDue * 100) : 0]);
    }
}
