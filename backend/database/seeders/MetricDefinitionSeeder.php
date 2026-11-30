<?php

namespace Database\Seeders;

use App\Models\MetricDefinition;
use Illuminate\Database\Seeder;

class MetricDefinitionSeeder extends Seeder
{
    public function run(): void
    {
        $definitions = [
            [
                'code' => 'total_assets',
                'name' => 'Total Assets',
                'category' => 'balance_sheet',
                'unit_type' => 'currency',
                'formula_description' => 'Reported total assets from Statement of Financial Position.',
                'definition_notes' => 'Authoritative year-end balance sheet total assets in reporting currency and unit scale.',
                'is_derived' => false,
                'higher_is_better' => true,
                'display_order' => 1,
            ],
            [
                'code' => 'total_liabilities',
                'name' => 'Total Liabilities',
                'category' => 'balance_sheet',
                'unit_type' => 'currency',
                'formula_description' => 'Reported total liabilities from Statement of Financial Position.',
                'definition_notes' => 'Total obligations owed to depositors, creditors, and other counterparties.',
                'is_derived' => false,
                'higher_is_better' => null,
                'display_order' => 2,
            ],
            [
                'code' => 'total_equity',
                'name' => 'Total Equity',
                'category' => 'balance_sheet',
                'unit_type' => 'currency',
                'formula_description' => 'Reported total shareholders’ equity from Statement of Financial Position.',
                'definition_notes' => 'Net residual interest in assets after deducting total liabilities.',
                'is_derived' => false,
                'higher_is_better' => true,
                'display_order' => 3,
            ],
            [
                'code' => 'total_deposits',
                'name' => 'Customer Deposits',
                'category' => 'balance_sheet',
                'unit_type' => 'currency',
                'formula_description' => 'Reported deposits from customers (or total deposits where disaggregated).',
                'definition_notes' => 'Primary funding base from customer deposit accounts; excludes interbank deposits unless stated.',
                'is_derived' => false,
                'higher_is_better' => true,
                'display_order' => 4,
            ],
            [
                'code' => 'loans_and_advances',
                'name' => 'Loans and Advances to Customers',
                'category' => 'balance_sheet',
                'unit_type' => 'currency',
                'formula_description' => 'Reported net loans and advances to customers.',
                'definition_notes' => 'Net carrying amount after impairment allowance as reported on the Statement of Financial Position.',
                'is_derived' => false,
                'higher_is_better' => true,
                'display_order' => 5,
            ],
            [
                'code' => 'interest_income',
                'name' => 'Interest Income',
                'category' => 'income_statement',
                'unit_type' => 'currency',
                'formula_description' => 'Reported gross interest income (or interest and similar income).',
                'definition_notes' => 'Interest earned on loans, advances, treasury bills, and placements prior to interest expense.',
                'is_derived' => false,
                'higher_is_better' => true,
                'display_order' => 6,
            ],
            [
                'code' => 'operating_income',
                'name' => 'Total Operating Income',
                'category' => 'income_statement',
                'unit_type' => 'currency',
                'formula_description' => 'Reported total operating income per each bank’s IFRS statement of profit or loss.',
                'definition_notes' => 'Net interest income plus non-interest fee, commission, and FX income as defined in each report.',
                'is_derived' => false,
                'higher_is_better' => true,
                'display_order' => 7,
            ],
            [
                'code' => 'operating_expenses',
                'name' => 'Total Operating Expenses',
                'category' => 'income_statement',
                'unit_type' => 'currency',
                'formula_description' => 'Sum of personnel, depreciation/amortization, and other operating expenses.',
                'definition_notes' => 'Total non-interest operating expenses excluding income tax expense; see per-metric notes on impairment treatment.',
                'is_derived' => false,
                'higher_is_better' => false,
                'display_order' => 8,
            ],
            [
                'code' => 'profit_before_tax',
                'name' => 'Profit Before Tax',
                'category' => 'income_statement',
                'unit_type' => 'currency',
                'formula_description' => 'Reported profit before income tax.',
                'definition_notes' => 'Pre-tax earnings from continuing operations.',
                'is_derived' => false,
                'higher_is_better' => true,
                'display_order' => 9,
            ],
            [
                'code' => 'net_profit',
                'name' => 'Profit After Tax (Net Profit)',
                'category' => 'income_statement',
                'unit_type' => 'currency',
                'formula_description' => 'Reported profit for the year after income tax.',
                'definition_notes' => 'Bottom-line net profit attributable to the reporting entity.',
                'is_derived' => false,
                'higher_is_better' => true,
                'display_order' => 10,
            ],
            [
                'code' => 'roa_pct',
                'name' => 'Return on Assets (ROA)',
                'category' => 'ratio',
                'unit_type' => 'percentage',
                'formula_description' => '(Net Profit / Total Assets) * 100 (or report-stated ROA where explicitly disclosed).',
                'definition_notes' => 'Measures profitability relative to asset base. Derived using year-end assets unless report publishes average-asset ROA.',
                'is_derived' => true,
                'higher_is_better' => true,
                'display_order' => 11,
            ],
            [
                'code' => 'roe_pct',
                'name' => 'Return on Equity (ROE)',
                'category' => 'ratio',
                'unit_type' => 'percentage',
                'formula_description' => '(Net Profit / Total Equity) * 100 (or report-stated ROE where explicitly disclosed).',
                'definition_notes' => 'Measures return generated on shareholders’ equity.',
                'is_derived' => true,
                'higher_is_better' => true,
                'display_order' => 12,
            ],
            [
                'code' => 'loan_to_deposit_ratio_pct',
                'name' => 'Loan-to-Deposit Ratio (LDR)',
                'category' => 'ratio',
                'unit_type' => 'percentage',
                'formula_description' => '(Loans and Advances to Customers / Customer Deposits) * 100.',
                'definition_notes' => 'Indicates balance sheet liquidity and lending deployment against deposit funding.',
                'is_derived' => true,
                'higher_is_better' => null,
                'display_order' => 13,
            ],
            [
                'code' => 'cost_to_income_ratio_pct',
                'name' => 'Cost-to-Income Ratio (CIR)',
                'category' => 'ratio',
                'unit_type' => 'percentage',
                'formula_description' => '(Total Operating Expenses / Total Operating Income) * 100.',
                'definition_notes' => 'Operational efficiency ratio; lower values indicate tighter cost control relative to operating income.',
                'is_derived' => true,
                'higher_is_better' => false,
                'display_order' => 14,
            ],
        ];

        foreach ($definitions as $def) {
            MetricDefinition::updateOrCreate(
                ['code' => $def['code']],
                $def
            );
        }
    }
}
