<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Household;
use App\Services\EntitlementService;
use Illuminate\Http\Request;

class HouseholdController extends Controller
{
    public function index(Request $request)
    {
        return \App\Support\Paged::respond(Household::latest(), $request);
    }

    public function store(Request $request)
    {
        $validated = $request->validate([
            'kk_number' => 'nullable|string|max:16',
            'head_name' => 'required|string|max:255',
            'address' => 'required|string',
        ]);

        app(EntitlementService::class)->assertWithinLimit(
            (int) $request->user()->tenant_id,
            'warga',
            Household::count()
        );

        $household = Household::create($validated);

        return response()->json($household, 201);
    }
}
