/**
 * Soft Fantasy ARPG — Phaser 4 Presentation Adapter & Pack Inspector.
 * Pure ESM loaded directly by Prototypes/PhaserDungeon/index.html.
 * Gameplay rules live in ./sim.js; audio in ./audio.js; UI strings in ./strings.js.
 */

import {createDungeonSimulation, routeSimEvents} from './sim.js';
import {
  getActorScale,
  getTileTextureKey,
  loadDioramaTilesFromPack,
  registerDioramaAnims,
  spawnDioramaVfx,
} from './sdk/diorama-phaser.js';
import {bakeDioramaWallTextures, compileDioramaWallLayout} from './sdk/wall-baker.js';
import {createDioramaHud, createInputPromptBadge, resolveSpeakerPortrait} from './sdk/hud-kit.js';
import {openTiledChest} from './sdk/tiled-loader.js';
import {
  createDioramaAudioController,
  inferRoomAmbience,
  preloadDioramaAudio,
} from './sdk/audio-kit.js';
import {
  LIGHT_PRESETS,
  applyDioramaCameraFX,
  createDioramaAmbientOverlay,
  createDioramaPointLightRig,
  createDioramaWeatherFX,
  inferLightPreset,
} from './sdk/fx-kit.js';
import {
  formatDialog,
  formatObjective,
  formatPopup,
  formatRoomLabel,
  formatTimer,
  formatToast,
} from './strings.js';

const CELL = 64;
const OX = 96;
const OY = 152;
const ROOM_W = 12 * CELL; // 768
const ROOM_H = 8 * CELL;  // 512
const STAGE_W = OX * 2 + ROOM_W; // 960
const STAGE_H = OY + ROOM_H + 56; // 720

const CATEGORY_LABELS = {
  all: '全部 All',
  tiles: 'Tiles 地形',
  buildings: 'Buildings 建筑',
  nature: 'Nature 自然',
  props: 'Props 道具',
  characters: 'Characters 角色',
  enemies: 'Enemies 敌人',
  items: 'Items 物品',
  ui: 'UI 界面',
  vfx: 'VFX 特效',
  enemies_static_ref: 'Static Enemy Refs',
  anim_sheets: 'Anim Sheets 动画表',
};

const COMBAT_SHEET_PREVIEW_FRAME = {
  attack_1: 'hero_attack_east_0',
  attack_2: 'hero_attack_east_1',
  attack_3: 'hero_attack_east_2',
  hurt_1: 'hero_hurt_east_0',
  hurt_2: 'hero_hurt_east_1',
  combat_south: 'hero_attack_south_1',
  combat_west: 'hero_attack_west_1',
  combat_north: 'hero_attack_north_1',
};

const STATIC_REF_PREVIEW_FRAME = {
  npc_elder: 'npc_elder_anim_0',
  enemy_bat: 'enemy_bat_flap_0',
  boss_golem: 'boss_golem_idle_0',
  ref_enemy_boar: 'enemy_boar_anim_0',
  ref_enemy_goblin: 'enemy_goblin_anim_0',
  ref_enemy_mushroom: 'enemy_mushroom_anim_0',
  ref_enemy_skeleton: 'enemy_skeleton_anim_0',
  ref_boss_crimson_knight: 'boss_crimson_knight_idle_0',
};

const DIRECTIONAL_ANIM_PREFIXES = new Set([
  'hero-walk',
  'hero-push',
  'hero-idle',
  'hero-attack',
  'hero-hurt',
  'hero-shield',
  'hero-lift',
  'hero-bow',
  'hero-jump',
  'hero-swim',
]);

function resolveInspectorAnimDef(cfg, animKey, animDir) {
  if (DIRECTIONAL_ANIM_PREFIXES.has(animKey)) {
    const dirKey = `${animKey}-${animDir}`;
    const found = cfg.anims.find(a => a.key === dirKey);
    if (found) return found;
  }
  return cfg.anims.find(a => a.key === animKey) || cfg.anims[0];
}

function getInspectorAnimOptions(cfg) {
  const options = [];
  const seen = new Set();
  for (const anim of cfg.anims) {
    const match = anim.key.match(/^(hero-(?:walk|push|idle|attack|hurt|shield|lift|bow|jump|swim))-(south|north|east|west)$/);
    const baseKey = match ? match[1] : anim.key;
    if (seen.has(baseKey)) continue;
    seen.add(baseKey);
    const label = baseKey
      .split('-')
      .map(s => s.charAt(0).toUpperCase() + s.slice(1))
      .join(' ');
    options.push({value: baseKey, label, directional: Boolean(match)});
  }
  return options;
}

function hexToInt(hex) {
  return parseInt(String(hex || '#ffffff').replace('#', ''), 16);
}

function getTintedCanvas(scene, textureKey, hexColor) {
  if (!scene.game.__tintedMaterials) {
    scene.game.__tintedMaterials = new Map();
  }
  const cache = scene.game.__tintedMaterials;
  const cacheKey = `${textureKey}:${hexColor}`;
  if (cache.has(cacheKey)) return cache.get(cacheKey);

  const src = scene.textures.get(textureKey).getSourceImage();
  const canvas = document.createElement('canvas');
  canvas.width = src.width;
  canvas.height = src.height;
  const ctx = canvas.getContext('2d');
  ctx.drawImage(src, 0, 0);
  if (hexColor) {
    ctx.globalCompositeOperation = 'multiply';
    ctx.fillStyle = hexColor;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.globalCompositeOperation = 'destination-in';
    ctx.drawImage(src, 0, 0);
  }
  cache.set(cacheKey, canvas);
  return canvas;
}

function makeRadialGradientCanvas(stops) {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  for (const [t, col] of stops) grad.addColorStop(t, col);
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  return c;
}

function buildPortalPath(wallsCfg, extend = 0) {
  const p = wallsCfg.gate.opening.contour;
  const path = new Path2D();
  path.moveTo(p[0][0], p[0][1] + extend);
  for (let i = 1; i < p.length; i++) {
    path.lineTo(p[i][0], p[i][1] + (i === p.length - 1 ? extend : 0));
  }
  path.closePath();
  return path;
}

function drawBakedFloorAO(ctx, cfg, roomId) {
  const spec = cfg.worldSpec.rooms[roomId];
  const half = cfg.walls.thickness / 2;
  const gateOpen = cfg.walls.gate.opening.rect;

  const fillGrad = (x, y, w, h, x1, y1, x2, y2, stops) => {
    const g = ctx.createLinearGradient(x1, y1, x2, y2);
    for (const [t, col] of stops) g.addColorStop(t, col);
    ctx.fillStyle = g;
    ctx.fillRect(x, y, w, h);
  };
  const ao = [[0, 'rgba(32,20,12,.44)'], [0.42, 'rgba(32,20,12,.16)'], [1, 'rgba(32,20,12,0)']];
  const aoSide = [[0, 'rgba(32,20,12,.34)'], [0.48, 'rgba(32,20,12,.12)'], [1, 'rgba(32,20,12,0)']];

  // North wall plinth shadow (split around carved doorway opening)
  fillGrad(half, half, gateOpen[0] - half, 34, 0, half, 0, half + 34, ao);
  const rightStart = gateOpen[0] + gateOpen[2];
  fillGrad(rightStart, half, 12 * CELL - half - rightStart, 34, 0, half, 0, half + 34, ao);

  // West perimeter wall AO
  fillGrad(half, half, 24, 8 * CELL - half, half, 0, half + 24, 0, aoSide);

  // East perimeter / Elbow cutout wall AO
  const layoutId = spec.wallLayout || roomId;
  if (layoutId === 'elbow') {
    fillGrad(12 * CELL - half - 24, half, 24, 4 * CELL - half, 12 * CELL - half, 0, 12 * CELL - half - 24, 0, aoSide);
    fillGrad(6 * CELL - half - 24, 4 * CELL, 24, 4 * CELL, 6 * CELL - half, 0, 6 * CELL - half - 24, 0, aoSide);
    fillGrad(6 * CELL + half, 4 * CELL - 14, 6 * CELL - 2 * half, 14, 0, 4 * CELL, 0, 4 * CELL - 14, [
      [0, 'rgba(32,20,12,.22)'],
      [1, 'rgba(32,20,12,0)'],
    ]);
  } else {
    fillGrad(12 * CELL - half - 24, half, 24, 8 * CELL - half, 12 * CELL - half, 0, 12 * CELL - half - 24, 0, aoSide);
  }

  // Puzzle internal partition AO
  for (const part of spec.grid.partitions || []) {
    const wx = part.col * CELL;
    const [openStart, openEnd] = [part.openRowStart, part.openRowEnd];
    fillGrad(wx - half - 22, half, 22, openStart * CELL - half, wx - half, 0, wx - half - 22, 0, aoSide);
    fillGrad(wx + half, half, 22, openStart * CELL - half, wx + half, 0, wx + half + 22, 0, aoSide);
    fillGrad(wx - half - 22, openEnd * CELL, 22, (8 - openEnd) * CELL, wx - half, 0, wx - half - 22, 0, aoSide);
    fillGrad(wx + half, openEnd * CELL, 22, (8 - openEnd) * CELL, wx + half, 0, wx + half + 22, 0, aoSide);
    fillGrad(wx - half, openStart * CELL, 2 * half, 26, 0, openStart * CELL, 0, openStart * CELL + 26, ao);
  }

  // Cutaway bottom edge shadow
  fillGrad(half, 8 * CELL - 14, (layoutId === 'elbow' ? 6 * CELL : 12 * CELL) - 2 * half, 14, 0, 8 * CELL, 0, 8 * CELL - 14, [
    [0, 'rgba(26,18,12,.20)'],
    [1, 'rgba(26,18,12,0)'],
  ]);
}

function drawWallLayerToContext(ctx, cfg, layoutId, {tintedFace, tintedCap, nativeFaceSize, foreground}) {
  const wallsCfg = cfg.walls;
  const g = wallsCfg.layouts[layoutId];
  const [nativeW, nativeH] = nativeFaceSize;
  const sxScale = tintedFace.width / nativeW;
  const syScale = tintedFace.height / nativeH;

  // Faces clipped around carved doorway opening
  const faceMask = new Path2D();
  faceMask.rect(...g.bounds);
  faceMask.addPath(buildPortalPath(wallsCfg, 2));
  ctx.save();
  ctx.clip(faceMask, 'evenodd');
  for (const q of g.faces) {
    if (Boolean(q.foreground) !== foreground) continue;
    ctx.save();
    ctx.transform(...q.transform);
    const [sx, sy, sw, sh] = q.src;
    ctx.drawImage(tintedFace, sx * sxScale, sy * syScale, sw * sxScale, sh * syScale, 0, 0, 1, 1);
    ctx.restore();

    const [a, , , d, e, f] = q.transform;
    const x0 = Math.min(e, e + a);
    const w = Math.abs(a);
    const h = Math.abs(d);
    if (w > 2 && h > 24) {
      const topShade = ctx.createLinearGradient(0, f, 0, f + 22);
      topShade.addColorStop(0, 'rgba(26,20,18,.44)');
      topShade.addColorStop(0.55, 'rgba(26,20,18,.16)');
      topShade.addColorStop(1, 'rgba(26,20,18,0)');
      ctx.fillStyle = topShade;
      ctx.fillRect(x0, f, w, 22);

      const baseShade = ctx.createLinearGradient(0, f + h - 12, 0, f + h);
      baseShade.addColorStop(0, 'rgba(26,18,12,0)');
      baseShade.addColorStop(1, 'rgba(26,18,12,.26)');
      ctx.fillStyle = baseShade;
      ctx.fillRect(x0, f + h - 12, w, 12);
    }
  }
  ctx.restore();

  // Rounded wall cap contours
  const cap = new Path2D();
  for (const p of g.cap_contours) {
    cap.moveTo(p[0][0], p[0][1]);
    for (let i = 1; i < p.length; i++) cap.lineTo(p[i][0], p[i][1]);
    cap.closePath();
  }
  ctx.save();
  ctx.clip(cap, 'evenodd');
  const region = new Path2D();
  if (!foreground) region.rect(...g.bounds);
  for (const r of g.foreground_rects) region.rect(...r);
  ctx.clip(region, 'evenodd');
  const capPattern = ctx.createPattern(tintedCap, 'repeat');
  capPattern.setTransform(
    new DOMMatrix().scale(wallsCfg.texture_period / tintedCap.width, wallsCfg.texture_period / tintedCap.height)
  );
  ctx.fillStyle = capPattern;
  ctx.fill(cap, 'evenodd');
  ctx.restore();

  // Beveled wall cap outlines
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  for (const line of g.outlines) {
    if (Boolean(line.foreground) !== foreground) continue;
    ctx.beginPath();
    ctx.moveTo(line.points[0][0], line.points[0][1]);
    for (let i = 1; i < line.points.length; i++) ctx.lineTo(line.points[i][0], line.points[i][1]);
    ctx.strokeStyle = 'rgba(44,38,36,.42)';
    ctx.lineWidth = 2.4;
    ctx.stroke();
    ctx.save();
    ctx.translate(-0.6, -0.6);
    ctx.strokeStyle = 'rgba(255,248,228,.58)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.restore();
  }
}

function ensureBakedRoomShell(scene, cfg, roomId) {
  const spec = cfg.worldSpec.rooms[roomId];
  const layoutId = spec?.wallLayout || roomId;
  const g = cfg.walls.layouts[layoutId];
  if (!g || !spec || spec.enclosure !== 'dungeon_walls') return null;

  const [bx, by, bw, bh] = g.bounds;
  const bgKey = `diorama-bg-${roomId}`;
  const fgKey = `diorama-fg-${roomId}`;
  const lintelKey = `diorama-lintel-${roomId}`;
  const pal = spec.palette || {};
  const tintedFloor = getTintedCanvas(scene, 'tile-floor', pal.floor || '#ffffff');
  const tintedFace = getTintedCanvas(scene, 'tile-wall-face', pal.wallFace || '#ffffff');
  const tintedCap = getTintedCanvas(scene, 'tile-wall-cap', pal.wallCap || '#ffffff');
  const nativeFaceSize = cfg.catalogMeta.assets.wall_face.nativeSize;

  if (!scene.textures.exists(bgKey)) {
    const c = document.createElement('canvas');
    c.width = Math.ceil(bw);
    c.height = Math.ceil(bh);
    const ctx = c.getContext('2d');
    ctx.save();
    ctx.translate(-bx, -by);

    // Clipped room flagstones (respecting Elbow SE cutout & carved gate cell)
    ctx.save();
    ctx.beginPath();
    for (let gy = -1; gy < spec.grid.height; gy++) {
      for (let gx = 0; gx < spec.grid.width; gx++) {
        const inGrid =
          gx >= 0 &&
          gy >= 0 &&
          gx < spec.grid.width &&
          gy < spec.grid.height &&
          !(spec.grid.cutouts || []).some(ct => gx >= ct.xMin && gx < ct.xMax && gy >= ct.yMin && gy < ct.yMax);
        const inGate = spec.gate && gy === -1 && gx === spec.gate.passageCell;
        if (inGrid || inGate) ctx.rect(gx * CELL, gy * CELL, CELL, CELL);
      }
    }
    ctx.clip();
    const floorPat = ctx.createPattern(tintedFloor, 'repeat');
    floorPat.setTransform(
      new DOMMatrix().scale((CELL * 4) / tintedFloor.width, (CELL * 4) / tintedFloor.height)
    );
    ctx.fillStyle = floorPat;
    ctx.fillRect(0, -CELL, spec.grid.width * CELL, (spec.grid.height + 1) * CELL);
    drawBakedFloorAO(ctx, cfg, roomId);
    ctx.restore();

    drawWallLayerToContext(ctx, cfg, layoutId, {tintedFace, tintedCap, nativeFaceSize, foreground: false});

    // Cutaway lips & ends
    for (const [left, y, right] of g.cutaway_lips) {
      ctx.fillStyle = 'rgba(20,24,28,.76)';
      ctx.fillRect(left, y, right - left, 5);
      ctx.fillStyle = 'rgba(244,210,148,.62)';
      ctx.fillRect(left, y - 2, right - left, 2);
    }
    const capPat = ctx.createPattern(tintedCap, 'repeat');
    capPat.setTransform(
      new DOMMatrix().scale(cfg.walls.texture_period / tintedCap.width, cfg.walls.texture_period / tintedCap.height)
    );
    for (const pts of g.cutaway_ends) {
      ctx.beginPath();
      ctx.moveTo(pts[0][0], pts[0][1]);
      for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
      ctx.closePath();
      ctx.fillStyle = capPat;
      ctx.fill();
      ctx.lineJoin = 'round';
      ctx.strokeStyle = 'rgba(37,48,59,.28)';
      ctx.stroke();
    }

    // Carved doorway inner shadow & arch stroke
    const opening = cfg.walls.gate.opening;
    const pPath = buildPortalPath(cfg.walls, 0);
    const [ox0, oy0, , oh] = opening.rect;
    ctx.save();
    ctx.clip(pPath);
    const archShade = ctx.createLinearGradient(0, oy0, 0, oy0 + oh);
    archShade.addColorStop(0, 'rgba(44,36,28,.48)');
    archShade.addColorStop(1, 'rgba(44,36,28,0)');
    ctx.fillStyle = archShade;
    ctx.fill(pPath);
    ctx.restore();

    const oc = opening.contour;
    ctx.beginPath();
    ctx.moveTo(oc[0][0], oc[0][1]);
    for (let i = 1; i < oc.length; i++) ctx.lineTo(oc[i][0], oc[i][1]);
    ctx.lineJoin = 'round';
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(65,49,31,.30)';
    ctx.stroke();
    ctx.translate(-0.5, -0.5);
    ctx.lineWidth = 1;
    ctx.strokeStyle = 'rgba(255,239,199,.45)';
    ctx.stroke();

    ctx.restore();
    scene.textures.addCanvas(bgKey, c);
  }

  if (!scene.textures.exists(fgKey)) {
    const c = document.createElement('canvas');
    c.width = Math.ceil(bw);
    c.height = Math.ceil(bh);
    const ctx = c.getContext('2d');
    ctx.save();
    ctx.translate(-bx, -by);
    drawWallLayerToContext(ctx, cfg, layoutId, {tintedFace, tintedCap, nativeFaceSize, foreground: true});
    ctx.restore();
    scene.textures.addCanvas(fgKey, c);
  }

  if (!scene.textures.exists(lintelKey)) {
    const [lx, ly, lw, lh] = cfg.walls.gate.occlusion_rect;
    const c = document.createElement('canvas');
    c.width = Math.ceil(lw);
    c.height = Math.ceil(lh);
    const ctx = c.getContext('2d');
    ctx.save();
    ctx.translate(-lx, -ly);
    drawWallLayerToContext(ctx, cfg, layoutId, {tintedFace, tintedCap, nativeFaceSize, foreground: false});
    ctx.restore();
    scene.textures.addCanvas(lintelKey, c);
  }

  return {bgKey, fgKey, lintelKey, bounds: g.bounds, occlusionRect: cfg.walls.gate.occlusion_rect};
}

function ensureCheckerTexture(scene) {
  const key = 'inspector-checker-bg';
  if (scene.textures.exists(key)) return key;
  const c = document.createElement('canvas');
  c.width = 48;
  c.height = 48;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#dde2e6';
  ctx.fillRect(0, 0, 24, 24);
  ctx.fillRect(24, 24, 24, 24);
  ctx.fillStyle = '#aab7be';
  ctx.fillRect(24, 0, 24, 24);
  ctx.fillRect(0, 24, 24, 24);
  scene.textures.addCanvas(key, c);
  return key;
}

const SPIN_DIRS = ['south', 'east', 'north', 'west'];

function getInspectorAnimScale(tex, animDef, isHero) {
  let maxW = 1;
  let maxH = 1;
  for (const frameName of animDef.frames) {
    const fr = tex.get(frameName);
    if (fr) {
      if (fr.width > maxW) maxW = fr.width;
      if (fr.height > maxH) maxH = fr.height;
    }
  }
  const fitScale = Math.min(188 / maxW, 196 / maxH);
  return isHero ? Math.min(0.95, fitScale) : fitScale;
}

function resolvePreviewMedia(cfg, assetId) {
  const meta = cfg.catalogMeta.assets[assetId];
  if (meta) {
    if (meta.role === 'tile') {
      const texKey = `tile-${assetId.replace(/_/g, '-')}`;
      return {type: 'image', textureKey: texKey, meta};
    }
    if (meta.role === 'autotile_sheet') {
      return {type: 'image', textureKey: `wang-preview-${assetId}`, meta};
    }
    if (meta.role === 'combat_sheet') {
      const mapped = COMBAT_SHEET_PREVIEW_FRAME[assetId] || 'hero_attack_south_1';
      return {type: 'atlas', frame: mapped, meta, mappedFrame: mapped};
    }
    if (meta.role === 'static_enemy_ref') {
      const mapped = STATIC_REF_PREVIEW_FRAME[assetId] || 'npc_elder_anim_0';
      return {type: 'atlas', frame: mapped, meta, mappedFrame: mapped};
    }
    return {type: 'atlas', frame: assetId, meta};
  }
  const sheet = cfg.catalogMeta.animSheets?.[assetId];
  if (sheet) {
    return {
      type: 'atlas',
      frame: sheet.frameNames?.[0] || `${assetId}_0`,
      meta: sheet,
      isAnimSheet: true,
    };
  }
  return {type: 'atlas', frame: assetId, meta: null};
}

class BootScene extends Phaser.Scene {
  constructor() {
    super('BootScene');
  }

