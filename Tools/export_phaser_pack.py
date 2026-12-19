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


def write_tiled_bundle(
    catalog: dict,
    frame_lookup: dict[str, tuple[str, dict]],
    tiled_dirs: list[Path],
) -> dict:
    """Export production Tiled bundle: extruded terrain PNG + .tsx, objects .tsx with collision boxes, and embedded-tileset .tmj maps."""
    tile_entries = [
        asset for asset in catalog['assets']
        if asset['role'] == 'tile' and asset.get('seamlessAxis', 'both') == 'both'
    ]
    terrain_specs: list[dict] = []
    for asset in tile_entries:
        aid = asset['id']
        hazard = aid in ('tile_water', 'tile_dungeon_pit')
        walkable = aid not in ('wall_cap', 'tile_water', 'tile_dungeon_pit')
        terrain_specs.append({
            'tileId': aid,
            'file': asset['file'],
            'walkable': walkable,
            'hazard': hazard,
            'crop': (0, 0, 1.0, 1.0),
        })
    # Add subtle 2x2 sub-variants of grass and stone floor for organic Tiled painting
    for base_id in ('floor_grass', 'floor'):
        base_asset = next((a for a in tile_entries if a['id'] == base_id), None)
        if base_asset:
            for qi, (u0, v0) in enumerate(((0.0, 0.0), (0.5, 0.0), (0.0, 0.5), (0.5, 0.5)), 1):
                terrain_specs.append({
                    'tileId': f'{base_id}_var{qi}',
                    'file': base_asset['file'],
                    'walkable': True,
                    'hazard': False,
                    'crop': (u0, v0, 0.5, 0.5),
                })

    tile_px = 64
    margin = 2
    spacing = 4
    cols = min(8, max(1, len(terrain_specs)))
    rows = (len(terrain_specs) + cols - 1) // cols
    sheet_w = margin * 2 + cols * tile_px + max(0, cols - 1) * spacing
    sheet_h = margin * 2 + rows * tile_px + max(0, rows - 1) * spacing
    terrain_img = Image.new('RGBA', (sheet_w, sheet_h), (0, 0, 0, 0))

    gid_by_tile_id: dict[str, int] = {}
    tiles_meta_json: list[dict] = []
    img_cache: dict[str, Image.Image] = {}
    try:
        for idx, spec in enumerate(terrain_specs):
            rel = spec['file']
            if rel not in img_cache:
                with Image.open(ROOT / rel) as opened:
                    img_cache[rel] = opened.convert('RGBA')
            src = img_cache[rel]
            u0, v0, uw, vh = spec['crop']
            cx0 = int(round(src.width * u0))
            cy0 = int(round(src.height * v0))
            cx1 = int(round(src.width * (u0 + uw)))
            cy1 = int(round(src.height * (v0 + vh)))
            cell_im = src.crop((cx0, cy0, cx1, cy1)).resize((tile_px, tile_px), Image.Resampling.LANCZOS)

            col = idx % cols
            row = idx // cols
            dx = margin + col * (tile_px + spacing)
            dy = margin + row * (tile_px + spacing)
            # 2px edge extrusion to eliminate WebGL camera-scroll seam bleeding
            padded = Image.new('RGBA', (tile_px + 4, tile_px + 4))
            padded.paste(cell_im, (2, 2))
            top_row = cell_im.crop((0, 0, tile_px, 1))
            bot_row = cell_im.crop((0, tile_px - 1, tile_px, tile_px))
            for oy in (0, 1):
                padded.paste(top_row, (2, oy))
                padded.paste(bot_row, (2, tile_px + 2 + oy))
            left_col = padded.crop((2, 0, 3, tile_px + 4))
            right_col = padded.crop((tile_px + 1, 0, tile_px + 2, tile_px + 4))
            for ox in (0, 1):
                padded.paste(left_col, (ox, 0))
                padded.paste(right_col, (tile_px + 2 + ox, 0))
            terrain_img.paste(padded, (dx - 2, dy - 2))

            gid_by_tile_id[spec['tileId']] = idx + 1
            tiles_meta_json.append({
                'id': idx,
                'properties': [
                    {'name': 'tileId', 'type': 'string', 'value': spec['tileId']},
                    {'name': 'walkable', 'type': 'bool', 'value': spec['walkable']},
                    {'name': 'hazard', 'type': 'bool', 'value': spec['hazard']},
                ],
            })
    finally:
        for im in img_cache.values():
            im.close()

    # Build diorama-terrain.tsx XML
    terrain_tsx_el = ET.Element('tileset', {
        'version': '1.10',
        'tiledversion': '1.11.0',
        'name': 'diorama-terrain',
        'tilewidth': str(tile_px),
        'tileheight': str(tile_px),
        'spacing': str(spacing),
        'margin': str(margin),
        'tilecount': str(len(terrain_specs)),
        'columns': str(cols),
    })
    ET.SubElement(terrain_tsx_el, 'image', {
        'source': 'diorama-terrain.png',
        'width': str(sheet_w),
        'height': str(sheet_h),
    })
    for tmeta in tiles_meta_json:
        tel = ET.SubElement(terrain_tsx_el, 'tile', {'id': str(tmeta['id'])})
        pel = ET.SubElement(tel, 'properties')
        for prop in tmeta['properties']:
            val_str = 'true' if prop['value'] is True else 'false' if prop['value'] is False else str(prop['value'])
            ET.SubElement(pel, 'property', {'name': prop['name'], 'type': prop['type'], 'value': val_str})
    ET.indent(terrain_tsx_el, space='  ')
    terrain_tsx_str = '<?xml version="1.0" encoding="UTF-8"?>\n' + ET.tostring(terrain_tsx_el, encoding='unicode') + '\n'

    # Embedded tileset JSON block for Phaser 4 load.tilemapTiledJSON() compatibility
    embedded_tileset = {
        'columns': cols,
        'firstgid': 1,
        'image': 'diorama-terrain.png',
        'imageheight': sheet_h,
        'imagewidth': sheet_w,
        'margin': margin,
        'name': 'diorama-terrain',
        'spacing': spacing,
        'tilecount': len(terrain_specs),
        'tileheight': tile_px,
        'tilewidth': tile_px,
        'tiles': tiles_meta_json,
    }

    # Build sample-overworld.tmj (20x14 scrolling village-to-lake valley)
    g_grass = gid_by_tile_id['floor_grass']
    g_grass_v = [gid_by_tile_id.get(f'floor_grass_var{i}', g_grass) for i in range(1, 5)]
    g_path = gid_by_tile_id.get('tile_path_dirt', gid_by_tile_id['floor'])
    g_water = gid_by_tile_id.get('tile_water', g_grass)
    g_floor = gid_by_tile_id['floor']
    g_floor_v = [gid_by_tile_id.get(f'floor_var{i}', g_floor) for i in range(1, 5)]
    g_pit = gid_by_tile_id.get('tile_dungeon_pit', g_floor)
    g_wall = gid_by_tile_id.get('wall_cap', g_floor)

    ow_w, ow_h = 20, 14
    ow_ground = []
    ow_paths = []
    for y in range(ow_h):
        for x in range(ow_w):
            is_lake = x >= 14 and x <= 18 and y >= 7 and y <= 11
            if is_lake:
                ow_ground.append(g_water)
            else:
                ow_ground.append(g_grass_v[(x * 3 + y * 5) % len(g_grass_v)] if (x + y) % 3 == 0 else g_grass)
            on_road = (y in (5, 6) and 2 <= x <= 17) or (x in (9, 10) and 2 <= y <= 12)
            ow_paths.append(g_path if (on_road and not is_lake) else 0)

    sample_overworld_tmj = {
        'compressionlevel': -1,
        'height': ow_h,
        'infinite': False,
        'layers': [
            {
                'data': ow_ground,
                'height': ow_h,
                'id': 1,
                'name': 'Ground',
                'opacity': 1,
                'type': 'tilelayer',
                'visible': True,
                'width': ow_w,
                'x': 0,
                'y': 0,
            },
            {
                'data': ow_paths,
                'height': ow_h,
                'id': 2,
                'name': 'Paths',
                'opacity': 0.92,
                'type': 'tilelayer',
                'visible': True,
                'width': ow_w,
                'x': 0,
                'y': 0,
            },
            {
                'draworder': 'topdown',
                'id': 3,
                'name': 'Props',
                'objects': [
                    {'id': 1, 'name': 'cottage_west', 'type': 'prop_cottage', 'x': 256, 'y': 224, 'width': 176, 'height': 140},
                    {'id': 2, 'name': 'house_east', 'type': 'building_house_blue', 'x': 928, 'y': 224, 'width': 192, 'height': 156},
                    {'id': 3, 'name': 'market_plaza', 'type': 'building_market_stall', 'x': 608, 'y': 240, 'width': 140, 'height': 110},
                ],
                'opacity': 1,
                'type': 'objectgroup',
                'visible': True,
                'x': 0,
                'y': 0,
            },
        ],
        'nextlayerid': 4,
        'nextobjectid': 4,
        'orientation': 'orthogonal',
        'renderorder': 'right-down',
        'tiledversion': '1.11.0',
        'tileheight': tile_px,
        'tilesets': [embedded_tileset],
        'tilewidth': tile_px,
        'type': 'map',
        'version': '1.10',
        'width': ow_w,
    }

    # Build sample-dungeon.tmj (16x12 multi-chamber sanctum with cutout + internal divider + pit)
    dg_w, dg_h = 16, 12
    dg_floor = []
    dg_walls = []
    for y in range(dg_h):
        for x in range(dg_w):
            in_cutout = x >= 11 and y >= 8
            is_pit = (x == 5 and 3 <= y <= 5)
            if in_cutout:
                dg_floor.append(0)
                dg_walls.append(g_wall)
            else:
                dg_floor.append(g_pit if is_pit else g_floor_v[(x * 2 + y * 3) % len(g_floor_v)])
                dg_walls.append(0)

    sample_dungeon_tmj = {
        'compressionlevel': -1,
        'height': dg_h,
        'infinite': False,
        'layers': [
            {
                'data': dg_floor,
                'height': dg_h,
                'id': 1,
                'name': 'Floor',
                'opacity': 1,
                'type': 'tilelayer',
                'visible': True,
                'width': dg_w,
                'x': 0,
                'y': 0,
            },
            {
                'data': dg_walls,
                'height': dg_h,
                'id': 2,
                'name': 'Walls',
                'opacity': 1,
                'type': 'tilelayer',
                'visible': False,
                'width': dg_w,
                'x': 0,
                'y': 0,
            },
        ],
        'nextlayerid': 3,
        'nextobjectid': 1,
        'orientation': 'orthogonal',
        'renderorder': 'right-down',
        'tiledversion': '1.11.0',
        'tileheight': tile_px,
        'tilesets': [embedded_tileset],
        'tilewidth': tile_px,
        'type': 'map',
        'version': '1.10',
        'width': dg_w,
    }

    # Build diorama-objects.tsx (collection-of-images with embedded collision objectgroups)
    obj_entries = [
        asset for asset in catalog['assets']
        if asset['role'] in ('sprite', 'static_enemy_ref')
    ]
    max_w = max((int(a['nativeSize'][0]) for a in obj_entries), default=512)
    max_h = max((int(a['nativeSize'][1]) for a in obj_entries), default=512)

    def build_objects_tsx(target_dir: Path) -> str:
        tileset = ET.Element('tileset', {
            'version': '1.10',
            'tiledversion': '1.11.0',
            'name': 'diorama-objects',
            'tilewidth': str(max_w),
            'tileheight': str(max_h),
            'tilecount': str(len(obj_entries)),
            'columns': '0',
        })
        ET.SubElement(tileset, 'grid', {'orientation': 'orthogonal', 'width': '1', 'height': '1'})
        for tid, asset in enumerate(obj_entries):
            tile_el = ET.SubElement(tileset, 'tile', {'id': str(tid), 'type': asset['category']})
            props_el = ET.SubElement(tile_el, 'properties')
            prop_pairs = [
                ('assetId', 'string', asset['id']),
                ('category', 'string', asset['category']),
                ('role', 'string', asset['role']),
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

            abs_src = ROOT / asset['file']
            img_source = Path(os.path.relpath(abs_src, target_dir)).as_posix()
            img_w = int(asset['nativeSize'][0])
            img_h = int(asset['nativeSize'][1])
            ET.SubElement(tile_el, 'image', {
                'source': img_source,
                'width': str(img_w),
                'height': str(img_h),
            })

            # Foot-grounded collision box derived from tileFootprint & pivot
            fp_w, fp_h = float(asset['tileFootprint'][0]), float(asset['tileFootprint'][1])
            scale_to_native = img_w / max(1.0, float(asset['displayWidth']))
            col_w = round(min(img_w, fp_w * tile_px * 0.72 * scale_to_native), 1)
            col_h = round(min(img_h, fp_h * tile_px * 0.48 * scale_to_native), 1)
            col_x = round(img_w * float(asset['pivot'][0]) - col_w * 0.5, 1)
            col_y = round(img_h * float(asset['pivot'][1]) - col_h, 1)
            og = ET.SubElement(tile_el, 'objectgroup', {'draworder': 'index', 'id': '2'})
            ET.SubElement(og, 'object', {
                'id': '1',
                'name': 'collider',
                'x': str(max(0.0, col_x)),
                'y': str(max(0.0, col_y)),
                'width': str(col_w),
                'height': str(col_h),
            })

        ET.indent(tileset, space='  ')
        return '<?xml version="1.0" encoding="UTF-8"?>\n' + ET.tostring(tileset, encoding='unicode') + '\n'

    for tdir in tiled_dirs:
        tdir.mkdir(parents=True, exist_ok=True)
        terrain_img.save(tdir / 'diorama-terrain.png', format='PNG', optimize=True)
        (tdir / 'diorama-terrain.tsx').write_text(terrain_tsx_str, encoding='utf-8')
        (tdir / 'diorama-objects.tsx').write_text(build_objects_tsx(tdir), encoding='utf-8')
        (tdir / 'sample-overworld.tmj').write_text(
            json.dumps(sample_overworld_tmj, ensure_ascii=False, indent=2) + '\n', encoding='utf-8'
        )
        (tdir / 'sample-dungeon.tmj').write_text(
            json.dumps(sample_dungeon_tmj, ensure_ascii=False, indent=2) + '\n', encoding='utf-8'
        )

    return {
        'terrainTiles': len(terrain_specs),
        'objectEntries': len(obj_entries),
        'maps': ['sample-overworld.tmj', 'sample-dungeon.tmj'],
    }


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

// wall-baker.js types
export interface CompiledDioramaWallLayout {
  width: number;
  height: number;
  bounds: [number, number, number, number];
  colliders: Array<{ x: number; y: number; width: number; height: number }>;
  floorCells: Array<[number, number]>;
}

export function compileDioramaWallLayout(options: {
  width: number;
  height: number;
  cutouts?: Array<{ xMin: number; xMax: number; yMin: number; yMax: number }>;
  floorMask?: boolean[][] | number[] | ((x: number, y: number) => boolean) | null;
  partitions?: Array<{ col: number; openRowStart: number; openRowEnd: number }>;
  gates?: Array<number | { passageCell?: number; cell?: number }>;
  nativeFaceSize?: [number, number];
}): CompiledDioramaWallLayout;

export function bakeDioramaWallTextures(
  scene: Phaser.Scene,
  layoutKey: string,
  compiled: CompiledDioramaWallLayout,
  options?: {
    palette?: { floor?: string; wallFace?: string; wallCap?: string };
    floorTextureKey?: string;
    faceTextureKey?: string;
    capTextureKey?: string;
    nativeFaceSize?: [number, number];
    paintFloor?: boolean;
  }
): {
  bgKey: string;
  fgKey: string;
  lintelKey: string | null;
  bounds: [number, number, number, number];
  occlusionRect: [number, number, number, number] | null;
  colliders: Array<{ x: number; y: number; width: number; height: number }>;
};

export function attachArcadeWallColliders(
  scene: Phaser.Scene,
  compiled: CompiledDioramaWallLayout,
  offsetX?: number,
  offsetY?: number
): Phaser.Physics.Arcade.StaticGroup;

// hud-kit.js types
export interface DioramaHudHandle {
  update(room: unknown, run: unknown): void;
  renderDialog(dlg: { speaker?: string; text?: string; shopHint?: string } | null): void;
  showToast(msg: string | null): void;
  toggleSubscreen(force?: boolean): boolean;
  isSubscreenOpen(): boolean;
  getState(): {
    activeHearts: number;
    bossBarVisible: boolean;
    bossName: string | null;
    subscreenOpen: boolean;
    minimapRoomCount: number;
    paintedPanels: number;
  };
  destroy(): void;
}

export function createDioramaHud(
  scene: Phaser.Scene,
  options?: {
    atlasKey?: string;
    stageWidth?: number;
    stageHeight?: number;
    worldSpec?: Record<string, unknown> | null;
    formatRoomLabel?: ((roomId: string, worldSpec?: unknown) => string) | null;
    formatDialog?: ((dialog: unknown) => { speaker?: string; text?: string; shopHint?: string } | null) | null;
    onSelectRoom?: ((roomId: string) => void) | null;
  }
): DioramaHudHandle;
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

    tiled_summary = write_tiled_bundle(
        catalog,
        frame_lookup,
        [OUT_DIR / 'tiled', DIST_PHASER_DIR / 'tiled'],
    )
    print(
        f'Tiled bundle exported: {tiled_summary["terrainTiles"]} terrain tiles, '
        f'{tiled_summary["objectEntries"]} object defs, maps={", ".join(tiled_summary["maps"])}.'
    )


def main() -> None:
    parser = argparse.ArgumentParser(description='Export Phaser 4 MultiAtlas, WebP SDK bundle, Tiled maps, and dungeon-config.json')
    parser.add_argument(
        '--tiled',
        action='store_true',
        help='(Always enabled) Export Tiled .tsx/.tmj bundle into assets/tiled/ and dist/phaser/tiled/.',
    )
    args = parser.parse_args()
    export_phaser_pack(export_tiled=True or args.tiled)


if __name__ == '__main__':
    main()
