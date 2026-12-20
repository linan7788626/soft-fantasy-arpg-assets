#!/usr/bin/env python3
"""Deterministically synthesize 6 certified 4x4 (1024x1024) toy-diorama Wang corner autotile sheets.

Reads the pack's certified seamless base tiles under Assets/NLI_Prototype_Kit/Sprites/ read-only
(never modifying source JPG/PNG bytes) and composes Link's Awakening-inspired painterly terrain
transitions whose values AND analytic gradients are strictly periodic across all valid Wang edges.

Outputs:
  - Assets/NLI_Prototype_Kit/Sprites/Autotile_Wang_*.png (+ Unity TextureImporter .meta files)
  - Assets/NLI_Prototype_Kit/Documentation/p2-6-wang-autotiles.json (SHA-256 provenance record)
  - Optional visual QA contact sheet (--qa-out)
"""
from __future__ import annotations

import argparse
import hashlib
import json
import math
import re
import uuid
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
KIT_DIR = ROOT / 'Assets/NLI_Prototype_Kit'
SPRITES_DIR = KIT_DIR / 'Sprites'
DOC_DIR = KIT_DIR / 'Documentation'
META_TEMPLATE_PATH = SPRITES_DIR / 'Tile_Interior_StoneFloor.jpg.meta'
PROVENANCE_PATH = DOC_DIR / 'p2-6-wang-autotiles.json'

CELL_PX = 256
GRID_N = 4
SHEET_PX = CELL_PX * GRID_N

BASE_TILE_FILES = {
    'floor_grass': SPRITES_DIR / 'Floor_Overworld_Grass.jpg',
    'tile_path_dirt': SPRITES_DIR / 'Tile_Overworld_DirtPath.jpg',
    'tile_water': SPRITES_DIR / 'Tile_Overworld_Water.jpg',
    'tile_beach_sand': SPRITES_DIR / 'Tile_Beach_Sand.jpg',
    'tile_forest_moss': SPRITES_DIR / 'Tile_Forest_MossFloor.jpg',
    'floor': SPRITES_DIR / 'Floor_Diorama_v6.jpg',
    'tile_dungeon_pit': SPRITES_DIR / 'Tile_Dungeon_Abyss_Pit.jpg',
}

WANG_SHEETS = [
    {
        'id': 'autotile_wang_grass_dirt',
        'file': 'Autotile_Wang_Grass_DirtPath.png',
        'pairKey': 'grass_dirt',
        'terrainA': 'floor_grass',
        'terrainB': 'tile_path_dirt',
        'wangSet': 'Overworld Terrains',
        'preset': 'curb_grass_dirt',
        'seed': 101,
        'notes': '4x4 Wang corner autotile sheet (Grass <-> Dirt Path): crisp grass-blade overhang curb, sunlit turf rim & recessed dirt contact shadow',
    },
    {
        'id': 'autotile_wang_grass_water',
        'file': 'Autotile_Wang_Grass_Water.png',
        'pairKey': 'grass_water',
        'terrainA': 'floor_grass',
        'terrainB': 'tile_water',
        'wangSet': 'Overworld Terrains',
        'preset': 'shore_grass_water',
        'seed': 202,
        'notes': '4x4 Wang corner autotile sheet (Grass <-> Water): grassy embankment lip, warm clay bank, creamy toy-diorama seafoam & shallow turquoise shelf',
    },
    {
        'id': 'autotile_wang_sand_water',
        'file': 'Autotile_Wang_Sand_Water.png',
        'pairKey': 'sand_water',
        'terrainA': 'tile_beach_sand',
        'terrainB': 'tile_water',
        'wangSet': 'Overworld Terrains',
        'preset': 'shore_sand_water',
        'seed': 303,
        'notes': '4x4 Wang corner autotile sheet (Beach Sand <-> Water): damp darkened wet-sand band, glossy white surf foam crest & shallow lagoon gradient',
    },
    {
        'id': 'autotile_wang_grass_sand',
        'file': 'Autotile_Wang_Grass_Sand.png',
        'pairKey': 'grass_sand',
        'terrainA': 'floor_grass',
        'terrainB': 'tile_beach_sand',
        'wangSet': 'Overworld Terrains',
        'preset': 'verge_grass_sand',
        'seed': 404,
        'notes': '4x4 Wang corner autotile sheet (Grass <-> Beach Sand): tufted meadow verge with warm turf highlight and soft cast shadow onto coastal sand',
    },
    {
        'id': 'autotile_wang_grass_moss',
        'file': 'Autotile_Wang_Grass_Moss.png',
        'pairKey': 'grass_moss',
        'terrainA': 'floor_grass',
        'terrainB': 'tile_forest_moss',
        'wangSet': 'Overworld Terrains',
        'preset': 'tuft_grass_moss',
        'seed': 505,
        'notes': '4x4 Wang corner autotile sheet (Grass <-> Forest Moss): luminance-keyed clover & moss organic woodland border',
    },
    {
        'id': 'autotile_wang_floor_pit',
        'file': 'Autotile_Wang_Floor_AbyssPit.png',
        'pairKey': 'floor_pit',
        'terrainA': 'floor',
        'terrainB': 'tile_dungeon_pit',
        'wangSet': 'Dungeon Terrains',
        'preset': 'chasm_floor_pit',
        'seed': 606,
        'notes': '4x4 Wang corner autotile sheet (Dungeon Stone <-> Abyss Pit): beveled travertine stone brink with oblique 50-deg recessed chasm wall',
    },
]


