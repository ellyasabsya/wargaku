<?php

namespace App\Support;

use Illuminate\Http\Request;

class Paged
{
    // Tanpa ?page= tetap mengembalikan array penuh, supaya pemanggil lama tidak rusak
    public static function respond($query, Request $request, ?callable $extra = null)
    {
        if (! $request->has('page')) {
            return response()->json($query->get());
        }

        $page = $query->paginate(10);

        return response()->json([
            'data' => $page->items(),
            'meta' => [
                'current_page' => $page->currentPage(),
                'last_page' => $page->lastPage(),
                'total' => $page->total(),
                'from' => $page->firstItem(),
                'to' => $page->lastItem(),
            ],
        ] + ($extra ? $extra() : []));
    }
}