  preload() {
    const barBg = this.add.rectangle(STAGE_W / 2, STAGE_H / 2, 320, 18, 0x162128).setStrokeStyle(2, 0x5c7c8d);
    const bar = this.add.rectangle(STAGE_W / 2 - 156, STAGE_H / 2, 4, 12, 0xf6d365).setOrigin(0, 0.5);
    const label = this.add.text(STAGE_W / 2, STAGE_H / 2 - 28, 'Loading Phaser 4 MultiAtlas...', {
      fontSize: '15px',
      color: '#eef4f7',
    }).setOrigin(0.5);

    this.load.on('progress', p => {
      bar.width = Math.max(4, Math.round(312 * p));
    });
    this.load.on('complete', () => {
      barBg.destroy();
      bar.destroy();
      label.destroy();
    });

    this.load.json('dungeon-config', 'assets/dungeon-config.json');
    this.load.multiatlas('dungeon', 'assets/dungeon-atlas.json', 'assets');
    this.load.image('tile-floor', 'assets/floor.jpg');
    this.load.image('tile-floor-grass', 'assets/grass.jpg');
    this.load.image('tile-grass', 'assets/grass.jpg');
    this.load.image('tile-wall-cap', 'assets/wall_cap.jpg');
    this.load.image('tile-wall-face', 'assets/wall_face.jpg');
    this.load.image('diorama-terrain', 'assets/tiled/diorama-terrain.png');
    this.load.tilemapTiledJSON('sample-overworld', 'assets/tiled/sample-overworld.tmj');
    this.load.tilemapTiledJSON('sample-dungeon', 'assets/tiled/sample-dungeon.tmj');
    this.load.tilemapTiledJSON('sample-interior', 'assets/tiled/sample-interior.tmj');
    this.load.tilemapTiledJSON('sample-forge', 'assets/tiled/sample-forge.tmj');
    this.load.tilemapTiledJSON('sample-inn', 'assets/tiled/sample-inn.tmj');
    this.load.tilemapTiledJSON('sample-sanctum', 'assets/tiled/sample-sanctum.tmj');
    this.load.tilemapTiledJSON('sample-highlands', 'assets/tiled/sample-highlands.tmj');
    this.load.tilemapTiledJSON('sample-town-plaza', 'assets/tiled/sample-town-plaza.tmj');
    this.load.tilemapTiledJSON('sample-volcanic-sanctum', 'assets/tiled/sample-volcanic-sanctum.tmj');
    preloadDioramaAudio(this, {baseUrl: 'assets'});
  }

  create() {
    const cfg = this.cache.json.get('dungeon-config');
    loadDioramaTilesFromPack(this, cfg, {
      baseUrl: 'assets',
      start: true,
      onComplete: () => this.finishBoot(cfg),
    });
  }

  finishBoot(cfg) {
    registerDioramaAnims(this, cfg, {atlasKey: 'dungeon'});

    // Pre-bake compact 256x256 4x4 Wang preview textures directly from diorama-terrain
    const terrainTex = this.textures.exists('diorama-terrain') ? this.textures.get('diorama-terrain').getSourceImage() : null;
    if (terrainTex) {
      const tilePx = 64;
      const margin = 2;
      const spacing = 4;
      const sheetCols = 8;
      for (const [aid, meta] of Object.entries(cfg.catalogMeta?.assets || {})) {
        if (meta.role !== 'autotile_sheet' || !Array.isArray(meta.wangTerrainIndices) || meta.wangTerrainIndices.length !== 16) {
          continue;
        }
        const texKey = `wang-preview-${aid}`;
        if (this.textures.exists(texKey)) continue;
        const c = document.createElement('canvas');
        c.width = 256;
        c.height = 256;
        const ctx = c.getContext('2d');
        for (let m = 0; m < 16; m++) {
          const tid = meta.wangTerrainIndices[m];
          const sx = margin + (tid % sheetCols) * (tilePx + spacing);
          const sy = margin + Math.floor(tid / sheetCols) * (tilePx + spacing);
          const dx = (m % 4) * tilePx;
          const dy = Math.floor(m / 4) * tilePx;
          ctx.drawImage(terrainTex, sx, sy, tilePx, tilePx, dx, dy, tilePx, tilePx);
        }
        this.textures.addCanvas(texKey, c);
      }
    }

    if (!this.textures.exists('glow-warm')) {
      this.textures.addCanvas(
        'glow-warm',
        makeRadialGradientCanvas([
          [0, 'rgba(255,214,128,.65)'],
          [0.45, 'rgba(255,176,78,.28)'],
          [1, 'rgba(255,150,52,0)'],
        ])
      );
    }
    if (!this.textures.exists('glow-blue')) {
      this.textures.addCanvas(
        'glow-blue',
        makeRadialGradientCanvas([
          [0, 'rgba(92,216,255,.58)'],
          [0.48, 'rgba(56,164,255,.22)'],
          [1, 'rgba(40,120,255,0)'],
        ])
      );
    }

    const sim = createDungeonSimulation(cfg.worldSpec, {
      startRoomId: cfg.worldSpec.startRoomId || 'hall',
      calibration: cfg.calibration,
    });
    const audio = createDioramaAudioController(this, {
      sfxCues: cfg.sfxCues,
      enabled: true,
      mode: 'hybrid',
    });

    const controller = {
      cfg,
      sim,
      audio,
      mode: 'play',
      inspectorState: {
        category: 'all',
        backdrop: 'grass',
        lineup: false,
        tileWrap: false,
        showSeamLines: true,
        selectedId: 'prop_cottage',
        page: 0,
        pageSize: 16,
        totalPages: 1,
        filteredIds: [],
        animKey: 'hero-walk',
        animDir: 'south',
        animFrame: 0,
        animPlaying: true,
      },
    };
    this.game.__packController = controller;

    this.scene.start('DungeonScene');
    this.scene.launch('HudScene');
  }
}

class DungeonScene extends Phaser.Scene {
  constructor() {
    super('DungeonScene');
  }

  cellToWorld(cx, cy) {
    return {x: OX + cx * CELL, y: OY + cy * CELL};
  }

  create() {
    this.ctrl = this.game.__packController;
    this.cfg = this.ctrl.cfg;
    this.sim = this.ctrl.sim;
    this.audio = this.ctrl.audio;

    this.roomLayer = this.add.layer();
    this.vfxLayer = this.add.layer();
    this.cameraFx = applyDioramaCameraFX(this.cameras.main, {enabled: true});
    this.pointLightRig = createDioramaPointLightRig(this, {depth: 23.8});
    this.ambientOverlay = createDioramaAmbientOverlay(this, {
      preset: 'day',
      depth: 23.2,
      width: STAGE_W,
      height: STAGE_H,
      pointLightRig: this.pointLightRig,
      cameraFx: this.cameraFx,
    });
    this.weatherFx = createDioramaWeatherFX(this, {
      preset: 'none',
      depth: 23.5,
      width: STAGE_W,
      height: STAGE_H,
    });
    this.timeOfDayOverride = null;
    this.onTimeOfDaySync = null;
    this.weatherOverride = null;
    this.onWeatherSync = null;
    this.pendingIntents = [];
    this.entityViews = {
      props: new Map(),
      enemies: new Map(),
      loots: new Map(),
      potions: new Map(),
      bombs: new Map(),
      arrows: new Map(),
      boomerangs: new Map(),
      enemyProjectiles: new Map(),
      braziers: new Map(),
      crackedFloors: new Map(),
      timedSwitches: new Map(),
      pushBlocks: new Map(),
      thrownProps: new Map(),
      switches: new Map(),
      barriers: [],
      spikes: [],
      portals: [],
      stairs: [],
      npcs: new Map(),
      ambientAnims: [],
    };
    this.torchGlows = [];
    this.renderedRoomId = null;

    this.eventAdapter = {
      onSfx: cue => this.audio.play(cue),
      onVfx: ev => this.spawnVfxSprite(ev),
      onShake: ev => this.cameras.main.shake((ev.duration || 0.14) * 1000, Math.min(0.025, (ev.mag || 4) * 0.0014)),
      onPopup: ev => this.spawnPopupText(ev),
      onToast: ev => this.game.events.emit('pack-toast', formatToast(ev)),
      onDialog: ev => this.game.events.emit('pack-dialog', formatDialog(ev.dialog)),
      onRoomChanged: ev => {
        this.rebuildRoom(this.sim.room);
        this.game.events.emit('pack-room-changed', ev.toRoomId);
      },
    };

    this.setupInputs();
    this.rebuildRoom(this.sim.room);
    this.syncVisuals();
    bindDomAndPublicHandle(this.game, this);
  }

  setupInputs() {
    this.cursors = this.input.keyboard.createCursorKeys();
    this.keys = this.input.keyboard.addKeys('W,A,S,D,SPACE,E,F,B,C,G,Q,V,J,SHIFT,ONE,TWO,R');

    const queueIfActive = intent => {
      if (this.ctrl.mode !== 'play' || this.scene.isSleeping()) return;
      this.pendingIntents.push(intent);
    };

    this.keys.SPACE.on('down', () => queueIfActive({type: 'attack'}));
    this.keys.SPACE.on('up', () => queueIfActive({type: 'spin_release'}));
    this.keys.F.on('down', () => queueIfActive({type: 'arrow'}));
    this.keys.B.on('down', () => queueIfActive({type: 'bomb'}));
    this.keys.G.on('down', () => queueIfActive({type: 'lift_throw'}));
    this.keys.Q.on('down', () => queueIfActive({type: 'boomerang'}));
    this.keys.V.on('down', () => queueIfActive({type: 'jump'}));
    this.keys.J.on('down', () => queueIfActive({type: 'jump'}));
    this.keys.SHIFT.on('down', () => queueIfActive({type: 'dash'}));
    this.keys.E.on('down', () => queueIfActive({type: 'interact'}));
    this.keys.ONE.on('down', () => queueIfActive({type: 'shop_buy', slot: 1}));
    this.keys.TWO.on('down', () => queueIfActive({type: 'shop_buy', slot: 2}));
    this.keys.R.on('down', () => queueIfActive({type: 'retry_room'}));
  }

  submitIntents(intents) {
    const res = this.sim.step(0, {intents});
    routeSimEvents(res.events, this.eventAdapter);
    if (res.room.id !== this.renderedRoomId) {
      this.rebuildRoom(res.room);
    }
    this.weatherFx?.update(0);
    this.syncVisuals();
    return res;
  }

  clearRoomViews() {
    this.roomLayer.removeAll(true);
    this.vfxLayer.removeAll(true);
    this.pointLightRig?.clear();
    if (this.activeTilemap) {
      this.activeTilemap.destroy();
      this.activeTilemap = null;
    }
    this.tilemapLayers = [];
    this.activeBakedBgKey = null;
    this.entityViews.props.clear();
    this.entityViews.enemies.clear();
    this.entityViews.loots.clear();
    this.entityViews.potions.clear();
    this.entityViews.bombs.clear();
    this.entityViews.arrows.clear();
    this.entityViews.boomerangs.clear();
    this.entityViews.enemyProjectiles.clear();
    this.entityViews.braziers.clear();
    this.entityViews.crackedFloors.clear();
    this.entityViews.timedSwitches.clear();
    this.entityViews.pushBlocks.clear();
    this.entityViews.thrownProps.clear();
    this.entityViews.switches.clear();
    this.entityViews.barriers = [];
    this.entityViews.spikes = [];
    this.entityViews.portals = [];
    this.entityViews.stairs = [];
    this.entityViews.npcs.clear();
    this.entityViews.ambientAnims = [];
    this.torchGlows = [];
    this.tilemapLayers = [];
    this.activeTilemap = null;
    this.activeBakedBgKey = null;
    this.doorSprite = null;
    this.fgWallSprite = null;
    this.lintelSprite = null;
    this.plateSprite = null;
    this.crateSprite = null;
    this.crateShadow = null;
    this.elderView = null;
    this.questKeyView = null;
    this.questChestView = null;
    this.heroShadow = null;
    this.heroSprite = null;
    this.heroChargeRing = null;
  }

