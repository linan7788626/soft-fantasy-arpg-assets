#!/usr/bin/env python3
"""Deterministic unified offline catalog builder (`preview.html`, < 200 KB, zero base64 blobs).

Reads `Assets/NLI_Prototype_Kit/Documentation/sprite-catalog.json` (read-only) and builds
a self-contained HTML/CSS/JS asset browser using relative paths (`./Assets/...` in the repo,
or remapped paths when invoked by `Tools/build_release_zip.py`) with:
- Category & source filters + instant search
- Dark / Parchment / Checkerboard / Meadow Grass / Dungeon Stone backdrop switcher
- Calibrated pivot crosshair overlay toggle
- 3x3 seamless tile wrap preview & 4x4 Wang corner autotile badges
- Interactive HTML5 <canvas> requestAnimationFrame animation player for all 9 hero clip
  sheets and 48 animated sheets
"""
from __future__ import annotations

import argparse
import html
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CATALOG_PATH = ROOT / 'Assets/NLI_Prototype_Kit/Documentation/sprite-catalog.json'
DEFAULT_OUT = ROOT / 'preview.html'


def build_catalog_payload(catalog: dict, path_map: dict[str, str] | None = None) -> dict:
    """Distill sprite-catalog.json into a compact JSON payload for offline preview.html."""

    def resolve_path(rel_file: str) -> str:
        if path_map and rel_file in path_map:
            return path_map[rel_file]
        return './' + rel_file.lstrip('./')

    entries: list[dict] = []

    for asset in catalog.get('assets', []):
        item: dict = {
            'id': asset['id'],
            'kind': 'asset',
            'cat': asset['category'],
            'role': asset['role'],
            'src': asset.get('sourcePack', 'prototype_kit'),
            'url': resolve_path(asset['file']),
            'file': asset['file'],
            'w': int(asset['nativeSize'][0]),
            'h': int(asset['nativeSize'][1]),
            'dw': int(asset.get('displayWidth', 64)),
            'fp': asset.get('tileFootprint', [1, 1]),
            'piv': [round(float(asset['pivot'][0]), 3), round(float(asset['pivot'][1]), 3)],
            'rect': asset.get('rect'),
        }
        if asset.get('seamlessCertified'):
            item['seam'] = {
                'axis': asset.get('seamlessAxis', 'both'),
                'h': round(float(asset.get('tileSeamScore', {}).get('horizontalMae', 0.0)), 2),
                'v': round(float(asset.get('tileSeamScore', {}).get('verticalMae', 0.0)), 2),
            }
        if asset.get('role') == 'autotile_sheet' and isinstance(asset.get('wangConfig'), dict):
            wc = asset['wangConfig']
            ws = asset.get('wangSeamScore', {})
            item['wang'] = {
                'set': wc.get('wangSet', ''),
                'pair': f"{wc.get('terrainA', '')} <-> {wc.get('terrainB', '')}",
                'h': round(float(ws.get('horizontalMae', 0.0)), 3),
                'v': round(float(ws.get('verticalMae', 0.0)), 3),
            }
        entries.append(item)

    clips = catalog.get('clips', {})
    for group_key, label in (('walks', 'Hero Walk'), ('pushes', 'Hero Push'), ('idles', 'Hero Idle')):
        for direction, clip in clips.get(group_key, {}).items():
            frames = [
                {
                    'r': [int(v) for v in fr['rect']],
                    'p': [round(float(fr['pivot'][0]), 3), round(float(fr['pivot'][1]), 3)],
                }
                for fr in clip.get('frames', [])
            ]
            clip_id = f'clip_hero_{group_key[:-1] if group_key.endswith("s") else group_key}_{direction}'
            anim_key = f'hero-{group_key[:-1] if group_key != "pushes" else "push"}-{direction}'
            entries.append({
                'id': clip_id,
                'label': f'{label} ({direction.title()})',
                'kind': 'anim',
                'cat': 'anim_sheets',
                'origCat': 'characters',
                'role': 'hero_clip',
                'src': 'prototype_kit',
                'url': resolve_path(clip['file']),
                'file': clip['file'],
                'w': int(clip['nativeSize'][0]),
                'h': int(clip['nativeSize'][1]),
                'dw': int(clip.get('displayHeight', 80)),
                'fp': [1, 1],
                'piv': [0.5, 0.92],
                'frames': frames,
                'anims': [{'k': anim_key, 'f': list(range(len(frames))), 'fps': int(clip.get('fps', 8))}],
            })

    for sheet in catalog.get('animSheets', []):
        idx_to_pos = {int(fr['index']): pos for pos, fr in enumerate(sheet.get('frames', []))}
        name_to_pos = {fr['name']: pos for pos, fr in enumerate(sheet.get('frames', []))}
        frames = [
            {
                'r': [int(v) for v in fr['rect']],
                'p': [round(float(fr['pivot'][0]), 3), round(float(fr['pivot'][1]), 3)],
            }
            for fr in sheet.get('frames', [])
        ]
        anims_out = []
        for a in sheet.get('anims', []):
            seq = []
            for ref in a.get('frames', []):
                if isinstance(ref, int) and ref in idx_to_pos:
                    seq.append(idx_to_pos[ref])
                elif str(ref) in name_to_pos:
                    seq.append(name_to_pos[str(ref)])
            if seq:
                anims_out.append({'k': a['key'], 'f': seq, 'fps': float(a.get('frameRate', 8))})
        entries.append({
            'id': sheet['id'],
            'kind': 'anim',
            'cat': 'anim_sheets',
            'origCat': sheet.get('category', 'characters'),
            'role': 'anim_sheet',
            'src': sheet.get('sourcePack', 'prototype_kit'),
            'url': resolve_path(sheet['file']),
            'file': sheet['file'],
            'w': int(sheet['nativeSize'][0]),
            'h': int(sheet['nativeSize'][1]),
            'dw': int(sheet.get('displayWidth', 64)),
            'fp': sheet.get('tileFootprint', [1, 1]),
            'piv': [round(float(sheet['pivot'][0]), 3), round(float(sheet['pivot'][1]), 3)],
            'frames': frames,
            'anims': anims_out,
        })

    unique_files = set()
    for a in catalog.get('assets', []):
        unique_files.add(a['file'])
    for grp in catalog.get('clips', {}).values():
        for cl in grp.values():
            unique_files.add(cl['file'])
    for sh in catalog.get('animSheets', []):
        unique_files.add(sh['file'])

    grass_file = next((a['file'] for a in catalog['assets'] if a['id'] == 'floor_grass'), '')
    stone_file = next((a['file'] for a in catalog['assets'] if a['id'] == 'floor'), '')

    tile_count = sum(1 for a in catalog['assets'] if a['role'] == 'tile')
    wang_count = sum(1 for a in catalog['assets'] if a['role'] == 'autotile_sheet')
    clip_count = sum(len(grp) for grp in catalog.get('clips', {}).values())

    return {
        'version': catalog.get('version', '1.0.0-curated-diorama-pack'),
        'styleCode': catalog.get('styleCode', 'NL-ARPG-SOFT-766DF2B7'),
        'cellPx': int(catalog.get('cellPx', 64)),
        'stats': {
            'uniqueFiles': len(unique_files),
            'assets': len(catalog.get('assets', [])),
            'kitAssets': int(catalog.get('sourceCounts', {}).get('prototype_kit', 0)),
            'legacyAssets': int(catalog.get('sourceCounts', {}).get('curated_legacy', 0)),
            'clips': clip_count,
            'animSheets': len(catalog.get('animSheets', [])),
            'seamlessTiles': tile_count,
            'wangSheets': wang_count,
        },
        'backdrops': {
            'grass': resolve_path(grass_file) if grass_file else '',
            'stone': resolve_path(stone_file) if stone_file else '',
        },
        'entries': entries,
    }


