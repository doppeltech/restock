"""Run after npm run build. Only include the files needed by a store owner."""
import re
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED

root = Path(__file__).resolve().parent.parent
files = [
    'README.md', 'README.tr.md', 'LICENSE', 'CONTRIBUTING.md', 'docs/operations.md',
    'apps-script/Code.gs', 'shopify/restock.liquid',
    'docs/email-en.png', 'docs/email-tr.png', 'docs/form-en.png', 'docs/form-tr.png',
    'dist/setup.html'
]
with ZipFile(root / 'dist/doppel-restock.zip', 'w', compression=ZIP_DEFLATED) as bundle:
    for name in files:
        bundle.write(root / name, name.removeprefix('dist/'))
with ZipFile(root / 'dist/doppel-restock.zip') as bundle:
    assert bundle.testzip() is None
    for guide in ['README.md', 'README.tr.md']:
        for link in re.findall(r'\]\(([^)]+)\)', bundle.read(guide).decode('utf-8')):
            if not link.startswith('https://'):
                assert link in bundle.namelist(), f'Missing release file: {link}'
print('Built and checked dist/doppel-restock.zip')
