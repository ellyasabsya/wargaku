<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;

class OcrController extends Controller
{
    public function scan(Request $request)
    {
        return response()->json([
            'message' => 'Fitur scan KK otomatis belum tersedia. Silakan isi data secara manual.',
        ], 501);
    }
}
