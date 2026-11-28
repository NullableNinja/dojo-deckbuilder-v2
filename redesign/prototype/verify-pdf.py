"""Check and render the two actual printable sheets for visual inspection."""
from pathlib import Path
import json
import re
from pypdf import PdfReader
import pypdfium2 as pdfium

here = Path(__file__).resolve().parent
pdf_path = here / 'output/pdf/paper-fu-prototypes-review-01.pdf'
cards = json.loads((here / 'prototype.json').read_text(encoding='utf-8'))['cards']
reader = PdfReader(pdf_path)
assert len(reader.pages) == 2, 'Expected two printable sheets'
text = '\n'.join(page.extract_text() for page in reader.pages)
normalized = re.sub(r'\s+', ' ', text).upper()
for card in cards:
    assert text.count(card['id']) == 1, f"Missing or duplicated printed front: {card['id']}"
    assert card['name'].upper() in normalized, f"Missing printed title: {card['name']}"
document = pdfium.PdfDocument(str(pdf_path))
rendered = []
for index in range(len(document)):
    page = document[index]
    image = page.render(scale=2).to_pil()
    target = here / f'output/pdf/sheet-{index + 1}.png'
    image.save(target)
    rendered.append(target.name)
    page.close()
document.close()
report = {'pass': True, 'pages': len(reader.pages), 'uniquePrintedCards': len(cards), 'renderedSheets': rendered, 'visualReview': 'Separate inspection of the rendered sheets is required.'}
(here / 'output/pdf-checks.json').write_text(json.dumps(report, indent=2) + '\n', encoding='utf-8')
print(json.dumps(report, indent=2))