def smoothstep(edge0: float, edge1: float, x: np.ndarray) -> np.ndarray:
    t = np.clip((x - edge0) / (edge1 - edge0), 0.0, 1.0)
    return t * t * (3.0 - 2.0 * t)


def bump(center: float, half_w: float, x: np.ndarray) -> np.ndarray:
    """Smooth raised-cosine bell peaking at 1.0 at center and 0.0 outside [center-half_w, center+half_w]."""
    d = np.clip(np.abs(x - center) / half_w, 0.0, 1.0)
    return 0.5 * (1.0 + np.cos(np.pi * d))


def make_exact_periodic(arr: np.ndarray, blend_px: int = 8) -> np.ndarray:
    """Apply a subtle raised-cosine wrap across opposite borders so arr[:,0]==arr[:,-1] and arr[0,:]==arr[-1,:]."""
    out = arr.astype(np.float32).copy()
    for i in range(blend_px):
        t = 0.5 * (1.0 + math.cos(math.pi * i / blend_px))
        delta_h = out[:, -1 - i, :] - out[:, i, :]
        out[:, i, :] += 0.5 * t * delta_h
        out[:, -1 - i, :] -= 0.5 * t * delta_h
    for i in range(blend_px):
        t = 0.5 * (1.0 + math.cos(math.pi * i / blend_px))
        delta_v = out[-1 - i, :, :] - out[i, :, :]
        out[i, :, :] += 0.5 * t * delta_v
        out[-1 - i, :, :] -= 0.5 * t * delta_v
    return out


def load_periodic_masters() -> dict[str, np.ndarray]:
    masters: dict[str, np.ndarray] = {}
    for tid, path in BASE_TILE_FILES.items():
        with Image.open(path) as im:
            resized = im.convert('RGB').resize((CELL_PX, CELL_PX), Image.Resampling.LANCZOS)
            masters[tid] = make_exact_periodic(np.asarray(resized, dtype=np.float32), blend_px=8)
    return masters


def build_periodic_wave(u: np.ndarray, v: np.ndarray, seed: int) -> tuple[np.ndarray, np.ndarray, np.ndarray]:
    """Build strictly 1-periodic 2D organic wave eta(u,v) and its analytic partial derivatives."""
    rng = np.random.default_rng(seed)
    harmonics = [
        (1, 0, 0.28),
        (0, 1, 0.28),
        (1, 1, 0.22),
        (1, -1, 0.22),
        (2, 1, 0.14),
        (1, -2, 0.14),
        (2, -2, 0.10),
        (3, 1, 0.08),
        (1, 3, 0.08),
    ]
    eta = np.zeros((CELL_PX, CELL_PX), dtype=np.float32)
    deta_du = np.zeros_like(eta)
    deta_dv = np.zeros_like(eta)
    two_pi = float(2.0 * math.pi)
    for mx, ny, amp in harmonics:
        phase = float(rng.uniform(0.0, two_pi))
        arg = two_pi * (mx * u + ny * v) + phase
        eta += amp * np.cos(arg)
        sin_arg = np.sin(arg)
        deta_du += -amp * two_pi * mx * sin_arg
        deta_dv += -amp * two_pi * ny * sin_arg
    peak = float(np.max(np.abs(eta))) or 1.0
    return eta / peak, deta_du / peak, deta_dv / peak


