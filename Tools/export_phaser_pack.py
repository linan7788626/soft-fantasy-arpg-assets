"""Export Phaser 4 MultiAtlas (PNG showcase + WebP dist/phaser/ SDK), TileSprites, dungeon-config.json, TS types, and Tiled .tsx.

Uses Python Pillow (Image.Resampling.LANCZOS) directly with zero browser runtime.
Native source PNG/JPG files under Assets/ are never modified.
"""
from __future__ import annotations

import argparse
import json
import os
import shutil
import sys
import xml.etree.ElementTree as ET
from pathlib import Path

from PIL import Image

TOOLS_DIR = Path(__file__).resolve().parent
ROOT = TOOLS_DIR.parent
if str(TOOLS_DIR) not in sys.path:
    sys.path.insert(0, str(TOOLS_DIR))

import wall_geometry  # noqa: E402

DOC_DIR = ROOT / 'Assets/NLI_Prototype_Kit/Documentation'
CATALOG_PATH = DOC_DIR / 'sprite-catalog.json'
WORLD_SPEC_PATH = DOC_DIR / 'world-spec.json'
SFX_CUES_PATH = DOC_DIR / 'sfx-cues.json'
OUT_DIR = ROOT / 'Prototypes/PhaserDungeon/assets'
SDK_SRC_DIR = ROOT / 'Prototypes/PhaserDungeon/sdk'
DIST_PHASER_DIR = ROOT / 'dist/phaser'

VFX_ANIM_MAP = {
    'vfx_slash': 'vfx-slash-arc',
    'vfx_explosion': 'vfx-bomb-explosion',
    'vfx_leaves': 'vfx-bush-leaves',
    'vfx_water_splash': 'vfx-water-splash',
    'vfx_sparks': 'vfx-pickup-sparkle',
}

MAX_PAGE = 2048
MIN_PAGE = 256
PAD = 4
ATLAS_DENSITY = 2.0
DIRECTIONS = ('south', 'north', 'east', 'west')


def round_half_up(value: float) -> int:
    """Round positive dimensions half-up to stay consistent with canvas exports."""
    return int(value + 0.5)


def next_pow2(n: int) -> int:
    """Return smallest power of two >= n clamped between MIN_PAGE and MAX_PAGE."""
    p = MIN_PAGE
    while p < n and p < MAX_PAGE:
        p *= 2
    return min(MAX_PAGE, p)


def compute_anim_sheet_pack_scale(sheet: dict) -> float:
    """Compute one uniform native->atlas scale for all frames of an animSheet."""
    target_scale = min(1.0, float(sheet['pixelScale']) * ATLAS_DENSITY)
    if sheet['category'] in ('tiles', 'vfx'):
        sheet_max_dim = max(max(int(f['rect'][2]), int(f['rect'][3])) for f in sheet['frames'])
        target_scale = min(target_scale, float(sheet['packMaxDim']) / float(sheet_max_dim))
    return target_scale


def collect_frames_to_pack(catalog: dict) -> list[dict]:
    """Collect all sprite, static_enemy_ref, hero clip, combat, and animSheet frames with uniform actor scale."""
    frames: list[dict] = []
    seen_names: set[str] = set()

    def push_frame(entry: dict) -> None:
        name = entry['filename']
        assert name not in seen_names, f'Duplicate packed frame name: {name}'
        seen_names.add(name)
        frames.append(entry)

    slime_1 = next((a for a in catalog['assets'] if a['id'] == 'slime_1'), None)
    slime_pack_scale = (
        min(1.0, (float(slime_1['displayWidth']) / float(slime_1['rect'][2])) * ATLAS_DENSITY)
        if slime_1 is not None
        else None
    )

    for asset in catalog['assets']:
        if asset['role'] not in ('sprite', 'static_enemy_ref'):
            continue
        frame_item = {
            'filename': asset['id'],
            'file': asset['file'],
            'rect': asset['rect'],
            'pivot': asset['pivot'],
            'maxDim': int(asset['packMaxDim']),
        }
        if slime_pack_scale is not None and asset['id'] in ('slime_1', 'slime_2', 'slime_3'):
            frame_item['packScale'] = slime_pack_scale
        push_frame(frame_item)

    for group_key, kind_name in (('walks', 'walk'), ('pushes', 'push'), ('idles', 'idle')):
        for direction, clip in catalog['clips'][group_key].items():
            clip_pack_scale = min(1.0, float(clip['pixelScale']) * ATLAS_DENSITY)
            for frame in clip['frames']:
                push_frame({
                    'filename': f'hero_{kind_name}_{direction}_{frame["index"]}',
                    'file': clip['file'],
                    'rect': frame['rect'],
                    'pivot': frame['pivot'],
                    'maxDim': int(clip['packMaxDim']),
                    'packScale': clip_pack_scale,
                })

    for direction, actions in catalog['combat']['heroActions'].items():
        for action_name in ('attack', 'hurt'):
            for idx, pose in enumerate(actions[action_name]):
                push_frame({
                    'filename': f'hero_{action_name}_{direction}_{idx}',
                    'file': pose['file'],
                    'rect': pose['rect'],
                    'pivot': pose['pivot'],
                    'maxDim': int(pose['packMaxDim']),
                    'packScale': min(1.0, float(pose['scale']) * ATLAS_DENSITY),
                })

    for sheet in catalog.get('animSheets', []):
        sheet_pack_scale = compute_anim_sheet_pack_scale(sheet)
        for frame in sheet['frames']:
            push_frame({
                'filename': frame['name'],
                'file': sheet['file'],
                'rect': frame['rect'],
                'pivot': frame['pivot'],
                'maxDim': int(sheet['packMaxDim']),
                'packScale': sheet_pack_scale,
            })

    return frames


