<?php

namespace App\Services\Reports;

use App\Models\AnnualReport;
use App\Models\FinancialMetric;
use App\Models\MetricDefinition;
use App\Models\MetricEvidence;
use Illuminate\Support\Facades\DB;

class CandidateMetricExtractorService
{
    /**
     * Canonical label patterns mapped to MetricDefinition codes.
     *
     * @var array<string, array<int, string>>
     */
    private const LABEL_PATTERNS = [
        'total_assets' => ['total assets'],
        'total_liabilities' => ['total liabilities'],
        'total_equity' => ['total shareholders equity', 'total equity', 'shareholders equity'],
        'total_deposits' => ['deposits from customers', 'customer deposits', 'total deposits'],
        'loans_and_advances' => ['loans and advances to customers', 'loans and advances'],
        'interest_income' => ['interest and similar income effective interest method', 'interest income calculated using the effective interest method', 'interest and similar income', 'interest income'],
        'operating_income' => ['total operating income', 'operating income'],
        'operating_expenses' => ['total other operating expense', 'total operating expenses', 'total operating expense', 'operating expenses'],
        'profit_before_tax' => ['profit before tax', 'profit before taxation', 'profit before income tax'],
        'net_profit' => ['profit for the year', 'profit after tax', 'profit after taxation', 'profit after income tax', 'net profit'],
    ];

    private const EXPENSE_CODES = ['operating_expenses'];

    /**
     * Scan extracted report pages/tables and return candidate metrics without persisting them.
     *
     * @return array<string, array<string, mixed>>
     */
    public function extractCandidatesDryRun(AnnualReport $report): array
    {
        $found = $this->collectCandidates($report);
        foreach ($found as $code => $item) {
            [$scale, $scaleNote] = $this->resolveScale($item['scale'], $report->unit_scale);
            $found[$code]['resolved_scale'] = $scale;
            $found[$code]['scale_note'] = $scaleNote;
        }

        return $found;
    }

    /**
     * Scan extracted report pages/tables and create pending_review candidate metrics with source evidence.
     */
    public function extractCandidates(AnnualReport $report): int
    {
        $definitions = MetricDefinition::all()->keyBy('code');
        $found = $this->collectCandidates($report);
        if ($found === []) {
            return 0;
        }

        $createdCount = 0;
        DB::transaction(function () use ($found, $definitions, $report, &$createdCount): void {
            foreach ($found as $code => $item) {
                $def = $definitions->get($code);
                if ($def === null) {
                    continue;
                }

                $existing = FinancialMetric::where('annual_report_id', $report->id)
                    ->where('metric_definition_id', $def->id)
                    ->where('figure_nature', 'current')
                    ->first();

                if ($existing !== null && $existing->verification_status !== 'pending_review') {
                    // A reviewer has already decided on this figure; re-running extraction must not undo that.
                    continue;
                }

                [$scale, $scaleNote] = $this->resolveScale($item['scale'], $report->unit_scale);

                $metric = FinancialMetric::updateOrCreate(
                    [
                        'annual_report_id' => $report->id,
                        'metric_definition_id' => $def->id,
                        'figure_nature' => 'current',
                        'reporting_basis' => $report->reporting_basis ?: 'unknown',
                    ],
                    [
                        'bank_id' => $report->bank_id,
                        'period_start' => $report->period_start,
                        'period_end' => $report->period_end,
                        'financial_year_label' => $report->financial_year_label ?: 'Unknown',
                        'value_numeric' => number_format($item['value'], 4, '.', ''),
                        'currency_code' => $report->currency_code ?: $report->bank->currency_code,
                        'unit_scale' => $scale,
                        'value_type' => 'reported',
                        'verification_status' => 'pending_review',
                        'notes' => trim('Automated candidate extraction pending human reviewer verification. '.$scaleNote),
                    ]
                );

                MetricEvidence::updateOrCreate(
                    [
                        'financial_metric_id' => $metric->id,
                        'page_number' => $item['page_number'],
                    ],
                    [
                        'annual_report_id' => $report->id,
                        'table_name' => $item['table_name'],
                        'original_label' => $item['original_label'],
                        'raw_value_text' => $item['raw_text'],
                        'extraction_method' => $item['extraction_method'],
                        'notes' => 'Candidate value extracted automatically; confirm against original PDF page before verification.',
                    ]
                );

                $createdCount++;
            }
        });

        return $createdCount;
    }