  rebuildRoom(room) {
    this.clearRoomViews();
    this.renderedRoomId = room.id;
    this.audio?.setAmbience?.(inferRoomAmbience(room.id));

    const targetAmbient = this.timeOfDayOverride || room.ambientPreset || 'day';
    this.ambientOverlay?.setPreset(targetAmbient);
    this.onTimeOfDaySync?.(targetAmbient);

    const targetWeather = this.weatherOverride || room.weatherPreset || 'none';
    this.weatherFx?.setPreset(targetWeather);
    this.onWeatherSync?.(targetWeather);

    const roomW = room.grid.width * CELL;
    const roomH = room.grid.height * CELL;
    const worldW = Math.max(STAGE_W, OX * 2 + roomW);
    const worldH = Math.max(STAGE_H, OY + roomH + 56);

    if (room.enclosure === 'open_overworld') {
      this.cameras.main.setBackgroundColor(room.backgroundColor || '#2e5932');
      const groundId = room.groundTile || 'floor_grass';
      const groundTexKey = this.textures.exists(`tile-${groundId.replace(/_/g, '-')}`)
        ? `tile-${groundId.replace(/_/g, '-')}`
        : 'tile-grass';
      const grass = this.add.tileSprite(0, 0, worldW, worldH, groundTexKey)
        .setOrigin(0, 0)
        .setTileScale(0.35, 0.35)
        .setDepth(0);
      this.roomLayer.add(grass);

      if (room.tiledMap && this.cache.tilemap.exists(room.tiledMap)) {
        const map = this.make.tilemap({key: room.tiledMap});
        const tileset = map.addTilesetImage('diorama-terrain', 'diorama-terrain', 64, 64, 2, 4);
        if (tileset) {
          const groundLayer = map.createLayer('Ground', tileset, OX, OY);
          if (groundLayer) {
            groundLayer.setDepth(0.6);
            this.roomLayer.add(groundLayer);
            this.tilemapLayers.push(groundLayer);
          }
          const plateauLayer = map.createLayer('Plateau', tileset, OX, OY);
          if (plateauLayer) {
            plateauLayer.setDepth(0.8);
            this.roomLayer.add(plateauLayer);
            this.tilemapLayers.push(plateauLayer);
          }
          const pathsLayer = map.createLayer('Paths', tileset, OX, OY);
          if (pathsLayer) {
            pathsLayer.setDepth(1.0);
            this.roomLayer.add(pathsLayer);
            this.tilemapLayers.push(pathsLayer);
          }
        }
        this.activeTilemap = map;
      }

      // Raised grassy cliff rim along the northern overworld horizon + carved stairs + animated waterfall
      const rim = room.decor?.cliffRim;
      if (rim) {
        const rimTexKey = `tile-${(rim.tile || 'tile_cliff_wall').replace(/_/g, '-')}`;
        const rimH = rim.heightPx || 98;
        if (this.textures.exists(rimTexKey)) {
          const srcImg = this.textures.get(rimTexKey).getSourceImage();
          const scale = rimH / Math.max(1, srcImg.height);
          const cliffRim = this.add.tileSprite(0, 0, worldW, rimH, rimTexKey)
            .setOrigin(0, 0)
            .setTileScale(scale, scale)
            .setDepth(1.2);
          this.roomLayer.add(cliffRim);
        }
        for (const st of rim.stairs || []) {
          const pos = this.cellToWorld(st.x, st.y);
          const sp = this.add.sprite(pos.x, pos.y, 'dungeon', st.assetId).setOriginFromFrame().setDepth(2.2);
          sp.setScale((st.width || 76) / Math.max(1, sp.width));
          this.roomLayer.add(sp);
        }
        for (const wf of rim.waterfalls || []) {
          const pos = this.cellToWorld(wf.x, wf.y);
          const sp = this.add.sprite(pos.x, pos.y, 'dungeon', wf.frame || 'vfx_waterfall_0')
            .setOriginFromFrame()
            .setDepth(2.5);
          sp.setScale((wf.width || 66) / Math.max(1, sp.width));
          if (wf.animKey && this.anims.exists(wf.animKey)) sp.play(wf.animKey);
          this.roomLayer.add(sp);
        }
      }

      for (const pond of room.decor?.waterPonds || []) {
        const pos = this.cellToWorld(pond.x, pond.y);
        const sp = this.add.sprite(pos.x, pos.y, 'dungeon', pond.frame || 'water_shoreline_0').setDepth(1.8);
        sp.setScale((pond.width || 132) / Math.max(1, sp.width));
        if (pond.animKey && this.anims.exists(pond.animKey)) sp.play(pond.animKey);
        this.roomLayer.add(sp);
      }

      for (const fp of room.decor?.floorPaths || []) {
        const px = OX + fp.x * CELL;
        const py = OY + fp.y * CELL;
        const pw = fp.width * CELL;
        const ph = fp.height * CELL;
        if (fp.nineslice && this.textures.get('dungeon').has(fp.nineslice)) {
          const fr = this.textures.getFrame('dungeon', fp.nineslice);
          // Scale the high-res 384px 9-slice down to crisp diorama cobblestone scale so rounded grassy rims never clip
          const nsScale = 0.34;
          const sliceX = Math.max(16, Math.round(fr.width * 0.22));
          const sliceY = Math.max(16, Math.round(fr.height * 0.22));
          const unscaledW = Math.max(sliceX * 2 + 8, Math.round(pw / nsScale));
          const unscaledH = Math.max(sliceY * 2 + 8, Math.round(ph / nsScale));
          const ns = this.add.nineslice(px, py, 'dungeon', fp.nineslice, unscaledW, unscaledH, sliceX, sliceX, sliceY, sliceY)
            .setOrigin(0, 0)
            .setScale(nsScale)
            .setAlpha(fp.alpha ?? 0.96)
            .setDepth(1.4);
          this.roomLayer.add(ns);
        } else {
          const tileKey = `tile-${(fp.tile || 'floor').replace(/_/g, '-')}`;
          const pathTile = this.add.tileSprite(
            px,
            py,
            pw,
            ph,
            this.textures.exists(tileKey) ? tileKey : 'tile-floor'
          )
            .setOrigin(0, 0)
            .setTileScale(0.24, 0.24)
            .setAlpha(fp.alpha ?? 0.86)
            .setDepth(1.4);
          this.roomLayer.add(pathTile);
        }
      }
    } else {
      this.cameras.main.setBackgroundColor('#25343d');
      let hasTiledFloorLayer = false;
      if (room.tiledMap && this.cache.tilemap.exists(room.tiledMap)) {
        const map = this.make.tilemap({key: room.tiledMap});
        const tileset = map.addTilesetImage('diorama-terrain', 'diorama-terrain', 64, 64, 2, 4);
        if (tileset) {
          const floorLayer = map.createLayer('Floor', tileset, OX, OY);
          if (floorLayer) {
            floorLayer.setDepth(1.5);
            this.roomLayer.add(floorLayer);
            this.tilemapLayers.push(floorLayer);
            hasTiledFloorLayer = true;
          }
        }
        this.activeTilemap = map;
      }

      let shell = null;
      if (room.runtimeWallBaker) {
        const floorId = room.floorTile || 'floor';
        const faceId = room.wallFaceTile || 'wall_face';
        const capId = room.wallCapTile || 'wall_cap';
        const nativeFaceSize =
          this.cfg.catalogMeta.assets[faceId]?.nativeSize ||
          this.cfg.catalogMeta.assets.wall_face.nativeSize;
        const compiled = compileDioramaWallLayout({
          width: room.grid.width,
          height: room.grid.height,
          cutouts: room.grid.cutouts || [],
          partitions: room.grid.partitions || [],
          gates: room.gate ? [room.gate.passageCell] : [],
          nativeFaceSize,
        });
        shell = bakeDioramaWallTextures(this, room.id, compiled, {
          palette: room.palette || {},
          floorTextureKey: getTileTextureKey(floorId),
          faceTextureKey: getTileTextureKey(faceId),
          capTextureKey: getTileTextureKey(capId),
          nativeFaceSize,
          paintFloor: !hasTiledFloorLayer,
        });
      } else {
        shell = ensureBakedRoomShell(this, this.cfg, room.id);
      }

      if (shell) {
        this.activeBakedBgKey = shell.bgKey;
        const [bx, by] = shell.bounds;
        const bgImg = this.add.image(OX + bx, OY + by, shell.bgKey).setOrigin(0, 0).setDepth(2);
        this.roomLayer.add(bgImg);

        this.fgWallSprite = this.add.image(OX + bx, OY + by, shell.fgKey).setOrigin(0, 0).setDepth(30);
        this.roomLayer.add(this.fgWallSprite);

        if (shell.lintelKey && shell.occlusionRect) {
          const [lx, ly] = shell.occlusionRect;
          this.lintelSprite = this.add.image(OX + lx, OY + ly, shell.lintelKey)
            .setOrigin(0, 0)
            .setDepth(28)
            .setVisible(false);
          this.roomLayer.add(this.lintelSprite);
        }

        if (room.gate) {
          const leaf = shell.primaryGate
            ? shell.primaryGate.opening.leaf_rect
            : this.cfg.walls.gate.opening.leaf_rect;
          const doorAsset =
            room.gate.doorAssetId && this.textures.get('dungeon').has(room.gate.doorAssetId)
              ? room.gate.doorAssetId
              : 'door_closed';
          this.doorSprite = this.add.sprite(OX + leaf[0], OY + leaf[1], 'dungeon', doorAsset)
            .setOrigin(0, 0)
            .setDisplaySize(leaf[2], leaf[3])
            .setDepth(4);
          if (doorAsset === 'door_closed') {
            this.doorSprite.setTint(hexToInt(room.palette?.doorClosed || '#c0ecff'));
          }
          this.roomLayer.add(this.doorSprite);
        }
      }

      // Wall torches & banners
      let torchIdx = 0;
      for (const d of room.decor?.wall || []) {
        const wx = OX + d.cellX * CELL;
        const wy = OY + d.wallY + 12;
        const useAnimatedTorch =
          d.assetId === 'wall_torch' &&
          this.anims.exists('dungeon-torch-flicker') &&
          this.textures.get('dungeon').has('prop_dungeon_torch_lit_0');
        const sp = this.add.sprite(wx, wy, 'dungeon', useAnimatedTorch ? 'prop_dungeon_torch_lit_0' : d.assetId).setDepth(5);
        sp.setScale(d.width / sp.width);
        if (useAnimatedTorch) {
          sp.play('dungeon-torch-flicker');
          this.entityViews.ambientAnims.push({propId: `wall_torch_${torchIdx}`, anim: 'dungeon-torch-flicker', sprite: sp});
        }
        this.roomLayer.add(sp);
        if (d.glow) {
          const glow = this.add.image(wx, wy - 6, 'glow-warm')
            .setDisplaySize(86, 86)
            .setBlendMode(Phaser.BlendModes.ADD)
            .setAlpha(0.28)
            .setDepth(6);
          this.roomLayer.add(glow);
          this.torchGlows.push(glow);
          this.pointLightRig?.addLight({
            id: `wall_torch_${torchIdx++}`,
            x: wx,
            y: wy,
            preset: 'torch',
          });
        }
      }

      // Floor decor: grates & rugs
      for (const fp of room.decor?.floor || []) {
        const pos = this.cellToWorld(fp.x, fp.y);
        if (fp.assetId === 'floor_rug') {
          const rugShadow = this.add.rectangle(pos.x + 2, pos.y + 4, fp.width - 4, 48, 0x1a120a, 0.22).setDepth(3.5);
          this.roomLayer.add(rugShadow);
        }
        const sp = this.add.sprite(pos.x, pos.y, 'dungeon', fp.assetId).setDepth(4);
        sp.setScale(fp.width / sp.width);
        this.roomLayer.add(sp);
      }

      // Abyssal dungeon pits
      for (const pit of room.pits || []) {
        const px = OX + pit.x * CELL;
        const py = OY + pit.y * CELL;
        const pw = pit.width * CELL;
        const ph = pit.height * CELL;
        const rim = this.add.rectangle(px - 3, py - 3, pw + 6, ph + 6, 0x0b1016, 0.96)
          .setOrigin(0, 0)
          .setStrokeStyle(2, 0x3b4d5e, 0.85)
          .setDepth(3.1);
        this.roomLayer.add(rim);
        const texKey = `tile-${(pit.tile || 'tile_dungeon_pit').replace(/_/g, '-')}`;
        if (this.textures.exists(texKey)) {
          const ts = this.add.tileSprite(px, py, pw, ph, texKey)
            .setOrigin(0, 0)
            .setTileScale(0.28, 0.28)
            .setDepth(3.2);
          this.roomLayer.add(ts);
        } else {
          this.roomLayer.add(this.add.rectangle(px, py, pw, ph, 0x0d131a, 1).setOrigin(0, 0).setDepth(3.2));
        }
        const lip = this.add.rectangle(px, py, pw, 8, 0x000000, 0.45).setOrigin(0, 0).setDepth(3.3);
        this.roomLayer.add(lip);
      }
    }

    // Plate & Crate
    if (room.plate) {
      this.plateSprite = this.add.sprite(OX + room.plate.x * CELL, OY + room.plate.y * CELL, 'dungeon', 'plate')
        .setOrigin(0, 0)
        .setDisplaySize(CELL, CELL * 0.7)
        .setDepth(5);
      this.roomLayer.add(this.plateSprite);
    }
    if (room.crate) {
      this.crateShadow = this.add.ellipse(0, 0, 58, 20, 0x000000, 0.38).setDepth(9);
      this.crateSprite = this.add.sprite(0, 0, 'dungeon', 'crate')
        .setOrigin(0.5, 1)
        .setDisplaySize(CELL, 72)
        .setDepth(12);
      this.roomLayer.add(this.crateShadow);
      this.roomLayer.add(this.crateSprite);
    }

    // Crystal switches & color barriers
    for (const sw of room.crystalSwitches) {
      const pos = this.cellToWorld(sw.x, sw.y);
      const glow = this.add.image(pos.x, pos.y - 14, 'glow-blue').setDisplaySize(88, 60).setDepth(8);
      const shadow = this.add.ellipse(pos.x, pos.y - 2, 42, 16, 0x000000, 0.34).setDepth(8.5);
      const sp = this.add.sprite(pos.x, pos.y, 'dungeon', sw.assetId).setOriginFromFrame();
      sp.setScale(sw.width / sp.width).setDepth(10 + pos.y * 0.01);
      this.roomLayer.add(glow);
      this.roomLayer.add(shadow);
      this.roomLayer.add(sp);
      const pointLight = this.pointLightRig?.addLight({
        id: `crystal_switch_${sw.id}`,
        x: pos.x,
        y: pos.y,
        preset: 'crystal_blue',
      });
      this.entityViews.switches.set(sw.id, {sprite: sp, glow, pointLight});
    }
    for (const b of room.barriers) {
      const bp = this.cellToWorld(b.x, b.y);
      const rect = this.add.rectangle(bp.x, bp.y, 48, 48, b.color === 'blue' ? 0x2a84e8 : 0xe24a5e, 0.9)
        .setStrokeStyle(3, 0x1e2530)
        .setDepth(9);
      this.roomLayer.add(rect);
      this.entityViews.barriers.push({id: b.id, color: b.color, node: rect});
    }

    // Spike traps
    for (const st of room.spikeTraps) {
      const pos = this.cellToWorld(st.x, st.y);
      const base = this.add.sprite(pos.x, pos.y, 'dungeon', st.baseAssetId || 'plate').setDepth(4);
      base.setScale(st.width / base.width).setTint(0x9b9286).setAlpha(0.72);
      const sp = this.add.sprite(pos.x, pos.y, 'dungeon', st.assetId).setDepth(5);
      sp.setScale(st.width / sp.width);
      this.roomLayer.add(base);
      this.roomLayer.add(sp);
      this.entityViews.spikes.push({id: st.id, sprite: sp});
    }

    // Stairs & doorway mats
    for (const st of room.stairs) {
      const pos = this.cellToWorld(st.x, st.y);
      const sp = this.add.sprite(pos.x, pos.y, 'dungeon', st.assetId).setDepth(5);
      sp.setScale((st.width || 62) / sp.width);
      const hint = this.add.text(pos.x, pos.y - 34, st.cueLabel || '[E] 楼梯', {
        fontSize: '11px',
        fontStyle: 'bold',
        color: '#ffe69c',
        backgroundColor: '#101d26cc',
        padding: {x: 5, y: 2},
      }).setOrigin(0.5).setDepth(26).setVisible(false);
      this.roomLayer.add(sp);
      this.roomLayer.add(hint);
      this.entityViews.stairs.push({id: st.id, x: st.x, y: st.y, radius: st.radius || 1.05, hint});
    }

    // Portals
    for (const p of room.portals) {
      const pos = this.cellToWorld(p.x, p.y);
      const glow = this.add.image(pos.x, pos.y - 6, 'glow-blue').setDisplaySize(128, 80).setDepth(5);
      const sp = this.add.sprite(pos.x, pos.y, 'dungeon', p.assetId).setDepth(6);
      sp.setScale((p.width || 68) / sp.width);
      this.roomLayer.add(glow);
      this.roomLayer.add(sp);
      const pointLight = this.pointLightRig?.addLight({
        id: `portal_${p.id}`,
        x: pos.x,
        y: pos.y,
        preset: 'portal',
      });
      this.entityViews.portals.push({id: p.id, sprite: sp, glow, pointLight, baseScale: sp.scaleX});
    }

    // Elder NPC
    if (room.elder) {
      const ep = this.cellToWorld(room.elder.x, room.elder.y);
      const shadow = this.add.ellipse(ep.x, ep.y - 2, 44, 15, 0x000000, 0.36).setDepth(9);
      const hasElderAnim = this.anims.exists('elder-idle') && this.textures.get('dungeon').has('npc_elder_anim_0');
      const sp = this.add.sprite(ep.x, ep.y, 'dungeon', hasElderAnim ? 'npc_elder_anim_0' : room.elder.assetId)
        .setOriginFromFrame();
      const elderDefaultW = this.cfg.catalogMeta.animSheets?.npc_elder_anim?.displayWidth || 58;
      const baseScale = hasElderAnim
        ? getActorScale(this.cfg) * ((room.elder.width || elderDefaultW) / elderDefaultW)
        : (room.elder.width || 58) / Math.max(1, sp.width);
      sp.setScale(baseScale).setDepth(10 + ep.y * 0.01);
      if (hasElderAnim) sp.play('elder-idle');
      const cue = this.add.text(ep.x, ep.y - sp.displayHeight - 10, 'E 对话', {
        fontSize: '11px',
        fontStyle: 'bold',
        color: '#ffe69c',
        backgroundColor: '#0f1c24cc',
        padding: {x: 6, y: 3},
      }).setOrigin(0.5).setDepth(26).setVisible(false);
      this.roomLayer.add(shadow);
      this.roomLayer.add(sp);
      this.roomLayer.add(cue);
      this.elderView = {sprite: sp, baseY: ep.y, baseScale, animated: hasElderAnim, cue};
    }

    // Town NPCs (Shopkeeper, Blacksmith, Villager, etc.)
    for (const npc of room.npcs || []) {
      const np = this.cellToWorld(npc.x, npc.y);
      const shadow = this.add.ellipse(np.x, np.y - 2, 40, 14, 0x000000, 0.34).setDepth(9);
      const sheetMeta = npc.animSheet ? this.cfg.catalogMeta.animSheets?.[npc.animSheet] : null;
      const firstFrame = sheetMeta?.frameNames?.[0] || npc.assetId || 'npc_elder_anim_0';
      const hasNpcAnim = Boolean(npc.idleAnim && this.anims.exists(npc.idleAnim) && this.textures.get('dungeon').has(firstFrame));
      const sp = this.add.sprite(np.x, np.y, 'dungeon', firstFrame).setOriginFromFrame();
      const baseScale = hasNpcAnim
        ? getActorScale(this.cfg)
        : (npc.width || 48) / Math.max(1, sp.width);
      sp.setScale(baseScale).setDepth(10 + np.y * 0.01);
      if (hasNpcAnim) sp.play(npc.idleAnim);
      const cue = this.add.text(np.x, np.y - sp.displayHeight - 10, npc.shopCost != null ? 'E 交易/对话' : 'E 对话', {
        fontSize: '11px',
        fontStyle: 'bold',
        color: '#ffe69c',
        backgroundColor: '#0f1c24cc',
        padding: {x: 6, y: 3},
      }).setOrigin(0.5).setDepth(26).setVisible(false);
      this.roomLayer.add(shadow);
      this.roomLayer.add(sp);
      this.roomLayer.add(cue);
      this.entityViews.npcs.set(npc.id, {
        sprite: sp,
        shadow,
        cue,
        baseY: np.y,
        baseScale,
        idleAnim: npc.idleAnim || null,
        talkAnim: npc.talkAnim || null,
        walkAnimPrefix: npc.walkAnimPrefix || null,
        animated: hasNpcAnim,
      });
    }

    // Quest Key & Quest Chest
    if (room.questKey) {
      const kp = this.cellToWorld(room.questKey.x, room.questKey.y);
      const glow = this.add.image(kp.x, kp.y - 4, 'glow-warm').setDisplaySize(64, 44).setDepth(8);
      const sp = this.add.sprite(kp.x, kp.y, 'dungeon', room.questKey.assetId).setDepth(11);
      sp.setScale((room.questKey.width || 40) / sp.width);
      this.roomLayer.add(glow);
      this.roomLayer.add(sp);
      this.questKeyView = {sprite: sp, glow, baseY: kp.y};
    }
    if (room.questChest) {
      const cp = this.cellToWorld(room.questChest.x, room.questChest.y);
      const glow = this.add.image(cp.x, cp.y - 16, 'glow-warm').setDisplaySize(108, 72).setDepth(8).setVisible(false);
      const shadow = this.add.ellipse(cp.x, cp.y - 3, 52, 18, 0x000000, 0.38).setDepth(9);
      const sp = this.add.sprite(cp.x, cp.y, 'dungeon', room.questChest.closedAssetId).setOriginFromFrame();
      sp.setScale((room.questChest.width || 58) / sp.width).setDepth(10 + cp.y * 0.01);
      this.roomLayer.add(glow);
      this.roomLayer.add(shadow);
      this.roomLayer.add(sp);
      this.questChestView = {sprite: sp, glow, cfg: room.questChest};
    }

    // Interactive dungeon braziers (unlit -> lit flame + PointLight)
    for (const b of room.braziers || []) {
      const pos = this.cellToWorld(b.x, b.y);
      const shadow = this.add.ellipse(pos.x, pos.y - 3, 38, 13, 0x000000, 0.34).setDepth(5);
      const glow = this.add.image(pos.x, pos.y - 28, 'glow-warm')
        .setDisplaySize(116, 86)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setAlpha(0.36)
        .setDepth(5.6)
        .setVisible(Boolean(b.lit));
      const frame = b.lit && this.textures.get('dungeon').has('prop_brazier_lit_0')
        ? 'prop_brazier_lit_0'
        : 'prop_brazier_unlit';
      const sp = this.add.sprite(pos.x, pos.y, 'dungeon', frame).setOriginFromFrame();
      if (b.lit && this.anims.exists('brazier-flame')) {
        sp.setScale(getActorScale(this.cfg)).play('brazier-flame');
      } else {
        sp.setScale((b.width || 52) / Math.max(1, sp.width));
      }
      sp.setDepth(10 + pos.y * 0.01);
      this.roomLayer.add(shadow);
      this.roomLayer.add(glow);
      this.roomLayer.add(sp);
      const pointLight = b.lit
        ? this.pointLightRig?.addLight({id: `brazier_${b.id}`, x: pos.x, y: pos.y - 16, preset: 'torch'})
        : null;
      this.entityViews.braziers.set(b.id, {sprite: sp, shadow, glow, pointLight, lit: Boolean(b.lit), width: b.width || 52, pos});
    }

    // Cracked collapsing floor tiles
    for (const cf of room.crackedFloors || []) {
      const px = OX + cf.x * CELL;
      const py = OY + cf.y * CELL;
      const pw = cf.width * CELL;
      const ph = cf.height * CELL;
      const cx = px + pw * 0.5;
      const cy = py + ph * 0.5;
      const pitBg = this.textures.exists('tile-dungeon-pit')
        ? this.add.tileSprite(px, py, pw, ph, 'tile-dungeon-pit').setOrigin(0, 0).setTileScale(0.28, 0.28).setDepth(3.2).setVisible(cf.state === 'collapsed')
        : this.add.rectangle(px, py, pw, ph, 0x0d131a, 1).setOrigin(0, 0).setDepth(3.2).setVisible(cf.state === 'collapsed');
      const sp = this.add.sprite(cx, cy, 'dungeon', 'prop_cracked_floor')
        .setOriginFromFrame()
        .setDepth(3.9)
        .setVisible(cf.state !== 'collapsed');
      sp.setScale(pw / Math.max(1, sp.width));
      this.roomLayer.add(pitBg);
      this.roomLayer.add(sp);
      this.entityViews.crackedFloors.set(cf.id, {sprite: sp, pitBg, baseX: cx, baseY: cy});
    }

    // Weighted / timed switches
    for (const ts of room.timedSwitches || []) {
      const pos = this.cellToWorld(ts.x, ts.y);
      const glow = this.add.image(pos.x, pos.y - 4, 'glow-blue').setDisplaySize(76, 54).setDepth(4.2).setVisible(Boolean(ts.active));
      const sp = this.add.sprite(pos.x, pos.y, 'dungeon', ts.assetId || 'prop_timed_switch').setOriginFromFrame().setDepth(4.5);
      sp.setScale((ts.width || 52) / Math.max(1, sp.width));
      this.roomLayer.add(glow);
      this.roomLayer.add(sp);
      this.entityViews.timedSwitches.set(ts.id, {sprite: sp, glow});
    }

    // Pushable statues / blocks
    for (const blk of room.pushBlocks || []) {
      const cx = OX + (blk.visualX + 0.5) * CELL;
      const cy = OY + (blk.visualY + 0.94) * CELL;
      const shadow = this.add.ellipse(cx, cy - 3, 46, 16, 0x000000, 0.34).setDepth(9);
      const sp = this.add.sprite(cx, cy, 'dungeon', blk.assetId || 'prop_movable_statue').setOriginFromFrame();
      sp.setScale((blk.width || 58) / Math.max(1, sp.width)).setDepth(10 + cy * 0.01);
      this.roomLayer.add(shadow);
      this.roomLayer.add(sp);
      this.entityViews.pushBlocks.set(blk.id, {sprite: sp, shadow});
    }

    // Room props (buildings, trees, fences, flowers, barrels, rocks, bushes, lanterns)
    for (const prop of room.props) {
      const pos = this.cellToWorld(prop.x, prop.y);
      if (prop.revealsSecret) {
        const breach = this.add.rectangle(pos.x, pos.y - 26, Math.max(44, (prop.width || 68) * 0.68), 46, 0x0b1016, 0.94)
          .setStrokeStyle(2, 0x4b3f33, 0.85)
          .setDepth(3.8);
        this.roomLayer.add(breach);
      }
      if (prop.broken) continue;
      const isBridge = Boolean(prop.bridge);
      const isLedge = Boolean(prop.oneWayJump);
      const isFloor = prop.layer === 'floor';
      let shadow = null;
      if (!isFloor && !isBridge && !isLedge) {
        const sw = Math.max(26, prop.width * 0.5);
        shadow = this.add.ellipse(pos.x, pos.y - 3, sw, Math.max(10, sw * 0.34), 0x000000, 0.3).setDepth(5);
        this.roomLayer.add(shadow);
      }
      let glow = null;
      if (prop.glow) {
        glow = this.add.image(pos.x, pos.y - 16, 'glow-warm')
          .setDisplaySize(120, 76)
          .setBlendMode(Phaser.BlendModes.ADD)
          .setAlpha(0.36)
          .setDepth(5.5);
        this.roomLayer.add(glow);
        this.torchGlows.push(glow);
      }
      const lightPreset = prop.lightPreset || inferLightPreset(prop.assetId) || (prop.glow ? 'lantern' : null);
      const pointLight = lightPreset
        ? this.pointLightRig?.addLight({
            id: `prop_${prop.id}`,
            x: pos.x,
            y: pos.y,
            preset: lightPreset,
          })
        : null;
      const atlas = this.textures.get('dungeon');
      let initialPropFrame = prop.assetId;
      let propAmbientAnim = null;
      if (prop.assetId === 'prop_tree' && this.anims.exists('tree-wind-sway') && atlas.has('nature_tree_wind_sway_0')) {
        initialPropFrame = 'nature_tree_wind_sway_0';
        propAmbientAnim = 'tree-wind-sway';
      } else if (
        (prop.assetId === 'nature_flowers_yellow' || prop.assetId === 'nature_flowers_pink') &&
        this.anims.exists('flowers-wind-sway') &&
        atlas.has('nature_flowers_sway_0')
      ) {
        initialPropFrame = 'nature_flowers_sway_0';
        propAmbientAnim = 'flowers-wind-sway';
      } else if (
        prop.assetId === 'prop_plaza_fountain' &&
        this.anims.exists('plaza-fountain-flow') &&
        atlas.has('prop_plaza_fountain_0')
      ) {
        initialPropFrame = 'prop_plaza_fountain_0';
        propAmbientAnim = 'plaza-fountain-flow';
      } else if (
        prop.assetId === 'prop_campfire_lit' &&
        this.anims.exists('campfire-flame-flicker') &&
        atlas.has('prop_campfire_lit_0')
      ) {
        initialPropFrame = 'prop_campfire_lit_0';
        propAmbientAnim = 'campfire-flame-flicker';
      }
      const sp = this.add.sprite(pos.x, pos.y, 'dungeon', initialPropFrame).setOriginFromFrame();
      sp.setScale(prop.width / Math.max(1, sp.width));
      if (prop.flip) sp.setFlipX(true);
      sp.setDepth(isBridge ? 4.5 : isFloor ? 4 : isLedge ? 4.8 : 10 + pos.y * 0.01);
      if (propAmbientAnim) {
        sp.play(propAmbientAnim);
        this.entityViews.ambientAnims.push({propId: prop.id, anim: propAmbientAnim, sprite: sp});
      }
      this.roomLayer.add(sp);
      if (
        (prop.assetId === 'prop_interior_hearth' || prop.assetId === 'prop_inn_stove') &&
        this.anims.exists('hearth-flame-flicker') &&
        atlas.has('prop_hearth_flame_smoke_0')
      ) {
        const flameSp = this.add.sprite(pos.x, pos.y - 10, 'dungeon', 'prop_hearth_flame_smoke_0').setOriginFromFrame();
        flameSp.setScale(44 / Math.max(1, flameSp.width)).setDepth(sp.depth + 0.05);
        flameSp.play('hearth-flame-flicker');
        this.roomLayer.add(flameSp);
        this.entityViews.ambientAnims.push({propId: prop.id, anim: 'hearth-flame-flicker', sprite: flameSp});
      }
      if (
        (prop.assetId === 'prop_cottage' || prop.assetId === 'building_house_blue' || prop.assetId === 'building_inn') &&
        this.anims.exists('chimney-smoke-puff') &&
        atlas.has('prop_hearth_flame_smoke_2')
      ) {
        const smokeSp = this.add
          .sprite(pos.x + sp.displayWidth * 0.22, pos.y - sp.displayHeight * 0.84, 'dungeon', 'prop_hearth_flame_smoke_2')
          .setOriginFromFrame()
          .setAlpha(0.84);
        smokeSp.setScale(34 / Math.max(1, smokeSp.width)).setDepth(sp.depth + 0.08);
        smokeSp.play('chimney-smoke-puff');
        this.roomLayer.add(smokeSp);
        this.entityViews.ambientAnims.push({propId: prop.id, anim: 'chimney-smoke-puff', sprite: smokeSp});
      }
      this.entityViews.props.set(prop.id, {sprite: sp, shadow, glow, pointLight});
    }

    // Enemies
    for (const enemy of room.enemies) {
      if (!enemy.alive) continue;
      this.createEnemyView(enemy);
    }

    // Hero
    const hPos = this.cellToWorld(room.hero.x, room.hero.y);
    this.heroShadow = this.add.ellipse(hPos.x, hPos.y - 2, 34, 12, 0x000000, 0.34).setDepth(9);
    this.heroChargeRing = this.add.circle(hPos.x, hPos.y - 12, 30, 0xffe46b, 0.14)
      .setStrokeStyle(3, 0xfff099, 0.9)
      .setDepth(9.5)
      .setVisible(false);
    this.heroSprite = this.add.sprite(hPos.x, hPos.y, 'dungeon', `hero_idle_${room.hero.facing}_0`);
    this.heroSprite.setOriginFromFrame();
    this.heroSprite.setScale(getActorScale(this.cfg));
    this.heroSprite.setDepth(10 + hPos.y * 0.01);
    this.heroCarriedSprite = this.add.sprite(hPos.x, hPos.y - 64, 'dungeon', 'prop_barrel')
      .setOrigin(0.5, 0.85)
      .setVisible(false)
      .setDepth(10.1 + hPos.y * 0.01);
    this.roomLayer.add(this.heroShadow);
    this.roomLayer.add(this.heroChargeRing);
    this.roomLayer.add(this.heroSprite);
    this.roomLayer.add(this.heroCarriedSprite);

    // Camera follow for scrolling Tiled / large rooms (> 12x8), static framing for classic 12x8 rooms
    if (worldW > STAGE_W || worldH > STAGE_H) {
      this.cameras.main.setBounds(0, 0, worldW, worldH);
      this.cameras.main.startFollow(this.heroSprite, true, 0.16, 0.16);
    } else {
      this.cameras.main.stopFollow();
      this.cameras.main.setBounds(0, 0, STAGE_W, STAGE_H);
      this.cameras.main.setScroll(0, 0);
    }
  }