def shelf_pack_frames(frames: list[dict]) -> list[dict]:
    """Shelf-pack scaled frames tallest-first across 2048x2048 max pages."""
    prepared: list[dict] = []
    for item in frames:
        _, _, sw, sh = item['rect']
        ratio = float(item['packScale']) if 'packScale' in item else min(1.0, item['maxDim'] / max(sw, sh))
        dw = max(1, round_half_up(sw * ratio))
        dh = max(1, round_half_up(sh * ratio))
        assert dw + 2 * PAD <= MAX_PAGE and dh + 2 * PAD <= MAX_PAGE, (
            f'Scaled frame {item["filename"]} ({dw}x{dh}) exceeds MAX_PAGE={MAX_PAGE} with PAD={PAD}'
        )
        prepared.append({**item, 'dw': dw, 'dh': dh})

    prepared.sort(key=lambda it: (-it['dh'], -it['dw'], it['filename']))

    pages: list[dict] = []
    cur = {'placements': [], 'x': PAD, 'y': PAD, 'row_h': 0, 'max_x': 0, 'max_y': 0}

    for item in prepared:
        dw, dh = item['dw'], item['dh']
        if cur['x'] + dw + PAD > MAX_PAGE:
            cur['x'] = PAD
            cur['y'] += cur['row_h'] + PAD
            cur['row_h'] = 0
        if cur['y'] + dh + PAD > MAX_PAGE:
            pages.append(cur)
            cur = {'placements': [], 'x': PAD, 'y': PAD, 'row_h': 0, 'max_x': 0, 'max_y': 0}

        cur['placements'].append({**item, 'px': cur['x'], 'py': cur['y']})
        cur['x'] += dw + PAD
        cur['row_h'] = max(cur['row_h'], dh)
        cur['max_x'] = max(cur['max_x'], cur['x'])
        cur['max_y'] = max(cur['max_y'], cur['y'] + cur['row_h'] + PAD)

    if cur['placements']:
        pages.append(cur)
    return pages


def export_tile_textures(
    tile_assets: list[dict],
    out_dir: Path,
    dist_tiles_dir: Path,
) -> tuple[dict[str, str], int, dict[str, str], int]:
    """Downscale and save role=='tile' assets as JPEG (showcase) and WebP (dist/phaser/tiles/)."""
    dist_tiles_dir.mkdir(parents=True, exist_ok=True)
    for stale in dist_tiles_dir.glob('*.webp'):
        stale.unlink()
    tile_map: dict[str, str] = {}
    webp_tile_map: dict[str, str] = {}
    jpeg_bytes = 0
    webp_bytes = 0
    for asset in tile_assets:
        spec = asset['tileExport']
        out_name = spec['out']
        webp_name = f'{Path(out_name).stem}.webp'
        width = int(spec['width'])
        height = int(spec['height'])
        quality = max(1, min(100, round(float(spec['quality']) * 100)))
        src_path = ROOT / asset['file']
        out_path = out_dir / out_name
        webp_path = dist_tiles_dir / webp_name
        with Image.open(src_path) as im:
            resized = im.convert('RGB').resize((width, height), Image.Resampling.LANCZOS)
            resized.save(out_path, format='JPEG', quality=quality, optimize=True)
            resized.save(webp_path, format='WEBP', lossless=False, quality=90, method=4)
        tile_map[asset['id']] = out_name
        webp_tile_map[asset['id']] = f'tiles/{webp_name}'
        jpeg_bytes += out_path.stat().st_size
        webp_bytes += webp_path.stat().st_size
    return tile_map, jpeg_bytes, webp_tile_map, webp_bytes


