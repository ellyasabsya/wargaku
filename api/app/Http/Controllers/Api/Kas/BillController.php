<?php

namespace App\Http\Controllers\Api\Kas;

use App\Http\Controllers\Controller;
use App\Services\Kas\CashBillService;
use App\Support\CashPeriod;
use Illuminate\Http\Request;

class BillController extends Controller
{
    public function generate(Request $request, string $period, CashBillService $service)
    {
        [$year, $month] = CashPeriod::parse($period);

        $result = $service->generate($request->user(), $year, $month);

        return response()->json([
            'message' => $result['created'] > 0
                ? "{$result['created']} tagihan diterbitkan."
                : 'Semua tagihan periode ini sudah terbit.',
            'period' => CashPeriod::label($year, $month),
        ] + $result);
    }
}
