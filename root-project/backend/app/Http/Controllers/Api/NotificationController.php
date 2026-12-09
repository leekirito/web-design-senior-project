<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Notifications\DatabaseNotification;

class NotificationController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $user = $request->user();
        $items = $user->notifications()->limit(25)->get()->map(fn (DatabaseNotification $notice): array => [
            'id' => $notice->id,
            'type' => $notice->type,
            'data' => $notice->data,
            'created_at' => $notice->created_at?->toIso8601String(),
            'read_at' => $notice->read_at?->toIso8601String(),
        ]);

        return response()->json([
            'items' => $items,
            'unread_count' => $user->unreadNotifications()->count(),
        ], headers: ['Cache-Control' => 'private, no-store']);
    }

    public function read(Request $request, string $notification): JsonResponse
    {
        $request->user()->notifications()->findOrFail($notification)->markAsRead();

        return response()->json(['unread_count' => $request->user()->unreadNotifications()->count()]);
    }

    public function readAll(Request $request): JsonResponse
    {
        $user = $request->user();
        $user->unreadNotifications()->update(['read_at' => now()]);

        return response()->json(['unread_count' => $user->unreadNotifications()->count()]);
    }
}