def compute_luma(rgb: np.ndarray) -> np.ndarray:
    return (0.299 * rgb[:, :, 0] + 0.587 * rgb[:, :, 1] + 0.114 * rgb[:, :, 2]) / 255.0


def render_wang_cell(
    tile_a: np.ndarray,
    tile_b: np.ndarray,
    mask: int,
    preset: str,
    u: np.ndarray,
    v: np.ndarray,
    su: np.ndarray,
    sv: np.ndarray,
    dsu: np.ndarray,
    dsv: np.ndarray,
    eta: np.ndarray,
    deta_du: np.ndarray,
    deta_dv: np.ndarray,
) -> np.ndarray:
    """Render one 256x256 Wang corner cell for bitmask TL*8 + TR*4 + BR*2 + BL*1."""
    if mask == 0:
        return np.clip(np.rint(tile_a), 0, 255).astype(np.uint8)
    if mask == 15:
        return np.clip(np.rint(tile_b), 0, 255).astype(np.uint8)

    tl = float((mask >> 3) & 1)
    tr = float((mask >> 2) & 1)
    br = float((mask >> 1) & 1)
    bl = float(mask & 1)

    b = (1.0 - su) * (1.0 - sv) * tl + su * (1.0 - sv) * tr + (1.0 - su) * sv * bl + su * sv * br
    db_du = dsu * ((1.0 - sv) * (tr - tl) + sv * (br - bl))
    db_dv = dsv * ((1.0 - su) * (bl - tl) + su * (br - tr))

    w = 4.0 * b * (1.0 - b)
    dw_du = 4.0 * (1.0 - 2.0 * b) * db_du
    dw_dv = 4.0 * (1.0 - 2.0 * b) * db_dv

    # Smooth interior-only saddle bridge whose value AND first derivatives vanish on all 4 edges
    iu = 4.0 * u * (1.0 - u)
    iv = 4.0 * v * (1.0 - v)
    saddle_env = (iu * iu) * (iv * iv)
    dsaddle_du = (2.0 * iu * 4.0 * (1.0 - 2.0 * u)) * (iv * iv)
    dsaddle_dv = (iu * iu) * (2.0 * iv * 4.0 * (1.0 - 2.0 * v))
    saddle_sign = 0.085 if mask == 5 else (-0.085 if mask == 10 else 0.0)

    luma_a = compute_luma(tile_a)
    luma_b = compute_luma(tile_b)
    dluma = luma_a - luma_b

    # Per-preset wave amplitude and texture-keying weight
    if preset == 'curb_grass_dirt':
        amp, gamma = 0.068, 0.14
    elif preset == 'shore_grass_water':
        amp, gamma = 0.072, 0.09
    elif preset == 'shore_sand_water':
        amp, gamma = 0.064, 0.07
    elif preset == 'verge_grass_sand':
        amp, gamma = 0.076, 0.15
    elif preset == 'tuft_grass_moss':
        amp, gamma = 0.085, 0.22
    elif preset == 'chasm_floor_pit':
        amp, gamma = 0.032, 0.06
    else:
        amp, gamma = 0.06, 0.10

    phi_smooth = b + w * amp * eta + saddle_sign * saddle_env - 0.5
    phi = phi_smooth + w * gamma * dluma

    # Exact analytic gradient of phi_smooth (strictly continuous across every valid Wang edge)
    gx = db_du + amp * (dw_du * eta + w * deta_du) + saddle_sign * dsaddle_du
    gy = db_dv + amp * (dw_dv * eta + w * deta_dv) + saddle_sign * dsaddle_dv
    gnorm = np.sqrt(gx * gx + gy * gy) + 1e-4
    nx = gx / gnorm
    ny = gy / gnorm
    # Directional sunlit factor (warm NW top-left key light matching NL-ARPG-SOFT-766DF2B7)
    sun = np.clip(nx * 0.58 + ny * 0.81, -1.0, 1.0)

    if preset == 'curb_grass_dirt':
        # Crisp tufted grass overhang over warm dirt path + sunlit turf rim + soft recessed shadow
        mix_b = smoothstep(-0.032, 0.022, phi)
        out = tile_a * (1.0 - mix_b[:, :, None]) + tile_b * mix_b[:, :, None]

        # Warm ochre-sunlit grass lip on north/west-facing curb overhang
        lip_band = bump(-0.045, 0.055, phi) * (0.45 + 0.55 * np.clip(sun, 0.0, 1.0))
        lip_tint = np.array([232.0, 238.0, 146.0], dtype=np.float32)
        out = out * (1.0 - 0.20 * lip_band[:, :, None]) + lip_tint * (0.20 * lip_band[:, :, None])

        # Soft ceramic contact shadow tucked just inside the dirt side
        shadow_band = bump(0.055, 0.068, phi) * (0.55 + 0.45 * np.clip(ny, -0.4, 1.0))
        shadow_mul = 1.0 - 0.24 * shadow_band[:, :, None]
        out = out * shadow_mul

        # Subtle warm pebble highlight just beyond the recessed shadow
        outer_hi = bump(0.115, 0.055, phi) * np.clip(-sun, 0.0, 1.0)
        out = out + np.array([16.0, 13.0, 8.0], dtype=np.float32) * (0.5 * outer_hi[:, :, None])

    elif preset == 'shore_grass_water':
        # Grass -> warm earthen bank lip -> creamy toy-diorama seafoam -> shallow turquoise -> water
        bank_color = np.array([178.0, 132.0, 88.0], dtype=np.float32)
        bank_tex = 0.55 * tile_a + 0.45 * bank_color
        # Sun-facing clay bank highlight vs shaded south embankment
        bank_shade = 0.86 + 0.22 * np.clip(sun, -0.6, 1.0)
        bank_tex = np.clip(bank_tex * bank_shade[:, :, None], 0.0, 255.0)

        shallow_tint = np.array([92.0, 214.0, 224.0], dtype=np.float32)
        shallow_water = 0.58 * tile_b + 0.42 * shallow_tint

        # Blend Grass -> Bank -> Shallow Water -> Deep Water
        t_bank = smoothstep(-0.055, -0.010, phi)
        t_water = smoothstep(0.008, 0.048, phi)
        t_deep = smoothstep(0.08, 0.26, phi)

        water_mix = shallow_water * (1.0 - t_deep[:, :, None]) + tile_b * t_deep[:, :, None]
        land_mix = tile_a * (1.0 - t_bank[:, :, None]) + bank_tex * t_bank[:, :, None]
        out = land_mix * (1.0 - t_water[:, :, None]) + water_mix * t_water[:, :, None]

        # Glossy grassy rim overhang highlight & embankment shadow line
        turf_hi = bump(-0.068, 0.042, phi) * (0.5 + 0.5 * np.clip(sun, 0.0, 1.0))
        out = out + np.array([18.0, 22.0, 10.0], dtype=np.float32) * (0.45 * turf_hi[:, :, None])

        # Creamy-white primary seafoam ring + delicate outer ripple ring
        foam_main = bump(0.036, 0.036, phi) * (0.78 + 0.22 * np.clip(eta, -1.0, 1.0))
        foam_rip = bump(0.118, 0.022, phi) * (0.30 + 0.25 * np.clip(eta, 0.0, 1.0))
        foam_alpha = np.clip(0.86 * foam_main + 0.42 * foam_rip, 0.0, 0.92)
        foam_col = np.array([242.0, 252.0, 255.0], dtype=np.float32)
        out = out * (1.0 - foam_alpha[:, :, None]) + foam_col * foam_alpha[:, :, None]

    elif preset == 'shore_sand_water':
        # Dry sand -> damp darkened wet-sand band -> creamy surf foam -> shallow aqua -> deep water
        wet_sand = tile_a * np.array([0.75, 0.70, 0.63], dtype=np.float32)
        t_wet = smoothstep(-0.16, -0.04, phi)
        sand_zone = tile_a * (1.0 - t_wet[:, :, None]) + wet_sand * t_wet[:, :, None]

        shallow_tint = np.array([104.0, 222.0, 228.0], dtype=np.float32)
        shallow_water = 0.54 * tile_b + 0.46 * shallow_tint
        t_deep = smoothstep(0.07, 0.25, phi)
        water_zone = shallow_water * (1.0 - t_deep[:, :, None]) + tile_b * t_deep[:, :, None]

        t_shore = smoothstep(-0.015, 0.035, phi)
        out = sand_zone * (1.0 - t_shore[:, :, None]) + water_zone * t_shore[:, :, None]

        # Glossy white surf foam crest + subtle secondary tide ripple
        foam_main = bump(0.024, 0.036, phi) * (0.80 + 0.20 * np.clip(eta, -1.0, 1.0))
        foam_rip = bump(0.105, 0.024, phi) * (0.28 + 0.22 * np.clip(-eta, 0.0, 1.0))
        foam_alpha = np.clip(0.90 * foam_main + 0.40 * foam_rip, 0.0, 0.94)
        foam_col = np.array([247.0, 253.0, 255.0], dtype=np.float32)
        out = out * (1.0 - foam_alpha[:, :, None]) + foam_col * foam_alpha[:, :, None]

    elif preset == 'verge_grass_sand':
        # Tufted meadow verge with warm turf highlight and soft cast shadow onto coastal sand
        mix_b = smoothstep(-0.034, 0.026, phi)
        out = tile_a * (1.0 - mix_b[:, :, None]) + tile_b * mix_b[:, :, None]

        turf_hi = bump(-0.048, 0.052, phi) * (0.45 + 0.55 * np.clip(sun, 0.0, 1.0))
        out = out + np.array([18.0, 22.0, 9.0], dtype=np.float32) * (0.42 * turf_hi[:, :, None])

        sand_sh = bump(0.052, 0.068, phi) * (0.55 + 0.45 * np.clip(ny, -0.4, 1.0))
        out = out * (1.0 - 0.19 * sand_sh[:, :, None])

    elif preset == 'tuft_grass_moss':
        # Luminance-keyed clover/moss organic woodland glade transition
        mix_b = smoothstep(-0.062, 0.058, phi)
        out = tile_a * (1.0 - mix_b[:, :, None]) + tile_b * mix_b[:, :, None]

        # Subtle emerald rim depth where woodland moss meets sunlit meadow
        rim = bump(0.0, 0.065, phi)
        out = out * (1.0 - 0.06 * rim[:, :, None]) + np.array([44.0, 108.0, 62.0], dtype=np.float32) * (0.06 * rim[:, :, None])

    elif preset == 'chasm_floor_pit':
        # Beveled travertine stone brink + oblique 50-deg recessed chasm wall on north drop-offs
        # North-facing pit wall has ny > 0 (floor above, pit below -> visible vertical cliff lip!)
        wall_facing = np.clip(ny, 0.0, 1.0)
        wall_depth = 0.045 + 0.135 * wall_facing

        # Carved travertine cliff face color derived from darkened warm stone floor
        cliff_base = tile_a * np.array([0.48, 0.45, 0.46], dtype=np.float32)
        # Depth darkening as the stone cliff drops toward the abyss
        t_wall_grad = np.clip((phi - 0.005) / np.maximum(0.04, wall_depth), 0.0, 1.0)
        cliff_shaded = cliff_base * (1.0 - 0.52 * t_wall_grad[:, :, None])

        t_drop = smoothstep(-0.012, 0.016, phi)
        t_abyss = smoothstep(wall_depth - 0.025, wall_depth + 0.035, phi)

        chasm_fill = cliff_shaded * (1.0 - t_abyss[:, :, None]) + tile_b * t_abyss[:, :, None]
        out = tile_a * (1.0 - t_drop[:, :, None]) + chasm_fill * t_drop[:, :, None]

        # Warm sunlit stone bevel highlight right along the outer travertine lip
        bevel_hi = bump(-0.042, 0.036, phi) * (0.55 + 0.45 * np.clip(sun, 0.0, 1.0))
        out = out + np.array([34.0, 30.0, 22.0], dtype=np.float32) * (0.68 * bevel_hi[:, :, None])

        # Crisp dark carved brink crease right at phi == 0
        crease = bump(0.0, 0.016, phi)
        out = out * (1.0 - 0.42 * crease[:, :, None])
    else:
        mix_b = smoothstep(-0.04, 0.04, phi)
        out = tile_a * (1.0 - mix_b[:, :, None]) + tile_b * mix_b[:, :, None]

    return np.clip(np.rint(out), 0, 255).astype(np.uint8)


