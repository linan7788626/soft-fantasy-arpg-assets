#!/usr/bin/env python3
"""Deterministic storefront overview banner builder (`overview.png`, 1920x960).

Composes the pack's real certified seamless tiles, calibrated RGBA sprites, animated actor
frames, and painted UI/item icons directly from `sprite-catalog.json` and `dungeon-config.json`.
Never modifies source PNG/JPG bytes under `Assets/`.
"""
from __future__ import annotations

import json
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter, ImageFont

ROOT = Path(__file__).resolve().parent.parent
CATALOG_PATH = ROOT / 'Assets/NLI_Prototype_Kit/Documentation/sprite-catalog.json'
CONFIG_PATH = ROOT / 'Prototypes/PhaserDungeon/assets/dungeon-config.json'
OUT_PATH = ROOT / 'overview.png'

W, H = 1920, 960


def load_font(candidates: list[str], size: int) -> ImageFont.FreeTypeFont | ImageFont.ImageFont:
    for path in candidates:
        if Path(path).exists():
            try:
                return ImageFont.truetype(path, size=size)
            except OSError:
                continue
    return ImageFont.load_default()


FONT_TITLE = load_font(
    [
        '/System/Library/Fonts/Supplemental/Georgia Bold.ttf',
        '/System/Library/Fonts/Supplemental/Trebuchet MS Bold.ttf',
        '/usr/share/fonts/truetype/dejavu/DejaVuSerif-Bold.ttf',
    ],
    44,
)
FONT_SUB = load_font(
    [
        '/System/Library/Fonts/Supplemental/Trebuchet MS Bold.ttf',
        '/System/Library/Fonts/Supplemental/Georgia.ttf',
        '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',
    ],
    19,
)
FONT_BADGE = load_font(
    [
        '/System/Library/Fonts/Supplemental/Trebuchet MS Bold.ttf',
        '/System/Library/Fonts/SFNS.ttf',
        '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf',
    ],
    17,
)
FONT_CARD = load_font(
    [
        '/System/Library/Fonts/Supplemental/Trebuchet MS Bold.ttf',
        '/System/Library/Fonts/Supplemental/Georgia Bold.ttf',
        '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf',
    ],
    18,
)
FONT_SMALL = load_font(
    [
        '/System/Library/Fonts/Supplemental/Trebuchet MS Bold.ttf',
        '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',
    ],
    14,
)


def rounded_mask(size: tuple[int, int], radius: int) -> Image.Image:
    mask = Image.new('L', size, 0)
    ImageDraw.Draw(mask).rounded_rectangle([0, 0, size[0] - 1, size[1] - 1], radius=radius, fill=255)
    return mask


def tile_fill(tile_path: Path, size: tuple[int, int], tile_px: int = 128) -> Image.Image:
    with Image.open(tile_path) as raw:
        tile = raw.convert('RGBA').resize((tile_px, tile_px), Image.Resampling.LANCZOS)
    canvas = Image.new('RGBA', size)
    for y in range(0, size[1], tile_px):
        for x in range(0, size[0], tile_px):
            canvas.paste(tile, (x, y))
    return canvas


def wall_strip(tile_path: Path, width: int, height: int) -> Image.Image:
    with Image.open(tile_path) as raw:
        aspect = raw.width / max(1, raw.height)
        tw = max(32, int(round(height * aspect)))
        tile = raw.convert('RGBA').resize((tw, height), Image.Resampling.LANCZOS)
    strip = Image.new('RGBA', (width, height))
    for x in range(0, width, tw):
        strip.paste(tile, (x, 0))
    return strip


def load_crop(rel_file: str, rect: list[int] | None = None) -> Image.Image:
    with Image.open(ROOT / rel_file) as raw:
        im = raw.convert('RGBA')
    if rect:
        x, y, w, h = rect
        im = im.crop((x, y, x + w, y + h))
    else:
        bbox = im.getbbox()
        if bbox:
            im = im.crop(bbox)
    return im


