<?php

namespace App\Http\Controllers\Api\Kas;

use App\Http\Controllers\Controller;
use App\Models\CashExpense;
use App\Services\Kas\CashAudit;
use App\Services\Kas\Conflict;
use App\Support\CashPeriod;
use App\Support\CashPresenter;
use Illuminate\Http\Request;
use Illuminate\Support\Arr;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Storage;

class ExpenseController extends Controller
{
    public function index(Request $request)
    {
        $v = $request->validate([
            'period' => ['nullable', 'regex:/^\d{4}-(0[1-9]|1[0-2])$/'],
            'category' => ['nullable', 'string', 'max:50'],
            'status' => ['nullable', 'in:valid,void'],
            'per_page' => ['nullable', 'integer', 'min:5', 'max:50'],
        ]);

        $q = CashExpense::query();

        if (! empty($v['period'])) {
            [$y, $m] = CashPeriod::parse($v['period']);
            $q->whereBetween('spent_on', [
                sprintf('%04d-%02d-01', $y, $m),
                Carbon::create($y, $m, 1)->endOfMonth()->toDateString(),
            ]);
        }
        if (! empty($v['category'])) {
            $q->where('category', $v['category']);
        }
        if (($v['status'] ?? null) === 'valid') {
            $q->whereNull('voided_at');
        } elseif (($v['status'] ?? null) === 'void') {
            $q->whereNotNull('voided_at');
        }

        $validTotal = (int) (clone $q)->whereNull('voided_at')->sum('amount');

        $page = $q->with('recorder:id,name')
            ->orderByDesc('spent_on')->orderByDesc('id')
            ->paginate((int) ($v['per_page'] ?? 20));

        return response()->json([
            'data' => $page->getCollection()->map(fn (CashExpense $e) => $this->row($e))->values(),
            'meta' => CashPresenter::meta($page),
            'summary' => ['valid_total' => $validTotal],
        ]);
    }

    public function store(Request $request)
    {
        $data = $request->validate([
            'amount' => ['required', 'integer', 'min:1', 'max:1000000000'],
            'category' => ['required', 'string', 'max:50'],
            'spent_on' => ['required', 'date_format:Y-m-d', function ($attr, $value, $fail) {
                if ($value > now()->toDateString()) {
                    $fail('Tanggal pengeluaran tidak boleh di masa depan.');
                }
            }],
            'description' => ['nullable', 'string', 'max:500'],
            'proof' => ['nullable', 'file', 'mimes:jpg,jpeg,png,pdf', 'max:2048'],
        ]);

        $user = $request->user();
        $proofPath = $request->hasFile('proof')
            ? $request->file('proof')->store('kas-proofs/' . $user->tenant_id, 'local')
            : null;

        $expense = CashExpense::create(Arr::except($data, ['proof']) + [
            'recorded_by' => $user->id,
            'proof_path' => $proofPath,
        ]);

        CashAudit::log($user, 'expense.created', $expense, [
            'amount' => $expense->amount,
            'category' => $expense->category,
        ]);

        return response()->json($this->row($expense->load('recorder:id,name')), 201);
    }

    public function proof(int $expense)
    {
        $e = CashExpense::findOrFail($expense);
        abort_unless($e->proof_path && Storage::disk('local')->exists($e->proof_path), 404);

        return Storage::disk('local')->response($e->proof_path);
    }

    public function void(Request $request, int $expense)
    {
        $data = $request->validate(['reason' => ['required', 'string', 'min:3', 'max:255']]);

        $e = CashExpense::findOrFail($expense);
        if ($e->voided_at) {
            Conflict::raise('Pengeluaran ini sudah dibatalkan.');
        }

        $e->update([
            'voided_at' => now(),
            'voided_by' => $request->user()->id,
            'void_reason' => $data['reason'],
        ]);

        CashAudit::log($request->user(), 'expense.voided', $e, [
            'amount' => $e->amount,
            'reason' => $data['reason'],
        ]);

        return response()->json($this->row($e->load('recorder:id,name')));
    }

    private function row(CashExpense $e): array
    {
        return [
            'id' => $e->id,
            'amount' => $e->amount,
            'category' => $e->category,
            'spent_on' => $e->spent_on?->toDateString(),
            'description' => $e->description,
            'recorded_by' => $e->relationLoaded('recorder') ? $e->recorder?->name : null,
            'has_proof' => (bool) $e->proof_path,
            'status' => $e->voided_at ? 'void' : 'valid',
            'void_reason' => $e->void_reason,
        ];
    }
}