def render_catalog_html(catalog: dict, path_map: dict[str, str] | None = None) -> str:
    """Render deterministic standalone offline preview.html string (< 200 KB, zero base64 blobs)."""
    payload = build_catalog_payload(catalog, path_map=path_map)
    payload_json = json.dumps(payload, ensure_ascii=False, separators=(',', ':')).replace('</', '<\\/')
    ver = html.escape(payload['version'])
    style = html.escape(payload['styleCode'])
    st = payload['stats']
    grass_url = html.escape(payload['backdrops']['grass'])
    stone_url = html.escape(payload['backdrops']['stone'])

    return f'''<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="description" content="Offline catalog for NLI Soft Fantasy ARPG v{ver} — {st['uniqueFiles']} curated toy-diorama sprites, tiles, Wang autotiles & animated sheets.">
<title>NLI Soft Fantasy ARPG · Unified Asset Catalog ({ver})</title>
<style>
:root{{
  --bg:#120e0a;--panel:#1c1610;--panel2:#251d15;--line:rgba(238,214,170,.12);--line2:rgba(238,214,170,.24);
  --text:#f3ebd9;--muted:#b7a58c;--faint:#8a7b66;--gold:#e8b04b;--gold2:#f7d58b;--gold-dim:rgba(232,176,75,.15);
  --teal:#57c2b0;--rose:#e27a66;--stage:#221b14;
  --serif:"Iowan Old Style","Palatino Linotype",Georgia,serif;
  --sans:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;
  --mono:ui-monospace,"SF Mono",Menlo,Consolas,monospace;
}}
*{{box-sizing:border-box}}
html{{color-scheme:dark}}
body{{margin:0;background:var(--bg);color:var(--text);font-family:var(--sans);line-height:1.45;-webkit-font-smoothing:antialiased}}
button,input,select{{font:inherit;color:inherit}}
body.bg-dark .stage{{background:#221b14}}
body.bg-light .stage{{background:#f2e9d8}}
body.bg-checker .stage{{background:repeating-conic-gradient(#c6c0b6 0 25%,#eeeae2 0 50%) 0 0/16px 16px}}
body.bg-grass .stage{{background:url("{grass_url}") center/96px 96px repeat}}
body.bg-stone .stage{{background:url("{stone_url}") center/96px 96px repeat}}
.hero{{border-bottom:1px solid var(--line);background:radial-gradient(960px 420px at 88% -10%,rgba(232,176,75,.16),transparent 62%),linear-gradient(180deg,#1d160f,#120e0a)}}
.wrap{{max-width:1480px;margin:0 auto;padding:28px 24px}}
.kicker{{font-size:11px;font-weight:700;letter-spacing:.2em;text-transform:uppercase;color:var(--gold)}}
h1{{font-family:var(--serif);font-size:clamp(26px,4vw,44px);margin:6px 0 8px;line-height:1.08}}
.ver{{display:inline-block;vertical-align:middle;margin-left:10px;padding:3px 10px;border-radius:999px;border:1px solid rgba(232,176,75,.45);background:var(--gold-dim);color:var(--gold2);font-family:var(--mono);font-size:12px}}
.lede{{margin:0;max-width:780px;color:var(--muted);font-size:14.5px}}
.stats{{display:flex;flex-wrap:wrap;gap:14px 32px;margin:20px 0 0;padding:14px 0 0;border-top:1px solid var(--line);list-style:none}}
.stats strong{{display:block;font-family:var(--serif);font-size:22px;color:var(--gold2);line-height:1.1}}
.stats span{{font-size:11px;letter-spacing:.12em;text-transform:uppercase;color:var(--faint)}}
.toolbar{{position:sticky;top:0;z-index:30;background:rgba(18,14,10,.92);backdrop-filter:blur(10px);border-bottom:1px solid var(--line)}}
.tb{{max-width:1480px;margin:0 auto;padding:12px 24px;display:flex;flex-direction:column;gap:10px}}
.row{{display:flex;flex-wrap:wrap;gap:10px;align-items:center}}
.search{{flex:1 1 260px;padding:9px 13px;border-radius:9px;border:1px solid var(--line2);background:var(--panel2);font-size:14px}}
.search:focus{{outline:none;border-color:var(--gold)}}
.seg{{display:inline-flex;border:1px solid var(--line2);border-radius:9px;overflow:hidden;background:var(--panel2)}}
.seg button{{border:0;background:transparent;padding:8px 11px;font-size:12.5px;color:var(--muted);cursor:pointer}}
.seg button+button{{border-left:1px solid var(--line)}}
.seg button.on{{background:var(--gold-dim);color:var(--gold2)}}
.toggle{{border:1px solid var(--line2);background:var(--panel2);border-radius:9px;padding:8px 12px;font-size:12.5px;color:var(--muted);cursor:pointer}}
.toggle.on{{border-color:var(--gold);background:var(--gold-dim);color:var(--gold2)}}
.chips{{display:flex;flex-wrap:wrap;gap:7px;align-items:center}}
.chip{{padding:6px 12px;border-radius:999px;border:1px solid var(--line2);background:transparent;color:var(--muted);font-size:12.5px;cursor:pointer}}
.chip.on{{border-color:var(--gold);background:var(--gold-dim);color:var(--gold2)}}
.count{{margin-left:auto;font-family:var(--mono);font-size:12px;color:var(--faint)}}
.grid{{display:grid;grid-template-columns:repeat(auto-fill,minmax(196px,1fr));gap:14px}}
.card{{border:1px solid var(--line);border-radius:12px;overflow:hidden;background:var(--panel);cursor:pointer;transition:transform .14s,border-color .14s;display:flex;flex-direction:column}}
.card:hover{{transform:translateY(-2px);border-color:rgba(232,176,75,.55)}}
.stage{{position:relative;height:156px;display:flex;align-items:center;justify-content:center;overflow:hidden}}
.stage img,.stage canvas{{max-width:86%;max-height:86%;object-fit:contain;image-rendering:auto;display:block}}
.stage.tile-wrap{{background-size:64px 64px!important;background-repeat:repeat!important;background-position:center!important}}
.stage.tile-wrap img{{display:none}}
.piv-mark{{display:none;position:absolute;inset:0;pointer-events:none}}
body.show-piv .piv-mark{{display:block}}
.piv-dot{{position:absolute;width:10px;height:10px;border-radius:50%;border:2px solid #ff5d5d;background:rgba(255,255,255,.85);transform:translate(-50%,-50%);box-shadow:0 0 6px #000}}
.piv-h{{position:absolute;left:0;right:0;height:1px;background:rgba(255,93,93,.55)}}
.piv-v{{position:absolute;top:0;bottom:0;width:1px;background:rgba(255,93,93,.55)}}
.badges{{position:absolute;top:7px;left:7px;right:7px;display:flex;gap:5px;flex-wrap:wrap;pointer-events:none}}
.bdg{{font-family:var(--mono);font-size:10px;padding:2px 6px;border-radius:5px;background:rgba(15,11,8,.84);border:1px solid var(--line2);color:var(--gold2)}}
.bdg.teal{{color:#8ef0df;border-color:rgba(87,194,176,.45)}}
.bdg.rose{{color:#ffb2a1;border-color:rgba(226,122,102,.45)}}
.meta{{padding:10px 11px;display:flex;flex-direction:column;gap:3px;border-top:1px solid var(--line)}}
.name{{font-family:var(--mono);font-size:12px;color:var(--text);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}}
.sub{{font-size:11px;color:var(--muted);display:flex;justify-content:space-between;gap:8px}}
.empty{{padding:48px 16px;text-align:center;color:var(--muted)}}
dialog{{border:1px solid var(--line2);border-radius:14px;background:var(--panel);color:var(--text);max-width:760px;width:calc(100vw - 32px);padding:0;box-shadow:0 24px 64px rgba(0,0,0,.7)}}
dialog::backdrop{{background:rgba(8,6,4,.76);backdrop-filter:blur(4px)}}
.m-head{{display:flex;justify-content:space-between;align-items:center;padding:14px 18px;border-bottom:1px solid var(--line)}}
.m-head h2{{margin:0;font-family:var(--mono);font-size:15px;color:var(--gold2)}}
.m-close{{border:1px solid var(--line2);background:var(--panel2);border-radius:8px;padding:5px 10px;cursor:pointer}}
.m-stage{{height:340px;position:relative;display:flex;align-items:center;justify-content:center;overflow:hidden}}
.m-stage img,.m-stage canvas{{max-width:90%;max-height:90%;object-fit:contain}}
.m-ctrl{{display:flex;flex-wrap:wrap;gap:10px;align-items:center;padding:12px 18px;border-top:1px solid var(--line);background:var(--panel2)}}
.m-ctrl select,.m-ctrl button{{padding:6px 10px;border-radius:8px;border:1px solid var(--line2);background:var(--panel);cursor:pointer;font-size:12.5px}}
.m-info{{padding:14px 18px;font-family:var(--mono);font-size:12px;color:var(--muted);display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:6px 14px}}
.m-info b{{color:var(--text)}}
footer{{max-width:1480px;margin:20px auto 40px;padding:16px 24px;border-top:1px solid var(--line);font-size:12px;color:var(--faint);display:flex;justify-content:space-between;flex-wrap:wrap;gap:10px}}
</style>
</head>
<body class="bg-dark">
<header class="hero">
  <div class="wrap">
    <div class="kicker">NLI Soft Fantasy ARPG · Style Lock {style} · 64px Toy-Diorama Grid</div>
    <h1>Unified Offline Asset Catalog <span class="ver">v{ver}</span></h1>
    <p class="lede">Browse all curated sprites, 17 certified seamless tiles, 6 deterministic 4×4 Wang corner autotile sheets, 9 Hero directional clip sheets, and 48 multi-frame animated actor/VFX sheets directly from disk with zero server required.</p>
    <ul class="stats">
      <li><strong>{st['uniqueFiles']}</strong><span>Unique Native Files</span></li>
      <li><strong>{st['assets']}</strong><span>Catalog Assets ({st['kitAssets']} kit · {st['legacyAssets']} legacy)</span></li>
      <li><strong>{st['clips'] + st['animSheets']}</strong><span>Animated Sheets ({st['clips']} clips · {st['animSheets']} sheets)</span></li>
      <li><strong>{st['seamlessTiles']}</strong><span>Certified Seamless Tiles</span></li>
      <li><strong>{st['wangSheets']}</strong><span>4×4 Wang Autotiles</span></li>
    </ul>
  </div>
</header>

<section class="toolbar">
  <div class="tb">
    <div class="row">
      <input id="q" class="search" type="search" placeholder="Search id, file, category, or animation key (e.g. hero, sanctum, portrait, wang, mage)...">
      <div class="seg" id="src-seg" role="group" aria-label="Source filter">
        <button data-src="all" class="on">All</button>
        <button data-src="prototype_kit">Curated Kit</button>
        <button data-src="curated_legacy">Curated Legacy</button>
      </div>
      <div class="seg" id="bg-seg" role="group" aria-label="Backdrop">
        <button data-bg="bg-dark" class="on">Dark</button>
        <button data-bg="bg-light">Parchment</button>
        <button data-bg="bg-checker">Checker</button>
        <button data-bg="bg-grass">Grass</button>
        <button data-bg="bg-stone">Stone</button>
      </div>
      <button id="piv-btn" class="toggle">Pivot Crosshair</button>
      <button id="wrap-btn" class="toggle">3×3 Tile Wrap</button>
    </div>
    <div class="chips" id="chips"></div>
  </div>
</section>

<main class="wrap">
  <div id="grid" class="grid"></div>
  <div id="empty" class="empty" hidden>No matching assets. Clear the search box or switch category.</div>
</main>

<dialog id="modal">
  <div class="m-head">
    <h2 id="m-title">Asset</h2>
    <button class="m-close" id="m-close">Close [Esc]</button>
  </div>
  <div id="m-stage" class="stage m-stage"></div>
  <div id="m-ctrl" class="m-ctrl" hidden>
    <label>Clip: <select id="m-anim"></select></label>
    <button id="m-play">Pause</button>
    <button id="m-step">Step Frame</button>
    <label>FPS: <input id="m-fps" type="range" min="2" max="18" step="1" value="8"> <span id="m-fps-val">8</span></label>
    <span id="m-frame-lbl" style="margin-left:auto;font-family:var(--mono);font-size:12px"></span>
  </div>
  <div id="m-info" class="m-info"></div>
</dialog>

<footer>
  <span>Generated deterministically by Tools/build_offline_catalog.py from sprite-catalog.json · pixelPostprocessing: none</span>
  <span>Works offline via file:// (zero base64 blobs, relative asset paths)</span>
</footer>

<script id="catalog-data" type="application/json">{payload_json}</script>
<script>
const DATA = JSON.parse(document.getElementById('catalog-data').textContent);
const CAT_ORDER = ['all','characters','enemies','tiles','buildings','nature','props','items','ui','vfx','anim_sheets'];
const CAT_LABELS = {{
  all:'All',characters:'Characters',enemies:'Enemies',tiles:'Tiles & Wang',buildings:'Buildings',
  nature:'Nature',props:'Props',items:'Items',ui:'UI & Portraits',vfx:'VFX',anim_sheets:'Anim Sheets'
}};

const state = {{cat:'all',src:'all',q:'',wrap:false}};
const grid = document.getElementById('grid');
const empty = document.getElementById('empty');
const chipsEl = document.getElementById('chips');
const modal = document.getElementById('modal');
const mStage = document.getElementById('m-stage');
const mTitle = document.getElementById('m-title');
const mCtrl = document.getElementById('m-ctrl');
const mAnim = document.getElementById('m-anim');
const mPlay = document.getElementById('m-play');
const mStep = document.getElementById('m-step');
const mFps = document.getElementById('m-fps');
const mFpsVal = document.getElementById('m-fps-val');
const mFrameLbl = document.getElementById('m-frame-lbl');
const mInfo = document.getElementById('m-info');

let rafId = 0;
let player = null;

function matches(e) {{
  if (state.cat !== 'all' && e.cat !== state.cat) return false;
  if (state.src !== 'all' && e.src !== state.src) return false;
  if (state.q) {{
    const needle = state.q.toLowerCase();
    const animKeys = (e.anims || []).map(a => a.k).join(' ');
    const hay = `${{e.id}} ${{e.label || ''}} ${{e.file}} ${{e.cat}} ${{e.origCat || ''}} ${{e.role}} ${{animKeys}}`.toLowerCase();
    if (!hay.includes(needle)) return false;
  }}
  return true;
}}

function renderChips() {{
  const counts = {{all: 0}};
  for (const e of DATA.entries) {{
    if (state.src !== 'all' && e.src !== state.src) continue;
    counts.all++;
    counts[e.cat] = (counts[e.cat] || 0) + 1;
  }}
  chipsEl.innerHTML = '';
  for (const c of CAT_ORDER) {{
    if (c !== 'all' && !counts[c]) continue;
    const b = document.createElement('button');
    b.className = 'chip' + (state.cat === c ? ' on' : '');
    b.textContent = `${{CAT_LABELS[c] || c}} (${{counts[c] || 0}})`;
    b.onclick = () => {{ state.cat = c; renderChips(); renderGrid(); }};
    chipsEl.appendChild(b);
  }}
  const cnt = document.createElement('span');
  cnt.className = 'count';
  cnt.id = 'vis-count';
  chipsEl.appendChild(cnt);
}}

function makePivotOverlay(piv) {{
  const d = document.createElement('div');
  d.className = 'piv-mark';
  const px = (piv[0] * 100).toFixed(1) + '%';
  const py = (piv[1] * 100).toFixed(1) + '%';
  d.innerHTML = `<div class="piv-h" style="top:${{py}}"></div><div class="piv-v" style="left:${{px}}"></div><div class="piv-dot" style="left:${{px}};top:${{py}}"></div>`;
  return d;
}}

function renderGrid() {{
  const list = DATA.entries.filter(matches);
  const vis = document.getElementById('vis-count');
  if (vis) vis.textContent = `${{list.length}} / ${{DATA.entries.length}} shown`;
  grid.innerHTML = '';
  empty.hidden = list.length > 0;
  const frag = document.createDocumentFragment();
  for (const e of list) {{
    const card = document.createElement('article');
    card.className = 'card';
    card.onclick = () => openModal(e);

    const stage = document.createElement('div');
    stage.className = 'stage' + (state.wrap && e.role === 'tile' ? ' tile-wrap' : '');
    if (state.wrap && e.role === 'tile') {{
      stage.style.backgroundImage = `url("${{e.url}}")`;
    }}
    const img = document.createElement('img');
    img.loading = 'lazy';
    img.decoding = 'async';
    img.src = e.url;
    img.alt = e.id;
    stage.appendChild(img);
    stage.appendChild(makePivotOverlay(e.piv));

    const badges = document.createElement('div');
    badges.className = 'badges';
    if (e.seam) badges.innerHTML += `<span class="bdg teal">SEAMLESS · ${{e.seam.axis}}</span>`;
    if (e.wang) badges.innerHTML += `<span class="bdg teal">4×4 WANG · MAE ${{e.wang.h}}</span>`;
    if (e.kind === 'anim') badges.innerHTML += `<span class="bdg rose">ANIM · ${{e.frames.length}}f · ${{e.anims.length}} clip</span>`;
    if (e.src === 'curated_legacy') badges.innerHTML += `<span class="bdg">LEGACY</span>`;
    stage.appendChild(badges);

    const meta = document.createElement('div');
    meta.className = 'meta';
    meta.innerHTML = `<div class="name" title="${{e.id}}">${{e.label || e.id}}</div><div class="sub"><span>${{e.w}}×${{e.h}} · ${{e.dw}}px</span><span>${{e.origCat || e.cat}}</span></div>`;
    card.append(stage, meta);
    frag.appendChild(card);
  }}
  grid.appendChild(frag);
}}

function stopPlayer() {{
  if (rafId) cancelAnimationFrame(rafId);
  rafId = 0;
  player = null;
}}

function drawPlayerFrame() {{
  if (!player || !player.img.complete || !player.img.naturalWidth) return;
  const clip = player.entry.anims[player.animIdx] || player.entry.anims[0];
  const fIdx = clip.f[player.stepIdx % clip.f.length];
  const fr = player.entry.frames[fIdx];
  const [sx, sy, sw, sh] = fr.r;
  const ctx = player.ctx;
  const cw = player.canvas.width, ch = player.canvas.height;
  ctx.clearRect(0, 0, cw, ch);
  const scale = Math.min((cw * 0.78) / Math.max(1, sw), (ch * 0.78) / Math.max(1, sh));
  const dw = sw * scale, dh = sh * scale;
  const ax = cw * 0.5, ay = ch * 0.78;
  const dx = ax - dw * fr.p[0];
  const dy = ay - dh * fr.p[1];
  ctx.drawImage(player.img, sx, sy, sw, sh, dx, dy, dw, dh);
  if (document.body.classList.contains('show-piv')) {{
    ctx.save();
    ctx.strokeStyle = 'rgba(255,93,93,.75)';
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(0, ay); ctx.lineTo(cw, ay); ctx.moveTo(ax, 0); ctx.lineTo(ax, ch); ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(ax, ay, 4, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.restore();
  }}
  mFrameLbl.textContent = `Frame ${{(player.stepIdx % clip.f.length) + 1}}/${{clip.f.length}} (sheet #${{fIdx}})`;
}}

function tickPlayer(now) {{
  if (!player) return;
  if (player.playing) {{
    const interval = 1000 / Math.max(1, player.fps);
    if (now - player.last >= interval) {{
      player.last = now;
      player.stepIdx = (player.stepIdx + 1) % player.entry.anims[player.animIdx].f.length;
      drawPlayerFrame();
    }}
  }}
  rafId = requestAnimationFrame(tickPlayer);
}}

function openModal(e) {{
  stopPlayer();
  mTitle.textContent = `${{e.label || e.id}} (${{e.role}})`;
  mStage.innerHTML = '';
  mStage.className = 'stage m-stage';
  mStage.style.backgroundImage = '';

  if (e.kind === 'anim' && e.anims && e.anims.length) {{
    mCtrl.hidden = false;
    const canvas = document.createElement('canvas');
    canvas.width = 480; canvas.height = 310;
    mStage.appendChild(canvas);
    const img = new Image();
    img.src = e.url;
    mAnim.innerHTML = e.anims.map((a, i) => `<option value="${{i}}">${{a.k}} (${{a.f.length}}f @ ${{a.fps}}fps)</option>`).join('');
    player = {{
      entry: e, img, canvas, ctx: canvas.getContext('2d'),
      animIdx: 0, stepIdx: 0, fps: e.anims[0].fps || 8, playing: true, last: performance.now()
    }};
    mFps.value = Math.round(player.fps);
    mFpsVal.textContent = mFps.value;
    mPlay.textContent = 'Pause';
    img.onload = () => drawPlayerFrame();
    if (img.complete) drawPlayerFrame();
    rafId = requestAnimationFrame(tickPlayer);
  }} else {{
    mCtrl.hidden = true;
    if (e.role === 'tile' && state.wrap) {{
      mStage.classList.add('tile-wrap');
      mStage.style.backgroundImage = `url("${{e.url}}")`;
      mStage.style.backgroundSize = '112px 112px';
    }} else {{
      const img = document.createElement('img');
      img.src = e.url; img.alt = e.id;
      mStage.appendChild(img);
      mStage.appendChild(makePivotOverlay(e.piv));
    }}
  }}

  const rows = [
    ['ID', e.id],
    ['Category', e.origCat || e.cat],
    ['Source', e.src],
    ['Native Size', `${{e.w}} × ${{e.h}} px`],
    ['Display Width', `${{e.dw}} px (footprint ${{e.fp[0]}}×${{e.fp[1]}})`],
    ['Pivot', `[${{e.piv[0]}}, ${{e.piv[1]}}]`],
    ['File', e.file],
  ];
  if (e.seam) rows.push(['Seamless MAE', `H=${{e.seam.h}} / V=${{e.seam.v}} (${{e.seam.axis}})`]);
  if (e.wang) rows.push(['Wang Autotile', `${{e.wang.set}}: ${{e.wang.pair}} (H=${{e.wang.h}}, V=${{e.wang.v}})`]);
  if (e.anims) rows.push(['Animations', e.anims.map(a => a.k).join(', ')]);
  mInfo.innerHTML = rows.map(([k, v]) => `<div><b>${{k}}:</b> ${{v}}</div>`).join('');
  modal.showModal();
}}

document.getElementById('q').oninput = ev => {{ state.q = ev.target.value.trim(); renderGrid(); }};
document.getElementById('src-seg').onclick = ev => {{
  const b = ev.target.closest('button[data-src]'); if (!b) return;
  state.src = b.dataset.src;
  for (const x of document.querySelectorAll('#src-seg button')) x.classList.toggle('on', x === b);
  renderChips(); renderGrid();
}};
document.getElementById('bg-seg').onclick = ev => {{
  const b = ev.target.closest('button[data-bg]'); if (!b) return;
  document.body.classList.remove('bg-dark','bg-light','bg-checker','bg-grass','bg-stone');
  document.body.classList.add(b.dataset.bg);
  for (const x of document.querySelectorAll('#bg-seg button')) x.classList.toggle('on', x === b);
}};
document.getElementById('piv-btn').onclick = ev => {{
  const on = document.body.classList.toggle('show-piv');
  ev.currentTarget.classList.toggle('on', on);
  if (player) drawPlayerFrame();
}};
document.getElementById('wrap-btn').onclick = ev => {{
  state.wrap = !state.wrap;
  ev.currentTarget.classList.toggle('on', state.wrap);
  renderGrid();
}};
mAnim.onchange = () => {{
  if (!player) return;
  player.animIdx = Number(mAnim.value);
  player.stepIdx = 0;
  player.fps = player.entry.anims[player.animIdx].fps || 8;
  mFps.value = Math.round(player.fps);
  mFpsVal.textContent = mFps.value;
  drawPlayerFrame();
}};
mPlay.onclick = () => {{
  if (!player) return;
  player.playing = !player.playing;
  mPlay.textContent = player.playing ? 'Pause' : 'Play';
}};
mStep.onclick = () => {{
  if (!player) return;
  player.playing = false;
  mPlay.textContent = 'Play';
  player.stepIdx = (player.stepIdx + 1) % player.entry.anims[player.animIdx].f.length;
  drawPlayerFrame();
}};
mFps.oninput = () => {{
  if (!player) return;
  player.fps = Number(mFps.value);
  mFpsVal.textContent = mFps.value;
}};
document.getElementById('m-close').onclick = () => modal.close();
modal.addEventListener('close', stopPlayer);
modal.addEventListener('click', ev => {{ if (ev.target === modal) modal.close(); }});

renderChips();
renderGrid();
</script>
</body>
</html>
'''


def main() -> None:
    parser = argparse.ArgumentParser(description='Generate unified offline preview.html catalog from sprite-catalog.json')
    parser.add_argument('--out', type=Path, default=DEFAULT_OUT, help='Output HTML path (default: preview.html)')
    args = parser.parse_args()

    catalog = json.loads(CATALOG_PATH.read_text(encoding='utf-8'))
    html_out = render_catalog_html(catalog)
    out_path = args.out if args.out.is_absolute() else (ROOT / args.out)
    out_path.write_text(html_out, encoding='utf-8')
    kb = out_path.stat().st_size / 1024.0
    assert out_path.stat().st_size < 200 * 1024, f'preview.html exceeded 200 KB budget: {kb:.1f} KB'
    assert 'data:image/png;base64' not in html_out and 'data:image/jpeg;base64' not in html_out
    print(f'Built {out_path.relative_to(ROOT)} ({kb:.1f} KB, version={catalog["version"]})')


if __name__ == '__main__':
    main()
