<?php

namespace App\Services\Kas;

use Illuminate\Http\Exceptions\HttpResponseException;

final class Conflict
{
    public static function raise(string $message, array $extra = []): never
    {
        throw new HttpResponseException(
            response()->json(['message' => $message] + $extra, 409)
        );
    }
}
