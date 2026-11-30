<?php

namespace Database\Seeders;

use App\Models\AnnualReport;
use App\Models\FinancialMetric;
use App\Models\MetricDefinition;
use App\Models\MetricEvidence;
use App\Services\Financial\FinancialCalculatorService;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;

class VerifiedFinancialDataSeeder extends Seeder
{
    public function run(FinancialCalculatorService $calculator): void
    {
        $definitions = MetricDefinition::all()->keyBy('code');

        $dataset = [
            'zemen-2021-22' => [
                'auditor_name' => 'Independent Auditors (Zemen Bank FY 2021/22)',
                'bs_page' => 38,
                'pl_page' => 37,
                'metrics' => [
                    'total_assets' => [35119781, '35,119,781', 'Total assets', 38, 'Statement of Financial Position', null],
                    'total_liabilities' => [28862907, '28,862,907', 'Total liabilities', 38, 'Statement of Financial Position', null],
                    'total_equity' => [6256874, '6,256,874', 'Total equity', 38, 'Statement of Financial Position', null],
                    'total_deposits' => [26872333, '26,872,333', 'Deposits from customers', 38, 'Statement of Financial Position', null],
                    'loans_and_advances' => [21121625, '21,121,625', 'Loans and advances to customers', 38, 'Statement of Financial Position', null],
                    'interest_income' => [2433361, '2,433,361', 'Interest income', 37, 'Statement of Profit or Loss', null],
                    'operating_income' => [3172847, '3,172,847', 'Total operating income', 37, 'Statement of Profit or Loss', '2022/23 comparative reports 3,170,151 after fee expense reclassification.'],
                    'operating_expenses' => [1090152, '649,461 + 24,713 + 44,685 + 371,293', 'Personnel + Amortisation + Depreciation + Other operating expenses', 37, 'Statement of Profit or Loss', 'Excludes loan and other asset impairment charges (63,205).'],
                    'profit_before_tax' => [2019491, '2,019,491', 'Profit before tax', 37, 'Statement of Profit or Loss', null],
                    'net_profit' => [1476272, '1,476,272', 'Profit after tax', 37, 'Statement of Profit or Loss', null],
                ],
            ],
            'zemen-2022-23' => [
                'auditor_name' => 'HST-Audit Limited Liability Partnership',
                'bs_page' => 39,
                'pl_page' => 38,
                'metrics' => [
                    'total_assets' => [47784520, '47,784,520', 'Total assets', 39, 'Statement of Financial Position', null],
                    'total_liabilities' => [39304473, '39,304,473', 'Total liabilities', 39, 'Statement of Financial Position', null],
                    'total_equity' => [8480047, '8,480,047', 'Total equity', 39, 'Statement of Financial Position', null],
                    'total_deposits' => [36873291, '36,873,291', 'Deposits from customers', 39, 'Statement of Financial Position', null],
                    'loans_and_advances' => [31393240, '31,393,240', 'Loans and advances to customers', 39, 'Statement of Financial Position', null],
                    'interest_income' => [3996963, '3,996,963', 'Interest income', 38, 'Statement of Profit or Loss', null],
                    'operating_income' => [4359900, '4,359,900', 'Total operating income', 38, 'Statement of Profit or Loss', null],
                    'operating_expenses' => [1716897, '954,293 + 32,224 + 81,119 + 649,261', 'Personnel + Amortisation + Depreciation + Other operating expenses', 38, 'Statement of Profit or Loss', 'Excludes loan and other asset impairment charges (141,962).'],
                    'profit_before_tax' => [2501041, '2,501,041', 'Profit before taxation', 38, 'Statement of Profit or Loss', null],
                    'net_profit' => [1813114, '1,813,114', 'Profit after taxation', 38, 'Statement of Profit or Loss', null],
                ],
            ],
            'zemen-2023-24' => [
                'auditor_name' => 'HST-Audit Limited Liability Partnership',
                'bs_page' => 22,
                'pl_page' => 21,
                'metrics' => [
                    'total_assets' => [59200783, '59,200,783', 'Total assets', 22, 'Statement of Financial Position', null],
                    'total_liabilities' => [46938839, '46,938,839', 'Total liabilities', 22, 'Statement of Financial Position', null],
                    'total_equity' => [12261943, '12,261,943', 'Total equity', 22, 'Statement of Financial Position', null],
                    'total_deposits' => [43094736, '43,094,736', 'Deposits from customers (Net)', 22, 'Statement of Financial Position', null],
                    'loans_and_advances' => [35630149, '35,630,149', 'Loans and advances to customers (net)', 22, 'Statement of Financial Position', null],
                    'interest_income' => [5352881, '5,352,881', 'Interest income', 21, 'Statement of Profit or Loss', null],
                    'operating_income' => [6034306, '6,034,306', 'Total operating income', 21, 'Statement of Profit or Loss', null],
                    'operating_expenses' => [2449924, '1,424,457 + 40,631 + 146,679 + 838,157', 'Personnel + Amortisation + Depreciation + Other operating expenses', 21, 'Statement of Profit or Loss', 'Excludes loan and other asset impairment charges (266,073).'],
                    'profit_before_tax' => [3318310, '3,318,310', 'Profit before taxation', 21, 'Statement of Profit or Loss', null],
                    'net_profit' => [2392430, '2,392,430', 'Profit after income tax expense', 21, 'Statement of Profit or Loss', null],
                ],
            ],
            'coopbank-oromia-2021-22' => [
                'auditor_name' => 'Tafesse, Shisema and Ayalew Certified Partnership',
                'bs_page' => 39,
                'pl_page' => 38,
                'metrics' => [
                    'total_assets' => [114605803, '114,605,803', 'Total assets', 39, 'Statement of Financial Position', null],
                    'total_liabilities' => [103293782, '103,293,782', 'Total liabilities', 39, 'Statement of Financial Position', null],
                    'total_equity' => [11312021, '11,312,021', 'Total equity', 39, 'Statement of Financial Position', null],
                    'total_deposits' => [95839068, '95,839,068', 'Deposits from customers', 39, 'Statement of Financial Position', 'Includes Conventional (79,632,928) + IFB deposits (16,206,140) per 2022/23 comparative.'],
                    'loans_and_advances' => [82698934, '69,336,114 + 13,362,820', 'Loans and advances to customers + Interest free Financing', 39, 'Statement of Financial Position', 'Combines conventional loans and interest-free financing portfolio for year-over-year consistency.'],
                    'interest_income' => [8083608, '8,083,608', 'Interest income', 38, 'Statement of Profit or Loss', 'Corroborated by 2022/23 comparative column on p. 40.'],
                    'operating_income' => [9352497, '9,352,497', 'Total operating income', 38, 'Statement of Profit or Loss', null],
                    'operating_expenses' => [5877620, '(5,877,620)', 'Total Other Operating Expense', 38, 'Statement of Profit or Loss', 'Excludes loan and PPE impairment charges (631,627).'],
                    'profit_before_tax' => [2843250, '2,843,250', 'Profit before tax', 38, 'Statement of Profit or Loss', null],
                    'net_profit' => [2045328, '2,045,328', 'Profit for the year', 38, 'Statement of Profit or Loss', null],
                ],
            ],
            'coopbank-oromia-2022-23' => [
                'auditor_name' => 'Tafesse, Shisema and Ayalew Certified Partnership',
                'bs_page' => 41,
                'pl_page' => 40,
                'metrics' => [
                    'total_assets' => [140326367, '140,326,367', 'Total assets', 41, 'Statement of Financial Position', null],
                    'total_liabilities' => [125452418, '125,452,418', 'Total liabilities', 41, 'Statement of Financial Position', null],
                    'total_equity' => [14873949, '14,873,949', 'Total equity', 41, 'Statement of Financial Position', null],
                    'total_deposits' => [114083590, '94,666,598 + 19,416,992', 'Deposits from customers (Conv) + Interest free banking deposit', 41, 'Statement of Financial Position', 'Sum of conventional and IFB customer deposits.'],
                    'loans_and_advances' => [99673485, '83,484,631 + 16,188,854', 'Loans and advances to customers + Interest free Financing', 41, 'Statement of Financial Position', 'Sum of conventional loans and IFB financing.'],
                    'interest_income' => [12218961, '12,218,961', 'Interest income', 40, 'Statement of Profit or Loss', null],
                    'operating_income' => [13690261, '13,690,261', 'Total operating income', 40, 'Statement of Profit or Loss', null],
                    'operating_expenses' => [9330305, '(9,330,305)', 'Total Operating Expense', 40, 'Statement of Profit or Loss', 'Excludes impairment charges (971,358).'],
                    'profit_before_tax' => [3388598, '3,388,598', 'Profit before tax', 40, 'Statement of Profit or Loss', null],
                    'net_profit' => [2604169, '2,604,169', 'Profit for the year', 40, 'Statement of Profit or Loss', null],
                ],
            ],
            'coopbank-oromia-2023-24' => [
                'auditor_name' => 'Independent Auditors (Coopbank Oromia FY 2023/24)',
                'bs_page' => 40,
                'pl_page' => 39,
                'metrics' => [
                    'total_assets' => [139698907, '139,698,907', 'Total assets', 40, 'Statement of Financial Position', null],
                    'total_liabilities' => [123754774, '123,754,774', 'Total liabilities', 40, 'Statement of Financial Position', null],
                    'total_equity' => [15944133, '15,944,133', 'Total equity', 40, 'Statement of Financial Position', null],
                    'total_deposits' => [115650387, '96,969,646 + 18,680,741', 'Deposits from customers (Conv) + Interest free banking deposit', 40, 'Statement of Financial Position', 'Sum of conventional and IFB customer deposits.'],
                    'loans_and_advances' => [95997540, '81,942,607 + 14,054,933', 'Loans and advances to customers + Interest free Financing', 40, 'Statement of Financial Position', 'Sum of conventional loans and IFB financing.'],
                    'interest_income' => [14063006, '14,063,006', 'Interest income', 39, 'Statement of Profit or Loss', null],
                    'operating_income' => [13290979, '13,290,979', 'Total operating income', 39, 'Statement of Profit or Loss', null],
                    'operating_expenses' => [10193662, '(10,193,662)', 'Total Operating Expense', 39, 'Statement of Profit or Loss', 'Excludes impairment charges (582,834).'],
                    'profit_before_tax' => [2514483, '2,514,483', 'Profit before tax', 39, 'Statement of Profit or Loss', null],
                    'net_profit' => [1615452, '1,615,452', 'Profit for the year', 39, 'Statement of Profit or Loss', null],
                ],
            ],
            'coopbank-kenya-2022' => [
                'auditor_name' => 'Ernst & Young LLP',
                'bs_page' => 75,
                'pl_page' => 75,
                'metrics' => [
                    'total_assets' => [607197719, '607,197,719', 'TOTAL ASSETS', 75, 'Consolidated Statement of Financial Position', null],
                    'total_liabilities' => [499638524, '499,638,524', 'TOTAL LIABILITIES', 75, 'Consolidated Statement of Financial Position', null],
                    'total_equity' => [107559195, '107,559,195', 'TOTAL EQUITY', 75, 'Consolidated Statement of Financial Position', null],
                    'total_deposits' => [423802668, '423,802,668', 'Customer deposits', 75, 'Consolidated Statement of Financial Position', null],
                    'loans_and_advances' => [339390039, '339,390,039', 'Loans and advances to customers', 75, 'Consolidated Statement of Financial Position', null],
                    'interest_income' => [61746123, '61,746,123', 'Interest and similar income (effective interest method)', 75, 'Consolidated Statement of Profit or Loss', null],
                    'operating_income' => [71254875, '71,254,875', 'OPERATING INCOME', 75, 'Consolidated Statement of Profit or Loss', null],
                    'operating_expenses' => [42243794, '(42,243,794)', 'OPERATING EXPENSES', 75, 'Consolidated Statement of Profit or Loss', 'Reported Group OPERATING EXPENSES includes credit loss expense (8,986,581).'],
                    'profit_before_tax' => [29427222, '29,427,222', 'PROFIT BEFORE TAX', 75, 'Consolidated Statement of Profit or Loss', null],
                    'net_profit' => [22038167, '22,038,167', 'PROFIT FOR THE YEAR', 75, 'Consolidated Statement of Profit or Loss', null],
                ],
            ],
            'coopbank-kenya-2023' => [
                'auditor_name' => 'Ernst & Young LLP',
                'bs_page' => 149,
                'pl_page' => 150,
                'metrics' => [
                    'total_assets' => [672527388, '672,527,388', 'TOTAL ASSETS', 149, 'Consolidated Statement of Financial Position', null],
                    'total_liabilities' => [559217798, '559,217,798', 'TOTAL LIABILITIES', 149, 'Consolidated Statement of Financial Position', null],
                    'total_equity' => [113309590, '113,309,590', 'TOTAL EQUITY', 149, 'Consolidated Statement of Financial Position', null],
                    'total_deposits' => [451642048, '451,642,048', 'Customer deposits', 149, 'Consolidated Statement of Financial Position', null],
                    'loans_and_advances' => [374227421, '374,227,421', 'Loans and advances to customers', 149, 'Consolidated Statement of Financial Position', null],
                    'interest_income' => [69066068, '69,066,068', 'Interest and similar income (effective interest method)', 150, 'Consolidated Statement of Profit or Loss', null],
                    'operating_income' => [71682910, '71,682,910', 'OPERATING INCOME', 150, 'Consolidated Statement of Profit or Loss', null],
                    'operating_expenses' => [39664787, '(39,664,787)', 'OPERATING EXPENSES', 150, 'Consolidated Statement of Profit or Loss', 'Reported Group OPERATING EXPENSES includes net credit loss expense (5,432,683).'],
                    'profit_before_tax' => [32363848, '32,363,848', 'PROFIT BEFORE TAX', 150, 'Consolidated Statement of Profit or Loss', null],
                    'net_profit' => [23188365, '23,188,365', 'PROFIT FOR THE YEAR', 150, 'Consolidated Statement of Profit or Loss', null],
                ],
            ],
            'coopbank-kenya-2024' => [
                'auditor_name' => 'Ernst & Young LLP',
                'bs_page' => 108,
                'pl_page' => 109,
                'metrics' => [
                    'total_assets' => [743190140, '743,190,140', 'TOTAL ASSETS', 108, 'Consolidated Statement of Financial Position', null],
                    'total_liabilities' => [597938444, '597,938,444', 'TOTAL LIABILITIES', 108, 'Consolidated Statement of Financial Position', null],
                    'total_equity' => [145251696, '145,251,696', 'TOTAL EQUITY', 108, 'Consolidated Statement of Financial Position', null],
                    'total_deposits' => [506112147, '506,112,147', 'Customer deposits', 108, 'Consolidated Statement of Financial Position', null],
                    'loans_and_advances' => [373732927, '373,732,927', 'Loans and advances to customers', 108, 'Consolidated Statement of Financial Position', null],
                    'interest_income' => [86249958, '86,249,958', 'Interest and similar income (effective interest method)', 109, 'Consolidated Statement of Profit or Loss', null],
                    'operating_income' => [80775594, '80,775,594', 'OPERATING INCOME', 109, 'Consolidated Statement of Profit or Loss', null],
                    'operating_expenses' => [46817647, '(46,817,647)', 'OPERATING EXPENSES', 109, 'Consolidated Statement of Profit or Loss', 'Reported Group OPERATING EXPENSES includes net credit loss expense (8,139,821).'],
                    'profit_before_tax' => [34780319, '34,780,319', 'PROFIT BEFORE TAX', 109, 'Consolidated Statement of Profit or Loss', null],
                    'net_profit' => [25456345, '25,456,345', 'PROFIT FOR THE YEAR', 109, 'Consolidated Statement of Profit or Loss', null],
                ],
            ],
        ];

        DB::transaction(function () use ($dataset, $definitions, $calculator): void {
            $now = now();

            foreach ($dataset as $reportKey => $spec) {
                $report = AnnualReport::where('report_key', $reportKey)->first();
                if ($report === null) {
                    continue;
                }

                $report->update([
                    'auditor_name' => $spec['auditor_name'],
                    'verification_status' => 'verified',
                ]);

                $m = $spec['metrics'];

                foreach ($m as $code => [$value, $rawText, $origLabel, $pageNumber, $tableName, $note]) {
                    $def = $definitions->get($code);
                    if ($def === null) {
                        continue;
                    }

                    $metric = FinancialMetric::updateOrCreate(
                        [
                            'annual_report_id' => $report->id,
                            'metric_definition_id' => $def->id,
                            'figure_nature' => 'current',
                            'reporting_basis' => $report->reporting_basis,
                        ],
                        [
                            'bank_id' => $report->bank_id,
                            'period_start' => $report->period_start,
                            'period_end' => $report->period_end,
                            'financial_year_label' => $report->financial_year_label,
                            'value_numeric' => number_format((float) $value, 4, '.', ''),
                            'currency_code' => $report->currency_code,
                            'unit_scale' => $report->unit_scale,
                            'value_type' => 'reported',
                            'verification_status' => 'verified',
                            'verified_at' => $now,
                            'notes' => $note,
                        ]
                    );

                    MetricEvidence::updateOrCreate(
                        [
                            'financial_metric_id' => $metric->id,
                            'page_number' => $pageNumber,
                        ],
                        [
                            'annual_report_id' => $report->id,
                            'table_name' => $tableName,
                            'original_label' => $origLabel,
                            'raw_value_text' => $rawText,
                            'extraction_method' => 'verified_source',
                            'notes' => $note,
                        ]
                    );
                }

                // Deterministically compute and persist verified derived ratios
                $derivedSpecs = [
                    'roa_pct' => [
                        $calculator->returnOnAssets((string) $m['net_profit'][0], (string) $m['total_assets'][0]),
                        $spec['pl_page'],
                        "Derived: ({$m['net_profit'][1]} / {$m['total_assets'][1]}) * 100",
                        'Year-end ROA = Net Profit / Total Assets',
                    ],
                    'roe_pct' => [
                        $calculator->returnOnEquity((string) $m['net_profit'][0], (string) $m['total_equity'][0]),
                        $spec['pl_page'],
                        "Derived: ({$m['net_profit'][1]} / {$m['total_equity'][1]}) * 100",
                        'Year-end ROE = Net Profit / Total Equity',
                    ],
                    'loan_to_deposit_ratio_pct' => [
                        $calculator->loanToDepositRatio((string) $m['loans_and_advances'][0], (string) $m['total_deposits'][0]),
                        $spec['bs_page'],
                        "Derived: ({$m['loans_and_advances'][1]} / {$m['total_deposits'][1]}) * 100",
                        'LDR = Loans & Advances / Customer Deposits',
                    ],
                    'cost_to_income_ratio_pct' => [
                        $calculator->costToIncomeRatio((string) $m['operating_expenses'][0], (string) $m['operating_income'][0]),
                        $spec['pl_page'],
                        "Derived: ({$m['operating_expenses'][1]} / {$m['operating_income'][1]}) * 100",
                        'CIR = Operating Expenses / Total Operating Income',
                    ],
                ];

                foreach ($derivedSpecs as $code => [$calcResult, $pageNumber, $rawFormulaText, $label]) {
                    $def = $definitions->get($code);
                    if ($def === null || $calcResult['value'] === null) {
                        continue;
                    }

                    $metric = FinancialMetric::updateOrCreate(
                        [
                            'annual_report_id' => $report->id,
                            'metric_definition_id' => $def->id,
                            'figure_nature' => 'current',
                            'reporting_basis' => $report->reporting_basis,
                        ],
                        [
                            'bank_id' => $report->bank_id,
                            'period_start' => $report->period_start,
                            'period_end' => $report->period_end,
                            'financial_year_label' => $report->financial_year_label,
                            'value_numeric' => number_format((float) $calcResult['value'], 4, '.', ''),
                            'currency_code' => $report->currency_code,
                            'unit_scale' => 'percentage',
                            'value_type' => 'derived',
                            'verification_status' => 'verified',
                            'verified_at' => $now,
                            'notes' => 'Computed deterministically from verified reported figures (' . $calcResult['formula'] . ').',
                        ]
                    );

                    MetricEvidence::updateOrCreate(
                        [
                            'financial_metric_id' => $metric->id,
                            'page_number' => $pageNumber,
                        ],
                        [
                            'annual_report_id' => $report->id,
                            'table_name' => 'Deterministic Derived Ratio',
                            'original_label' => $label,
                            'raw_value_text' => $rawFormulaText . ' = ' . $calcResult['value'] . '%',
                            'extraction_method' => 'deterministic_formula',
                            'notes' => 'Derived in FinancialCalculatorService from verified statement figures.',
                        ]
                    );
                }
            }
        });
    }
}
