<?php

namespace App\Http\Controllers\Api\Kas;

use App\Http\Controllers\Controller;
use App\Models\CashFund;
use App\Services\Kas\CashAudit;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class FundController extends Controller
{
    public function index()
    {
        return response()->json(CashFund::orderBy('name')->get());
    }

    public function store(Request $request)
    {
        $tenantId = (int) $request->user()->tenant_id;

        $data = $request->validate([
            'name' => ['required', 'string', 'max:100', Rule::unique('cash_funds', 'name')->where('tenant_id', $tenantId)],
            'amount' => ['required', 'integer', 'min:1', 'max:100000000'],
            'starts_on' => ['required', 'date_format:Y-m-d'],
            'is_active' => ['sometimes', 'boolean'],
        ]);

        $fund = CashFund::create($data + ['is_active' => true]);

        CashAudit::log($request->user(), 'fund.created', $fund, [
            'name' => $fund->name,
            'amount' => $fund->amount,
        ]);

        return response()->json($fund, 201);
    }

    public function update(Request $request, int $fund)
    {
        $model = CashFund::findOrFail($fund);
        $tenantId = (int) $request->user()->tenant_id;

        $data = $request->validate([
            'name' => ['sometimes', 'string', 'max:100', Rule::unique('cash_funds', 'name')->where('tenant_id', $tenantId)->ignore($model->id)],
            'amount' => ['sometimes', 'integer', 'min:1', 'max:100000000'],
            'starts_on' => ['sometimes', 'date_format:Y-m-d'],
            'is_active' => ['sometimes', 'boolean'],
        ]);

        $model->fill($data);
        $dirty = $model->getDirty();

        if ($dirty) {
            $before = array_intersect_key($model->getOriginal(), $dirty);
            $model->save();
            CashAudit::log($request->user(), 'fund.updated', $model, ['before' => $before, 'after' => $dirty]);
        }

        return response()->json($model->fresh());
    }
}