def measure_wang_sheet_seams(sheet_arr: np.ndarray) -> dict[str, float]:
    """Compute maximum RGB MAE across all valid Wang horizontal and vertical neighbor cell boundaries."""
    cells = []
    for mask in range(16):
        c = mask % GRID_N
        r = mask // GRID_N
        cells.append(sheet_arr[r * CELL_PX : (r + 1) * CELL_PX, c * CELL_PX : (c + 1) * CELL_PX].astype(np.float32))

    max_h = 0.0
    max_v = 0.0
    for m1 in range(16):
        tr1 = (m1 >> 2) & 1
        br1 = (m1 >> 1) & 1
        bl1 = m1 & 1
        for m2 in range(16):
            tl2 = (m2 >> 3) & 1
            tr2 = (m2 >> 2) & 1
            bl2 = m2 & 1
            if tr1 == tl2 and br1 == bl2:
                mae_h = float(np.mean(np.abs(cells[m1][:, -1, :] - cells[m2][:, 0, :])))
                if mae_h > max_h:
                    max_h = mae_h
            if bl1 == tl2 and br1 == tr2:
                mae_v = float(np.mean(np.abs(cells[m1][-1, :, :] - cells[m2][0, :, :])))
                if mae_v > max_v:
                    max_v = mae_v
    return {'maxHorizontalMae': round(max_h, 3), 'maxVerticalMae': round(max_v, 3)}


