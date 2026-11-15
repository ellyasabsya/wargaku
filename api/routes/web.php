<?php

use Illuminate\Support\Facades\Route;

Route::get('/', function () {
    return view('welcome');
});

Route::get('/mail-preview', fn () => new \App\Mail\AccountApproved(
    'Budi Santoso', 'RT 03 / RW 05 Contoh', 'Paket Pro', 'budi@contoh.com', 'Ab3dEf9hJk', 'http://localhost:5173/login'
));
