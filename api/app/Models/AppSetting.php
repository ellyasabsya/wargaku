<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class AppSetting extends Model
{
    protected $fillable = ['key', 'value'];

    public static function get(string $key, $default = null)
    {
        $setting = static::where('key', $key)->first();
        return $setting ? $setting->value : $default;
    }

    public static function getBool(string $key, bool $default = false): bool
    {
        $value = static::get($key);
        return $value === null ? $default : filter_var($value, FILTER_VALIDATE_BOOLEAN);
    }

    public static function set(string $key, $value): void
    {
        if (is_bool($value)) {
            $value = $value ? '1' : '0';
        }
        static::updateOrCreate(['key' => $key], ['value' => $value]);
    }
}
