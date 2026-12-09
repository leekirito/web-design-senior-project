<?php

namespace App\Notifications;

use App\Models\TimeLog;
use Illuminate\Notifications\Notification;

class OjtNotice extends Notification
{
    public function __construct(
        public readonly string $kind,
        public readonly string $title,
        public readonly string $message,
        public readonly string $section,
    ) {}

    public static function mentorReviewReady(TimeLog $log): void
    {
        $log->placement->mentor->notify(new self(
            'mentor_review_ready',
            'Daily log ready for mentor review',
            "A submitted log for {$log->log_date} is ready for your review.",
            'reviews',
        ));
    }

    /** @return list<string> */
    public function via(object $notifiable): array
    {
        return ['database'];
    }

    public function databaseType(object $notifiable): string
    {
        return $this->kind;
    }

    /** @return array{title: string, message: string, section: string} */
    public function toDatabase(object $notifiable): array
    {
        return ['title' => $this->title, 'message' => $this->message, 'section' => $this->section];
    }
}