    /**
     * @return array<string, array<string, mixed>>
     */
    private function collectCandidates(AnnualReport $report): array
    {
        $pages = $report->pages()->orderBy('page_number')->get();

        $found = [];
        foreach ($pages as $page) {
            $text = (string) $page->text_content;
            $pageScale = $this->detectScale($text);

            $lower = mb_strtolower($text);
            $isPrimaryStatement = str_contains($lower, 'statement of financial position')
                || str_contains($lower, 'statements of financial position')
                || str_contains($lower, 'statement of profit or loss')
                || str_contains($lower, 'income statements')
                || str_contains($lower, 'income statement')
                || (str_contains($lower, 'total assets') && str_contains($lower, 'total liabilities'))
                || (str_contains($lower, 'interest income') && str_contains($lower, 'total operating income'));

            $isNotePage = str_contains($lower, 'notes to the financial statements')
                || str_contains($lower, 'notes to the consolidated financial statements')
                || str_contains($lower, 'classification and measurement');

            if ($isNotePage && ! $isPrimaryStatement) {
                continue;
            }

            // 1. Inspect structured pdfplumber tables first
            $tables = is_array($page->tables_json) ? $page->tables_json : [];
            foreach ($tables as $tbl) {
                $rows = $tbl['rows'] ?? [];
                $tableScale = $this->detectScale(implode(' ', array_map('strval', $tbl['headers'] ?? []))) ?? $pageScale;
                foreach ($rows as $row) {
                    if (! is_array($row) || count($row) < 2) {
                        continue;
                    }
                    $label = trim((string) ($row[0] ?? ''));
                    if ($label === '') {
                        continue;
                    }
                    $code = $this->matchMetricCode($label);
                    if ($code === null || isset($found[$code])) {
                        continue;
                    }

                    $parsed = $this->extractFirstNumericFromRow(array_slice($row, 1));
                    if ($parsed !== null) {
                        $val = in_array($code, self::EXPENSE_CODES, true) ? abs($parsed['value']) : $parsed['value'];
                        $found[$code] = [
                            'value' => $val,
                            'raw_text' => $parsed['raw'],
                            'original_label' => mb_substr($label, 0, 250),
                            'page_number' => $page->page_number,
                            'table_name' => 'Extracted Table '.(($tbl['table_index'] ?? 0) + 1),
                            'extraction_method' => $page->extraction_method,
                            'scale' => $tableScale,
                        ];
                    }
                }
            }

            // 2. Fallback: scan text lines on pages containing statement cues (single-line & multi-line layouts)
            if (! $isPrimaryStatement) {
                continue;
            }

            $lines = preg_split('/\R+/', $text) ?: [];
            $lineCount = count($lines);

            for ($idx = 0; $idx < $lineCount; $idx++) {
                $trimmed = trim($lines[$idx]);
                if ($trimmed === '') {
                    continue;
                }

                // 2a. Single-line layout: "Total Assets   59,200,783"
                $code = $this->matchMetricCodeFromLine($trimmed);
                if ($code !== null && ! isset($found[$code])) {
                    if (preg_match('/^([A-Za-z][A-Za-z\s,&\-\/()\']+?)\s+(?:\d{1,2}[a-z]?\s+)?(\(?-?\d{1,3}(?:,\d{3})+(?:\.\d+)?\)?)/', $trimmed, $m)) {
                        $parsed = $this->parseNumericString($m[2]);
                        if ($parsed !== null) {
                            $val = in_array($code, self::EXPENSE_CODES, true) ? abs($parsed) : $parsed;
                            $found[$code] = [
                                'value' => $val,
                                'raw_text' => $m[2],
                                'original_label' => mb_substr(trim($m[1]), 0, 250),
                                'page_number' => $page->page_number,
                                'table_name' => 'Statement Line Extraction',
                                'extraction_method' => $page->extraction_method,
                                'scale' => $pageScale,
                            ];

                            continue;
                        }
                    }
                }

                // 2b. Multi-line layout: exact label on line i, optional note/blank lines, numeric value within 6 lines
                $exactCode = $this->matchMetricCodeExact($trimmed);
                if ($exactCode !== null && ! isset($found[$exactCode])) {
                    for ($look = 1; $look <= 6 && ($idx + $look) < $lineCount; $look++) {
                        $nextLine = trim($lines[$idx + $look]);
                        if ($nextLine === '' || preg_match('/^\d{1,2}(?:\([a-z]\))?$/i', $nextLine)) {
                            continue;
                        }
                        if (preg_match('/^(\(?-?\d{1,3}(?:,\d{3})+(?:\.\d+)?\)?)$/', $nextLine, $nm)) {
                            $parsed = $this->parseNumericString($nm[1]);
                            if ($parsed !== null && abs($parsed) >= 100) {
                                $val = in_array($exactCode, self::EXPENSE_CODES, true) ? abs($parsed) : $parsed;
                                $found[$exactCode] = [
                                    'value' => $val,
                                    'raw_text' => $nm[1],
                                    'original_label' => mb_substr($trimmed, 0, 250),
                                    'page_number' => $page->page_number,
                                    'table_name' => 'Primary Financial Statement',
                                    'extraction_method' => $page->extraction_method,
                                    'scale' => $pageScale,
                                ];
                            }
                        }
                        break;
                    }
                }
            }
        }

        return $found;
    }