  createEnemyView(enemy) {
    const pos = this.cellToWorld(enemy.x, enemy.y);
    const shadowW =
      enemy.profile === 'crimson_knight_boss' ||
      enemy.profile === 'moss_guardian_boss' ||
      enemy.profile === 'astral_archmage_boss' ||
      enemy.profile === 'astral_dragon_boss'
        ? 86
        : enemy.profile === 'golem_boss' ||
            enemy.profile === 'serpent_moldorm_boss' ||
            enemy.profile === 'slime_king_boss'
          ? 78
          : enemy.profile === 'slime_boss' || enemy.profile === 'boar_charge'
            ? 54
            : 36;
    const shadow = this.add.ellipse(pos.x, pos.y - 3, shadowW, Math.round(shadowW * 0.34), 0x000000, 0.36).setDepth(8);
    this.roomLayer.add(shadow);

    let telegraph = null;
    if (enemy.profile === 'golem_boss') {
      telegraph = this.add.circle(pos.x, pos.y - 4, (enemy.slamRadius || 1.55) * CELL, 0xff7838, 0.16)
        .setStrokeStyle(3, 0xffb347, 0.85)
        .setDepth(7)
        .setVisible(false);
      this.roomLayer.add(telegraph);
    } else if (enemy.profile === 'moss_guardian_boss') {
      telegraph = this.add.circle(pos.x, pos.y - 4, (enemy.slamRadius || 1.65) * CELL, 0x38d8b0, 0.18)
        .setStrokeStyle(3, 0x7effd4, 0.9)
        .setDepth(7)
        .setVisible(false);
      this.roomLayer.add(telegraph);
    } else if (enemy.profile === 'astral_archmage_boss') {
      telegraph = this.add.circle(pos.x, pos.y - 4, 1.45 * CELL, 0x9b6bff, 0.18)
        .setStrokeStyle(3, 0x9ee8ff, 0.92)
        .setDepth(7)
        .setVisible(false);
      this.roomLayer.add(telegraph);
    } else if (enemy.profile === 'serpent_moldorm_boss') {
      telegraph = this.add.circle(pos.x, pos.y - 4, 1.25 * CELL, 0xf3a83b, 0.18)
        .setStrokeStyle(3, 0xffdd78, 0.92)
        .setDepth(7)
        .setVisible(false);
      this.roomLayer.add(telegraph);
    } else if (enemy.profile === 'slime_king_boss') {
      telegraph = this.add.circle(pos.x, pos.y - 4, (enemy.slamRadius || 1.85) * CELL, 0x38d8c8, 0.18)
        .setStrokeStyle(3, 0xffe478, 0.92)
        .setDepth(7)
        .setVisible(false);
      this.roomLayer.add(telegraph);
    } else if (enemy.profile === 'astral_dragon_boss') {
      telegraph = this.add.circle(pos.x, pos.y - 4, 1.85 * CELL, 0x7c5cff, 0.18)
        .setStrokeStyle(3, 0x7ef7ff, 0.92)
        .setDepth(7)
        .setVisible(false);
      this.roomLayer.add(telegraph);
    } else if (enemy.profile === 'crimson_knight_boss') {
      telegraph = this.add.circle(pos.x, pos.y - 4, (enemy.slamRadius || 1.75) * CELL, 0xdc3858, 0.18)
        .setStrokeStyle(3, 0xff6b88, 0.9)
        .setDepth(7)
        .setVisible(false);
      this.roomLayer.add(telegraph);
    } else if (enemy.profile === 'mushroom_hopper') {
      telegraph = this.add.circle(pos.x, pos.y - 4, (enemy.slamRadius || 1.35) * CELL, 0xb874e8, 0.16)
        .setStrokeStyle(2, 0xe0a8ff, 0.82)
        .setDepth(7)
        .setVisible(false);
      this.roomLayer.add(telegraph);
    } else if (enemy.profile === 'slime_boss') {
      telegraph = this.add.ellipse(pos.x, pos.y - 7, 74, 42, 0xf39242, 0.25).setDepth(7).setVisible(false);
      this.roomLayer.add(telegraph);
    }

    const atlas = this.textures.get('dungeon');
    const animSheetMap = {
      golem_boss: {sheet: 'boss_golem_idle', frame: 'boss_golem_idle_0', anim: 'boss-golem-idle', defW: 116},
      bat_orbit: {sheet: 'enemy_bat_flap', frame: 'enemy_bat_flap_0', anim: 'bat-flap', defW: 48},
      boar_charge: {sheet: 'enemy_boar_anim', frame: 'enemy_boar_anim_0', anim: 'boar-trot', defW: 74},
      goblin_patrol: {sheet: 'enemy_goblin_anim', frame: 'enemy_goblin_anim_0', anim: 'goblin-walk', defW: 62},
      mushroom_hopper: {sheet: 'enemy_mushroom_anim', frame: 'enemy_mushroom_anim_0', anim: 'mushroom-hop', defW: 54},
      skeleton_guard: {sheet: 'enemy_skeleton_anim', frame: 'enemy_skeleton_anim_0', anim: 'skeleton-walk', defW: 64},
      arcane_mage: {sheet: 'enemy_mage_anim', frame: 'enemy_mage_anim_0', anim: 'mage-float', defW: 50},
      crimson_knight_boss: {
        sheet: 'boss_crimson_knight_idle',
        frame: 'boss_crimson_knight_idle_0',
        anim: 'crimson-knight-idle',
        defW: 128,
      },
      moss_guardian_boss: {
        sheet: 'boss_moss_guardian_idle',
        frame: 'boss_moss_guardian_idle_0',
        anim: 'moss-guardian-idle',
        defW: 122,
      },
      astral_archmage_boss: {
        sheet: 'boss_astral_archmage_idle',
        frame: 'boss_astral_archmage_idle_0',
        anim: 'astral-archmage-idle',
        defW: 118,
      },
      serpent_moldorm_boss: {
        sheet: 'boss_serpent_head',
        frame: 'boss_serpent_head_0',
        anim: 'serpent-head-idle',
        defW: 96,
      },
      slime_king_boss: {
        sheet: 'boss_slime_king_idle',
        frame: 'boss_slime_king_idle_0',
        anim: 'slime-king-idle',
        defW: 112,
      },
      astral_dragon_boss: {
        sheet: 'boss_astral_dragon_idle',
        frame: 'boss_astral_dragon_idle_0',
        anim: 'astral-dragon-idle',
        defW: 124,
      },
      mimic_ambush: {
        sheet: 'enemy_mimic_chest',
        frame: 'enemy_mimic_chest_0',
        anim: 'mimic-disguise',
        defW: 56,
      },
    };
    const specAnim = animSheetMap[enemy.profile] || null;
    const hasSheetAnim = Boolean(specAnim && this.anims.exists(specAnim.anim) && atlas.has(specAnim.frame));
    const initialFrame = hasSheetAnim ? specAnim.frame : enemy.assetId;
    const sp = this.add.sprite(pos.x, pos.y, 'dungeon', initialFrame);
    if (enemy.profile !== 'bat_orbit' || hasSheetAnim) sp.setOriginFromFrame();
    const actorScale = getActorScale(this.cfg);
    let baseScale;
    if (hasSheetAnim) {
      const defW = this.cfg.catalogMeta.animSheets?.[specAnim.sheet]?.displayWidth || specAnim.defW;
      baseScale = actorScale * ((enemy.width || defW) / defW);
    } else if (enemy.profile === 'slime_boss') {
      const defW = this.cfg.catalogMeta.assets?.slime_1?.displayWidth || 68;
      baseScale = actorScale * ((enemy.width || defW) / defW);
    } else {
      baseScale = (enemy.width || 64) / Math.max(1, sp.width);
    }
    sp.setScale(baseScale);
    sp.setDepth(enemy.profile === 'bat_orbit' ? 22 : 10 + pos.y * 0.01);
    if (enemy.profile === 'slime_boss') sp.play('slime-idle');
    else if (hasSheetAnim) sp.play(specAnim.anim);
    this.roomLayer.add(sp);

    let hpBg = null;
    let hpFill = null;
    if (enemy.maxHp > 1) {
      hpBg = this.add.rectangle(pos.x, pos.y, 52, 6, 0x131a20, 0.85).setStrokeStyle(1, 0x4b5c68).setDepth(24);
      hpFill = this.add.rectangle(pos.x - 25, pos.y, 50, 4, 0xff6b7a, 1).setOrigin(0, 0.5).setDepth(24.5);
      this.roomLayer.add(hpBg);
      this.roomLayer.add(hpFill);
    }

    let segmentSprites = null;
    let segmentShadows = null;
    if (enemy.profile === 'serpent_moldorm_boss' && Array.isArray(enemy.segments) && enemy.segments.length > 0) {
      segmentSprites = [];
      segmentShadows = [];
      const segWidths = [72, 66, 60, 58];
      enemy.segments.forEach((seg, sIdx) => {
        const sPos = this.cellToWorld(seg.x, seg.y);
        const isTail = seg.kind === 'tail';
        const segFrame = isTail ? 'boss_serpent_seg_2' : sIdx % 2 === 0 ? 'boss_serpent_seg_0' : 'boss_serpent_seg_1';
        const segAnim = isTail ? 'serpent-tail-glow' : 'serpent-body-pulse';
        const sw = segWidths[Math.min(sIdx, segWidths.length - 1)];
        const sShadow = this.add.ellipse(sPos.x, sPos.y - 3, sw * 0.72, Math.round(sw * 0.26), 0x000000, 0.32).setDepth(7.8);
        this.roomLayer.add(sShadow);
        segmentShadows.push(sShadow);
        const segSp = this.add.sprite(sPos.x, sPos.y, 'dungeon', atlas.has(segFrame) ? segFrame : initialFrame).setOriginFromFrame();
        segSp.setScale(sw / Math.max(1, segSp.width));
        segSp.setDepth(9.6 + sPos.y * 0.01 - sIdx * 0.002);
        if (this.anims.exists(segAnim) && atlas.has(segFrame)) {
          segSp.play(segAnim);
        }
        this.roomLayer.add(segSp);
        segmentSprites.push(segSp);
      });
    }

    this.entityViews.enemies.set(enemy.id, {
      sprite: sp,
      shadow,
      telegraph,
      segmentSprites,
      segmentShadows,
      hpBg,
      hpFill,
      baseScale,
      animated: hasSheetAnim,
      profile: enemy.profile,
      maxHp: enemy.maxHp,
    });
  }

  spawnVfxSprite(ev) {
    const pos = this.cellToWorld(ev.x, ev.y);
    spawnDioramaVfx(this, this.cfg, {
      x: pos.x,
      y: pos.y,
      assetId: ev.assetId,
      size: ev.size || 76,
      duration: ev.duration || 0.36,
      rise: ev.rise || 0,
      direction: ev.direction || null,
      atlasKey: 'dungeon',
      layer: this.vfxLayer,
      depth: 25,
    });
  }

  spawnPopupText(ev) {
    const pos = this.cellToWorld(ev.x, ev.y);
    const txt = this.add.text(pos.x, pos.y, formatPopup(ev), {
      fontSize: '15px',
      fontStyle: 'bold',
      color: ev.color || '#ffe694',
      stroke: '#12181e',
      strokeThickness: 4,
    }).setOrigin(0.5).setDepth(29);
    this.vfxLayer.add(txt);
    this.tweens.add({
      targets: txt,
      y: pos.y - 24,
      alpha: 0,
      duration: 680,
      onComplete: () => txt.destroy(),
    });
  }

