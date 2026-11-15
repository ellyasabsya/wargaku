<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class NotificationController extends Controller
{
    private function mine(Request $request)
    {
        return DB::table('notifications')
            ->where('notifiable_type', get_class($request->user()))
            ->where('notifiable_id', $request->user()->getKey());
    }

    public function index(Request $request)
    {
        $items = $this->mine($request)->orderByDesc('created_at')->limit(15)->get()
            ->map(function ($n) {
                $d = json_decode($n->data, true) ?: [];

                return [
                    'id' => $n->id,
                    'title' => $d['title'] ?? '',
                    'body' => $d['body'] ?? '',
                    'to' => $d['to'] ?? null,
                    'kind' => $d['kind'] ?? 'info',
                    'read' => $n->read_at !== null,
                    'at' => $n->created_at,
                ];
            });

        return response()->json([
            'unread' => $this->mine($request)->whereNull('read_at')->count(),
            'unread_by_path' => (object) $this->unreadByPath($request),
            'items' => $items,
        ]);
    }

    private function unreadByPath(Request $request): array
    {
        $out = [];
        foreach ($this->mine($request)->whereNull('read_at')->get(['data']) as $row) {
            $to = (json_decode($row->data, true) ?: [])['to'] ?? null;
            if ($to) {
                $out[$to] = ($out[$to] ?? 0) + 1;
            }
        }

        return $out;
    }

    // Dipanggil saat menu dibuka: tandai terbaca semua notifikasi yang tujuannya menu itu
    public function readPath(Request $request)
    {
        $path = (string) $request->input('path');
        $ids = $this->mine($request)->whereNull('read_at')->get(['id', 'data'])
            ->filter(fn ($n) => ((json_decode($n->data, true) ?: [])['to'] ?? null) === $path)
            ->pluck('id');

        if ($ids->isNotEmpty()) {
            $this->mine($request)->whereIn('id', $ids)->update(['read_at' => now()]);
        }

        return response()->json(['message' => 'OK']);
    }

    public function read(Request $request, string $id)
    {
        $this->mine($request)->where('id', $id)->whereNull('read_at')->update(['read_at' => now()]);

        return response()->json(['message' => 'OK']);
    }

    public function readAll(Request $request)
    {
        $this->mine($request)->whereNull('read_at')->update(['read_at' => now()]);

        return response()->json(['message' => 'OK']);
    }
}