def paste_sprite(
    canvas: Image.Image,
    sprite: Image.Image,
    cx: int,
    foot_y: int,
    *,
    target_h: int | None = None,
    target_w: int | None = None,
    shadow: bool = True,
    shadow_alpha: int = 92,
    flip_x: bool = False,
) -> None:
    im = sprite.transpose(Image.Transpose.FLIP_LEFT_RIGHT) if flip_x else sprite
    if target_h is not None:
        scale = target_h / max(1, im.height)
        nw = max(1, int(round(im.width * scale)))
        nh = target_h
    elif target_w is not None:
        scale = target_w / max(1, im.width)
        nw = target_w
        nh = max(1, int(round(im.height * scale)))
    else:
        nw, nh = im.width, im.height
    resized = im.resize((nw, nh), Image.Resampling.LANCZOS)

    if shadow:
        sw = max(24, int(nw * 0.68))
        sh = max(10, int(sw * 0.28))
        sh_layer = Image.new('RGBA', (sw + 16, sh + 16), (0, 0, 0, 0))
        ImageDraw.Draw(sh_layer).ellipse([8, 8, sw + 8, sh + 8], fill=(12, 16, 24, shadow_alpha))
        sh_layer = sh_layer.filter(ImageFilter.GaussianBlur(radius=4))
        canvas.alpha_composite(sh_layer, (cx - (sw + 16) // 2, foot_y - (sh + 16) // 2 - 2))

    px = cx - nw // 2
    py = foot_y - nh
    canvas.alpha_composite(resized, (px, py))


def draw_card_frame(
    base: Image.Image,
    card_img: Image.Image,
    x: int,
    y: int,
    title: str,
    subtitle: str,
    accent: tuple[int, int, int],
) -> None:
    cw, ch = card_img.size
    # Soft drop shadow under card
    shadow_box = Image.new('RGBA', (cw + 28, ch + 28), (0, 0, 0, 0))
    ImageDraw.Draw(shadow_box).rounded_rectangle(
        [14, 14, cw + 14, ch + 14], radius=22, fill=(6, 10, 15, 165)
    )
    shadow_box = shadow_box.filter(ImageFilter.GaussianBlur(radius=7))
    base.alpha_composite(shadow_box, (x - 14, y - 10))

    # Subtle bottom gradient label band inside card
    overlay = Image.new('RGBA', (cw, ch), (0, 0, 0, 0))
    od = ImageDraw.Draw(overlay)
    band_h = 58
    for i in range(band_h):
        alpha = int(195 * (i / max(1, band_h - 1)) ** 0.7)
        od.line([(0, ch - band_h + i), (cw, ch - band_h + i)], fill=(12, 18, 26, alpha))
    card_comp = Image.alpha_composite(card_img, overlay)

    mask = rounded_mask((cw, ch), 20)
    clipped = Image.new('RGBA', (cw, ch), (0, 0, 0, 0))
    clipped.paste(card_comp, (0, 0), mask)

    # Crisp golden-tinted rim border
    bd = ImageDraw.Draw(clipped)
    bd.rounded_rectangle([1, 1, cw - 2, ch - 2], radius=20, outline=(*accent, 210), width=3)
    bd.text((18, ch - 46), title, font=FONT_CARD, fill=(255, 243, 210, 255))
    bd.text((18, ch - 24), subtitle, font=FONT_SMALL, fill=(198, 216, 228, 235))
    base.alpha_composite(clipped, (x, y))


def main() -> None:
    catalog = json.loads(CATALOG_PATH.read_text(encoding='utf-8'))
    config = json.loads(CONFIG_PATH.read_text(encoding='utf-8'))

    assets_by_id = {a['id']: a for a in catalog['assets']}
    sheets_by_id = {s['id']: s for s in catalog.get('animSheets', [])}

    def sprite_asset(aid: str) -> Image.Image:
        a = assets_by_id[aid]
        return load_crop(a['file'], a.get('rect'))

    def sheet_frame(sid: str, idx: int = 0) -> Image.Image:
        s = sheets_by_id[sid]
        return load_crop(s['file'], s['frames'][idx]['rect'])

    def hero_south() -> Image.Image:
        clip = catalog['clips']['idles']['south']
        return load_crop(clip['file'], clip['frames'][0]['rect'])

    # Deep twilight-slate background with subtle warm top radial highlight
    bg = Image.new('RGBA', (W, H), (22, 32, 42, 255))
    draw = ImageDraw.Draw(bg)
    for gy in range(H):
        t = gy / float(H - 1)
        r = int(28 - 10 * t)
        g = int(42 - 14 * t)
        b = int(54 - 16 * t)
        draw.line([(0, gy), (W, gy)], fill=(r, g, b, 255))

    # Subtle outer frame line
    draw.rounded_rectangle([16, 16, W - 17, H - 17], radius=24, outline=(230, 194, 118, 95), width=2)

    # Dynamic stats from catalog + config
    unique_files = len(
        {a['file'] for a in catalog['assets']}
        | {c['file'] for grp in catalog['clips'].values() for c in grp.values()}
        | {s['file'] for s in catalog.get('animSheets', [])}
    )
    total_frames = int(config['stats']['total_frames'])
    tile_count = len(config['textures']['tiles'])
    anim_count = len(config['anims'])
    room_count = len(config['worldSpec']['rooms'])
    webp_mb = config['stats']['packed_webp_bytes'] / (1024 * 1024)

    # Header Typography + Live Stats Pill
    draw.text((48, 30), 'NLI Soft Fantasy ARPG', font=FONT_TITLE, fill=(255, 232, 162, 255))
    draw.text(
        (50, 86),
        'Toy-Diorama 2D Action RPG Asset Pack & Phaser 4 SDK  ·  Style NL-ARPG-SOFT-766DF2B7',
        font=FONT_SUB,
        fill=(196, 214, 226, 240),
    )

    stats_text = (
        f'{unique_files} Native Assets  ·  {total_frames} Packed Frames  ·  '
        f'{tile_count} Seamless Tiles  ·  {anim_count} Anims  ·  '
        f'{room_count} Rooms  ·  {webp_mb:.2f} MB WebP SDK'
    )
    bbox = draw.textbbox((0, 0), stats_text, font=FONT_BADGE)
    pill_w = (bbox[2] - bbox[0]) + 42
    pill_h = 40
    pill_x = W - 48 - pill_w
    pill_y = 44
    draw.rounded_rectangle(
        [pill_x, pill_y, pill_x + pill_w, pill_y + pill_h],
        radius=20,
        fill=(38, 55, 68, 235),
        outline=(244, 206, 112, 195),
        width=2,
    )
    draw.text((pill_x + 21, pill_y + 10), stats_text, font=FONT_BADGE, fill=(255, 234, 168, 255))

    # Three Showcase Diorama Cards
    card_w, card_h = 592, 622
    card_y = 136
    card_xs = [46, 664, 1282]

    # ---- CARD 1: Overworld Village & Biomes ----
    c1 = tile_fill(ROOT / assets_by_id['floor_grass']['file'], (card_w, card_h), 128)
    # Dirt road horizontal strip + coastal sand strip at bottom-right
    path_strip = tile_fill(ROOT / assets_by_id['tile_path_dirt']['file'], (card_w, 124), 116)
    c1.paste(path_strip, (0, 344))
    sand_patch = tile_fill(ROOT / assets_by_id['tile_beach_sand']['file'], (210, 154), 120)
    sand_mask = rounded_mask((210, 154), 48)
    c1.paste(sand_patch, (396, 468), sand_mask)
    water_patch = tile_fill(ROOT / assets_by_id['tile_water']['file'], (118, 96), 96)
    c1.paste(water_patch, (486, 526), rounded_mask((118, 96), 40))

    # Buildings, nature & characters
    paste_sprite(c1, sprite_asset('prop_tree'), 70, 210, target_h=168)
    paste_sprite(c1, sprite_asset('prop_cottage'), 194, 294, target_h=205)
    paste_sprite(c1, sprite_asset('building_house_blue'), 446, 292, target_h=215)
    paste_sprite(c1, sprite_asset('prop_forest_shrine'), 530, 422, target_h=118)
    paste_sprite(c1, sprite_asset('prop_forest_glow_mushrooms'), 92, 496, target_h=86)
    paste_sprite(c1, sprite_asset('prop_palm_tree'), 488, 558, target_h=156)
    paste_sprite(c1, sprite_asset('prop_village_well'), 316, 378, target_h=94)
    paste_sprite(c1, hero_south(), 218, 476, target_h=142)
    paste_sprite(c1, sheet_frame('npc_villager_anim', 0), 336, 488, target_h=116)
    paste_sprite(c1, sheet_frame('npc_guard_anim', 0), 124, 434, target_h=126)

    draw_card_frame(
        bg,
        c1,
        card_xs[0],
        card_y,
        'Overworld Village & Biomes',
        'Seamless grass, paths, beach, forest & crag · 4-way Hero & Town NPCs',
        (134, 214, 128),
    )

    # ---- CARD 2: Walkable Interiors & Workshops ----
    c2 = Image.new('RGBA', (card_w, card_h))
    wall_h = 138
    c2.paste(wall_strip(ROOT / assets_by_id['tile_interior_wall_face']['file'], card_w, wall_h), (0, 0))
    wood_left = tile_fill(ROOT / assets_by_id['tile_interior_wood']['file'], (card_w // 2, card_h - wall_h), 128)
    stone_right = tile_fill(ROOT / assets_by_id['tile_interior_stone']['file'], (card_w - card_w // 2, card_h - wall_h), 128)
    c2.paste(wood_left, (0, wall_h))
    c2.paste(stone_right, (card_w // 2, wall_h))
    # Subtle divider trim between Cottage/Inn wood floor & Forge stone floor
    ImageDraw.Draw(c2).rectangle([card_w // 2 - 2, wall_h, card_w // 2 + 2, card_h], fill=(56, 38, 28, 190))

    # Left half: Cottage / Inn (draw Shopkeeper behind shop/tavern counter!)
    paste_sprite(c2, sprite_asset('prop_interior_bookshelf'), 76, 224, target_h=128)
    paste_sprite(c2, sprite_asset('prop_interior_hearth'), 206, 224, target_h=136)
    paste_sprite(c2, sheet_frame('npc_shopkeeper_anim', 2), 148, 344, target_h=118)
    if 'prop_inn_bar' in assets_by_id:
        paste_sprite(c2, sprite_asset('prop_inn_bar'), 146, 376, target_h=102)
    else:
        paste_sprite(c2, sprite_asset('prop_interior_counter'), 146, 376, target_h=96)
    paste_sprite(c2, sprite_asset('prop_inn_stove'), 84, 518, target_h=126)
    paste_sprite(c2, sprite_asset('prop_interior_table_set'), 218, 512, target_h=112)
    if 'prop_inn_chandelier' in assets_by_id:
        paste_sprite(c2, sprite_asset('prop_inn_chandelier'), 148, 134, target_h=90, shadow=False)

    # Right half: Blacksmith Forge
    paste_sprite(c2, sprite_asset('prop_forge_furnace'), 414, 246, target_h=168)
    paste_sprite(c2, sprite_asset('prop_weapon_rack'), 536, 274, target_h=128)
    paste_sprite(c2, sprite_asset('prop_forge_anvil'), 364, 412, target_h=112)
    paste_sprite(c2, sprite_asset('prop_potted_plant'), 534, 496, target_h=88)
    paste_sprite(c2, sprite_asset('prop_interior_doormat'), 446, 540, target_w=108, shadow=False)
    paste_sprite(c2, sheet_frame('npc_blacksmith_anim', 2), 456, 424, target_h=124)

    draw_card_frame(
        bg,
        c2,
        card_xs[1],
        card_y,
        'Walkable Interiors & Blacksmith Forge',
        'Timber & stone rooms, runtime rounded walls, hearth glow & shops',
        (238, 184, 102),
    )

    # ---- CARD 3: Dungeons, Bosses & VFX ----
    c3 = Image.new('RGBA', (card_w, card_h))
    c3.paste(wall_strip(ROOT / assets_by_id['wall_face']['file'], card_w, wall_h), (0, 0))
    c3.paste(tile_fill(ROOT / assets_by_id['floor']['file'], (card_w, card_h - wall_h), 128), (0, wall_h))

    paste_sprite(c3, sprite_asset('wall_banner'), 82, 128, target_h=94, shadow=False)
    paste_sprite(c3, sprite_asset('wall_torch'), 166, 120, target_h=72, shadow=False)
    paste_sprite(c3, sprite_asset('wall_torch'), 430, 120, target_h=72, shadow=False)
    paste_sprite(c3, sprite_asset('wall_banner'), 512, 128, target_h=94, shadow=False)
    paste_sprite(c3, sprite_asset('floor_rug'), 296, 464, target_w=204, shadow=False)
    paste_sprite(c3, sprite_asset('arena_portal'), 296, 304, target_h=144)
    paste_sprite(c3, sprite_asset('chest_open'), 108, 286, target_h=86)
    paste_sprite(c3, sheet_frame('boss_golem_idle', 0), 142, 438, target_h=174)
    paste_sprite(c3, sheet_frame('boss_crimson_knight_idle', 0), 462, 436, target_h=178)
    paste_sprite(c3, sheet_frame('enemy_boar_anim', 0), 296, 386, target_h=96)
    paste_sprite(c3, sheet_frame('enemy_goblin_anim', 0), 214, 526, target_h=96)
    paste_sprite(c3, sheet_frame('enemy_skeleton_anim', 0), 382, 526, target_h=102)
    paste_sprite(c3, sheet_frame('npc_elder_anim', 2), 516, 534, target_h=112)
    paste_sprite(c3, sprite_asset('slime_1'), 82, 534, target_h=68)
    paste_sprite(c3, sheet_frame('vfx_slash_arc', 1), 296, 496, target_h=92, shadow=False)

    draw_card_frame(
        bg,
        c3,
        card_xs[2],
        card_y,
        'Dungeons, 4-Way Enemies, Bosses & VFX',
        'Boss Golem, Crimson Knight, 4-way mobs, animated VFX & Tiled maps',
        (132, 188, 240),
    )

    # ---- Bottom Ribbon: Painted HUD, Weapons & Loot ----
    rib_x, rib_y, rib_w, rib_h = 46, 782, W - 92, 140
    draw.rounded_rectangle(
        [rib_x, rib_y, rib_x + rib_w, rib_y + rib_h],
        radius=18,
        fill=(26, 38, 48, 238),
        outline=(232, 198, 122, 130),
        width=2,
    )
    draw.text(
        (rib_x + 24, rib_y + 14),
        'PAINTED HUD, GEAR, LOOT & TILED / PHASER 4 CONSUMER SDK',
        font=FONT_SMALL,
        fill=(248, 214, 132, 240),
    )

    ribbon_ids = [
        'hud_heart_full',
        'hud_heart_half',
        'item_sword_01',
        'item_shield_01',
        'item_bow',
        'item_bomb',
        'quest_key',
        'item_potion',
        'loot_gem_green',
        'loot_gem_blue',
        'loot_coin',
        'item_staff_gold',
        'ui_button_bag',
        'ui_panel_map_01',
        'crystal_switch',
        'crate',
    ]
    present_ribbon = [aid for aid in ribbon_ids if aid in assets_by_id]
    step_x = (rib_w - 84) / max(1, len(present_ribbon) - 1)
    for i, aid in enumerate(present_ribbon):
        cx = int(round(rib_x + 42 + i * step_x))
        paste_sprite(bg, sprite_asset(aid), cx, rib_y + 118, target_h=68, shadow=True, shadow_alpha=65)

    # Save RGB PNG (optimized)
    bg.convert('RGB').save(OUT_PATH, format='PNG', optimize=True)
    size_mb = OUT_PATH.stat().st_size / (1024 * 1024)
    print(f'Wrote {OUT_PATH.relative_to(ROOT)} ({W}x{H}, {size_mb:.2f} MB) — {stats_text}')


if __name__ == '__main__':
    main()