  syncVisuals() {
    const room = this.sim.room;
    const run = this.sim.run;
    const t = room.simTime;

    // Torch glow & WebGL PointLight flicker
    for (let i = 0; i < this.torchGlows.length; i++) {
      this.torchGlows[i].setAlpha(0.24 + Math.sin(t * 7 + i * 1.7) * 0.06);
    }
    this.pointLightRig?.update(t);

    // Door, lintel, & south foreground cutaway alpha
    if (this.doorSprite) this.doorSprite.setVisible(!room.door);
    if (this.lintelSprite) this.lintelSprite.setVisible(room.hero.y < 0);
    if (this.fgWallSprite) {
      const nearSouth = room.hero.y > room.grid.height - 1.1;
      this.fgWallSprite.setAlpha(nearSouth ? 0.35 : 1);
    }

    // Plate & Crate
    if (this.plateSprite) {
      this.plateSprite.setFrame(room.plateDown ? 'plate_pressed' : 'plate');
    }
    if (this.crateSprite && room.crateVisual) {
      const cx = OX + (room.crateVisual.x + 0.5) * CELL;
      const cy = OY + (room.crateVisual.y + 1) * CELL;
      this.crateSprite.setPosition(cx, cy).setDepth(10 + cy * 0.01);
      if (this.crateShadow) this.crateShadow.setPosition(cx, cy - 3);
    }

    // Crystal switches & barriers
    for (const sw of room.crystalSwitches) {
      const view = this.entityViews.switches.get(sw.id);
      if (!view) continue;
      if (run.crystalState === 'red') {
        view.sprite.setTint(0xff8a96);
        view.glow.setTexture('glow-warm');
        view.pointLight?.setColor(LIGHT_PRESETS.crystal_red.color);
      } else {
        view.sprite.clearTint();
        view.glow.setTexture('glow-blue');
        view.pointLight?.setColor(LIGHT_PRESETS.crystal_blue.color);
      }
      view.glow.setAlpha(0.4 + Math.sin(t * 5) * 0.08);
    }
    for (const bv of this.entityViews.barriers) {
      const state = room.barriers.find(b => b.id === bv.id);
      const raised = state ? state.raised : bv.color === run.crystalState;
      bv.node.setAlpha(raised ? 0.92 : 0.22).setScale(raised ? 1 : 0.86);
    }

    // Spike traps
    for (const sv of this.entityViews.spikes) {
      const state = room.spikeTraps.find(s => s.id === sv.id);
      sv.sprite.setVisible(Boolean(state && state.active));
    }

    // Portals & stairs cues
    for (const pv of this.entityViews.portals) {
      const state = room.portals.find(p => p.id === pv.id);
      const active = !state || state.active;
      const pulse = active ? 1 + Math.sin(t * 4.2) * 0.05 : 0.92;
      pv.sprite.setAlpha(active ? 1 : 0.4).setScale(pv.baseScale * pulse);
      pv.glow.setVisible(active).setAlpha(0.45 + Math.sin(t * 4.2) * 0.08);
      pv.pointLight?.setVisible(active);
    }
    for (const stv of this.entityViews.stairs) {
      const near = Math.hypot(room.hero.x - stv.x, room.hero.y - stv.y) <= stv.radius;
      stv.hint.setVisible(near);
    }

    // Elder & Quest items
    if (this.elderView && room.elder) {
      if (this.elderView.animated) {
        const targetAnim = run.dialog ? 'elder-talk' : 'elder-idle';
        if (this.elderView.sprite.anims.currentAnim?.key !== targetAnim && this.anims.exists(targetAnim)) {
          this.elderView.sprite.play(targetAnim, true);
        }
        this.elderView.sprite.setOriginFromFrame();
      } else {
        this.elderView.sprite.setY(this.elderView.baseY + Math.sin(t * 2.4) * 1.5);
      }
      const near = Math.hypot(room.hero.x - room.elder.x, room.hero.y - room.elder.y) <= room.elder.talkRadius + 0.2;
      this.elderView.cue.setVisible(near && !run.dialog);
    }
    for (const npc of room.npcs || []) {
      const nv = this.entityViews.npcs.get(npc.id);
      if (!nv) continue;
      const np = this.cellToWorld(npc.x, npc.y);
      nv.shadow.setPosition(np.x, np.y - 2);
      nv.sprite.setPosition(np.x, np.y).setDepth(10 + np.y * 0.01);
      nv.cue.setPosition(np.x, np.y - nv.sprite.displayHeight - 10);
      const talking = Boolean(run.dialog && run.dialog.npcId === npc.id);
      if (nv.animated) {
        let targetAnim = nv.idleAnim;
        let flipX = false;
        if (talking && nv.talkAnim) {
          targetAnim = nv.talkAnim;
        } else if (npc.moving && nv.walkAnimPrefix) {
          if (npc.facing === 'north') {
            targetAnim = `${nv.walkAnimPrefix}-north`;
          } else if (npc.facing === 'south') {
            targetAnim = `${nv.walkAnimPrefix}-south`;
          } else {
            targetAnim = `${nv.walkAnimPrefix}-side`;
            flipX = npc.facing === 'west';
          }
        }
        if (targetAnim && nv.sprite.anims.currentAnim?.key !== targetAnim && this.anims.exists(targetAnim)) {
          nv.sprite.play(targetAnim, true);
        }
        nv.sprite.setFlipX(flipX);
        nv.sprite.setOriginFromFrame();
      } else {
        nv.sprite.setY(np.y + Math.sin(t * 2.4) * 1.5);
      }
      const near = Math.hypot(room.hero.x - npc.x, room.hero.y - npc.y) <= (npc.talkRadius ?? 1.35) + 0.2;
      nv.cue.setVisible(near && !run.dialog);
    }
    if (this.questKeyView) {
      const visible = Boolean(room.questKey && !room.questKey.collected);
      this.questKeyView.sprite.setVisible(visible).setY(this.questKeyView.baseY + Math.sin(t * 4.6) * 3);
      this.questKeyView.glow.setVisible(visible);
    }
    if (this.questChestView && room.questChest) {
      const opened = room.questChest.opened;
      const targetFrame = opened ? room.questChest.openAssetId : room.questChest.closedAssetId;
      if (this.questChestView.sprite.frame?.name !== targetFrame) {
        this.questChestView.sprite.setFrame(targetFrame);
        this.questChestView.sprite.setOriginFromFrame();
        this.questChestView.sprite.setScale(
          (this.questChestView.cfg.width || 58) / Math.max(1, this.questChestView.sprite.width)
        );
      }
      this.questChestView.glow.setVisible(opened);
    }

    // Breakable / bombable props cleanup
    for (const [id, view] of this.entityViews.props.entries()) {
      const prop = room.props.find(p => p.id === id);
      if (!prop || prop.broken) {
        view.sprite.destroy();
        view.shadow?.destroy();
        view.glow?.destroy();
        view.pointLight?.destroy();
        this.entityViews.props.delete(id);
      }
    }

    // Interactive braziers sync (unlit -> lit animation + dynamic PointLight)
    for (const b of room.braziers || []) {
      const view = this.entityViews.braziers.get(b.id);
      if (!view) continue;
      if (b.lit && !view.lit) {
        view.lit = true;
        if (this.textures.get('dungeon').has('prop_brazier_lit_0')) {
          view.sprite.setFrame('prop_brazier_lit_0');
          view.sprite.setOriginFromFrame();
          view.sprite.setScale(getActorScale(this.cfg));
          if (this.anims.exists('brazier-flame')) view.sprite.play('brazier-flame', true);
        }
        view.glow.setVisible(true);
        if (!view.pointLight) {
          view.pointLight = this.pointLightRig?.addLight({
            id: `brazier_${b.id}`,
            x: view.pos.x,
            y: view.pos.y - 16,
            preset: 'torch',
          });
        }
      }
      if (view.lit) {
        view.glow.setAlpha(0.32 + Math.sin(t * 7.5 + b.x) * 0.08);
      }
    }

    // Cracked floors sync
    for (const cf of room.crackedFloors || []) {
      const view = this.entityViews.crackedFloors.get(cf.id);
      if (!view) continue;
      if (cf.state === 'collapsed') {
        view.sprite.setVisible(false);
        view.pitBg.setVisible(true);
      } else {
        view.pitBg.setVisible(false);
        view.sprite.setVisible(true);
        const shakeX = cf.state === 'crumbling' ? Math.sin(t * 48) * 2.5 : 0;
        view.sprite.setPosition(view.baseX + shakeX, view.baseY);
        if (cf.state === 'crumbling') view.sprite.setTint(0xffcbb0);
        else view.sprite.clearTint();
      }
    }

    // Timed switches sync
    for (const ts of room.timedSwitches || []) {
      const view = this.entityViews.timedSwitches.get(ts.id);
      if (!view) continue;
      view.glow.setVisible(Boolean(ts.active)).setAlpha(ts.weighted ? 0.55 : 0.38 + Math.sin(t * 10) * 0.14);
      if (ts.active) view.sprite.setTint(0x9ff6ff);
      else view.sprite.clearTint();
    }

    // Pushable statues sync
    for (const blk of room.pushBlocks || []) {
      const view = this.entityViews.pushBlocks.get(blk.id);
      if (!view) continue;
      const cx = OX + (blk.visualX + 0.5) * CELL;
      const cy = OY + (blk.visualY + 0.94) * CELL;
      view.sprite.setPosition(cx, cy).setDepth(10 + cy * 0.01);
      view.shadow.setPosition(cx, cy - 3);
    }

    // Enemies sync
    for (const [id, view] of this.entityViews.enemies.entries()) {
      const e = room.enemies.find(item => item.id === id);
      if (!e || !e.alive) {
        if (view.profile === 'golem_boss' && this.anims.exists('boss-golem-crumble')) {
          const crumble = this.add.sprite(view.sprite.x, view.sprite.y, 'dungeon', 'boss_golem_hurt_0')
            .setOriginFromFrame()
            .setScale(view.baseScale)
            .setDepth(view.sprite.depth);
          this.vfxLayer.add(crumble);
          crumble.play('boss-golem-crumble');
          this.tweens.add({
            targets: crumble,
            alpha: 0,
            delay: 550,
            duration: 600,
            onComplete: () => crumble.destroy(),
          });
        } else if (view.profile === 'crimson_knight_boss' && this.textures.get('dungeon').has('boss_crimson_knight_attack_3')) {
          const kneel = this.add.sprite(view.sprite.x, view.sprite.y, 'dungeon', 'boss_crimson_knight_attack_3')
            .setOriginFromFrame()
            .setScale(view.baseScale)
            .setDepth(view.sprite.depth);
          this.vfxLayer.add(kneel);
          this.tweens.add({
            targets: kneel,
            alpha: 0,
            delay: 550,
            duration: 600,
            onComplete: () => kneel.destroy(),
          });
        } else if (view.profile === 'moss_guardian_boss' && this.textures.get('dungeon').has('boss_moss_guardian_attack_3')) {
          const fall = this.add.sprite(view.sprite.x, view.sprite.y, 'dungeon', 'boss_moss_guardian_attack_3')
            .setOriginFromFrame()
            .setScale(view.baseScale)
            .setDepth(view.sprite.depth);
          this.vfxLayer.add(fall);
          this.tweens.add({
            targets: fall,
            alpha: 0,
            delay: 550,
            duration: 600,
            onComplete: () => fall.destroy(),
          });
        } else if (view.profile === 'astral_archmage_boss' && this.textures.get('dungeon').has('boss_astral_archmage_cast_3')) {
          const stagger = this.add.sprite(view.sprite.x, view.sprite.y, 'dungeon', 'boss_astral_archmage_cast_3')
            .setOriginFromFrame()
            .setScale(view.baseScale)
            .setDepth(view.sprite.depth);
          this.vfxLayer.add(stagger);
          this.tweens.add({
            targets: stagger,
            alpha: 0,
            delay: 550,
            duration: 600,
            onComplete: () => stagger.destroy(),
          });
        } else if (view.profile === 'skeleton_guard' && this.textures.get('dungeon').has('enemy_skeleton_anim_3')) {
          const collapse = this.add.sprite(view.sprite.x, view.sprite.y, 'dungeon', 'enemy_skeleton_anim_3')
            .setOriginFromFrame()
            .setScale(view.baseScale)
            .setDepth(view.sprite.depth);
          this.vfxLayer.add(collapse);
          this.tweens.add({
            targets: collapse,
            alpha: 0,
            delay: 350,
            duration: 450,
            onComplete: () => collapse.destroy(),
          });
        }
        view.sprite.destroy();
        view.shadow?.destroy();
        view.telegraph?.destroy();
        view.segmentSprites?.forEach(s => s.destroy());
        view.segmentShadows?.forEach(s => s.destroy());
        view.hpBg?.destroy();
        view.hpFill?.destroy();
        this.entityViews.enemies.delete(id);
        continue;
      }
      const pos = this.cellToWorld(e.x, e.y);
      if (e.profile === 'bat_orbit') {
        const hover = Math.sin(t * 9);
        view.sprite.setPosition(pos.x, pos.y - 34 - hover * 4);
        if (view.animated) {
          view.sprite.setOriginFromFrame();
        } else {
          view.sprite.setScale(view.baseScale, view.baseScale * (1 + Math.sin(t * 14) * 0.12));
        }
        view.sprite.setFlipX(e.vx < 0);
        view.shadow.setPosition(pos.x, pos.y - 2);
      } else {
        view.sprite.setPosition(pos.x, pos.y).setDepth(10 + pos.y * 0.01);
        view.shadow.setPosition(pos.x, pos.y - 3);
        if (e.hurtTimer > 0) view.sprite.setTint(0xff9aa2);
        else if (e.stunTimer > 0) view.sprite.setTint(0x9ee8ff);
        else view.sprite.clearTint();

        if (e.profile === 'golem_boss') {
          if (view.animated) {
            const targetAnim =
              e.hurtTimer > 0
                ? 'boss-golem-hurt'
                : e.phase === 'windup'
                  ? 'boss-golem-windup'
                  : e.phase === 'recover'
                    ? 'boss-golem-slam'
                    : e.aggroed
                      ? 'boss-golem-walk'
                      : 'boss-golem-idle';
            if (view.sprite.anims.currentAnim?.key !== targetAnim && this.anims.exists(targetAnim)) {
              view.sprite.play(targetAnim, true);
            }
            view.sprite.setOriginFromFrame();
            view.sprite.setScale(view.baseScale);
          } else {
            const breathe = e.phase === 'windup' ? 0.92 + Math.sin(t * 24) * 0.06 : 1 + Math.sin(t * 4.5) * 0.03;
            view.sprite.setScale(view.baseScale, view.baseScale * breathe);
          }
          if (view.telegraph) {
            const winding = e.phase === 'windup';
            view.telegraph.setVisible(winding).setPosition(pos.x, pos.y - 4);
            if (winding) {
              const p = 1 - Math.max(0, e.timer / (e.windup || 0.65));
              view.telegraph.setScale(0.55 + 0.45 * p).setAlpha(0.35 + 0.4 * p);
            }
          }
        } else if (e.profile === 'slime_boss') {
          view.sprite.setOriginFromFrame();
          view.sprite.setScale(view.baseScale);
          if (view.telegraph) {
            view.telegraph.setVisible(e.phase === 'windup').setPosition(pos.x, pos.y - 7);
          }
        } else if (view.animated) {
          const isVertical = e.facing === 'south' || e.facing === 'north';
          const dirSuffix = isVertical ? `-${e.facing}` : '';
          const pickDirAnim = (baseKey, fallbackKey) => {
            if (dirSuffix && this.anims.exists(`${baseKey}${dirSuffix}`)) return `${baseKey}${dirSuffix}`;
            return fallbackKey || baseKey;
          };
          let targetAnim = null;
          if (e.profile === 'boar_charge') {
            targetAnim =
              e.hurtTimer > 0
                ? 'boar-hurt'
                : e.phase === 'windup' || e.phase === 'charge'
                  ? pickDirAnim('boar-charge', e.phase === 'charge' ? 'boar-strike' : 'boar-charge')
                  : pickDirAnim('boar-trot', 'boar-trot');
            view.sprite.setFlipX(!isVertical && (e.vx < -0.001 || e.facing === 'west'));
          } else if (e.profile === 'goblin_patrol') {
            targetAnim =
              e.hurtTimer > 0
                ? 'goblin-hurt'
                : e.phase === 'windup' || e.phase === 'recover'
                  ? pickDirAnim('goblin-attack', 'goblin-attack')
                  : pickDirAnim('goblin-walk', 'goblin-walk');
            view.sprite.setFlipX(!isVertical && (e.vx < -0.001 || e.facing === 'west'));
          } else if (e.profile === 'mushroom_hopper') {
            targetAnim =
              e.hurtTimer > 0
                ? 'mushroom-hurt'
                : e.phase === 'windup'
                  ? 'mushroom-puff'
                  : 'mushroom-hop';
            if (view.telegraph) {
              view.telegraph.setVisible(e.phase === 'windup').setPosition(pos.x, pos.y - 4);
            }
          } else if (e.profile === 'skeleton_guard') {
            targetAnim =
              e.hurtTimer > 0
                ? 'skeleton-collapse'
                : e.phase === 'windup' || e.phase === 'recover'
                  ? pickDirAnim('skeleton-slash', 'skeleton-slash')
                  : pickDirAnim('skeleton-walk', 'skeleton-walk');
            view.sprite.setFlipX(!isVertical && e.facing === 'west');
          } else if (e.profile === 'arcane_mage') {
            targetAnim =
              e.phase === 'windup' || e.phase === 'recover'
                ? pickDirAnim('mage-cast', 'mage-cast')
                : pickDirAnim('mage-float', 'mage-float');
            view.sprite.setFlipX(!isVertical && e.facing === 'west');
          } else if (e.profile === 'crimson_knight_boss') {
            targetAnim =
              e.hurtTimer > 0
                ? 'crimson-knight-hurt'
                : e.phase === 'guard'
                  ? 'crimson-knight-guard'
                  : e.phase === 'windup'
                    ? 'crimson-knight-windup'
                    : e.phase === 'recover'
                      ? pickDirAnim('crimson-knight-cleave', 'crimson-knight-cleave')
                      : e.aggroed
                        ? pickDirAnim('crimson-knight-walk', 'crimson-knight-walk')
                        : 'crimson-knight-idle';
            view.sprite.setFlipX(!isVertical && e.facing === 'west');
            if (view.telegraph) {
              const winding = e.phase === 'windup';
              view.telegraph.setVisible(winding).setPosition(pos.x, pos.y - 4);
              if (winding) {
                const p = 1 - Math.max(0, e.timer / (e.windup || 0.62));
                view.telegraph.setScale(0.55 + 0.45 * p).setAlpha(0.35 + 0.45 * p);
              }
            }
          } else if (e.profile === 'moss_guardian_boss') {
            targetAnim =
              e.hurtTimer > 0
                ? 'moss-guardian-hurt'
                : e.phase === 'windup'
                  ? 'moss-guardian-windup'
                  : e.phase === 'recover'
                    ? 'moss-guardian-slam'
                    : e.aggroed
                      ? 'moss-guardian-walk'
                      : 'moss-guardian-idle';
            if (view.telegraph) {
              const winding = e.phase === 'windup';
              view.telegraph.setVisible(winding).setPosition(pos.x, pos.y - 4);
              if (winding) {
                const p = 1 - Math.max(0, e.timer / (e.windup || 0.6));
                view.telegraph.setScale(0.55 + 0.45 * p).setAlpha(0.35 + 0.42 * p);
              }
            }
          } else if (e.profile === 'astral_archmage_boss') {
            targetAnim =
              e.hurtTimer > 0
                ? 'astral-archmage-hurt'
                : e.phase === 'ward'
                  ? 'astral-archmage-ward'
                  : e.phase === 'windup'
                    ? 'astral-archmage-windup'
                    : e.phase === 'recover'
                      ? 'astral-archmage-cast'
                      : e.aggroed
                        ? 'astral-archmage-float'
                        : 'astral-archmage-idle';
            view.sprite.setFlipX(e.facing === 'west');
            if (view.telegraph) {
              const activeTele = e.phase === 'windup' || e.phase === 'ward';
              view.telegraph.setVisible(activeTele).setPosition(pos.x, pos.y - 4);
              if (activeTele) {
                const denom = e.phase === 'ward' ? 0.85 : (e.windup || 0.58);
                const p = 1 - Math.max(0, e.timer / denom);
                view.telegraph.setScale(0.55 + 0.45 * p).setAlpha(0.32 + 0.44 * p);
              }
            }
          } else if (e.profile === 'serpent_moldorm_boss') {
            targetAnim =
              e.hurtTimer > 0
                ? 'serpent-head-hurt'
                : e.phase === 'windup'
                  ? 'serpent-head-windup'
                  : e.phase === 'lunge'
                    ? 'serpent-head-lunge'
                    : 'serpent-head-idle';
            view.sprite.setFlipX(e.facing === 'west');
            if (view.telegraph) {
              const winding = e.phase === 'windup';
              view.telegraph.setVisible(winding).setPosition(pos.x, pos.y - 4);
              if (winding) {
                const p = 1 - Math.max(0, e.timer / (e.windup || 0.48));
                view.telegraph.setScale(0.55 + 0.45 * p).setAlpha(0.34 + 0.42 * p);
              }
            }
            if (Array.isArray(e.segments) && Array.isArray(view.segmentSprites)) {
              e.segments.forEach((seg, sIdx) => {
                const segSp = view.segmentSprites[sIdx];
                const sShadow = view.segmentShadows?.[sIdx];
                if (!segSp) return;
                const sPos = this.cellToWorld(seg.x, seg.y);
                segSp.setPosition(sPos.x, sPos.y).setDepth(9.6 + sPos.y * 0.01 - sIdx * 0.002);
                segSp.setFlipX(e.facing === 'west');
                sShadow?.setPosition(sPos.x, sPos.y - 3);
              });
            }
          } else if (e.profile === 'slime_king_boss') {
            targetAnim =
              e.hurtTimer > 0
                ? 'slime-king-hurt'
                : e.phase === 'windup'
                  ? 'slime-king-windup'
                  : e.phase === 'leap'
                    ? 'slime-king-leap'
                    : e.phase === 'slam'
                      ? 'slime-king-slam'
                      : e.aggroed
                        ? 'slime-king-wobble'
                        : 'slime-king-idle';
            view.sprite.setFlipX(e.facing === 'west');
            if (e.phase === 'leap') {
              const u = 1 - Math.max(0, Math.min(1, e.timer / 0.38));
              const liftPx = Math.sin(u * Math.PI) * 34;
              view.sprite.setPosition(pos.x, pos.y - liftPx);
            }
            if (view.telegraph) {
              const activeTele = e.phase === 'windup' || e.phase === 'leap';
              view.telegraph.setVisible(activeTele).setPosition(pos.x, pos.y - 4);
              if (activeTele) {
                const p = e.phase === 'windup' ? 1 - Math.max(0, e.timer / (e.windup || 0.55)) : 1;
                view.telegraph.setScale(0.55 + 0.45 * p).setAlpha(0.32 + 0.44 * p);
              }
            }
          } else if (e.profile === 'astral_dragon_boss') {
            targetAnim =
              e.hurtTimer > 0
                ? 'astral-dragon-hurt'
                : e.phase === 'windup'
                  ? 'astral-dragon-windup'
                  : e.phase === 'breath'
                    ? 'astral-dragon-breath'
                    : e.phase === 'sweep'
                      ? 'astral-dragon-sweep'
                      : e.aggroed
                        ? 'astral-dragon-hover'
                        : 'astral-dragon-idle';
            view.sprite.setFlipX(e.facing === 'west');
            if (view.telegraph) {
              const winding = e.phase === 'windup';
              view.telegraph.setVisible(winding).setPosition(pos.x, pos.y - 4);
              if (winding) {
                const p = 1 - Math.max(0, e.timer / (e.windup || 0.56));
                view.telegraph.setScale(0.55 + 0.45 * p).setAlpha(0.32 + 0.44 * p);
              }
            }
          } else if (e.profile === 'mimic_ambush') {
            targetAnim =
              e.hurtTimer > 0
                ? 'mimic-hurt'
                : e.aggroed && e.phase !== 'disguise'
                  ? 'mimic-chomp'
                  : 'mimic-disguise';
          }
          if (targetAnim && view.sprite.anims.currentAnim?.key !== targetAnim && this.anims.exists(targetAnim)) {
            view.sprite.play(targetAnim, true);
          }
          view.sprite.setOriginFromFrame();
          view.sprite.setScale(view.baseScale);
        }

        if (view.hpBg && view.hpFill) {
          const showHp = e.aggroed || e.hp < e.maxHp;
          const barY = pos.y - view.sprite.displayHeight - 8;
          view.hpBg.setVisible(showHp).setPosition(pos.x, barY);
          view.hpFill
            .setVisible(showHp)
            .setPosition(pos.x - 25, barY)
            .setDisplaySize(Math.max(1, 50 * (e.hp / view.maxHp)), 4);
        }
      }
    }

    // Loots sync
    const activeLootIds = new Set(room.loots.map(l => l.id));
    for (const [id, view] of this.entityViews.loots.entries()) {
      if (!activeLootIds.has(id)) {
        view.sprite.destroy();
        view.shadow.destroy();
        view.glow.destroy();
        this.entityViews.loots.delete(id);
      }
    }
    for (const loot of room.loots) {
      let view = this.entityViews.loots.get(loot.id);
      if (!view) {
        const sp = this.add.sprite(0, 0, 'dungeon', loot.assetId).setDepth(12);
        sp.setScale((loot.assetId === 'loot_coin' ? 24 : 26) / sp.width);
        const shadow = this.add.ellipse(0, 0, 22, 9, 0x000000, 0.34).setDepth(10);
        const glow = this.add.image(0, 0, loot.assetId === 'loot_gem_blue' ? 'glow-blue' : 'glow-warm')
          .setDisplaySize(48, 30)
          .setDepth(11);
        this.roomLayer.add(glow);
        this.roomLayer.add(shadow);
        this.roomLayer.add(sp);
        view = {sprite: sp, shadow, glow};
        this.entityViews.loots.set(loot.id, view);
      }
      const popT = Math.min(1, loot.age / 0.34);
      const u = popT * popT * (3 - 2 * popT);
      const px = loot.fromX + (loot.x - loot.fromX) * u;
      const py = loot.fromY + (loot.y - loot.fromY) * u;
      const arc = popT < 1 ? Math.sin(popT * Math.PI) * 20 : Math.sin(t * 5.2 + loot.x * 2) * 3;
      const pos = this.cellToWorld(px, py);
      view.sprite.setPosition(pos.x, pos.y - 12 - arc);
      view.shadow.setPosition(pos.x, pos.y - 2);
      view.glow.setPosition(pos.x, pos.y - 10).setAlpha(0.36 + Math.sin(t * 5.5) * 0.06);
    }

    // Potions sync
    const activePotionIds = new Set(room.potions.map(p => p.id));
    for (const [id, view] of this.entityViews.potions.entries()) {
      if (!activePotionIds.has(id)) {
        view.sprite.destroy();
        view.shadow.destroy();
        this.entityViews.potions.delete(id);
      }
    }
    for (const pot of room.potions) {
      let view = this.entityViews.potions.get(pot.id);
      if (!view) {
        const sp = this.add.sprite(0, 0, 'dungeon', pot.assetId).setDepth(12);
        sp.setScale(32 / sp.width);
        const shadow = this.add.ellipse(0, 0, 26, 10, 0x000000, 0.34).setDepth(10);
        this.roomLayer.add(shadow);
        this.roomLayer.add(sp);
        view = {sprite: sp, shadow};
        this.entityViews.potions.set(pot.id, view);
      }
      const pos = this.cellToWorld(pot.x, pot.y);
      view.sprite.setPosition(pos.x, pos.y - 16 + Math.sin(t * 4.5) * 3);
      view.shadow.setPosition(pos.x, pos.y - 3);
    }

    // Bombs sync
    const activeBombIds = new Set(room.bombs.map(b => b.id));
    for (const [id, view] of this.entityViews.bombs.entries()) {
      if (!activeBombIds.has(id)) {
        view.sprite.destroy();
        view.ring.destroy();
        this.entityViews.bombs.delete(id);
      }
    }
    for (const b of room.bombs) {
      let view = this.entityViews.bombs.get(b.id);
      if (!view) {
        const sp = this.add.sprite(0, 0, 'dungeon', 'item_bomb').setDepth(15);
        const ring = this.add.ellipse(0, 0, 38, 20, 0xff6c3a, 0.35).setDepth(14);
        this.roomLayer.add(ring);
        this.roomLayer.add(sp);
        view = {sprite: sp, ring, baseScale: 32 / sp.width};
        this.entityViews.bombs.set(b.id, view);
      }
      const pos = this.cellToWorld(b.x, b.y);
      const progress = Math.min(1, b.age / b.fuse);
      const pulse = 1 + 0.14 * Math.sin(b.age * (10 + progress * 18));
      view.sprite.setPosition(pos.x, pos.y - 12).setScale(view.baseScale * pulse);
      view.ring.setPosition(pos.x, pos.y - 4).setAlpha(0.28 + 0.35 * Math.abs(Math.sin(b.age * (8 + progress * 20))));
    }

    // Arrows sync
    const activeArrowIds = new Set(room.arrows.map(a => a.id));
    for (const [id, sp] of this.entityViews.arrows.entries()) {
      if (!activeArrowIds.has(id)) {
        sp.destroy();
        this.entityViews.arrows.delete(id);
      }
    }
    for (const a of room.arrows) {
      let sp = this.entityViews.arrows.get(a.id);
      if (!sp) {
        sp = this.add.sprite(0, 0, 'dungeon', 'item_arrow').setDepth(21);
        sp.setScale(42 / sp.width).setRotation(Math.atan2(a.dy, a.dx) + Math.PI / 4);
        this.roomLayer.add(sp);
        this.entityViews.arrows.set(a.id, sp);
      }
      const pos = this.cellToWorld(a.x, a.y);
      sp.setPosition(pos.x, pos.y - 20);
    }

    // Returning Boomerang sync
    const activeBoomIds = new Set((room.boomerangs || []).map(b => b.id));
    for (const [id, sp] of this.entityViews.boomerangs.entries()) {
      if (!activeBoomIds.has(id)) {
        sp.destroy();
        this.entityViews.boomerangs.delete(id);
      }
    }
    for (const b of room.boomerangs || []) {
      let sp = this.entityViews.boomerangs.get(b.id);
      if (!sp) {
        const frame = this.textures.get('dungeon').has('item_boomerang') ? 'item_boomerang' : 'vfx_sparks';
        sp = this.add.sprite(0, 0, 'dungeon', frame).setDepth(21.8);
        sp.setScale(34 / Math.max(1, sp.width));
        this.roomLayer.add(sp);
        this.entityViews.boomerangs.set(b.id, sp);
      }
      const pos = this.cellToWorld(b.x, b.y);
      sp.setPosition(pos.x, pos.y - 22).setRotation(b.age * 18);
    }

    // Enemy arcane orb projectiles sync
    const activeOrbIds = new Set((room.enemyProjectiles || []).map(p => p.id));
    for (const [id, sp] of this.entityViews.enemyProjectiles.entries()) {
      if (!activeOrbIds.has(id)) {
        sp.destroy();
        this.entityViews.enemyProjectiles.delete(id);
      }
    }
    for (const orb of room.enemyProjectiles || []) {
      let sp = this.entityViews.enemyProjectiles.get(orb.id);
      if (!sp) {
        const frame = this.textures.get('dungeon').has('vfx_arcane_orb_0') ? 'vfx_arcane_orb_0' : 'vfx_sparks';
        sp = this.add.sprite(0, 0, 'dungeon', frame).setDepth(21.5);
        sp.setScale(getActorScale(this.cfg));
        if (this.anims.exists('arcane-orb-pulse')) sp.play('arcane-orb-pulse', true);
        this.roomLayer.add(sp);
        this.entityViews.enemyProjectiles.set(orb.id, sp);
      }
      const pos = this.cellToWorld(orb.x, orb.y);
      sp.setPosition(pos.x, pos.y - 24);
    }

    // Thrown props sync
    const activeThrownIds = new Set((room.thrownProps || []).map(tp => tp.id));
    for (const [id, view] of this.entityViews.thrownProps.entries()) {
      if (!activeThrownIds.has(id)) {
        view.sprite.destroy();
        view.shadow.destroy();
        this.entityViews.thrownProps.delete(id);
      }
    }
    for (const tp of room.thrownProps || []) {
      let view = this.entityViews.thrownProps.get(tp.id);
      if (!view) {
        const frame = this.textures.get('dungeon').has(tp.assetId) ? tp.assetId : 'prop_barrel';
        const sp = this.add.sprite(0, 0, 'dungeon', frame).setDepth(22);
        sp.setScale((tp.width || 40) / Math.max(1, sp.width));
        const shadow = this.add.ellipse(0, 0, 28, 10, 0x000000, 0.34).setDepth(9.5);
        this.roomLayer.add(shadow);
        this.roomLayer.add(sp);
        view = {sprite: sp, shadow};
        this.entityViews.thrownProps.set(tp.id, view);
      }
      const pos = this.cellToWorld(tp.x, tp.y);
      view.sprite.setPosition(pos.x, pos.y - 12 - tp.z * 52).setRotation(tp.age * 9);
      view.shadow.setPosition(pos.x, pos.y - 2);
    }

    // Hero sync
    if (this.heroSprite) {
      const h = room.hero;
      const pos = this.cellToWorld(h.x, h.y);
      const actorScale = getActorScale(this.cfg);
      const jumpLiftPx = h.jumping ? (h.jumpZ || 0) * 26 : 0;
      const swimBobPx = h.activity === 'swim' ? Math.sin(t * 6) * 1.5 : 0;
      this.heroSprite.setPosition(pos.x, pos.y - jumpLiftPx + swimBobPx).setDepth(10 + pos.y * 0.01);
      this.heroShadow.setPosition(pos.x, pos.y - 2);
      if (h.jumping) {
        const s = 1 - 0.34 * (h.jumpZ || 0);
        this.heroShadow.setScale(s).setAlpha(0.34 * (1 - 0.35 * (h.jumpZ || 0)));
      } else if (h.activity === 'swim') {
        this.heroShadow.setScale(1).setAlpha(0.08);
      } else {
        this.heroShadow.setScale(1).setAlpha(0.34);
      }
      const blink = h.invulnTimer > 0 && Math.floor(t * 18) % 2 === 0;
      const alpha = blink ? 0.52 : 1;
      this.heroSprite.setAlpha(alpha);

      if (run.hp <= 0 && this.anims.exists('hero-defeat')) {
        if (this.heroSprite.anims.currentAnim?.key !== 'hero-defeat') {
          this.heroSprite.play('hero-defeat', true);
        }
        this.heroSprite.setOriginFromFrame();
        this.heroSprite.setScale(actorScale);
      } else if (h.activity === 'spin') {
        const baseIdx = Math.max(0, SPIN_DIRS.indexOf(h.facing));
        const spinDir = SPIN_DIRS[(baseIdx + Math.floor((h.spinProgress || 0) * 8)) % 4];
        this.heroSprite.anims.stop();
        this.heroSprite.setFrame(`hero_attack_${spinDir}_1`);
        this.heroSprite.setOriginFromFrame();
        this.heroSprite.setScale(actorScale);
      } else if (h.activity === 'attack' || h.activity === 'hurt') {
        const frameName = `hero_${h.pose.kind}_${h.pose.direction}_${h.pose.frameIndex}`;
        this.heroSprite.anims.stop();
        this.heroSprite.setFrame(frameName);
        this.heroSprite.setOriginFromFrame();
        this.heroSprite.setScale(actorScale);
      } else if (h.activity === 'push') {
        const frameName = `hero_push_${h.pose.direction}_${h.pose.frameIndex}`;
        this.heroSprite.anims.stop();
        this.heroSprite.setFrame(frameName);
        this.heroSprite.setOriginFromFrame();
        this.heroSprite.setScale(actorScale);
      } else if (h.activity === 'item_get') {
        const animKey = 'hero-item-get';
        if (this.anims.exists(animKey)) {
          if (this.heroSprite.anims.currentAnim?.key !== animKey) {
            this.heroSprite.play(animKey, true);
          }
        } else {
          this.heroSprite.anims.stop();
          this.heroSprite.setFrame('hero_lift_south_0');
        }
        this.heroSprite.setOriginFromFrame();
        this.heroSprite.setScale(actorScale);
      } else if (h.activity === 'lift') {
        const frameName = `hero_lift_${h.facing}_0`;
        this.heroSprite.anims.stop();
        this.heroSprite.setFrame(frameName);
        this.heroSprite.setOriginFromFrame();
        this.heroSprite.setScale(actorScale);
      } else if (h.activity === 'jump') {
        const frameName = `hero_jump_${h.facing}_0`;
        this.heroSprite.anims.stop();
        this.heroSprite.setFrame(frameName);
        this.heroSprite.setOriginFromFrame();
        this.heroSprite.setScale(actorScale);
      } else if (h.activity === 'bow') {
        const animKey = `hero-bow-${h.facing}`;
        if (this.anims.exists(animKey)) {
          if (this.heroSprite.anims.currentAnim?.key !== animKey) {
            this.heroSprite.play(animKey, true);
          }
        } else {
          this.heroSprite.anims.stop();
          this.heroSprite.setFrame(`hero_bow_${h.facing}_0`);
        }
        this.heroSprite.setOriginFromFrame();
        this.heroSprite.setScale(actorScale);
      } else if (h.activity === 'swim') {
        const animKey = `hero-swim-${h.facing}`;
        if (this.anims.exists(animKey)) {
          if (this.heroSprite.anims.currentAnim?.key !== animKey) {
            this.heroSprite.play(animKey, true);
          }
        } else {
          this.heroSprite.anims.stop();
          this.heroSprite.setFrame(`hero_swim_${h.facing}_0`);
        }
        this.heroSprite.setOriginFromFrame();
        this.heroSprite.setScale(actorScale);
      } else if (h.activity === 'shield') {
        const frameName = `hero_shield_${h.facing}_0`;
        this.heroSprite.anims.stop();
        this.heroSprite.setFrame(frameName);
        this.heroSprite.setOriginFromFrame();
        this.heroSprite.setScale(actorScale);
      } else if (h.activity === 'walk' || h.activity === 'dash') {
        const animKey = `hero-walk-${h.facing}`;
        if (this.heroSprite.anims.currentAnim?.key !== animKey) {
          this.heroSprite.play(animKey, true);
        }
        this.heroSprite.setOriginFromFrame();
        this.heroSprite.setScale(actorScale);
      } else {
        const animKey = `hero-idle-${h.facing}`;
        if (this.heroSprite.anims.currentAnim?.key !== animKey) {
          this.heroSprite.play(animKey, true);
        }
        this.heroSprite.setOriginFromFrame();
        this.heroSprite.setScale(actorScale);
      }

      if (this.heroCarriedSprite) {
        if (h.activity === 'item_get' && h.itemGetAssetId) {
          const itemFrame = this.textures.get('dungeon').has(h.itemGetAssetId) ? h.itemGetAssetId : 'loot_coin';
          if (this.heroCarriedSprite.frame?.name !== itemFrame) {
            this.heroCarriedSprite.setFrame(itemFrame);
          }
          const bob = Math.sin(t * 10) * 3;
          this.heroCarriedSprite
            .setVisible(true)
            .setPosition(pos.x, pos.y - 76 + bob)
            .setScale(34 / Math.max(1, this.heroCarriedSprite.width))
            .setDepth(this.heroSprite.depth + 0.1);
        } else if (h.carrying) {
          const carryFrame = this.textures.get('dungeon').has(h.carrying.assetId) ? h.carrying.assetId : 'prop_barrel';
          if (this.heroCarriedSprite.frame?.name !== carryFrame) {
            this.heroCarriedSprite.setFrame(carryFrame);
          }
          const bob = h.moving ? Math.sin(t * 14) * 2.5 : 0;
          this.heroCarriedSprite
            .setVisible(true)
            .setPosition(pos.x, pos.y - 64 + bob)
            .setScale((h.carrying.width || 40) / Math.max(1, this.heroCarriedSprite.width))
            .setDepth(this.heroSprite.depth + 0.1);
        } else {
          this.heroCarriedSprite.setVisible(false);
        }
      }

      if (run.chargeRatio >= 0.22 && !h.spinning) {
        this.heroChargeRing
          .setVisible(true)
          .setPosition(pos.x, pos.y - 22)
          .setScale(0.75 + 0.35 * run.chargeRatio)
          .setStrokeStyle(run.chargeRatio >= 1 ? 3.5 : 2, run.chargeRatio >= 1 ? 0xfff099 : 0xffd668, 0.9);
      } else {
        this.heroChargeRing.setVisible(false);
      }
    }

    // Update HTML objective strip + HudScene
    syncStatusStripAndButtons(this.cfg, room, run);
    this.game.events.emit('hud-update', {room, run});
  }