def render_atlas_pages(
    pages: list[dict],
    out_dir: Path,
    dist_dir: Path,
) -> tuple[list[dict], list[dict], int, list[dict], list[dict], int, dict[str, tuple[str, dict]]]:
    """Composite MultiAtlas RGBA pages as lossless PNG (showcase) and WebP (dist/phaser/)."""
    for stale_png in out_dir.glob('dungeon-atlas-*.png'):
        stale_png.unlink()
    dist_dir.mkdir(parents=True, exist_ok=True)
    for stale_webp in dist_dir.glob('diorama-atlas-*.webp'):
        stale_webp.unlink()

    img_cache: dict[str, Image.Image] = {}
    textures: list[dict] = []
    page_stats: list[dict] = []
    webp_textures: list[dict] = []
    webp_page_stats: list[dict] = []
    frame_lookup: dict[str, tuple[str, dict]] = {}
    atlas_bytes = 0
    webp_atlas_bytes = 0

    try:
        for idx, page in enumerate(pages):
            pw = next_pow2(page['max_x'])
            ph = next_pow2(page['max_y'])
            canvas = Image.new('RGBA', (pw, ph), (0, 0, 0, 0))
            frames_json: list[dict] = []
            image_name = f'dungeon-atlas-{idx}.png'
            webp_image_name = f'diorama-atlas-{idx}.webp'

            for item in page['placements']:
                rel_file = item['file']
                if rel_file not in img_cache:
                    with Image.open(ROOT / rel_file) as opened:
                        img_cache[rel_file] = opened.convert('RGBA')
                src_img = img_cache[rel_file]

                sx, sy, sw, sh = item['rect']
                dw, dh = item['dw'], item['dh']
                px, py = item['px'], item['py']
                cropped = src_img.crop((sx, sy, sx + sw, sy + sh))
                if (dw, dh) != (sw, sh):
                    cropped = cropped.resize((dw, dh), Image.Resampling.LANCZOS)
                canvas.paste(cropped, (px, py))

                frame_entry = {
                    'filename': item['filename'],
                    'rotated': False,
                    'trimmed': False,
                    'sourceSize': {'w': dw, 'h': dh},
                    'spriteSourceSize': {'x': 0, 'y': 0, 'w': dw, 'h': dh},
                    'frame': {'x': px, 'y': py, 'w': dw, 'h': dh},
                    'anchor': {
                        'x': round(float(item['pivot'][0]), 4),
                        'y': round(float(item['pivot'][1]), 4),
                    },
                }
                frames_json.append(frame_entry)
                frame_lookup[item['filename']] = (image_name, frame_entry['frame'])

            out_path = out_dir / image_name
            canvas.save(out_path, format='PNG', optimize=True, compress_level=9)
            atlas_bytes += out_path.stat().st_size

            webp_path = dist_dir / webp_image_name
            canvas.save(webp_path, format='WEBP', lossless=False, quality=90, alpha_quality=95, method=4)
            webp_atlas_bytes += webp_path.stat().st_size

            textures.append({
                'image': image_name,
                'format': 'RGBA8888',
                'size': {'w': pw, 'h': ph},
                'scale': 1,
                'frames': frames_json,
            })
            page_stats.append({
                'image': image_name,
                'size': [pw, ph],
                'frames': len(frames_json),
            })
            webp_textures.append({
                'image': webp_image_name,
                'format': 'RGBA8888',
                'size': {'w': pw, 'h': ph},
                'scale': 1,
                'frames': frames_json,
            })
            webp_page_stats.append({
                'image': webp_image_name,
                'size': [pw, ph],
                'frames': len(frames_json),
            })
    finally:
        for im in img_cache.values():
            im.close()

    return textures, page_stats, atlas_bytes, webp_textures, webp_page_stats, webp_atlas_bytes, frame_lookup


