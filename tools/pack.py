#!/usr/bin/env python3
"""Makes the package for the Chrome Web Store: dist/betterIS-<version>.zip with only what the extension needs.

    python3 tools/pack.py
"""
import json, pathlib, subprocess, zipfile

ROOT = pathlib.Path(__file__).resolve().parent.parent
FOLDERS, KINDS = ('app', 'core', 'viewer', 'vendor', 'icons'), {'.js', '.mjs', '.html', '.css', '.json', '.png'}


def tracked():
    """What git knows: a stray file on the disk is never packed."""
    return {ROOT / f for f in subprocess.run(['git', 'ls-files', '-z'], cwd=ROOT, check=True, capture_output=True, text=True).stdout.split('\0') if f}


def files():
    known = tracked()
    yield from sorted(p for p in ROOT.iterdir() if p in known and p.is_file() and (p.suffix in KINDS or p.name.startswith('LICENSE')))
    for folder in FOLDERS:
        yield from sorted(p for p in (ROOT / folder).rglob('*') if p in known and p.is_file() and not p.name.startswith('.'))


def pack(to=ROOT / 'dist'):
    manifest = json.loads((ROOT / 'manifest.json').read_text())
    if manifest['version'] not in (ROOT / 'app/notices.js').read_text():
        raise SystemExit('manifest.json a app/notices.js mají různou verzi.')
    to.mkdir(exist_ok=True)
    out = to / f"betterIS-{manifest['version']}.zip"
    with zipfile.ZipFile(out, 'w', zipfile.ZIP_DEFLATED) as z:
        for p in files():
            z.write(p, p.relative_to(ROOT).as_posix())
    return out


if __name__ == '__main__':
    made = pack()
    print(made.relative_to(ROOT), f'{made.stat().st_size / 1e6:.1f} MB')
