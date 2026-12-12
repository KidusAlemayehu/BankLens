"""Generate annual-report.pdf, a small report for a bank that does not exist.

Needs PyMuPDF, which the backend image already has:
    docker run --rm --user "$(id -u):$(id -g)" -v "$PWD/e2e/fixtures:/work" \\
        --entrypoint /opt/extractor-venv/bin/python banklens-e2e-php /work/make_report.py
"""

from pathlib import Path

import fitz

STATEMENT_NOTE = "For the year ended 30 June 2024. In thousands of Birr."

PAGES = [
    ("Annual Report 2023/24", ["Sample report for automated tests. The bank and its figures are invented."], []),
    ("Statement of Profit or Loss", [STATEMENT_NOTE], [
        ("Interest income", "5,120,400"),
        ("Total operating income", "4,310,250"),
        ("Profit for the year", "1,204,600"),
    ]),
    ("Statement of Financial Position", [STATEMENT_NOTE], [
        ("Total assets", "48,615,300"),
        ("Total liabilities", "41,200,100"),
        ("Total equity", "7,415,200"),
    ]),
    ("Management commentary", [
        "Management opened fourteen new branches in rural districts during the year.",
        "The expansion was funded from retained earnings and customer deposits.",
        "Management expects the new branches to break even within three years.",
    ], []),
]

document = fitz.open()
for title, paragraphs, rows in PAGES:
    page = document.new_page()
    page.insert_text((72, 80), title, fontsize=18)
    y = 115
    for paragraph in paragraphs:
        page.insert_text((72, y), paragraph, fontsize=11)
        y += 18
    y += 12
    for label, value in rows:
        page.insert_text((72, y), label, fontsize=11)
        page.insert_text((400, y), value, fontsize=11)
        y += 20

document.set_metadata({"title": "BankLens browser test report"})
document.save(Path(__file__).with_name("annual-report.pdf"), garbage=4, deflate=True, no_new_id=True)
