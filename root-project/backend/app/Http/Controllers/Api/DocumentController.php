<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Document;
use App\Models\Milestone;
use App\Models\Placement;
use App\Notifications\OjtNotice;
use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpFoundation\StreamedResponse;
use Symfony\Component\HttpKernel\Exception\HttpExceptionInterface;
use Throwable;

class DocumentController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $documents = $this->visibleDocuments($request)
            ->with(['placement.student:id,name', 'reviewer:id,name'])
            ->latest('id')
            ->get();

        return response()->json([
            'max_file_kb' => config('ojt.max_file_kb'),
            'documents' => $documents->map(fn (Document $document) => $this->payload($document)),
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
            'milestone_id' => ['prohibited_unless:type,milestone', 'nullable', 'integer'],
            'report_week' => ['prohibited_unless:type,weekly_report', 'nullable', 'date_format:Y-m-d'],
            'file' => ['bail', 'required', 'file', 'max:'.$maxFileKb, 'extensions:pdf', 'mimetypes:application/pdf'],
        ], [
            'file.uploaded' => 'The upload failed or exceeded the server size limit.',
            'file.max' => "The PDF must be no larger than {$maxFileKb} KB.",
            'file.extensions' => 'Choose a file with the .pdf extension.',
            'file.mimetypes' => 'Choose a valid PDF file.',
        ]);
        $today = CarbonImmutable::today(Placement::SHIFT_TIMEZONE);
        $week = null;
        if ($validated['type'] === 'weekly_report') {
            $selected = $validated['report_week'] ?? min($today->toDateString(), $placement->end_date);
            $week = CarbonImmutable::parse($selected, Placement::SHIFT_TIMEZONE)->startOfWeek();
            if (isset($validated['report_week'])) {
                abort_if($week->gt($today) || $week->toDateString() > $placement->end_date || $week->endOfWeek()->toDateString() < $placement->start_date, 422,
                    'Choose a current or past week within your placement.');
            }
        }

        $file = $validated['file'];
        $contents = file_get_contents($file->getPathname());
        if ($contents === false || ! $this->hasPdfStructure($contents)) {
            throw ValidationException::withMessages(['file' => 'The PDF is corrupt or incomplete.']);
        }
        if ($validated['type'] === 'milestone' && ! isset($validated['milestone_id'])) {
            throw ValidationException::withMessages(['milestone_id' => 'Select a milestone for this PDF.']);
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
            'report_week' => $week?->toDateString(),
            'review_status' => Document::STATUS_SUBMITTED,
        ]);

        $disk = Storage::disk('ojt_documents');
        $path = $document->storagePath();
        abort_unless($disk->put($path, $contents), 503, 'The PDF could not be stored. Try again.');
        try {
            DB::transaction(function () use ($document, $validated, $placement, $today): void {
                $current = Placement::query()->lockForUpdate()->findOrFail($placement->id);
                if ($validated['type'] !== 'milestone') {
                    $document->save();
                    foreach ([$current->mentor, $current->advisor] as $reviewer) {
                        $reviewer->notify(new OjtNotice(
                            'weekly_report_submitted', 'Weekly report ready for review',
                            'An assigned student submitted a weekly report. Open Documents to review it.',
                            'documents',
                        ));
                    }

                    return;
                }

                $milestone = Milestone::query()->where('program', $current->program)->lockForUpdate()->find($validated['milestone_id']);
                abort_if($milestone === null, 404, 'This milestone is unavailable.');
                abort_if($milestone->due_date < $today->toDateString(), 422, 'The milestone deadline has passed.');
                $rubric = $milestone->rubrics()->where('advisor_id', $current->advisor_id)->first();
                abort_if($rubric === null, 409, 'The faculty advisor must define the rubric before submissions open.');
                abort_if($milestone->submissions()->where('placement_id', $current->id)->exists(), 409, 'You already submitted this milestone.');
                $document->save();
                $milestone->submissions()->create([
                    'milestone_rubric_id' => $rubric->id, 'placement_id' => $current->id, 'document_id' => $document->id,
                ]);
                $current->advisor->notify(new OjtNotice(
                    'milestone_submitted', 'Milestone ready for grading',
                    "An assigned student submitted {$milestone->title}. Open Milestones to grade it.",
                    'milestones',
                ));
            });
        } catch (Throwable $exception) {
            $disk->delete($path);
            if ($exception instanceof HttpExceptionInterface) {
                throw $exception;
            }
            report($exception);
            abort(503, 'The PDF could not be saved. Try again.');
        }

        $document->load(['placement.student:id,name', 'reviewer:id,name']);

        return response()->json($this->payload($document), 201);
    }

    public function review(Request $request, Document $document): JsonResponse
    {
        $user = $request->user();
        abort_unless(in_array($user->role, ['admin', 'supervisor'], true), 403);

        $record = $this->visibleDocuments($request)->with(['placement.student:id,name', 'reviewer:id,name'])->findOrFail($document->id);
        $validated = $request->validate([
            'review_status' => ['required', 'in:approved,rejected'],
            'review_comment' => ['nullable', 'string', 'max:2000', 'required_if:review_status,rejected'],
        ]);

        $comment = trim((string) ($validated['review_comment'] ?? ''));
        if ($validated['review_status'] === Document::STATUS_REJECTED && $comment === '') {
            throw ValidationException::withMessages(['review_comment' => 'A comment is required when rejecting a document.']);
        }

        $record->forceFill([
            'review_status' => $validated['review_status'],
            'review_comment' => $comment === '' ? null : $comment,
            'reviewed_by' => $user->id,
            'reviewed_at' => CarbonImmutable::now('UTC')->startOfSecond(),
        ])->save();

        $record->load(['placement.student:id,name', 'reviewer:id,name']);

        return response()->json(['document' => $this->payload($record)]);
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

    private function payload(Document $document): array
    {
        return [
            'id' => $document->id,
            'original_name' => $document->original_name,
            'type' => $document->type,
            'report_week' => $document->report_week,
            'size' => $document->size,
            'created_at' => $document->created_at?->toIso8601String(),
            'review_status' => $document->review_status ?? Document::STATUS_SUBMITTED,
            'review_comment' => $document->review_comment,
            'reviewed_at' => $document->reviewed_at?->toIso8601String(),
            'reviewer' => $document->reviewer ? ['id' => $document->reviewer->id, 'name' => $document->reviewer->name] : null,
            'placement' => $document->placement ? [
                'student' => $document->placement->student ? [
                    'id' => $document->placement->student->id,
                    'name' => $document->placement->student->name,
                ] : null,
            ] : null,
        ];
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
