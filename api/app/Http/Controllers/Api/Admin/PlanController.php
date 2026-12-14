<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Models\Feature;
use App\Models\Plan;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class PlanController extends Controller
{
    public function index()
    {
        return response()->json($this->query()->orderBy('sort_order')->orderBy('id')->get());
    }

    public function store(Request $request)
    {
        $data = $request->validate($this->rules());
        $features = $data['features'] ?? [];
        unset($data['features']);
        $data['slug'] = $this->uniqueSlug($data['name']);

        $plan = DB::transaction(function () use ($data, $features) {
            $plan = Plan::create($data);
            $this->syncFeatures($plan, $features);

            return $plan;
        });

        return response()->json($this->query()->find($plan->id), 201);
    }

    public function show(Plan $plan)
    {
        return response()->json($this->query()->find($plan->id));
    }

    public function update(Request $request, Plan $plan)
    {
        $data = $request->validate($this->rules());
        $hasFeatures = array_key_exists('features', $data);
        $features = $data['features'] ?? [];
        unset($data['features']);

        DB::transaction(function () use ($plan, $data, $hasFeatures, $features) {
            $plan->update($data);

            if ($hasFeatures) {
                $this->syncFeatures($plan, $features);
            }
        });

        return response()->json($this->query()->find($plan->id));
    }

    public function destroy(Plan $plan)
    {
        if ($plan->subscriptions()->exists()) {
            return response()->json([
                'message' => 'Paket masih dipakai oleh langganan RT. Nonaktifkan saja, jangan dihapus.',
            ], 422);
        }

        $plan->delete();

        return response()->json(['message' => 'Paket dihapus']);
    }

    private function query()
    {
        return Plan::with('features')->withCount([
            'subscriptions as active_subscriptions_count' => fn ($q) => $q->where('status', 'active'),
        ]);
    }

    private function syncFeatures(Plan $plan, array $features): void
    {
        $units = Feature::pluck('limit_unit', 'id');
        $labels = Feature::pluck('label', 'id');
        $sync = [];
        $kosong = [];

        foreach ($features as $item) {
            $id = (int) $item['feature_id'];
            $berbatas = (bool) $units[$id];
            $quota = $item['quota'] ?? null;

            // Fitur berbatas wajib punya angka. Kosong berarti tanpa batas,
            // jadi tidak boleh terjadi karena lupa mengisi.
            if ($berbatas && ($quota === null || (int) $quota < 1)) {
                $kosong[] = $labels[$id];
            }

            $sync[$id] = ['quota' => $berbatas ? $quota : null];
        }

        if ($kosong) {
            throw \Illuminate\Validation\ValidationException::withMessages([
                'features' => 'Isi batas bulanan untuk: ' . implode(', ', $kosong) . '.',
            ]);
        }

        $plan->features()->sync($sync);
    }

    private function rules(): array
    {
        return [
            'name' => 'required|string|max:100',
            'description' => 'nullable|string',
            'price' => 'nullable|numeric|min:0',
            'billing_period' => 'required|in:monthly,yearly,one_time',
            'highlights' => 'nullable|array',
            'highlights.*' => 'string|max:200',
            'features' => 'sometimes|array',
            'features.*.feature_id' => 'required|integer|exists:features,id',
            'features.*.quota' => 'nullable|integer|min:1',
            'is_active' => 'boolean',
            'is_featured' => 'boolean',
            'sort_order' => 'integer|min:0',
        ];
    }

    private function uniqueSlug(string $name): string
    {
        $base = Str::slug($name) ?: 'paket';
        $slug = $base;
        $i = 2;

        while (Plan::where('slug', $slug)->exists()) {
            $slug = $base . '-' . $i++;
        }

        return $slug;
    }
}
