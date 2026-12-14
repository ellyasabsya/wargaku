<?php

namespace App\Mail;

use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;

class SubscriptionRenewed extends Mailable
{
    public function __construct(
        public string $name,
        public string $organization,
        public string $planName,
        public string $amount,
        public string $orderId,
        public string $paidAt,
        public string $endsAt,
        public string $loginUrl,
    ) {}

    public function envelope(): Envelope
    {
        return new Envelope(subject: 'Bukti pembayaran: langganan Wargaku diperpanjang');
    }

    public function content(): Content
    {
        return new Content(view: 'emails.subscription-renewed');
    }
}
