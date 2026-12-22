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

import numpy as np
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
    'vfx_pot_shards': 'vfx-pot-shards',
}

MAX_PAGE = 2048
MIN_PAGE = 256
PAD = 4
ATLAS_DENSITY = 2.0
DIRECTIONS = ('south', 'north', 'east', 'west')

CORE_PROP_FRAMES = frozenset({
    'crate',
    'plate',
    'plate_pressed',
    'door_closed',
    'prop_door_locked',
    'prop_door_boss',
    'chest_closed',
    'chest_open',
    'crystal_switch',
    'floor_spikes',
    'portal',
    'arena_portal',
    'stairs_down',
    'prop_interior_doormat',
    'prop_barrel',
    'prop_bush',
    'prop_rock',
    'prop_lantern',
    'wall_torch',
    'wall_banner',
    'floor_grate',
    'floor_rug',
    'prop_brazier_unlit',
    'prop_clay_pot',
})

CORE_TILE_IDS = (
    'floor',
    'floor_grass',
    'wall_face',
    'wall_cap',
    'tile_path_dirt',
    'tile_water',
    'tile_dungeon_pit',
)


def partition_core_frames(catalog: dict, frames: list[dict]) -> tuple[list[dict], list[dict]]:
    """Split packed frames into Core tier (Hero/NPCs/HUD/VFX/Items/core props) and Expansion tier."""
    asset_cat = {asset['id']: asset['category'] for asset in catalog['assets']}
    sheet_cat: dict[str, str] = {}
    for sheet in catalog.get('animSheets', []):
        for frame in sheet.get('frames', []):
            sheet_cat[frame['name']] = sheet['category']

    core_frames: list[dict] = []
    expansion_frames: list[dict] = []
    for item in frames:
        fn = item['filename']
        cat_name = asset_cat.get(fn) or sheet_cat.get(fn) or ('characters' if fn.startswith('hero_') else 'other')
        if cat_name in ('characters', 'ui', 'vfx', 'items') or fn in CORE_PROP_FRAMES or fn.startswith('prop_brazier_lit_'):
            core_frames.append(item)
        else:
            expansion_frames.append(item)
    return core_frames, expansion_frames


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
    """Collect all runtime sprite, hero clip, combat, and animSheet frames (excluding static_enemy_ref stand-ins)."""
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
        if asset['role'] != 'sprite':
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
            resized.save(webp_path, format='WEBP', lossless=False, quality=85, method=6)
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

            # Zero RGB on fully transparent pixels so lossless PNG compression drops unused fringe noise
            canvas_arr = np.array(canvas)
            canvas_arr[canvas_arr[:, :, 3] == 0] = 0
            canvas = Image.fromarray(canvas_arr, 'RGBA')

            out_path = out_dir / image_name
            canvas.save(out_path, format='PNG', optimize=True, compress_level=9)
            atlas_bytes += out_path.stat().st_size

            webp_path = dist_dir / webp_image_name
            canvas.save(webp_path, format='WEBP', lossless=False, quality=84, alpha_quality=90, method=6)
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


