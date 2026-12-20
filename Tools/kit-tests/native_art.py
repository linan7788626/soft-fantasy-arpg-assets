"""Read-only acceptance checks: no image processing outputs are written."""
from __future__ import annotations

import hashlib
import json
import math
from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
KIT = ROOT / 'Assets/NLI_Prototype_Kit'
DOC = KIT / 'Documentation'

ALLOWED_ROLES = {'tile', 'sprite', 'autotile_sheet', 'combat_sheet', 'static_enemy_ref'}
ALLOWED_SOURCE_PACKS = {'prototype_kit', 'curated_legacy'}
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


def sha256_file(path: Path) -> str:
    """Return the hex SHA-256 digest of a file."""
    return hashlib.sha256(path.read_bytes()).hexdigest()


def verify_clip_frames(
    frames: list[dict],
    im_width: int,
    im_height: int,
    foot_key: str,
    rel_file: str,
    tol: float,
) -> float:
    """Validate frame rects, pivots, foot-anchor accuracy, and horizontal ordering."""
    max_foot_error = 0.0
    rects: list[tuple[int, int]] = []
    for f in frames:
        x, y, w, h = f['rect']
        assert 0 <= x and 0 <= y and x + w <= im_width and y + h <= im_height
        assert 0.0 <= f['pivot'][0] <= 1.0 and 0.0 <= f['pivot'][1] <= 1.0
        foot_err = abs(y + h * f['pivot'][1] - f[foot_key])
        max_foot_error = max(max_foot_error, foot_err)
        assert foot_err < tol, f'Foot-anchor error on {rel_file} frame {f["index"]}: {foot_err}'
        rects.append((x, x + w))
    assert all(left[1] <= right[0] for left, right in zip(rects, rects[1:])), rel_file
    return max_foot_error


def verify_combat_regions(
    hero_actions: dict,
    asset_by_id: dict[str, dict],
    size_key: str,
    foot_key: str,
    tol: float,
    require_combat_role: bool = False,
) -> int:
    """Validate 20 non-overlapping directional hero combat regions and south sword projection."""
    combat_regions: set[tuple[str, int, int, int, int]] = set()
    for direction, actions in hero_actions.items():
        assert len(actions['attack']) == 3 and len(actions['hurt']) == 2
        for pose in actions['attack'] + actions['hurt']:
            aid = pose['id']
            asset = asset_by_id[aid]
            if require_combat_role:
                assert asset['role'] == 'combat_sheet'
                assert pose['file'] == asset['file']
            x, y, w, h = pose['rect']
            iw, ih = asset[size_key]
            assert 0 <= x < x + w <= iw and 0 <= y < y + h <= ih
            assert pose['scale'] > 0 and all(0.0 <= p <= 1.0 for p in pose['pivot'])
            region = (aid, x, y, w, h)
            assert region not in combat_regions, (direction, region)
            combat_regions.add(region)
            if foot_key in pose:
                fx, fy = pose[foot_key]
                assert abs(x + w * pose['pivot'][0] - fx) < tol
                assert abs(y + h * pose['pivot'][1] - fy) < tol
    assert len(combat_regions) == 20
    south_impact = hero_actions['south']['attack'][1]
    assert south_impact['rect'][1] + south_impact['rect'][3] - south_impact[foot_key][1] > 35
    return len(combat_regions)


def verify_provenance_records() -> tuple[int, int]:
    """Auto-discover every Documentation/*.json with a top-level records list and verify SHA-256."""
    record_files = 0
    total_records = 0
    for doc_path in sorted(DOC.glob('*.json')):
        data = json.loads(doc_path.read_text(encoding='utf-8'))
        if not (isinstance(data, dict) and isinstance(data.get('records'), list)):
            continue
        record_files += 1
        for record in data['records']:
            delivered = KIT / record['delivered_file']
            assert delivered.is_file(), f'Missing provenance file: {delivered}'
            assert sha256_file(delivered) == record['sha256'], record['delivered_file']
            total_records += 1
    assert record_files >= 1, 'No provenance record JSON files discovered'
    return record_files, total_records


