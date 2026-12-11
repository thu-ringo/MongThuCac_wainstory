"""Package only source/config templates; never package credentials, databases or caches."""
from pathlib import Path
import argparse
import zipfile

root = Path(__file__).resolve().parent.parent
parser = argparse.ArgumentParser()
parser.add_argument('--out', default=str(root.parent / 'Cham_Trang_source.zip'))
args = parser.parse_args()
destination = Path(args.out).resolve()
destination.parent.mkdir(parents=True, exist_ok=True)
roots = ['backend/src', 'frontend/src', 'frontend/public', 'data', 'docs', 'scripts', 'database', 'deploy', '.mvn']
top = ['README.md', '.gitignore', '.editorconfig', '.env.example', '.env.local.example',
       'start.cmd', 'stop.cmd', 'compose.yml', 'compose.production.yml', '.dockerignore', '.env.production.example', 'backend/pom.xml', 'frontend/package.json',
       'frontend/package-lock.json', 'frontend/tsconfig.json', 'frontend/next.config.ts',
       'frontend/.prettierrc.json', 'frontend/AGENTS.md']
files = [root / name for name in top]
for name in roots:
    files.extend(path for path in (root / name).rglob('*') if path.is_file())
files = sorted(set(files))
with zipfile.ZipFile(destination, 'w', zipfile.ZIP_DEFLATED) as archive:
    for path in files:
        if path.name.startswith('~$') or not path.is_file() or path.name in {'.env.local', '.env'} or '__pycache__' in path.parts:
            continue
        archive.write(path, 'cham-trang/' + path.relative_to(root).as_posix())
with zipfile.ZipFile(destination) as archive:
    assert not any(name.endswith('/.env.local') or '/runtime/' in name or '/.cache/' in name for name in archive.namelist())
    assert archive.testzip() is None
print(f'Source package: {destination} ({destination.stat().st_size:,} bytes; {len(files)} source files)')
