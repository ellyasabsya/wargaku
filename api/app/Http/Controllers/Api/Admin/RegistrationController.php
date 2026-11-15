<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Models\Plan;
use App\Models\Registration;
use App\Models\Subscription;
use App\Models\Tenant;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Spatie\Permission\Models\Role;

class RegistrationController extends Controller
{
    public function index(Request $request)
    {
        $status = (string) $request->query('status', 'all');

        $page = Registration::with(['plan', 'payments'])
            ->when($status !== 'all' && $status !== '', fn ($q) => $q->where('status', $status))
            ->latest()
            ->paginate(10);

        return response()->json([
            'data' => $page->items(),
            'meta' => [
                'current_page' => $page->currentPage(),
                'last_page' => $page->lastPage(),
                'total' => $page->total(),
                'from' => $page->firstItem(),
                'to' => $page->lastItem(),
            ],
            'counts' => [
                'all' => Registration::count(),
                'pending' => Registration::where('status', 'pending')->count(),
                'approved' => Registration::where('status', 'approved')->count(),
                'rejected' => Registration::where('status', 'rejected')->count(),
            ],
        ]);
    }

    public function approve(Request $request, Registration $registration)
    {
        $request->validate(['admin_notes' => 'nullable|string', 'starts_at' => 'nullable|date']);

        if (! $request->boolean('force') && ! $registration->payments()->where('status', 'paid')->exists()) {
            return response()->json(['message' => 'Pembayaran belum lunas. Konfirmasi lunas dulu, atau setujui tanpa pembayaran.'], 422);
        }

        try {
            $r = app(\App\Services\RegistrationApprover::class)
                ->approve($registration, $request->input('starts_at'), $request->input('admin_notes'));
        } catch (\RuntimeException $e) {
            return response()->json(['message' => $e->getMessage()], 422);
        }

        return response()->json([
            'email_sent' => $r['email_sent'],
            'plan_name' => $r['plan']->name,
            'login_url' => rtrim((string) env('FRONTEND_URL', config('app.url')), '/') . '/login',
            'registration' => $r['registration'],
            'credentials' => ['email' => $r['registration']->email, 'password' => $r['password']],
        ]);
    }

    public function reject(Request $request, Registration $registration)
    {
        $data = $request->validate(['admin_notes' => 'required|string']);

        if ($registration->status !== 'pending') {
            return response()->json(['message' => 'Pendaftaran ini sudah diproses.'], 422);
        }

        $registration->update([
            'status' => 'rejected',
            'admin_notes' => $data['admin_notes'],
            'processed_at' => now(),
        ]);

        return response()->json($registration->fresh('plan'));
    }

    private function uniqueSlug(string $name): string
    {
        $base = Str::slug($name) ?: 'rt';
        $slug = $base;
        $i = 2;

        while (Tenant::where('slug', $slug)->exists()) {
            $slug = $base . '-' . $i++;
        }

        return $slug;
    }
}
