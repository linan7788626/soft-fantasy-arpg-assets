#!/usr/bin/env python3
"""Storefront release archive builder (`dist/soft-fantasy-diorama-arpg-v1.6.0.zip`).

Packages curated native source art (read-only from `sprite-catalog.json`, excluding Unity `.meta`
and excluded legacy duplicates), the standalone `dist/phaser/` WebP SDK + Tiled bundle,
kit documentation JSONs, storefront collateral (`README.md`, `README_START_HERE.md`,
`ASSETS_ROADMAP.md`, `GLOSSARY.md`, `LICENSE-ASSETS.txt`, `LICENSE_AND_PROVENANCE.md`,
`STOREFRONT_ITCH_IO.md`, `overview.png`), and a zip-local offline `preview.html`
pointing directly into `./source-assets/...`.
"""
from __future__ import annotations

import argparse
import json
import sys
import zipfile
from pathlib import Path

TOOLS_DIR = Path(__file__).resolve().parent
ROOT = TOOLS_DIR.parent
if str(TOOLS_DIR) not in sys.path:
    sys.path.insert(0, str(TOOLS_DIR))

import build_offline_catalog  # noqa: E402

CATALOG_PATH = ROOT / 'Assets/NLI_Prototype_Kit/Documentation/sprite-catalog.json'
DOC_DIR = ROOT / 'Assets/NLI_Prototype_Kit/Documentation'
DIST_PHASER_DIR = ROOT / 'dist/phaser'


def collect_curated_source_files(catalog: dict) -> dict[str, str]:
    """Map unique catalog relative paths -> clean `source-assets/<category>/<filename>` paths."""
    file_to_zip_rel: dict[str, str] = {}
    used_zip_rels: set[str] = set()

    def register(rel_file: str, category: str) -> None:
        if rel_file in file_to_zip_rel:
            return
        src_name = Path(rel_file).name
        candidate = f'source-assets/{category}/{src_name}'
        if candidate in used_zip_rels:
            parent_tag = Path(rel_file).parent.name.lower()
            candidate = f'source-assets/{category}/{parent_tag}_{src_name}'
        assert candidate not in used_zip_rels, f'Zip source filename collision: {candidate}'
        used_zip_rels.add(candidate)
        file_to_zip_rel[rel_file] = candidate

    for asset in catalog.get('assets', []):
        register(asset['file'], asset.get('category', 'misc'))
    for grp in catalog.get('clips', {}).values():
        for clip in grp.values():
            register(clip['file'], 'characters')
    for sheet in catalog.get('animSheets', []):
        register(sheet['file'], sheet.get('category', 'anim_sheets'))

    return file_to_zip_rel


def build_release_zip(out_zip: Path | None = None) -> Path:
    """Build and integrity-check the storefront release zip."""
    catalog = json.loads(CATALOG_PATH.read_text(encoding='utf-8'))
    assert DIST_PHASER_DIR.exists() and (DIST_PHASER_DIR / 'diorama-pack.json').exists(), (
        'dist/phaser/ must be built before packaging release zip (run `npm run build:phaser`).'
    )
    assert (DIST_PHASER_DIR / 'diorama-core-pack.json').exists(), (
        'dist/phaser/diorama-core-pack.json missing (run `npm run build:phaser`).'
    )

    short_ver = catalog['version'].split('-')[0]
    archive_root = f'soft-fantasy-diorama-arpg-v{short_ver}'
    zip_path = out_zip or (ROOT / 'dist' / f'{archive_root}.zip')
    zip_path.parent.mkdir(parents=True, exist_ok=True)
    if zip_path.exists():
        zip_path.unlink()

    file_to_zip_rel = collect_curated_source_files(catalog)
    zip_path_map = {rel_file: './' + zrel for rel_file, zrel in file_to_zip_rel.items()}
    zip_preview_html = build_offline_catalog.render_catalog_html(catalog, path_map=zip_path_map)

    collateral = [
        (ROOT / 'README.md', f'{archive_root}/README.md'),
        (ROOT / 'README_START_HERE.md', f'{archive_root}/README_START_HERE.md'),
        (ROOT / 'ASSETS_ROADMAP.md', f'{archive_root}/ASSETS_ROADMAP.md'),
        (ROOT / 'GLOSSARY.md', f'{archive_root}/GLOSSARY.md'),
        (ROOT / 'LICENSE-ASSETS.txt', f'{archive_root}/LICENSE-ASSETS.txt'),
        (ROOT / 'docs/LICENSE_AND_PROVENANCE.md', f'{archive_root}/LICENSE_AND_PROVENANCE.md'),
        (ROOT / 'docs/STOREFRONT_ITCH_IO.md', f'{archive_root}/STOREFRONT_ITCH_IO.md'),
        (ROOT / 'overview.png', f'{archive_root}/overview.png'),
    ]

    entry_count = 0
    with zipfile.ZipFile(zip_path, mode='w', compression=zipfile.ZIP_DEFLATED, compresslevel=6) as zf:
        for src_path, arcname in collateral:
            assert src_path.exists(), f'Missing storefront collateral file: {src_path}'
            zf.write(src_path, arcname)
            entry_count += 1

        zf.writestr(f'{archive_root}/preview.html', zip_preview_html.encode('utf-8'))
        entry_count += 1

        for src_path in sorted(DIST_PHASER_DIR.rglob('*')):
            if src_path.is_dir() or src_path.name == '.DS_Store':
                continue
            rel = src_path.relative_to(DIST_PHASER_DIR).as_posix()
            zf.write(src_path, f'{archive_root}/phaser4-sdk/{rel}')
            entry_count += 1

        for doc_path in sorted(DOC_DIR.iterdir()):
            if doc_path.is_dir() or doc_path.suffix == '.meta' or doc_path.name == '.DS_Store':
                continue
            zf.write(doc_path, f'{archive_root}/documentation/{doc_path.name}')
            entry_count += 1

        for rel_file, zrel in sorted(file_to_zip_rel.items(), key=lambda kv: kv[1]):
            src_path = ROOT / rel_file
            assert src_path.exists(), f'Missing curated source file: {rel_file}'
            zf.write(src_path, f'{archive_root}/{zrel}')
            entry_count += 1

    with zipfile.ZipFile(zip_path, mode='r') as zf:
        bad = zf.testzip()
        assert bad is None, f'Release zip CRC failure at entry: {bad}'
        names = zf.namelist()
        assert not any(n.endswith('.meta') for n in names), 'Release zip must not contain Unity .meta files'

    size_mb = zip_path.stat().st_size / (1024 * 1024)
    print(
        f'Packaged {zip_path.relative_to(ROOT)} ({size_mb:.2f} MB, {entry_count} files, '
        f'{len(file_to_zip_rel)} curated source assets, testzip=OK)'
    )
    return zip_path


def main() -> None:
    parser = argparse.ArgumentParser(description='Build storefront release zip archive under dist/')
    parser.add_argument('--out', type=Path, default=None, help='Optional custom output .zip path')
    args = parser.parse_args()
    build_release_zip(args.out)


if __name__ == '__main__':
    main()