  update(_time, deltaMs) {
    if (this.ctrl.mode !== 'play') return;
    const hudScene = this.scene.get('HudScene');
    if (hudScene?.hud?.isSubscreenOpen?.()) return;
    const dt = Math.min(0.1, Math.max(0, deltaMs / 1000));

    let mx = 0;
    let my = 0;
    if (this.cursors.left.isDown || this.keys.A.isDown) mx -= 1;
    if (this.cursors.right.isDown || this.keys.D.isDown) mx += 1;
    if (this.cursors.up.isDown || this.keys.W.isDown) my -= 1;
    if (this.cursors.down.isDown || this.keys.S.isDown) my += 1;

    const intents = this.pendingIntents.splice(0, this.pendingIntents.length);
    const res = this.sim.step(dt, {
      move: {x: mx, y: my},
      chargeHold: this.keys.SPACE.isDown,
      shieldHold: this.keys.C.isDown,
      intents,
    });
    routeSimEvents(res.events, this.eventAdapter);

    if (res.room.id !== this.renderedRoomId) {
      this.rebuildRoom(res.room);
    }
    this.weatherFx?.update(dt);
    this.syncVisuals();
  }
}

class HudScene extends Phaser.Scene {
  constructor() {
    super('HudScene');
  }

  create() {
    this.ctrl = this.game.__packController;
    this.hud = createDioramaHud(this, {
      atlasKey: 'dungeon',
      stageWidth: STAGE_W,
      stageHeight: STAGE_H,
      worldSpec: this.ctrl.cfg.worldSpec,
      formatRoomLabel,
      formatDialog,
      onSelectRoom: roomId => window.__PHASER_PACK__?.switchRoom(roomId),
    });

    this.keyI = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.I);
    this.keyTab = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.TAB);
    const onToggle = ev => {
      if (this.ctrl.mode !== 'play') return;
      ev?.preventDefault?.();
      this.hud.toggleSubscreen();
    };
    this.keyI.on('down', onToggle);
    this.keyTab.on('down', onToggle);

    this.game.events.on('hud-update', ({room, run}) => this.hud.update(room, run));
    this.game.events.on('pack-toast', msg => this.hud.showToast(msg));
    this.game.events.on('pack-dialog', dlg => this.hud.renderDialog(dlg));

    this.hud.update(this.ctrl.sim.room, this.ctrl.sim.run);
  }
}

class InspectorScene extends Phaser.Scene {
  constructor() {
    super('InspectorScene');
  }

  create() {
    this.ctrl = this.game.__packController;
    this.cfg = this.ctrl.cfg;
    this.stageLayer = this.add.layer();
    this.animAcc = 0;
    this.tileWrapHits = [];

    this.input.on('pointerdown', pointer => {
      if (this.ctrl.mode !== 'inspector') return;
      const st = this.ctrl.inspectorState;
      if (st.tileWrap) {
        for (const hit of this.tileWrapHits) {
          if (pointer.x >= hit.x && pointer.x <= hit.x + hit.w && pointer.y >= hit.y && pointer.y <= hit.y + hit.h) {
            st.selectedId = hit.id;
            this.refreshView();
            return;
          }
        }
        return;
      }
      if (st.lineup) return;
      // Hit-test 4x4 grid (left 580px)
      const gx = Math.floor((pointer.x - 16) / 140);
      const gy = Math.floor((pointer.y - 18) / 168);
      if (gx >= 0 && gx < 4 && gy >= 0 && gy < 4) {
        const idx = st.page * st.pageSize + gy * 4 + gx;
        if (idx < st.filteredIds.length) {
          st.selectedId = st.filteredIds[idx];
          const sheet = this.cfg.catalogMeta.animSheets?.[st.selectedId];
          if (sheet && sheet.anims?.length) {
            const rawKey = sheet.anims[0].key;
            const dirMatch = rawKey.match(/^(hero-(?:walk|push|idle|attack|hurt|shield|lift|bow|jump|swim))-(south|north|east|west)$/);
            st.animKey = dirMatch ? dirMatch[1] : rawKey;
            if (dirMatch) st.animDir = dirMatch[2];
            st.animFrame = 0;
          }
          this.refreshView();
        }
      }
    });

    this.refreshView();
  }

  getFilteredIds(category) {
    const cats = this.cfg.catalogMeta.categories;
    const animSheetIds = Object.keys(this.cfg.catalogMeta.animSheets || {});
    if (category === 'all') {
      return [...Object.keys(this.cfg.catalogMeta.assets), ...animSheetIds];
    }
    if (category === 'anim_sheets') {
      return animSheetIds;
    }
    return cats[category] ? [...cats[category]] : [];
  }

  drawBackdrop(layer, backdrop) {
    if (backdrop === 'grass') {
      layer.add(this.add.tileSprite(0, 0, STAGE_W, STAGE_H, 'tile-grass').setOrigin(0, 0).setTileScale(0.35, 0.35));
    } else if (backdrop === 'dungeon') {
      layer.add(this.add.tileSprite(0, 0, STAGE_W, STAGE_H, 'tile-floor').setOrigin(0, 0).setTileScale(0.28, 0.28));
    } else if (backdrop === 'light') {
      layer.add(this.add.rectangle(0, 0, STAGE_W, STAGE_H, 0xe8e2d7).setOrigin(0, 0));
    } else if (backdrop === 'checker') {
      const ck = ensureCheckerTexture(this);
      layer.add(this.add.tileSprite(0, 0, STAGE_W, STAGE_H, ck).setOrigin(0, 0));
    } else {
      layer.add(this.add.rectangle(0, 0, STAGE_W, STAGE_H, 0x18232a).setOrigin(0, 0));
    }
  }

  drawTileGrid(layer, x0, y0, w, h, color = 0xffffff, alpha = 0.14) {
    const g = this.add.graphics();
    g.lineStyle(1, color, alpha);
    for (let x = x0; x <= x0 + w; x += CELL) {
      g.lineBetween(x, y0, x, y0 + h);
    }
    for (let y = y0; y <= y0 + h; y += CELL) {
      g.lineBetween(x0, y, x0 + w, y);
    }
    layer.add(g);
  }

  drawCrosshair(layer, x, y, color = 0xff4fd8) {
    const g = this.add.graphics();
    g.lineStyle(2, color, 0.95);
    g.lineBetween(x - 10, y, x + 10, y);
    g.lineBetween(x, y - 10, x, y + 10);
    g.strokeCircle(x, y, 4);
    layer.add(g);
  }

  renderScaleLineup(st) {
    this.drawTileGrid(this.stageLayer, 0, 0, STAGE_W, STAGE_H, st.backdrop === 'light' ? 0x22323c : 0xffffff, 0.16);
    const baselineY = 532;

    // Ground baseline bar
    const gLine = this.add.graphics();
    gLine.lineStyle(2, 0xf6d365, 0.85);
    gLine.lineBetween(20, baselineY, STAGE_W - 20, baselineY);
    this.stageLayer.add(gLine);

    const lineupSpecs = [
      {label: 'Hero', kind: 'hero', frame: 'hero_idle_south_0', footprint: [1, 1], x: 64},
      {label: 'Slime', kind: 'atlas', id: 'slime_1', width: 68, x: 148},
      {label: 'Elder', kind: 'hero', frame: 'npc_elder_anim_0', footprint: [1, 1], x: 232},
      {label: 'Boss Golem', kind: 'hero', frame: 'boss_golem_idle_0', footprint: [2, 2], x: 344},
      {label: 'Tree', kind: 'atlas', id: 'prop_tree', width: 104, x: 478},
      {label: 'Cottage', kind: 'atlas', id: 'prop_cottage', width: 182, x: 642},
      {label: 'House Blue', kind: 'atlas', id: 'building_house_blue', width: 196, x: 846},
    ];

    const actorScale = getActorScale(this.cfg);
    const textColor = st.backdrop === 'light' ? '#1c242b' : '#f4f7f9';
    for (const item of lineupSpecs) {
      if (item.kind === 'hero') {
        const sp = this.add.sprite(item.x, baselineY, 'dungeon', item.frame).setOriginFromFrame().setScale(actorScale);
        this.stageLayer.add(sp);
        this.drawCrosshair(this.stageLayer, item.x, baselineY, 0x58e8d8);
        const fp = item.footprint || [1, 1];
        this.stageLayer.add(
          this.add.text(item.x, baselineY + 14, `${item.label}\n~${Math.round(sp.displayHeight)}px · ${fp[0]}×${fp[1]}`, {
            fontSize: '11px',
            color: textColor,
            align: 'center',
          }).setOrigin(0.5, 0)
        );
      } else {
        const meta = this.cfg.catalogMeta.assets[item.id];
        const sp = this.add.sprite(item.x, baselineY, 'dungeon', item.id).setOriginFromFrame();
        if (item.id === 'slime_1') {
          sp.setScale(actorScale);
        } else {
          sp.setScale((meta?.displayWidth || item.width) / sp.width);
        }
        this.stageLayer.add(sp);
        this.drawCrosshair(this.stageLayer, item.x, baselineY, 0xff4fd8);
        const fp = meta?.tileFootprint || [1, 1];
        this.stageLayer.add(
          this.add.text(item.x, baselineY + 14, `${item.label}\n${meta?.displayWidth || item.width}px · ${fp[0]}×${fp[1]}`, {
            fontSize: '11px',
            color: textColor,
            align: 'center',
          }).setOrigin(0.5, 0)
        );
      }
    }

    this.stageLayer.add(
      this.add.text(24, 20, '📏 Scale Lineup · 64px Diorama Grid + Calibrated Foot-Pivot Crosshairs', {
        fontSize: '14px',
        fontStyle: 'bold',
        color: '#ffe694',
        backgroundColor: '#121d24cc',
        padding: {x: 10, y: 5},
      })
    );
  }

  renderTileWrapInspector(st) {
    this.tileWrapHits = [];
    const tileIds = this.getFilteredIds('tiles').filter(
      tid => this.cfg.catalogMeta.assets[tid]?.role === 'tile'
    );
    if (tileIds.length === 0) return;
    if (!tileIds.includes(st.selectedId)) {
      st.selectedId = tileIds[0];
    }

    const media = resolvePreviewMedia(this.cfg, st.selectedId);
    const meta = media.meta;
    const axis = meta?.seamlessAxis || 'both';
    const cols = axis === 'vertical' ? 1 : 3;
    const rows = axis === 'horizontal' ? 1 : 3;

    // Tile selector pills along the top (auto-wrap to 2nd row if needed)
    let pillX = 24;
    let pillY = 14;
    const pillH = 28;
    for (const tid of tileIds) {
      const tMeta = this.cfg.catalogMeta.assets[tid];
      const active = tid === st.selectedId;
      const pillW = Math.max(108, tid.length * 8 + 30);
      if (pillX + pillW > STAGE_W - 24) {
        pillX = 24;
        pillY += pillH + 6;
      }
      const rect = this.add.rectangle(pillX, pillY, pillW, pillH, active ? 0xe6b84c : 0x16242d, active ? 0.96 : 0.85)
        .setOrigin(0, 0)
        .setStrokeStyle(1.5, active ? 0xffe394 : 0x5c7c8d, 0.9);
      this.stageLayer.add(rect);
      const certMark = tMeta?.seamlessCertified ? '✓' : '○';
      this.stageLayer.add(
        this.add.text(pillX + pillW / 2, pillY + pillH / 2, `${certMark} ${tid}`, {
          fontSize: '11.5px',
          fontStyle: 'bold',
          color: active ? '#1c1914' : '#eef4f7',
        }).setOrigin(0.5)
      );
      this.tileWrapHits.push({id: tid, x: pillX, y: pillY, w: pillW, h: pillH});
      pillX += pillW + 8;
    }

    // Compute centered 3x3 / 3x1 tile block
    const topClear = pillY + pillH + 14;
    const availH = STAGE_H - topClear - 62;
    const nativeW = meta?.nativeSize?.[0] || 512;
    const nativeH = meta?.nativeSize?.[1] || 512;
    const aspect = nativeH / Math.max(1, nativeW);
    const maxStageW = 840;
    const tileW = Math.min(Math.floor(maxStageW / cols), Math.floor(availH / (rows * aspect)));
    const tileH = Math.max(1, Math.round(tileW * aspect));
    const totalW = tileW * cols;
    const totalH = tileH * rows;
    const startX = Math.round((STAGE_W - totalW) / 2);
    const startY = Math.round(topClear + (availH - totalH) / 2);

    this.stageLayer.add(
      this.add.rectangle(startX - 8, startY - 8, totalW + 16, totalH + 16, 0x0f181f, 0.72)
        .setOrigin(0, 0)
        .setStrokeStyle(2, 0xf6d365, 0.65)
    );

    const tileSprite = this.add.tileSprite(startX, startY, totalW, totalH, media.textureKey).setOrigin(0, 0);
    const texImg = this.textures.get(media.textureKey).getSourceImage();
    tileSprite.setTileScale(tileW / Math.max(1, texImg.width), tileH / Math.max(1, texImg.height));
    this.stageLayer.add(tileSprite);

    if (st.showSeamLines) {
      const g = this.add.graphics();
      g.lineStyle(1.5, 0xff4fd8, 0.8);
      for (let c = 1; c < cols; c++) {
        g.lineBetween(startX + c * tileW, startY, startX + c * tileW, startY + totalH);
      }
      for (let r = 1; r < rows; r++) {
        g.lineBetween(startX, startY + r * tileH, startX + totalW, startY + r * tileH);
      }
      this.stageLayer.add(g);
    }

    const sc = meta?.tileSeamScore;
    const scoreStr = sc
      ? `H_MAE=${sc.horizontalMae.toFixed(2)} · V_MAE=${sc.verticalMae.toFixed(2)} · H_RMSE=${sc.horizontalRmse.toFixed(2)} · V_RMSE=${sc.verticalRmse.toFixed(2)}`
      : '';
    const statusStr = meta?.seamlessCertified ? `CERTIFIED (${axis})` : `UNCERTIFIED (${axis})`;
    this.stageLayer.add(
      this.add.text(
        STAGE_W / 2,
        STAGE_H - 36,
        `🧩 ${cols}×${rows} Tile Wrap · ${st.selectedId} [${statusStr}] · ${scoreStr}`,
        {
          fontSize: '12.5px',
          fontStyle: 'bold',
          color: meta?.seamlessCertified ? '#8cf5a8' : '#ffe694',
          backgroundColor: '#121d24dd',
          padding: {x: 12, y: 5},
        }
      ).setOrigin(0.5)
    );
  }

