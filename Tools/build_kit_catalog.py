"""Build Assets/NLI_Prototype_Kit/Documentation/sprite-catalog.json from kit-assets.json.

Read-only with respect to image bytes: source PNG/JPG pixels are never altered.
Also creates missing deterministic Unity .meta files under Documentation/.
"""
from __future__ import annotations

import hashlib
import json
import math
import uuid
from pathlib import Path

import numpy as np
from PIL import Image
from scipy.ndimage import find_objects, label

ROOT = Path(__file__).resolve().parents[1]
KIT_DIR = ROOT / 'Assets/NLI_Prototype_Kit'
DOC_DIR = KIT_DIR / 'Documentation'
KIT_ASSETS_PATH = DOC_DIR / 'kit-assets.json'
CATALOG_PATH = DOC_DIR / 'sprite-catalog.json'

ALLOWED_ROLES = {'tile', 'sprite', 'autotile_sheet', 'combat_sheet', 'static_enemy_ref'}
ALLOWED_SOURCE_PACKS = {'prototype_kit', 'curated_legacy'}
ALLOWED_PREFIXES = (
    'Assets/NLI_Prototype_Kit/Sprites/',
    'Assets/NLI_SoftFantasy_ARPG/Sprites/',
)
LEGACY_EXCLUDED_PATTERNS = (
    'Hero_Poses/',
    'Terrain_Samples/',
    '_Composition.png',
    '/Slime_Pose',
    '/Bat_Pose',
)
PROTOTYPE_EDGE_ALPHA_MAX = 8
SEAMLESS_CERTIFIED_MAX_MAE = 18.0
WANG_SHEET_MAX_MAE = 2.0
ALLOWED_SEAMLESS_AXES = {'both', 'horizontal', 'vertical'}
DIRECTIONS = ('east', 'south', 'west', 'north')


