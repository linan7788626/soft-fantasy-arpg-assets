#!/usr/bin/env python3
"""Deterministic itch.io storefront media generator (`dist/itch-io/`).

Builds commercial storefront collateral directly from certified source tiles, Wang autotile
sheets, calibrated RGBA sprites, and animated actor frames:
  - cover-630x500.png               (itch.io cover thumbnail)
  - 01-village-cobble-plaza.png     (1920x1080 Mabe-style cobblestone plaza, fountain & town NPCs)
  - 02-highlands-elevation.png      (1920x1080 multi-elevation cliffs, snowcaps & 4-way hero moveset)
  - 03-walkable-interiors-npcs.png  (1920x1080 walkable cottage/forge/inn/sanctum interiors & painted UI)
  - 04-dungeon-bosses-gadgets.png   (1920x1080 all 7 animated bosses, Zelda relics & living 4f torches)
  - 05-tiled-wang-inspector.png     (1920x1080 14 certified 4x4 Wang sheets, 9 .tmj maps & Phaser 4 SDK)
  - showcase-reel.gif               (800x450 animated diorama turntable reel, < 3.5 MB)

Read-only with respect to Assets/; writes exclusively to dist/itch-io/.
"""
from __future__ import annotations

import json
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter, ImageFont

ROOT = Path(__file__).resolve().parent.parent
CATALOG_PATH = ROOT / 'Assets/NLI_Prototype_Kit/Documentation/sprite-catalog.json'
CONFIG_PATH = ROOT / 'Prototypes/PhaserDungeon/assets/dungeon-config.json'
AUDIO_MANIFEST_PATH = ROOT / 'Prototypes/PhaserDungeon/assets/audio/audio-manifest.json'
OUT_DIR = ROOT / 'dist/itch-io'


def load_font(candidates: list[str], size: int) -> ImageFont.FreeTypeFont | ImageFont.ImageFont:
    for path in candidates:
        if Path(path).exists():
            try:
                return ImageFont.truetype(path, size=size)
            except OSError:
                continue
    return ImageFont.load_default()


SERIF_BOLD = [
    '/System/Library/Fonts/Supplemental/Georgia Bold.ttf',
    '/System/Library/Fonts/Supplemental/Trebuchet MS Bold.ttf',
    '/usr/share/fonts/truetype/dejavu/DejaVuSerif-Bold.ttf',
]
SANS_BOLD = [
    '/System/Library/Fonts/Supplemental/Trebuchet MS Bold.ttf',
    '/System/Library/Fonts/Supplemental/Georgia Bold.ttf',
    '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf',
]
SANS_REG = [
    '/System/Library/Fonts/Supplemental/Trebuchet MS.ttf',
    '/System/Library/Fonts/Supplemental/Georgia.ttf',
    '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',
]


def rounded_mask(size: tuple[int, int], radius: int) -> Image.Image:
    mask = Image.new('L', size, 0)
    d = ImageDraw.Draw(mask)
    d.rounded_rectangle([0, 0, size[0] - 1, size[1] - 1], radius=radius, fill=255)
    return mask


def tile_fill(tile_img: Image.Image, size: tuple[int, int], tile_px: int = 128) -> Image.Image:
    w, h = size
    t = tile_img.convert('RGBA').resize((tile_px, tile_px), Image.Resampling.LANCZOS)
    out = Image.new('RGBA', (w, h))
    for y in range(0, h, tile_px):
        for x in range(0, w, tile_px):
            out.paste(t, (x, y))
    return out