  renderGridAndDetail(st) {
    const startIdx = st.page * st.pageSize;
    const pageItems = st.filteredIds.slice(startIdx, startIdx + st.pageSize);
    const labelColor = st.backdrop === 'light' ? '#1a232b' : '#eef4f7';

    // Left 4x4 Thumbnail Grid
    for (let i = 0; i < pageItems.length; i++) {
      const id = pageItems[i];
      const col = i % 4;
      const row = Math.floor(i / 4);
      const cx = 16 + col * 140;
      const cy = 18 + row * 168;
      const isSelected = id === st.selectedId;

      const card = this.add.rectangle(cx, cy, 132, 158, 0x121d24, isSelected ? 0.56 : 0.34)
        .setOrigin(0, 0)
        .setStrokeStyle(isSelected ? 2.5 : 1, isSelected ? 0xf6d365 : 0x5c7c8d, isSelected ? 1 : 0.45);
      this.stageLayer.add(card);

      const media = resolvePreviewMedia(this.cfg, id);
      const sp =
        media.type === 'image'
          ? this.add.image(cx + 66, cy + 68, media.textureKey)
          : this.add.sprite(cx + 66, cy + 68, 'dungeon', media.frame);
      const maxFit = 94;
      const fitScale = Math.min(maxFit / Math.max(1, sp.width), maxFit / Math.max(1, sp.height));
      sp.setScale(fitScale);
      this.stageLayer.add(sp);

      const meta = media.meta;
      if (media.isAnimSheet) {
        this.stageLayer.add(
          this.add.text(cx + 6, cy + 5, `ANIM ${meta?.frameCount || ''}F`, {
            fontSize: '9px',
            fontStyle: 'bold',
            color: '#0e1d26',
            backgroundColor: '#58e8d8',
            padding: {x: 4, y: 1},
          })
        );
      } else if (meta?.role === 'autotile_sheet') {
        this.stageLayer.add(
          this.add.text(cx + 6, cy + 5, 'WANG 16T', {
            fontSize: '9px',
            fontStyle: 'bold',
            color: '#102218',
            backgroundColor: '#8cf5a8',
            padding: {x: 4, y: 1},
          })
        );
      } else if (meta?.role === 'static_enemy_ref') {
        this.stageLayer.add(
          this.add.text(cx + 6, cy + 5, 'STATIC REF', {
            fontSize: '9px',
            fontStyle: 'bold',
            color: '#1b1610',
            backgroundColor: '#ffb347',
            padding: {x: 4, y: 1},
          })
        );
      } else if (meta?.alphaEdgeWarning) {
        this.stageLayer.add(
          this.add.text(cx + 6, cy + 5, 'EDGE', {
            fontSize: '9px',
            fontStyle: 'bold',
            color: '#ffffff',
            backgroundColor: '#c94f5c',
            padding: {x: 4, y: 1},
          })
        );
      }

      const shortId = id.length > 18 ? `${id.slice(0, 16)}…` : id;
      this.stageLayer.add(
        this.add.text(cx + 66, cy + 138, shortId, {
          fontSize: '10.5px',
          color: isSelected ? '#ffe694' : labelColor,
          align: 'center',
        }).setOrigin(0.5)
      );
    }

    // Right Pane Top: Selected Asset Detail with Footprint Box & Pivot Crosshair
    const panelX = 590;
    const panelW = 354;
    this.stageLayer.add(
      this.add.rectangle(panelX, 18, panelW, 326, 0x101a21, 0.56).setOrigin(0, 0).setStrokeStyle(1.5, 0x628091, 0.5)
    );
    this.drawTileGrid(this.stageLayer, panelX + 16, 48, 320, 256, 0xffffff, 0.14);

    const selectedMedia = st.selectedId ? resolvePreviewMedia(this.cfg, st.selectedId) : null;
    if (selectedMedia && selectedMedia.meta) {
      const media = selectedMedia;
      const meta = media.meta;
      const previewAnchorX = panelX + panelW / 2;
      const previewAnchorY = meta.pivot[1] >= 0.8 ? 276 : 186;

      if (meta.role === 'tile') {
        const axis = meta.seamlessAxis || 'both';
        const cols = axis === 'vertical' ? 1 : 3;
        const rows = axis === 'horizontal' ? 1 : 3;
        const aspect = (meta.nativeSize?.[1] || 512) / Math.max(1, meta.nativeSize?.[0] || 512);
        const cellW = Math.min(Math.floor(294 / cols), Math.floor(228 / (rows * aspect)));
        const cellH = Math.max(1, Math.round(cellW * aspect));
        const wrapW = cellW * cols;
        const wrapH = cellH * rows;
        const wx = Math.round(previewAnchorX - wrapW / 2);
        const wy = Math.round(186 - wrapH / 2);
        const ts = this.add.tileSprite(wx, wy, wrapW, wrapH, media.textureKey).setOrigin(0, 0);
        const srcImg = this.textures.get(media.textureKey).getSourceImage();
        ts.setTileScale(cellW / Math.max(1, srcImg.width), cellH / Math.max(1, srcImg.height));
        this.stageLayer.add(ts);
        if (st.showSeamLines) {
          const g = this.add.graphics();
          g.lineStyle(1, 0xff4fd8, 0.72);
          for (let c = 1; c < cols; c++) g.lineBetween(wx + c * cellW, wy, wx + c * cellW, wy + wrapH);
          for (let r = 1; r < rows; r++) g.lineBetween(wx, wy + r * cellH, wx + wrapW, wy + r * cellH);
          this.stageLayer.add(g);
        }
        const certTag = meta.seamlessCertified ? `✓ ${axis}` : `○ ${axis}`;
        this.stageLayer.add(
          this.add.text(panelX + 12, 26, `Tile ${cols}×${rows}: ${st.selectedId} (${certTag})`, {
            fontSize: '12px',
            fontStyle: 'bold',
            color: meta.seamlessCertified ? '#8cf5a8' : '#ffe694',
          })
        );
      } else {
        // Tile footprint box around foot anchor
        const fpW = (meta.tileFootprint?.[0] || 1) * CELL;
        const fpH = (meta.tileFootprint?.[1] || 1) * CELL;
        this.stageLayer.add(
          this.add.rectangle(previewAnchorX, previewAnchorY - fpH / 2, fpW, fpH)
            .setStrokeStyle(1.5, 0xf6d365, 0.75)
        );

        const sp =
          media.type === 'image'
            ? this.add.image(previewAnchorX, previewAnchorY, media.textureKey).setOrigin(meta.pivot[0], meta.pivot[1])
            : media.isAnimSheet
              ? this.add.sprite(previewAnchorX, previewAnchorY, 'dungeon', media.frame).setOriginFromFrame()
              : this.add.sprite(previewAnchorX, previewAnchorY, 'dungeon', media.frame).setOrigin(meta.pivot[0], meta.pivot[1]);
        const targetW = Math.min(220, meta.displayWidth || 96);
        const targetScale = targetW / Math.max(1, sp.width);
        const clampedScale = Math.min(targetScale, 200 / Math.max(1, sp.height));
        sp.setScale(clampedScale);
        this.stageLayer.add(sp);

        this.drawCrosshair(this.stageLayer, previewAnchorX, previewAnchorY, 0xff4fd8);
        const titlePrefix = media.isAnimSheet ? `Anim Sheet: ${st.selectedId} (${meta.frameCount}f · ` : `Selected: ${st.selectedId} (`;
        this.stageLayer.add(
          this.add.text(panelX + 12, 26, `${titlePrefix}${meta.displayWidth}px · ${fpW / CELL}×${fpH / CELL} tiles)`, {
            fontSize: '12px',
            fontStyle: 'bold',
            color: media.isAnimSheet ? '#8ce0ff' : '#ffe694',
          })
        );
      }
    }

    // Right Pane Bottom: Multi-Actor & 4-Way Animation Scrubber
    const animTop = 360;
    this.stageLayer.add(
      this.add.rectangle(panelX, animTop, panelW, 342, 0x101a21, 0.56).setOrigin(0, 0).setStrokeStyle(1.5, 0x628091, 0.5)
    );
    this.drawTileGrid(this.stageLayer, panelX + 16, animTop + 42, 320, 256, 0xffffff, 0.14);

    const animDef = resolveInspectorAnimDef(this.cfg, st.animKey, st.animDir);
    const frames = animDef.frames;
    const frameIdx = ((st.animFrame % frames.length) + frames.length) % frames.length;
    st.animFrame = frameIdx;

    const animX = panelX + panelW / 2;
    this.animSprite = this.add.sprite(animX, animTop + 266, 'dungeon', frames[frameIdx]).setOriginFromFrame();
    const isCentered = this.animSprite.originY < 0.7;
    const animY = isCentered ? animTop + 172 : animTop + 266;
    this.animSprite.setPosition(animX, animY);
    const zoomScale = getInspectorAnimScale(this.textures.get('dungeon'), animDef, st.animKey.startsWith('hero-'));
    this.animSprite.setScale(zoomScale);
    this.stageLayer.add(this.animSprite);
    this.drawCrosshair(this.stageLayer, animX, animY, 0x58e8d8);

    this.animHeaderText = this.add.text(
      panelX + 12,
      animTop + 10,
      `Anim: ${animDef.key} · ${animDef.frameRate} fps · Frame ${frameIdx + 1}/${frames.length}`,
      {fontSize: '12px', fontStyle: 'bold', color: '#8ce0ff'}
    );
    this.stageLayer.add(this.animHeaderText);
  }

  refreshView() {
    if (!this.stageLayer) return;
    const st = this.ctrl.inspectorState;
    st.filteredIds = this.getFilteredIds(st.category);
    st.totalPages = Math.max(1, Math.ceil(st.filteredIds.length / st.pageSize));
    st.page = Math.max(0, Math.min(st.totalPages - 1, st.page));
    if (!st.filteredIds.includes(st.selectedId)) {
      st.selectedId = st.filteredIds[0] || null;
    }

    this.animSprite = null;
    this.animHeaderText = null;
    this.stageLayer.removeAll(true);
    this.drawBackdrop(this.stageLayer, st.backdrop);

    if (st.tileWrap) {
      this.renderTileWrapInspector(st);
    } else if (st.lineup) {
      this.renderScaleLineup(st);
    } else {
      this.renderGridAndDetail(st);
    }

    syncInspectorDom(this.cfg, st);
  }

  update(_time, deltaMs) {
    if (this.ctrl.mode !== 'inspector') return;
    const st = this.ctrl.inspectorState;
    if (st.lineup || st.tileWrap || !st.animPlaying) return;

    const animDef = resolveInspectorAnimDef(this.cfg, st.animKey, st.animDir);
    if (!animDef || animDef.frames.length <= 1) return;

    this.animAcc += deltaMs / 1000;
    const stepDur = 1 / Math.max(0.5, animDef.frameRate);
    if (this.animAcc >= stepDur) {
      this.animAcc %= stepDur;
      st.animFrame = (st.animFrame + 1) % animDef.frames.length;
      if (this.animSprite && this.animHeaderText) {
        this.animSprite.setFrame(animDef.frames[st.animFrame]);
        this.animSprite.setOriginFromFrame();
        const zoomScale = getInspectorAnimScale(this.textures.get('dungeon'), animDef, st.animKey.startsWith('hero-'));
        this.animSprite.setScale(zoomScale);
        this.animHeaderText.setText(
          `Anim: ${animDef.key} · ${animDef.frameRate} fps · Frame ${st.animFrame + 1}/${animDef.frames.length}`
        );
        syncInspectorDom(this.cfg, st);
      } else {
        this.refreshView();
      }
    }
  }
}

function syncStatusStripAndButtons(cfg, room, run) {
  const objEl = document.getElementById('objective-text');
  if (objEl) objEl.textContent = formatObjective(run.objective);

  const checklistEl = document.getElementById('quest-checklist');
  if (checklistEl) {
    const m = run.questMilestone;
    const items = [
      [m !== 'gate' || room.plateDown, '推箱压板'],
      [m === 'chest' || m === 'complete', '取得回廊钥匙'],
      [m === 'complete', '开启大厅宝箱'],
      [run.cleared, '击败史莱姆通关'],
    ];
    checklistEl.innerHTML = items
      .map(([done, label]) => `<span class="${done ? 'done' : ''}">${done ? '✓' : '○'} ${label}</span>`)
      .join('');
  }

  document.querySelectorAll('#room-buttons button').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.room === room.id);
  });
}

function syncInspectorDom(cfg, st) {
  const pageEl = document.getElementById('inspector-page-label');
  if (pageEl) pageEl.textContent = `${st.page + 1} / ${st.totalPages}`;

  const lineupBtn = document.getElementById('inspector-lineup-btn');
  if (lineupBtn) lineupBtn.classList.toggle('active', st.lineup);

  const tileWrapBtn = document.getElementById('inspector-tilewrap-btn');
  if (tileWrapBtn) tileWrapBtn.classList.toggle('active', st.tileWrap);

  const seamGridBtn = document.getElementById('inspector-seamgrid-btn');
  if (seamGridBtn) seamGridBtn.classList.toggle('active', st.showSeamLines);

  const bgSelect = document.getElementById('inspector-bg');
  if (bgSelect) bgSelect.value = st.backdrop;

  const animKeySel = document.getElementById('inspector-anim-key');
  if (animKeySel) animKeySel.value = st.animKey;

  const animDirSel = document.getElementById('inspector-anim-dir');
  if (animDirSel) {
    animDirSel.value = st.animDir;
    animDirSel.disabled = !DIRECTIONAL_ANIM_PREFIXES.has(st.animKey);
  }

  const catButtons = document.querySelectorAll('#inspector-categories button');
  catButtons.forEach(btn => btn.classList.toggle('active', btn.dataset.category === st.category));

  const animDef = resolveInspectorAnimDef(cfg, st.animKey, st.animDir);
  const scrubber = document.getElementById('inspector-anim-scrubber');
  const frameLabel = document.getElementById('inspector-anim-frame-label');
  if (scrubber) {
    scrubber.max = String(Math.max(0, animDef.frames.length - 1));
    scrubber.value = String(st.animFrame);
  }
  if (frameLabel) {
    frameLabel.textContent = `${st.animFrame + 1} / ${animDef.frames.length}`;
  }
  const playBtn = document.getElementById('inspector-anim-play');
  if (playBtn) playBtn.textContent = st.animPlaying ? '⏸ 暂停' : '▶ 播放';

  const metaEl = document.getElementById('inspector-meta');
  if (metaEl) {
    const meta = st.selectedId ? cfg.catalogMeta.assets[st.selectedId] : null;
    const sheet = !meta && st.selectedId ? cfg.catalogMeta.animSheets?.[st.selectedId] : null;
    if (!meta && !sheet) {
      metaEl.innerHTML = '<span>请选择素材</span>';
    } else if (sheet) {
      const animKeys = (sheet.anims || []).map(a => a.key).join(', ') || 'None';
      metaEl.innerHTML = `
        <div><strong>ID:</strong> ${sheet.id} <span class="meta-ok">animSheet</span></div>
        <div><strong>Source:</strong> ${sheet.sourcePack} · <strong>Category:</strong> ${sheet.category}</div>
        <div><strong>Frames:</strong> ${sheet.frameCount} · <strong>Display:</strong> ${sheet.displayWidth}px · <strong>Footprint:</strong> ${sheet.tileFootprint[0]}×${sheet.tileFootprint[1]}</div>
        <div><strong>Scale:</strong> pixelScale=${sheet.pixelScale} · packScale=${sheet.packScale} · <strong>Pivot:</strong> [${sheet.pivot[0]}, ${sheet.pivot[1]}]</div>
        <div><strong>Anims:</strong> ${animKeys}</div>
      `;
    } else {
      const seam = meta.tileSeamScore
        ? `H=${meta.tileSeamScore.horizontalMae.toFixed(1)}, V=${meta.tileSeamScore.verticalMae.toFixed(1)} [${meta.seamlessAxis || 'both'} · ${meta.seamlessCertified ? '<span class="meta-ok">CERTIFIED</span>' : '<span class="meta-warn">Uncertified</span>'}]`
        : meta.wangSeamScore
          ? `Wang 4×4 H=${meta.wangSeamScore.maxHorizontalMae.toFixed(3)}, V=${meta.wangSeamScore.maxVerticalMae.toFixed(3)} [<span class="meta-ok">${meta.wangConfig?.wangSet || 'Wang'}</span>]`
          : 'N/A';
      const roleNote =
        meta.role === 'static_enemy_ref'
          ? '<span class="meta-warn">static_enemy_ref (Needs Animation)</span>'
          : `<span class="meta-ok">${meta.role}</span>`;
      const edgeWarn = meta.alphaEdgeWarning
        ? '<span class="meta-warn">alphaEdgeWarning: true</span>'
        : '<span class="meta-ok">alphaEdge: clean</span>';
      metaEl.innerHTML = `
        <div><strong>ID:</strong> ${meta.id}</div>
        <div><strong>Source:</strong> ${meta.sourcePack} · ${roleNote}</div>
        <div><strong>Display:</strong> ${meta.displayWidth}px · <strong>Footprint:</strong> ${meta.tileFootprint[0]}×${meta.tileFootprint[1]}</div>
        <div><strong>Native:</strong> ${meta.nativeSize[0]}×${meta.nativeSize[1]} · <strong>Pivot:</strong> [${meta.pivot[0]}, ${meta.pivot[1]}]</div>
        <div><strong>Tile Seam:</strong> ${seam}</div>
        <div><strong>QA:</strong> ${edgeWarn}</div>
      `;
    }
  }
}