def build_anims(catalog: dict, packed_names: set[str]) -> list[dict]:
    """Derive Phaser 3 animation definitions directly from sprite-catalog.json clips and combat."""
    anims: list[dict] = []
    clips = catalog['clips']
    combat = catalog['combat']

    for direction in DIRECTIONS:
        walk = clips['walks'][direction]
        push = clips['pushes'][direction]
        idle = clips['idles'][direction]
        actions = combat['heroActions'][direction]

        anims.append({
            'key': f'hero-walk-{direction}',
            'frames': [f'hero_walk_{direction}_{f["index"]}' for f in walk['frames']],
            'frameRate': int(walk['fps']),
            'repeat': -1,
        })
        anims.append({
            'key': f'hero-push-{direction}',
            'frames': [f'hero_push_{direction}_{f["index"]}' for f in push['frames']],
            'frameRate': int(push['fps']),
            'repeat': -1,
        })
        idle_frames = [f'hero_idle_{direction}_{f["index"]}' for f in idle['frames']]
        breathe_frame = f'hero_breathe_{direction}_0'
        if breathe_frame in packed_names:
            idle_frames.append(breathe_frame)
            idle_fps = 2
            idle_repeat = -1
        else:
            idle_fps = int(idle['fps'])
            idle_repeat = 0
        anims.append({
            'key': f'hero-idle-{direction}',
            'frames': idle_frames,
            'frameRate': idle_fps,
            'repeat': idle_repeat,
        })
        anims.append({
            'key': f'hero-attack-{direction}',
            'frames': [f'hero_attack_{direction}_{i}' for i in range(len(actions['attack']))],
            'frameRate': int(combat['fps']['attack']),
            'repeat': 0,
        })
        anims.append({
            'key': f'hero-hurt-{direction}',
            'frames': [f'hero_hurt_{direction}_{i}' for i in range(len(actions['hurt']))],
            'frameRate': int(combat['fps']['hurt']),
            'repeat': 0,
        })

    anims.append({
        'key': 'slime-idle',
        'frames': ['slime_1', 'slime_2', 'slime_3', 'slime_2'],
        'frameRate': 6,
        'repeat': -1,
    })

    seen_anim_keys = {a['key'] for a in anims}
    for sheet in catalog.get('animSheets', []):
        frame_by_idx = {f['index']: f['name'] for f in sheet['frames']}
        for anim in sheet.get('anims', []):
            key = anim['key']
            assert key not in seen_anim_keys, f'Duplicate animation key: {key}'
            seen_anim_keys.add(key)
            resolved_frames = [
                frame_by_idx[ref] if isinstance(ref, int) else str(ref)
                for ref in anim['frames']
            ]
            anims.append({
                'key': key,
                'frames': resolved_frames,
                'frameRate': float(anim['frameRate']),
                'repeat': int(anim['repeat']),
            })

    for anim in anims:
        for frame_name in anim['frames']:
            assert frame_name in packed_names, f'Animation {anim["key"]} references missing frame {frame_name}'

    return anims


def build_catalog_meta(catalog: dict) -> dict:
    """Build compact per-asset, clip, and combat metadata for the Phaser Pack Inspector."""
    assets_meta: dict[str, dict] = {}
    for entry in catalog['assets']:
        meta = {
            'id': entry['id'],
            'category': entry['category'],
            'role': entry['role'],
            'sourcePack': entry['sourcePack'],
            'displayWidth': entry['displayWidth'],
            'tileFootprint': entry['tileFootprint'],
            'pivot': entry['pivot'],
            'nativeSize': entry['nativeSize'],
            'rect': entry['rect'],
            'packMaxDim': entry['packMaxDim'],
        }
        if 'seamlessAxis' in entry:
            meta['seamlessAxis'] = entry['seamlessAxis']
        if 'seamlessCertified' in entry:
            meta['seamlessCertified'] = entry['seamlessCertified']
        if 'tileSeamScore' in entry:
            meta['tileSeamScore'] = entry['tileSeamScore']
        if entry.get('alphaEdgeWarning'):
            meta['alphaEdgeWarning'] = True
        assets_meta[entry['id']] = meta

    clips_meta: dict[str, dict] = {}
    for group_key in ('walks', 'pushes', 'idles'):
        clips_meta[group_key] = {
            direction: {
                'fps': clip['fps'],
                'idleFrame': clip['idleFrame'],
                'displayHeight': clip['displayHeight'],
                'pixelScale': clip['pixelScale'],
                'frameCount': len(clip['frames']),
            }
            for direction, clip in catalog['clips'][group_key].items()
        }

    combat_actions_meta: dict[str, dict] = {}
    for direction, actions in catalog['combat']['heroActions'].items():
        combat_actions_meta[direction] = {
            action_name: [
                {
                    'frame': f'hero_{action_name}_{direction}_{idx}',
                    'scale': pose['scale'],
                    'pivot': pose['pivot'],
                    'rect': pose['rect'],
                }
                for idx, pose in enumerate(poses)
            ]
            for action_name, poses in actions.items()
        }

    anim_sheets_meta: dict[str, dict] = {}
    for sheet in catalog.get('animSheets', []):
        anim_sheets_meta[sheet['id']] = {
            'id': sheet['id'],
            'category': sheet['category'],
            'sourcePack': sheet['sourcePack'],
            'displayWidth': sheet['displayWidth'],
            'pixelScale': sheet['pixelScale'],
            'packScale': round(compute_anim_sheet_pack_scale(sheet), 6),
            'tileFootprint': sheet['tileFootprint'],
            'pivot': sheet['pivot'],
            'frameCount': sheet['frameCount'],
            'frameNames': [f['name'] for f in sheet['frames']],
            'anims': sheet['anims'],
        }

    return {
        'categories': catalog['categories'],
        'categoryCounts': catalog['categoryCounts'],
        'sourceCounts': catalog['sourceCounts'],
        'assets': assets_meta,
        'clips': clips_meta,
        'animSheets': anim_sheets_meta,
        'combat': {
            'fps': catalog['combat']['fps'],
            'heroActions': combat_actions_meta,
        },
    }