def verify_frozen_manifest() -> tuple[int, int, int]:
    """Verify frozen manifest.json integrity read-only without modifying Prototypes/DungeonWalk/."""
    manifest = json.loads((DOC / 'manifest.json').read_text(encoding='utf-8'))
    entries = (
        manifest['assets']
        + list(manifest['walks'].values())
        + list(manifest['idles'].values())
        + list(manifest['pushes'].values())
    )
    unique_files: set[str] = set()
    for entry in entries:
        path = KIT / entry['file']
        assert sha256_file(path) == entry['sha256'], path
        unique_files.add(entry['file'])
        with Image.open(path) as im:
            assert list(im.size) == entry['native_size']
            if im.mode == 'RGBA':
                a = np.array(im.getchannel('A'))
                assert a.max() >= 250 and a.min() == 0, path
                edge_max = max(int(edge.max()) for edge in (a[0], a[-1], a[:, 0], a[:, -1]))
                assert edge_max <= PROTOTYPE_EDGE_ALPHA_MAX, f'Visible contour touches canvas edge: {path}'
            if 'frames' in entry:
                verify_clip_frames(entry['frames'], im.width, im.height, 'foot_y', entry['file'], 0.001)

    pose_assets = {entry['id']: entry for entry in manifest['assets']}
    combat_count = verify_combat_regions(
        manifest['combat']['hero_actions'], pose_assets, 'native_size', 'foot_px', 0.001
    )
    return len(unique_files), len(entries), combat_count


def verify_unity_meta_hygiene() -> tuple[int, int]:
    """Ensure 0 missing and 0 orphan Unity .meta files across Assets/."""
    assets_root = ROOT / 'Assets'
    items: set[Path] = set()
    metas: set[Path] = set()
    for p in assets_root.rglob('*'):
        if p.name == '.DS_Store':
            continue
        (metas if p.name.endswith('.meta') else items).add(p)
    missing = [str(p.relative_to(ROOT)) for p in items if Path(f'{p}.meta') not in metas]
    orphan = [str(m.relative_to(ROOT)) for m in metas if Path(str(m)[:-5]) not in items]
    assert not missing, f'Missing Unity .meta files: {missing[:10]}'
    assert not orphan, f'Orphan Unity .meta files: {orphan[:10]}'
    return len(items), len(metas)