function bindDomAndPublicHandle(game, dungeonScene) {
  const ctrl = game.__packController;
  const cfg = ctrl.cfg;
  const stats = cfg.stats;

  // Dynamic stats badge
  const badgeEl = document.getElementById('pack-stats-badge');
  if (badgeEl) {
    const mb = (stats.packed_bytes / (1024 * 1024)).toFixed(2);
    badgeEl.textContent = `${stats.total_frames} Frames · ${stats.atlas_pages.length} Atlas Pages · ${mb} MB (${stats.savings_percent}% saved)`;
  }

  // Dynamic room buttons from worldSpec
  const roomBtnsEl = document.getElementById('room-buttons');
  if (roomBtnsEl && roomBtnsEl.childElementCount === 0) {
    for (const roomSpec of Object.values(cfg.worldSpec.rooms)) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.dataset.room = roomSpec.id;
      btn.textContent = formatRoomLabel(roomSpec.id, cfg.worldSpec);
      if (roomSpec.id === ctrl.sim.room.id) btn.classList.add('active');
      btn.addEventListener('click', () => {
        if (ctrl.mode !== 'play') setMode('play');
        switchRoom(roomSpec.id);
      });
      roomBtnsEl.appendChild(btn);
    }
  }

  // Dynamic Pack Inspector category buttons
  const catWrap = document.getElementById('inspector-categories');
  if (catWrap && catWrap.querySelectorAll('button').length === 0) {
    const addCatBtn = (catKey, label, count) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.dataset.category = catKey;
      b.textContent = `${label} (${count})`;
      if (catKey === ctrl.inspectorState.category) b.classList.add('active');
      b.addEventListener('click', () => {
        ctrl.inspectorState.category = catKey;
        ctrl.inspectorState.page = 0;
        ctrl.inspectorState.lineup = false;
        ctrl.inspectorState.tileWrap = false;
        const insp = game.scene.getScene('InspectorScene');
        if (insp && game.scene.isActive('InspectorScene')) insp.refreshView();
      });
      catWrap.appendChild(b);
    };

    const totalAssets = Object.keys(cfg.catalogMeta.assets).length;
    const animSheetCount = Object.keys(cfg.catalogMeta.animSheets || {}).length;
    addCatBtn('all', CATEGORY_LABELS.all, totalAssets + animSheetCount);
    for (const catKey of Object.keys(cfg.catalogMeta.categories)) {
      addCatBtn(catKey, CATEGORY_LABELS[catKey] || catKey, cfg.catalogMeta.categoryCounts[catKey] || 0);
    }
    if (animSheetCount > 0) {
      addCatBtn('anim_sheets', CATEGORY_LABELS.anim_sheets, animSheetCount);
    }
  }

  function setMode(nextMode) {
    const target = nextMode === 'inspector' ? 'inspector' : 'play';
    if (ctrl.mode === target) return ctrl.mode;
    ctrl.mode = target;

    document.querySelectorAll('#mode-switch button').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.mode === target);
    });

    const inspPanel = document.getElementById('inspector-panel');
    const playStrip = document.getElementById('play-status-strip');
    const playCtrls = document.getElementById('play-controls');

    if (target === 'inspector') {
      if (inspPanel) inspPanel.classList.add('visible');
      if (playStrip) playStrip.style.display = 'none';
      if (playCtrls) playCtrls.style.display = 'none';
      game.scene.sleep('DungeonScene');
      game.scene.sleep('HudScene');
      if (game.scene.isSleeping('InspectorScene')) {
        game.scene.wake('InspectorScene');
        game.scene.getScene('InspectorScene').refreshView();
      } else if (!game.scene.isActive('InspectorScene')) {
        game.scene.start('InspectorScene');
      } else {
        game.scene.getScene('InspectorScene').refreshView();
      }
    } else {
      if (inspPanel) inspPanel.classList.remove('visible');
      if (playStrip) playStrip.style.display = '';
      if (playCtrls) playCtrls.style.display = '';
      if (game.scene.isActive('InspectorScene')) {
        game.scene.sleep('InspectorScene');
      }
      dungeonScene.pendingIntents.length = 0;
      dungeonScene.input.keyboard?.resetKeys?.();
      game.scene.wake('DungeonScene');
      game.scene.wake('HudScene');
      dungeonScene.syncVisuals();
    }
    return ctrl.mode;
  }

  function switchRoom(roomId, preserveRun = true) {
    if (!cfg.worldSpec.rooms[roomId]) return false;
    dungeonScene.submitIntents([{type: 'jump_room', roomId, preserveRun}]);
    return true;
  }

  if (!ctrl.domBound) {
    ctrl.domBound = true;

    document.querySelectorAll('#mode-switch button').forEach(btn => {
      btn.addEventListener('click', () => setMode(btn.dataset.mode));
    });

    const fxBtn = document.getElementById('fx-btn');
    const syncFxButtonLabel = () => {
      if (!fxBtn) return;
      const fxOn = Boolean(dungeonScene.cameraFx?.isEnabled());
      fxBtn.textContent = fxOn ? '✨ 微缩景深: 开' : '✨ 微缩景深: 关';
      fxBtn.classList.toggle('active', fxOn);
    };
    syncFxButtonLabel();
    if (fxBtn) {
      fxBtn.addEventListener('click', () => {
        const next = !dungeonScene.cameraFx?.isEnabled();
        dungeonScene.cameraFx?.setEnabled(next);
        syncFxButtonLabel();
      });
    }

    const timeBtn = document.getElementById('time-btn');
    const timeLabels = {
      day: '☀️ 昼夜: 白昼',
      evening: '🌇 昼夜: 黄昏',
      night: '🌙 昼夜: 夜晚',
    };
    const syncTimeButtonLabel = preset => {
      if (!timeBtn) return;
      const p = preset || dungeonScene.ambientOverlay?.getPreset() || 'day';
      timeBtn.textContent = timeLabels[p] || timeLabels.day;
      timeBtn.classList.toggle('active', p !== 'day');
    };
    dungeonScene.onTimeOfDaySync = syncTimeButtonLabel;
    syncTimeButtonLabel(dungeonScene.ambientOverlay?.getPreset());
    if (timeBtn) {
      timeBtn.addEventListener('click', () => {
        const order = ['day', 'evening', 'night'];
        const cur = dungeonScene.ambientOverlay?.getPreset() || 'day';
        const next = order[(order.indexOf(cur) + 1) % order.length];
        dungeonScene.timeOfDayOverride = next;
        dungeonScene.ambientOverlay?.setPreset(next);
        syncTimeButtonLabel(next);
      });
    }

    const weatherBtn = document.getElementById('weather-btn');
    const weatherLabels = {
      none: '🍃 天气: 无',
      sunmotes: '✨ 天气: 圣光微尘',
      fireflies: '🪲 天气: 萤火虫',
      leaves: '🍃 天气: 飘叶',
      snow: '❄️ 天气: 飞雪',
      rain: '🌧️ 天气: 细雨',
      embers: '🔥 天气: 火星',
    };
    const syncWeatherButtonLabel = preset => {
      if (!weatherBtn) return;
      const p = preset || dungeonScene.weatherFx?.getPreset() || 'none';
      weatherBtn.textContent = weatherLabels[p] || weatherLabels.none;
      weatherBtn.classList.toggle('active', p !== 'none');
    };
    dungeonScene.onWeatherSync = syncWeatherButtonLabel;
    syncWeatherButtonLabel(dungeonScene.weatherFx?.getPreset());
    if (weatherBtn) {
      weatherBtn.addEventListener('click', () => {
        const order = ['none', 'sunmotes', 'fireflies', 'leaves', 'snow', 'rain', 'embers'];
        const cur = dungeonScene.weatherFx?.getPreset() || 'none';
        const next = order[(order.indexOf(cur) + 1) % order.length];
        dungeonScene.weatherOverride = next;
        dungeonScene.weatherFx?.setPreset(next);
        syncWeatherButtonLabel(next);
      });
    }

    const muteBtn = document.getElementById('mute-btn');
    if (muteBtn) {
      muteBtn.addEventListener('click', () => {
        ctrl.audio.setEnabled(!ctrl.audio.isEnabled());
        muteBtn.textContent = ctrl.audio.isEnabled() ? '🔊 音效: 开' : '🔇 音效: 关';
      });
    }

    const resetBtn = document.getElementById('reset-run-btn');
    if (resetBtn) {
      resetBtn.addEventListener('click', () => {
        if (ctrl.mode !== 'play') setMode('play');
        dungeonScene.submitIntents([{type: 'reset_run'}]);
      });
    }

    const bgSelect = document.getElementById('inspector-bg');
    if (bgSelect) {
      bgSelect.addEventListener('change', e => {
        ctrl.inspectorState.backdrop = e.target.value;
        const insp = game.scene.getScene('InspectorScene');
        if (insp && game.scene.isActive('InspectorScene')) insp.refreshView();
      });
    }

    const lineupBtn = document.getElementById('inspector-lineup-btn');
    if (lineupBtn) {
      lineupBtn.addEventListener('click', () => {
        ctrl.inspectorState.lineup = !ctrl.inspectorState.lineup;
        if (ctrl.inspectorState.lineup) ctrl.inspectorState.tileWrap = false;
        const insp = game.scene.getScene('InspectorScene');
        if (insp && game.scene.isActive('InspectorScene')) insp.refreshView();
      });
    }

    const tileWrapBtn = document.getElementById('inspector-tilewrap-btn');
    if (tileWrapBtn) {
      tileWrapBtn.addEventListener('click', () => {
        ctrl.inspectorState.tileWrap = !ctrl.inspectorState.tileWrap;
        if (ctrl.inspectorState.tileWrap) {
          ctrl.inspectorState.lineup = false;
          const tiles = (cfg.catalogMeta.categories.tiles || []).filter(
            tid => cfg.catalogMeta.assets[tid]?.role === 'tile'
          );
          if (tiles.length && !tiles.includes(ctrl.inspectorState.selectedId)) {
            ctrl.inspectorState.selectedId = tiles[0];
          }
        }
        const insp = game.scene.getScene('InspectorScene');
        if (insp && game.scene.isActive('InspectorScene')) insp.refreshView();
      });
    }

    const seamGridBtn = document.getElementById('inspector-seamgrid-btn');
    if (seamGridBtn) {
      seamGridBtn.addEventListener('click', () => {
        ctrl.inspectorState.showSeamLines = !ctrl.inspectorState.showSeamLines;
        const insp = game.scene.getScene('InspectorScene');
        if (insp && game.scene.isActive('InspectorScene')) insp.refreshView();
      });
    }

    const prevPage = document.getElementById('inspector-prev-page');
    const nextPage = document.getElementById('inspector-next-page');
    if (prevPage) {
      prevPage.addEventListener('click', () => {
        ctrl.inspectorState.page = Math.max(0, ctrl.inspectorState.page - 1);
        const insp = game.scene.getScene('InspectorScene');
        if (insp && game.scene.isActive('InspectorScene')) insp.refreshView();
      });
    }
    if (nextPage) {
      nextPage.addEventListener('click', () => {
        ctrl.inspectorState.page = Math.min(ctrl.inspectorState.totalPages - 1, ctrl.inspectorState.page + 1);
        const insp = game.scene.getScene('InspectorScene');
        if (insp && game.scene.isActive('InspectorScene')) insp.refreshView();
      });
    }

    const animKeySel = document.getElementById('inspector-anim-key');
    const animDirSel = document.getElementById('inspector-anim-dir');
    const animPlayBtn = document.getElementById('inspector-anim-play');
    const animScrubber = document.getElementById('inspector-anim-scrubber');

    if (animKeySel) {
      const options = getInspectorAnimOptions(cfg);
      animKeySel.innerHTML = options
        .map(o => `<option value="${o.value}">${o.label}</option>`)
        .join('');
      animKeySel.value = ctrl.inspectorState.animKey;
      animKeySel.addEventListener('change', e => {
        ctrl.inspectorState.animKey = e.target.value;
        ctrl.inspectorState.animFrame = 0;
        const insp = game.scene.getScene('InspectorScene');
        if (insp && game.scene.isActive('InspectorScene')) insp.refreshView();
      });
    }
    if (animDirSel) {
      animDirSel.addEventListener('change', e => {
        ctrl.inspectorState.animDir = e.target.value;
        ctrl.inspectorState.animFrame = 0;
        const insp = game.scene.getScene('InspectorScene');
        if (insp && game.scene.isActive('InspectorScene')) insp.refreshView();
      });
    }
    if (animPlayBtn) {
      animPlayBtn.addEventListener('click', () => {
        ctrl.inspectorState.animPlaying = !ctrl.inspectorState.animPlaying;
        const insp = game.scene.getScene('InspectorScene');
        if (insp && game.scene.isActive('InspectorScene')) insp.refreshView();
      });
    }
    if (animScrubber) {
      animScrubber.addEventListener('input', e => {
        ctrl.inspectorState.animPlaying = false;
        ctrl.inspectorState.animFrame = Number(e.target.value) || 0;
        const insp = game.scene.getScene('InspectorScene');
        if (insp && game.scene.isActive('InspectorScene')) insp.refreshView();
      });
    }
  }

  window.__PHASER_PACK__ = {
    phaserVersion: Phaser.VERSION,
    get game() {
      return game;
    },
    get mode() {
      return ctrl.mode;
    },
    get roomId() {
      return ctrl.sim.room.id;
    },
    sim: ctrl.sim,
    audio: ctrl.audio,
    sdkHelpers: {
      resolveSpeakerPortrait,
      createInputPromptBadge,
      openTiledChest,
      inferRoomAmbience,
    },
    getAudioState() {
      return ctrl.audio?.getState ? ctrl.audio.getState() : null;
    },
    setMode,
    switchRoom,
    getFxState() {
      const camState = dungeonScene.cameraFx?.getState() || {
        supported: false,
        enabled: false,
        hasTiltShift: false,
        hasVignette: false,
      };
      return {
        ...camState,
        pointLightSupported: Boolean(dungeonScene.pointLightRig?.supported),
        pointLightCount: dungeonScene.pointLightRig?.getCount() ?? 0,
        lightMultiplier: dungeonScene.pointLightRig?.getIntensityMultiplier() ?? 1,
        timeOfDay: dungeonScene.ambientOverlay?.getPreset() || 'day',
        weather: dungeonScene.weatherFx?.getPreset() || 'none',
        weatherCount: dungeonScene.weatherFx?.getState()?.activeCount ?? 0,
      };
    },
    setWeather(presetOrAuto) {
      if (!presetOrAuto || presetOrAuto === 'auto') {
        dungeonScene.weatherOverride = null;
        const roomDefault = dungeonScene.sim.room.weatherPreset || 'none';
        const applied = dungeonScene.weatherFx ? dungeonScene.weatherFx.setPreset(roomDefault) : roomDefault;
        dungeonScene.onWeatherSync?.(applied);
        return applied;
      }
      dungeonScene.weatherOverride = String(presetOrAuto);
      const applied = dungeonScene.weatherFx ? dungeonScene.weatherFx.setPreset(presetOrAuto) : 'none';
      dungeonScene.onWeatherSync?.(applied);
      return applied;
    },
    setTimeOfDay(presetOrAuto) {
      if (!presetOrAuto || presetOrAuto === 'auto') {
        dungeonScene.timeOfDayOverride = null;
        const roomDefault = dungeonScene.sim.room.ambientPreset || 'day';
        const applied = dungeonScene.ambientOverlay ? dungeonScene.ambientOverlay.setPreset(roomDefault) : roomDefault;
        dungeonScene.onTimeOfDaySync?.(applied);
        return applied;
      }
      dungeonScene.timeOfDayOverride = String(presetOrAuto);
      const applied = dungeonScene.ambientOverlay ? dungeonScene.ambientOverlay.setPreset(presetOrAuto) : 'day';
      dungeonScene.onTimeOfDaySync?.(applied);
      return applied;
    },
    setCameraFxEnabled(enabled) {
      const next = dungeonScene.cameraFx ? dungeonScene.cameraFx.setEnabled(Boolean(enabled)) : false;
      const fxBtnEl = document.getElementById('fx-btn');
      if (fxBtnEl) {
        fxBtnEl.textContent = next ? '✨ 微缩景深: 开' : '✨ 微缩景深: 关';
        fxBtnEl.classList.toggle('active', next);
      }
      return next;
    },
    get stats() {
      return Object.freeze({...ctrl.cfg.stats});
    },
    syncVisuals() {
      if (dungeonScene.sim.room.id !== dungeonScene.renderedRoomId) {
        dungeonScene.rebuildRoom(dungeonScene.sim.room);
      }
      dungeonScene.syncVisuals();
    },
    getHudState() {
      const hs = game.scene.getScene('HudScene');
      return hs?.hud ? hs.hud.getState() : null;
    },
    toggleSubscreen(force) {
      const hs = game.scene.getScene('HudScene');
      return hs?.hud ? hs.hud.toggleSubscreen(force) : false;
    },
    getSceneState() {
      return {
        renderedRoomId: dungeonScene.renderedRoomId,
        tilemapLayerCount: dungeonScene.tilemapLayers?.length || 0,
        hasBakedBgTexture: Boolean(
          dungeonScene.activeBakedBgKey && dungeonScene.textures.exists(dungeonScene.activeBakedBgKey)
        ),
        camera: {
          scrollX: dungeonScene.cameras.main.scrollX,
          scrollY: dungeonScene.cameras.main.scrollY,
        },
        enemies: Array.from(dungeonScene.entityViews.enemies.entries()).map(([id, v]) => ({
          id,
          visible: Boolean(v.sprite?.visible),
          active: Boolean(v.sprite?.active),
          frame: v.sprite?.frame?.name || null,
          anim: v.sprite?.anims?.currentAnim?.key || null,
          scaleX: v.sprite?.scaleX ?? null,
          scaleY: v.sprite?.scaleY ?? null,
          displayWidth: v.sprite?.displayWidth ?? null,
          displayHeight: v.sprite?.displayHeight ?? null,
        })),
        boomerangs: Array.from(dungeonScene.entityViews.boomerangs.entries()).map(([id, sp]) => ({
          id,
          frame: sp?.frame?.name || null,
          rotation: sp?.rotation ?? 0,
        })),
        crackedFloors: Array.from(dungeonScene.entityViews.crackedFloors.entries()).map(([id, v]) => ({
          id,
          spriteVisible: Boolean(v.sprite?.visible),
          pitVisible: Boolean(v.pitBg?.visible),
        })),
        timedSwitches: Array.from(dungeonScene.entityViews.timedSwitches.entries()).map(([id, v]) => ({
          id,
          glowVisible: Boolean(v.glow?.visible),
        })),
        pushBlocks: Array.from(dungeonScene.entityViews.pushBlocks.entries()).map(([id, v]) => ({
          id,
          x: v.sprite?.x ?? null,
          y: v.sprite?.y ?? null,
        })),
        props: Array.from(dungeonScene.entityViews.props.entries()).map(([id, v]) => ({
          id,
          visible: Boolean(v.sprite?.visible),
          active: Boolean(v.sprite?.active),
          frame: v.sprite?.frame?.name || null,
          anim: v.sprite?.anims?.currentAnim?.key || null,
        })),
        ambientAnims: (dungeonScene.entityViews.ambientAnims || []).map(a => ({
          propId: a.propId,
          anim: a.sprite?.anims?.currentAnim?.key || a.anim || null,
          active: Boolean(a.sprite?.active && a.sprite?.visible),
        })),
        braziers: Array.from(dungeonScene.entityViews.braziers.entries()).map(([id, v]) => ({
          id,
          lit: Boolean(v.lit),
          frame: v.sprite?.frame?.name || null,
          anim: v.sprite?.anims?.currentAnim?.key || null,
          hasLight: Boolean(v.pointLight),
        })),
        enemyProjectiles: Array.from(dungeonScene.entityViews.enemyProjectiles.entries()).map(([id, sp]) => ({
          id,
          frame: sp?.frame?.name || null,
          anim: sp?.anims?.currentAnim?.key || null,
        })),
        npcs: Array.from(dungeonScene.entityViews.npcs.entries()).map(([id, v]) => {
          const simNpc = dungeonScene.sim.room.npcs?.find(n => n.id === id) || null;
          return {
            id,
            visible: Boolean(v.sprite?.visible),
            active: Boolean(v.sprite?.active),
            frame: v.sprite?.frame?.name || null,
            anim: v.sprite?.anims?.currentAnim?.key || null,
            x: simNpc?.x ?? null,
            y: simNpc?.y ?? null,
            facing: simNpc?.facing ?? null,
            moving: Boolean(simNpc?.moving),
            flipX: Boolean(v.sprite?.flipX),
          };
        }),
        heroVisible: Boolean(dungeonScene.heroSprite?.visible && dungeonScene.heroSprite?.active),
        hero: dungeonScene.heroSprite
          ? {
              frame: dungeonScene.heroSprite.frame?.name || null,
              anim: dungeonScene.heroSprite.anims?.currentAnim?.key || null,
              scaleX: dungeonScene.heroSprite.scaleX,
              scaleY: dungeonScene.heroSprite.scaleY,
              displayWidth: dungeonScene.heroSprite.displayWidth,
              displayHeight: dungeonScene.heroSprite.displayHeight,
              alpha: dungeonScene.heroSprite.alpha,
              originX: dungeonScene.heroSprite.originX,
              originY: dungeonScene.heroSprite.originY,
              carryingVisible: Boolean(dungeonScene.heroCarriedSprite?.visible),
            }
          : null,
        questChest: dungeonScene.questChestView?.sprite
          ? {
              frame: dungeonScene.questChestView.sprite.frame?.name || null,
              displayWidth: dungeonScene.questChestView.sprite.displayWidth,
              displayHeight: dungeonScene.questChestView.sprite.displayHeight,
            }
          : null,
      };
    },
    get inspectorState() {
      return Object.freeze({...ctrl.inspectorState, filteredIds: [...ctrl.inspectorState.filteredIds]});
    },
    setInspectorCategory(category) {
      ctrl.inspectorState.category = category;
      ctrl.inspectorState.page = 0;
      ctrl.inspectorState.lineup = false;
      ctrl.inspectorState.tileWrap = false;
      const insp = game.scene.getScene('InspectorScene');
      if (insp && game.scene.isActive('InspectorScene')) insp.refreshView();
    },
    setInspectorBackdrop(backdrop) {
      ctrl.inspectorState.backdrop = backdrop;
      const insp = game.scene.getScene('InspectorScene');
      if (insp && game.scene.isActive('InspectorScene')) insp.refreshView();
    },
    setInspectorLineup(lineup) {
      ctrl.inspectorState.lineup = Boolean(lineup);
      if (ctrl.inspectorState.lineup) ctrl.inspectorState.tileWrap = false;
      const insp = game.scene.getScene('InspectorScene');
      if (insp && game.scene.isActive('InspectorScene')) insp.refreshView();
    },
    setInspectorTileWrap(tileWrap) {
      ctrl.inspectorState.tileWrap = Boolean(tileWrap);
      if (ctrl.inspectorState.tileWrap) {
        ctrl.inspectorState.lineup = false;
        const tiles = cfg.catalogMeta.categories.tiles || [];
        if (tiles.length && !tiles.includes(ctrl.inspectorState.selectedId)) {
          ctrl.inspectorState.selectedId = tiles[0];
        }
      }
      const insp = game.scene.getScene('InspectorScene');
      if (insp && game.scene.isActive('InspectorScene')) insp.refreshView();
    },
    setInspectorSeamLines(showSeamLines) {
      ctrl.inspectorState.showSeamLines = Boolean(showSeamLines);
      const insp = game.scene.getScene('InspectorScene');
      if (insp && game.scene.isActive('InspectorScene')) insp.refreshView();
    },
  };
}

function boot() {
  if (typeof window.Phaser === 'undefined') {
    const banner = document.getElementById('fallback-banner');
    banner.style.display = 'block';
    banner.innerHTML =
      '<strong>Phaser 4 CDN 不可用（离线环境）</strong>：请联网打开，或将 <code>phaser.min.js</code> 放到本目录。素材图集 <code>assets/dungeon-atlas.json</code> 已打包就绪。';
    return;
  }

  new Phaser.Game({
    type: Phaser.AUTO,
    parent: 'game-wrap',
    width: STAGE_W,
    height: STAGE_H,
    pixelArt: false,
    antialias: true,
    scene: [BootScene, DungeonScene, HudScene, InspectorScene],
  });
}

boot();