def compute_raw_kit_bytes(catalog: dict) -> int:
    """Count total unique native bytes across all catalog assets, clip sheets, and animSheets."""
    unique_files: dict[str, int] = {}
    for asset in catalog['assets']:
        unique_files[asset['file']] = int(asset['bytes'])
    for group in catalog['clips'].values():
        for clip in group.values():
            unique_files[clip['file']] = int(clip['bytes'])
    for sheet in catalog.get('animSheets', []):
        unique_files[sheet['file']] = int(sheet['bytes'])
    return sum(unique_files.values())


def write_tiled_tsx(
    catalog: dict,
    frame_lookup: dict[str, tuple[str, dict]],
    out_dir: Path,
) -> Path:
    """Export Prototypes/PhaserDungeon/assets/diorama-tileset.tsx as a Tiled collection-of-images."""
    entries = [
        asset for asset in catalog['assets']
        if asset['role'] in ('tile', 'sprite', 'static_enemy_ref')
    ]
    max_w = 512
    max_h = 512
    for asset in entries:
        if asset['role'] == 'tile':
            w = int(asset['tileExport']['width'])
            h = int(asset['tileExport']['height'])
        else:
            w, h = int(asset['nativeSize'][0]), int(asset['nativeSize'][1])
        max_w = max(max_w, w)
        max_h = max(max_h, h)

    tileset = ET.Element('tileset', {
        'version': '1.10',
        'tiledversion': '1.11.0',
        'name': 'nli-diorama-pack',
        'tilewidth': str(max_w),
        'tileheight': str(max_h),
        'tilecount': str(len(entries)),
        'columns': '0',
    })
    ET.SubElement(tileset, 'grid', {'orientation': 'orthogonal', 'width': '1', 'height': '1'})

    for tid, asset in enumerate(entries):
        tile_el = ET.SubElement(tileset, 'tile', {'id': str(tid), 'type': asset['category']})
        props_el = ET.SubElement(tile_el, 'properties')
        prop_pairs = [
            ('assetId', 'string', asset['id']),
            ('category', 'string', asset['category']),
            ('role', 'string', asset['role']),
            ('sourcePack', 'string', asset['sourcePack']),
            ('displayWidth', 'float', str(asset['displayWidth'])),
            ('tileFootprint', 'string', json.dumps(asset['tileFootprint'])),
            ('pivotX', 'float', str(asset['pivot'][0])),
            ('pivotY', 'float', str(asset['pivot'][1])),
        ]
        if asset['id'] in frame_lookup:
            atlas_img, atlas_rect = frame_lookup[asset['id']]
            prop_pairs.append(('atlasPage', 'string', atlas_img))
            prop_pairs.append(('atlasRect', 'string', json.dumps(atlas_rect)))

        for name, ptype, val in prop_pairs:
            ET.SubElement(props_el, 'property', {'name': name, 'type': ptype, 'value': val})

        if asset['role'] == 'tile':
            spec = asset['tileExport']
            img_source = spec['out']
            img_w = str(int(spec['width']))
            img_h = str(int(spec['height']))
        else:
            abs_src = ROOT / asset['file']
            img_source = Path(os.path.relpath(abs_src, out_dir)).as_posix()
            img_w = str(int(asset['nativeSize'][0]))
            img_h = str(int(asset['nativeSize'][1]))

        ET.SubElement(tile_el, 'image', {
            'source': img_source,
            'width': img_w,
            'height': img_h,
        })

    ET.indent(tileset, space='  ')
    tsx_path = out_dir / 'diorama-tileset.tsx'
    xml_body = '<?xml version="1.0" encoding="UTF-8"?>\n' + ET.tostring(tileset, encoding='unicode') + '\n'
    tsx_path.write_text(xml_body, encoding='utf-8')
    return tsx_path


