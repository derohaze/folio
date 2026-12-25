"""Report missing translation keys, unused keys and hard-coded Arabic UI text."""
import re, pathlib

root = pathlib.Path('src')
entry = re.compile(r"'((?:[^'\\]|\\.)*(?:[^'\\]))'\s*:\s*'((?:[^'\\]|\\.)*)'")

def parse(path):
    text = path.read_text(encoding='utf-8')
    return {key.replace("\\'", "'"): value.replace("\\'", "'") for key, value in entry.findall(text)}

en = parse(root / 'i18n/locales/en.ts')
ar = parse(root / 'i18n/locales/ar.ts')
print('keys: en=%d ar=%d' % (len(en), len(ar)))
print('missing in ar:', sorted(k for k in en if k not in ar))
print('extra in ar:', sorted(k for k in ar if k not in en))
print('untranslated ar:', [k for k, v in ar.items() if v == k])

used = set()
for path in root.rglob('*.tsx'):
    used |= set(re.findall(r"\bt\(\s*'((?:[^'\\]|\\.)*)'", path.read_text(encoding='utf-8')))
print('used in code but missing in en:', sorted(used - set(en)))

print('hard-coded Arabic outside locales:')
for path in root.rglob('*.ts*'):
    if path.suffix not in ('.ts', '.tsx') or 'i18n' in str(path):
        continue
    if path.name in ('templateSamples.ts', 'templateCatalog.ts', 'wordTemplates.ts', 'excelTemplates.ts', 'report.ts', 'pdfArtwork.ts', 'wordTypes.ts'):
        continue
    for number, line in enumerate(path.read_text(encoding='utf-8').splitlines(), 1):
        if re.search('[\u0600-\u06ff]', line):
            print('  %s:%d: %s' % (path, number, line.strip()[:140]))
