"""Verify the generated sample and render a contact sheet. Requires PyMuPDF and Pillow."""
from io import BytesIO
from pathlib import Path
from xml.etree import ElementTree as ET
from zipfile import ZipFile
import re

import fitz
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[2] / 'docs' / 'verification' / 'presentation'
NS = {'c': 'http://schemas.openxmlformats.org/drawingml/2006/chart'}

with ZipFile(ROOT / 'Sales.pptx') as package:
    names = package.namelist()
    for name in names:
        if name.endswith(('.xml', '.rels')):
            ET.fromstring(package.read(name))
    slides = [n for n in names if re.fullmatch(r'ppt/slides/slide\d+\.xml', n)]
    charts = [n for n in names if re.fullmatch(r'ppt/charts/chart\d+\.xml', n)]
    books = [n for n in names if re.fullmatch(r'ppt/embeddings/.*\.xlsx', n)]
    assert len(slides) == 12 and len(charts) == 2 and len(books) == 2
    chart_xml = package.read(charts[0]).decode('utf-8')
    assert '16A34A' in chart_xml and '<c:barChart>' in chart_xml
    for name in charts:
        chart = ET.fromstring(package.read(name))
        values = [float(v.text) for v in chart.findall('.//c:numCache/c:pt/c:v', NS)]
        assert values == [100, 120, 90, 150], (name, values)
    for name in books:
        with ZipFile(BytesIO(package.read(name))) as book:
            assert 'xl/worksheets/sheet1.xml' in book.namelist()

with fitz.open(ROOT / 'Sales.pdf') as pdf:
    assert len(pdf) == 12
    assert '460' in pdf[1].get_text() and '66.67%' in pdf[9].get_text()
    sheet = Image.new('RGB', (4 * 332, 3 * 210), '#e7eaf0')
    draw = ImageDraw.Draw(sheet)
    for i, page in enumerate(pdf):
        assert abs(page.rect.width - 960) < 1 and abs(page.rect.height - 540) < 1
        assert page.get_text().strip(), f'Empty page {i + 1}'
        for block in page.get_text('dict')['blocks']:
            for line in block.get('lines', []):
                for span in line['spans']:
                    x0, y0, x1, y1 = span['bbox']
                    assert x0 >= -1 and y0 >= -1 and x1 <= 961 and y1 <= 541, (i + 1, span['bbox'])
        pix = page.get_pixmap(matrix=fitz.Matrix(1/3, 1/3), alpha=False)
        image = Image.frombytes('RGB', (pix.width, pix.height), pix.samples)
        x, y = (i % 4) * 332 + 6, (i // 4) * 210 + 6
        sheet.paste(image, (x, y))
        draw.text((x, y + 181), str(i + 1), fill='#26364b')
        if i == 2:
            page.get_pixmap(matrix=fitz.Matrix(1, 1), alpha=False).save(ROOT / 'slide-03-preview.png')
    sheet.save(ROOT / 'contact-sheet.png')

print('Verified 12 PDF pages, 12 PPTX slides, 2 native charts and 2 embedded workbooks.')