def generate_typescript_defs(
    catalog: dict,
    anims: list[dict],
    packed_names: list[str],
    tile_ids: list[str],
) -> str:
    """Generate strict TypeScript definitions for the Phaser 4 Diorama SDK."""
    def union_block(name: str, values: list[str]) -> str:
        quoted = '\n'.join(f'  | {json.dumps(v)}' for v in sorted(set(values)))
        return f'export type {name} =\n{quoted};\n'

    asset_ids = [a['id'] for a in catalog['assets'] if a['role'] in ('sprite', 'static_enemy_ref')]
    anim_keys = [a['key'] for a in anims]

    parts = [
        '// Auto-generated by Tools/export_phaser_pack.py — do not edit by hand.',
        "import type * as Phaser from 'phaser';",
        '',
        union_block('DioramaAssetId', asset_ids),
        union_block('DioramaFrameName', packed_names),
        union_block('DioramaTileId', tile_ids),
        union_block('DioramaAnimKey', anim_keys),
        '''export interface DioramaAssetCalibration {
  category: string;
  role: string;
  displayWidth: number;
  tileFootprint: [number, number];
  pivot: [number, number];
}

export interface DioramaAnimDef {
  key: DioramaAnimKey;
  frames: DioramaFrameName[];
  frameRate: number;
  repeat: number;
}

export interface DioramaPackManifest {
  version: string;
  styleCode: string;
  phaserMajor: 4;
  cellPx: number;
  atlasDensity: number;
  textures: {
    atlas: string;
    tiles: Record<DioramaTileId, string>;
  };
  stats: {
    total_frames: number;
    atlas_pages: Array<{ image: string; size: [number, number]; frames: number }>;
    raw_kit_bytes: number;
    packed_webp_bytes: number;
    savings_percent: number;
  };
  anims: DioramaAnimDef[];
  vfxAnimMap: Record<string, DioramaAnimKey>;
  assets: Record<string, DioramaAssetCalibration>;
  animSheets: Record<string, {
    category: string;
    displayWidth: number;
    tileFootprint: [number, number];
    pivot: [number, number];
    frameCount: number;
    anims: DioramaAnimKey[];
  }>;
  sfxCues: Record<string, unknown>;
  calibration: {
    pushContactOffsets: Record<'north' | 'south' | 'east' | 'west', { dx: number; dy: number }>;
  };
}

export const DIORAMA_ATLAS_KEY: string;
export const VFX_FLIPBOOK_MAP: Readonly<Record<string, string>>;

export function getTileTextureKey(tileId: DioramaTileId | string): string;
export function getActorScale(pack: Pick<DioramaPackManifest, 'atlasDensity'>): number;

export function preloadDioramaPack(
  scene: Phaser.Scene,
  options?: {
    baseUrl?: string;
    packKey?: string;
    atlasKey?: string;
    atlasJson?: string;
    packJson?: string;
    packData?: DioramaPackManifest | null;
  }
): void;

export function loadDioramaTilesFromPack(
  scene: Phaser.Scene,
  pack: Pick<DioramaPackManifest, 'textures'>,
  options?: {
    baseUrl?: string;
    start?: boolean;
    onComplete?: () => void;
  }
): Array<[string, string]>;

export function registerDioramaAnims(
  scene: Phaser.Scene,
  pack: Pick<DioramaPackManifest, 'anims'>,
  options?: { atlasKey?: string }
): string[];

export function createActorSprite(
  scene: Phaser.Scene,
  pack: Pick<DioramaPackManifest, 'atlasDensity'>,
  x: number,
  y: number,
  initialFrame: DioramaFrameName | string,
  options?: { atlasKey?: string; scaleMultiplier?: number }
): Phaser.GameObjects.Sprite;

export function createPropSprite(
  scene: Phaser.Scene,
  pack: Pick<DioramaPackManifest, 'assets'>,
  x: number,
  y: number,
  assetId: DioramaAssetId | string,
  options?: { atlasKey?: string; displayWidth?: number | null }
): Phaser.GameObjects.Sprite;

export function spawnDioramaVfx(
  scene: Phaser.Scene,
  pack: Partial<Pick<DioramaPackManifest, 'vfxAnimMap'>>,
  options: {
    x: number;
    y: number;
    assetId?: string;
    animKey?: DioramaAnimKey | string | null;
    size?: number;
    duration?: number;
    rise?: number;
    direction?: 'north' | 'south' | 'east' | 'west' | null;
    atlasKey?: string;
    layer?: Phaser.GameObjects.Layer | null;
    depth?: number;
  }
): Phaser.GameObjects.Sprite;
''',
    ]
    return '\n'.join(parts)


