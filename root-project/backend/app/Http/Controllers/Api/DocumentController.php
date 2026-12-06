<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Document;
use App\Models\Placement;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpFoundation\StreamedResponse;
use Throwable;

class DocumentController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        return response()->json([
            'max_file_kb' => config('ojt.max_file_kb'),
            'documents' => $this->visibleDocuments($request)->with('placement.student:id,name')
                ->latest('id')->get(),
        ]);
    }

    public function store(Request $request): JsonResponse
    {
        $user = $request->user();
        abort_unless($user->role === 'student', 403);
        $placement = Placement::query()->visibleTo($user)->firstOrFail();
        $maxFileKb = (int) config('ojt.max_file_kb');
        $validated = $request->validate([
            'type' => ['required', 'in:weekly_report,milestone'],
            'file' => ['bail', 'required', 'file', 'max:'.$maxFileKb, 'extensions:pdf', 'mimetypes:application/pdf'],
        ], [
            'file.uploaded' => 'The upload failed or exceeded the server size limit.',
            'file.max' => "The PDF must be no larger than {$maxFileKb} KB.",
            'file.extensions' => 'Choose a file with the .pdf extension.',
            'file.mimetypes' => 'Choose a valid PDF file.',
        ]);

        $file = $validated['file'];
        $contents = file_get_contents($file->getPathname());
        if ($contents === false || ! $this->hasPdfStructure($contents)) {
            throw ValidationException::withMessages(['file' => 'The PDF is corrupt or incomplete.']);
        }

        $originalName = basename(str_replace('\\', '/', $file->getClientOriginalName()));
        $displayName = trim(preg_replace('/[\p{C}<>:"|?*]/u', '', $originalName) ?? '');
        $stem = trim(Str::substr(pathinfo($displayName, PATHINFO_FILENAME), 0, 100), '. ');
        $document = new Document([
            'placement_id' => $placement->id,
            'uploader_id' => $user->id,
            'type' => $validated['type'],
            'storage_id' => (string) Str::uuid(),
            'original_name' => ($stem === '' ? 'document' : $stem).'.pdf',
            'mime' => 'application/pdf',
            'size' => strlen($contents),
            'sha256' => hash('sha256', $contents),
        ]);

        $disk = Storage::disk('ojt_documents');
        $path = $document->storagePath();
        abort_unless($disk->put($path, $contents), 503, 'The PDF could not be stored. Try again.');
        try {
            $document->save();
        } catch (Throwable $exception) {
            $disk->delete($path);
            report($exception);
            abort(503, 'The PDF could not be saved. Try again.');
        }

        return response()->json($document, 201);
    }

    public function download(Request $request, int $document): StreamedResponse
    {
        $record = $this->visibleDocuments($request)->findOrFail($document);
        $disk = Storage::disk('ojt_documents');
        $path = $record->storagePath();
        abort_unless($disk->exists($path), 404);

        return $disk->download($path, $record->original_name, [
            'Content-Type' => 'application/pdf',
            'X-Content-Type-Options' => 'nosniff',
            'Cache-Control' => 'private, no-store',
        ]);
    }

    private function visibleDocuments(Request $request): Builder
    {
        return Document::query()->whereHas('placement', fn (Builder $query) => $query->visibleTo($request->user()));
    }

    private function hasPdfStructure(string $contents): bool
    {
        if (! preg_match('/\A%PDF-(?:1\.[0-7]|2\.0)[\r\n]/', $contents)
            || ! preg_match('/(?:\r\n|[\r\n])startxref\s+(\d+)\s+%%EOF[\x00\t\n\f\r ]*\z/', $contents, $matches)) {
            return false;
        }

        $offset = (int) $matches[1];
        if ($offset < 8 || $offset >= strlen($contents)) {
            return false;
        }

        $xref = substr($contents, $offset);
        if (preg_match('/\Axref\s+\d+\s+[1-9]\d*\s+\d{10}\s+\d{5}\s+[fn]\b/', $xref)) {
            return preg_match('/\btrailer\s*<<[\s\S]+?>>\s*startxref\b/', substr($xref, -65536)) === 1;
        }

        return preg_match('/\A\d+\s+\d+\s+obj\s*<<[\s\S]*?\/Type\s*\/XRef\b[\s\S]*?>>\s*stream\b/', substr($xref, 0, 65536)) === 1;
    }
}
