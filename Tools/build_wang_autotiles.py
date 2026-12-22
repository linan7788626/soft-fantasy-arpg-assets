#!/usr/bin/env python3
"""Deterministically synthesize 14 certified 4x4 (1024x1024) toy-diorama Wang corner autotile sheets.

Reads the pack's certified seamless base tiles under Assets/NLI_Prototype_Kit/Sprites/ read-only
(never modifying source JPG/PNG bytes) and composes Link's Awakening-inspired painterly terrain
transitions whose values AND analytic gradients are strictly periodic across all valid Wang edges.

Outputs:
  - Assets/NLI_Prototype_Kit/Sprites/Autotile_Wang_*.png
  - Assets/NLI_Prototype_Kit/Documentation/p2-6-wang-autotiles.json (SHA-256 provenance record)
  - Optional visual QA contact sheet (--qa-out)
"""
from __future__ import annotations

import argparse
import hashlib
import json
import math
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
KIT_DIR = ROOT / 'Assets/NLI_Prototype_Kit'
SPRITES_DIR = KIT_DIR / 'Sprites'
DOC_DIR = KIT_DIR / 'Documentation'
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
    'tile_mountain_slate': SPRITES_DIR / 'Tile_Mountain_SlateFloor.jpg',
    'floor': SPRITES_DIR / 'Floor_Diorama_v6.jpg',
    'tile_dungeon_pit': SPRITES_DIR / 'Tile_Dungeon_Abyss_Pit.jpg',
    'tile_sanctum_marble': SPRITES_DIR / 'Tile_Sanctum_MarbleFloor.jpg',
    'tile_interior_wood': SPRITES_DIR / 'Tile_Interior_WoodFloor.jpg',
    'tile_interior_stone': SPRITES_DIR / 'Tile_Interior_StoneFloor.jpg',
    'tile_frost_snow': SPRITES_DIR / 'Tile_Frost_Snow.jpg',
    'tile_astral_obsidian': SPRITES_DIR / 'Tile_Astral_Obsidian.jpg',
    'tile_cobble_plaza': SPRITES_DIR / 'Tile_Cobble_Plaza.jpg',
    'tile_volcanic_basalt': SPRITES_DIR / 'Tile_Volcanic_Basalt.jpg',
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
    {
        'id': 'autotile_wang_grass_slate',
        'file': 'Autotile_Wang_Grass_MountainSlate.png',
        'pairKey': 'grass_slate',
        'terrainA': 'floor_grass',
        'terrainB': 'tile_mountain_slate',
        'wangSet': 'Overworld Terrains',
        'preset': 'curb_grass_slate',
        'seed': 707,
        'notes': '4x4 Wang corner autotile sheet (Grass <-> Mountain Slate): highland turf overhang curb with sunlit grass lip & crisp slate contact shadow',
    },
    {
        'id': 'autotile_wang_dirt_slate',
        'file': 'Autotile_Wang_DirtPath_MountainSlate.png',
        'pairKey': 'dirt_slate',
        'terrainA': 'tile_path_dirt',
        'terrainB': 'tile_mountain_slate',
        'wangSet': 'Overworld Terrains',
        'preset': 'blend_dirt_slate',
        'seed': 808,
        'notes': '4x4 Wang corner autotile sheet (Dirt Path <-> Mountain Slate): dusty highland gravel verge blending worn clay trail into mountain slate',
    },
    {
        'id': 'autotile_wang_floor_marble',
        'file': 'Autotile_Wang_Floor_SanctumMarble.png',
        'pairKey': 'floor_marble',
        'terrainA': 'floor',
        'terrainB': 'tile_sanctum_marble',
        'wangSet': 'Dungeon Terrains',
        'preset': 'inlay_floor_marble',
        'seed': 909,
        'notes': '4x4 Wang corner autotile sheet (Dungeon Stone <-> Sanctum Marble): beveled travertine-to-ivory-marble sanctuary border with inlaid antique gold trim',
    },
    {
        'id': 'autotile_wang_wood_stone',
        'file': 'Autotile_Wang_Interior_Wood_Stone.png',
        'pairKey': 'wood_stone',
        'terrainA': 'tile_interior_wood',
        'terrainB': 'tile_interior_stone',
        'wangSet': 'Interior Terrains',
        'preset': 'threshold_wood_stone',
        'seed': 1010,
        'notes': '4x4 Wang corner autotile sheet (Interior Wood <-> Interior Stone): beveled honey-oak hearth threshold molding and crisp mortar seam into indoor flagstone',
    },
    {
        'id': 'autotile_wang_slate_snow',
        'file': 'Autotile_Wang_MountainSlate_FrostSnow.png',
        'pairKey': 'slate_snow',
        'terrainA': 'tile_mountain_slate',
        'terrainB': 'tile_frost_snow',
        'wangSet': 'Overworld Terrains',
        'preset': 'snowdrift_slate_snow',
        'seed': 1111,
        'notes': '4x4 Wang corner autotile sheet (Mountain Slate <-> Frost Snow): sculpted wind-drifted alpine powder snow crest with sunlit frost rim & cool periwinkle slate contact shadow',
    },
    {
        'id': 'autotile_wang_floor_obsidian',
        'file': 'Autotile_Wang_Floor_AstralObsidian.png',
        'pairKey': 'floor_obsidian',
        'terrainA': 'floor',
        'terrainB': 'tile_astral_obsidian',
        'wangSet': 'Dungeon Terrains',
        'preset': 'inlay_floor_obsidian',
        'seed': 1212,
        'notes': '4x4 Wang corner autotile sheet (Dungeon Stone <-> Astral Obsidian): carved travertine-to-starlit-obsidian sanctuary threshold with gilded astral trim & deep indigo bevel',
    },
    {
        'id': 'autotile_wang_grass_cobble',
        'file': 'Autotile_Wang_Grass_CobblePlaza.png',
        'pairKey': 'grass_cobble',
        'terrainA': 'floor_grass',
        'terrainB': 'tile_cobble_plaza',
        'wangSet': 'Overworld Terrains',
        'preset': 'curb_grass_cobble',
        'seed': 1313,
        'notes': '4x4 Wang corner autotile sheet (Grass <-> Cobble Plaza): lush village turf overhang meeting a sculpted cream-limestone plaza curb rim & warm sandy mortar shadow',
    },
    {
        'id': 'autotile_wang_floor_volcanic',
        'file': 'Autotile_Wang_Floor_VolcanicBasalt.png',
        'pairKey': 'floor_volcanic',
        'terrainA': 'floor',
        'terrainB': 'tile_volcanic_basalt',
        'wangSet': 'Dungeon Terrains',
        'preset': 'ember_floor_volcanic',
        'seed': 1414,
        'notes': '4x4 Wang corner autotile sheet (Dungeon Stone <-> Volcanic Basalt): scorched travertine brink with recessed charcoal forge groove & glowing molten-amber ember seam',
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
    elif preset == 'curb_grass_slate':
        amp, gamma = 0.064, 0.14
    elif preset == 'blend_dirt_slate':
        amp, gamma = 0.072, 0.16
    elif preset == 'inlay_floor_marble':
        amp, gamma = 0.022, 0.04
    elif preset == 'threshold_wood_stone':
        amp, gamma = 0.024, 0.05
    elif preset == 'snowdrift_slate_snow':
        amp, gamma = 0.068, 0.14
    elif preset == 'inlay_floor_obsidian':
        amp, gamma = 0.022, 0.04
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

    elif preset == 'curb_grass_slate':
        # Highland turf overhang curb over cool mountain slate rock
        mix_b = smoothstep(-0.028, 0.020, phi)
        out = tile_a * (1.0 - mix_b[:, :, None]) + tile_b * mix_b[:, :, None]

        # Sunlit highland turf lip along the grass overhang edge
        lip_band = bump(-0.044, 0.052, phi) * (0.45 + 0.55 * np.clip(sun, 0.0, 1.0))
        lip_tint = np.array([222.0, 234.0, 140.0], dtype=np.float32)
        out = out * (1.0 - 0.20 * lip_band[:, :, None]) + lip_tint * (0.20 * lip_band[:, :, None])

        # Crisp ceramic contact shadow tucked onto the slate ledge
        shadow_band = bump(0.046, 0.062, phi) * (0.55 + 0.45 * np.clip(ny, -0.4, 1.0))
        out = out * (1.0 - 0.28 * shadow_band[:, :, None])

        # Subtle highland slate rim highlight beyond contact shadow
        outer_hi = bump(0.105, 0.050, phi) * np.clip(-sun, 0.0, 1.0)
        out = out + np.array([18.0, 18.0, 22.0], dtype=np.float32) * (0.45 * outer_hi[:, :, None])

    elif preset == 'blend_dirt_slate':
        # Dusty highland gravel transition between warm clay dirt path and cool mountain slate
        mix_b = smoothstep(-0.052, 0.048, phi)
        out = tile_a * (1.0 - mix_b[:, :, None]) + tile_b * mix_b[:, :, None]

        gravel_band = bump(0.0, 0.072, phi)
        gravel_col = np.array([166.0, 152.0, 134.0], dtype=np.float32)
        out = out * (1.0 - 0.14 * gravel_band[:, :, None]) + gravel_col * (0.14 * gravel_band[:, :, None])

        edge_sh = bump(0.042, 0.055, phi) * (0.50 + 0.50 * np.clip(ny, -0.3, 1.0))
        out = out * (1.0 - 0.16 * edge_sh[:, :, None])

        pebble_hi = bump(-0.045, 0.048, phi) * np.clip(sun, 0.0, 1.0)
        out = out + np.array([16.0, 14.0, 10.0], dtype=np.float32) * (0.45 * pebble_hi[:, :, None])

    elif preset == 'inlay_floor_marble':
        # Architectural travertine-to-sanctum-marble border with antique gold inlay strip
        mix_b = smoothstep(-0.016, 0.016, phi)
        out = tile_a * (1.0 - mix_b[:, :, None]) + tile_b * mix_b[:, :, None]

        # Recessed mortar grooves flanking the gilded trim
        groove = np.clip(bump(-0.030, 0.012, phi) + bump(0.030, 0.012, phi), 0.0, 1.0)
        out = out * (1.0 - 0.26 * groove[:, :, None])

        # Warm gilded antique-gold sanctuary inlay band right at phi == 0
        trim_band = bump(0.0, 0.024, phi)
        gold_col = np.array([222.0, 190.0, 118.0], dtype=np.float32) * (0.84 + 0.24 * np.clip(sun, -0.5, 1.0))[:, :, None]
        out = out * (1.0 - 0.62 * trim_band[:, :, None]) + gold_col * (0.62 * trim_band[:, :, None])

        # Sunlit cream marble step bevel highlight
        marble_hi = bump(0.056, 0.038, phi) * (0.50 + 0.50 * np.clip(sun, 0.0, 1.0))
        out = out + np.array([20.0, 18.0, 14.0], dtype=np.float32) * (0.45 * marble_hi[:, :, None])

    elif preset == 'threshold_wood_stone':
        # Interior honey-oak wood plank to warm hearth flagstone threshold molding
        mix_b = smoothstep(-0.018, 0.018, phi)
        out = tile_a * (1.0 - mix_b[:, :, None]) + tile_b * mix_b[:, :, None]

        # Warm beveled oak threshold molding on the wood edge
        molding = bump(-0.018, 0.028, phi)
        oak_col = np.array([154.0, 104.0, 62.0], dtype=np.float32) * (0.85 + 0.22 * np.clip(sun, -0.5, 1.0))[:, :, None]
        out = out * (1.0 - 0.45 * molding[:, :, None]) + oak_col * (0.45 * molding[:, :, None])

        # Crisp recessed dark threshold joint between wood trim and indoor flagstone
        seam = bump(0.014, 0.014, phi)
        out = out * (1.0 - 0.34 * seam[:, :, None])

        # Subtle warm hearthstone chamfer highlight
        stone_hi = bump(0.048, 0.036, phi) * (0.50 + 0.50 * np.clip(-sun, 0.0, 1.0))
        out = out + np.array([14.0, 12.0, 10.0], dtype=np.float32) * (0.40 * stone_hi[:, :, None])

    elif preset == 'snowdrift_slate_snow':
        # Sculpted alpine powder snowdrift sitting physically on mountain slate
        mix_b = smoothstep(-0.030, 0.026, phi)
        out = tile_a * (1.0 - mix_b[:, :, None]) + tile_b * mix_b[:, :, None]

        # Cool periwinkle cast shadow tucked onto exposed alpine slate right outside snowdrift lip
        rock_sh = bump(-0.042, 0.056, phi) * (0.52 + 0.48 * np.clip(-ny, -0.3, 1.0))
        sh_tint = np.array([62.0, 76.0, 102.0], dtype=np.float32)
        out = out * (1.0 - 0.24 * rock_sh[:, :, None]) + sh_tint * (0.10 * rock_sh[:, :, None])

        # Soft sunlit powder crest lip along upper-left snowdrift rim
        crest = bump(0.038, 0.052, phi) * (0.55 + 0.45 * np.clip(-sun, -0.2, 1.0))
        snow_hi = np.array([248.0, 252.0, 255.0], dtype=np.float32)
        out = out * (1.0 - 0.34 * crest[:, :, None]) + snow_hi * (0.34 * crest[:, :, None])

        # Delicate frost-blue hollow contour just inside the snow crest
        frost_trough = bump(0.092, 0.046, phi) * (0.45 + 0.55 * np.clip(sun, 0.0, 1.0))
        out = out * (1.0 - 0.12 * frost_trough[:, :, None]) + np.array([154.0, 186.0, 224.0], dtype=np.float32) * (0.12 * frost_trough[:, :, None])

    elif preset == 'inlay_floor_obsidian':
        # Architectural travertine-to-astral-obsidian sanctuary border with star-gold inlay & indigo groove
        mix_b = smoothstep(-0.016, 0.016, phi)
        out = tile_a * (1.0 - mix_b[:, :, None]) + tile_b * mix_b[:, :, None]

        # Recessed deep astral-violet mortar grooves flanking the gilded trim
        groove = np.clip(bump(-0.030, 0.012, phi) + bump(0.030, 0.012, phi), 0.0, 1.0)
        out = out * (1.0 - 0.34 * groove[:, :, None])

        # Warm antique star-gold sanctuary inlay band right at phi == 0
        trim_band = bump(0.0, 0.023, phi)
        gold_col = np.array([236.0, 198.0, 122.0], dtype=np.float32) * (0.82 + 0.26 * np.clip(sun, -0.5, 1.0))[:, :, None]
        out = out * (1.0 - 0.68 * trim_band[:, :, None]) + gold_col * (0.68 * trim_band[:, :, None])

        # Subtle starlit violet-indigo sheen along obsidian inner bevel
        obs_hi = bump(0.056, 0.038, phi) * (0.48 + 0.52 * np.clip(-sun, 0.0, 1.0))
        out = out + np.array([24.0, 20.0, 44.0], dtype=np.float32) * (0.55 * obs_hi[:, :, None])

    elif preset == 'curb_grass_cobble':
        # Mabe-village turf overhang meeting a sculpted cream-limestone cobblestone plaza curb
        mix_b = smoothstep(-0.022, 0.018, phi)
        out = tile_a * (1.0 - mix_b[:, :, None]) + tile_b * mix_b[:, :, None]

        # Crisp carved limestone plaza curb rim running along phi == 0
        curb_band = bump(0.0, 0.024, phi)
        limestone = np.array([224.0, 206.0, 174.0], dtype=np.float32) * (
            0.84 + 0.24 * np.clip(sun, -0.5, 1.0)
        )[:, :, None]
        out = out * (1.0 - 0.56 * curb_band[:, :, None]) + limestone * (0.56 * curb_band[:, :, None])

        # Sunlit emerald turf lip on the grass side of the curb
        turf_lip = bump(-0.036, 0.032, phi) * (0.52 + 0.48 * np.clip(sun, -0.2, 1.0))
        out = out + np.array([18.0, 26.0, 8.0], dtype=np.float32) * (0.38 * turf_lip[:, :, None])

        # Subtle recessed sandy mortar shadow on the cobble inner edge
        mortar_sh = bump(0.034, 0.022, phi) * (0.55 + 0.45 * np.clip(-ny, -0.3, 1.0))
        out = out * (1.0 - 0.26 * mortar_sh[:, :, None])

    elif preset == 'ember_floor_volcanic':
        # Scorched dungeon stone brink transitioning into dark volcanic basalt with glowing ember fissure
        mix_b = smoothstep(-0.020, 0.018, phi)
        out = tile_a * (1.0 - mix_b[:, :, None]) + tile_b * mix_b[:, :, None]

        # Scorched soot bevel along the travertine dungeon brink
        scorch = bump(-0.030, 0.034, phi)
        out = out * (1.0 - 0.30 * scorch[:, :, None])

        # Recessed dark volcanic forge groove flanking the glowing ember rim
        groove = bump(0.0, 0.026, phi)
        out = out * (1.0 - 0.52 * groove[:, :, None])

        # Warm glowing molten-amber ember seam tucked along phi == 0.018
        ember_line = bump(0.018, 0.015, phi)
        ember_col = np.array([246.0, 132.0, 48.0], dtype=np.float32) * (
            0.88 + 0.18 * np.clip(-sun, -0.4, 1.0)
        )[:, :, None]
        out = out * (1.0 - 0.72 * ember_line[:, :, None]) + ember_col * (0.72 * ember_line[:, :, None])

        # Soft orange heat bounce on adjacent basalt edge
        glow_bounce = bump(0.052, 0.044, phi)
        out = out + np.array([34.0, 14.0, 4.0], dtype=np.float32) * (0.42 * glow_bounce[:, :, None])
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
    """Render visual QA contact sheet: all 10 4x4 sheets (top) + assembled organic multi-tile demos (bottom)."""
    qa_out.parent.mkdir(parents=True, exist_ok=True)
    board_w, board_h = 1920, 1440
    board = Image.new('RGB', (board_w, board_h), (20, 28, 34))
    draw = ImageDraw.Draw(board)
    draw.text(
        (24, 16),
        f'v1.1 Wang Corner Autotiles Visual QA — {len(WANG_SHEETS)}x (4x4) Sheets + Assembled Multi-Tile Organic Maps',
        fill=(246, 211, 101),
    )

    # Top 2 rows of 5: all 10 sheets scaled to 220x220
    thumb = 220
    gap_x = 148
    gap_y = 42
    for i, spec in enumerate(WANG_SHEETS):
        row_i = i // 5
        col_i = i % 5
        x0 = 40 + col_i * (thumb + gap_x)
        y0 = 50 + row_i * (thumb + gap_y)
        im = sheets[spec['pairKey']].resize((thumb, thumb), Image.Resampling.LANCZOS)
        board.paste(im, (x0, y0))
        border_col = (246, 211, 101) if i >= 6 else (110, 150, 170)
        draw.rectangle([x0 - 1, y0 - 1, x0 + thumb, y0 + thumb], outline=border_col, width=2 if i >= 6 else 1)
        tag = ' [NEW v1.1]' if i >= 6 else ''
        draw.text((x0, y0 + thumb + 6), f"{spec['pairKey']} (4x4){tag}", fill=(246, 211, 101) if i >= 6 else (224, 238, 245))

    # Middle row: 4 NEW v1.1 assembled organic 7x7 multi-tile demos at 64px/tile (448x448 each)
    highland_corners = [
        [0, 0, 0, 0, 0, 0, 0, 0],
        [0, 0, 1, 1, 1, 1, 0, 0],
        [0, 1, 1, 1, 1, 1, 0, 0],
        [0, 1, 1, 0, 1, 1, 1, 0],
        [0, 0, 1, 1, 1, 1, 1, 0],
        [0, 0, 0, 1, 1, 1, 0, 0],
        [0, 0, 0, 0, 1, 0, 0, 0],
        [0, 0, 0, 0, 0, 0, 0, 0],
    ]
    trail_corners = [
        [0, 0, 0, 0, 0, 0, 0, 0],
        [0, 0, 0, 1, 1, 1, 0, 0],
        [0, 0, 1, 1, 1, 1, 0, 0],
        [0, 1, 1, 1, 0, 0, 0, 0],
        [0, 1, 1, 1, 1, 0, 0, 0],
        [0, 0, 1, 1, 1, 1, 0, 0],
        [0, 0, 0, 1, 1, 0, 0, 0],
        [0, 0, 0, 0, 0, 0, 0, 0],
    ]
    sanctum_corners = [
        [0, 0, 0, 0, 0, 0, 0, 0],
        [0, 0, 1, 1, 1, 1, 0, 0],
        [0, 1, 1, 1, 1, 1, 1, 0],
        [0, 1, 1, 1, 1, 1, 1, 0],
        [0, 1, 1, 1, 1, 1, 1, 0],
        [0, 0, 1, 1, 1, 1, 0, 0],
        [0, 0, 0, 1, 1, 0, 0, 0],
        [0, 0, 0, 0, 0, 0, 0, 0],
    ]
    hearth_corners = [
        [0, 0, 0, 0, 0, 0, 0, 0],
        [0, 0, 1, 1, 1, 1, 0, 0],
        [0, 0, 1, 1, 1, 1, 0, 0],
        [0, 0, 0, 1, 1, 0, 0, 0],
        [0, 1, 1, 1, 1, 1, 0, 0],
        [0, 1, 1, 1, 1, 1, 0, 0],
        [0, 0, 0, 0, 0, 0, 0, 0],
        [0, 0, 0, 0, 0, 0, 0, 0],
    ]

    demos = [
        ('grass_slate', highland_corners, 'NEW: Grass <-> Mountain Slate (7x7 @ 64px)'),
        ('dirt_slate', trail_corners, 'NEW: Dirt Path <-> Mountain Slate (7x7 @ 64px)'),
        ('floor_marble', sanctum_corners, 'NEW: Dungeon Stone <-> Sanctum Marble (7x7 @ 64px)'),
        ('wood_stone', hearth_corners, 'NEW: Interior Wood <-> Interior Stone (7x7 @ 64px)'),
    ]
    demo_sz = 448
    demo_gap = 26
    for i, (pair_key, grid, label) in enumerate(demos):
        x0 = 24 + i * (demo_sz + demo_gap)
        y0 = 590
        patch = solve_binary_corner_patch(sheets[pair_key], grid, tile_px=64)
        board.paste(patch, (x0, y0))
        draw.rectangle([x0 - 1, y0 - 1, x0 + demo_sz, y0 + demo_sz], outline=(246, 211, 101), width=2)
        draw.text((x0, y0 + demo_sz + 10), label, fill=(238, 244, 247))

    # Bottom strip: original shore + chasm regression demos
    verge_corners = [
        [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
        [0, 0, 1, 1, 1, 0, 0, 1, 1, 1, 1, 0, 0],
        [0, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 0, 0],
        [0, 0, 1, 1, 0, 0, 1, 1, 1, 0, 0, 0, 0],
        [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    ]
    for i, (pair_key, title) in enumerate([
        ('grass_water', 'Regression: Grass <-> Water Shore (12x4 @ 64px)'),
        ('floor_pit', 'Regression: Dungeon Stone <-> Abyss Chasm (12x4 @ 64px)'),
    ]):
        x0 = 24 + i * (768 + 64)
        y0 = 1100
        patch = solve_binary_corner_patch(sheets[pair_key], verge_corners, tile_px=64)
        board.paste(patch, (x0, y0))
        draw.rectangle([x0 - 1, y0 - 1, x0 + patch.width, y0 + patch.height], outline=(140, 245, 168), width=2)
        draw.text((x0, y0 + patch.height + 10), title, fill=(238, 244, 247))

    board.save(qa_out, format='PNG', optimize=True)


def main() -> None:
    parser = argparse.ArgumentParser(description='Synthesize 10 certified 4x4 Wang corner autotile sheets.')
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
        'phase': 'P2.6 + v1.1 — Tiled Wang Corner Autotiles & Organic Biome Transitions',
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