def export_phaser_pack(export_tiled: bool = False) -> None:
    """Build Phaser 4 MultiAtlas (PNG showcase + WebP dist/phaser/ SDK), TileSprites, TS types, and optional .tsx."""
    catalog = json.loads(CATALOG_PATH.read_text(encoding='utf-8'))
    world_spec = json.loads(WORLD_SPEC_PATH.read_text(encoding='utf-8'))
    sfx_cues = json.loads(SFX_CUES_PATH.read_text(encoding='utf-8'))

    OUT_DIR.mkdir(parents=True, exist_ok=True)
    DIST_PHASER_DIR.mkdir(parents=True, exist_ok=True)
    SDK_SRC_DIR.mkdir(parents=True, exist_ok=True)

    asset_by_id = {asset['id']: asset for asset in catalog['assets']}
    tile_assets = [asset for asset in catalog['assets'] if asset['role'] == 'tile']
    tile_map, tile_bytes, webp_tile_map, webp_tile_bytes = export_tile_textures(
        tile_assets, OUT_DIR, DIST_PHASER_DIR / 'tiles'
    )

    frames_to_pack = collect_frames_to_pack(catalog)
    packed_names = {item['filename'] for item in frames_to_pack}
    pages = shelf_pack_frames(frames_to_pack)
    (
        textures,
        page_stats,
        atlas_png_bytes,
        webp_textures,
        webp_page_stats,
        atlas_webp_bytes,
        frame_lookup,
    ) = render_atlas_pages(pages, OUT_DIR, DIST_PHASER_DIR)

    atlas_json = {
        'textures': textures,
        'meta': {
            'app': 'NLI Soft Fantasy ARPG — Tools/export_phaser_pack.py',
            'version': catalog['version'],
            'format': 'Phaser 4 MultiAtlas (PNG)',
            'source_kit_pixel_postprocessing': catalog['pixelPostprocessing'],
            'derived_export_note': (
                'Downscaled & shelf-packed for Phaser 4 WebGL runtime; '
                'source PNGs/JPGs under Assets/ remain byte-identical.'
            ),
        },
    }
    atlas_path = OUT_DIR / 'dungeon-atlas.json'
    atlas_str = json.dumps(atlas_json, ensure_ascii=False, indent=2) + '\n'
    atlas_path.write_text(atlas_str, encoding='utf-8')

    webp_atlas_json = {
        'textures': webp_textures,
        'meta': {
            'app': 'NLI Soft Fantasy ARPG — Tools/export_phaser_pack.py',
            'version': catalog['version'],
            'format': 'Phaser 4 MultiAtlas (WebP)',
            'source_kit_pixel_postprocessing': catalog['pixelPostprocessing'],
            'derived_export_note': (
                'WebP consumer bundle for Phaser 4 WebGL runtime; '
                'source PNGs/JPGs under Assets/ remain byte-identical.'
            ),
        },
    }
    webp_atlas_path = DIST_PHASER_DIR / 'diorama-atlas.json'
    webp_atlas_path.write_text(json.dumps(webp_atlas_json, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')

    packed_bytes = tile_bytes + atlas_png_bytes + atlas_path.stat().st_size
    packed_webp_bytes = webp_tile_bytes + atlas_webp_bytes + webp_atlas_path.stat().st_size
    raw_kit_bytes = compute_raw_kit_bytes(catalog)
    savings_percent = round((1.0 - packed_bytes / raw_kit_bytes) * 100.0, 1)
    webp_savings_percent = round((1.0 - packed_webp_bytes / raw_kit_bytes) * 100.0, 1)

    walls = wall_geometry.make_walls(
        asset_by_id['wall_cap']['nativeSize'],
        asset_by_id['wall_face']['nativeSize'],
    )
    enclosed_layouts = {
        room.get('wallLayout', rid)
        for rid, room in world_spec['rooms'].items()
        if room.get('enclosure') == 'dungeon_walls' and not room.get('runtimeWallBaker')
    }
    assert enclosed_layouts <= set(walls['layouts'].keys()), (
        f'Missing wall layouts for enclosed rooms: {enclosed_layouts - set(walls["layouts"].keys())}'
    )

    anims = build_anims(catalog, packed_names)
    active_anim_keys = {a['key'] for a in anims}
    active_vfx_map = {k: v for k, v in VFX_ANIM_MAP.items() if v in active_anim_keys}

    config = {
        'version': catalog['version'],
        'styleCode': catalog['styleCode'],
        'phaserMajor': 4,
        'cellPx': int(catalog['cellPx']),
        'atlasDensity': ATLAS_DENSITY,
        'textures': {
            'atlas': 'dungeon-atlas.json',
            'tiles': tile_map,
        },
        'stats': {
            'total_frames': len(frames_to_pack),
            'atlas_pages': page_stats,
            'raw_kit_bytes': raw_kit_bytes,
            'packed_bytes': packed_bytes,
            'savings_percent': savings_percent,
            'packed_webp_bytes': packed_webp_bytes,
            'webp_savings_percent': webp_savings_percent,
        },
        'anims': anims,
        'vfxAnimMap': active_vfx_map,
        'catalogMeta': build_catalog_meta(catalog),
        'worldSpec': world_spec,
        'walls': walls,
        'sfxCues': sfx_cues,
        'calibration': {
            'pushContactOffsets': catalog['pushContactOffsets'],
        },
    }
    config_path = OUT_DIR / 'dungeon-config.json'
    config_path.write_text(json.dumps(config, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')

    slim_assets = {
        entry['id']: {
            'category': entry['category'],
            'role': entry['role'],
            'displayWidth': entry['displayWidth'],
            'tileFootprint': entry['tileFootprint'],
            'pivot': entry['pivot'],
        }
        for entry in catalog['assets']
    }
    slim_anim_sheets = {
        sheet['id']: {
            'category': sheet['category'],
            'displayWidth': sheet['displayWidth'],
            'tileFootprint': sheet['tileFootprint'],
            'pivot': sheet['pivot'],
            'frameCount': sheet['frameCount'],
            'anims': [a['key'] for a in sheet.get('anims', [])],
        }
        for sheet in catalog.get('animSheets', [])
    }
    diorama_pack = {
        'version': catalog['version'],
        'styleCode': catalog['styleCode'],
        'phaserMajor': 4,
        'cellPx': int(catalog['cellPx']),
        'atlasDensity': ATLAS_DENSITY,
        'textures': {
            'atlas': 'diorama-atlas.json',
            'tiles': webp_tile_map,
        },
        'stats': {
            'total_frames': len(frames_to_pack),
            'atlas_pages': webp_page_stats,
            'raw_kit_bytes': raw_kit_bytes,
            'packed_webp_bytes': packed_webp_bytes,
            'savings_percent': webp_savings_percent,
        },
        'anims': anims,
        'vfxAnimMap': active_vfx_map,
        'assets': slim_assets,
        'animSheets': slim_anim_sheets,
        'sfxCues': sfx_cues,
        'calibration': {
            'pushContactOffsets': catalog['pushContactOffsets'],
        },
    }
    (DIST_PHASER_DIR / 'diorama-pack.json').write_text(
        json.dumps(diorama_pack, ensure_ascii=False, indent=2) + '\n', encoding='utf-8'
    )

    dts_content = generate_typescript_defs(catalog, anims, sorted(packed_names), sorted(tile_map.keys()))
    (SDK_SRC_DIR / 'diorama-phaser.d.ts').write_text(dts_content, encoding='utf-8')
    (DIST_PHASER_DIR / 'diorama-phaser.d.ts').write_text(dts_content, encoding='utf-8')

    for sdk_file in sorted(SDK_SRC_DIR.glob('*.js')):
        shutil.copy2(sdk_file, DIST_PHASER_DIR / sdk_file.name)

    raw_mb = raw_kit_bytes / (1024 * 1024)
    packed_mb = packed_bytes / (1024 * 1024)
    webp_mb = packed_webp_bytes / (1024 * 1024)
    print(
        f'Phaser 4 pack built: {len(frames_to_pack)} frames across {len(page_stats)} atlas page(s) '
        f'+ {len(tile_map)} TileSprite textures.\n'
        f'Showcase PNG: {packed_mb:.2f} MB packed vs {raw_mb:.2f} MB raw kit ({savings_percent}% reduction).\n'
        f'Consumer WebP (dist/phaser/): {webp_mb:.2f} MB packed ({webp_savings_percent}% reduction).'
    )
    for pg in page_stats:
        print(f'  - {pg["image"]}: {pg["size"][0]}x{pg["size"][1]} ({pg["frames"]} frames)')

    if export_tiled:
        tsx_path = write_tiled_tsx(catalog, frame_lookup, OUT_DIR)
        print(f'Tiled tileset exported: {tsx_path.relative_to(ROOT)} ({len(tile_assets) + sum(1 for a in catalog["assets"] if a["role"] in ("sprite", "static_enemy_ref"))} entries)')


def main() -> None:
    parser = argparse.ArgumentParser(description='Export Phaser 4 MultiAtlas, WebP SDK bundle, and dungeon-config.json')
    parser.add_argument(
        '--tiled',
        action='store_true',
        help='Also export Prototypes/PhaserDungeon/assets/diorama-tileset.tsx for Tiled.',
    )
    args = parser.parse_args()
    export_phaser_pack(export_tiled=args.tiled)


if __name__ == '__main__':
    main()
