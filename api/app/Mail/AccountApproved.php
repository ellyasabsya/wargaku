<?php

namespace App\Mail;

use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;

class AccountApproved extends Mailable
{
    public function __construct(
        public string $name,
        public string $organization,
        public string $planName,
        public string $email,
        public string $password,
        public string $loginUrl,
    ) {}

    public function envelope(): Envelope
    {
        return new Envelope(subject: 'Akun Wargaku Anda sudah aktif');
    }

    public function content(): Content
    {
        return new Content(view: 'emails.account-approved');
    }
}
