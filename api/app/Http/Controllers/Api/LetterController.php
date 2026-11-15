<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\LetterRequest;
use App\Services\EntitlementService;
use Illuminate\Http\Request;
use Barryvdh\DomPDF\Facade\Pdf;

class LetterController extends Controller
{
    public function index(Request $request)
    {
        return \App\Support\Paged::respond(LetterRequest::with('user')->latest(), $request);
    }

    public function store(Request $request)
    {
        $validated = $request->validate([
            'letter_type' => 'required|string',
            'purpose' => 'required|string',
        ]);

        $usedThisMonth = LetterRequest::whereYear('created_at', now()->year)
            ->whereMonth('created_at', now()->month)
            ->count();

        app(EntitlementService::class)->assertWithinLimit(
            (int) $request->user()->tenant_id,
            'surat',
            $usedThisMonth
        );

        $letter = LetterRequest::create([
            'user_id' => $request->user()->id,
            'letter_type' => $validated['letter_type'],
            'purpose' => $validated['purpose'],
            'status' => 'pending'
        ]);

        return response()->json($letter, 201);
    }

    public function updateStatus(Request $request, LetterRequest $letter)
    {
        $validated = $request->validate([
            'status' => 'required|in:approved_rt,approved_rw,rejected',
            'admin_notes' => 'nullable|string'
        ]);

        $letter->update($validated);
        return response()->json($letter);
    }

    public function downloadPdf(LetterRequest $letter)
    {
        if ($letter->status !== 'approved_rw') {
            return response()->json(['message' => 'Surat belum disetujui sepenuhnya'], 403);
        }

        $pdf = Pdf::loadView('pdf.letter', compact('letter'));
        return $pdf->download('Surat_' . str_replace(' ', '_', $letter->letter_type) . '.pdf');
    }
}
