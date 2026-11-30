<?php

namespace App\Services\Rag;

use App\Models\AnnualReport;
use App\Models\ReportPage;

class DocumentChunker
{
    /**
     * Split a report's extracted pages into narrative and table chunks without splitting table headers from rows.
     *
     * @return array<int, array<string, mixed>>
     */
    public function chunkReport(AnnualReport $report): array
    {
        $chunks = [];
        $targetChars = (int) config('banklens.rag.chunk_target_chars', 1200);
        $overlapChars = (int) config('banklens.rag.chunk_overlap_chars', 150);

        $report->pages()
            ->orderBy('page_number')
            ->chunk(50, function ($pages) use (&$chunks, $report, $targetChars, $overlapChars): void {
                foreach ($pages as $page) {
                    foreach ($this->chunkPage($report, $page, $targetChars, $overlapChars) as $chunk) {
                        $chunks[] = $chunk;
                    }
                }
            });

        return $chunks;
    }

    /**
     * @return array<int, array<string, mixed>>
     */
    public function chunkPage(
        AnnualReport $report,
        ReportPage $page,
        int $targetChars = 1200,
        int $overlapChars = 150
    ): array {
        $chunks = [];
        $chunkIndex = 0;

        $text = trim((string) $page->text_content);
        if ($this->isMeaningfulText($text)) {
            $sectionTitle = $this->inferSectionTitle($text);
            foreach ($this->splitNarrativeText($text, $targetChars, $overlapChars) as $segment) {
                $chunks[] = $this->makeChunkPayload(
                    $report,
                    $page->page_number,
                    $chunkIndex++,
                    'narrative',
                    $sectionTitle,
                    $segment
                );
            }
        }

        $tables = is_array($page->tables_json) ? $page->tables_json : [];
        foreach ($tables as $table) {
            $formattedTables = $this->formatTableChunks($table, $targetChars);
            foreach ($formattedTables as $tableText) {
                $chunks[] = $this->makeChunkPayload(
                    $report,
                    $page->page_number,
                    $chunkIndex++,
                    'table',
                    'Extracted Table ' . (($table['table_index'] ?? 0) + 1),
                    $tableText
                );
            }
        }

        return $chunks;
    }

    private function isMeaningfulText(string $text): bool
    {
        if (mb_strlen($text) < 40) {
            return false;
        }

        // Skip boilerplate divider pages that carry almost no alphanumeric substance.
        $alnum = preg_replace('/[^[:alnum:]]/u', '', $text) ?? '';

        return mb_strlen($alnum) >= 25;
    }

    private function inferSectionTitle(string $text): ?string
    {
        $lines = preg_split('/\R+/', $text) ?: [];
        foreach ($lines as $line) {
            $trimmed = trim($line);
            if ($trimmed !== '' && mb_strlen($trimmed) >= 4 && mb_strlen($trimmed) <= 100 && ! is_numeric($trimmed)) {
                return $trimmed;
            }
        }

        return null;
    }

    /**
     * @return array<int, string>
     */
    private function splitNarrativeText(string $text, int $targetChars, int $overlapChars): array
    {
        $normalized = preg_replace("/\n{3,}/", "\n\n", $text) ?? $text;
        if (mb_strlen($normalized) <= $targetChars) {
            return [$normalized];
        }

        $paragraphs = preg_split("/\n\s*\n/", $normalized) ?: [$normalized];
        $segments = [];
        $current = '';

        foreach ($paragraphs as $paragraph) {
            $para = trim($paragraph);
            if ($para === '') {
                continue;
            }

            if (mb_strlen($para) > $targetChars) {
                if ($current !== '') {
                    $segments[] = trim($current);
                    $current = '';
                }
                foreach ($this->sliceByLength($para, $targetChars, $overlapChars) as $slice) {
                    $segments[] = $slice;
                }
                continue;
            }

            $candidate = $current === '' ? $para : $current . "\n\n" . $para;
            if (mb_strlen($candidate) <= $targetChars) {
                $current = $candidate;
            } else {
                $segments[] = trim($current);
                $tail = $overlapChars > 0 ? mb_substr($current, -$overlapChars) : '';
                $current = trim($tail . "\n\n" . $para);
            }
        }

        if (trim($current) !== '') {
            $segments[] = trim($current);
        }

        return $segments;
    }

    /**
     * @return array<int, string>
     */
    private function sliceByLength(string $text, int $targetChars, int $overlapChars): array
    {
        $slices = [];
        $step = max(200, $targetChars - $overlapChars);
        $len = mb_strlen($text);
        for ($offset = 0; $offset < $len; $offset += $step) {
            $slice = trim(mb_substr($text, $offset, $targetChars));
            if ($slice !== '') {
                $slices[] = $slice;
            }
            if ($offset + $targetChars >= $len) {
                break;
            }
        }

        return $slices;
    }

    /**
     * Keep table headers attached to every chunked slice of rows.
     *
     * @param  array<string, mixed>  $table
     * @return array<int, string>
     */
    private function formatTableChunks(array $table, int $targetChars): array
    {
        $headers = array_map('strval', $table['headers'] ?? []);
        $rows = $table['rows'] ?? [];
        if ($headers === [] && $rows === []) {
            return [];
        }

        $headerLine = $headers !== [] ? 'Headers: ' . implode(' | ', $headers) : '';
        $chunks = [];
        $buffer = $headerLine;

        foreach ($rows as $row) {
            if (! is_array($row)) {
                continue;
            }
            $rowLine = implode(' | ', array_map('strval', $row));
            if (trim($rowLine) === '') {
                continue;
            }
            $candidate = $buffer === '' ? $rowLine : $buffer . "\n" . $rowLine;
            if (mb_strlen($candidate) > $targetChars && $buffer !== $headerLine) {
                $chunks[] = $buffer;
                $buffer = $headerLine === '' ? $rowLine : $headerLine . "\n" . $rowLine;
            } else {
                $buffer = $candidate;
            }
        }

        if (trim($buffer) !== '' && ($buffer !== $headerLine || $rows === [])) {
            $chunks[] = $buffer;
        }

        return $chunks;
    }

    /**
     * @return array<string, mixed>
     */
    private function makeChunkPayload(
        AnnualReport $report,
        int $pageNumber,
        int $chunkIndex,
        string $chunkType,
        ?string $sectionTitle,
        string $content
    ): array {
        return [
            'bank_id' => $report->bank_id,
            'annual_report_id' => $report->id,
            'financial_year_label' => $report->financial_year_label,
            'page_number' => $pageNumber,
            'chunk_index' => $chunkIndex,
            'chunk_type' => $chunkType,
            'section_title' => $sectionTitle,
            'content' => $content,
            'content_hash' => hash('sha256', $content),
            'metadata_json' => [
                'report_key' => $report->report_key,
                'currency_code' => $report->currency_code,
                'reporting_basis' => $report->reporting_basis,
            ],
        ];
    }
}