def build_catalog_meta(catalog: dict, tiled_summary: dict | None = None) -> dict:
    """Build compact per-asset, clip, and combat metadata for the Phaser Pack Inspector."""
    wang_indices_by_asset = (tiled_summary or {}).get('wangTerrainIndicesByAsset', {})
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
        if 'wangConfig' in entry:
            meta['wangConfig'] = entry['wangConfig']
        if 'wangSeamScore' in entry:
            meta['wangSeamScore'] = entry['wangSeamScore']
        if entry['id'] in wang_indices_by_asset:
            meta['wangTerrainIndices'] = wang_indices_by_asset[entry['id']]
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
    """Export production Tiled bundle: extruded terrain PNG + <wangsets> .tsx, objects .tsx with collision boxes, and embedded-tileset .tmj maps."""
    tile_entries = [
        asset for asset in catalog['assets']
        if asset['role'] == 'tile' and asset.get('seamlessAxis', 'both') == 'both'
    ]
    wang_sheets = [
        asset for asset in catalog['assets']
        if asset['role'] == 'autotile_sheet' and isinstance(asset.get('wangConfig'), dict)
    ]

    # Source Wang-participating base tiles from their exact periodic 256x256 master cell (mask 0 / 15)
    # so base tiles and transition tiles share exact 64x64 boundary pixels.
    periodic_master_crop: dict[str, tuple[str, tuple[float, float, float, float]]] = {}
    for ws in wang_sheets:
        wc = ws['wangConfig']
        if wc['terrainA'] not in periodic_master_crop:
            periodic_master_crop[wc['terrainA']] = (ws['file'], (0.0, 0.0, 0.25, 0.25))
        if wc['terrainB'] not in periodic_master_crop:
            periodic_master_crop[wc['terrainB']] = (ws['file'], (0.75, 0.75, 0.25, 0.25))

    terrain_specs: list[dict] = []
    # Keep GIDs 1..104 (local IDs 0..103) in their exact backwards-compatible order; append newer tiles after index 103
    legacy_base_ids = {
        'floor',
        'floor_grass',
        'wall_cap',
        'tile_path_dirt',
        'tile_water',
        'tile_dungeon_pit',
        'tile_beach_sand',
        'tile_forest_moss',
        'tile_mountain_slate',
        'tile_interior_wood',
        'tile_interior_wall_cap',
        'tile_interior_stone',
    }
    base_tile_entries = [a for a in tile_entries if a['id'] in legacy_base_ids]
    v11_tile_ids = {'tile_sanctum_marble'}
    v14_tile_ids = {'tile_frost_snow', 'tile_astral_obsidian'}
    v11_tile_entries = [a for a in tile_entries if a['id'] in v11_tile_ids]
    v14_tile_entries = [a for a in tile_entries if a['id'] in v14_tile_ids]
    v15_tile_entries = [
        a for a in tile_entries
        if a['id'] not in legacy_base_ids and a['id'] not in v11_tile_ids and a['id'] not in v14_tile_ids
    ]

    def append_tile_spec(asset: dict) -> None:
        aid = asset['id']
        hazard = aid in ('tile_water', 'tile_dungeon_pit')
        walkable = aid not in ('wall_cap', 'tile_interior_wall_cap', 'tile_water', 'tile_dungeon_pit')
        src_file, crop = periodic_master_crop.get(aid, (asset['file'], (0.0, 0.0, 1.0, 1.0)))
        terrain_specs.append({
            'tileId': aid,
            'file': src_file,
            'walkable': walkable,
            'hazard': hazard,
            'crop': crop,
        })

    for asset in base_tile_entries:
        append_tile_spec(asset)
    # Add subtle 2x2 sub-variants of grass and stone floor for manual Tiled stamping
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

    # Keep GIDs 1..191 (local IDs 0..190) in exact backwards-compatible order:
    #   0..11: 12 legacy base tiles, 12..19: 8 grass/floor sub-variants,
    #   20..103: original 6 P2.6 Wang sheets (84 tiles), 104: tile_sanctum_marble,
    #   105..160: 4 v1.1 biome Wang sheets (56 tiles),
    #   161..162: 2 v1.4 base tiles (tile_frost_snow, tile_astral_obsidian),
    #   163..190: 2 v1.4 biome Wang sheets (28 tiles),
    #   191..192: 2 v1.5 base tiles (tile_cobble_plaza, tile_volcanic_basalt),
    #   193..220: 2 v1.5 biome Wang sheets (28 tiles) -> 221 total terrain tiles.
    legacy_wang_ids = {
        'autotile_wang_grass_dirt',
        'autotile_wang_grass_water',
        'autotile_wang_sand_water',
        'autotile_wang_grass_sand',
        'autotile_wang_grass_moss',
        'autotile_wang_floor_pit',
    }
    v11_wang_ids = {
        'autotile_wang_grass_slate',
        'autotile_wang_dirt_slate',
        'autotile_wang_floor_marble',
        'autotile_wang_wood_stone',
    }
    v14_wang_ids = {
        'autotile_wang_slate_snow',
        'autotile_wang_floor_obsidian',
    }
    base_wang_sheets = [ws for ws in wang_sheets if ws['id'] in legacy_wang_ids]
    v11_wang_sheets = [ws for ws in wang_sheets if ws['id'] in v11_wang_ids]
    v14_wang_sheets = [ws for ws in wang_sheets if ws['id'] in v14_wang_ids]
    v15_wang_sheets = [
        ws for ws in wang_sheets
        if ws['id'] not in legacy_wang_ids and ws['id'] not in v11_wang_ids and ws['id'] not in v14_wang_ids
    ]

    wang_transition_meta: list[dict] = []

    def append_wang_sheet_transitions(ws_list: list[dict]) -> None:
        for ws in ws_list:
            wc = ws['wangConfig']
            pair_key = wc['pairKey']
            terrain_a = wc['terrainA']
            terrain_b = wc['terrainB']
            b_is_hazard = terrain_b in ('tile_water', 'tile_dungeon_pit')
            for mask in range(1, 15):
                col = mask % 4
                row = mask // 4
                b_corners = bin(mask).count('1')
                hazard = b_is_hazard and b_corners >= 2
                walkable = not hazard
                tile_id = f'wang_{pair_key}_{mask:02d}'
                idx_in_sheet = len(terrain_specs)
                terrain_specs.append({
                    'tileId': tile_id,
                    'file': ws['file'],
                    'walkable': walkable,
                    'hazard': hazard,
                    'wangPair': pair_key,
                    'wangMask': mask,
                    'crop': (col * 0.25, row * 0.25, 0.25, 0.25),
                })
                wang_transition_meta.append({
                    'sheetId': ws['id'],
                    'wangSet': wc['wangSet'],
                    'pairKey': pair_key,
                    'terrainA': terrain_a,
                    'terrainB': terrain_b,
                    'mask': mask,
                    'localTileId': idx_in_sheet,
                })

    # Indices 20..103 (GIDs 21..104): original 6 P2.6 Wang pairs
    append_wang_sheet_transitions(base_wang_sheets)

    # Index 104 (GID 105): post-P2.6 v1.1 expansion terrain tiles (tile_sanctum_marble) without shifting GIDs 1..105
    for asset in v11_tile_entries:
        append_tile_spec(asset)

    # Indices 105..160 (GIDs 106..161): 4 v1.1 biome Wang pairs (grass_slate, dirt_slate, floor_marble, wood_stone)
    append_wang_sheet_transitions(v11_wang_sheets)

    # Indices 161..162 (GIDs 162..163): v1.4 late-game base tiles (tile_frost_snow, tile_astral_obsidian)
    for asset in v14_tile_entries:
        append_tile_spec(asset)

    # Indices 163..190 (GIDs 164..191): 2 v1.4 biome Wang pairs (slate_snow, floor_obsidian)
    append_wang_sheet_transitions(v14_wang_sheets)

    # Indices 191..192 (GIDs 192..193): v1.5 biome base tiles (tile_cobble_plaza, tile_volcanic_basalt)
    for asset in v15_tile_entries:
        append_tile_spec(asset)

    # Indices 193..220 (GIDs 194..221): 2 v1.5 biome Wang pairs (grass_cobble, floor_volcanic)
    append_wang_sheet_transitions(v15_wang_sheets)

    tile_px = 64
    margin = 2
    spacing = 4
    cols = min(8, max(1, len(terrain_specs)))
    rows = (len(terrain_specs) + cols - 1) // cols
    sheet_w = margin * 2 + cols * tile_px + max(0, cols - 1) * spacing
    sheet_h = margin * 2 + rows * tile_px + max(0, rows - 1) * spacing
    terrain_img = Image.new('RGBA', (sheet_w, sheet_h), (0, 0, 0, 0))

    gid_by_tile_id: dict[str, int] = {}
    local_id_by_tile_id: dict[str, int] = {}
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
            local_id_by_tile_id[spec['tileId']] = idx
            props_list = [
                {'name': 'tileId', 'type': 'string', 'value': spec['tileId']},
                {'name': 'walkable', 'type': 'bool', 'value': spec['walkable']},
                {'name': 'hazard', 'type': 'bool', 'value': spec['hazard']},
            ]
            if 'wangPair' in spec:
                props_list.append({'name': 'wangPair', 'type': 'string', 'value': spec['wangPair']})
                props_list.append({'name': 'wangMask', 'type': 'int', 'value': int(spec['wangMask'])})
            tiles_meta_json.append({
                'id': idx,
                'properties': props_list,
            })
    finally:
        for im in img_cache.values():
            im.close()

    # Build 16-tile local index table per autotile_sheet for Pack Inspector previews
    wang_indices_by_asset: dict[str, list[int]] = {}
    for ws in wang_sheets:
        wc = ws['wangConfig']
        pair_key = wc['pairKey']
        indices = [local_id_by_tile_id[wc['terrainA']]]
        for mask in range(1, 15):
            indices.append(local_id_by_tile_id[f'wang_{pair_key}_{mask:02d}'])
        indices.append(local_id_by_tile_id[wc['terrainB']])
        wang_indices_by_asset[ws['id']] = indices

    # Build native Tiled 1.10/1.11 corner Wang sets (Overworld Terrains, Dungeon Terrains, Interior Terrains)
    wangset_defs = [
        {
            'name': 'Overworld Terrains',
            'type': 'corner',
            'tile': local_id_by_tile_id['floor_grass'],
            'colors': [
                {'name': 'Grass', 'color': '#5ab552', 'tile': local_id_by_tile_id['floor_grass'], 'probability': 1, '_tileId': 'floor_grass'},
                {'name': 'Dirt Path', 'color': '#c8935a', 'tile': local_id_by_tile_id['tile_path_dirt'], 'probability': 1, '_tileId': 'tile_path_dirt'},
                {'name': 'Water', 'color': '#2ea8c8', 'tile': local_id_by_tile_id['tile_water'], 'probability': 1, '_tileId': 'tile_water'},
                {'name': 'Beach Sand', 'color': '#e6c98a', 'tile': local_id_by_tile_id['tile_beach_sand'], 'probability': 1, '_tileId': 'tile_beach_sand'},
                {'name': 'Forest Moss', 'color': '#2f7a47', 'tile': local_id_by_tile_id['tile_forest_moss'], 'probability': 1, '_tileId': 'tile_forest_moss'},
                {'name': 'Mountain Slate', 'color': '#6d7a89', 'tile': local_id_by_tile_id['tile_mountain_slate'], 'probability': 1, '_tileId': 'tile_mountain_slate'},
                {'name': 'Frost Snow', 'color': '#e8f4ff', 'tile': local_id_by_tile_id['tile_frost_snow'], 'probability': 1, '_tileId': 'tile_frost_snow'},
                {'name': 'Cobble Plaza', 'color': '#d9c3a3', 'tile': local_id_by_tile_id['tile_cobble_plaza'], 'probability': 1, '_tileId': 'tile_cobble_plaza'},
            ],
        },
        {
            'name': 'Dungeon Terrains',
            'type': 'corner',
            'tile': local_id_by_tile_id['floor'],
            'colors': [
                {'name': 'Dungeon Stone', 'color': '#d8c7a8', 'tile': local_id_by_tile_id['floor'], 'probability': 1, '_tileId': 'floor'},
                {'name': 'Abyss Pit', 'color': '#171e29', 'tile': local_id_by_tile_id['tile_dungeon_pit'], 'probability': 1, '_tileId': 'tile_dungeon_pit'},
                {'name': 'Sanctum Marble', 'color': '#ebe2cf', 'tile': local_id_by_tile_id['tile_sanctum_marble'], 'probability': 1, '_tileId': 'tile_sanctum_marble'},
                {'name': 'Astral Obsidian', 'color': '#3a2e68', 'tile': local_id_by_tile_id['tile_astral_obsidian'], 'probability': 1, '_tileId': 'tile_astral_obsidian'},
                {'name': 'Volcanic Basalt', 'color': '#7a3322', 'tile': local_id_by_tile_id['tile_volcanic_basalt'], 'probability': 1, '_tileId': 'tile_volcanic_basalt'},
            ],
        },
        {
            'name': 'Interior Terrains',
            'type': 'corner',
            'tile': local_id_by_tile_id['tile_interior_wood'],
            'colors': [
                {'name': 'Interior Wood', 'color': '#b87c4b', 'tile': local_id_by_tile_id['tile_interior_wood'], 'probability': 1, '_tileId': 'tile_interior_wood'},
                {'name': 'Interior Stone', 'color': '#9c8d81', 'tile': local_id_by_tile_id['tile_interior_stone'], 'probability': 1, '_tileId': 'tile_interior_stone'},
            ],
        },
    ]

    wangsets_json: list[dict] = []
    wang_lookup_by_set: dict[str, dict[tuple[int, int, int, int], int]] = {}
    for wdef in wangset_defs:
        color_idx_by_tile: dict[str, int] = {}
        colors_out: list[dict] = []
        wangtiles_out: list[dict] = []
        corner_lookup: dict[tuple[int, int, int, int], int] = {}

        for ci, cspec in enumerate(wdef['colors'], 1):
            color_idx_by_tile[cspec['_tileId']] = ci
            colors_out.append({
                'name': cspec['name'],
                'color': cspec['color'],
                'tile': cspec['tile'],
                'probability': cspec['probability'],
            })
            # Pure all-4-corners tile
            wangtiles_out.append({
                'tileid': cspec['tile'],
                'wangid': [0, ci, 0, ci, 0, ci, 0, ci],
            })
            corner_lookup[(ci, ci, ci, ci)] = cspec['tile']

        for item in wang_transition_meta:
            if item['wangSet'] != wdef['name']:
                continue
            ca = color_idx_by_tile[item['terrainA']]
            cb = color_idx_by_tile[item['terrainB']]
            m = item['mask']
            tl = cb if ((m >> 3) & 1) else ca
            tr = cb if ((m >> 2) & 1) else ca
            br = cb if ((m >> 1) & 1) else ca
            bl = cb if (m & 1) else ca
            # Tiled 8-element wangid order: [Top, TopRight, Right, BottomRight, Bottom, BottomLeft, Left, TopLeft]
            wangtiles_out.append({
                'tileid': item['localTileId'],
                'wangid': [0, tr, 0, br, 0, bl, 0, tl],
            })
            corner_lookup[(tl, tr, br, bl)] = item['localTileId']

        wangsets_json.append({
            'name': wdef['name'],
            'type': wdef['type'],
            'tile': wdef['tile'],
            'colors': colors_out,
            'wangtiles': wangtiles_out,
        })
        wang_lookup_by_set[wdef['name']] = corner_lookup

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
    wangsets_el = ET.SubElement(terrain_tsx_el, 'wangsets')
    for ws_obj in wangsets_json:
        ws_el = ET.SubElement(wangsets_el, 'wangset', {
            'name': ws_obj['name'],
            'type': ws_obj['type'],
            'tile': str(ws_obj['tile']),
        })
        for col_obj in ws_obj['colors']:
            ET.SubElement(ws_el, 'wangcolor', {
                'name': col_obj['name'],
                'color': col_obj['color'],
                'tile': str(col_obj['tile']),
                'probability': str(col_obj['probability']),
            })
        for wt_obj in ws_obj['wangtiles']:
            ET.SubElement(ws_el, 'wangtile', {
                'tileid': str(wt_obj['tileid']),
                'wangid': ','.join(str(v) for v in wt_obj['wangid']),
            })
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
        'wangsets': wangsets_json,
    }

    def solve_wang_layer(
        corner_grid: list[list[int]],
        wangset_name: str,
        omit_pure_color: int | None = None,
    ) -> list[int]:
        lookup = wang_lookup_by_set[wangset_name]
        h = len(corner_grid) - 1
        w = len(corner_grid[0]) - 1
        data: list[int] = []
        for y in range(h):
            for x in range(w):
                key = (
                    corner_grid[y][x],
                    corner_grid[y][x + 1],
                    corner_grid[y + 1][x + 1],
                    corner_grid[y + 1][x],
                )
                if omit_pure_color is not None and key == (omit_pure_color, omit_pure_color, omit_pure_color, omit_pure_color):
                    data.append(0)
                    continue
                assert key in lookup, f'Unresolved Wang corner tuple {key} at ({x}, {y}) in {wangset_name}'
                data.append(lookup[key] + 1)  # 1-based Tiled GID
        return data

    # Build sample-overworld.tmj (20x14 scrolling village-to-lake valley with organic Wang corner transitions)
    g_floor = gid_by_tile_id['floor']
    g_wall = gid_by_tile_id.get('wall_cap', g_floor)
    g_wood = gid_by_tile_id.get('tile_interior_wood', g_floor)
    g_interior_stone = gid_by_tile_id.get('tile_interior_stone', g_floor)
    g_sanctum_marble = gid_by_tile_id.get('tile_sanctum_marble', g_floor)
    g_interior_wall = gid_by_tile_id.get('tile_interior_wall_cap', g_wall)

    ow_w, ow_h = 20, 14
    # Overworld Wang colors: 1=Grass, 2=Dirt Path, 3=Water, 4=Beach Sand, 5=Forest Moss
    ow_ground_corners = [[1 for _ in range(ow_w + 1)] for _ in range(ow_h + 1)]
    # NW & north-central woodland moss glades (Grass <-> Forest Moss)
    for vy in range(1, 3):
        for vx in range(1, 4):
            ow_ground_corners[vy][vx] = 5
    for vy in range(1, 4):
        for vx in range(11, 14):
            ow_ground_corners[vy][vx] = 5
    # SW cozy meadow pond (Grass <-> Water direct bank)
    for vy in range(11, 13):
        for vx in range(1, 3):
            ow_ground_corners[vy][vx] = 3
    # SE golden sandy beach cove (Grass <-> Beach Sand outer collar) + inner turquoise lake (Beach Sand <-> Water)
    for vy in range(7, 13):
        for vx in range(13, 20):
            if (vx, vy) in ((13, 7), (19, 7), (13, 12), (19, 12)):
                continue
            ow_ground_corners[vy][vx] = 4
    for vy in range(8, 12):
        for vx in range(15, 19):
            if (vx, vy) in ((15, 8), (18, 8), (15, 11), (18, 11)):
                continue
            ow_ground_corners[vy][vx] = 3

    ow_ground = solve_wang_layer(ow_ground_corners, 'Overworld Terrains')

    # Village crossroads & Inn/Cottage approach roads (Grass <-> Dirt Path on Paths layer, 0 outside road)
    ow_path_corners = [[1 for _ in range(ow_w + 1)] for _ in range(ow_h + 1)]
    for vx in range(2, 13):
        ow_path_corners[6][vx] = 2
    for vy in range(2, 13):
        ow_path_corners[vy][10] = 2
    # Cottage front yard spur & Sunset Inn doormat spur
    for vx in (4, 5):
        ow_path_corners[5][vx] = 2
    for vx in range(5, 10):
        ow_path_corners[11][vx] = 2
    ow_path_corners[10][5] = 2

    ow_paths = solve_wang_layer(ow_path_corners, 'Overworld Terrains', omit_pure_color=1)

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
                'opacity': 1,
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
                    {
                        'id': 4,
                        'name': 'village_lantern',
                        'type': 'prop_lantern',
                        'x': 520,
                        'y': 300,
                        'width': 44,
                        'height': 68,
                        'properties': [{'name': 'glow', 'type': 'bool', 'value': True}],
                    },
                    {'id': 13, 'name': 'inn_south', 'type': 'building_house_orange', 'x': 224, 'y': 512, 'width': 184, 'height': 148},
                ],
                'opacity': 1,
                'type': 'objectgroup',
                'visible': True,
                'x': 0,
                'y': 0,
            },
            {
                'draworder': 'topdown',
                'id': 4,
                'name': 'Entities',
                'objects': [
                    {
                        'id': 5,
                        'name': 'player_spawn',
                        'type': 'player_spawn',
                        'point': True,
                        'x': 640,
                        'y': 480,
                        'width': 0,
                        'height': 0,
                        'properties': [{'name': 'facing', 'type': 'string', 'value': 'south'}],
                    },
                    {
                        'id': 6,
                        'name': 'village_elder',
                        'type': 'npc_elder',
                        'x': 544,
                        'y': 336,
                        'width': 58,
                        'height': 84,
                        'properties': [
                            {'name': 'dialogId', 'type': 'string', 'value': 'elder_intro'},
                            {'name': 'patrolDx', 'type': 'float', 'value': 128},
                            {'name': 'patrolDy', 'type': 'float', 'value': 0},
                            {'name': 'patrolSpeed', 'type': 'float', 'value': 42},
                            {'name': 'pauseDuration', 'type': 'float', 'value': 1.5},
                        ],
                    },
                    {'id': 7, 'name': 'road_goblin', 'type': 'goblin_patrol', 'x': 928, 'y': 420, 'width': 62, 'height': 74},
                    {'id': 8, 'name': 'meadow_boar', 'type': 'boar_charge', 'x': 256, 'y': 560, 'width': 74, 'height': 64},
                    {
                        'id': 11,
                        'name': 'village_villager',
                        'type': 'npc_villager',
                        'x': 352,
                        'y': 384,
                        'width': 40,
                        'height': 66,
                        'properties': [
                            {'name': 'dialogId', 'type': 'string', 'value': 'dialog.villager.welcome'},
                            {'name': 'patrolDx', 'type': 'float', 'value': 160},
                            {'name': 'patrolDy', 'type': 'float', 'value': 0},
                            {'name': 'patrolSpeed', 'type': 'float', 'value': 54},
                            {'name': 'pauseDuration', 'type': 'float', 'value': 1.2},
                        ],
                    },
                    {
                        'id': 12,
                        'name': 'village_guard',
                        'type': 'npc_guard',
                        'x': 736,
                        'y': 288,
                        'width': 37,
                        'height': 70,
                        'properties': [
                            {'name': 'dialogId', 'type': 'string', 'value': 'dialog.guard.welcome'},
                            {'name': 'patrolDx', 'type': 'float', 'value': 0},
                            {'name': 'patrolDy', 'type': 'float', 'value': 160},
                            {'name': 'patrolSpeed', 'type': 'float', 'value': 60},
                            {'name': 'pauseDuration', 'type': 'float', 'value': 1.0},
                        ],
                    },
                ],
                'opacity': 1,
                'type': 'objectgroup',
                'visible': True,
                'x': 0,
                'y': 0,
            },
            {
                'draworder': 'topdown',
                'id': 5,
                'name': 'Triggers',
                'objects': [
                    {
                        'id': 9,
                        'name': 'valley_portal',
                        'type': 'portal',
                        'x': 1088,
                        'y': 320,
                        'width': 64,
                        'height': 64,
                        'properties': [{'name': 'targetRoom', 'type': 'string', 'value': 'arena'}],
                    },
                    {
                        'id': 10,
                        'name': 'sanctum_stairs',
                        'type': 'stairs_down',
                        'x': 608,
                        'y': 128,
                        'width': 64,
                        'height': 64,
                        'properties': [{'name': 'targetRoom', 'type': 'string', 'value': 'sample-dungeon'}],
                    },
                    {
                        'id': 14,
                        'name': 'inn_door',
                        'type': 'door',
                        'x': 280,
                        'y': 640,
                        'width': 64,
                        'height': 48,
                        'properties': [{'name': 'targetRoom', 'type': 'string', 'value': 'sample-inn'}],
                    },
                ],
                'opacity': 1,
                'type': 'objectgroup',
                'visible': True,
                'x': 0,
                'y': 0,
            },
        ],
        'nextlayerid': 6,
        'nextobjectid': 15,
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

    # Build sample-dungeon.tmj (16x12 multi-chamber sanctum with cutout + internal divider + Wang-beveled chasm pit)
    dg_w, dg_h = 16, 12
    # Dungeon Terrains Wang colors: 1=Dungeon Stone, 2=Abyss Pit
    dg_corners = [[1 for _ in range(dg_w + 1)] for _ in range(dg_h + 1)]
    for vy in (4, 5):
        for vx in (5, 6):
            dg_corners[vy][vx] = 2
    dg_solved = solve_wang_layer(dg_corners, 'Dungeon Terrains')
    dg_floor = []
    dg_walls = []
    for y in range(dg_h):
        for x in range(dg_w):
            in_cutout = x >= 11 and y >= 8
            if in_cutout:
                dg_floor.append(0)
                dg_walls.append(g_wall)
            else:
                dg_floor.append(dg_solved[y * dg_w + x])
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
            {
                'draworder': 'topdown',
                'id': 3,
                'name': 'Props',
                'objects': [
                    {
                        'id': 1,
                        'name': 'sanctum_lantern_w',
                        'type': 'prop_lantern',
                        'x': 128,
                        'y': 128,
                        'width': 44,
                        'height': 68,
                        'properties': [{'name': 'glow', 'type': 'bool', 'value': True}],
                    },
                    {
                        'id': 2,
                        'name': 'sanctum_lantern_e',
                        'type': 'prop_lantern',
                        'x': 832,
                        'y': 128,
                        'width': 44,
                        'height': 68,
                        'properties': [{'name': 'glow', 'type': 'bool', 'value': True}],
                    },
                    {'id': 3, 'name': 'sanctum_barrel', 'type': 'prop_barrel', 'x': 128, 'y': 384, 'width': 46, 'height': 54},
                    {'id': 4, 'name': 'sanctum_crate', 'type': 'crate', 'x': 192, 'y': 384, 'width': 56, 'height': 62},
                    {
                        'id': 11,
                        'name': 'dungeon_brazier_lit',
                        'type': 'prop_brazier_lit',
                        'x': 256,
                        'y': 192,
                        'width': 52,
                        'height': 76,
                        'properties': [{'name': 'glow', 'type': 'bool', 'value': True}],
                    },
                    {
                        'id': 12,
                        'name': 'dungeon_brazier_unlit',
                        'type': 'prop_brazier_unlit',
                        'x': 256,
                        'y': 448,
                        'width': 52,
                        'height': 64,
                    },
                    {
                        'id': 14,
                        'name': 'dungeon_clay_pot',
                        'type': 'prop_clay_pot',
                        'x': 192,
                        'y': 576,
                        'width': 40,
                        'height': 46,
                        'properties': [{'name': 'breakable', 'type': 'bool', 'value': True}],
                    },
                ],
                'opacity': 1,
                'type': 'objectgroup',
                'visible': True,
                'x': 0,
                'y': 0,
            },
            {
                'draworder': 'topdown',
                'id': 4,
                'name': 'Entities',
                'objects': [
                    {
                        'id': 5,
                        'name': 'player_spawn',
                        'type': 'player_spawn',
                        'point': True,
                        'x': 480,
                        'y': 608,
                        'width': 0,
                        'height': 0,
                        'properties': [{'name': 'facing', 'type': 'string', 'value': 'north'}],
                    },
                    {'id': 6, 'name': 'crypt_skeleton', 'type': 'skeleton_guard', 'x': 640, 'y': 320, 'width': 64, 'height': 80},
                    {'id': 13, 'name': 'sanctum_mage', 'type': 'arcane_mage', 'x': 768, 'y': 416, 'width': 50, 'height': 70},
                    {'id': 15, 'name': 'sanctum_mimic', 'type': 'mimic_ambush', 'x': 832, 'y': 128, 'width': 56, 'height': 56},
                ],
                'opacity': 1,
                'type': 'objectgroup',
                'visible': True,
                'x': 0,
                'y': 0,
            },
            {
                'draworder': 'topdown',
                'id': 5,
                'name': 'Triggers',
                'objects': [
                    {
                        'id': 7,
                        'name': 'north_gate',
                        'type': 'gate',
                        'x': 448,
                        'y': 0,
                        'width': 64,
                        'height': 64,
                        'properties': [
                            {'name': 'passageCell', 'type': 'int', 'value': 7},
                            {'name': 'targetRoom', 'type': 'string', 'value': 'sample-overworld'},
                        ],
                    },
                    {'id': 8, 'name': 'sanctum_switch', 'type': 'crystal_switch', 'x': 768, 'y': 256, 'width': 56, 'height': 64},
                    {
                        'id': 9,
                        'name': 'sanctum_chest',
                        'type': 'chest_closed',
                        'x': 576,
                        'y': 128,
                        'width': 58,
                        'height': 54,
                        'properties': [{'name': 'reward', 'type': 'string', 'value': 'dungeon_key'}],
                    },
                ],
                'opacity': 1,
                'type': 'objectgroup',
                'visible': True,
                'x': 0,
                'y': 0,
            },
        ],
        'nextlayerid': 6,
        'nextobjectid': 10,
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

    # Build sample-interior.tmj (12x8 cozy timber-and-plaster cottage general store with SE pantry alcove)
    in_w, in_h = 12, 8
    in_floor = []
    in_walls = []
    for y in range(in_h):
        for x in range(in_w):
            in_cutout = x >= 10 and y >= 6
            if in_cutout:
                in_floor.append(0)
                in_walls.append(g_interior_wall)
            else:
                in_floor.append(g_wood)
                in_walls.append(0)

    sample_interior_tmj = {
        'compressionlevel': -1,
        'height': in_h,
        'infinite': False,
        'properties': [
            {'name': 'enclosure', 'type': 'string', 'value': 'dungeon_walls'},
            {'name': 'wallFaceTile', 'type': 'string', 'value': 'tile_interior_wall_face'},
            {'name': 'wallCapTile', 'type': 'string', 'value': 'tile_interior_wall_cap'},
        ],
        'layers': [
            {
                'data': in_floor,
                'height': in_h,
                'id': 1,
                'name': 'Floor',
                'opacity': 1,
                'type': 'tilelayer',
                'visible': True,
                'width': in_w,
                'x': 0,
                'y': 0,
            },
            {
                'data': in_walls,
                'height': in_h,
                'id': 2,
                'name': 'Walls',
                'opacity': 1,
                'type': 'tilelayer',
                'visible': False,
                'width': in_w,
                'x': 0,
                'y': 0,
            },
            {
                'draworder': 'topdown',
                'id': 3,
                'name': 'Props',
                'objects': [
                    {
                        'id': 1,
                        'name': 'cottage_hearth',
                        'type': 'prop_interior_hearth',
                        'x': 328,
                        'y': 10,
                        'width': 112,
                        'height': 100,
                        'properties': [{'name': 'glow', 'type': 'bool', 'value': True}],
                    },
                    {'id': 2, 'name': 'cottage_bookshelf', 'type': 'prop_interior_bookshelf', 'x': 84, 'y': 14, 'width': 88, 'height': 96},
                    {'id': 3, 'name': 'shop_counter', 'type': 'prop_interior_counter', 'x': 132, 'y': 148, 'width': 132, 'height': 74},
                    {'id': 4, 'name': 'cottage_bed', 'type': 'prop_interior_bed', 'x': 616, 'y': 64, 'width': 84, 'height': 124},
                    {'id': 5, 'name': 'cottage_table', 'type': 'prop_interior_table_set', 'x': 502, 'y': 240, 'width': 96, 'height': 74},
                    {
                        'id': 6,
                        'name': 'cottage_rug',
                        'type': 'floor_rug',
                        'x': 318,
                        'y': 234,
                        'width': 132,
                        'height': 96,
                        'properties': [
                            {'name': 'layer', 'type': 'string', 'value': 'floor'},
                            {'name': 'collidable', 'type': 'bool', 'value': False},
                        ],
                    },
                    {
                        'id': 7,
                        'name': 'cottage_doormat',
                        'type': 'prop_interior_doormat',
                        'x': 348,
                        'y': 432,
                        'width': 72,
                        'height': 46,
                        'properties': [
                            {'name': 'layer', 'type': 'string', 'value': 'floor'},
                            {'name': 'collidable', 'type': 'bool', 'value': False},
                        ],
                    },
                    {
                        'id': 8,
                        'name': 'cottage_lantern',
                        'type': 'prop_lantern',
                        'x': 40,
                        'y': 48,
                        'width': 42,
                        'height': 64,
                        'properties': [{'name': 'glow', 'type': 'bool', 'value': True}],
                    },
                    {'id': 13, 'name': 'inn_south', 'type': 'building_house_orange', 'x': 224, 'y': 512, 'width': 184, 'height': 148},
                ],
                'opacity': 1,
                'type': 'objectgroup',
                'visible': True,
                'x': 0,
                'y': 0,
            },
            {
                'draworder': 'topdown',
                'id': 4,
                'name': 'Entities',
                'objects': [
                    {
                        'id': 9,
                        'name': 'player_spawn',
                        'type': 'player_spawn',
                        'point': True,
                        'x': 384,
                        'y': 416,
                        'width': 0,
                        'height': 0,
                        'properties': [{'name': 'facing', 'type': 'string', 'value': 'north'}],
                    },
                    {
                        'id': 10,
                        'name': 'shopkeeper',
                        'type': 'npc_shopkeeper',
                        'x': 176,
                        'y': 88,
                        'width': 42,
                        'height': 68,
                        'properties': [{'name': 'dialogId', 'type': 'string', 'value': 'dialog.shopkeeper.welcome'}],
                    },
                    {
                        'id': 11,
                        'name': 'blacksmith',
                        'type': 'npc_blacksmith',
                        'x': 372,
                        'y': 92,
                        'width': 48,
                        'height': 68,
                        'properties': [{'name': 'dialogId', 'type': 'string', 'value': 'dialog.blacksmith.welcome'}],
                    },
                    {
                        'id': 12,
                        'name': 'villager',
                        'type': 'npc_villager',
                        'x': 524,
                        'y': 152,
                        'width': 40,
                        'height': 66,
                        'properties': [{'name': 'dialogId', 'type': 'string', 'value': 'dialog.villager.welcome'}],
                    },
                ],
                'opacity': 1,
                'type': 'objectgroup',
                'visible': True,
                'x': 0,
                'y': 0,
            },
            {
                'draworder': 'topdown',
                'id': 5,
                'name': 'Triggers',
                'objects': [
                    {
                        'id': 13,
                        'name': 'cottage_exit',
                        'type': 'door',
                        'x': 348,
                        'y': 432,
                        'width': 72,
                        'height': 48,
                        'properties': [{'name': 'targetRoom', 'type': 'string', 'value': 'sample-overworld'}],
                    },
                    {
                        'id': 14,
                        'name': 'shop_chest',
                        'type': 'chest_closed',
                        'x': 64,
                        'y': 352,
                        'width': 58,
                        'height': 54,
                        'properties': [{'name': 'reward', 'type': 'string', 'value': 'loot_coin'}],
                    },
                ],
                'opacity': 1,
                'type': 'objectgroup',
                'visible': True,
                'x': 0,
                'y': 0,
            },
        ],
        'nextlayerid': 6,
        'nextobjectid': 15,
        'orientation': 'orthogonal',
        'renderorder': 'right-down',
        'tiledversion': '1.11.0',
        'tileheight': tile_px,
        'tilesets': [embedded_tileset],
        'tilewidth': tile_px,
        'type': 'map',
        'version': '1.10',
        'width': in_w,
    }

    # Build sample-forge.tmj (12x8 stone-floored Blacksmith Forge with 2x2 NW coal-alcove cutout)
    fg_w, fg_h = 12, 8
    fg_floor = []
    fg_walls = []
    for y in range(fg_h):
        for x in range(fg_w):
            in_cutout = x <= 1 and y <= 1
            if in_cutout:
                fg_floor.append(0)
                fg_walls.append(g_interior_wall)
            else:
                fg_floor.append(g_interior_stone)
                fg_walls.append(0)

    sample_forge_tmj = {
        'compressionlevel': -1,
        'height': fg_h,
        'infinite': False,
        'properties': [
            {'name': 'enclosure', 'type': 'string', 'value': 'dungeon_walls'},
            {'name': 'wallFaceTile', 'type': 'string', 'value': 'tile_interior_wall_face'},
            {'name': 'wallCapTile', 'type': 'string', 'value': 'tile_interior_wall_cap'},
        ],
        'layers': [
            {
                'data': fg_floor,
                'height': fg_h,
                'id': 1,
                'name': 'Floor',
                'opacity': 1,
                'type': 'tilelayer',
                'visible': True,
                'width': fg_w,
                'x': 0,
                'y': 0,
            },
            {
                'data': fg_walls,
                'height': fg_h,
                'id': 2,
                'name': 'Walls',
                'opacity': 1,
                'type': 'tilelayer',
                'visible': False,
                'width': fg_w,
                'x': 0,
                'y': 0,
            },
            {
                'draworder': 'topdown',
                'id': 3,
                'name': 'Props',
                'objects': [
                    {
                        'id': 1,
                        'name': 'forge_furnace',
                        'type': 'prop_forge_furnace',
                        'x': 318,
                        'y': 4,
                        'width': 132,
                        'height': 118,
                        'properties': [{'name': 'glow', 'type': 'bool', 'value': True}],
                    },
                    {'id': 2, 'name': 'forge_anvil', 'type': 'prop_forge_anvil', 'x': 236, 'y': 148, 'width': 68, 'height': 82},
                    {'id': 3, 'name': 'forge_weapon_rack', 'type': 'prop_weapon_rack', 'x': 566, 'y': 36, 'width': 88, 'height': 92},
                    {'id': 4, 'name': 'forge_barrel', 'type': 'prop_barrel', 'x': 684, 'y': 142, 'width': 44, 'height': 52},
                    {'id': 5, 'name': 'forge_crate', 'type': 'crate', 'x': 66, 'y': 224, 'width': 56, 'height': 58},
                    {
                        'id': 6,
                        'name': 'forge_lantern',
                        'type': 'prop_lantern',
                        'x': 676,
                        'y': 356,
                        'width': 44,
                        'height': 64,
                        'properties': [{'name': 'glow', 'type': 'bool', 'value': True}],
                    },
                    {
                        'id': 7,
                        'name': 'forge_doormat',
                        'type': 'prop_interior_doormat',
                        'x': 348,
                        'y': 432,
                        'width': 72,
                        'height': 46,
                        'properties': [
                            {'name': 'layer', 'type': 'string', 'value': 'floor'},
                            {'name': 'collidable', 'type': 'bool', 'value': False},
                        ],
                    },
                ],
                'opacity': 1,
                'type': 'objectgroup',
                'visible': True,
                'x': 0,
                'y': 0,
            },
            {
                'draworder': 'topdown',
                'id': 4,
                'name': 'Entities',
                'objects': [
                    {
                        'id': 8,
                        'name': 'player_spawn',
                        'type': 'player_spawn',
                        'point': True,
                        'x': 384,
                        'y': 416,
                        'width': 0,
                        'height': 0,
                        'properties': [{'name': 'facing', 'type': 'string', 'value': 'north'}],
                    },
                    {
                        'id': 9,
                        'name': 'master_blacksmith',
                        'type': 'npc_blacksmith',
                        'x': 442,
                        'y': 114,
                        'width': 48,
                        'height': 68,
                        'properties': [
                            {'name': 'dialogId', 'type': 'string', 'value': 'dialog.blacksmith.forge_welcome'},
                            {'name': 'shopType', 'type': 'string', 'value': 'forge'},
                        ],
                    },
                    {
                        'id': 10,
                        'name': 'forge_guard',
                        'type': 'npc_guard',
                        'x': 206,
                        'y': 234,
                        'width': 37,
                        'height': 70,
                        'properties': [
                            {'name': 'dialogId', 'type': 'string', 'value': 'dialog.guard.welcome'},
                            {'name': 'waypoints', 'type': 'string', 'value': '[[224,298],[544,298],[544,376],[224,376]]'},
                            {'name': 'patrolSpeed', 'type': 'float', 'value': 56},
                            {'name': 'pauseDuration', 'type': 'float', 'value': 1.1},
                        ],
                    },
                ],
                'opacity': 1,
                'type': 'objectgroup',
                'visible': True,
                'x': 0,
                'y': 0,
            },
            {
                'draworder': 'topdown',
                'id': 5,
                'name': 'Triggers',
                'objects': [
                    {
                        'id': 11,
                        'name': 'forge_exit',
                        'type': 'door',
                        'x': 348,
                        'y': 432,
                        'width': 72,
                        'height': 48,
                        'properties': [{'name': 'targetRoom', 'type': 'string', 'value': 'sample-overworld'}],
                    },
                ],
                'opacity': 1,
                'type': 'objectgroup',
                'visible': True,
                'x': 0,
                'y': 0,
            },
        ],
        'nextlayerid': 6,
        'nextobjectid': 12,
        'orientation': 'orthogonal',
        'renderorder': 'right-down',
        'tiledversion': '1.11.0',
        'tileheight': tile_px,
        'tilesets': [embedded_tileset],
        'tilewidth': tile_px,
        'type': 'map',
        'version': '1.10',
        'width': fg_w,
    }

    # Build sample-inn.tmj (12x8 cozy evening Village Inn / Tavern with 2x2 NE cutout + Wood <-> Stone hearth Wang transitions)
    inn_w, inn_h = 12, 8
    # Interior Terrains Wang colors: 1=Interior Wood, 2=Interior Stone
    inn_corners = [[1 for _ in range(inn_w + 1)] for _ in range(inn_h + 1)]
    # Flagstone hearth apron under the inn stove & entryway threshold
    for vy in (1, 2):
        for vx in (7, 8):
            inn_corners[vy][vx] = 2
    for vx in (5, 6, 7):
        inn_corners[7][vx] = 2
    inn_solved = solve_wang_layer(inn_corners, 'Interior Terrains')
    inn_floor = []
    inn_walls = []
    for y in range(inn_h):
        for x in range(inn_w):
            in_cutout = x >= 10 and y <= 1
            if in_cutout:
                inn_floor.append(0)
                inn_walls.append(g_interior_wall)
            else:
                inn_floor.append(inn_solved[y * inn_w + x])
                inn_walls.append(0)

    sample_inn_tmj = {
        'compressionlevel': -1,
        'height': inn_h,
        'infinite': False,
        'properties': [
            {'name': 'enclosure', 'type': 'string', 'value': 'dungeon_walls'},
            {'name': 'wallFaceTile', 'type': 'string', 'value': 'tile_interior_wall_face'},
            {'name': 'wallCapTile', 'type': 'string', 'value': 'tile_interior_wall_cap'},
            {'name': 'ambientPreset', 'type': 'string', 'value': 'evening'},
        ],
        'layers': [
            {
                'data': inn_floor,
                'height': inn_h,
                'id': 1,
                'name': 'Floor',
                'opacity': 1,
                'type': 'tilelayer',
                'visible': True,
                'width': inn_w,
                'x': 0,
                'y': 0,
            },
            {
                'data': inn_walls,
                'height': inn_h,
                'id': 2,
                'name': 'Walls',
                'opacity': 1,
                'type': 'tilelayer',
                'visible': False,
                'width': inn_w,
                'x': 0,
                'y': 0,
            },
            {
                'draworder': 'topdown',
                'id': 3,
                'name': 'Props',
                'objects': [
                    {'id': 1, 'name': 'inn_bar', 'type': 'prop_inn_bar', 'x': 122, 'y': 64, 'width': 140, 'height': 78},
                    {'id': 2, 'name': 'inn_cask_rack', 'type': 'prop_inn_cask_rack', 'x': 44, 'y': 14, 'width': 92, 'height': 94},
                    {
                        'id': 3,
                        'name': 'inn_stove',
                        'type': 'prop_inn_stove',
                        'x': 456,
                        'y': 12,
                        'width': 88,
                        'height': 100,
                        'properties': [{'name': 'glow', 'type': 'bool', 'value': True}],
                    },
                    {
                        'id': 4,
                        'name': 'inn_banquet_table',
                        'type': 'prop_inn_banquet_table',
                        'x': 524,
                        'y': 234,
                        'width': 128,
                        'height': 84,
                        'properties': [{'name': 'glow', 'type': 'bool', 'value': True}],
                    },
                    {
                        'id': 5,
                        'name': 'inn_chandelier',
                        'type': 'prop_inn_chandelier',
                        'x': 348,
                        'y': 96,
                        'width': 72,
                        'height': 66,
                        'properties': [
                            {'name': 'glow', 'type': 'bool', 'value': True},
                            {'name': 'collidable', 'type': 'bool', 'value': False},
                        ],
                    },
                    {'id': 6, 'name': 'inn_plant', 'type': 'prop_potted_plant', 'x': 660, 'y': 378, 'width': 48, 'height': 56},
                    {
                        'id': 7,
                        'name': 'inn_rug',
                        'type': 'floor_rug',
                        'x': 316,
                        'y': 240,
                        'width': 136,
                        'height': 96,
                        'properties': [
                            {'name': 'layer', 'type': 'string', 'value': 'floor'},
                            {'name': 'collidable', 'type': 'bool', 'value': False},
                        ],
                    },
                    {
                        'id': 8,
                        'name': 'inn_doormat',
                        'type': 'prop_interior_doormat',
                        'x': 348,
                        'y': 432,
                        'width': 72,
                        'height': 46,
                        'properties': [
                            {'name': 'layer', 'type': 'string', 'value': 'floor'},
                            {'name': 'collidable', 'type': 'bool', 'value': False},
                        ],
                    },
                    {
                        'id': 9,
                        'name': 'inn_lantern',
                        'type': 'prop_lantern',
                        'x': 40,
                        'y': 160,
                        'width': 42,
                        'height': 64,
                        'properties': [{'name': 'glow', 'type': 'bool', 'value': True}],
                    },
                ],
                'opacity': 1,
                'type': 'objectgroup',
                'visible': True,
                'x': 0,
                'y': 0,
            },
            {
                'draworder': 'topdown',
                'id': 4,
                'name': 'Entities',
                'objects': [
                    {
                        'id': 10,
                        'name': 'player_spawn',
                        'type': 'player_spawn',
                        'point': True,
                        'x': 384,
                        'y': 416,
                        'width': 0,
                        'height': 0,
                        'properties': [{'name': 'facing', 'type': 'string', 'value': 'north'}],
                    },
                    {
                        'id': 11,
                        'name': 'inn_host',
                        'type': 'npc_shopkeeper',
                        'x': 172,
                        'y': 148,
                        'width': 42,
                        'height': 68,
                        'properties': [
                            {'name': 'dialogId', 'type': 'string', 'value': 'dialog.innkeeper.welcome'},
                            {'name': 'shopType', 'type': 'string', 'value': 'inn'},
                            {'name': 'waypoints', 'type': 'string', 'value': '[[192,210],[346,210],[346,290],[192,290]]'},
                            {'name': 'patrolSpeed', 'type': 'float', 'value': 56},
                            {'name': 'pauseDuration', 'type': 'float', 'value': 1.1},
                        ],
                    },
                    {
                        'id': 12,
                        'name': 'inn_patron_smith',
                        'type': 'npc_blacksmith',
                        'x': 400,
                        'y': 280,
                        'width': 48,
                        'height': 68,
                        'properties': [
                            {'name': 'dialogId', 'type': 'string', 'value': 'dialog.blacksmith.inn_evening'},
                            {'name': 'waypoints', 'type': 'string', 'value': '[[424,344],[424,224],[520,224]]'},
                            {'name': 'patrolSpeed', 'type': 'float', 'value': 54},
                            {'name': 'pauseDuration', 'type': 'float', 'value': 1.2},
                        ],
                    },
                ],
                'opacity': 1,
                'type': 'objectgroup',
                'visible': True,
                'x': 0,
                'y': 0,
            },
            {
                'draworder': 'topdown',
                'id': 5,
                'name': 'Triggers',
                'objects': [
                    {
                        'id': 13,
                        'name': 'inn_exit',
                        'type': 'door',
                        'x': 348,
                        'y': 432,
                        'width': 72,
                        'height': 48,
                        'properties': [{'name': 'targetRoom', 'type': 'string', 'value': 'sample-overworld'}],
                    },
                ],
                'opacity': 1,
                'type': 'objectgroup',
                'visible': True,
                'x': 0,
                'y': 0,
            },
        ],
        'nextlayerid': 6,
        'nextobjectid': 14,
        'orientation': 'orthogonal',
        'renderorder': 'right-down',
        'tiledversion': '1.11.0',
        'tileheight': tile_px,
        'tilesets': [embedded_tileset],
        'tilewidth': tile_px,
        'type': 'map',
        'version': '1.10',
        'width': inn_w,
    }

    # Build sample-sanctum.tmj (12x8 sunlit Royal Shrine Sanctum with NW+NE 2x2 cutouts -> 88 floor cells, Dungeon Stone <-> Sanctum Marble Wang inlay)
    sanc_w, sanc_h = 12, 8
    # Dungeon Terrains Wang colors: 1=Dungeon Stone, 3=Sanctum Marble
    sanc_corners = [[1 for _ in range(sanc_w + 1)] for _ in range(sanc_h + 1)]
    for vy in range(1, 7):
        for vx in range(2, 11):
            sanc_corners[vy][vx] = 3
    sanc_solved = solve_wang_layer(sanc_corners, 'Dungeon Terrains')
    sanc_floor = []
    sanc_walls = []
    for y in range(sanc_h):
        for x in range(sanc_w):
            in_cutout = (x <= 1 and y <= 1) or (x >= 10 and y <= 1)
            if in_cutout:
                sanc_floor.append(0)
                sanc_walls.append(g_interior_wall)
            else:
                sanc_floor.append(sanc_solved[y * sanc_w + x])
                sanc_walls.append(0)

    sample_sanctum_tmj = {
        'compressionlevel': -1,
        'height': sanc_h,
        'infinite': False,
        'properties': [
            {'name': 'enclosure', 'type': 'string', 'value': 'dungeon_walls'},
            {'name': 'wallFaceTile', 'type': 'string', 'value': 'tile_sanctum_wall_face'},
            {'name': 'wallCapTile', 'type': 'string', 'value': 'tile_interior_wall_cap'},
            {'name': 'ambientPreset', 'type': 'string', 'value': 'day'},
            {'name': 'weatherPreset', 'type': 'string', 'value': 'sunmotes'},
        ],
        'layers': [
            {
                'data': sanc_floor,
                'height': sanc_h,
                'id': 1,
                'name': 'Floor',
                'opacity': 1,
                'type': 'tilelayer',
                'visible': True,
                'width': sanc_w,
                'x': 0,
                'y': 0,
            },
            {
                'data': sanc_walls,
                'height': sanc_h,
                'id': 2,
                'name': 'Walls',
                'opacity': 1,
                'type': 'tilelayer',
                'visible': False,
                'width': sanc_w,
                'x': 0,
                'y': 0,
            },
            {
                'draworder': 'topdown',
                'id': 3,
                'name': 'Props',
                'objects': [
                    {
                        'id': 1,
                        'name': 'sanctum_altar',
                        'type': 'prop_sanctum_altar',
                        'x': 322,
                        'y': 44,
                        'width': 124,
                        'height': 84,
                        'properties': [{'name': 'glow', 'type': 'bool', 'value': True}],
                    },
                    {
                        'id': 2,
                        'name': 'sanctum_statue_w',
                        'type': 'prop_sanctum_statue',
                        'x': 160,
                        'y': 74,
                        'width': 76,
                        'height': 88,
                        'properties': [{'name': 'glow', 'type': 'bool', 'value': True}],
                    },
                    {
                        'id': 3,
                        'name': 'sanctum_statue_e',
                        'type': 'prop_sanctum_statue',
                        'x': 532,
                        'y': 74,
                        'width': 76,
                        'height': 88,
                        'properties': [
                            {'name': 'glow', 'type': 'bool', 'value': True},
                            {'name': 'flip', 'type': 'bool', 'value': True},
                        ],
                    },
                    {
                        'id': 4,
                        'name': 'sanctum_pillar_w',
                        'type': 'prop_sanctum_pillar',
                        'x': 122,
                        'y': 236,
                        'width': 58,
                        'height': 84,
                    },
                    {
                        'id': 5,
                        'name': 'sanctum_pillar_e',
                        'type': 'prop_sanctum_pillar',
                        'x': 588,
                        'y': 236,
                        'width': 58,
                        'height': 84,
                    },
                    {
                        'id': 6,
                        'name': 'sanctum_window_w',
                        'type': 'prop_sanctum_window',
                        'x': 234,
                        'y': 14,
                        'width': 70,
                        'height': 74,
                        'properties': [
                            {'name': 'glow', 'type': 'bool', 'value': True},
                            {'name': 'collidable', 'type': 'bool', 'value': False},
                        ],
                    },
                    {
                        'id': 7,
                        'name': 'sanctum_window_e',
                        'type': 'prop_sanctum_window',
                        'x': 464,
                        'y': 14,
                        'width': 70,
                        'height': 74,
                        'properties': [
                            {'name': 'glow', 'type': 'bool', 'value': True},
                            {'name': 'collidable', 'type': 'bool', 'value': False},
                        ],
                    },
                    {
                        'id': 8,
                        'name': 'sanctum_doormat',
                        'type': 'prop_interior_doormat',
                        'x': 348,
                        'y': 432,
                        'width': 72,
                        'height': 46,
                        'properties': [
                            {'name': 'layer', 'type': 'string', 'value': 'floor'},
                            {'name': 'collidable', 'type': 'bool', 'value': False},
                        ],
                    },
                ],
                'opacity': 1,
                'type': 'objectgroup',
                'visible': True,
                'x': 0,
                'y': 0,
            },
            {
                'draworder': 'topdown',
                'id': 4,
                'name': 'Entities',
                'objects': [
                    {
                        'id': 9,
                        'name': 'player_spawn',
                        'type': 'player_spawn',
                        'point': True,
                        'x': 384,
                        'y': 416,
                        'width': 0,
                        'height': 0,
                        'properties': [{'name': 'facing', 'type': 'string', 'value': 'north'}],
                    },
                    {
                        'id': 10,
                        'name': 'sanctum_elder',
                        'type': 'npc_elder',
                        'x': 294,
                        'y': 208,
                        'width': 58,
                        'height': 84,
                        'properties': [
                            {'name': 'dialogId', 'type': 'string', 'value': 'dialog.elder.sanctum_welcome'},
                            {'name': 'waypoints', 'type': 'string', 'value': '[[294,208],[474,208],[474,266],[294,266]]'},
                            {'name': 'patrolSpeed', 'type': 'float', 'value': 52},
                            {'name': 'pauseDuration', 'type': 'float', 'value': 1.2},
                        ],
                    },
                    {
                        'id': 11,
                        'name': 'sanctum_guard',
                        'type': 'npc_guard',
                        'x': 524,
                        'y': 352,
                        'width': 37,
                        'height': 70,
                        'properties': [
                            {'name': 'dialogId', 'type': 'string', 'value': 'dialog.guard.sanctum_welcome'},
                            {'name': 'waypoints', 'type': 'string', 'value': '[[524,352],[268,352]]'},
                            {'name': 'patrolSpeed', 'type': 'float', 'value': 56},
                            {'name': 'pauseDuration', 'type': 'float', 'value': 1.1},
                        ],
                    },
                ],
                'opacity': 1,
                'type': 'objectgroup',
                'visible': True,
                'x': 0,
                'y': 0,
            },
            {
                'draworder': 'topdown',
                'id': 5,
                'name': 'Triggers',
                'objects': [
                    {
                        'id': 12,
                        'name': 'sanctum_exit',
                        'type': 'door',
                        'x': 348,
                        'y': 432,
                        'width': 72,
                        'height': 48,
                        'properties': [{'name': 'targetRoom', 'type': 'string', 'value': 'forest'}],
                    },
                ],
                'opacity': 1,
                'type': 'objectgroup',
                'visible': True,
                'x': 0,
                'y': 0,
            },
        ],
        'nextlayerid': 6,
        'nextobjectid': 13,
        'orientation': 'orthogonal',
        'renderorder': 'right-down',
        'tiledversion': '1.11.0',
        'tileheight': tile_px,
        'tilesets': [embedded_tileset],
        'tilewidth': tile_px,
        'type': 'map',
        'version': '1.10',
        'width': sanc_w,
    }

    # Build sample-highlands.tmj (20x14 multi-elevation plateau with Grass/Dirt <-> Mountain Slate Wang transitions,
    # modular cliff faces, 1-way jumpable south ledge, cliff waterfall mouth, and H+V rope bridges spanning water)
    hl_w, hl_h = 20, 14
    # Overworld Terrains colors: 1=Grass, 2=Dirt Path, 3=Water, 4=Beach Sand, 5=Forest Moss, 6=Mountain Slate
    hl_ground_corners = [[1 for _ in range(hl_w + 1)] for _ in range(hl_h + 1)]
    # East river gorge flowing south from the cliff waterfall mouth
    for vy in range(5, 14):
        for vx in (14, 15):
            hl_ground_corners[vy][vx] = 3
    # Southwest meadow creek spanned by vertical rope bridge
    for vy in (10, 11):
        for vx in (2, 3, 4, 5):
            hl_ground_corners[vy][vx] = 3
    # Northwest woodland moss pocket
    for vy in (1, 2):
        for vx in (1, 2):
            hl_ground_corners[vy][vx] = 5
    hl_ground = solve_wang_layer(hl_ground_corners, 'Overworld Terrains')

    # Elevated northern plateau (elevation: 1) with Grass <-> Mountain Slate crest
    hl_plateau_corners = [[1 for _ in range(hl_w + 1)] for _ in range(hl_h + 1)]
    for vy in (1, 2, 3):
        for vx in range(4, 12):
            hl_plateau_corners[vy][vx] = 6
    for vy in (1, 2):
        for vx in (16, 17):
            hl_plateau_corners[vy][vx] = 6
    hl_plateau_raw = solve_wang_layer(hl_plateau_corners, 'Overworld Terrains')
    hl_plateau = [
        hl_plateau_raw[y * hl_w + x] if (1 <= x <= 18 and 0 <= y <= 4) else 0
        for y in range(hl_h)
        for x in range(hl_w)
    ]

    # Paths overlay: upper slate highland trail (Dirt <-> Mountain Slate) + lower valley road (Grass <-> Dirt)
    hl_upper_path_corners = [[6 for _ in range(hl_w + 1)] for _ in range(hl_h + 1)]
    for vx in range(5, 10):
        hl_upper_path_corners[2][vx] = 2
    hl_upper_paths = solve_wang_layer(hl_upper_path_corners, 'Overworld Terrains', omit_pure_color=6)

    hl_lower_path_corners = [[1 for _ in range(hl_w + 1)] for _ in range(hl_h + 1)]
    for vx in range(5, 13):
        hl_lower_path_corners[8][vx] = 2
    for vy in (6, 7, 8):
        hl_lower_path_corners[vy][5] = 2
    for vx in (16, 17, 18):
        hl_lower_path_corners[8][vx] = 2
    hl_lower_paths = solve_wang_layer(hl_lower_path_corners, 'Overworld Terrains', omit_pure_color=1)

    hl_paths = []
    for y in range(hl_h):
        for x in range(hl_w):
            idx = y * hl_w + x
            if 4 <= x <= 9 and 1 <= y <= 2:
                hl_paths.append(hl_upper_paths[idx])
            elif y >= 5:
                hl_paths.append(hl_lower_paths[idx])
            else:
                hl_paths.append(0)

    sample_highlands_tmj = {
        'compressionlevel': -1,
        'height': hl_h,
        'infinite': False,
        'properties': [
            {'name': 'enclosure', 'type': 'string', 'value': 'open_overworld'},
            {'name': 'ambientPreset', 'type': 'string', 'value': 'day'},
            {'name': 'weatherPreset', 'type': 'string', 'value': 'leaves'},
        ],
        'layers': [
            {
                'data': hl_ground,
                'height': hl_h,
                'id': 1,
                'name': 'Ground',
                'opacity': 1,
                'properties': [{'name': 'elevation', 'type': 'int', 'value': 0}],
                'type': 'tilelayer',
                'visible': True,
                'width': hl_w,
                'x': 0,
                'y': 0,
            },
            {
                'data': hl_plateau,
                'height': hl_h,
                'id': 2,
                'name': 'Plateau',
                'opacity': 1,
                'properties': [{'name': 'elevation', 'type': 'int', 'value': 1}],
                'type': 'tilelayer',
                'visible': True,
                'width': hl_w,
                'x': 0,
                'y': 0,
            },
            {
                'data': hl_paths,
                'height': hl_h,
                'id': 3,
                'name': 'Paths',
                'opacity': 1,
                'type': 'tilelayer',
                'visible': True,
                'width': hl_w,
                'x': 0,
                'y': 0,
            },
            {
                'draworder': 'topdown',
                'id': 4,
                'name': 'Props',
                'objects': [
                    {'id': 1, 'name': 'cliff_sw_corner', 'type': 'prop_cliff_corner_sw', 'x': 64, 'y': 288, 'width': 128, 'height': 102},
                    {'id': 2, 'name': 'cliff_face_w', 'type': 'prop_cliff_face_segment', 'x': 192, 'y': 288, 'width': 128, 'height': 102},
                    {
                        'id': 3,
                        'name': 'cliff_stairs_w',
                        'type': 'prop_cliff_stairs',
                        'x': 320,
                        'y': 304,
                        'width': 76,
                        'height': 84,
                        'properties': [{'name': 'collidable', 'type': 'bool', 'value': False}],
                    },
                    {
                        'id': 4,
                        'name': 'cliff_ledge_south_mid',
                        'type': 'prop_cliff_ledge_south',
                        'x': 448,
                        'y': 296,
                        'width': 128,
                        'height': 64,
                        'properties': [
                            {'name': 'oneWayJump', 'type': 'bool', 'value': True},
                            {'name': 'jumpDirection', 'type': 'string', 'value': 'south'},
                            {'name': 'dropTiles', 'type': 'float', 'value': 2.0},
                            {'name': 'collidable', 'type': 'bool', 'value': False},
                        ],
                    },
                    {'id': 5, 'name': 'cliff_face_e1', 'type': 'prop_cliff_face_segment', 'x': 576, 'y': 288, 'width': 128, 'height': 102},
                    {'id': 6, 'name': 'cliff_face_e2', 'type': 'prop_cliff_face_segment', 'x': 704, 'y': 288, 'width': 128, 'height': 102},
                    {'id': 7, 'name': 'cliff_waterfall', 'type': 'prop_cliff_waterfall_mouth', 'x': 864, 'y': 284, 'width': 128, 'height': 108},
                    {
                        'id': 8,
                        'name': 'cliff_se_corner',
                        'type': 'prop_cliff_corner_sw',
                        'x': 1024,
                        'y': 288,
                        'width': 128,
                        'height': 102,
                        'properties': [{'name': 'flip', 'type': 'bool', 'value': True}],
                    },
                    {
                        'id': 9,
                        'name': 'gorge_rope_bridge_h',
                        'type': 'prop_bridge_rope_h',
                        'x': 832,
                        'y': 512,
                        'width': 192,
                        'height': 68,
                        'properties': [
                            {'name': 'bridge', 'type': 'bool', 'value': True},
                            {'name': 'layer', 'type': 'string', 'value': 'floor'},
                            {'name': 'collidable', 'type': 'bool', 'value': False},
                        ],
                    },
                    {
                        'id': 10,
                        'name': 'creek_rope_bridge_v',
                        'type': 'prop_bridge_rope_v',
                        'x': 192,
                        'y': 576,
                        'width': 68,
                        'height': 192,
                        'properties': [
                            {'name': 'bridge', 'type': 'bool', 'value': True},
                            {'name': 'layer', 'type': 'string', 'value': 'floor'},
                            {'name': 'collidable', 'type': 'bool', 'value': False},
                        ],
                    },
                    {'id': 11, 'name': 'highlands_tree_nw', 'type': 'prop_tree', 'x': 96, 'y': 64, 'width': 104, 'height': 104},
                    {
                        'id': 12,
                        'name': 'highlands_lantern',
                        'type': 'prop_lantern',
                        'x': 408,
                        'y': 248,
                        'width': 44,
                        'height': 68,
                        'properties': [{'name': 'glow', 'type': 'bool', 'value': True}],
                    },
                ],
                'opacity': 1,
                'type': 'objectgroup',
                'visible': True,
                'x': 0,
                'y': 0,
            },
            {
                'draworder': 'topdown',
                'id': 5,
                'name': 'Entities',
                'objects': [
                    {
                        'id': 13,
                        'name': 'player_spawn',
                        'type': 'player_spawn',
                        'point': True,
                        'x': 512,
                        'y': 224,
                        'width': 0,
                        'height': 0,
                        'properties': [{'name': 'facing', 'type': 'string', 'value': 'south'}],
                    },
                    {
                        'id': 14,
                        'name': 'highlands_guard',
                        'type': 'npc_guard',
                        'x': 352,
                        'y': 176,
                        'width': 37,
                        'height': 70,
                        'properties': [
                            {'name': 'dialogId', 'type': 'string', 'value': 'dialog.guard.welcome'},
                            {'name': 'patrolDx', 'type': 'float', 'value': 128},
                            {'name': 'patrolDy', 'type': 'float', 'value': 0},
                            {'name': 'patrolSpeed', 'type': 'float', 'value': 50},
                            {'name': 'pauseDuration', 'type': 'float', 'value': 1.2},
                        ],
                    },
                    {'id': 15, 'name': 'valley_goblin', 'type': 'goblin_patrol', 'x': 640, 'y': 560, 'width': 62, 'height': 74},
                    {'id': 16, 'name': 'east_boar', 'type': 'boar_charge', 'x': 1088, 'y': 496, 'width': 74, 'height': 64},
                ],
                'opacity': 1,
                'type': 'objectgroup',
                'visible': True,
                'x': 0,
                'y': 0,
            },
            {
                'draworder': 'topdown',
                'id': 6,
                'name': 'Triggers',
                'objects': [
                    {
                        'id': 17,
                        'name': 'highlands_ledge_drop',
                        'type': 'ledge',
                        'x': 448,
                        'y': 296,
                        'width': 128,
                        'height': 64,
                        'properties': [
                            {'name': 'oneWayJump', 'type': 'bool', 'value': True},
                            {'name': 'jumpDirection', 'type': 'string', 'value': 'south'},
                            {'name': 'dropTiles', 'type': 'float', 'value': 2.0},
                        ],
                    },
                    {
                        'id': 18,
                        'name': 'highlands_exit_stairs',
                        'type': 'stairs_down',
                        'x': 1088,
                        'y': 640,
                        'width': 64,
                        'height': 64,
                        'properties': [{'name': 'targetRoom', 'type': 'string', 'value': 'sample-overworld'}],
                    },
                ],
                'opacity': 1,
                'type': 'objectgroup',
                'visible': True,
                'x': 0,
                'y': 0,
            },
        ],
        'nextlayerid': 7,
        'nextobjectid': 19,
        'orientation': 'orthogonal',
        'renderorder': 'right-down',
        'tiledversion': '1.11.0',
        'tileheight': tile_px,
        'tilesets': [embedded_tileset],
        'tilewidth': tile_px,
        'type': 'map',
        'version': '1.10',
        'width': hl_w,
    }

    # Build sample-town-plaza.tmj (20x14 Mabe-style cobblestone town square with Grass <-> Cobble Plaza,
    # Grass <-> Dirt Path avenues, and Mountain Slate <-> Frost Snow alpine overlook)
    tp_w, tp_h = 20, 14
    # Overworld Terrains colors: 1=Grass, 2=Dirt Path, 6=Mountain Slate, 7=Frost Snow, 8=Cobble Plaza
    tp_ground_corners = [[1 for _ in range(tp_w + 1)] for _ in range(tp_h + 1)]
    # Central Mabe cobblestone plaza courtyard
    for vy in range(4, 10):
        for vx in range(5, 14):
            tp_ground_corners[vy][vx] = 8
    # Northeast highland slate outcrop
    for vy in range(1, 5):
        for vx in range(15, 20):
            tp_ground_corners[vy][vx] = 6
    tp_ground = solve_wang_layer(tp_ground_corners, 'Overworld Terrains')

    # Overlay 1: Alpine Frost Snow cap over the northeast Mountain Slate ridge (Mountain Slate 6 <-> Frost Snow 7)
    tp_snow_corners = [[6 for _ in range(tp_w + 1)] for _ in range(tp_h + 1)]
    for vy in (1, 2, 3):
        for vx in (16, 17, 18):
            tp_snow_corners[vy][vx] = 7
    tp_snow_raw = solve_wang_layer(tp_snow_corners, 'Overworld Terrains', omit_pure_color=6)

    # Overlay 2: Dirt paths leading into the cobblestone square (Grass 1 <-> Dirt Path 2)
    tp_path_corners = [[1 for _ in range(tp_w + 1)] for _ in range(tp_h + 1)]
    for vy in (1, 2, 3):
        tp_path_corners[vy][9] = 2
    for vy in (10, 11, 12):
        tp_path_corners[vy][9] = 2
    for vx in (1, 2, 3, 4):
        tp_path_corners[7][vx] = 2
    for vx in (14, 15, 16, 17):
        tp_path_corners[7][vx] = 2
    tp_paths_raw = solve_wang_layer(tp_path_corners, 'Overworld Terrains', omit_pure_color=1)

    tp_overlay = []
    for y in range(tp_h):
        for x in range(tp_w):
            idx = y * tp_w + x
            if 15 <= x <= 18 and 0 <= y <= 3 and tp_snow_raw[idx] != 0:
                tp_overlay.append(tp_snow_raw[idx])
            elif not (5 <= x <= 12 and 4 <= y <= 8):
                tp_overlay.append(tp_paths_raw[idx])
            else:
                tp_overlay.append(0)

    sample_town_plaza_tmj = {
        'compressionlevel': -1,
        'height': tp_h,
        'infinite': False,
        'properties': [
            {'name': 'enclosure', 'type': 'string', 'value': 'open_overworld'},
            {'name': 'ambientPreset', 'type': 'string', 'value': 'day'},
            {'name': 'weatherPreset', 'type': 'string', 'value': 'sunmotes'},
        ],
        'layers': [
            {
                'data': tp_ground,
                'height': tp_h,
                'id': 1,
                'name': 'Ground',
                'opacity': 1,
                'type': 'tilelayer',
                'visible': True,
                'width': tp_w,
                'x': 0,
                'y': 0,
            },
            {
                'data': tp_overlay,
                'height': tp_h,
                'id': 2,
                'name': 'PlazaPaths',
                'opacity': 1,
                'type': 'tilelayer',
                'visible': True,
                'width': tp_w,
                'x': 0,
                'y': 0,
            },
            {
                'draworder': 'topdown',
                'id': 3,
                'name': 'Props',
                'objects': [
                    {'id': 1, 'name': 'plaza_fountain', 'type': 'prop_plaza_fountain', 'x': 534, 'y': 370, 'width': 118, 'height': 118},
                    {'id': 2, 'name': 'plaza_owl_statue', 'type': 'prop_owl_statue', 'x': 368, 'y': 264, 'width': 62, 'height': 74, 'properties': [{'name': 'dialogId', 'type': 'string', 'value': 'dialog.owl.plaza_hint'}]},
                    {'id': 3, 'name': 'plaza_campfire', 'type': 'prop_campfire_lit', 'x': 736, 'y': 280, 'width': 58, 'height': 62, 'properties': [{'name': 'glow', 'type': 'bool', 'value': True}]},
                    {'id': 4, 'name': 'plaza_market', 'type': 'building_market_stall', 'x': 352, 'y': 488, 'width': 122, 'height': 112},
                    {'id': 5, 'name': 'plaza_well', 'type': 'prop_village_well', 'x': 752, 'y': 492, 'width': 82, 'height': 84},
                    {'id': 6, 'name': 'plaza_bench_w', 'type': 'prop_wooden_bench', 'x': 448, 'y': 392, 'width': 68, 'height': 48},
                    {'id': 7, 'name': 'plaza_tree_nw', 'type': 'prop_tree', 'x': 96, 'y': 96, 'width': 108, 'height': 112},
                    {'id': 8, 'name': 'plaza_tree_sw', 'type': 'prop_tree', 'x': 128, 'y': 640, 'width': 104, 'height': 108},
                    {'id': 9, 'name': 'plaza_flowers_ne', 'type': 'nature_flowers_yellow', 'x': 896, 'y': 288, 'width': 44, 'height': 44, 'properties': [{'name': 'collidable', 'type': 'bool', 'value': False}]},
                ],
                'opacity': 1,
                'type': 'objectgroup',
                'visible': True,
                'x': 0,
                'y': 0,
            },
            {
                'draworder': 'topdown',
                'id': 4,
                'name': 'Entities',
                'objects': [
                    {
                        'id': 10,
                        'name': 'player_spawn',
                        'type': 'player_spawn',
                        'point': True,
                        'x': 576,
                        'y': 608,
                        'width': 0,
                        'height': 0,
                        'properties': [{'name': 'facing', 'type': 'string', 'value': 'north'}],
                    },
                    {
                        'id': 11,
                        'name': 'plaza_villager',
                        'type': 'npc_villager',
                        'x': 432,
                        'y': 340,
                        'width': 40,
                        'height': 66,
                        'properties': [
                            {'name': 'dialogId', 'type': 'string', 'value': 'dialog.villager.welcome'},
                            {'name': 'patrolDx', 'type': 'float', 'value': 120},
                            {'name': 'patrolDy', 'type': 'float', 'value': 0},
                            {'name': 'patrolSpeed', 'type': 'float', 'value': 52},
                            {'name': 'pauseDuration', 'type': 'float', 'value': 1.2},
                        ],
                    },
                    {
                        'id': 12,
                        'name': 'plaza_guard',
                        'type': 'npc_guard',
                        'x': 720,
                        'y': 352,
                        'width': 37,
                        'height': 70,
                        'properties': [
                            {'name': 'dialogId', 'type': 'string', 'value': 'dialog.guard.welcome'},
                            {'name': 'patrolDx', 'type': 'float', 'value': 0},
                            {'name': 'patrolDy', 'type': 'float', 'value': 128},
                            {'name': 'patrolSpeed', 'type': 'float', 'value': 56},
                            {'name': 'pauseDuration', 'type': 'float', 'value': 1.1},
                        ],
                    },
                    {
                        'id': 13,
                        'name': 'east_slime_king',
                        'type': 'slime_king_boss',
                        'x': 1040,
                        'y': 640,
                        'width': 112,
                        'height': 104,
                    },
                ],
                'opacity': 1,
                'type': 'objectgroup',
                'visible': True,
                'x': 0,
                'y': 0,
            },
            {
                'draworder': 'topdown',
                'id': 5,
                'name': 'Triggers',
                'objects': [
                    {
                        'id': 14,
                        'name': 'plaza_exit_overworld',
                        'type': 'stairs_down',
                        'x': 576,
                        'y': 768,
                        'width': 64,
                        'height': 64,
                        'properties': [{'name': 'targetRoom', 'type': 'string', 'value': 'sample-overworld'}],
                    },
                    {
                        'id': 15,
                        'name': 'plaza_volcanic_portal',
                        'type': 'portal',
                        'x': 1088,
                        'y': 144,
                        'width': 64,
                        'height': 64,
                        'properties': [{'name': 'targetRoom', 'type': 'string', 'value': 'sample-volcanic-sanctum'}],
                    },
                ],
                'opacity': 1,
                'type': 'objectgroup',
                'visible': True,
                'x': 0,
                'y': 0,
            },
        ],
        'nextlayerid': 6,
        'nextobjectid': 16,
        'orientation': 'orthogonal',
        'renderorder': 'right-down',
        'tiledversion': '1.11.0',
        'tileheight': tile_px,
        'tilesets': [embedded_tileset],
        'tilewidth': tile_px,
        'type': 'map',
        'version': '1.10',
        'width': tp_w,
    }

    # Build sample-volcanic-sanctum.tmj (16x12 enclosed boss chamber with Dungeon Stone <-> Volcanic Basalt
    # caldera perimeter and Dungeon Stone <-> Astral Obsidian inner dragon dais)
    vs_w, vs_h = 16, 12
    # Dungeon Terrains colors: 1=Dungeon Stone, 4=Astral Obsidian, 5=Volcanic Basalt
    vs_basalt_corners = [[5 for _ in range(vs_w + 1)] for _ in range(vs_h + 1)]
    for vy in range(3, 10):
        for vx in range(4, 13):
            vs_basalt_corners[vy][vx] = 1
    vs_floor_base = solve_wang_layer(vs_basalt_corners, 'Dungeon Terrains')

    vs_obsidian_corners = [[1 for _ in range(vs_w + 1)] for _ in range(vs_h + 1)]
    for vy in range(4, 9):
        for vx in range(6, 11):
            vs_obsidian_corners[vy][vx] = 4
    vs_obsidian_raw = solve_wang_layer(vs_obsidian_corners, 'Dungeon Terrains', omit_pure_color=1)

    vs_floor = []
    vs_walls = []
    wall_cap_gid = gid_by_tile_id['wall_cap']
    for y in range(vs_h):
        for x in range(vs_w):
            idx = y * vs_w + x
            is_border = x == 0 or y == 0 or x == vs_w - 1 or y == vs_h - 1
            if is_border:
                vs_floor.append(0)
                vs_walls.append(wall_cap_gid)
            else:
                vs_floor.append(vs_obsidian_raw[idx] if vs_obsidian_raw[idx] != 0 else vs_floor_base[idx])
                vs_walls.append(0)

    sample_volcanic_sanctum_tmj = {
        'compressionlevel': -1,
        'height': vs_h,
        'infinite': False,
        'properties': [
            {'name': 'enclosure', 'type': 'string', 'value': 'dungeon_walls'},
            {'name': 'ambientPreset', 'type': 'string', 'value': 'evening'},
            {'name': 'weatherPreset', 'type': 'string', 'value': 'embers'},
        ],
        'layers': [
            {
                'data': vs_floor,
                'height': vs_h,
                'id': 1,
                'name': 'Floor',
                'opacity': 1,
                'type': 'tilelayer',
                'visible': True,
                'width': vs_w,
                'x': 0,
                'y': 0,
            },
            {
                'data': vs_walls,
                'height': vs_h,
                'id': 2,
                'name': 'Walls',
                'opacity': 1,
                'type': 'tilelayer',
                'visible': False,
                'width': vs_w,
                'x': 0,
                'y': 0,
            },
            {
                'draworder': 'topdown',
                'id': 3,
                'name': 'Props',
                'objects': [
                    {'id': 1, 'name': 'sanctum_owl_statue', 'type': 'prop_owl_statue', 'x': 192, 'y': 544, 'width': 62, 'height': 74, 'properties': [{'name': 'dialogId', 'type': 'string', 'value': 'dialog.owl.volcanic_hint'}]},
                    {'id': 2, 'name': 'volcanic_brazier_nw', 'type': 'prop_brazier_lit', 'x': 256, 'y': 192, 'width': 54, 'height': 62, 'properties': [{'name': 'glow', 'type': 'bool', 'value': True}]},
                    {'id': 3, 'name': 'volcanic_brazier_ne', 'type': 'prop_brazier_lit', 'x': 704, 'y': 192, 'width': 54, 'height': 62, 'properties': [{'name': 'glow', 'type': 'bool', 'value': True}]},
                    {'id': 4, 'name': 'volcanic_pillar_w', 'type': 'prop_sanctum_pillar', 'x': 192, 'y': 352, 'width': 58, 'height': 92},
                    {'id': 5, 'name': 'volcanic_pillar_e', 'type': 'prop_sanctum_pillar', 'x': 768, 'y': 352, 'width': 58, 'height': 92},
                ],
                'opacity': 1,
                'type': 'objectgroup',
                'visible': True,
                'x': 0,
                'y': 0,
            },
            {
                'draworder': 'topdown',
                'id': 4,
                'name': 'Entities',
                'objects': [
                    {
                        'id': 6,
                        'name': 'player_spawn',
                        'type': 'player_spawn',
                        'point': True,
                        'x': 512,
                        'y': 608,
                        'width': 0,
                        'height': 0,
                        'properties': [{'name': 'facing', 'type': 'string', 'value': 'north'}],
                    },
                    {
                        'id': 7,
                        'name': 'sanctum_astral_dragon',
                        'type': 'astral_dragon_boss',
                        'x': 448,
                        'y': 224,
                        'width': 124,
                        'height': 124,
                    },
                ],
                'opacity': 1,
                'type': 'objectgroup',
                'visible': True,
                'x': 0,
                'y': 0,
            },
            {
                'draworder': 'topdown',
                'id': 5,
                'name': 'Triggers',
                'objects': [
                    {
                        'id': 8,
                        'name': 'volcanic_exit_portal',
                        'type': 'portal',
                        'x': 480,
                        'y': 640,
                        'width': 64,
                        'height': 64,
                        'properties': [{'name': 'targetRoom', 'type': 'string', 'value': 'sample-town-plaza'}],
                    },
                    {
                        'id': 9,
                        'name': 'volcanic_reward_chest',
                        'type': 'chest_closed',
                        'x': 768,
                        'y': 560,
                        'width': 58,
                        'height': 54,
                        'properties': [{'name': 'reward', 'type': 'string', 'value': 'item_heart_container'}],
                    },
                ],
                'opacity': 1,
                'type': 'objectgroup',
                'visible': True,
                'x': 0,
                'y': 0,
            },
        ],
        'nextlayerid': 6,
        'nextobjectid': 10,
        'orientation': 'orthogonal',
        'renderorder': 'right-down',
        'tiledversion': '1.11.0',
        'tileheight': tile_px,
        'tilesets': [embedded_tileset],
        'tilewidth': tile_px,
        'type': 'map',
        'version': '1.10',
        'width': vs_w,
    }

    # Turnkey Tiled 1.10/1.11 project definition with custom enums & classes for diorama authoring
    diorama_tiled_project = {
        'automappingRulesFile': '',
        'commands': [],
        'compatibilityVersion': 1100,
        'extensionsPath': 'extensions',
        'folders': ['.'],
        'objectTypesFile': '',
        'propertyTypes': [
            {
                'id': 1,
                'name': 'DioramaEnclosure',
                'storageType': 'string',
                'type': 'enum',
                'values': ['open_overworld', 'dungeon_walls'],
                'valuesAsFlags': False,
            },
            {
                'id': 2,
                'name': 'DioramaAmbientPreset',
                'storageType': 'string',
                'type': 'enum',
                'values': ['day', 'evening', 'night'],
                'valuesAsFlags': False,
            },
            {
                'id': 3,
                'name': 'DioramaWeatherPreset',
                'storageType': 'string',
                'type': 'enum',
                'values': ['none', 'fireflies', 'embers', 'leaves', 'rain', 'snow', 'sunmotes'],
                'valuesAsFlags': False,
            },
            {
                'id': 4,
                'name': 'DioramaJumpDirection',
                'storageType': 'string',
                'type': 'enum',
                'values': ['south', 'east', 'west'],
                'valuesAsFlags': False,
            },
            {
                'id': 5,
                'name': 'DioramaActorProfile',
                'storageType': 'string',
                'type': 'enum',
                'values': [
                    'player_spawn',
                    'npc_elder',
                    'npc_shopkeeper',
                    'npc_blacksmith',
                    'npc_villager',
                    'npc_guard',
                    'goblin_patrol',
                    'boar_charge',
                    'skeleton_guard',
                    'arcane_mage',
                    'mushroom_hopper',
                    'bat_orbit',
                    'slime_boss',
                    'golem_boss',
                    'crimson_knight_boss',
                ],
                'valuesAsFlags': False,
            },
            {
                'id': 6,
                'name': 'DioramaLedge',
                'type': 'class',
                'color': '#5ab552',
                'drawFill': True,
                'useAs': ['object'],
                'members': [
                    {'name': 'oneWayJump', 'type': 'bool', 'value': True},
                    {'name': 'jumpDirection', 'type': 'string', 'propertyType': 'DioramaJumpDirection', 'value': 'south'},
                    {'name': 'dropTiles', 'type': 'float', 'value': 2.0},
                ],
            },
            {
                'id': 7,
                'name': 'DioramaBridge',
                'type': 'class',
                'color': '#c8935a',
                'drawFill': True,
                'useAs': ['object'],
                'members': [
                    {'name': 'bridge', 'type': 'bool', 'value': True},
                    {'name': 'layer', 'type': 'string', 'value': 'floor'},
                    {'name': 'collidable', 'type': 'bool', 'value': False},
                ],
            },
            {
                'id': 8,
                'name': 'DioramaTrigger',
                'type': 'class',
                'color': '#4da6ff',
                'drawFill': True,
                'useAs': ['object'],
                'members': [
                    {'name': 'targetRoom', 'type': 'string', 'value': ''},
                    {'name': 'targetSpawn', 'type': 'string', 'value': ''},
                    {'name': 'passageCell', 'type': 'int', 'value': -1},
                    {'name': 'reward', 'type': 'string', 'value': ''},
                ],
            },
            {
                'id': 9,
                'name': 'DioramaNpc',
                'type': 'class',
                'color': '#f0b84c',
                'drawFill': True,
                'useAs': ['object'],
                'members': [
                    {'name': 'dialogId', 'type': 'string', 'value': ''},
                    {'name': 'shopType', 'type': 'string', 'value': ''},
                    {'name': 'waypoints', 'type': 'string', 'value': ''},
                    {'name': 'patrolSpeed', 'type': 'float', 'value': 54.0},
                    {'name': 'pauseDuration', 'type': 'float', 'value': 1.2},
                ],
            },
        ],
    }

    # Build diorama-objects.tsx (collection-of-images with embedded collision objectgroups; excludes static_enemy_ref)
    obj_entries = [
        asset for asset in catalog['assets']
        if asset['role'] == 'sprite'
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
        (tdir / 'sample-interior.tmj').write_text(
            json.dumps(sample_interior_tmj, ensure_ascii=False, indent=2) + '\n', encoding='utf-8'
        )
        (tdir / 'sample-forge.tmj').write_text(
            json.dumps(sample_forge_tmj, ensure_ascii=False, indent=2) + '\n', encoding='utf-8'
        )
        (tdir / 'sample-inn.tmj').write_text(
            json.dumps(sample_inn_tmj, ensure_ascii=False, indent=2) + '\n', encoding='utf-8'
        )
        (tdir / 'sample-sanctum.tmj').write_text(
            json.dumps(sample_sanctum_tmj, ensure_ascii=False, indent=2) + '\n', encoding='utf-8'
        )
        (tdir / 'sample-highlands.tmj').write_text(
            json.dumps(sample_highlands_tmj, ensure_ascii=False, indent=2) + '\n', encoding='utf-8'
        )
        (tdir / 'sample-town-plaza.tmj').write_text(
            json.dumps(sample_town_plaza_tmj, ensure_ascii=False, indent=2) + '\n', encoding='utf-8'
        )
        (tdir / 'sample-volcanic-sanctum.tmj').write_text(
            json.dumps(sample_volcanic_sanctum_tmj, ensure_ascii=False, indent=2) + '\n', encoding='utf-8'
        )
        (tdir / 'diorama.tiled-project').write_text(
            json.dumps(diorama_tiled_project, ensure_ascii=False, indent=2) + '\n', encoding='utf-8'
        )

    return {
        'terrainTiles': len(terrain_specs),
        'wangSets': len(wangsets_json),
        'wangTerrainIndicesByAsset': wang_indices_by_asset,
        'objectEntries': len(obj_entries),
        'projectFile': 'diorama.tiled-project',
        'maps': [
            'sample-overworld.tmj',
            'sample-dungeon.tmj',
            'sample-interior.tmj',
            'sample-forge.tmj',
            'sample-inn.tmj',
            'sample-sanctum.tmj',
            'sample-highlands.tmj',
            'sample-town-plaza.tmj',
            'sample-volcanic-sanctum.tmj',
        ],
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

    asset_ids = [a['id'] for a in catalog['assets'] if a['role'] == 'sprite']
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
  nativeSize?: [number, number];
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
export const PORTRAIT_EMOTION_VARIANTS: Readonly<Record<string, Readonly<Record<string, DioramaFrameName>>>>;

export function resolveSpeakerPortrait(
  speakerKey: string,
  emotion?: 'neutral' | 'determined' | 'surprised' | 'happy' | string,
  textureOrSet?: Phaser.Textures.Texture | Set<string> | string[] | null
): DioramaFrameName | string;

export interface DioramaInputPromptBadgeHandle {
  readonly container: Phaser.GameObjects.Container | null;
  readonly icon: Phaser.GameObjects.Sprite | null;
  readonly text: Phaser.GameObjects.Text | null;
  setKey(nextKey: 'E' | 'SPACE' | 'ABXY' | string): string;
  setLabel(nextLabel: string): string;
  setVisible(nextVisible: boolean): boolean;
  setPosition(x: number, y: number): void;
  getState(): { key: string; frame: string; label: string; visible: boolean; rendered: boolean };
  destroy(): void;
}

export function createInputPromptBadge(
  scene: Phaser.Scene,
  options?: {
    x?: number;
    y?: number;
    key?: 'E' | 'SPACE' | 'ABXY' | string;
    label?: string;
    atlasKey?: string;
    iconSize?: number;
    depth?: number;
  }
): DioramaInputPromptBadgeHandle;

export interface DioramaHudHandle {
  update(room: unknown, run: unknown): void;
  renderDialog(dlg: { speaker?: string; speakerKey?: string; emotion?: string; portraitFrame?: string; text?: string; shopHint?: string } | null): void;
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

// fx-kit.js types
export type DioramaLightPresetName =
  | 'torch'
  | 'lantern'
  | 'crystal_blue'
  | 'crystal_red'
  | 'portal'
  | 'mushroom_glow'
  | 'shrine'
  | 'campfire';

export interface DioramaLightPreset {
  color: number;
  radius: number;
  intensity: number;
  attenuation: number;
  flickerAmp: number;
  flickerSpeed: number;
  offsetY: number;
}

export const LIGHT_PRESETS: Readonly<Record<DioramaLightPresetName, Readonly<DioramaLightPreset>>>;
export const DEFAULT_TILT_SHIFT_CONFIG: Readonly<{
  radius: number;
  amount: number;
  contrast: number;
  blurX: number;
  blurY: number;
  strength: number;
}>;
export const DEFAULT_VIGNETTE_CONFIG: Readonly<{
  x: number;
  y: number;
  radius: number;
  strength: number;
  color: number;
}>;

export type DioramaTimeOfDayPreset = 'day' | 'evening' | 'night';

export interface DioramaTimeOfDayConfig {
  color: number;
  alpha: number;
  lightMultiplier: number;
  vignetteStrength: number;
}

export const TIME_OF_DAY_PRESETS: Readonly<Record<DioramaTimeOfDayPreset, Readonly<DioramaTimeOfDayConfig>>>;

export interface DioramaAmbientOverlayHandle {
  readonly preset: DioramaTimeOfDayPreset;
  readonly rect: Phaser.GameObjects.Rectangle | null;
  setPreset(nextPreset: DioramaTimeOfDayPreset | string): DioramaTimeOfDayPreset;
  getPreset(): DioramaTimeOfDayPreset;
  getState(): {
    preset: DioramaTimeOfDayPreset;
    alpha: number;
    color: number;
    lightMultiplier: number;
    vignetteStrength: number;
    visible: boolean;
  };
  destroy(): void;
}

export function createDioramaAmbientOverlay(
  scene: Phaser.Scene,
  options?: {
    preset?: DioramaTimeOfDayPreset | string;
    depth?: number;
    width?: number | null;
    height?: number | null;
    pointLightRig?: DioramaPointLightRig | null;
    cameraFx?: DioramaCameraFxHandle | null;
  }
): DioramaAmbientOverlayHandle;

export function inferLightPreset(assetId: string): DioramaLightPresetName | null;

export interface DioramaCameraFxHandle {
  readonly supported: boolean;
  readonly enabled: boolean;
  readonly tiltShift: Phaser.Filters.Bokeh | null;
  readonly vignette: Phaser.Filters.Vignette | null;
  setEnabled(next: boolean): boolean;
  isEnabled(): boolean;
  setTiltShift(params?: Partial<typeof DEFAULT_TILT_SHIFT_CONFIG>): void;
  setVignette(params?: Partial<typeof DEFAULT_VIGNETTE_CONFIG>): void;
  getState(): {
    supported: boolean;
    enabled: boolean;
    hasTiltShift: boolean;
    hasVignette: boolean;
  };
  destroy(): void;
}

export function applyDioramaCameraFX(
  camera: Phaser.Cameras.Scene2D.Camera,
  options?: {
    enabled?: boolean;
    tiltShift?: boolean | Partial<typeof DEFAULT_TILT_SHIFT_CONFIG>;
    vignette?: boolean | Partial<typeof DEFAULT_VIGNETTE_CONFIG>;
  }
): DioramaCameraFxHandle;

export interface DioramaPointLightHandle {
  id: string;
  preset: string;
  light: Phaser.GameObjects.PointLight;
  offsetY: number;
  baseIntensity: number;
  flickerAmp: number;
  flickerSpeed: number;
  phase: number;
  setColor(hex: number | string): void;
  setVisible(visible: boolean): void;
  setPosition(x: number, y: number): void;
  destroy(): void;
}

export interface DioramaPointLightRig {
  readonly supported: boolean;
  readonly layer: Phaser.GameObjects.Layer | null;
  addLight(options?: {
    id?: string | null;
    x?: number;
    y?: number;
    preset?: DioramaLightPresetName | string;
    color?: number | null;
    radius?: number | null;
    intensity?: number | null;
    attenuation?: number | null;
    flickerAmp?: number | null;
    flickerSpeed?: number | null;
    phase?: number | null;
    offsetY?: number | null;
  }): DioramaPointLightHandle | null;
  removeLight(idOrRec: string | DioramaPointLightHandle): boolean;
  setColor(id: string, hex: number | string): void;
  setIntensityMultiplier(mult?: number): number;
  getIntensityMultiplier(): number;
  update(timeSec?: number): void;
  clear(): void;
  getCount(): number;
  getState(): { supported: boolean; count: number; depth: number; intensityMultiplier: number; ids: string[] };
  destroy(): void;
}

export function createDioramaPointLightRig(
  scene: Phaser.Scene,
  options?: { depth?: number }
): DioramaPointLightRig;

export interface DioramaSceneLightingHandle {
  readonly supported: boolean;
  setAmbientColor(hex: number): void;
  addLight(x: number, y: number, radius?: number, color?: number, intensity?: number): Phaser.GameObjects.Light | null;
  addConeLight(
    x: number,
    y: number,
    radius?: number,
    color?: number,
    intensity?: number,
    rotation?: number,
    innerAngle?: number,
    outerAngle?: number
  ): Phaser.GameObjects.Light | null;
  enableOn(...gameObjects: Phaser.GameObjects.GameObject[]): void;
  disableOn(...gameObjects: Phaser.GameObjects.GameObject[]): void;
  clearLights(): void;
}

export function enableDioramaSceneLighting(
  scene: Phaser.Scene,
  options?: { ambientColor?: number }
): DioramaSceneLightingHandle;

// tiled-loader.js types
export interface TiledObjectAnchor {
  x: number;
  y: number;
  topLeftX: number;
  topLeftY: number;
  width: number;
  height: number;
  isTileObject: boolean;
}

export interface TiledFloorMaskResult {
  width: number;
  height: number;
  floorMask: boolean[][];
  floorCount: number;
}

export interface TiledTerrainGridResult {
  width: number;
  height: number;
  walkableGrid: boolean[][];
  hazardGrid: boolean[][];
  elevationGrid: number[][];
  bridgeGrid: boolean[][];
  tileIds: Array<Array<string | null>>;
  walkableCount: number;
  hazardCount: number;
  bridgeCount: number;
}

export interface TiledWangCornerGridResult {
  width: number;
  height: number;
  tileIds: number[][];
  gids: number[][];
  unmatchedCount: number;
}

export interface SpawnedTiledProp {
  id: string | number;
  name: string;
  assetId: string;
  x: number;
  y: number;
  sprite: Phaser.GameObjects.Sprite;
  shadow: Phaser.GameObjects.Ellipse | null;
  collider: Phaser.GameObjects.Zone | null;
  light: DioramaPointLightHandle | null;
  properties: Record<string, unknown>;
  raw: Record<string, unknown>;
}

export interface TiledNpcPatrolState {
  waypoints: Array<{ x: number; y: number }>;
  waypointIdx: number;
  speed: number;
  pauseDuration: number;
  pauseTimer: number;
  facing: 'north' | 'south' | 'east' | 'west' | string;
  moving: boolean;
  paused: boolean;
}

export interface SpawnedTiledActor {
  id: string | number;
  name: string;
  type: string;
  profile: string;
  animKey: string | null;
  idleAnimKey: string | null;
  talkAnimKey: string | null;
  walkAnimPrefix: string | null;
  patrolState: TiledNpcPatrolState | null;
  x: number;
  y: number;
  sprite: Phaser.GameObjects.Sprite;
  shadow: Phaser.GameObjects.Ellipse | null;
  baseScale: number;
  properties: Record<string, unknown>;
  raw: Record<string, unknown>;
}

export interface SpawnedTiledTrigger {
  id: string | number;
  name: string;
  type: string;
  kind: string;
  x: number;
  y: number;
  width: number;
  height: number;
  targetRoom: string | null;
  targetSpawn: string | null;
  passageCell: number | null;
  sprite: Phaser.GameObjects.Sprite | null;
  zone: Phaser.GameObjects.Zone | null;
  light: DioramaPointLightHandle | null;
  properties: Record<string, unknown>;
  raw: Record<string, unknown>;
}

export interface SpawnedTiledLedge {
  id: string | number;
  name: string;
  x: number;
  y: number;
  width: number;
  height: number;
  direction: 'south' | 'east' | 'west' | 'north' | string;
  dropTiles: number;
  elevationDelta: number;
  oneWayJump: boolean;
  properties: Record<string, unknown>;
  raw: Record<string, unknown>;
}

export interface TiledLedgeHopPlan {
  ledgeId: string | number;
  direction: 'south' | 'east' | 'west' | 'north' | string;
  startX: number;
  startY: number;
  endX: number;
  endY: number;
  duration: number;
  elapsed: number;
  arcHeightPx: number;
  elevationDelta: number;
  done: boolean;
}

export interface SpawnedTiledObjectsResult {
  playerSpawn: { x: number; y: number; facing: string; properties: Record<string, unknown>; raw: Record<string, unknown> } | null;
  props: SpawnedTiledProp[];
  actors: SpawnedTiledActor[];
  triggers: SpawnedTiledTrigger[];
  ledges: SpawnedTiledLedge[];
  propColliders: Phaser.Physics.Arcade.StaticGroup | null;
  triggerZones: Phaser.Physics.Arcade.StaticGroup | null;
  lights: DioramaPointLightHandle[];
}

export interface DioramaTiledRoomHandle extends SpawnedTiledObjectsResult {
  tilemap: Phaser.Tilemaps.Tilemap;
  tileset: Phaser.Tilemaps.Tileset | null;
  enclosure: 'dungeon_walls' | 'open_overworld' | string;
  tileLayers: Phaser.Tilemaps.TilemapLayer[];
  walls: {
    compiled: CompiledDioramaWallLayout;
    baked: ReturnType<typeof bakeDioramaWallTextures>;
    bgSprite: Phaser.GameObjects.Image;
    fgSprite: Phaser.GameObjects.Image;
    lintelSprite: Phaser.GameObjects.Image | null;
  } | null;
  wallColliders: Phaser.Physics.Arcade.StaticGroup | null;
  cameraFx: DioramaCameraFxHandle | null;
  ambientOverlay: DioramaAmbientOverlayHandle | null;
  bounds: { x: number; y: number; width: number; height: number };
  destroy(): void;
}

export function parseTiledProperties(
  rawProps: Array<{ name: string; type?: string; value: unknown }> | Record<string, unknown> | null | undefined
): Record<string, unknown>;

export function resolveTiledObjectAnchor(
  obj: { x?: number; y?: number; width?: number; height?: number; gid?: number; point?: boolean },
  assetMeta?: { pivot?: [number, number] } | null
): TiledObjectAnchor;

export function extractTiledFloorMask(
  tilemapOrJson: Phaser.Tilemaps.Tilemap | Record<string, unknown>,
  options?: {
    floorLayerName?: string | null;
    wallLayerName?: string | null;
    excludeTileIds?: string[];
  }
): TiledFloorMaskResult;

export function extractTiledTerrainGrid(
  tilemapOrJson: Phaser.Tilemaps.Tilemap | Record<string, unknown>,
  options?: {
    layerNames?: string[];
    wallLayerName?: string | null;
    bridgeLayers?: string[];
    applyBridgeOverrides?: boolean;
    cellPx?: number | null;
  }
): TiledTerrainGridResult;

export function tryTiledLedgeHop(
  actorPos: { x: number; y: number },
  moveDir: 'south' | 'east' | 'west' | 'north' | { x?: number; y?: number },
  ledges: SpawnedTiledLedge[],
  options?: {
    cellPx?: number;
    triggerMarginPx?: number;
    duration?: number;
    arcHeightPx?: number;
  }
): TiledLedgeHopPlan | null;

export function stepTiledLedgeHop(
  plan: TiledLedgeHopPlan,
  dtSec?: number
): { x: number; y: number; z: number; progress: number; done: boolean };

export function autoTileWangCornerGrid(
  cornerGrid: number[][],
  wangSetOrTmj: Record<string, unknown>,
  options?: {
    wangSetName?: string | null;
    firstGid?: number;
    fallbackTileId?: number;
    omitPureColor?: number | null;
  }
): TiledWangCornerGridResult;

export function spawnTiledObjects(
  scene: Phaser.Scene,
  pack: Partial<DioramaPackManifest>,
  tilemap: Phaser.Tilemaps.Tilemap | Record<string, unknown>,
  options?: {
    atlasKey?: string;
    offsetX?: number;
    offsetY?: number;
    cellPx?: number;
    propLayers?: string[];
    entityLayers?: string[];
    triggerLayers?: string[];
    createColliders?: boolean;
    createShadows?: boolean;
    pointLightRig?: DioramaPointLightRig | null;
    layer?: Phaser.GameObjects.Layer | null;
    onSpawnProp?: ((prop: SpawnedTiledProp) => void) | null;
    onSpawnActor?: ((actor: SpawnedTiledActor) => void) | null;
    onSpawnTrigger?: ((trigger: SpawnedTiledTrigger) => void) | null;
  }
): SpawnedTiledObjectsResult;

export function updateTiledNpcWander(
  actors: SpawnedTiledActor[],
  dtSec?: number,
  options?: {
    playerX?: number | null;
    playerY?: number | null;
    yieldRadius?: number;
    pausedActorIds?: Set<string | number> | Array<string | number> | null;
  }
): number;

export function buildDioramaTiledRoom(
  scene: Phaser.Scene,
  pack: Partial<DioramaPackManifest>,
  options: {
    mapKey: string;
    tilesetName?: string;
    tilesetImageKey?: string;
    tileWidth?: number;
    tileHeight?: number;
    tileMargin?: number;
    tileSpacing?: number;
    atlasKey?: string;
    offsetX?: number;
    offsetY?: number;
    tileLayers?: string[] | null;
    enclosure?: 'auto' | 'dungeon_walls' | 'open_overworld';
    palette?: { floor?: string; wallFace?: string; wallCap?: string };
    gates?: Array<number | { passageCell?: number; cell?: number }> | null;
    partitions?: Array<{ col: number; openRowStart: number; openRowEnd: number }>;
    createColliders?: boolean;
    createShadows?: boolean;
    pointLightRig?: DioramaPointLightRig | null;
    cameraFx?: boolean | Parameters<typeof applyDioramaCameraFX>[1];
    ambientPreset?: DioramaTimeOfDayPreset | string | null;
    weatherPreset?: DioramaWeatherPreset | string | null;
    wallLayoutKey?: string | null;
    faceTextureKey?: string;
    capTextureKey?: string;
    nativeFaceSize?: [number, number];
    onSpawnProp?: ((prop: SpawnedTiledProp) => void) | null;
    onSpawnActor?: ((actor: SpawnedTiledActor) => void) | null;
    onSpawnTrigger?: ((trigger: SpawnedTiledTrigger) => void) | null;
  }
): DioramaTiledRoomHandle;

export type DioramaWeatherPreset = 'none' | 'fireflies' | 'embers' | 'leaves' | 'rain' | 'snow' | 'sunmotes';

export interface DioramaWeatherFXHandle {
  readonly preset: DioramaWeatherPreset;
  readonly enabled: boolean;
  setPreset(nextPreset: DioramaWeatherPreset | string): DioramaWeatherPreset;
  getPreset(): DioramaWeatherPreset;
  setEnabled(next: boolean): boolean;
  isEnabled(): boolean;
  update(dtSec?: number): void;
  getState(): { preset: DioramaWeatherPreset; enabled: boolean; activeCount: number; rendered: boolean };
  destroy(): void;
}

export const WEATHER_PRESETS: Readonly<Record<DioramaWeatherPreset, Record<string, unknown>>>;
export const PORTRAIT_BY_SPEAKER: Readonly<Record<string, DioramaFrameName>>;

export function createDioramaWeatherFX(
  scene: Phaser.Scene,
  options?: {
    preset?: DioramaWeatherPreset | string;
    depth?: number;
    width?: number | null;
    height?: number | null;
    enabled?: boolean;
  }
): DioramaWeatherFXHandle;

export function openTiledChest(
  scene: Phaser.Scene,
  triggerOrSprite: SpawnedTiledTrigger | Phaser.GameObjects.Sprite | null,
  options?: {
    atlasKey?: string;
    animKey?: DioramaAnimKey | string;
    finalFrame?: DioramaFrameName | string;
  }
): { played: boolean; animKey?: string | null; settledFrame: string | null };

// audio-kit.js types
export type DioramaFoleySfxKey =
  | 'slash'
  | 'spin'
  | 'hit'
  | 'block'
  | 'bow'
  | 'boomerang'
  | 'fuse'
  | 'boom'
  | 'pot_smash'
  | 'chest'
  | 'gem'
  | 'key'
  | 'door'
  | 'swim'
  | 'floor_crumble'
  | 'mimic_chomp'
  | 'dash'
  | 'jump'
  | 'charge_ready'
  | 'boss_roar';

export type DioramaFoleyStingKey =
  | 'sting_puzzle_secret'
  | 'sting_item_fanfare'
  | 'sting_boss_intro'
  | 'sting_inn_rest'
  | 'sting_victory_clear'
  | 'sting_game_over';

export type DioramaAmbientPreset = 'village' | 'interior' | 'dungeon' | 'coast' | 'alpine' | 'volcanic';
export type DioramaAudioMode = 'hybrid' | 'foley' | 'synth';

export const FOLEY_SFX_KEYS: readonly DioramaFoleySfxKey[];
export const FOLEY_STING_KEYS: readonly DioramaFoleyStingKey[];
export const AMBIENT_LOOP_PRESETS: Readonly<Record<DioramaAmbientPreset, string>>;

export function inferRoomAmbience(roomIdOrTheme: string): DioramaAmbientPreset;

export function preloadDioramaAudio(
  scene: Phaser.Scene,
  options?: {
    baseUrl?: string;
    audioDir?: string;
    sfxKeys?: readonly string[];
    stingKeys?: readonly string[];
    ambientPresets?: readonly string[];
    keyPrefix?: string;
    ambientPrefix?: string;
  }
): Array<[string, string]>;

export interface DioramaAudioController {
  play(key: string): boolean;
  playSting(key: DioramaFoleyStingKey | string, options?: { volume?: number }): boolean;
  setAmbience(presetOrNull: DioramaAmbientPreset | string | null): DioramaAmbientPreset | null;
  getAmbience(): DioramaAmbientPreset | null;
  setMode(nextMode: DioramaAudioMode): DioramaAudioMode;
  getMode(): DioramaAudioMode;
  setEnabled(next: boolean): boolean;
  isEnabled(): boolean;
  getState(): {
    enabled: boolean;
    mode: DioramaAudioMode;
    desiredAmbience: DioramaAmbientPreset | null;
    activeAmbience: DioramaAmbientPreset | null;
    lastSource: 'foley' | 'synth' | null;
    loadedFoleyCount: number;
    loadedStingCount: number;
    loadedAmbientCount: number;
  };
  destroy(): void;
}

export function createDioramaAudioController(
  scene: Phaser.Scene | null,
  options?: {
    sfxCues?: Record<string, unknown>;
    enabled?: boolean;
    mode?: DioramaAudioMode;
    volume?: number;
    ambientVolume?: number;
    keyPrefix?: string;
    ambientPrefix?: string;
  }
): DioramaAudioController;
''',
    ]
    return '\n'.join(parts)


def write_consumer_package_files(
    dist_dir: Path,
    version: str,
    webp_mb: float,
    total_frames: int,
    anim_count: int,
    tile_count: int,
    core_webp_mb: float,
    core_frames: int,
    core_anim_count: int,
    core_tile_count: int,
    core_page_count: int,
    total_page_count: int,
) -> None:
    """Write dist/phaser/package.json and dist/phaser/README.md for Vite / Phaser 4 consumers like pyquest."""
    pkg = {
        'name': '@nli/diorama-phaser-sdk',
        'version': version,
        'description': (
            'Soft Fantasy ARPG — Standalone Phaser 4 WebP MultiAtlas (Core + Full tiers), Tiled Room Builder, '
            'Diorama Wall Baker, Miniature Tilt-Shift/PointLight/Weather FX Kit & Painted HUD SDK'
        ),
        'type': 'module',
        'main': './diorama-phaser.js',
        'types': './diorama-phaser.d.ts',
        'exports': {
            '.': {'types': './diorama-phaser.d.ts', 'import': './diorama-phaser.js'},
            './wall-baker': {'types': './diorama-phaser.d.ts', 'import': './wall-baker.js'},
            './hud-kit': {'types': './diorama-phaser.d.ts', 'import': './hud-kit.js'},
            './tiled-loader': {'types': './diorama-phaser.d.ts', 'import': './tiled-loader.js'},
            './fx-kit': {'types': './diorama-phaser.d.ts', 'import': './fx-kit.js'},
            './audio-kit': {'types': './diorama-phaser.d.ts', 'import': './audio-kit.js'},
            './starter-scene-example': './starter-scene-example.js',
            './pack.json': './diorama-pack.json',
            './core-pack.json': './diorama-core-pack.json',
            './audio-manifest.json': './audio/audio-manifest.json',
        },
        'peerDependencies': {
            'phaser': '^4.0.0',
        },
    }
    (dist_dir / 'package.json').write_text(json.dumps(pkg, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')

    readme = f'''# `@nli/diorama-phaser-sdk` (Phaser 4 Consumer Bundle)

Standalone WebP MultiAtlas + pure-ESM Phaser 4 runtime SDK generated from `soft-fantasy-arpg-assets` (`v{version}`).

- **Full Pack (`diorama-pack.json`):** `{webp_mb:.2f} MB` WebP (`{total_frames}` frames across `{total_page_count}` pages, `{anim_count}` animations, `{tile_count}` seamless tiles)
- **Core Pack (`diorama-core-pack.json`):** `{core_webp_mb:.2f} MB` WebP (`{core_frames}` frames sharing the leading `{core_page_count}` atlas pages with zero file duplication, `{core_anim_count}` animations, `{core_tile_count}` core seamless tiles — Hero, Town NPCs, HUD/Portraits, Items, VFX & essential dungeon props)
- **Target Engine:** Phaser `4.3.0+` (WebGL with automatic Canvas fallback guards)
- **Zero DOM dependencies** across all SDK modules (`diorama-phaser.js`, `wall-baker.js`, `hud-kit.js`, `tiled-loader.js`, `fx-kit.js`, `audio-kit.js`)
- **Opt-In Foley Audio Sub-Pack (`audio/`):** `20` physical-modeled Opus-in-OGG one-shots + `6` Zelda-style musical stings + `6` seamless biome loops (`audio/audio-manifest.json`), loaded via `preloadDioramaAudio` / `createDioramaAudioController` with seamless WebAudio synth fallback.

## Quick Setup in `pyquest` (or any Vite + Phaser 4 repo)

### Option A — Sync static assets into `public/assets/diorama/` (Recommended for Vite)

From the `soft-fantasy-arpg-assets` repo root:

```bash
npm run sync:pyquest
# or to any custom path:
python3 Tools/export_phaser_pack.py --sync-to /path/to/your-game/public/assets/diorama
```

### Option B — Install JS SDK modules locally via `file:` dependency

In `pyquest/package.json`:

```json
{{
  "dependencies": {{
    "@nli/diorama-phaser-sdk": "file:../soft-fantasy-arpg-assets/dist/phaser"
  }}
}}
```

Then import modules with full TypeScript autocomplete (`diorama-phaser.d.ts`):

```js
import {{ preloadDioramaPack, loadDioramaTilesFromPack, registerDioramaAnims, createActorSprite }} from '@nli/diorama-phaser-sdk';
import {{ buildDioramaTiledRoom }} from '@nli/diorama-phaser-sdk/tiled-loader';
import {{ applyDioramaCameraFX, createDioramaPointLightRig, createDioramaWeatherFX }} from '@nli/diorama-phaser-sdk/fx-kit';
import {{ createDioramaHud }} from '@nli/diorama-phaser-sdk/hud-kit';

// Full Pack (all biomes, bosses, buildings & interiors):
preloadDioramaPack(this, {{ baseUrl: 'assets/diorama' }});

// Or lightweight Core Pack (< 3.5 MB fast boot: Hero, NPCs, HUD/Portraits, Items, VFX & core props):
preloadDioramaPack(this, {{
  baseUrl: 'assets/diorama',
  packJson: 'diorama-core-pack.json',
  atlasJson: 'diorama-core-atlas.json',
}});
```

See [`starter-scene-example.js`](./starter-scene-example.js) for a complete, copy-pasteable Arcade Physics + Tiled + Tilt-Shift + PointLight + Weather + HUD Phaser 4 scene.
'''
    (dist_dir / 'README.md').write_text(readme, encoding='utf-8')


def sync_dist_to_target(dist_dir: Path, target_dir: Path) -> int:
    """Copy built dist/phaser/ consumer bundle to an external target directory (opt-in via --sync-to)."""
    target_dir = target_dir.resolve()
    target_dir.mkdir(parents=True, exist_ok=True)
    for stale_atlas in target_dir.glob('diorama-atlas-*.webp'):
        stale_atlas.unlink()
    tiles_target = target_dir / 'tiles'
    if tiles_target.exists():
        for stale_tile in tiles_target.glob('*.webp'):
            stale_tile.unlink()
    audio_target = target_dir / 'audio'
    if audio_target.exists():
        for stale_ogg in audio_target.glob('*.ogg'):
            stale_ogg.unlink()

    copied = 0
    for src_path in sorted(dist_dir.rglob('*')):
        rel = src_path.relative_to(dist_dir)
        dst_path = target_dir / rel
        if src_path.is_dir():
            dst_path.mkdir(parents=True, exist_ok=True)
        else:
            dst_path.parent.mkdir(parents=True, exist_ok=True)
            shutil.copy2(src_path, dst_path)
            copied += 1
    return copied


def export_phaser_pack(export_tiled: bool = False, sync_to: str | None = None) -> None:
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
    core_frames, expansion_frames = partition_core_frames(catalog, frames_to_pack)
    core_frame_names = {item['filename'] for item in core_frames}
    core_pages = shelf_pack_frames(core_frames)
    expansion_pages = shelf_pack_frames(expansion_frames)
    pages = core_pages + expansion_pages
    core_page_count = len(core_pages)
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

    core_webp_textures = webp_textures[:core_page_count]
    core_webp_page_stats = webp_page_stats[:core_page_count]
    core_webp_atlas_json = {
        'textures': core_webp_textures,
        'meta': {
            'app': 'NLI Soft Fantasy ARPG — Tools/export_phaser_pack.py',
            'version': catalog['version'],
            'tier': 'core',
            'format': 'Phaser 4 MultiAtlas Core Tier (WebP, shared leading pages)',
            'source_kit_pixel_postprocessing': catalog['pixelPostprocessing'],
            'derived_export_note': (
                'Zero-duplication Core tier referencing leading diorama-atlas-*.webp pages; '
                'source PNGs/JPGs under Assets/ remain byte-identical.'
            ),
        },
    }
    core_webp_atlas_path = DIST_PHASER_DIR / 'diorama-core-atlas.json'
    core_webp_atlas_path.write_text(
        json.dumps(core_webp_atlas_json, ensure_ascii=False, indent=2) + '\n', encoding='utf-8'
    )

    core_webp_tile_map = {tid: webp_tile_map[tid] for tid in CORE_TILE_IDS if tid in webp_tile_map}
    core_atlas_webp_bytes = sum((DIST_PHASER_DIR / tex['image']).stat().st_size for tex in core_webp_textures)
    core_tile_webp_bytes = sum((DIST_PHASER_DIR / rel).stat().st_size for rel in core_webp_tile_map.values())
    core_packed_webp_bytes = core_atlas_webp_bytes + core_tile_webp_bytes + core_webp_atlas_path.stat().st_size

    packed_bytes = tile_bytes + atlas_png_bytes + atlas_path.stat().st_size
    packed_webp_bytes = webp_tile_bytes + atlas_webp_bytes + webp_atlas_path.stat().st_size
    assert packed_webp_bytes < int(7.5 * 1024 * 1024), f'Full dist/phaser WebP exceeds 7.5 MB budget: {packed_webp_bytes}'
    assert core_packed_webp_bytes < int(3.5 * 1024 * 1024), (
        f'Core dist/phaser WebP exceeds 3.5 MB budget: {core_packed_webp_bytes}'
    )
    raw_kit_bytes = compute_raw_kit_bytes(catalog)
    savings_percent = round((1.0 - packed_bytes / raw_kit_bytes) * 100.0, 1)
    webp_savings_percent = round((1.0 - packed_webp_bytes / raw_kit_bytes) * 100.0, 1)
    core_webp_savings_percent = round((1.0 - core_packed_webp_bytes / raw_kit_bytes) * 100.0, 1)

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

    tiled_summary = write_tiled_bundle(
        catalog,
        frame_lookup,
        [OUT_DIR / 'tiled', DIST_PHASER_DIR / 'tiled'],
    )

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
        'catalogMeta': build_catalog_meta(catalog, tiled_summary),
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
            'nativeSize': entry['nativeSize'],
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
            'firstFrame': sheet['frames'][0]['name'] if sheet.get('frames') else None,
            'anims': [a['key'] for a in sheet.get('anims', [])],
        }
        for sheet in catalog.get('animSheets', [])
    }
    diorama_pack = {
        'version': catalog['version'],
        'tier': 'full',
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

    core_anims = [a for a in anims if all(f in core_frame_names for f in a['frames'])]
    core_anim_keys = {a['key'] for a in core_anims}
    core_vfx_map = {k: v for k, v in VFX_ANIM_MAP.items() if v in core_anim_keys}
    core_slim_assets = {
        aid: meta
        for aid, meta in slim_assets.items()
        if aid in core_frame_names or aid in core_webp_tile_map
    }
    core_slim_anim_sheets = {
        sheet['id']: slim_anim_sheets[sheet['id']]
        for sheet in catalog.get('animSheets', [])
        if sheet['frames'] and all(f['name'] in core_frame_names for f in sheet['frames'])
    }
    diorama_core_pack = {
        'version': catalog['version'],
        'tier': 'core',
        'styleCode': catalog['styleCode'],
        'phaserMajor': 4,
        'cellPx': int(catalog['cellPx']),
        'atlasDensity': ATLAS_DENSITY,
        'textures': {
            'atlas': 'diorama-core-atlas.json',
            'tiles': core_webp_tile_map,
        },
        'stats': {
            'total_frames': len(core_frames),
            'atlas_pages': core_webp_page_stats,
            'raw_kit_bytes': raw_kit_bytes,
            'packed_webp_bytes': core_packed_webp_bytes,
            'savings_percent': core_webp_savings_percent,
        },
        'anims': core_anims,
        'vfxAnimMap': core_vfx_map,
        'assets': core_slim_assets,
        'animSheets': core_slim_anim_sheets,
        'sfxCues': sfx_cues,
        'calibration': {
            'pushContactOffsets': catalog['pushContactOffsets'],
        },
    }
    (DIST_PHASER_DIR / 'diorama-core-pack.json').write_text(
        json.dumps(diorama_core_pack, ensure_ascii=False, indent=2) + '\n', encoding='utf-8'
    )

    dts_content = generate_typescript_defs(catalog, anims, sorted(packed_names), sorted(tile_map.keys()))
    (SDK_SRC_DIR / 'diorama-phaser.d.ts').write_text(dts_content, encoding='utf-8')
    (DIST_PHASER_DIR / 'diorama-phaser.d.ts').write_text(dts_content, encoding='utf-8')

    for sdk_file in sorted(SDK_SRC_DIR.glob('*.js')):
        shutil.copy2(sdk_file, DIST_PHASER_DIR / sdk_file.name)

    raw_mb = raw_kit_bytes / (1024 * 1024)
    packed_mb = packed_bytes / (1024 * 1024)
    webp_mb = packed_webp_bytes / (1024 * 1024)
    core_webp_mb = core_packed_webp_bytes / (1024 * 1024)

    write_consumer_package_files(
        DIST_PHASER_DIR,
        version=catalog['version'],
        webp_mb=webp_mb,
        total_frames=len(frames_to_pack),
        anim_count=len(anims),
        tile_count=len(tile_map),
        core_webp_mb=core_webp_mb,
        core_frames=len(core_frames),
        core_anim_count=len(core_anims),
        core_tile_count=len(core_webp_tile_map),
        core_page_count=core_page_count,
        total_page_count=len(webp_page_stats),
    )

    print(
        f'Phaser 4 pack built: {len(frames_to_pack)} frames across {len(page_stats)} atlas page(s) '
        f'+ {len(tile_map)} TileSprite textures.\n'
        f'Showcase PNG: {packed_mb:.2f} MB packed vs {raw_mb:.2f} MB raw kit ({savings_percent}% reduction).\n'
        f'Consumer WebP Full (dist/phaser/): {webp_mb:.2f} MB packed ({webp_savings_percent}% reduction).\n'
        f'Consumer WebP Core (diorama-core-pack.json): {core_webp_mb:.2f} MB ({len(core_frames)} frames across '
        f'leading {core_page_count} page(s) + {len(core_webp_tile_map)} tiles, {len(core_anims)} anims, zero file duplication).'
    )
    for pg in page_stats:
        print(f'  - {pg["image"]}: {pg["size"][0]}x{pg["size"][1]} ({pg["frames"]} frames)')

    print(
        f'Tiled bundle exported: {tiled_summary["terrainTiles"]} terrain tiles '
        f'({tiled_summary["wangSets"]} Wang sets), '
        f'{tiled_summary["objectEntries"]} object defs, maps={", ".join(tiled_summary["maps"])}.'
    )

    if sync_to:
        target = Path(sync_to)
        if not target.is_absolute():
            target = (ROOT / target).resolve()
        copied_count = sync_dist_to_target(DIST_PHASER_DIR, target)
        print(f'Synced {copied_count} files from dist/phaser/ to {target}')


def main() -> None:
    parser = argparse.ArgumentParser(description='Export Phaser 4 MultiAtlas, WebP SDK bundle, Tiled maps, and dungeon-config.json')
    parser.add_argument(
        '--tiled',
        action='store_true',
        help='(Always enabled) Export Tiled .tsx/.tmj bundle into assets/tiled/ and dist/phaser/tiled/.',
    )
    parser.add_argument(
        '--sync-to',
        type=str,
        default=None,
        help='Opt-in: copy built dist/phaser/ bundle into an external game directory (e.g. ../pyquest/public/assets/diorama).',
    )
    args = parser.parse_args()
    export_phaser_pack(export_tiled=True or args.tiled, sync_to=args.sync_to)


if __name__ == '__main__':
    main()