def paste_sprite(
    canvas: Image.Image,
    sprite: Image.Image,
    cx: int,
    bottom_y: int,
    target_h: int | None = None,
    target_w: int | None = None,
    shadow: bool = True,
    shadow_alpha: int = 92,
    flip_x: bool = False,
) -> tuple[int, int]:
    sp = sprite.convert('RGBA')
    bbox = sp.getbbox()
    if bbox:
        sp = sp.crop(bbox)
    if flip_x:
        sp = sp.transpose(Image.Transpose.FLIP_LEFT_RIGHT)
    if target_h is not None and target_w is not None:
        scale = min(target_w / max(1, sp.width), target_h / max(1, sp.height))
    elif target_h is not None:
        scale = target_h / max(1, sp.height)
    elif target_w is not None:
        scale = target_w / max(1, sp.width)
    else:
        scale = 1.0
    nw = max(1, int(round(sp.width * scale)))
    nh = max(1, int(round(sp.height * scale)))
    sp = sp.resize((nw, nh), Image.Resampling.LANCZOS)

    if shadow:
        sw = max(24, int(nw * 0.72))
        sh = max(10, int(sw * 0.30))
        sh_layer = Image.new('RGBA', (sw + 24, sh + 24), (0, 0, 0, 0))
        sd = ImageDraw.Draw(sh_layer)
        sd.ellipse([12, 12, 12 + sw, 12 + sh], fill=(10, 16, 22, shadow_alpha))
        sh_layer = sh_layer.filter(ImageFilter.GaussianBlur(radius=4))
        canvas.alpha_composite(sh_layer, (cx - (sw + 24) // 2, bottom_y - sh // 2 - 10))

    dx = cx - nw // 2
    dy = bottom_y - nh
    canvas.alpha_composite(sp, (dx, dy))
    return nw, nh


def make_dark_backdrop(w: int, h: int, top_col=(18, 28, 38), bot_col=(11, 17, 25)) -> Image.Image:
    bg = Image.new('RGBA', (w, h), (*top_col, 255))
    draw = ImageDraw.Draw(bg)
    for y in range(h):
        t = y / max(1, h - 1)
        r = int(top_col[0] * (1 - t) + bot_col[0] * t)
        g = int(top_col[1] * (1 - t) + bot_col[1] * t)
        b = int(top_col[2] * (1 - t) + bot_col[2] * t)
        draw.line([(0, y), (w, y)], fill=(r, g, b, 255))
    return bg


def draw_header(
    canvas: Image.Image,
    title: str,
    subtitle: str,
    badge_text: str,
    accent: tuple[int, int, int] = (242, 206, 118),
) -> None:
    w = canvas.width
    d = ImageDraw.Draw(canvas)
    f_title = load_font(SERIF_BOLD, 44)
    f_sub = load_font(SANS_REG, 20)
    f_badge = load_font(SANS_BOLD, 16)
    d.text((54, 30), title, font=f_title, fill=(252, 246, 232, 255))
    d.text((54, 86), subtitle, font=f_sub, fill=(186, 210, 226, 240))

    bb = d.textbbox((0, 0), badge_text, font=f_badge)
    bw = (bb[2] - bb[0]) + 34
    bx = w - bw - 54
    d.rounded_rectangle(
        [bx, 40, bx + bw, 80],
        radius=20,
        fill=(28, 42, 54, 240),
        outline=(*accent, 210),
        width=2,
    )
    d.text((bx + 17, 50), badge_text, font=f_badge, fill=(*accent, 255))


def mount_panel(
    canvas: Image.Image,
    panel: Image.Image,
    x: int,
    y: int,
    label: str | None = None,
    sublabel: str | None = None,
    accent: tuple[int, int, int] = (242, 206, 118),
    radius: int = 20,
) -> None:
    pw, ph = panel.size
    shadow = Image.new('RGBA', (pw + 24, ph + 24), (0, 0, 0, 0))
    sd = ImageDraw.Draw(shadow)
    sd.rounded_rectangle([12, 12, pw + 12, ph + 12], radius=radius, fill=(0, 0, 0, 145))
    shadow = shadow.filter(ImageFilter.GaussianBlur(radius=8))
    canvas.alpha_composite(shadow, (x - 12, y - 6))

    clipped = Image.new('RGBA', (pw, ph), (0, 0, 0, 0))
    clipped.paste(panel, (0, 0), rounded_mask((pw, ph), radius))
    canvas.alpha_composite(clipped, (x, y))

    d = ImageDraw.Draw(canvas)
    d.rounded_rectangle([x, y, x + pw - 1, y + ph - 1], radius=radius, outline=(*accent, 185), width=3)

    if label:
        bar_h = 64 if sublabel else 44
        overlay = Image.new('RGBA', (pw, bar_h), (12, 18, 26, 214))
        ov_mask = Image.new('L', (pw, bar_h), 0)
        ImageDraw.Draw(ov_mask).rounded_rectangle([0, -radius, pw - 1, bar_h - 1], radius=radius, fill=255)
        canvas.paste(overlay, (x, y + ph - bar_h), ov_mask)
        f_lbl = load_font(SANS_BOLD, 20)
        f_sub = load_font(SANS_REG, 15)
        d.text((x + 20, y + ph - bar_h + 10), label, font=f_lbl, fill=(252, 246, 232, 255))
        if sublabel:
            d.text((x + 20, y + ph - bar_h + 36), sublabel, font=f_sub, fill=(192, 214, 228, 235))


class AssetBank:
    def __init__(self, catalog: dict) -> None:
        self.assets = {a['id']: a for a in catalog['assets']}
        self.sheets = {s['id']: s for s in catalog.get('animSheets', [])}
        self.clips = catalog.get('clips', {})
        self._cache: dict[str, Image.Image] = {}

    def _open(self, rel_path: str) -> Image.Image:
        if rel_path not in self._cache:
            self._cache[rel_path] = Image.open(ROOT / rel_path).convert('RGBA')
        return self._cache[rel_path]

    def sprite(self, asset_id: str) -> Image.Image:
        entry = self.assets[asset_id]
        im = self._open(entry['file'])
        if 'rect' in entry:
            rx, ry, rw, rh = entry['rect']
            return im.crop((rx, ry, rx + rw, ry + rh))
        return im

    def tile(self, asset_id: str) -> Image.Image:
        return self._open(self.assets[asset_id]['file'])

    def sheet_frame(self, sheet_id: str, frame_idx: int = 0) -> Image.Image:
        sheet = self.sheets[sheet_id]
        im = self._open(sheet['file'])
        f = sheet['frames'][frame_idx % len(sheet['frames'])]
        rx, ry, rw, rh = f['rect']
        return im.crop((rx, ry, rx + rw, ry + rh))

    def hero_frame(self, action: str = 'idles', direction: str = 'south', frame_idx: int = 0) -> Image.Image:
        key_map = {'walk': 'walks', 'idle': 'idles', 'push': 'pushes'}
        grp = key_map.get(action, action)
        if grp in self.clips and direction in self.clips[grp]:
            clip = self.clips[grp][direction]
            im = self._open(clip['file'])
            frames = clip['frames']
            rx, ry, rw, rh = frames[frame_idx % len(frames)]['rect']
            return im.crop((rx, ry, rx + rw, ry + rh))
        return self.sheet_frame('hero_idle_breathe', 0)


def build_cover(bank: AssetBank, short_ver: str) -> Path:
    w, h = 630, 500
    canvas = Image.new('RGBA', (w, h), (22, 34, 44, 255))
    # Split diorama background: grass + cobblestone plaza courtyard
    grass = tile_fill(bank.tile('floor_grass'), (w, h), tile_px=96)
    cobble = tile_fill(bank.tile('tile_cobble_plaza'), (w - 110, 220), tile_px=96)
    canvas.paste(grass, (0, 0))
    canvas.paste(cobble, (55, 190), rounded_mask((w - 110, 220), 42))

    # Top vignette + bottom gradient for readability
    grad = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    gd = ImageDraw.Draw(grad)
    for y in range(155):
        a = int(205 * (1.0 - y / 155.0))
        gd.line([(0, y), (w, y)], fill=(12, 20, 28, a))
    for y in range(h - 115, h):
        a = int(225 * ((y - (h - 115)) / 115.0))
        gd.line([(0, y), (w, y)], fill=(10, 16, 24, a))
    canvas.alpha_composite(grad, (0, 0))

    # Living village + bosses hero composition
    paste_sprite(canvas, bank.sprite('prop_tree'), 52, 215, target_h=140)
    paste_sprite(canvas, bank.sprite('prop_tree'), 582, 218, target_h=136)
    paste_sprite(canvas, bank.sprite('prop_cottage'), 148, 232, target_h=152)
    paste_sprite(canvas, bank.sprite('building_house_orange'), 486, 232, target_h=156)
    paste_sprite(canvas, bank.sheet_frame('prop_plaza_fountain', 1), 316, 308, target_h=134)
    paste_sprite(canvas, bank.sprite('prop_owl_statue'), 96, 355, target_h=92)
    paste_sprite(canvas, bank.sheet_frame('prop_campfire_lit', 1), 535, 358, target_h=86)
    paste_sprite(canvas, bank.sheet_frame('boss_slime_king_idle', 2), 185, 412, target_h=126)
    paste_sprite(canvas, bank.sheet_frame('boss_astral_dragon_idle', 1), 452, 405, target_h=142)
    paste_sprite(canvas, bank.hero_frame('walk', 'south', 0), 316, 424, target_h=104)

    d = ImageDraw.Draw(canvas)
    f_kicker = load_font(SANS_BOLD, 14)
    f_title = load_font(SERIF_BOLD, 34)
    f_sub = load_font(SANS_BOLD, 15)
    d.rounded_rectangle([18, 16, 234, 44], radius=14, fill=(24, 38, 50, 230), outline=(244, 206, 118, 210), width=2)
    d.text((30, 22), f'TOY-DIORAMA ARPG  v{short_ver}', font=f_kicker, fill=(252, 218, 128, 255))
    d.text((22, 54), 'Soft Fantasy ARPG Pack', font=f_title, fill=(255, 250, 238, 255))

    d.rounded_rectangle([18, h - 72, w - 18, h - 16], radius=14, fill=(14, 22, 32, 236), outline=(242, 206, 118, 185), width=2)
    d.text((32, h - 62), '21 Biomes  |  14 Wang Autotiles  |  7 Animated Bosses', font=f_sub, fill=(250, 218, 134, 255))
    d.text((32, h - 38), '9 Tiled .tmj Maps  |  32 Opus SFX/Loops  |  Phaser 4 SDK', font=f_sub, fill=(198, 226, 240, 245))

    out = OUT_DIR / 'cover-630x500.png'
    canvas.convert('RGB').save(out, format='PNG', optimize=True)
    return out


def build_board_01_village(bank: AssetBank, short_ver: str) -> Path:
    w, h = 1920, 1080
    bg = make_dark_backdrop(w, h)
    draw_header(
        bg,
        '01 / Village Cobblestone Plaza, Living Props & Town NPCs',
        'Mabe-inspired cobblestone courtyard, animated 3f fountain, campfire, Owl Statue, cottages & 5 wandering NPCs',
        f'v{short_ver} OVERWORLD & TOWN KIT',
        accent=(140, 224, 152),
    )

    # Main diorama canvas (left)
    scene = tile_fill(bank.tile('floor_grass'), (1220, 880), tile_px=128)
    plaza = tile_fill(bank.tile('tile_cobble_plaza'), (860, 560), tile_px=128)
    scene.paste(plaza, (180, 190), rounded_mask((860, 560), 64))
    paste_sprite(scene, bank.sprite('prop_tree'), 95, 225, target_h=210)
    paste_sprite(scene, bank.sprite('prop_tree'), 1120, 225, target_h=210)
    paste_sprite(scene, bank.sprite('prop_cottage'), 310, 285, target_h=250)
    paste_sprite(scene, bank.sprite('building_house_orange'), 905, 285, target_h=258)
    paste_sprite(scene, bank.sprite('building_market_stall'), 285, 575, target_h=188)
    paste_sprite(scene, bank.sprite('prop_village_well'), 945, 575, target_h=158)
    paste_sprite(scene, bank.sheet_frame('prop_plaza_fountain', 1), 610, 520, target_h=224)
    paste_sprite(scene, bank.sprite('prop_owl_statue'), 425, 430, target_h=136)
    paste_sprite(scene, bank.sheet_frame('prop_campfire_lit', 2), 805, 430, target_h=126)
    paste_sprite(scene, bank.sprite('prop_wooden_bench'), 455, 610, target_h=88)
    paste_sprite(scene, bank.sheet_frame('npc_elder_anim', 0), 500, 720, target_h=148)
    paste_sprite(scene, bank.sheet_frame('npc_shopkeeper_anim', 0), 340, 730, target_h=138)
    paste_sprite(scene, bank.sheet_frame('npc_blacksmith_anim', 0), 740, 725, target_h=146)
    paste_sprite(scene, bank.sheet_frame('npc_villager_anim', 0), 860, 735, target_h=136)
    paste_sprite(scene, bank.sheet_frame('npc_guard_anim', 0), 985, 725, target_h=142)
    paste_sprite(scene, bank.hero_frame('walk', 'south', 0), 610, 748, target_h=146)
    mount_panel(
        bg,
        scene,
        54,
        142,
        'sample-town-plaza.tmj  (20x14 Wang Cobble Courtyard)',
        'Grass <-> Cobble Plaza Wang transitions + living fountain, campfire & 5 wandering NPCs',
        accent=(140, 224, 152),
    )

    # Right showcase column: NPC emotion portraits + Living prop strips
    right = Image.new('RGBA', (560, 880), (24, 34, 46, 248))
    rd = ImageDraw.Draw(right)
    f_sec = load_font(SANS_BOLD, 20)
    f_sm = load_font(SANS_REG, 15)
    rd.text((28, 24), 'CALIBRATED DIALOGUE PORTRAITS', font=f_sec, fill=(246, 214, 128, 255))
    rd.text((28, 52), 'Neutral + Emotion variants for Hero & 5 Town NPCs', font=f_sm, fill=(182, 206, 222, 235))
    portraits = [
        'ui_portrait_hero', 'ui_portrait_hero_determined', 'ui_portrait_hero_surprised',
        'ui_portrait_elder', 'ui_portrait_elder_happy', 'ui_portrait_shopkeeper_happy',
        'ui_portrait_blacksmith_proud', 'ui_portrait_villager_excited', 'ui_portrait_townguard_alert',
    ]
    for idx, pid in enumerate(portraits):
        if pid not in bank.assets:
            continue
        col, row = idx % 3, idx // 3
        px = 104 + col * 176
        py = 212 + row * 142
        rd.rounded_rectangle([px - 66, py - 118, px + 66, py + 12], radius=16, fill=(16, 24, 34, 240), outline=(228, 194, 118, 145), width=2)
        paste_sprite(right, bank.sprite(pid), px, py + 4, target_h=114, target_w=114, shadow=False)

    rd.text((28, 558), 'NEW v1.6.0 ANIMATED WORLD PROPS', font=f_sec, fill=(140, 224, 152, 255))
    for i in range(3):
        paste_sprite(right, bank.sheet_frame('prop_plaza_fountain', i), 112 + i * 168, 700, target_h=106)
    for i in range(4):
        paste_sprite(right, bank.sheet_frame('prop_campfire_lit', i), 88 + i * 128, 845, target_h=100)
    mount_panel(bg, right, 1306, 142, accent=(242, 206, 118))

    out = OUT_DIR / '01-village-cobble-plaza.png'
    bg.convert('RGB').save(out, format='PNG', optimize=True)
    return out


def build_board_02_highlands(bank: AssetBank, short_ver: str) -> Path:
    w, h = 1920, 1080
    bg = make_dark_backdrop(w, h)
    draw_header(
        bg,
        '02 / Multi-Elevation Highlands, Frost Peaks & 4-Way Hero Moveset',
        'Modular cliff faces, 1-way jumpable south ledges, waterfalls, rope bridges, alpine snowcaps & complete hero kit',
        f'v{short_ver} ELEVATION & HERO KIT',
        accent=(126, 212, 246),
    )

    # Top diorama: highlands plateau + snowcap + water gorge + bridges
    scene = tile_fill(bank.tile('floor_grass'), (1812, 520), tile_px=128)
    slate = tile_fill(bank.tile('tile_mountain_slate'), (780, 210), tile_px=128)
    snow = tile_fill(bank.tile('tile_frost_snow'), (420, 140), tile_px=128)
    water = tile_fill(bank.tile('tile_water'), (260, 320), tile_px=128)
    scene.paste(slate, (60, 24), rounded_mask((780, 210), 42))
    scene.paste(snow, (1240, 24), rounded_mask((420, 140), 38))
    scene.paste(water, (1080, 195), rounded_mask((260, 320), 28))

    for cx in (190, 390, 590, 790, 990):
        paste_sprite(scene, bank.sprite('prop_cliff_face_segment'), cx, 305, target_w=210, shadow=False)
    paste_sprite(scene, bank.sprite('prop_cliff_stairs'), 460, 320, target_h=142, shadow=False)
    paste_sprite(scene, bank.sprite('prop_cliff_ledge_south'), 695, 290, target_w=205, shadow=False)
    paste_sprite(scene, bank.sprite('prop_cliff_waterfall_mouth'), 1205, 315, target_w=220, shadow=False)
    paste_sprite(scene, bank.sprite('prop_bridge_rope_h'), 1205, 455, target_w=285, shadow=False)
    paste_sprite(scene, bank.sprite('prop_mountain_cave_arch'), 1450, 250, target_h=190)
    paste_sprite(scene, bank.sprite('prop_mountain_minecart'), 1665, 390, target_h=124)
    paste_sprite(scene, bank.sprite('prop_palm_tree'), 1705, 235, target_h=185)
    paste_sprite(scene, bank.sprite('prop_tree'), 140, 465, target_h=175)
    paste_sprite(scene, bank.hero_frame('walk', 'south', 1), 695, 242, target_h=118)
    paste_sprite(scene, bank.sheet_frame('hero_jump', 1), 695, 445, target_h=118)
    mount_panel(
        bg,
        scene,
        54,
        142,
        'sample-highlands.tmj  (Multi-Elevation Cliffs, Waterfall Gorge & Rope Bridges)',
        'Supports tryTiledLedgeHop() 1-way cliff jumps + extractTiledTerrainGrid() elevation/bridge metadata',
        accent=(126, 212, 246),
    )

    # Bottom strip: 4-way Hero action showcase
    strip = Image.new('RGBA', (1812, 324), (22, 32, 44, 248))
    sd = ImageDraw.Draw(strip)
    f_sec = load_font(SANS_BOLD, 20)
    f_cap = load_font(SANS_BOLD, 15)
    sd.text((28, 20), 'COMPLETE 4-DIRECTIONAL HERO ACTION SUITE (CALIBRATED FOOT ANCHORS)', font=f_sec, fill=(248, 216, 132, 255))
    actions = [
        ('Walk South', bank.hero_frame('walks', 'south', 0)),
        ('Walk North', bank.hero_frame('walks', 'north', 1)),
        ('Walk East', bank.hero_frame('walks', 'east', 2)),
        ('Idle Pose', bank.sheet_frame('hero_idle_breathe', 1)),
        ('Shield Guard', bank.sheet_frame('hero_shield', 1)),
        ('Crate Push', bank.hero_frame('pushes', 'south', 0)),
        ('Bracelet Lift', bank.sheet_frame('hero_lift', 1)),
        ('Bow Aim', bank.sheet_frame('hero_bow', 1)),
        ('Feather Jump', bank.sheet_frame('hero_jump', 1)),
        ('Water Swim', bank.sheet_frame('hero_swim', 1)),
        ('Item Fanfare', bank.sheet_frame('hero_item_get', 1)),
    ]
    step_x = 1720 / len(actions)
    for idx, (lbl, frame_im) in enumerate(actions):
        cx = int(round(46 + (idx + 0.5) * step_x))
        sd.rounded_rectangle([cx - 68, 66, cx + 68, 260], radius=16, fill=(14, 22, 32, 235), outline=(126, 212, 246, 120), width=2)
        paste_sprite(strip, frame_im, cx, 242, target_h=142, target_w=118)
        bb = sd.textbbox((0, 0), lbl, font=f_cap)
        sd.text((cx - (bb[2] - bb[0]) // 2, 274), lbl, font=f_cap, fill=(216, 232, 244, 245))
    mount_panel(bg, strip, 54, 696, accent=(242, 206, 118))

    out = OUT_DIR / '02-highlands-elevation.png'
    bg.convert('RGB').save(out, format='PNG', optimize=True)
    return out


def build_board_03_interiors(bank: AssetBank, short_ver: str) -> Path:
    w, h = 1920, 1080
    bg = make_dark_backdrop(w, h)
    draw_header(
        bg,
        '03 / Walkable Interiors, Glowing Hearths & Painted Toy-Diorama UI',
        '4 turnkey interior rooms (Cottage, Blacksmith Forge, Twilight Inn, Royal Sanctum) + 9-slice HUD & input prompts',
        f'v{short_ver} INTERIORS & UI CHROME',
        accent=(246, 182, 112),
    )

    rooms_cfg = [
        ('Cottage Shop (sample-interior.tmj)', 'tile_interior_wood', [
            ('prop_interior_hearth', 270, 210, 145), ('prop_interior_bookshelf', 110, 215, 140),
            ('prop_interior_counter', 220, 345, 118), ('prop_interior_bed', 465, 285, 148),
            ('prop_interior_table_set', 415, 405, 112),
        ], 'npc_shopkeeper_anim'),
        ('Blacksmith Forge (sample-forge.tmj)', 'tile_interior_stone', [
            ('prop_forge_furnace', 285, 220, 165), ('prop_forge_anvil', 260, 355, 108),
            ('prop_forge_weapon_rack', 115, 225, 148), ('prop_forge_quench_barrel', 440, 345, 108),
        ], 'npc_blacksmith_anim'),
        ('Twilight Inn (sample-inn.tmj)', 'tile_interior_wood', [
            ('prop_inn_stove', 285, 225, 152), ('prop_inn_bar', 155, 350, 120),
            ('prop_inn_banquet_table', 420, 365, 122), ('prop_inn_chandelier', 285, 130, 86),
        ], 'npc_villager_anim'),
        ('Royal Sanctum (sample-sanctum.tmj)', 'tile_sanctum_marble', [
            ('prop_sanctum_altar', 285, 225, 158), ('prop_sanctum_statue', 130, 255, 144),
            ('prop_sanctum_statue', 440, 255, 144), ('prop_sanctum_pillar', 120, 400, 132),
            ('prop_sanctum_pillar', 450, 400, 132),
        ], 'npc_elder_anim'),
    ]
    positions = [(54, 142), (664, 142), (54, 598), (664, 598)]
    for (title, floor_id, props_list, npc_sheet), (px, py) in zip(rooms_cfg, positions):
        card = tile_fill(bank.tile(floor_id), (582, 424), tile_px=128)
        for aid, cx, by, th in props_list:
            if aid in bank.assets:
                paste_sprite(card, bank.sprite(aid), cx, by, target_h=th)
        paste_sprite(card, bank.sheet_frame(npc_sheet, 0), 295, 355, target_h=126)
        mount_panel(bg, card, px, py, title, accent=(246, 182, 112))

    # Right column: Painted UI & Input Prompt Showcase
    ui_panel = Image.new('RGBA', (586, 880), (24, 34, 46, 248))
    ud = ImageDraw.Draw(ui_panel)
    f_sec = load_font(SANS_BOLD, 20)
    f_sm = load_font(SANS_REG, 15)
    ud.text((28, 24), 'PAINTED UI PANELS, HEARTS & PROMPTS', font=f_sec, fill=(246, 214, 128, 255))
    ud.text((28, 52), 'Ready for 9-slice HUD, Boss Bar, Save Slots & Keycaps', font=f_sm, fill=(182, 206, 222, 235))
    ui_items = [
        ('ui_panel_parchment_01', 165, 225, 126),
        ('ui_panel_stone', 425, 225, 126),
        ('ui_panel_map_01', 165, 385, 126),
        ('ui_panel_save_slot', 425, 385, 126),
        ('hud_heart_full', 100, 520, 74),
        ('hud_heart_half', 200, 520, 74),
        ('hud_heart_empty', 300, 520, 74),
        ('ui_keycap_e', 405, 520, 74),
        ('ui_keycap_space', 505, 520, 74),
        ('ui_gamepad_abxy', 135, 650, 88),
        ('ui_button_bag', 290, 650, 88),
        ('ui_button_settings', 445, 650, 88),
        ('item_heart_container', 100, 795, 86),
        ('item_heart_piece', 220, 795, 86),
        ('item_pegasus_boots', 345, 795, 86),
        ('item_rocs_feather', 475, 795, 86),
    ]
    for aid, cx, by, th in ui_items:
        if aid in bank.assets:
            paste_sprite(ui_panel, bank.sprite(aid), cx, by, target_h=th, shadow=False)
    mount_panel(bg, ui_panel, 1280, 142, accent=(242, 206, 118))

    out = OUT_DIR / '03-walkable-interiors-npcs.png'
    bg.convert('RGB').save(out, format='PNG', optimize=True)
    return out


def build_board_04_bosses(bank: AssetBank, short_ver: str) -> Path:
    w, h = 1920, 1080
    bg = make_dark_backdrop(w, h, top_col=(24, 18, 34), bot_col=(12, 10, 18))
    draw_header(
        bg,
        '04 / All 7 Distinct Animated Boss Archetypes & Dungeon Gadgets',
        'Zero silhouette reuse across chapters: Slime King, Moldorm Serpent, Moss Guardian, Knight, Golem, Archmage & Astral Dragon',
        f'v{short_ver} BOSSES & DUNGEON KIT',
        accent=(250, 134, 142),
    )

    arena = tile_fill(bank.tile('tile_volcanic_basalt'), (1812, 568), tile_px=128)
    dais = tile_fill(bank.tile('tile_astral_obsidian'), (1120, 380), tile_px=128)
    arena.paste(dais, (346, 94), rounded_mask((1120, 380), 48))

    # Living 4f dungeon torches framing the sanctum
    for tx, fi in ((120, 0), (420, 1), (1390, 2), (1690, 3)):
        paste_sprite(arena, bank.sheet_frame('prop_dungeon_torch_lit', fi), tx, 155, target_h=112, shadow=False)

    bosses = [
        ('Slime King', 'boss_slime_king_idle', 2, 168, 430, 215),
        ('Moldorm Serpent', 'boss_serpent_head', 0, 420, 420, 188),
        ('Moss Guardian', 'boss_moss_guardian_idle', 0, 675, 435, 224),
        ('Crimson Knight', 'boss_crimson_knight_idle', 0, 920, 440, 232),
        ('Stone Golem', 'boss_golem_idle', 0, 1175, 440, 232),
        ('Astral Archmage', 'boss_astral_archmage_idle', 0, 1420, 435, 224),
        ('Astral Dragon', 'boss_astral_dragon_attack', 1, 1655, 445, 240),
    ]
    ad = ImageDraw.Draw(arena)
    f_blbl = load_font(SANS_BOLD, 18)
    for name, sid, fidx, cx, by, th in bosses:
        if sid in bank.sheets:
            paste_sprite(arena, bank.sheet_frame(sid, fidx), cx, by, target_h=th)
            bb = ad.textbbox((0, 0), name, font=f_blbl)
            bw = bb[2] - bb[0]
            ad.rounded_rectangle([cx - bw // 2 - 12, by + 14, cx + bw // 2 + 12, by + 44], radius=12, fill=(14, 18, 28, 225), outline=(250, 178, 126, 175), width=2)
            ad.text((cx - bw // 2, by + 18), name, font=f_blbl, fill=(252, 238, 206, 255))

    mount_panel(
        bg,
        arena,
        54,
        142,
        'sample-volcanic-sanctum.tmj  (Volcanic Basalt + Astral Obsidian Wang Boss Chamber)',
        'Every boss includes multi-frame Idle, Windup, Attack/Leap/Breath & Hurt cycles',
        accent=(250, 134, 142),
    )

    # Bottom row: Slime King Jump 4f strip + Astral Dragon Attack 4f strip + Relics
    left_strip = Image.new('RGBA', (890, 280), (22, 30, 44, 248))
    ld = ImageDraw.Draw(left_strip)
    f_sec = load_font(SANS_BOLD, 18)
    ld.text((24, 18), 'NEW: SLIME KING JUMP / SLAM / HURT (4F)', font=f_sec, fill=(116, 240, 222, 255))
    for i in range(4):
        paste_sprite(left_strip, bank.sheet_frame('boss_slime_king_jump', i), 122 + i * 212, 244, target_h=172)
    mount_panel(bg, left_strip, 54, 740, accent=(116, 240, 222))

    right_strip = Image.new('RGBA', (890, 280), (24, 22, 46, 248))
    rd = ImageDraw.Draw(right_strip)
    rd.text((24, 18), 'NEW: ASTRAL DRAGON BREATH / SWEEP / HURT (4F)', font=f_sec, fill=(176, 152, 255, 255))
    for i in range(4):
        paste_sprite(right_strip, bank.sheet_frame('boss_astral_dragon_attack', i), 122 + i * 212, 248, target_h=178)
    mount_panel(bg, right_strip, 976, 740, accent=(176, 152, 255))

    out = OUT_DIR / '04-dungeon-bosses-gadgets.png'
    bg.convert('RGB').save(out, format='PNG', optimize=True)
    return out


def build_board_05_tiled_sdk(bank: AssetBank, catalog: dict, config: dict, audio_manifest: dict) -> Path:
    w, h = 1920, 1080
    short_ver = catalog['version'].split('-')[0]
    bg = make_dark_backdrop(w, h)
    draw_header(
        bg,
        '05 / 14 Certified 4x4 Wang Autotiles, 9 Tiled Maps & Phaser 4 SDK',
        'Zero-seam Wang corner transitions (H_MAE = 0.000, V_MAE = 0.000) + Two-Tier WebP MultiAtlas + 32 Opus Audio Cues',
        f'v{short_ver} TILED 1.11 + PHASER 4.3+',
        accent=(140, 212, 255),
    )

    # Left: 14 certified Wang sheets in a 7x2 gallery
    wang_panel = Image.new('RGBA', (1260, 880), (20, 30, 42, 248))
    wd = ImageDraw.Draw(wang_panel)
    f_sec = load_font(SANS_BOLD, 20)
    f_sm = load_font(SANS_BOLD, 13)
    wd.text((26, 22), '14 CERTIFIED 4x4 WANG CORNER AUTOTILE SHEETS (221 TERRAIN GIDS)', font=f_sec, fill=(246, 214, 128, 255))
    wang_assets = [a for a in catalog['assets'] if a.get('role') == 'autotile_sheet']
    for idx, wa in enumerate(wang_assets[:14]):
        col = idx % 5
        row = idx // 5
        cx = 138 + col * 244
        cy = 186 + row * 265
        im = Image.open(ROOT / wa['file']).convert('RGBA').resize((208, 208), Image.Resampling.LANCZOS)
        wang_panel.paste(im, (cx - 104, cy - 104))
        wd.rectangle([cx - 104, cy - 104, cx + 104, cy + 104], outline=(140, 212, 255, 165), width=2)
        short_lbl = wa['id'].replace('autotile_wang_', '').replace('_', ' ').title()
        bb = wd.textbbox((0, 0), short_lbl, font=f_sm)
        wd.text((cx - (bb[2] - bb[0]) // 2, cy + 112), short_lbl, font=f_sm, fill=(216, 232, 244, 245))
    mount_panel(bg, wang_panel, 54, 142, accent=(140, 212, 255))

    # Right: Architecture & Specs Card
    spec_panel = Image.new('RGBA', (524, 880), (22, 32, 44, 248))
    sd = ImageDraw.Draw(spec_panel)
    f_h = load_font(SANS_BOLD, 21)
    f_b = load_font(SANS_REG, 17)
    f_k = load_font(SANS_BOLD, 17)

    webp_mb = config['stats']['packed_webp_bytes'] / (1024 * 1024)
    total_frames = config['stats']['total_frames']
    pages = len(config['stats']['atlas_pages'])
    anim_count = len(config['anims'])
    audio_kb = audio_manifest['totalBytes'] / 1024.0

    y = 28
    sections = [
        ('TWO-TIER PHASER 4 WEBP SDK', [
            f'Core Fast-Boot: 2.91 MB WebP (2 pages)',
            f'Full Pack: {webp_mb:.2f} MB WebP ({pages} pages, {total_frames} frames)',
            f'Animations: {anim_count} calibrated clips + full .d.ts',
            'Zero DOM deps | WebGL + Canvas fallback',
        ]),
        ('9 TURNKEY TILED .TMJ MAPS', [
            'sample-overworld.tmj & sample-town-plaza.tmj',
            'sample-highlands.tmj (elevation + ledges)',
            'sample-dungeon.tmj & sample-volcanic-sanctum.tmj',
            'sample-interior / forge / inn / sanctum .tmj',
        ]),
        ('BUILT-IN OPUS-IN-OGG AUDIO', [
            f'{audio_manifest["sfxCount"]} physical-modeled foley SFX cues',
            f'{audio_manifest["stingCount"]} Zelda-style musical stings',
            f'{audio_manifest["ambienceCount"]} seamless 3.0s biome loops ({audio_kb:.1f} KB)',
            'Automatic WebAudio synth fallback',
        ]),
        ('CLEAN-ROOM COMMERCIAL LICENSE', [
            'Royalty-free for unlimited commercial games',
            '240 audited provenance records (27 JSONs)',
            'Offline preview.html + overview.png included',
        ]),
    ]
    for title, bullets in sections:
        sd.rounded_rectangle([24, y, 500, y + 186], radius=16, fill=(14, 22, 32, 236), outline=(242, 206, 118, 140), width=2)
        sd.text((42, y + 16), title, font=f_h, fill=(248, 214, 130, 255))
        by = y + 52
        for line in bullets:
            sd.text((44, by), f'- {line}', font=f_b, fill=(214, 232, 244, 245))
            by += 31
        y += 208
    mount_panel(bg, spec_panel, 1342, 142, accent=(242, 206, 118))

    out = OUT_DIR / '05-tiled-wang-inspector.png'
    bg.convert('RGB').save(out, format='PNG', optimize=True)
    return out


def build_showcase_reel(bank: AssetBank, short_ver: str) -> Path:
    w, h = 800, 450
    frames: list[Image.Image] = []
    grass = tile_fill(bank.tile('floor_grass'), (w, h), tile_px=96)
    cobble = tile_fill(bank.tile('tile_cobble_plaza'), (560, 270), tile_px=96)
    f_title = load_font(SERIF_BOLD, 24)
    f_sub = load_font(SANS_BOLD, 14)

    for step in range(8):
        canvas = grass.copy()
        canvas.paste(cobble, (120, 108), rounded_mask((560, 270), 44))
        # Subtle top/bottom framing bands
        band = Image.new('RGBA', (w, 64), (12, 20, 30, 218))
        canvas.alpha_composite(band, (0, 0))
        canvas.alpha_composite(Image.new('RGBA', (w, 42), (12, 20, 30, 220)), (0, h - 42))

        paste_sprite(canvas, bank.sprite('prop_tree'), 62, 178, target_h=126)
        paste_sprite(canvas, bank.sprite('prop_tree'), 738, 178, target_h=126)
        paste_sprite(canvas, bank.sprite('prop_owl_statue'), 174, 236, target_h=90)
        paste_sprite(canvas, bank.sheet_frame('prop_plaza_fountain', step % 3), 400, 250, target_h=136)
        paste_sprite(canvas, bank.sheet_frame('prop_campfire_lit', step % 4), 626, 240, target_h=88)

        # Animated Slime King (idle -> jump cycle) & Astral Dragon (idle -> attack cycle) & Hero walk
        if step < 4:
            sk_im = bank.sheet_frame('boss_slime_king_idle', step)
            ad_im = bank.sheet_frame('boss_astral_dragon_idle', step)
        else:
            sk_im = bank.sheet_frame('boss_slime_king_jump', step - 4)
            ad_im = bank.sheet_frame('boss_astral_dragon_attack', step - 4)
        paste_sprite(canvas, sk_im, 212, 368, target_h=128)
        paste_sprite(canvas, ad_im, 594, 372, target_h=142)
        paste_sprite(canvas, bank.hero_frame('walk', 'south', step % 4), 400, 372, target_h=102)
        paste_sprite(canvas, bank.sheet_frame('prop_dungeon_torch_lit', step % 4), 92, 354, target_h=78, shadow=False)
        paste_sprite(canvas, bank.sheet_frame('prop_dungeon_torch_lit', (step + 2) % 4), 708, 354, target_h=78, shadow=False)

        d = ImageDraw.Draw(canvas)
        d.text((22, 16), f'Soft Fantasy Diorama ARPG v{short_ver} — Living Showcase Reel', font=f_title, fill=(252, 246, 232, 255))
        d.text((22, h - 30), 'Slime King  |  Astral Dragon  |  3f Fountain  |  4f Campfire  |  4f Wall Torches  |  Owl Statue', font=f_sub, fill=(244, 210, 128, 255))
        frames.append(canvas.convert('P', palette=Image.Palette.ADAPTIVE, colors=256))

    out = OUT_DIR / 'showcase-reel.gif'
    frames[0].save(
        out,
        save_all=True,
        append_images=frames[1:],
        duration=220,
        loop=0,
        optimize=True,
    )
    assert out.stat().st_size < int(3.5 * 1024 * 1024), f'showcase-reel.gif exceeds 3.5 MB: {out.stat().st_size}'
    return out


def main() -> None:
    catalog = json.loads(CATALOG_PATH.read_text(encoding='utf-8'))
    config = json.loads(CONFIG_PATH.read_text(encoding='utf-8'))
    audio_manifest = json.loads(AUDIO_MANIFEST_PATH.read_text(encoding='utf-8'))
    short_ver = catalog['version'].split('-')[0]

    OUT_DIR.mkdir(parents=True, exist_ok=True)
    bank = AssetBank(catalog)

    outputs = [
        build_cover(bank, short_ver),
        build_board_01_village(bank, short_ver),
        build_board_02_highlands(bank, short_ver),
        build_board_03_interiors(bank, short_ver),
        build_board_04_bosses(bank, short_ver),
        build_board_05_tiled_sdk(bank, catalog, config, audio_manifest),
        build_showcase_reel(bank, short_ver),
    ]
    total_kb = sum(p.stat().st_size for p in outputs) / 1024.0
    print(f'Storefront itch.io media built in {OUT_DIR.relative_to(ROOT)}/ ({len(outputs)} files, {total_kb:.1f} KB total):')
    for p in outputs:
        print(f'  - {p.name}: {p.stat().st_size / 1024:.1f} KB')


if __name__ == '__main__':
    main()