def write_texture_meta(png_path: Path) -> None:
    meta_path = Path(f'{png_path}.meta')
    if meta_path.exists():
        return
    template = META_TEMPLATE_PATH.read_text(encoding='utf-8')
    rel_posix = png_path.relative_to(ROOT).as_posix()
    guid = uuid.uuid5(uuid.NAMESPACE_URL, 'nli-prototype/' + rel_posix).hex
    updated = re.sub(r'^guid:\s*[0-9a-f]+$', f'guid: {guid}', template, count=1, flags=re.MULTILINE)
    meta_path.write_text(updated, encoding='utf-8')


def solve_binary_corner_patch(sheet_img: Image.Image, corner_bits: list[list[int]], tile_px: int = 64) -> Image.Image:
    """Assemble a multi-tile test patch from a 4x4 Wang sheet and an (H+1)x(W+1) corner grid."""
    h = len(corner_bits) - 1
    w = len(corner_bits[0]) - 1
    canvas = Image.new('RGB', (w * tile_px, h * tile_px))
    cache: dict[int, Image.Image] = {}
    for y in range(h):
        for x in range(w):
            tl = corner_bits[y][x]
            tr = corner_bits[y][x + 1]
            br = corner_bits[y + 1][x + 1]
            bl = corner_bits[y + 1][x]
            mask = (tl << 3) | (tr << 2) | (br << 1) | bl
            if mask not in cache:
                c, r = mask % GRID_N, mask // GRID_N
                cache[mask] = sheet_img.crop(
                    (c * CELL_PX, r * CELL_PX, (c + 1) * CELL_PX, (r + 1) * CELL_PX)
                ).resize((tile_px, tile_px), Image.Resampling.LANCZOS)
            canvas.paste(cache[mask], (x * tile_px, y * tile_px))
    return canvas