def verify_catalog_assets(catalog: dict) -> dict:
    """Validate all catalog assets: uniqueness, paths, hashes, alpha edges, and tile seam scores."""
    seen_ids: set[str] = set()
    seen_files: set[str] = set()
    seen_shas: dict[str, str] = {}
    edge_warnings: list[dict] = []
    tile_reports: list[dict] = []
    wang_reports: list[dict] = []
    kit_edge_max = 0
    legacy_edge_max = 0

    for entry in catalog['assets']:
        aid = entry['id']
        rel_file = entry['file']
        source_pack = entry['sourcePack']
        role = entry['role']

        assert aid not in seen_ids, f'Duplicate catalog asset id: {aid}'
        seen_ids.add(aid)
        assert rel_file.startswith('Assets/') and not rel_file.startswith('/'), f'Path not repo-root-relative: {rel_file}'
        assert rel_file not in seen_files, f'Duplicate catalog asset file: {rel_file}'
        seen_files.add(rel_file)
        for pattern in LEGACY_EXCLUDED_PATTERNS:
            assert pattern not in rel_file, f'Superseded legacy asset present in catalog: {rel_file}'

        assert source_pack in ALLOWED_SOURCE_PACKS, f'Invalid sourcePack for {aid}: {source_pack}'
        assert role in ALLOWED_ROLES, f'Invalid role for {aid}: {role}'

        abs_path = ROOT / rel_file
        assert abs_path.is_file(), f'Missing catalog asset file: {rel_file}'
        actual_sha = sha256_file(abs_path)
        assert entry['sha256'] == actual_sha, f'SHA-256 mismatch on {aid}: {rel_file}'
        assert actual_sha not in seen_shas, (
            f'Duplicate SHA-256 in catalog ({actual_sha[:12]}): {aid} duplicates {seen_shas[actual_sha]}'
        )
        seen_shas[actual_sha] = f'{aid} ({rel_file})'

        assert len(entry['pivot']) == 2 and all(0.0 <= p <= 1.0 for p in entry['pivot'])
        assert entry['displayWidth'] > 0 and entry['packMaxDim'] > 0
        assert len(entry['tileFootprint']) == 2 and all(v > 0 for v in entry['tileFootprint'])

        with Image.open(abs_path) as im:
            assert list(im.size) == entry['nativeSize'], f'nativeSize mismatch on {aid}'
            x, y, w, h = entry['rect']
            assert 0 <= x and 0 <= y and w > 0 and h > 0 and x + w <= im.width and y + h <= im.height, (
                f'Invalid rect on {aid}: {entry["rect"]}'
            )

            if im.mode == 'RGBA':
                assert entry['alpha'] is True
                a = np.array(im.getchannel('A'))
                assert a.max() >= 250 and a.min() == 0, f'Invalid alpha range on {aid}: {rel_file}'
                edge_max = max(int(edge.max()) for edge in (a[0], a[-1], a[:, 0], a[:, -1]))
                assert entry['canvasEdgeMaxAlpha'] == edge_max, f'canvasEdgeMaxAlpha mismatch on {aid}'
                if source_pack == 'prototype_kit':
                    kit_edge_max = max(kit_edge_max, edge_max)
                    assert edge_max <= PROTOTYPE_EDGE_ALPHA_MAX, (
                        f'Visible contour touches canvas edge ({edge_max} > {PROTOTYPE_EDGE_ALPHA_MAX}): {rel_file}'
                    )
                else:
                    legacy_edge_max = max(legacy_edge_max, edge_max)
                    if edge_max > PROTOTYPE_EDGE_ALPHA_MAX:
                        assert entry.get('alphaEdgeWarning') is True, f'Missing alphaEdgeWarning flag on {aid}'
                        edge_warnings.append({'id': aid, 'file': rel_file, 'canvasEdgeMaxAlpha': edge_max})

            if role == 'tile':
                assert isinstance(entry.get('seamlessCertified'), bool), f'Tile {aid} missing seamlessCertified'
                seamless_axis = entry.get('seamlessAxis', 'both')
                assert seamless_axis in ALLOWED_SEAMLESS_AXES, (
                    f'Tile {aid} invalid seamlessAxis: {seamless_axis!r}'
                )
                texp = entry.get('tileExport')
                assert isinstance(texp, dict) and {'out', 'width', 'height', 'quality'} <= set(texp)
                arr = np.asarray(im.convert('RGB'), dtype=np.float32)
                h_mae = float(np.mean(np.abs(arr[:, 0, :] - arr[:, -1, :])))
                v_mae = float(np.mean(np.abs(arr[0, :, :] - arr[-1, :, :])))
                score = entry['tileSeamScore']
                assert abs(score['horizontalMae'] - h_mae) < 0.01
                assert abs(score['verticalMae'] - v_mae) < 0.01
                if entry['seamlessCertified']:
                    if seamless_axis in ('both', 'horizontal'):
                        assert h_mae <= SEAMLESS_CERTIFIED_MAX_MAE, (
                            f'Seamless-certified tile {aid} ({seamless_axis}) exceeds {SEAMLESS_CERTIFIED_MAX_MAE} H MAE: '
                            f'H={h_mae:.2f}'
                        )
                    if seamless_axis in ('both', 'vertical'):
                        assert v_mae <= SEAMLESS_CERTIFIED_MAX_MAE, (
                            f'Seamless-certified tile {aid} ({seamless_axis}) exceeds {SEAMLESS_CERTIFIED_MAX_MAE} V MAE: '
                            f'V={v_mae:.2f}'
                        )
                tile_reports.append({
                    'id': aid,
                    'seamlessAxis': seamless_axis,
                    'seamlessCertified': entry['seamlessCertified'],
                    **score,
                })

            if role == 'autotile_sheet':
                assert im.mode == 'RGB', f'Wang autotile_sheet {aid} must be RGB, got {im.mode}'
                wc = entry.get('wangConfig')
                assert isinstance(wc, dict) and {'grid', 'cellPx', 'pairKey', 'terrainA', 'terrainB', 'wangSet'} <= set(wc), (
                    f'Wang autotile_sheet {aid} missing wangConfig fields'
                )
                cols, rows = int(wc['grid'][0]), int(wc['grid'][1])
                cpx = int(wc['cellPx'])
                assert cols == 4 and rows == 4 and im.size == (cols * cpx, rows * cpx), (
                    f'Wang autotile_sheet {aid} unexpected size {im.size}'
                )
                arr = np.asarray(im.convert('RGB'), dtype=np.float32)
                cells = [
                    arr[(m // 4) * cpx : (m // 4 + 1) * cpx, (m % 4) * cpx : (m % 4 + 1) * cpx]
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
                            max_h = max(max_h, float(np.mean(np.abs(cells[m1][:, -1, :] - cells[m2][:, 0, :]))))
                        if bl1 == tl2 and br1 == tr2:
                            max_v = max(max_v, float(np.mean(np.abs(cells[m1][-1, :, :] - cells[m2][0, :, :]))))
                wscore = entry.get('wangSeamScore')
                assert isinstance(wscore, dict), f'Wang autotile_sheet {aid} missing wangSeamScore'
                assert abs(wscore['maxHorizontalMae'] - max_h) < 0.01
                assert abs(wscore['maxVerticalMae'] - max_v) < 0.01
                assert max_h <= WANG_SHEET_MAX_MAE and max_v <= WANG_SHEET_MAX_MAE, (
                    f'Wang autotile_sheet {aid} exceeds {WANG_SHEET_MAX_MAE} MAE: H={max_h:.3f}, V={max_v:.3f}'
                )
                wang_reports.append({
                    'id': aid,
                    'pairKey': wc['pairKey'],
                    'wangSet': wc['wangSet'],
                    'maxHorizontalMae': round(max_h, 3),
                    'maxVerticalMae': round(max_v, 3),
                })

    return {
        'seen_files': seen_files,
        'seen_shas': seen_shas,
        'kit_edge_max': kit_edge_max,
        'legacy_edge_max': legacy_edge_max,
        'edge_warnings': edge_warnings,
        'tile_reports': tile_reports,
        'wang_reports': wang_reports,
    }


def verify_catalog_anim_sheets(catalog: dict, seen_shas: dict[str, str], clip_shas: set[str]) -> dict:
    """Validate general animated sprite sheets (P0.2 water/waterfall & P1 animated actors)."""
    anim_files: set[str] = set()
    anim_shas: set[str] = set()
    max_foot_error = 0.0
    kit_edge_max = 0

    for sheet in catalog.get('animSheets', []):
        sid = sheet['id']
        rel_file = sheet['file']
        assert rel_file.startswith('Assets/')
        abs_path = ROOT / rel_file
        assert abs_path.is_file(), f'Missing animSheet file: {rel_file}'
        actual_sha = sha256_file(abs_path)
        assert sheet['sha256'] == actual_sha, f'SHA-256 mismatch on animSheet {sid}'
        assert actual_sha not in seen_shas, f'animSheet duplicates asset SHA-256: {rel_file}'
        assert actual_sha not in clip_shas, f'animSheet duplicates clip SHA-256: {rel_file}'
        assert actual_sha not in anim_shas, f'Duplicate animSheet SHA-256: {rel_file}'
        anim_shas.add(actual_sha)
        anim_files.add(rel_file)

        with Image.open(abs_path) as im:
            assert list(im.size) == sheet['nativeSize'], f'nativeSize mismatch on animSheet {sid}'
            assert im.mode == 'RGBA', f'animSheet {sid} must be RGBA'
            a = np.array(im.getchannel('A'))
            assert a.max() >= 250 and a.min() == 0, f'Alpha range error on animSheet {sid}'
            edge_max = max(int(edge.max()) for edge in (a[0], a[-1], a[:, 0], a[:, -1]))
            assert sheet['canvasEdgeMaxAlpha'] == edge_max
            assert edge_max <= PROTOTYPE_EDGE_ALPHA_MAX, (
                f'animSheet edge alpha ({edge_max} > {PROTOTYPE_EDGE_ALPHA_MAX}): {rel_file}'
            )
            kit_edge_max = max(kit_edge_max, edge_max)
            err = verify_clip_frames(sheet['frames'], im.width, im.height, 'footY', rel_file, 1e-6)
            max_foot_error = max(max_foot_error, err)

        assert len(sheet['frames']) == int(sheet['frameCount']), f'Frame count mismatch on animSheet {sid}'
        ps = float(sheet.get('pixelScale', 0))
        assert ps > 0 and math.isfinite(ps), f'Invalid pixelScale on animSheet {sid}: {sheet.get("pixelScale")!r}'
        assert len(sheet['anims']) >= 1, f'animSheet {sid} missing anims'
        for anim in sheet['anims']:
            for fr_ref in anim['frames']:
                if isinstance(fr_ref, int):
                    assert 0 <= fr_ref < len(sheet['frames']), f'Bad frame idx {fr_ref} in {sid}.{anim["key"]}'

    return {
        'anim_files': anim_files,
        'max_foot_error': max_foot_error,
        'kit_edge_max': kit_edge_max,
    }


def verify_catalog_clips_and_offsets(catalog: dict, kit_spec: dict, seen_shas: dict[str, str]) -> dict:
    """Validate hero clips, foot-anchor zero error, and algebraic pushContactOffsets."""
    cell_px = int(catalog['cellPx'])
    clip_files: set[str] = set()
    max_foot_error = 0.0
    kit_edge_max = 0

    for group_name in ('walks', 'pushes', 'idles'):
        group = catalog['clips'][group_name]
        for direction in ('east', 'south', 'west', 'north'):
            clip = group[direction]
            rel_file = clip['file']
            assert rel_file.startswith('Assets/')
            abs_path = ROOT / rel_file
            assert abs_path.is_file(), f'Missing clip file: {rel_file}'
            actual_sha = sha256_file(abs_path)
            assert clip['sha256'] == actual_sha
            assert actual_sha not in seen_shas, f'Clip duplicates asset SHA-256: {rel_file}'
            clip_files.add(rel_file)

            with Image.open(abs_path) as im:
                assert list(im.size) == clip['nativeSize']
                assert im.mode == 'RGBA'
                a = np.array(im.getchannel('A'))
                edge_max = max(int(edge.max()) for edge in (a[0], a[-1], a[:, 0], a[:, -1]))
                assert clip['canvasEdgeMaxAlpha'] == edge_max
                assert edge_max <= PROTOTYPE_EDGE_ALPHA_MAX
                kit_edge_max = max(kit_edge_max, edge_max)
                err = verify_clip_frames(clip['frames'], im.width, im.height, 'footY', rel_file, 1e-6)
                max_foot_error = max(max_foot_error, err)

    push_offsets = catalog['pushContactOffsets']
    box_contacts = kit_spec['pushBoxContacts']
    for direction in ('north', 'south', 'east', 'west'):
        assert direction in push_offsets, f'Missing pushContactOffsets.{direction}'
        off = push_offsets[direction]
        assert math.isfinite(off['dx']) and math.isfinite(off['dy'])
        clip = catalog['clips']['pushes'][direction]
        f = clip['frames'][0]
        r = f['rect']
        scale = clip['pixelScale']
        bx, by = box_contacts[direction]
        exp_dx = (bx - (f['contact'][0] - f['pivot'][0]) * r[2] * scale) / cell_px
        exp_dy = (by - (f['contact'][1] - f['pivot'][1]) * r[3] * scale) / cell_px
        assert abs(off['dx'] - exp_dx) < 1e-6 and abs(off['dy'] - exp_dy) < 1e-6

    return {
        'clip_files': clip_files,
        'clip_shas': {
            clip['sha256']
            for g in ('walks', 'pushes', 'idles')
            for clip in catalog['clips'][g].values()
        },
        'max_foot_error': max_foot_error,
        'kit_edge_max': kit_edge_max,
    }


def verify_catalog_matches_kit_spec(catalog: dict, kit_spec: dict) -> None:
    """Cross-check sprite-catalog.json asset & clip metadata against kit-assets.json so stale catalogs fail."""
    assert catalog.get('version') == kit_spec.get('version'), (
        f'Catalog version mismatch: {catalog.get("version")} != {kit_spec.get("version")}'
    )
    assert catalog.get('styleCode') == kit_spec.get('styleCode'), (
        f'Catalog styleCode mismatch: {catalog.get("styleCode")} != {kit_spec.get("styleCode")}'
    )
    assert int(catalog['cellPx']) == int(kit_spec['cellPx']) > 0

    raw_assets = kit_spec['assets']
    cat_assets = catalog['assets']
    assert [a['id'] for a in cat_assets] == [a['id'] for a in raw_assets], (
        'sprite-catalog.json assets list out of sync with kit-assets.json'
    )
    for raw, entry in zip(raw_assets, cat_assets):
        aid = raw['id']
        for field in ('id', 'file', 'sourcePack', 'category', 'role', 'displayWidth', 'tileFootprint'):
            assert entry.get(field) == raw.get(field), (
                f'Stale {field} for {aid}: catalog={entry.get(field)!r} vs kit-assets={raw.get(field)!r}'
            )
        assert [float(v) for v in entry['pivot']] == [float(v) for v in raw['pivot']], (
            f'Stale pivot for {aid}: catalog={entry["pivot"]!r} vs kit-assets={raw["pivot"]!r}'
        )
        assert int(entry['packMaxDim']) == int(raw['packMaxDim']), (
            f'Stale packMaxDim for {aid}: catalog={entry["packMaxDim"]!r} vs kit-assets={raw["packMaxDim"]!r}'
        )
        assert entry.get('rectDivisor') == raw.get('rectDivisor'), (
            f'Stale rectDivisor for {aid}: catalog={entry.get("rectDivisor")!r} vs kit-assets={raw.get("rectDivisor")!r}'
        )
        if raw['role'] == 'tile':
            assert entry.get('seamlessAxis', 'both') == raw.get('seamlessAxis', 'both'), (
                f'Stale seamlessAxis for tile {aid}: {entry.get("seamlessAxis")!r} vs {raw.get("seamlessAxis")!r}'
            )
            assert entry.get('seamlessCertified') == raw.get('seamlessCertified'), (
                f'Stale seamlessCertified for tile {aid}: {entry.get("seamlessCertified")!r} vs {raw.get("seamlessCertified")!r}'
            )
            assert entry.get('tileExport') == raw.get('tileExport'), (
                f'Stale tileExport for tile {aid}: {entry.get("tileExport")!r} vs {raw.get("tileExport")!r}'
            )

    for group_name in ('walks', 'pushes', 'idles'):
        raw_group = kit_spec['clips'][group_name]
        cat_group = catalog['clips'][group_name]
        for direction in ('east', 'south', 'west', 'north'):
            raw_clip = raw_group[direction]
            cat_clip = cat_group[direction]
            for field in ('file', 'sourcePack', 'category'):
                assert cat_clip.get(field) == raw_clip.get(field), (
                    f'Stale clip {group_name}.{direction}.{field}: {cat_clip.get(field)!r} vs {raw_clip.get(field)!r}'
                )
            for int_field in ('fps', 'idleFrame', 'displayHeight', 'packMaxDim'):
                assert int(cat_clip[int_field]) == int(raw_clip[int_field]), (
                    f'Stale clip {group_name}.{direction}.{int_field}: {cat_clip[int_field]!r} vs {raw_clip[int_field]!r}'
                )
            expected_len = 1 if group_name == 'idles' else int(raw_clip['count'])
            assert len(cat_clip['frames']) == expected_len, (
                f'Stale frame count for {group_name}.{direction}: {len(cat_clip["frames"])} != {expected_len}'
            )

    assert catalog['combat']['fps'] == kit_spec['combatPoses']['fps'], (
        f'Stale combat.fps: {catalog["combat"]["fps"]!r} vs {kit_spec["combatPoses"]["fps"]!r}'
    )

    raw_anim_sheets = kit_spec.get('animSheets', [])
    cat_anim_sheets = catalog.get('animSheets', [])
    assert [s['id'] for s in cat_anim_sheets] == [s['id'] for s in raw_anim_sheets], (
        'sprite-catalog.json animSheets list out of sync with kit-assets.json'
    )
    for raw_s, cat_s in zip(raw_anim_sheets, cat_anim_sheets):
        sid = raw_s['id']
        for field in ('id', 'file', 'sourcePack', 'category', 'displayWidth', 'tileFootprint', 'anims'):
            assert cat_s.get(field) == raw_s.get(field), (
                f'Stale animSheet {sid}.{field}: {cat_s.get(field)!r} vs {raw_s.get(field)!r}'
            )
        assert int(cat_s['frameCount']) == int(raw_s['frameCount']) == len(cat_s['frames'])
        assert int(cat_s['packMaxDim']) == int(raw_s['packMaxDim'])
        if 'headSlice' in raw_s:
            assert cat_s.get('headSlice') == raw_s['headSlice'], (
                f'Stale animSheet {sid}.headSlice: {cat_s.get("headSlice")!r} vs {raw_s["headSlice"]!r}'
            )
            assert float(cat_s.get('headTargetPx', 0)) == float(raw_s['headTargetPx']), (
                f'Stale animSheet {sid}.headTargetPx: {cat_s.get("headTargetPx")!r} vs {raw_s["headTargetPx"]!r}'
            )
        if 'pixelScale' in raw_s:
            assert abs(float(cat_s['pixelScale']) - float(raw_s['pixelScale'])) < 1e-5, (
                f'Stale animSheet {sid}.pixelScale: {cat_s.get("pixelScale")!r} vs {raw_s["pixelScale"]!r}'
            )


def verify_sprite_catalog() -> dict:
    """Validate kit-assets.json, sprite-catalog.json, .meta pairs, clips, combat, and counts."""
    kit_assets_path = DOC / 'kit-assets.json'
    catalog_path = DOC / 'sprite-catalog.json'
    assert kit_assets_path.is_file(), f'Missing {kit_assets_path}'
    assert catalog_path.is_file(), f'Missing {catalog_path}'
    assert Path(f'{kit_assets_path}.meta').is_file(), 'Missing kit-assets.json.meta'
    assert Path(f'{catalog_path}.meta').is_file(), 'Missing sprite-catalog.json.meta'

    kit_spec = json.loads(kit_assets_path.read_text(encoding='utf-8'))
    catalog = json.loads(catalog_path.read_text(encoding='utf-8'))
    verify_catalog_matches_kit_spec(catalog, kit_spec)

    asset_res = verify_catalog_assets(catalog)
    clip_res = verify_catalog_clips_and_offsets(catalog, kit_spec, asset_res['seen_shas'])
    anim_res = verify_catalog_anim_sheets(catalog, asset_res['seen_shas'], clip_res['clip_shas'])

    asset_by_id = {entry['id']: entry for entry in catalog['assets']}
    combat_count = verify_combat_regions(
        catalog['combat']['heroActions'], asset_by_id, 'nativeSize', 'footPx', 1e-6, require_combat_role=True
    )

    computed_counts: dict[str, int] = {}
    for entry in catalog['assets']:
        computed_counts[entry['category']] = computed_counts.get(entry['category'], 0) + 1
    assert catalog['categoryCounts'] == computed_counts
    assert catalog['sourceCounts']['total_assets'] == len(catalog['assets'])
    expected_unique = len(asset_res['seen_files']) + len(clip_res['clip_files']) + len(anim_res['anim_files'])
    assert catalog['sourceCounts']['total_unique_files'] == expected_unique

    return {
        'kit_assets': sum(1 for a in catalog['assets'] if a['sourcePack'] == 'prototype_kit'),
        'legacy_assets': sum(1 for a in catalog['assets'] if a['sourcePack'] == 'curated_legacy'),
        'clip_files': len(clip_res['clip_files']),
        'anim_files': len(anim_res['anim_files']),
        'unique_files': expected_unique,
        'combat_regions': combat_count,
        'max_foot_error_px': max(clip_res['max_foot_error'], anim_res['max_foot_error']),
        'kit_edge_max': max(asset_res['kit_edge_max'], clip_res['kit_edge_max'], anim_res['kit_edge_max']),
        'legacy_edge_max': asset_res['legacy_edge_max'],
        'edge_warnings': asset_res['edge_warnings'],
        'tile_reports': asset_res['tile_reports'],
        'wang_reports': asset_res['wang_reports'],
    }


def main() -> None:
    prov_files, prov_records = verify_provenance_records()
    m_images, m_entries, m_combat = verify_frozen_manifest()
    meta_items, meta_files = verify_unity_meta_hygiene()
    cat_summary = verify_sprite_catalog()

    print(f'Provenance: {prov_records} records verified across {prov_files} auto-discovered JSON files.')
    print(
        f'Frozen manifest: {m_images} native images, {m_entries} module/clip entries '
        f'and {m_combat} combat regions verified without changing PNG bytes.'
    )
    print(
        f'Unified sprite-catalog.json: {cat_summary["kit_assets"]} kit + {cat_summary["legacy_assets"]} curated legacy assets '
        f'+ {cat_summary["clip_files"]} clip sheets + {cat_summary["anim_files"]} anim sheets = '
        f'{cat_summary["unique_files"]} unique files; '
        f'{cat_summary["combat_regions"]} combat regions; foot_anchor_error={round(cat_summary["max_foot_error_px"], 9)}; '
        f'pushContactOffsets=finite(4/4).'
    )
    print(
        f'Alpha-edge QA: prototype_kit max_edge_alpha={cat_summary["kit_edge_max"]} (limit <= {PROTOTYPE_EDGE_ALPHA_MAX}), '
        f'curated_legacy max_edge_alpha={cat_summary["legacy_edge_max"]}, '
        f'non-fatal curated_legacy warnings={len(cat_summary["edge_warnings"])}.'
    )
    for w in cat_summary['edge_warnings']:
        print(f'  [WARN] curated_legacy edge alpha {w["canvasEdgeMaxAlpha"]} > {PROTOTYPE_EDGE_ALPHA_MAX}: {w["id"]} ({w["file"]})')
    print('Seamless tile-continuity report (RGB 0..255 wrap-edge MAE / RMSE):')
    for t in cat_summary['tile_reports']:
        axis = t.get('seamlessAxis', 'both')
        cert = f'CERTIFIED:{axis}' if t['seamlessCertified'] else f'UNCERTIFIED:{axis}'
        print(
            f'  - {t["id"]:12s} [{cert:20s}]: '
            f'H_MAE={t["horizontalMae"]:6.3f} V_MAE={t["verticalMae"]:6.3f} '
            f'(H_RMSE={t["horizontalRmse"]:6.3f}, V_RMSE={t["verticalRmse"]:6.3f})'
        )
    if cat_summary.get('wang_reports'):
        print(f'Wang corner autotile continuity ({len(cat_summary["wang_reports"])} certified 4x4 sheets, limit <= {WANG_SHEET_MAX_MAE}):')
        for w in cat_summary['wang_reports']:
            print(
                f'  - {w["id"]:26s} [{w["wangSet"]:18s}]: '
                f'H_MAE={w["maxHorizontalMae"]:5.3f} V_MAE={w["maxVerticalMae"]:5.3f}'
            )
    print(f'Unity .meta hygiene: {meta_items} Assets items, {meta_files} .meta files, 0 missing, 0 orphan.')


if __name__ == '__main__':
    main()