    /**
     * Read the unit scale stated in a page or table heading. Returns null when nothing is stated, or when
     * different scales are, because guessing puts the figure wrong by a factor of 1,000.
     */
    private function detectScale(string $text): ?string
    {
        $currency = '(?:birr|etb|kshs?|shs|kes|usd)\.?';
        $quote = "['\x{2018}\x{2019}\x{0060}\x{00B4}]";
        $words = ['thousands' => 'thousands?', 'millions' => '(?:millions?|mn|m)', 'billions' => '(?:billions?|bn)'];

        $found = [];
        foreach ($words as $scale => $word) {
            $pattern = "\b{$currency}\s*{$quote}?\s*{$word}\b|\bin\s+(?:{$currency}\s*)?{$word}\b";
            if ($scale === 'thousands') {
                $pattern .= "|\b{$currency}\s*{$quote}?\s*000\b(?![,.]\d)";
            }
            if (preg_match("/{$pattern}/iu", $text) === 1) {
                $found[] = $scale;
            }
        }

        return count($found) === 1 ? $found[0] : null;
    }

    /**
     * The figure's own page is the best evidence; the report-wide scale only fills a gap.
     *
     * @return array{string, string} Scale and a note for the reviewer.
     */
    private function resolveScale(?string $stated, ?string $reportScale): array
    {
        $reportScale = in_array($reportScale, [null, '', 'unknown'], true) ? null : $reportScale;

        if ($stated === null) {
            return $reportScale !== null
                ? [$reportScale, 'Unit scale taken from the report details, not from the source page.']
                : ['unknown', 'Unit scale not found on the source page; set it before verifying.'];
        }

        return [$stated, $reportScale !== null && $reportScale !== $stated
            ? "Source page states {$stated}, but the report details say {$reportScale}."
            : ''];
    }

    private function matchMetricCode(string $label): ?string
    {
        $norm = trim((string) preg_replace('/[^a-z0-9\s]/', ' ', mb_strtolower($label)));
        $norm = trim((string) preg_replace('/\s+/', ' ', $norm));

        foreach (self::LABEL_PATTERNS as $code => $patterns) {
            foreach ($patterns as $pattern) {
                if ($norm === $pattern || str_starts_with($norm, $pattern.' ')) {
                    return $code;
                }
            }
        }

        return null;
    }

    private function matchMetricCodeExact(string $label): ?string
    {
        $norm = trim((string) preg_replace('/[^a-z0-9\s]/', ' ', mb_strtolower($label)));
        $norm = trim((string) preg_replace('/\s+/', ' ', $norm));

        foreach (self::LABEL_PATTERNS as $code => $patterns) {
            foreach ($patterns as $pattern) {
                if ($norm === $pattern) {
                    return $code;
                }
            }
        }

        return null;
    }

    private function matchMetricCodeFromLine(string $line): ?string
    {
        $norm = trim((string) preg_replace('/[^a-z0-9\s]/', ' ', mb_strtolower($line)));
        $norm = trim((string) preg_replace('/\s+/', ' ', $norm));

        foreach (self::LABEL_PATTERNS as $code => $patterns) {
            foreach ($patterns as $pattern) {
                if (str_starts_with($norm, $pattern.' ')) {
                    return $code;
                }
            }
        }

        return null;
    }

    /**
     * @param  array<int, mixed>  $cells
     * @return array{value: float, raw: string}|null
     */
    private function extractFirstNumericFromRow(array $cells): ?array
    {
        foreach ($cells as $cell) {
            $raw = trim((string) $cell);
            if ($raw === '' || preg_match('/^\d{1,2}[a-z]?$/i', $raw)) {
                // Skip note reference numbers such as "15" or "13a"
                continue;
            }
            $val = $this->parseNumericString($raw);
            if ($val !== null && abs($val) >= 100) {
                return ['value' => $val, 'raw' => $raw];
            }
        }

        return null;
    }

    private function parseNumericString(string $raw): ?float
    {
        $clean = trim($raw);
        $negative = false;
        if (str_starts_with($clean, '(') && str_ends_with($clean, ')')) {
            $negative = true;
            $clean = substr($clean, 1, -1);
        }

        $clean = str_replace([',', ' '], '', $clean);
        if (! is_numeric($clean)) {
            return null;
        }

        $num = (float) $clean;

        return $negative ? -$num : $num;
    }
}