def build_qa_contact_sheet(sheets: dict[str, Image.Image], qa_out: Path) -> None:
    """Render visual QA contact sheet: 6 4x4 sheets (top) + 4 assembled organic multi-tile demos (bottom)."""
    qa_out.parent.mkdir(parents=True, exist_ok=True)
    board_w, board_h = 1920, 1240
    board = Image.new('RGB', (board_w, board_h), (20, 28, 34))
    draw = ImageDraw.Draw(board)
    draw.text((24, 16), 'P2.6 Wang Corner Autotiles Visual QA — 6x (4x4) Sheets + Assembled Multi-Tile Organic Maps', fill=(246, 211, 101))

    # Top row: 6 sheets scaled to 288x288
    thumb = 288
    gap = 24
    for i, spec in enumerate(WANG_SHEETS):
        x0 = 24 + i * (thumb + gap)
        y0 = 54
        im = sheets[spec['pairKey']].resize((thumb, thumb), Image.Resampling.LANCZOS)
        board.paste(im, (x0, y0))
        draw.rectangle([x0 - 1, y0 - 1, x0 + thumb, y0 + thumb], outline=(110, 150, 170), width=1)
        draw.text((x0, y0 + thumb + 8), f"{spec['pairKey']} (4x4)", fill=(224, 238, 245))

    # Bottom row: 4 assembled organic 7x7 multi-tile demos at 64px/tile (448x448 each)
    # 1. Winding S-curve dirt road on grass
    road_corners = [
        [0, 0, 0, 0, 0, 0, 0, 0],
        [0, 0, 1, 1, 1, 0, 0, 0],
        [0, 0, 1, 1, 1, 1, 0, 0],
        [0, 0, 0, 1, 1, 1, 0, 0],
        [0, 1, 1, 1, 1, 0, 0, 0],
        [0, 1, 1, 1, 0, 0, 0, 0],
        [0, 0, 1, 1, 1, 1, 0, 0],
        [0, 0, 0, 0, 0, 0, 0, 0],
    ]
    # 2. Organic island lake on grass
    lake_corners = [
        [0, 0, 0, 0, 0, 0, 0, 0],
        [0, 0, 1, 1, 1, 1, 0, 0],
        [0, 1, 1, 1, 1, 1, 1, 0],
        [0, 1, 1, 0, 0, 1, 1, 0],
        [0, 1, 1, 0, 1, 1, 1, 0],
        [0, 0, 1, 1, 1, 1, 0, 0],
        [0, 0, 0, 1, 1, 0, 0, 0],
        [0, 0, 0, 0, 0, 0, 0, 0],
    ]
    # 3. Sandy beach lagoon cove
    cove_corners = [
        [0, 0, 0, 0, 0, 0, 0, 0],
        [0, 0, 0, 0, 0, 1, 1, 0],
        [0, 0, 0, 1, 1, 1, 1, 0],
        [0, 0, 1, 1, 1, 1, 1, 0],
        [0, 1, 1, 1, 1, 1, 1, 0],
        [0, 1, 1, 1, 1, 1, 0, 0],
        [0, 0, 1, 1, 1, 0, 0, 0],
        [0, 0, 0, 0, 0, 0, 0, 0],
    ]
    # 4. Dungeon stone floor with L-shaped chasm pit
    pit_corners = [
        [0, 0, 0, 0, 0, 0, 0, 0],
        [0, 0, 1, 1, 0, 0, 0, 0],
        [0, 0, 1, 1, 0, 0, 0, 0],
        [0, 0, 1, 1, 1, 1, 0, 0],
        [0, 0, 1, 1, 1, 1, 0, 0],
        [0, 0, 0, 0, 1, 1, 0, 0],
        [0, 0, 0, 0, 0, 0, 0, 0],
        [0, 0, 0, 0, 0, 0, 0, 0],
    ]

    demos = [
        ('grass_dirt', road_corners, 'Assembled: Grass <-> Dirt Winding Road (7x7 @ 64px)'),
        ('grass_water', lake_corners, 'Assembled: Grass <-> Water Lake + Island (7x7 @ 64px)'),
        ('sand_water', cove_corners, 'Assembled: Beach Sand <-> Water Cove (7x7 @ 64px)'),
        ('floor_pit', pit_corners, 'Assembled: Dungeon Stone <-> Abyss Chasm (7x7 @ 64px)'),
    ]
    demo_sz = 448
    demo_gap = 26
    for i, (pair_key, grid, label) in enumerate(demos):
        x0 = 24 + i * (demo_sz + demo_gap)
        y0 = 420
        patch = solve_binary_corner_patch(sheets[pair_key], grid, tile_px=64)
        board.paste(patch, (x0, y0))
        draw.rectangle([x0 - 1, y0 - 1, x0 + demo_sz, y0 + demo_sz], outline=(246, 211, 101), width=2)
        draw.text((x0, y0 + demo_sz + 10), label, fill=(238, 244, 247))

    # Extra row strip: grass_sand & grass_moss assembled 12x4 patches
    verge_corners = [
        [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
        [0, 0, 1, 1, 1, 0, 0, 1, 1, 1, 1, 0, 0],
        [0, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 0, 0],
        [0, 0, 1, 1, 0, 0, 1, 1, 1, 0, 0, 0, 0],
        [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    ]
    for i, (pair_key, title) in enumerate([
        ('grass_sand', 'Assembled: Grass <-> Beach Sand Verge (12x4 @ 64px)'),
        ('grass_moss', 'Assembled: Grass <-> Forest Moss Glade (12x4 @ 64px)'),
    ]):
        x0 = 24 + i * (768 + 64)
        y0 = 930
        patch = solve_binary_corner_patch(sheets[pair_key], verge_corners, tile_px=64)
        board.paste(patch, (x0, y0))
        draw.rectangle([x0 - 1, y0 - 1, x0 + patch.width, y0 + patch.height], outline=(140, 245, 168), width=2)
        draw.text((x0, y0 + patch.height + 10), title, fill=(238, 244, 247))

    board.save(qa_out, format='PNG', optimize=True)


def main() -> None:
    parser = argparse.ArgumentParser(description='Synthesize 6 certified 4x4 Wang corner autotile sheets.')
    parser.add_argument(
        '--qa-out',
        type=str,
        default=None,
        help='Optional path to write composite visual QA contact sheet PNG.',
    )
    args = parser.parse_args()

    masters = load_periodic_masters()
    u = np.linspace(0.0, 1.0, CELL_PX, dtype=np.float32)[None, :]
    v = np.linspace(0.0, 1.0, CELL_PX, dtype=np.float32)[:, None]
    su = u * u * (3.0 - 2.0 * u)
    sv = v * v * (3.0 - 2.0 * v)
    dsu = 6.0 * u * (1.0 - u)
    dsv = 6.0 * v * (1.0 - v)

    records: list[dict] = []
    built_sheets: dict[str, Image.Image] = {}

    for spec in WANG_SHEETS:
        tile_a = masters[spec['terrainA']]
        tile_b = masters[spec['terrainB']]
        eta, deta_du, deta_dv = build_periodic_wave(u, v, spec['seed'])

        sheet_arr = np.zeros((SHEET_PX, SHEET_PX, 3), dtype=np.uint8)
        for mask in range(16):
            cell = render_wang_cell(
                tile_a, tile_b, mask, spec['preset'], u, v, su, sv, dsu, dsv, eta, deta_du, deta_dv
            )
            col = mask % GRID_N
            row = mask // GRID_N
            sheet_arr[row * CELL_PX : (row + 1) * CELL_PX, col * CELL_PX : (col + 1) * CELL_PX] = cell

        seams = measure_wang_sheet_seams(sheet_arr)
        assert seams['maxHorizontalMae'] <= 1.0 and seams['maxVerticalMae'] <= 1.0, (
            f"Wang sheet {spec['id']} exceeded 1.0 MAE seam budget: {seams}"
        )

        out_path = SPRITES_DIR / spec['file']
        sheet_img = Image.fromarray(sheet_arr, mode='RGB')
        sheet_img.save(out_path, format='PNG', optimize=True)
        write_texture_meta(out_path)
        built_sheets[spec['pairKey']] = sheet_img

        digest = hashlib.sha256(out_path.read_bytes()).hexdigest()
        records.append({
            'id': spec['id'],
            'delivered_file': f"Sprites/{spec['file']}",
            'sha256': digest,
            'notes': spec['notes'],
        })
        print(
            f"Built {out_path.relative_to(ROOT)} ({SHEET_PX}x{SHEET_PX} RGB) — "
            f"H_MAE={seams['maxHorizontalMae']:.3f}, V_MAE={seams['maxVerticalMae']:.3f}, sha256={digest[:12]}"
        )

    provenance = {
        'phase': 'P2.6 — Tiled Wang Corner Autotiles & Organic Terrain Transitions',
        'style_code': 'NL-ARPG-SOFT-766DF2B7',
        'generator': 'Tools/build_wang_autotiles.py',
        'records': records,
    }
    PROVENANCE_PATH.write_text(json.dumps(provenance, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
    print(f"Wrote provenance: {PROVENANCE_PATH.relative_to(ROOT)} ({len(records)} records)")

    if args.qa_out:
        qa_path = Path(args.qa_out)
        build_qa_contact_sheet(built_sheets, qa_path)
        print(f"Wrote visual QA board: {qa_path}")


if __name__ == '__main__':
    main()
