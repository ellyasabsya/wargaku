<?php

namespace App\Http\Controllers\Api\Kas;

use App\Http\Controllers\Controller;
use App\Models\CashPayment;
use App\Models\User;
use App\Services\Kas\CashAudit;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Spatie\Permission\Models\Role;

class CollectorController extends Controller
{
    private const ROLE = 'petugas_kas';

    public function index(Request $request)
    {
        $users = User::where('tenant_id', $request->user()->tenant_id)
            ->role(self::ROLE)
            ->orderBy('name')
            ->get(['id', 'name', 'email', 'created_at']);

        $totals = CashPayment::whereNull('voided_at')
            ->whereIn('received_by', $users->pluck('id')->all())
            ->groupBy('received_by')
            ->selectRaw('received_by, COUNT(*) as payments, SUM(amount) as total')
            ->get()
            ->keyBy('received_by');

        return response()->json($users->map(fn (User $u) => [
            'id' => $u->id,
            'name' => $u->name,
            'email' => $u->email,
            'payments' => (int) ($totals->get($u->id)->payments ?? 0),
            'total_collected' => (int) ($totals->get($u->id)->total ?? 0),
        ])->values());
    }

    public function store(Request $request)
    {
        $data = $request->validate([
            'name' => ['required', 'string', 'max:100'],
            'email' => ['required', 'email', 'max:150', 'unique:users,email'],
            'password' => ['required', 'string', 'min:8', 'max:100'],
        ]);

        $user = new User();
        $user->forceFill([
            'tenant_id' => $request->user()->tenant_id,
            'name' => $data['name'],
            'email' => $data['email'],
            'password' => Hash::make($data['password']),
        ])->save();
        Role::firstOrCreate(['name' => self::ROLE, 'guard_name' => 'web']);
        $user->assignRole(self::ROLE);

        CashAudit::log($request->user(), 'collector.created', $user, ['email' => $user->email]);

        return response()->json(['id' => $user->id, 'name' => $user->name, 'email' => $user->email], 201);
    }

    // Mencabut peran, bukan menghapus akun: riwayat pembayarannya tetap utuh.
    public function destroy(Request $request, int $user)
    {
        $u = User::where('tenant_id', $request->user()->tenant_id)
            ->role(self::ROLE)
            ->findOrFail($user);

        $u->removeRole(self::ROLE);
        $u->tokens()->delete();

        CashAudit::log($request->user(), 'collector.revoked', $u, ['email' => $u->email]);

        return response()->json(['message' => 'Peran petugas kas dicabut.']);
    }
}