def sha256_file(path: Path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()


def validate_repo_path(rel_path: str) -> Path:
    assert isinstance(rel_path, str) and rel_path, f'Invalid file path: {rel_path!r}'
    assert not rel_path.startswith('/'), f'Path must be repo-root-relative, not absolute: {rel_path}'
    assert rel_path.startswith(ALLOWED_PREFIXES), f'Unexpected sprite root: {rel_path}'
    for pattern in LEGACY_EXCLUDED_PATTERNS:
        assert pattern not in rel_path, f'Superseded/excluded legacy path referenced: {rel_path}'
    abs_path = (ROOT / rel_path).resolve()
    assert abs_path.is_relative_to(ROOT), f'Path escapes repo root: {rel_path}'
    assert any(abs_path.is_relative_to((ROOT / p).resolve()) for p in ALLOWED_PREFIXES), (
        f'Resolved path escapes allowed sprite roots: {rel_path}'
    )
    assert abs_path.is_file(), f'Missing asset file: {rel_path}'
    return abs_path


def compute_alpha_metrics(alpha: np.ndarray) -> dict[str, float | int]:
    edge_max = max(int(edge.max()) for edge in (alpha[0], alpha[-1], alpha[:, 0], alpha[:, -1]))
    nonzero = int((alpha > 0).sum())
    near_opaque = int((alpha >= 250).sum())
    return {
        'canvasEdgeMaxAlpha': edge_max,
        'nearOpaqueFraction': float(near_opaque / nonzero) if nonzero else 0.0,
        'coreMedianAlpha': float(np.median(alpha[alpha > 128])),
    }


def compute_alpha_rect(im: Image.Image, alpha: np.ndarray | None, rect_divisor: list[int] | None) -> list[int]:
    if alpha is None:
        return [0, 0, im.width, im.height]
    ys, xs = np.where(alpha >= 128)
    assert len(xs) > 0 and len(ys) > 0, f'No opaque pixels (alpha >= 128) found in {im.filename}'
    x0 = max(0, int(xs.min()) - 2)
    y0 = max(0, int(ys.min()) - 2)
    x1 = min(im.width, int(xs.max()) + 3)
    y1 = min(im.height, int(ys.max()) + 3)
    rect = [x0, y0, x1 - x0, y1 - y0]
    if rect_divisor:
        div_w, div_h = rect_divisor
        assert div_w > 0 and div_h > 0
        rect[2] = round(rect[2] / div_w)
        rect[3] = round(rect[3] / div_h)
    return rect


def compute_tile_seam_score(im: Image.Image) -> dict[str, float]:
    arr = np.asarray(im.convert('RGB'), dtype=np.float32)
    h_diff = arr[:, 0, :] - arr[:, -1, :]
    v_diff = arr[0, :, :] - arr[-1, :, :]
    return {
        'horizontalMae': round(float(np.mean(np.abs(h_diff))), 3),
        'verticalMae': round(float(np.mean(np.abs(v_diff))), 3),
        'horizontalRmse': round(float(np.sqrt(np.mean(h_diff ** 2))), 3),
        'verticalRmse': round(float(np.sqrt(np.mean(v_diff ** 2))), 3),
    }


def compute_wang_seam_score(im: Image.Image, cell_px: int = 256, grid: tuple[int, int] = (4, 4)) -> dict[str, float]:
    cols, rows = grid
    assert cols == 4 and rows == 4 and im.width == cols * cell_px and im.height == rows * cell_px, (
        f'Wang autotile sheet must be {cols*cell_px}x{rows*cell_px}, got {im.size}'
    )
    arr = np.asarray(im.convert('RGB'), dtype=np.float32)
    cells = [
        arr[(m // 4) * cell_px : (m // 4 + 1) * cell_px, (m % 4) * cell_px : (m % 4 + 1) * cell_px]
        for m in range(16)
    ]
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
    return {
        'maxHorizontalMae': round(max_h, 3),
        'maxVerticalMae': round(max_v, 3),
    }


def build_asset_entry(raw: dict, qa: dict) -> tuple[dict, str]:
    asset_id = raw['id']
    source_pack = raw['sourcePack']
    role = raw['role']
    assert isinstance(asset_id, str) and asset_id, f'Invalid asset id: {raw}'
    assert source_pack in ALLOWED_SOURCE_PACKS, f'Invalid sourcePack for {asset_id}: {source_pack}'
    assert role in ALLOWED_ROLES, f'Invalid role for {asset_id}: {role}'

    pivot = raw['pivot']
    assert len(pivot) == 2 and all(0.0 <= float(v) <= 1.0 for v in pivot), f'Invalid pivot for {asset_id}: {pivot}'
    assert float(raw['displayWidth']) > 0, f'Invalid displayWidth for {asset_id}'
    footprint = raw['tileFootprint']
    assert len(footprint) == 2 and all(float(v) > 0 for v in footprint), f'Invalid tileFootprint for {asset_id}'
    assert int(raw['packMaxDim']) > 0, f'Invalid packMaxDim for {asset_id}'

    abs_path = validate_repo_path(raw['file'])
    digest = sha256_file(abs_path)
    byte_size = abs_path.stat().st_size

    with Image.open(abs_path) as im:
        native_size = [im.width, im.height]
        is_rgba = im.mode == 'RGBA'
        alpha = np.array(im.getchannel('A')) if is_rgba else None
        if alpha is not None:
            assert int(alpha.max()) >= 250 and int(alpha.min()) == 0, (
                f'Alpha range failure on {raw["file"]}: min={alpha.min()}, max={alpha.max()}'
            )
            alpha_metrics = compute_alpha_metrics(alpha)
        else:
            alpha_metrics = {}

        rect = compute_alpha_rect(im, alpha, raw.get('rectDivisor'))
        seam_score = compute_tile_seam_score(im) if role == 'tile' else None
        wang_seam_score = None
        if role == 'autotile_sheet':
            assert im.mode == 'RGB', f'Wang autotile_sheet must be RGB: {raw["file"]} (got {im.mode})'
            wang_cfg = raw.get('wangConfig')
            assert isinstance(wang_cfg, dict) and {'grid', 'cellPx', 'pairKey', 'terrainA', 'terrainB', 'wangSet'} <= set(wang_cfg), (
                f'Wang autotile_sheet {asset_id} missing wangConfig fields'
            )
            wang_seam_score = compute_wang_seam_score(
                im,
                cell_px=int(wang_cfg['cellPx']),
                grid=(int(wang_cfg['grid'][0]), int(wang_cfg['grid'][1])),
            )

    entry = {
        'id': asset_id,
        'file': raw['file'],
        'sourcePack': source_pack,
        'category': raw['category'],
        'role': role,
        'pivot': [float(pivot[0]), float(pivot[1])],
        'displayWidth': raw['displayWidth'],
        'tileFootprint': footprint,
        'packMaxDim': int(raw['packMaxDim']),
        'rect': rect,
        'nativeSize': native_size,
        'alpha': is_rgba,
        'sha256': digest,
        'bytes': byte_size,
    }
    if 'rectDivisor' in raw:
        entry['rectDivisor'] = raw['rectDivisor']

    if alpha_metrics:
        edge_max = alpha_metrics['canvasEdgeMaxAlpha']
        entry.update(alpha_metrics)
        if source_pack == 'prototype_kit':
            assert edge_max <= PROTOTYPE_EDGE_ALPHA_MAX, (
                f'Visible contour touches canvas edge ({edge_max} > {PROTOTYPE_EDGE_ALPHA_MAX}): {raw["file"]}'
            )
        elif edge_max > PROTOTYPE_EDGE_ALPHA_MAX:
            entry['alphaEdgeWarning'] = True
            qa['alphaEdgeWarnings'].append({
                'id': asset_id,
                'file': raw['file'],
                'sourcePack': source_pack,
                'canvasEdgeMaxAlpha': edge_max,
            })

    if role == 'tile':
        assert isinstance(raw.get('seamlessCertified'), bool), f'Tile {asset_id} missing boolean seamlessCertified'
        seamless_axis = raw.get('seamlessAxis', 'both')
        assert seamless_axis in ALLOWED_SEAMLESS_AXES, (
            f'Tile {asset_id} invalid seamlessAxis: {seamless_axis!r}'
        )
        tile_export = raw.get('tileExport')
        assert isinstance(tile_export, dict) and {'out', 'width', 'height', 'quality'} <= set(tile_export), (
            f'Tile {asset_id} missing tileExport metadata'
        )
        entry['seamlessAxis'] = seamless_axis
        entry['seamlessCertified'] = raw['seamlessCertified']
        entry['tileExport'] = tile_export
        entry['tileSeamScore'] = seam_score
        if raw['seamlessCertified']:
            if seamless_axis in ('both', 'horizontal'):
                assert seam_score['horizontalMae'] <= SEAMLESS_CERTIFIED_MAX_MAE, (
                    f'Seamless-certified tile {asset_id} ({seamless_axis}) failed H MAE: {seam_score["horizontalMae"]}'
                )
            if seamless_axis in ('both', 'vertical'):
                assert seam_score['verticalMae'] <= SEAMLESS_CERTIFIED_MAX_MAE, (
                    f'Seamless-certified tile {asset_id} ({seamless_axis}) failed V MAE: {seam_score["verticalMae"]}'
                )
        qa['tileContinuity'].append({
            'id': asset_id,
            'file': raw['file'],
            'seamlessAxis': seamless_axis,
            'seamlessCertified': entry['seamlessCertified'],
            'tileSeamScore': seam_score,
        })

    if role == 'autotile_sheet':
        wang_cfg = raw['wangConfig']
        assert wang_seam_score is not None
        assert wang_seam_score['maxHorizontalMae'] <= WANG_SHEET_MAX_MAE, (
            f'Wang autotile_sheet {asset_id} failed H MAE: {wang_seam_score["maxHorizontalMae"]}'
        )
        assert wang_seam_score['maxVerticalMae'] <= WANG_SHEET_MAX_MAE, (
            f'Wang autotile_sheet {asset_id} failed V MAE: {wang_seam_score["maxVerticalMae"]}'
        )
        entry['wangConfig'] = wang_cfg
        entry['wangSeamScore'] = wang_seam_score
        qa['wangContinuity'].append({
            'id': asset_id,
            'file': raw['file'],
            'pairKey': wang_cfg['pairKey'],
            'wangSet': wang_cfg['wangSet'],
            'wangSeamScore': wang_seam_score,
        })

    return entry, digest


def extract_sheet_frames(
    rel_file: str,
    count: int,
    kind: str,
    direction: str,
    head_slice: list[int],
    head_target_px: float,
    contact_rule: dict | None,
) -> dict:
    abs_path = validate_repo_path(rel_file)
    digest = sha256_file(abs_path)
    byte_size = abs_path.stat().st_size

    with Image.open(abs_path) as im:
        assert im.mode == 'RGBA', f'Clip sheet must be RGBA: {rel_file}'
        alpha = np.array(im.getchannel('A'))
        assert int(alpha.max()) >= 250 and int(alpha.min()) == 0, f'Alpha range error on {rel_file}'
        alpha_metrics = compute_alpha_metrics(alpha)
        assert alpha_metrics['canvasEdgeMaxAlpha'] <= PROTOTYPE_EDGE_ALPHA_MAX, (
            f'Clip edge alpha > {PROTOTYPE_EDGE_ALPHA_MAX}: {rel_file}'
        )
        labels_arr, _ = label(alpha > 128)
        regions = []
        for sl in find_objects(labels_arr):
            if sl and (alpha[sl] > 128).sum() > 2000:
                sy, sx = sl
                regions.append([sx.start, sy.start, sx.stop, sy.stop])
        regions.sort()
        assert len(regions) == count, f'Expected {count} regions in {rel_file}, got {len(regions)}: {regions}'

        frames = []
        head_widths = []
        hs0, hs1 = head_slice
        for idx, (x0, y0, x1, y1) in enumerate(regions):
            rx0 = max(0, x0 - 4)
            ry0 = max(0, y0 - 4)
            rx1 = min(im.width, x1 + 4)
            ry1 = min(im.height, y1 + 4)
            rect = [rx0, ry0, rx1 - rx0, ry1 - ry0]

            head = alpha[y0 + hs0 : y0 + hs1, x0:x1] > 128
            _, xs = np.where(head)
            assert len(xs) > 0, f'No head pixels found in {rel_file} frame {idx}'
            anchor = (int(xs.min()) + int(xs.max())) / 2 + x0
            head_widths.append(int(xs.max()) - int(xs.min()) + 1)

            frame = {
                'index': idx,
                'rect': rect,
                'pivot': [(anchor - rect[0]) / rect[2], (y1 - rect[1]) / rect[3]],
                'footY': y1,
                'coreBbox': [x0, y0, x1, y1],
            }
            assert abs(rect[1] + rect[3] * frame['pivot'][1] - frame['footY']) < 1e-6

            if kind == 'push':
                assert contact_rule is not None, f'Push clip missing contactRule: {rel_file}'
                if contact_rule['type'] == 'side_strip':
                    inset = int(contact_rule['insetPx'])
                    half_band = int(contact_rule['halfBandPx'])
                    xx = x1 - inset if direction == 'east' else x0 + inset
                    strip = alpha[y0:y1, xx - half_band : xx + half_band] > 128
                    yy, _ = np.where(strip)
                    assert len(yy) > 0, f'Empty contact strip for {rel_file} frame {idx}'
                    contact = [xx, y0 + float(np.median(yy))]
                elif contact_rule['type'] == 'vertical_ratio':
                    y_ratio = float(contact_rule['yRatio'])
                    contact = [anchor, y0 + (y1 - y0) * y_ratio]
                else:
                    raise ValueError(f'Unknown contactRule type: {contact_rule}')
                frame['contact'] = [(contact[0] - rect[0]) / rect[2], (contact[1] - rect[1]) / rect[3]]

            frames.append(frame)

        for prev, curr in zip(frames, frames[1:]):
            assert prev['rect'][0] + prev['rect'][2] <= curr['rect'][0], f'Overlapping frames in {rel_file}'

        native_size = [im.width, im.height]

    return {
        'nativeSize': native_size,
        'alpha': True,
        'sha256': digest,
        'bytes': byte_size,
        'canvasEdgeMaxAlpha': alpha_metrics['canvasEdgeMaxAlpha'],
        'pixelScale': float(head_target_px) / float(np.median(head_widths)),
        'frames': frames,
    }


def extract_anim_sheet_frames(raw: dict) -> dict:
    sheet_id = raw['id']
    rel_file = raw['file']
    assert isinstance(sheet_id, str) and sheet_id, f'Invalid animSheet id: {raw}'
    assert raw.get('sourcePack') == 'prototype_kit', f'animSheet {sheet_id} must belong to prototype_kit'
    frame_count = int(raw['frameCount'])
    assert frame_count >= 1, f'Invalid frameCount for {sheet_id}: {frame_count}'
    pivot = raw['pivot']
    assert len(pivot) == 2 and all(0.0 <= float(v) <= 1.0 for v in pivot), f'Invalid pivot for {sheet_id}: {pivot}'
    assert float(raw['displayWidth']) > 0, f'Invalid displayWidth for {sheet_id}'
    footprint = raw['tileFootprint']
    assert len(footprint) == 2 and all(float(v) > 0 for v in footprint), f'Invalid tileFootprint for {sheet_id}'
    assert int(raw['packMaxDim']) > 0, f'Invalid packMaxDim for {sheet_id}'
    anchor_mode = raw.get('anchorMode', 'pivot')
    assert anchor_mode in ('pivot', 'bottom'), f'Invalid anchorMode for {sheet_id}: {anchor_mode}'
    include_small = bool(raw.get('includeSmallComponents', False))
    equal_columns = bool(raw.get('equalColumns', False))
    head_slice = raw.get('headSlice')
    head_target_px = raw.get('headTargetPx')
    explicit_pixel_scale = raw.get('pixelScale')
    if head_slice is not None or head_target_px is not None:
        assert head_slice is not None and head_target_px is not None, (
            f'animSheet {sheet_id} must set both headSlice and headTargetPx together'
        )
        assert explicit_pixel_scale is None, (
            f'animSheet {sheet_id} cannot specify both headSlice/headTargetPx and explicit pixelScale'
        )
        assert len(head_slice) == 2 and int(head_slice[1]) > int(head_slice[0]) >= 0, (
            f'Invalid headSlice for {sheet_id}: {head_slice}'
        )
        assert float(head_target_px) > 0, f'Invalid headTargetPx for {sheet_id}: {head_target_px}'
    elif explicit_pixel_scale is not None:
        assert float(explicit_pixel_scale) > 0 and math.isfinite(float(explicit_pixel_scale)), (
            f'Invalid pixelScale for {sheet_id}: {explicit_pixel_scale}'
        )
    frame_names = raw.get('frameNames')
    if frame_names is not None:
        assert isinstance(frame_names, list) and len(frame_names) == frame_count, (
            f'frameNames length mismatch on {sheet_id}'
        )
    else:
        frame_names = [f'{sheet_id}_{i}' for i in range(frame_count)]

    anims = raw.get('anims', [])
    assert isinstance(anims, list) and len(anims) >= 1, f'animSheet {sheet_id} must declare >= 1 anim'
    for anim in anims:
        assert isinstance(anim.get('key'), str) and anim['key'], f'Invalid anim key in {sheet_id}'
        assert isinstance(anim.get('frames'), list) and len(anim['frames']) >= 1, f'Empty anim frames in {sheet_id}'
        for fr_ref in anim['frames']:
            if isinstance(fr_ref, int):
                assert 0 <= fr_ref < frame_count, f'Anim frame index {fr_ref} out of range for {sheet_id}'
        assert float(anim.get('frameRate', 0)) > 0, f'Invalid frameRate in {sheet_id}'
        assert isinstance(anim.get('repeat'), int), f'Invalid repeat in {sheet_id}'

    abs_path = validate_repo_path(rel_file)
    digest = sha256_file(abs_path)
    byte_size = abs_path.stat().st_size

    with Image.open(abs_path) as im:
        assert im.mode == 'RGBA', f'Anim sheet must be RGBA: {rel_file}'
        alpha = np.array(im.getchannel('A'))
        assert int(alpha.max()) >= 250 and int(alpha.min()) == 0, f'Alpha range error on {rel_file}'
        alpha_metrics = compute_alpha_metrics(alpha)
        assert alpha_metrics['canvasEdgeMaxAlpha'] <= PROTOTYPE_EDGE_ALPHA_MAX, (
            f'Anim sheet edge alpha > {PROTOTYPE_EDGE_ALPHA_MAX}: {rel_file}'
        )
        if equal_columns:
            assert im.width % frame_count == 0, (
                f'equalColumns animSheet {rel_file} width {im.width} not divisible by frameCount {frame_count}'
            )
            col_w = im.width // frame_count
            primary = []
            for idx in range(frame_count):
                x_off = idx * col_w
                sub = alpha[:, x_off : x_off + col_w] > 128
                assert int(sub.sum()) > 100, f'Empty equalColumns cell {idx} in {rel_file}'
                ys, xs = np.where(sub)
                primary.append([x_off + int(xs.min()), int(ys.min()), x_off + int(xs.max()) + 1, int(ys.max()) + 1])
        else:
            labels_arr, _ = label(alpha > 128)
            primary = []
            small = []
            for sl in find_objects(labels_arr):
                if not sl:
                    continue
                area = int((alpha[sl] > 128).sum())
                sy, sx = sl
                box = [sx.start, sy.start, sx.stop, sy.stop]
                if area > 2000:
                    primary.append(box)
                elif include_small and area >= 15:
                    small.append(box)
            primary.sort()
            assert len(primary) == frame_count, (
                f'Expected {frame_count} primary regions in {rel_file}, got {len(primary)}: {primary}'
            )

            if include_small and small:
                # Assign detached droplets/particles to the nearest primary column without crossing midpoints
                centers = [(b[0] + b[2]) * 0.5 for b in primary]
                mids = [(centers[i] + centers[i + 1]) * 0.5 for i in range(len(centers) - 1)]
                for sb in small:
                    scx = (sb[0] + sb[2]) * 0.5
                    idx = 0
                    for m in mids:
                        if scx > m:
                            idx += 1
                    left_bound = 0 if idx == 0 else int(math.ceil(mids[idx - 1]))
                    right_bound = im.width if idx == len(primary) - 1 else int(math.floor(mids[idx]))
                    if sb[0] >= left_bound and sb[2] <= right_bound:
                        primary[idx][0] = min(primary[idx][0], sb[0])
                        primary[idx][1] = min(primary[idx][1], sb[1])
                        primary[idx][2] = max(primary[idx][2], sb[2])
                        primary[idx][3] = max(primary[idx][3], sb[3])

        px_cfg, py_cfg = float(pivot[0]), float(pivot[1])
        frames = []
        head_widths: list[int] = []
        for idx, (x0, y0, x1, y1) in enumerate(primary):
            rx0 = max(0, x0 - 4)
            ry0 = max(0, y0 - 4)
            rx1 = min(im.width, x1 + 4)
            ry1 = min(im.height, y1 + 4)
            rect = [rx0, ry0, rx1 - rx0, ry1 - ry0]
            if head_slice is not None:
                hs0, hs1 = int(head_slice[0]), int(head_slice[1])
                head = alpha[y0 + hs0 : y0 + hs1, x0:x1] > 128
                _, xs = np.where(head)
                assert len(xs) > 0, f'No head pixels found in {rel_file} frame {idx} for headSlice={head_slice}'
                anchor = (int(xs.min()) + int(xs.max())) / 2 + x0
                head_widths.append(int(xs.max()) - int(xs.min()) + 1)
                px = (anchor - rect[0]) / rect[2]
            else:
                px = px_cfg
            if anchor_mode == 'bottom':
                py = (y1 - rect[1]) / rect[3]
                foot_y = float(y1)
            else:
                py = py_cfg
                foot_y = float(rect[1] + rect[3] * py)
            frame = {
                'index': idx,
                'name': frame_names[idx],
                'rect': rect,
                'pivot': [px, py],
                'footY': foot_y,
                'coreBbox': [x0, y0, x1, y1],
            }
            assert abs(rect[1] + rect[3] * frame['pivot'][1] - frame['footY']) < 1e-6
            frames.append(frame)

        for prev, curr in zip(frames, frames[1:]):
            assert prev['rect'][0] + prev['rect'][2] <= curr['rect'][0], (
                f'Overlapping animSheet frames in {rel_file}: {prev["rect"]} vs {curr["rect"]}'
            )
        native_size = [im.width, im.height]

    if head_slice is not None:
        pixel_scale = float(head_target_px) / float(np.median(head_widths))
    elif explicit_pixel_scale is not None:
        pixel_scale = float(explicit_pixel_scale)
    else:
        pixel_scale = float(raw['displayWidth']) / float(frames[0]['rect'][2])
    assert pixel_scale > 0 and math.isfinite(pixel_scale), f'Invalid computed pixelScale for {sheet_id}: {pixel_scale}'

    out_sheet = {
        'id': sheet_id,
        'file': rel_file,
        'sourcePack': raw['sourcePack'],
        'category': raw['category'],
        'frameCount': frame_count,
        'anchorMode': anchor_mode,
        'includeSmallComponents': include_small,
        'pivot': [px_cfg, py_cfg],
        'displayWidth': raw['displayWidth'],
        'pixelScale': round(float(pixel_scale), 6),
        'tileFootprint': footprint,
        'packMaxDim': int(raw['packMaxDim']),
        'nativeSize': native_size,
        'alpha': True,
        'sha256': digest,
        'bytes': byte_size,
        'canvasEdgeMaxAlpha': alpha_metrics['canvasEdgeMaxAlpha'],
        'frames': frames,
        'anims': anims,
    }
    if equal_columns:
        out_sheet['equalColumns'] = True
    if head_slice is not None:
        out_sheet['headSlice'] = [int(head_slice[0]), int(head_slice[1])]
        out_sheet['headTargetPx'] = float(head_target_px)
    return out_sheet


def build_anim_sheets(raw_sheets: list[dict], existing_shas: set[str]) -> tuple[list[dict], set[str]]:
    built: list[dict] = []
    seen_ids: set[str] = set()
    sheet_shas: set[str] = set()
    for raw in raw_sheets:
        sid = raw['id']
        assert sid not in seen_ids, f'Duplicate animSheet id: {sid}'
        seen_ids.add(sid)
        sheet = extract_anim_sheet_frames(raw)
        assert sheet['sha256'] not in existing_shas, f'animSheet duplicates asset/clip SHA-256: {sheet["file"]}'
        assert sheet['sha256'] not in sheet_shas, f'Duplicate animSheet SHA-256: {sheet["file"]}'
        sheet_shas.add(sheet['sha256'])
        built.append(sheet)
    return built, sheet_shas


def build_clips(clips_cfg: dict, asset_shas: set[str]) -> tuple[dict, set[str]]:
    built = {'walks': {}, 'pushes': {}, 'idles': {}}
    clip_shas: set[str] = set()
    idle_sheet_cache: dict[tuple[str, int], dict] = {}

    for kind_key, kind_name in (('walks', 'walk'), ('pushes', 'push')):
        for direction in DIRECTIONS:
            cfg = clips_cfg[kind_key][direction]
            assert cfg['sourcePack'] == 'prototype_kit'
            sheet = extract_sheet_frames(
                rel_file=cfg['file'],
                count=int(cfg['count']),
                kind=kind_name,
                direction=direction,
                head_slice=cfg['headSlice'],
                head_target_px=float(cfg['headTargetPx']),
                contact_rule=cfg.get('contactRule'),
            )
            assert sheet['sha256'] not in asset_shas, f'Clip duplicates asset SHA-256: {cfg["file"]}'
            assert sheet['sha256'] not in clip_shas, f'Duplicate clip SHA-256: {cfg["file"]}'
            clip_shas.add(sheet['sha256'])
            built[kind_key][direction] = {
                'file': cfg['file'],
                'direction': direction,
                'kind': kind_name,
                'sourcePack': cfg['sourcePack'],
                'category': cfg['category'],
                'fps': int(cfg['fps']),
                'idleFrame': int(cfg['idleFrame']),
                'displayHeight': int(cfg['displayHeight']),
                'packMaxDim': int(cfg['packMaxDim']),
                **sheet,
            }

    for direction in DIRECTIONS:
        cfg = clips_cfg['idles'][direction]
        assert cfg['sourcePack'] == 'prototype_kit'
        cache_key = (cfg['file'], int(cfg['sheetCount']))
        if cache_key not in idle_sheet_cache:
            sheet = extract_sheet_frames(
                rel_file=cfg['file'],
                count=int(cfg['sheetCount']),
                kind='idle',
                direction='four',
                head_slice=cfg['headSlice'],
                head_target_px=float(cfg['headTargetPx']),
                contact_rule=None,
            )
            assert sheet['sha256'] not in asset_shas, f'Idle clip duplicates asset SHA-256: {cfg["file"]}'
            assert sheet['sha256'] not in clip_shas, f'Duplicate idle sheet SHA-256: {cfg["file"]}'
            clip_shas.add(sheet['sha256'])
            idle_sheet_cache[cache_key] = sheet
        sheet = idle_sheet_cache[cache_key]
        idx = int(cfg['sheetIndex'])
        frame = {**sheet['frames'][idx], 'index': 0}
        built['idles'][direction] = {
            'file': cfg['file'],
            'direction': direction,
            'kind': 'idle',
            'sourcePack': cfg['sourcePack'],
            'category': cfg['category'],
            'fps': int(cfg['fps']),
            'idleFrame': int(cfg['idleFrame']),
            'displayHeight': int(cfg['displayHeight']),
            'packMaxDim': int(cfg['packMaxDim']),
            'nativeSize': sheet['nativeSize'],
            'alpha': sheet['alpha'],
            'sha256': sheet['sha256'],
            'bytes': sheet['bytes'],
            'canvasEdgeMaxAlpha': sheet['canvasEdgeMaxAlpha'],
            'pixelScale': sheet['pixelScale'],
            'frames': [frame],
        }

    return built, clip_shas


def compute_push_contact_offsets(pushes: dict, cell_px: int, box_contacts: dict) -> dict[str, dict[str, float]]:
    """Algebraic cell-space equivalent of Prototypes/DungeonWalk/preview.js:763-778 with OX/OY eliminated."""
    offsets: dict[str, dict[str, float]] = {}
    for direction in ('north', 'south', 'east', 'west'):
        clip = pushes[direction]
        frame = clip['frames'][0]
        rect = frame['rect']
        scale = float(clip['pixelScale'])
        bx, by = box_contacts[direction]
        dx = (float(bx) - (frame['contact'][0] - frame['pivot'][0]) * rect[2] * scale) / float(cell_px)
        dy = (float(by) - (frame['contact'][1] - frame['pivot'][1]) * rect[3] * scale) / float(cell_px)
        assert math.isfinite(dx) and math.isfinite(dy), f'Non-finite push offset for {direction}'
        offsets[direction] = {'dx': float(dx), 'dy': float(dy)}
    return offsets


def build_combat_actions(combat_cfg: dict, asset_by_id: dict[str, dict]) -> dict:
    east_poses = combat_cfg['eastPoses']
    east_actions = combat_cfg['eastActions']
    hero_actions: dict[str, dict[str, list[dict]]] = {}

    def make_east_pose(asset_id: str) -> dict:
        entry = asset_by_id[asset_id]
        assert entry['role'] == 'combat_sheet', f'Expected combat_sheet role for {asset_id}'
        pose_cfg = east_poses[asset_id]
        rect = entry['rect']
        return {
            'id': asset_id,
            'file': entry['file'],
            'rect': rect,
            'scale': float(pose_cfg['targetWidth']) / float(rect[2]),
            'pivot': [float(pose_cfg['pivotX']), float(pose_cfg['pivotY'])],
            'packMaxDim': entry['packMaxDim'],
        }

    hero_actions['east'] = {
        'attack': [make_east_pose(aid) for aid in east_actions['attack']],
        'hurt': [make_east_pose(aid) for aid in east_actions['hurt']],
    }

    seen_regions: set[tuple[str, int, int, int, int]] = set()
    for pose in hero_actions['east']['attack'] + hero_actions['east']['hurt']:
        seen_regions.add((pose['id'], *pose['rect']))

    for direction, spec in combat_cfg['sheetAnchors'].items():
        asset_id = spec['assetId']
        entry = asset_by_id[asset_id]
        assert entry['role'] == 'combat_sheet', f'Expected combat_sheet role for {asset_id}'
        abs_path = validate_repo_path(entry['file'])
        with Image.open(abs_path) as im:
            alpha = np.asarray(im.getchannel('A'))
            components, _ = label(alpha >= 128)
            sizes = np.bincount(components.ravel())
            regions = sorted(
                (sx.start, sy.start, sx.stop, sy.stop)
                for idx, (sy, sx) in enumerate(find_objects(components), 1)
                if sizes[idx] > 2000
            )
            anchors = spec['anchors']
            assert len(regions) == len(anchors) == 5, f'Unexpected combat sheet regions for {asset_id}: {regions}'
            frames = []
            for (left, top, right, bottom), (ax, ay) in zip(regions, anchors):
                x = max(0, left - 5)
                y = max(0, top - 5)
                w = min(im.width, right + 5) - x
                h = min(im.height, bottom + 5) - y
                assert x <= ax < x + w and y <= ay < y + h, f'Foot anchor {(ax, ay)} outside {[x, y, w, h]}'
                region_key = (asset_id, x, y, w, h)
                assert region_key not in seen_regions, f'Duplicate combat region {region_key}'
                seen_regions.add(region_key)
                frames.append({
                    'id': asset_id,
                    'file': entry['file'],
                    'rect': [x, y, w, h],
                    'scale': float(spec['scale']),
                    'pivot': [(ax - x) / w, (ay - y) / h],
                    'footPx': [int(ax), int(ay)],
                    'packMaxDim': entry['packMaxDim'],
                })
            for prev, curr in zip(frames, frames[1:]):
                assert prev['rect'][0] + prev['rect'][2] < curr['rect'][0], f'Overlapping combat frames in {asset_id}'
            a0, a1 = spec['attackSlice']
            h0, h1 = spec['hurtSlice']
            hero_actions[direction] = {
                'attack': frames[a0:a1],
                'hurt': frames[h0:h1],
            }

    assert len(seen_regions) == 20, f'Expected 20 unique combat regions, got {len(seen_regions)}'
    return {'fps': combat_cfg['fps'], 'heroActions': hero_actions}


def ensure_documentation_metas(doc_dir: Path) -> list[Path]:
    created: list[Path] = []
    for p in sorted(doc_dir.iterdir()):
        if p.name.startswith('.') or p.name.endswith('.meta'):
            continue
        meta = Path(f'{p}.meta')
        if meta.exists():
            continue
        guid = uuid.uuid5(uuid.NAMESPACE_URL, 'nli-prototype/' + p.relative_to(ROOT).as_posix()).hex
        body = f'fileFormatVersion: 2\nguid: {guid}\nDefaultImporter:\n  externalObjects: {{}}\n'
        meta.write_text(body, encoding='utf-8')
        created.append(meta)
    return created


def build_catalog() -> dict:
    spec = json.loads(KIT_ASSETS_PATH.read_text(encoding='utf-8'))
    cell_px = int(spec['cellPx'])
    assert cell_px > 0

    qa: dict[str, list] = {'alphaEdgeWarnings': [], 'tileContinuity': [], 'wangContinuity': []}
    assets: list[dict] = []
    seen_ids: set[str] = set()
    seen_files: set[str] = set()
    seen_shas: dict[str, str] = {}

    for raw in spec['assets']:
        asset_id = raw['id']
        assert asset_id not in seen_ids, f'Duplicate asset id: {asset_id}'
        assert raw['file'] not in seen_files, f'Duplicate asset file path: {raw["file"]}'
        entry, digest = build_asset_entry(raw, qa)
        assert digest not in seen_shas, (
            f'Duplicate asset SHA-256 ({digest[:12]}): {asset_id} ({raw["file"]}) matches {seen_shas[digest]}'
        )
        seen_ids.add(asset_id)
        seen_files.add(raw['file'])
        seen_shas[digest] = f'{asset_id} ({raw["file"]})'
        assets.append(entry)

    asset_by_id = {entry['id']: entry for entry in assets}
    for entry in assets:
        if entry['role'] == 'autotile_sheet':
            wc = entry['wangConfig']
            assert wc['terrainA'] in asset_by_id and asset_by_id[wc['terrainA']]['role'] == 'tile', (
                f'Wang sheet {entry["id"]} references unknown terrainA tile: {wc["terrainA"]}'
            )
            assert wc['terrainB'] in asset_by_id and asset_by_id[wc['terrainB']]['role'] == 'tile', (
                f'Wang sheet {entry["id"]} references unknown terrainB tile: {wc["terrainB"]}'
            )
    clips, clip_shas = build_clips(spec['clips'], set(seen_shas))
    anim_sheets, anim_sheet_shas = build_anim_sheets(spec.get('animSheets', []), set(seen_shas) | clip_shas)
    push_offsets = compute_push_contact_offsets(clips['pushes'], cell_px, spec['pushBoxContacts'])
    combat = build_combat_actions(spec['combatPoses'], asset_by_id)

    categories: dict[str, list[str]] = {}
    for entry in assets:
        categories.setdefault(entry['category'], []).append(entry['id'])
    category_counts = {cat: len(ids) for cat, ids in categories.items()}

    source_counts = {
        'prototype_kit_assets': sum(1 for a in assets if a['sourcePack'] == 'prototype_kit'),
        'prototype_kit_clip_sheets': len(clip_shas),
        'prototype_kit_anim_sheets': len(anim_sheet_shas),
        'curated_legacy_assets': sum(1 for a in assets if a['sourcePack'] == 'curated_legacy'),
        'total_assets': len(assets),
        'total_unique_files': len(seen_shas) + len(clip_shas) + len(anim_sheet_shas),
    }

    catalog = {
        'version': spec['version'],
        'styleCode': spec['styleCode'],
        'cellPx': cell_px,
        'pixelPostprocessing': 'none',
        'sourceCounts': source_counts,
        'categoryCounts': category_counts,
        'categories': categories,
        'assets': assets,
        'clips': clips,
        'animSheets': anim_sheets,
        'pushContactOffsets': push_offsets,
        'combat': combat,
        'qa': qa,
    }

    CATALOG_PATH.write_text(json.dumps(catalog, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
    created_metas = ensure_documentation_metas(DOC_DIR)

    print(
        f'Built {CATALOG_PATH.relative_to(ROOT)}: '
        f'{source_counts["total_assets"]} assets '
        f'({source_counts["prototype_kit_assets"]} kit + {source_counts["curated_legacy_assets"]} curated legacy) + '
        f'{source_counts["prototype_kit_clip_sheets"]} clip sheets + '
        f'{source_counts["prototype_kit_anim_sheets"]} anim sheets = '
        f'{source_counts["total_unique_files"]} unique native files; '
        f'{len(qa["alphaEdgeWarnings"])} edge alpha warnings; '
        f'{len(created_metas)} .meta file(s) created.'
    )
    return catalog


if __name__ == '__main__':
    build_catalog()
