/**
 * Soft Fantasy ARPG — Phaser 4 Tiled Object-Layer Spawner & All-in-One Room Builder.
 * Pure ESM (zero DOM dependencies). Works cleanly with Tiled .tmj maps exported by Tools/export_phaser_pack.py.
 *
 * Exports:
 *  - parseTiledProperties(rawProps)
 *  - resolveTiledObjectAnchor(obj, assetMeta)
 *  - extractTiledFloorMask(tilemapOrJson, options)
 *  - extractTiledTerrainGrid(tilemapOrJson, options)
 *  - autoTileWangCornerGrid(cornerGrid, wangSetOrTmj, options)
 *  - tryTiledLedgeHop(actorPos, moveDir, ledges, options)
 *  - stepTiledLedgeHop(plan, dtSec)
 *  - spawnTiledObjects(scene, pack, tilemap, options)
 *  - updateTiledNpcWander(actors, dtSec, options)
 *  - buildDioramaTiledRoom(scene, pack, options)
 */

import {
  DIORAMA_ATLAS_KEY,
  createActorSprite,
  createPropSprite,
  getActorScale,
  getTileTextureKey,
} from './diorama-phaser.js';
import {
  attachArcadeWallColliders,
  bakeDioramaWallTextures,
  compileDioramaWallLayout,
} from './wall-baker.js';
import {
  applyDioramaCameraFX,
  createDioramaAmbientOverlay,
  createDioramaWeatherFX,
  inferLightPreset,
} from './fx-kit.js';

export const ACTOR_PRESETS = Object.freeze({
  npc_elder: Object.freeze({
    frame: 'npc_elder_anim_0',
    animKey: 'elder-idle',
    talkAnimKey: 'elder-talk',
    walkAnimPrefix: 'elder-walk',
    displayWidth: 58,
  }),
  npc_shopkeeper: Object.freeze({
    frame: 'npc_shopkeeper_anim_0',
    animKey: 'shopkeeper-idle',
    talkAnimKey: 'shopkeeper-talk',
    walkAnimPrefix: 'shopkeeper-walk',
    displayWidth: 42,
  }),
  npc_blacksmith: Object.freeze({
    frame: 'npc_blacksmith_anim_0',
    animKey: 'blacksmith-idle',
    talkAnimKey: 'blacksmith-talk',
    walkAnimPrefix: 'blacksmith-walk',
    displayWidth: 48,
  }),
  npc_villager: Object.freeze({
    frame: 'npc_villager_anim_0',
    animKey: 'villager-idle',
    talkAnimKey: 'villager-talk',
    walkAnimPrefix: 'villager-walk',
    displayWidth: 40,
  }),
  npc_guard: Object.freeze({
    frame: 'npc_guard_anim_0',
    animKey: 'guard-idle',
    talkAnimKey: 'guard-talk',
    walkAnimPrefix: 'guard-walk',
    displayWidth: 37,
  }),
  goblin_patrol: Object.freeze({frame: 'enemy_goblin_anim_0', animKey: 'goblin-walk', displayWidth: 62}),
  boar_charge: Object.freeze({frame: 'enemy_boar_anim_0', animKey: 'boar-trot', displayWidth: 74}),
  skeleton_guard: Object.freeze({frame: 'enemy_skeleton_anim_0', animKey: 'skeleton-walk', displayWidth: 64}),
  arcane_mage: Object.freeze({frame: 'enemy_mage_anim_0', animKey: 'mage-float', displayWidth: 50}),
  mushroom_hopper: Object.freeze({frame: 'enemy_mushroom_anim_0', animKey: 'mushroom-hop', displayWidth: 54}),
  bat_orbit: Object.freeze({frame: 'enemy_bat_flap_0', animKey: 'bat-flap', displayWidth: 48}),
  slime_boss: Object.freeze({frame: 'slime_1', animKey: 'slime-idle', displayWidth: 68}),
  golem_boss: Object.freeze({frame: 'boss_golem_idle_0', animKey: 'boss-golem-idle', displayWidth: 116}),
  crimson_knight_boss: Object.freeze({
    frame: 'boss_crimson_knight_idle_0',
    animKey: 'crimson-knight-idle',
    displayWidth: 128,
  }),
  moss_guardian_boss: Object.freeze({
    frame: 'boss_moss_guardian_idle_0',
    animKey: 'moss-guardian-idle',
    displayWidth: 122,
  }),
  astral_archmage_boss: Object.freeze({
    frame: 'boss_astral_archmage_idle_0',
    animKey: 'astral-archmage-idle',
    displayWidth: 118,
  }),
  serpent_moldorm_boss: Object.freeze({
    frame: 'boss_serpent_head_0',
    animKey: 'serpent-head-idle',
    displayWidth: 96,
  }),
  slime_king_boss: Object.freeze({
    frame: 'boss_slime_king_idle_0',
    animKey: 'slime-king-idle',
    displayWidth: 112,
  }),
  astral_dragon_boss: Object.freeze({
    frame: 'boss_astral_dragon_idle_0',
    animKey: 'astral-dragon-idle',
    displayWidth: 124,
  }),
  mimic_ambush: Object.freeze({
    frame: 'enemy_mimic_chest_0',
    animKey: 'mimic-disguise',
    displayWidth: 56,
  }),
});

const TRIGGER_VISUAL_DEFAULTS = Object.freeze({
  portal: 'arena_portal',
  arena_portal: 'arena_portal',
  stairs_down: 'stairs_down',
  stairs_up: 'prop_cliff_stairs',
  stairs: 'stairs_down',
  chest: 'chest_closed',
  chest_closed: 'chest_closed',
  crystal_switch: 'crystal_switch',
  switch: 'crystal_switch',
});

/**
 * Normalize Tiled custom properties from either array [{name, type, value}] or plain object form.
 */
export function parseTiledProperties(rawProps) {
  const out = {};
  if (!rawProps) return out;
  if (Array.isArray(rawProps)) {
    for (const item of rawProps) {
      if (!item || typeof item.name !== 'string') continue;
      out[item.name] = item.value;
    }
    return out;
  }
  if (typeof rawProps === 'object') {
    for (const [k, v] of Object.entries(rawProps)) {
      out[k] = v;
    }
  }
  return out;
}

/**
 * Convert a Tiled object's coordinates to a Phaser world-space anchor matching assetMeta.pivot.
 * Correctly handles Tiled's coordinate convention:
 *   - Tile Objects (typeof obj.gid === 'number'): (x, y) is the BOTTOM-LEFT of the tile rect.
 *   - Rectangle Objects: (x, y) is the TOP-LEFT of the rect.
 *   - Point Objects (obj.point === true or width === 0 && height === 0): (x, y) is the exact point.
 */
export function resolveTiledObjectAnchor(obj, assetMeta = null) {
  const rawX = Number(obj?.x) || 0;
  const rawY = Number(obj?.y) || 0;
  const w = Number(obj?.width) || 0;
  const h = Number(obj?.height) || 0;
  const isTileObject = typeof obj?.gid === 'number';
  const isPoint = !isTileObject && (Boolean(obj?.point) || (w === 0 && h === 0));

  const pivot = Array.isArray(assetMeta?.pivot) && assetMeta.pivot.length >= 2
    ? [Number(assetMeta.pivot[0]), Number(assetMeta.pivot[1])]
    : [0.5, 0.92];

  if (isPoint) {
    return {
      x: rawX,
      y: rawY,
      topLeftX: rawX,
      topLeftY: rawY,
      width: 0,
      height: 0,
      isTileObject: false,
    };
  }

  const topLeftX = rawX;
  const topLeftY = isTileObject ? rawY - h : rawY;
  return {
    x: topLeftX + w * pivot[0],
    y: topLeftY + h * pivot[1],
    topLeftX,
    topLeftY,
    width: w,
    height: h,
    isTileObject,
  };
}

function buildTilesetPropsMap(tmj) {
  const propsByGid = new Map();
  for (const ts of tmj?.tilesets || []) {
    const firstGid = Number(ts.firstgid) || 1;
    for (const tile of ts.tiles || []) {
      propsByGid.set(firstGid + Number(tile.id), parseTiledProperties(tile.properties));
    }
  }
  return propsByGid;
}

function buildTilesetTileIdMap(tmj) {
  const tileIdByGid = new Map();
  for (const [gid, props] of buildTilesetPropsMap(tmj).entries()) {
    if (props.tileId) {
      tileIdByGid.set(gid, String(props.tileId));
    }
  }
  return tileIdByGid;
}

/**
 * Extract a W x H boolean[][] floorMask suitable for compileDioramaWallLayout()
 * from either a live Phaser.Tilemaps.Tilemap or a parsed Tiled .tmj JSON object.
 */
export function extractTiledFloorMask(
  tilemapOrJson,
  {
    floorLayerName = null,
    wallLayerName = 'Walls',
    excludeTileIds = ['wall_cap', 'tile_interior_wall_cap'],
  } = {}
) {
  const excludeSet = new Set(excludeTileIds || []);

  // Live Phaser.Tilemaps.Tilemap path
  if (tilemapOrJson && typeof tilemapOrJson.getLayer === 'function') {
    const candidateNames = floorLayerName ? [floorLayerName] : ['Floor', 'Ground'];
    let floorLayer = null;
    for (const name of candidateNames) {
      floorLayer = tilemapOrJson.getLayer(name);
      if (floorLayer) break;
    }
    if (!floorLayer && Array.isArray(tilemapOrJson.layers) && tilemapOrJson.layers.length > 0) {
      floorLayer = tilemapOrJson.layers[0];
    }
    const wallLayer = wallLayerName ? tilemapOrJson.getLayer(wallLayerName) : null;
    const width = Number(floorLayer?.width ?? tilemapOrJson.width) || 0;
    const height = Number(floorLayer?.height ?? tilemapOrJson.height) || 0;

    const floorMask = [];
    let floorCount = 0;
    for (let y = 0; y < height; y++) {
      const row = [];
      for (let x = 0; x < width; x++) {
        const fTile = floorLayer?.data?.[y]?.[x] || null;
        const wTile = wallLayer?.data?.[y]?.[x] || null;
        const fHasTile = Boolean(fTile && fTile.index > 0);
        const wBlocks = Boolean(wTile && wTile.index > 0);
        const tileId = fTile?.properties?.tileId ? String(fTile.properties.tileId) : null;
        const isFloor = fHasTile && !wBlocks && !(tileId && excludeSet.has(tileId));
        row.push(isFloor);
        if (isFloor) floorCount++;
      }
      floorMask.push(row);
    }
    return {width, height, floorMask, floorCount};
  }

  // Raw Tiled .tmj JSON path
  const tmj = tilemapOrJson || {};
  const layers = Array.isArray(tmj.layers) ? tmj.layers : [];
  const findTileLayer = name => layers.find(l => l.type === 'tilelayer' && l.name === name) || null;
  const candidateNames = floorLayerName ? [floorLayerName] : ['Floor', 'Ground'];
  let floorLayer = null;
  for (const name of candidateNames) {
    floorLayer = findTileLayer(name);
    if (floorLayer) break;
  }
  if (!floorLayer) {
    floorLayer = layers.find(l => l.type === 'tilelayer') || null;
  }
  const wallLayer = wallLayerName ? findTileLayer(wallLayerName) : null;
  const width = Number(floorLayer?.width ?? tmj.width) || 0;
  const height = Number(floorLayer?.height ?? tmj.height) || 0;
  const tileIdByGid = buildTilesetTileIdMap(tmj);

  const floorMask = [];
  let floorCount = 0;
  const fData = Array.isArray(floorLayer?.data) ? floorLayer.data : [];
  const wData = Array.isArray(wallLayer?.data) ? wallLayer.data : [];

  for (let y = 0; y < height; y++) {
    const row = [];
    for (let x = 0; x < width; x++) {
      const idx = y * width + x;
      // Mask off Tiled flip flag bits (bits 29-31) when reading GIDs
      const rawFGid = (Number(fData[idx]) || 0) & 0x1fffffff;
      const rawWGid = (Number(wData[idx]) || 0) & 0x1fffffff;
      const tileId = tileIdByGid.get(rawFGid) || null;
      const isFloor = rawFGid > 0 && rawWGid === 0 && !(tileId && excludeSet.has(tileId));
      row.push(isFloor);
      if (isFloor) floorCount++;
    }
    floorMask.push(row);
  }
  return {width, height, floorMask, floorCount};
}

function resolveLiveTileProps(tilemap, tile) {
  if (!tile || tile.index <= 0) return null;
  if (tile.properties && Object.keys(tile.properties).length > 0) {
    return tile.properties;
  }
  for (const ts of tilemap?.tilesets || []) {
    const localId = tile.index - (Number(ts.firstgid) || 1);
    const props = ts.tileProperties?.[localId];
    if (props) return props;
  }
  return {};
}

/**
 * Extract per-cell walkability, hazard, elevation, bridge-override, and resolved tileId grids across
 * stacked Tiled terrain layers (supports both live Phaser.Tilemaps.Tilemap instances and raw parsed .tmj JSON maps).
 */
export function extractTiledTerrainGrid(
  tilemapOrJson,
  {
    layerNames = ['Ground', 'Floor', 'Plateau', 'Paths'],
    wallLayerName = 'Walls',
    bridgeLayers = ['Props'],
    applyBridgeOverrides = true,
    cellPx = null,
  } = {}
) {
  const isLive = Boolean(tilemapOrJson && typeof tilemapOrJson.getLayer === 'function');
  let width = 0;
  let height = 0;
  const walkableGrid = [];
  const hazardGrid = [];
  const elevationGrid = [];
  const bridgeGrid = [];
  const tileIds = [];

  if (isLive) {
    const activeLayers = [];
    for (const name of layerNames || []) {
      const l = tilemapOrJson.getLayer(name);
      if (l) activeLayers.push(l);
    }
    if (activeLayers.length === 0 && Array.isArray(tilemapOrJson.layers) && tilemapOrJson.layers.length > 0) {
      activeLayers.push(tilemapOrJson.layers[0]);
    }
    const layerElevations = activeLayers.map(layer => {
      const props = parseTiledProperties(layer?.properties);
      return props.elevation !== undefined ? Number(props.elevation) : null;
    });
    const wallLayer = wallLayerName ? tilemapOrJson.getLayer(wallLayerName) : null;
    width = Number(activeLayers[0]?.width ?? tilemapOrJson.width) || 0;
    height = Number(activeLayers[0]?.height ?? tilemapOrJson.height) || 0;

    for (let y = 0; y < height; y++) {
      const wRow = [];
      const hRow = [];
      const eRow = [];
      const bRow = [];
      const idRow = [];
      for (let x = 0; x < width; x++) {
        const wTile = wallLayer?.data?.[y]?.[x] || null;
        const blockedByWall = Boolean(wTile && wTile.index > 0);
        let topTile = null;
        let elev = 0;
        for (let li = 0; li < activeLayers.length; li++) {
          const candidate = activeLayers[li]?.data?.[y]?.[x] || null;
          if (candidate && candidate.index > 0) {
            topTile = candidate;
            if (layerElevations[li] !== null && Number.isFinite(layerElevations[li])) {
              elev = layerElevations[li];
            }
            const cProps = resolveLiveTileProps(tilemapOrJson, candidate);
            if (cProps && cProps.elevation !== undefined && Number.isFinite(Number(cProps.elevation))) {
              elev = Number(cProps.elevation);
            }
          }
        }
        if (!topTile || blockedByWall) {
          wRow.push(false);
          hRow.push(false);
          eRow.push(elev);
          bRow.push(false);
          idRow.push(null);
          continue;
        }
        const props = resolveLiveTileProps(tilemapOrJson, topTile) || {};
        const hazard = Boolean(props.hazard === true);
        const walkable = props.walkable !== undefined ? Boolean(props.walkable) : !hazard;
        const tid = props.tileId ? String(props.tileId) : null;
        wRow.push(walkable);
        hRow.push(hazard);
        eRow.push(elev);
        bRow.push(false);
        idRow.push(tid);
      }
      walkableGrid.push(wRow);
      hazardGrid.push(hRow);
      elevationGrid.push(eRow);
      bridgeGrid.push(bRow);
      tileIds.push(idRow);
    }
  } else {
    // Raw Tiled .tmj JSON path
    const tmj = tilemapOrJson || {};
    const layers = Array.isArray(tmj.layers) ? tmj.layers : [];
    const findTileLayer = name => layers.find(l => l.type === 'tilelayer' && l.name === name) || null;
    const activeLayers = [];
    for (const name of layerNames || []) {
      const l = findTileLayer(name);
      if (l) activeLayers.push(l);
    }
    if (activeLayers.length === 0) {
      const first = layers.find(l => l.type === 'tilelayer');
      if (first) activeLayers.push(first);
    }
    const layerElevations = activeLayers.map(layer => {
      const props = parseTiledProperties(layer?.properties);
      return props.elevation !== undefined ? Number(props.elevation) : null;
    });
    const wallLayer = wallLayerName ? findTileLayer(wallLayerName) : null;
    const wallData = Array.isArray(wallLayer?.data) ? wallLayer.data : [];
    width = Number(activeLayers[0]?.width ?? tmj.width) || 0;
    height = Number(activeLayers[0]?.height ?? tmj.height) || 0;
    const propsByGid = buildTilesetPropsMap(tmj);

    for (let y = 0; y < height; y++) {
      const wRow = [];
      const hRow = [];
      const eRow = [];
      const bRow = [];
      const idRow = [];
      for (let x = 0; x < width; x++) {
        const idx = y * width + x;
        const wallGid = (Number(wallData[idx]) || 0) & 0x1fffffff;
        let topGid = 0;
        let elev = 0;
        for (let li = 0; li < activeLayers.length; li++) {
          const g = (Number(activeLayers[li]?.data?.[idx]) || 0) & 0x1fffffff;
          if (g > 0) {
            topGid = g;
            if (layerElevations[li] !== null && Number.isFinite(layerElevations[li])) {
              elev = layerElevations[li];
            }
            const gProps = propsByGid.get(g);
            if (gProps && gProps.elevation !== undefined && Number.isFinite(Number(gProps.elevation))) {
              elev = Number(gProps.elevation);
            }
          }
        }
        if (topGid === 0 || wallGid > 0) {
          wRow.push(false);
          hRow.push(false);
          eRow.push(elev);
          bRow.push(false);
          idRow.push(null);
          continue;
        }
        const props = propsByGid.get(topGid) || {};
        const hazard = Boolean(props.hazard === true);
        const walkable = props.walkable !== undefined ? Boolean(props.walkable) : !hazard;
        const tid = props.tileId ? String(props.tileId) : null;
        wRow.push(walkable);
        hRow.push(hazard);
        eRow.push(elev);
        bRow.push(false);
        idRow.push(tid);
      }
      walkableGrid.push(wRow);
      hazardGrid.push(hRow);
      elevationGrid.push(eRow);
      bridgeGrid.push(bRow);
      tileIds.push(idRow);
    }
  }

  // Apply dry walkable overrides for rope/wooden bridges spanning water or chasm cells
  if (applyBridgeOverrides && width > 0 && height > 0) {
    const tileW = Number(cellPx || tilemapOrJson?.tileWidth || tilemapOrJson?.tilewidth) || 64;
    const tileH = Number(cellPx || tilemapOrJson?.tileHeight || tilemapOrJson?.tileheight) || 64;
    const insetX = Math.min(tileW * 0.16, 10);
    const insetY = Math.min(tileH * 0.16, 10);
    for (const {objects} of readObjectLayers(tilemapOrJson, bridgeLayers)) {
      for (const obj of objects) {
        if (obj.visible === false) continue;
        const custom = parseTiledProperties(obj.properties);
        const kind = resolveObjType(obj, custom) || String(obj.name || '').trim();
        const assetId = String(custom.assetId || kind);
        const isBridge =
          custom.bridge === true ||
          assetId.startsWith('prop_bridge_') ||
          kind.startsWith('prop_bridge_');
        if (!isBridge) continue;
        const anchor = resolveTiledObjectAnchor(obj, {pivot: [0.5, 0.5]});
        const bw = anchor.width || tileW;
        const bh = anchor.height || tileH;
        const cx0 = Math.max(0, Math.floor((anchor.topLeftX + insetX) / tileW));
        const cx1 = Math.min(width - 1, Math.floor((anchor.topLeftX + bw - insetX) / tileW));
        const cy0 = Math.max(0, Math.floor((anchor.topLeftY + insetY) / tileH));
        const cy1 = Math.min(height - 1, Math.floor((anchor.topLeftY + bh - insetY) / tileH));
        for (let cy = cy0; cy <= cy1; cy++) {
          for (let cx = cx0; cx <= cx1; cx++) {
            bridgeGrid[cy][cx] = true;
            walkableGrid[cy][cx] = true;
            hazardGrid[cy][cx] = false;
          }
        }
      }
    }
  }

  let walkableCount = 0;
  let hazardCount = 0;
  let bridgeCount = 0;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (walkableGrid[y][x]) walkableCount++;
      if (hazardGrid[y][x]) hazardCount++;
      if (bridgeGrid[y][x]) bridgeCount++;
    }
  }

  return {
    width,
    height,
    walkableGrid,
    hazardGrid,
    elevationGrid,
    bridgeGrid,
    tileIds,
    walkableCount,
    hazardCount,
    bridgeCount,
  };
}

function resolveWangSetObject(wangSetOrTmj, wangSetName = null) {
  if (!wangSetOrTmj || typeof wangSetOrTmj !== 'object') return null;
  if (Array.isArray(wangSetOrTmj.wangtiles)) return wangSetOrTmj;
  let sets = [];
  if (Array.isArray(wangSetOrTmj.wangsets)) {
    sets = wangSetOrTmj.wangsets;
  } else if (Array.isArray(wangSetOrTmj.tilesets)) {
    for (const ts of wangSetOrTmj.tilesets) {
      if (Array.isArray(ts.wangsets)) sets.push(...ts.wangsets);
    }
  }
  if (sets.length === 0) return null;
  if (wangSetName) {
    return sets.find(s => s.name === wangSetName) || null;
  }
  return sets[0];
}

/**
 * Deterministically resolve an (H+1) x (W+1) corner-terrain vertex grid against a Tiled corner Wang set.
 * Matches Tiled 1.10/1.11 wangid order: [Top, TopRight, Right, BottomRight, Bottom, BottomLeft, Left, TopLeft].
 */
export function autoTileWangCornerGrid(
  cornerGrid,
  wangSetOrTmj,
  {
    wangSetName = null,
    firstGid = 1,
    fallbackTileId = 0,
    omitPureColor = null,
  } = {}
) {
  const wangSet = resolveWangSetObject(wangSetOrTmj, wangSetName);
  if (!wangSet) {
    throw new Error(`Wang set not found${wangSetName ? `: ${wangSetName}` : ''}`);
  }
  if (!Array.isArray(cornerGrid) || cornerGrid.length < 2 || !Array.isArray(cornerGrid[0]) || cornerGrid[0].length < 2) {
    throw new Error('autoTileWangCornerGrid requires a 2D cornerGrid of size >= 2x2');
  }

  const lookup = new Map();
  for (const wt of wangSet.wangtiles || []) {
    const rawId = Array.isArray(wt.wangid)
      ? wt.wangid.map(Number)
      : String(wt.wangid || '')
          .split(',')
          .map(s => Number(s.trim()));
    if (rawId.length !== 8) continue;
    // Corner slots in Tiled wangid: TL=7, TR=1, BR=3, BL=5
    const key = `${rawId[7]},${rawId[1]},${rawId[3]},${rawId[5]}`;
    if (!lookup.has(key)) {
      lookup.set(key, Number(wt.tileid));
    }
  }

  const height = cornerGrid.length - 1;
  const width = cornerGrid[0].length - 1;
  const tileIds = [];
  const gids = [];
  let unmatchedCount = 0;

  for (let y = 0; y < height; y++) {
    const tidRow = [];
    const gidRow = [];
    for (let x = 0; x < width; x++) {
      const tl = Number(cornerGrid[y][x]) || 0;
      const tr = Number(cornerGrid[y][x + 1]) || 0;
      const br = Number(cornerGrid[y + 1][x + 1]) || 0;
      const bl = Number(cornerGrid[y + 1][x]) || 0;
      if (omitPureColor !== null && tl === omitPureColor && tr === omitPureColor && br === omitPureColor && bl === omitPureColor) {
        tidRow.push(-1);
        gidRow.push(0);
        continue;
      }
      const key = `${tl},${tr},${br},${bl}`;
      if (lookup.has(key)) {
        const localId = lookup.get(key);
        tidRow.push(localId);
        gidRow.push(firstGid + localId);
      } else {
        unmatchedCount++;
        tidRow.push(fallbackTileId);
        gidRow.push(firstGid + fallbackTileId);
      }
    }
    tileIds.push(tidRow);
    gids.push(gidRow);
  }

  return {width, height, tileIds, gids, unmatchedCount};
}

function readObjectLayers(tilemapOrJson, layerNames) {
  const results = [];
  for (const name of layerNames || []) {
    if (tilemapOrJson && typeof tilemapOrJson.getObjectLayer === 'function') {
      const ol = tilemapOrJson.getObjectLayer(name);
      if (ol && Array.isArray(ol.objects)) {
        results.push({name, objects: ol.objects});
      }
    } else if (Array.isArray(tilemapOrJson?.layers)) {
      const ol = tilemapOrJson.layers.find(l => l.type === 'objectgroup' && l.name === name);
      if (ol && Array.isArray(ol.objects)) {
        results.push({name, objects: ol.objects});
      }
    }
  }
  return results;
}

function getAssetMeta(pack, assetId) {
  return pack?.assets?.[assetId] || pack?.catalogMeta?.assets?.[assetId] || null;
}

function resolveObjType(obj, props) {
  return String(props.type || obj?.type || obj?.class || '').trim();
}

function parseTiledWaypoints(custom, startX, startY, offsetX = 0, offsetY = 0) {
  const out = [];
  const raw = custom?.waypoints;
  if (Array.isArray(raw)) {
    for (const pt of raw) {
      if (Array.isArray(pt) && pt.length >= 2) {
        const px = Number(pt[0]);
        const py = Number(pt[1]);
        if (Number.isFinite(px) && Number.isFinite(py)) out.push({x: offsetX + px, y: offsetY + py});
      } else if (pt && typeof pt === 'object' && Number.isFinite(Number(pt.x)) && Number.isFinite(Number(pt.y))) {
        out.push({x: offsetX + Number(pt.x), y: offsetY + Number(pt.y)});
      }
    }
  } else if (typeof raw === 'string' && raw.trim()) {
    const trimmed = raw.trim();
    if (trimmed.startsWith('[')) {
      try {
        const parsed = JSON.parse(trimmed);
        if (Array.isArray(parsed)) {
          return parseTiledWaypoints({waypoints: parsed}, startX, startY, offsetX, offsetY);
        }
      } catch {
        // fall through to delimited syntax
      }
    }
    for (const token of trimmed.split(/[;|]/)) {
      const parts = token.split(',').map(s => Number(s.trim()));
      if (parts.length >= 2 && Number.isFinite(parts[0]) && Number.isFinite(parts[1])) {
        out.push({x: offsetX + parts[0], y: offsetY + parts[1]});
      }
    }
  }
  if (out.length >= 2) return out;
  const pdx = Number(custom?.patrolDx) || 0;
  const pdy = Number(custom?.patrolDy) || 0;
  if (Math.abs(pdx) > 1 || Math.abs(pdy) > 1) {
    return [
      {x: startX, y: startY},
      {x: startX + pdx, y: startY + pdy},
    ];
  }
  return [];
}

/**
 * Spawn calibrated Diorama props, actors, player spawn, and trigger zones from Tiled object layers.
 */
export function spawnTiledObjects(
  scene,
  pack,
  tilemap,
  {
    atlasKey = DIORAMA_ATLAS_KEY,
    offsetX = 0,
    offsetY = 0,
    cellPx = pack?.cellPx || 64,
    propLayers = ['Props'],
    entityLayers = ['Entities'],
    triggerLayers = ['Triggers'],
    createColliders = true,
    createShadows = true,
    pointLightRig = null,
    layer = null,
    onSpawnProp = null,
    onSpawnActor = null,
    onSpawnTrigger = null,
  } = {}
) {
  const hasArcade = Boolean(createColliders && scene?.physics?.add?.staticGroup);
  const propColliders = hasArcade ? scene.physics.add.staticGroup() : null;
  const triggerZones = hasArcade ? scene.physics.add.staticGroup() : null;
  const tex = scene?.textures?.exists?.(atlasKey) ? scene.textures.get(atlasKey) : null;

  let playerSpawn = null;
  const props = [];
  const actors = [];
  const triggers = [];
  const ledges = [];
  const lights = [];

  const pushLedgeUnique = rec => {
    const dup = ledges.some(
      existing =>
        existing.direction === rec.direction &&
        Math.hypot(existing.x - rec.x, existing.y - rec.y) < cellPx * 0.5
    );
    if (!dup) ledges.push(rec);
  };

  const addToLayer = obj => {
    if (layer && obj) layer.add(obj);
  };

  // 1) Props object layers
  for (const {objects} of readObjectLayers(tilemap, propLayers)) {
    for (const obj of objects) {
      if (obj.visible === false) continue;
      const custom = parseTiledProperties(obj.properties);
      const rawAssetId = String(custom.assetId || resolveObjType(obj, custom) || obj.name || '').trim();
      const animSheetProp = pack?.catalogMeta?.animSheets?.[rawAssetId] || pack?.animSheets?.[rawAssetId] || null;
      const assetId = animSheetProp?.frameNames?.[0] || animSheetProp?.firstFrame || rawAssetId;
      if (!assetId || (tex && !tex.has(assetId))) continue;

      const meta = getAssetMeta(pack, rawAssetId) || animSheetProp || getAssetMeta(pack, assetId);
      const anchor = resolveTiledObjectAnchor(obj, meta);
      const wx = offsetX + anchor.x;
      const wy = offsetY + anchor.y;
      const displayWidth =
        typeof custom.displayWidth === 'number'
          ? custom.displayWidth
          : obj.width > 0
            ? obj.width
            : meta?.displayWidth ?? null;

      const sprite = createPropSprite(scene, pack, wx, wy, assetId, {atlasKey, displayWidth});
      const firstAnim = animSheetProp?.anims?.[0];
      const propAnimKey = custom.animKey || (typeof firstAnim === 'string' ? firstAnim : firstAnim?.key) || null;
      if (propAnimKey && scene?.anims?.exists?.(propAnimKey)) {
        sprite.play(propAnimKey);
      }
      if (custom.flip || obj.flippedHorizontal) sprite.setFlipX(true);
      const isBridge = custom.bridge === true || rawAssetId.startsWith('prop_bridge_');
      const isLedge = custom.oneWayJump === true || rawAssetId === 'prop_cliff_ledge_south';
      const isFloor = custom.layer === 'floor';
      sprite.setDepth(isBridge ? 4.5 : isFloor ? 4 : isLedge ? 4.8 : 10 + wy * 0.01);
      addToLayer(sprite);

      let shadow = null;
      if (createShadows && !isFloor && !isBridge && !isLedge) {
        const sw = Math.max(24, (displayWidth || sprite.displayWidth || 48) * 0.52);
        shadow = scene.add.ellipse(wx, wy - 3, sw, Math.max(10, sw * 0.34), 0x000000, 0.3).setDepth(5);
        addToLayer(shadow);
      }

      let collider = null;
      if (propColliders && !isFloor && !isBridge && !isLedge && custom.collidable !== false) {
        const fp = Array.isArray(meta?.tileFootprint) ? meta.tileFootprint : [1, 1];
        const cw = Math.max(18, Math.round(fp[0] * cellPx * 0.72));
        const ch = Math.max(14, Math.round(fp[1] * cellPx * 0.48));
        collider = scene.add.zone(wx, wy - ch * 0.5, cw, ch);
        scene.physics.add.existing(collider, true);
        propColliders.add(collider);
      }

      if (isLedge) {
        const center = resolveTiledObjectAnchor(obj, {pivot: [0.5, 0.5]});
        pushLedgeUnique({
          id: obj.id ?? `ledge_${ledges.length}`,
          name: obj.name || rawAssetId,
          x: offsetX + center.x,
          y: offsetY + center.y,
          width: Math.max(cellPx, center.width || displayWidth || cellPx * 2),
          height: Math.max(24, center.height || cellPx * 0.8),
          direction: String(custom.jumpDirection || 'south'),
          dropTiles: Number(custom.dropTiles) > 0 ? Number(custom.dropTiles) : 2,
          elevationDelta: custom.elevationDelta !== undefined ? Number(custom.elevationDelta) : -1,
          oneWayJump: true,
          properties: custom,
          raw: obj,
        });
      }

      let light = null;
      const preset = custom.lightPreset || (custom.glow ? inferLightPreset(assetId) || 'lantern' : inferLightPreset(assetId));
      if (pointLightRig && preset) {
        light = pointLightRig.addLight({
          id: `tiled_prop_${obj.id || props.length}`,
          x: wx,
          y: wy,
          preset,
        });
        if (light) lights.push(light);
      }

      const rec = {
        id: obj.id ?? `prop_${props.length}`,
        name: obj.name || assetId,
        assetId,
        x: wx,
        y: wy,
        sprite,
        shadow,
        collider,
        light,
        properties: custom,
        raw: obj,
      };
      props.push(rec);
      if (typeof onSpawnProp === 'function') onSpawnProp(rec);
    }
  }

  // 2) Entities object layers (player_spawn, NPCs, enemies)
  for (const {objects} of readObjectLayers(tilemap, entityLayers)) {
    for (const obj of objects) {
      if (obj.visible === false) continue;
      const custom = parseTiledProperties(obj.properties);
      const kind = resolveObjType(obj, custom) || String(obj.name || '').trim();

      if (kind === 'player_spawn' || obj.name === 'player_spawn' || custom.role === 'player_spawn') {
        const anchor = resolveTiledObjectAnchor(obj, {pivot: [0.5, 0.5]});
        playerSpawn = {
          x: offsetX + anchor.x,
          y: offsetY + anchor.y,
          facing: String(custom.facing || 'south'),
          properties: custom,
          raw: obj,
        };
        continue;
      }

      const preset = ACTOR_PRESETS[kind] || ACTOR_PRESETS[custom.profile] || null;
      const initialFrame = custom.frame || preset?.frame || custom.assetId || kind;
      if (!initialFrame || (tex && !tex.has(initialFrame))) continue;

      const anchor = resolveTiledObjectAnchor(obj, {pivot: [0.5, 0.92]});
      const wx = offsetX + anchor.x;
      const wy = offsetY + anchor.y;

      let sprite;
      if (preset || custom.useActorScale !== false) {
        const defW = preset?.displayWidth || getAssetMeta(pack, initialFrame)?.displayWidth || null;
        const scaleMult =
          typeof custom.displayWidth === 'number' && defW
            ? custom.displayWidth / defW
            : typeof custom.scale === 'number'
              ? custom.scale
              : 1;
        sprite = createActorSprite(scene, pack, wx, wy, initialFrame, {
          atlasKey,
          scaleMultiplier: scaleMult,
        });
      } else {
        sprite = createPropSprite(scene, pack, wx, wy, initialFrame, {
          atlasKey,
          displayWidth: custom.displayWidth ?? null,
        });
      }

      sprite.setDepth(kind === 'bat_orbit' ? 22 : 10 + wy * 0.01);
      if (custom.flip || obj.flippedHorizontal) sprite.setFlipX(true);
      const animKey = custom.animKey || preset?.animKey || null;
      if (animKey && scene?.anims?.exists?.(animKey)) {
        sprite.play(animKey);
      }
      addToLayer(sprite);

      let shadow = null;
      if (createShadows) {
        const sw = Math.max(30, Math.round((preset?.displayWidth || 56) * 0.65));
        shadow = scene.add.ellipse(wx, wy - 2, sw, Math.max(12, Math.round(sw * 0.34)), 0x000000, 0.35).setDepth(8.5);
        addToLayer(shadow);
      }

      const walkAnimPrefix = custom.walkAnimPrefix || preset?.walkAnimPrefix || null;
      const talkAnimKey = custom.talkAnimKey || preset?.talkAnimKey || null;
      const waypoints = parseTiledWaypoints(custom, wx, wy, offsetX, offsetY);
      const patrolState =
        waypoints.length >= 2
          ? {
              waypoints,
              waypointIdx: 1,
              speed: Number(custom.patrolSpeed) > 0 ? Number(custom.patrolSpeed) : 56,
              pauseDuration:
                Number(custom.pauseDuration ?? custom.patrolPause) >= 0 &&
                (custom.pauseDuration !== undefined || custom.patrolPause !== undefined)
                  ? Number(custom.pauseDuration ?? custom.patrolPause)
                  : 1.2,
              pauseTimer: 0,
              facing: String(custom.facing || 'south'),
              moving: false,
              paused: false,
            }
          : null;

      const rec = {
        id: obj.id ?? `actor_${actors.length}`,
        name: obj.name || kind,
        type: kind,
        profile: String(custom.profile || kind),
        animKey,
        idleAnimKey: animKey,
        talkAnimKey,
        walkAnimPrefix,
        patrolState,
        x: wx,
        y: wy,
        sprite,
        shadow,
        baseScale: getActorScale(pack),
        properties: custom,
        raw: obj,
      };
      actors.push(rec);
      if (typeof onSpawnActor === 'function') onSpawnActor(rec);
    }
  }

  // 3) Triggers object layers (doors, gates, portals, stairs, chests, switches, zones)
  for (const {objects} of readObjectLayers(tilemap, triggerLayers)) {
    for (const obj of objects) {
      if (obj.visible === false) continue;
      const custom = parseTiledProperties(obj.properties);
      const kind = resolveObjType(obj, custom) || String(obj.name || 'trigger').trim();
      const center = resolveTiledObjectAnchor(obj, {pivot: [0.5, 0.5]});
      const wx = offsetX + center.x;
      const wy = offsetY + center.y;
      const zw = Math.max(24, center.width || cellPx);
      const zh = Math.max(24, center.height || cellPx);

      const visualId = custom.assetId || TRIGGER_VISUAL_DEFAULTS[kind] || null;
      let sprite = null;
      if (visualId && custom.showVisual !== false && kind !== 'gate' && (!tex || tex.has(visualId))) {
        const vAnchor = resolveTiledObjectAnchor(obj, getAssetMeta(pack, visualId) || {pivot: [0.5, 0.5]});
        const vx = offsetX + vAnchor.x;
        const vy = offsetY + vAnchor.y;
        sprite = createPropSprite(scene, pack, vx, vy, visualId, {
          atlasKey,
          displayWidth: custom.displayWidth ?? null,
        });
        sprite.setDepth(kind === 'portal' || kind.startsWith('stairs') ? 6 : 10 + vy * 0.01);
        addToLayer(sprite);
      }

      let light = null;
      const preset = custom.lightPreset || inferLightPreset(visualId || kind);
      if (pointLightRig && preset) {
        light = pointLightRig.addLight({
          id: `tiled_trigger_${obj.id || triggers.length}`,
          x: wx,
          y: wy,
          preset,
        });
        if (light) lights.push(light);
      }

      const rec = {
        id: obj.id ?? `trigger_${triggers.length}`,
        name: obj.name || kind,
        type: kind,
        kind,
        x: wx,
        y: wy,
        width: zw,
        height: zh,
        targetRoom: custom.targetRoom ?? null,
        targetSpawn: custom.targetSpawn ?? null,
        passageCell: typeof custom.passageCell === 'number' ? custom.passageCell : null,
        sprite,
        zone: null,
        light,
        properties: custom,
        raw: obj,
      };

      if (triggerZones) {
        const zone = scene.add.zone(wx, wy, zw, zh);
        scene.physics.add.existing(zone, true);
        if (typeof zone.setData === 'function') {
          zone.setData('trigger', rec);
        }
        triggerZones.add(zone);
        rec.zone = zone;
      }

      triggers.push(rec);
      if (kind === 'ledge' || custom.oneWayJump === true) {
        pushLedgeUnique({
          id: rec.id,
          name: rec.name,
          x: wx,
          y: wy,
          width: zw,
          height: zh,
          direction: String(custom.jumpDirection || 'south'),
          dropTiles: Number(custom.dropTiles) > 0 ? Number(custom.dropTiles) : 2,
          elevationDelta: custom.elevationDelta !== undefined ? Number(custom.elevationDelta) : -1,
          oneWayJump: true,
          properties: custom,
          raw: obj,
        });
      }
      if (typeof onSpawnTrigger === 'function') onSpawnTrigger(rec);
    }
  }

  return {
    playerSpawn,
    props,
    actors,
    triggers,
    ledges,
    propColliders,
    triggerZones,
    lights,
  };
}

function normalizeHopDirection(moveDir) {
  if (typeof moveDir === 'string') return moveDir.toLowerCase();
  if (moveDir && typeof moveDir === 'object') {
    const dx = Number(moveDir.x) || 0;
    const dy = Number(moveDir.y) || 0;
    if (Math.abs(dx) < 1e-4 && Math.abs(dy) < 1e-4) return null;
    if (Math.abs(dx) >= Math.abs(dy)) return dx > 0 ? 'east' : 'west';
    return dy > 0 ? 'south' : 'north';
  }
  return null;
}

/**
 * Check whether an actor moving in `moveDir` triggers a 1-way jumpable cliff ledge hop.
 * Pure ESM (zero Phaser/DOM dependencies). Returns a parabolic TiledLedgeHopPlan or null.
 */
export function tryTiledLedgeHop(
  actorPos,
  moveDir,
  ledges,
  {
    cellPx = 64,
    triggerMarginPx = 24,
    duration = 0.36,
    arcHeightPx = 38,
  } = {}
) {
  if (!actorPos || !Array.isArray(ledges) || ledges.length === 0) return null;
  const dir = normalizeHopDirection(moveDir);
  if (!dir) return null;
  const ax = Number(actorPos.x);
  const ay = Number(actorPos.y);
  if (!Number.isFinite(ax) || !Number.isFinite(ay)) return null;

  for (const ledge of ledges) {
    if (!ledge || ledge.oneWayJump === false) continue;
    const lDir = String(ledge.direction || 'south').toLowerCase();
    if (lDir !== dir) continue;
    const hw = Math.max(16, (Number(ledge.width) || cellPx * 2) * 0.5);
    const hh = Math.max(12, (Number(ledge.height) || cellPx * 0.8) * 0.5);
    const dropPx = (Number(ledge.dropTiles) > 0 ? Number(ledge.dropTiles) : 2) * cellPx;

    if (lDir === 'south') {
      const withinX = ax >= ledge.x - hw - 6 && ax <= ledge.x + hw + 6;
      const topLip = ledge.y - hh;
      const withinLip = ay >= topLip - triggerMarginPx && ay <= ledge.y + 8;
      if (withinX && withinLip) {
        return {
          ledgeId: ledge.id,
          direction: lDir,
          startX: ax,
          startY: ay,
          endX: ax,
          endY: ledge.y + hh + Math.max(cellPx * 0.65, dropPx - hh),
          duration,
          elapsed: 0,
          arcHeightPx,
          elevationDelta: ledge.elevationDelta ?? -1,
          done: false,
        };
      }
    } else if (lDir === 'east' || lDir === 'west') {
      const withinY = ay >= ledge.y - hh - 6 && ay <= ledge.y + hh + 6;
      const lipX = lDir === 'east' ? ledge.x - hw : ledge.x + hw;
      const withinLip = Math.abs(ax - lipX) <= triggerMarginPx;
      if (withinY && withinLip) {
        const sign = lDir === 'east' ? 1 : -1;
        return {
          ledgeId: ledge.id,
          direction: lDir,
          startX: ax,
          startY: ay,
          endX: ledge.x + sign * (hw + Math.max(cellPx * 0.65, dropPx - hw)),
          endY: ay,
          duration,
          elapsed: 0,
          arcHeightPx,
          elevationDelta: ledge.elevationDelta ?? -1,
          done: false,
        };
      }
    }
  }
  return null;
}

/**
 * Advance a TiledLedgeHopPlan by `dtSec` and return the interpolated world (x, y) + parabolic hop height `z`.
 */
export function stepTiledLedgeHop(plan, dtSec = 0) {
  if (!plan) {
    return {x: 0, y: 0, z: 0, progress: 1, done: true};
  }
  const dt = Math.max(0, Number(dtSec) || 0);
  const dur = Math.max(1e-4, Number(plan.duration) || 0.36);
  plan.elapsed = Math.min(dur, (Number(plan.elapsed) || 0) + dt);
  const progress = Math.min(1, plan.elapsed / dur);
  const x = plan.startX + (plan.endX - plan.startX) * progress;
  const y = plan.startY + (plan.endY - plan.startY) * progress;
  const z = Math.sin(Math.PI * progress) * (Number(plan.arcHeightPx) || 38);
  plan.done = progress >= 1;
  return {x, y, z, progress, done: plan.done};
}

function directionFromDelta(dx, dy, fallback = 'south') {
  if (Math.abs(dx) < 1e-4 && Math.abs(dy) < 1e-4) return fallback;
  if (Math.abs(dx) >= Math.abs(dy)) return dx >= 0 ? 'east' : 'west';
  return dy >= 0 ? 'south' : 'north';
}

function syncActorWanderSprite(actor) {
  const st = actor.patrolState;
  const sprite = actor.sprite;
  if (sprite) {
    if (typeof sprite.setPosition === 'function') sprite.setPosition(actor.x, actor.y);
    else {
      sprite.x = actor.x;
      sprite.y = actor.y;
    }
    if (typeof sprite.setDepth === 'function') sprite.setDepth(10 + actor.y * 0.01);

    let desiredKey = actor.idleAnimKey || actor.animKey || null;
    let desiredFlipX = false;
    if (st.moving && actor.walkAnimPrefix) {
      if (st.facing === 'north') {
        desiredKey = `${actor.walkAnimPrefix}-north`;
      } else if (st.facing === 'south') {
        desiredKey = `${actor.walkAnimPrefix}-south`;
      } else {
        desiredKey = `${actor.walkAnimPrefix}-side`;
        desiredFlipX = st.facing === 'west';
      }
    }
    if (typeof sprite.setFlipX === 'function') sprite.setFlipX(desiredFlipX);
    else sprite.flipX = desiredFlipX;

    if (desiredKey && typeof sprite.play === 'function') {
      const animManager = sprite.scene?.anims || null;
      const canPlay = animManager ? animManager.exists(desiredKey) : true;
      const currentKey = sprite.anims?.currentAnim?.key || null;
      if (canPlay && currentKey !== desiredKey) {
        sprite.play(desiredKey, true);
      }
    }
  }
  if (actor.shadow) {
    if (typeof actor.shadow.setPosition === 'function') actor.shadow.setPosition(actor.x, actor.y - 2);
    else {
      actor.shadow.x = actor.x;
      actor.shadow.y = actor.y - 2;
    }
  }
}

/**
 * Step waypoint-patrolling Town NPCs spawned by spawnTiledObjects / buildDioramaTiledRoom.
 * Supports 4-way directional walk animations (`walkAnimPrefix` + `-north`/`-south`/`-side` with flipX),
 * polite yielding when the player walks close, and pausing during dialog.
 * Returns the count of actors actively moving this frame.
 */
export function updateTiledNpcWander(
  actors,
  dtSec = 0,
  {
    playerX = null,
    playerY = null,
    yieldRadius = 40,
    pausedActorIds = null,
  } = {}
) {
  if (!Array.isArray(actors) || actors.length === 0) return 0;
  const dt = Math.max(0, Math.min(0.25, Number(dtSec) || 0));
  const hasPlayer = Number.isFinite(playerX) && Number.isFinite(playerY);
  const pausedSet = pausedActorIds instanceof Set ? pausedActorIds : Array.isArray(pausedActorIds) ? new Set(pausedActorIds) : null;
  let movingCount = 0;

  for (const actor of actors) {
    const st = actor?.patrolState;
    if (!st || !Array.isArray(st.waypoints) || st.waypoints.length < 2) continue;

    if (st.paused || (pausedSet && (pausedSet.has(actor.id) || pausedSet.has(actor.name)))) {
      st.moving = false;
      if (hasPlayer) st.facing = directionFromDelta(playerX - actor.x, playerY - actor.y, st.facing);
      syncActorWanderSprite(actor);
      continue;
    }

    if (hasPlayer && yieldRadius > 0) {
      const pdx = playerX - actor.x;
      const pdy = playerY - actor.y;
      if (Math.hypot(pdx, pdy) <= yieldRadius) {
        st.moving = false;
        st.facing = directionFromDelta(pdx, pdy, st.facing);
        syncActorWanderSprite(actor);
        continue;
      }
    }

    if (st.pauseTimer > 0) {
      st.pauseTimer = Math.max(0, st.pauseTimer - dt);
      st.moving = false;
      syncActorWanderSprite(actor);
      continue;
    }

    const target = st.waypoints[st.waypointIdx % st.waypoints.length];
    const dx = target.x - actor.x;
    const dy = target.y - actor.y;
    const dist = Math.hypot(dx, dy);
    const step = st.speed * dt;

    if (dist <= Math.max(2, step)) {
      actor.x = target.x;
      actor.y = target.y;
      st.waypointIdx = (st.waypointIdx + 1) % st.waypoints.length;
      st.pauseTimer = st.pauseDuration;
      st.moving = false;
    } else if (step > 0) {
      actor.x += (dx / dist) * step;
      actor.y += (dy / dist) * step;
      st.facing = directionFromDelta(dx, dy, st.facing);
      st.moving = true;
      movingCount++;
    } else {
      st.moving = false;
    }

    syncActorWanderSprite(actor);
  }
  return movingCount;
}

/**
 * Play the 3-frame chest-open-seq flipbook on a Tiled chest trigger or sprite, settling cleanly on finalFrame.
 */
export function openTiledChest(
  scene,
  triggerOrSprite,
  {
    atlasKey = DIORAMA_ATLAS_KEY,
    animKey = 'chest-open-seq',
    finalFrame = 'chest_open',
  } = {}
) {
  const sprite = triggerOrSprite?.sprite || triggerOrSprite || null;
  if (!sprite) return {played: false, animKey: null, settledFrame: null};
  const tex = scene?.textures?.exists?.(atlasKey) ? scene.textures.get(atlasKey) : null;
  const targetWidth = sprite.displayWidth || 58;

  const settle = () => {
    if (!sprite?.active && !sprite?.scene) return;
    if (finalFrame && tex?.has?.(finalFrame)) {
      sprite.setFrame?.(finalFrame);
      sprite.setOriginFromFrame?.();
      if (sprite.width > 0) sprite.setScale?.(targetWidth / sprite.width);
    }
  };

  if (animKey && scene?.anims?.exists?.(animKey) && typeof sprite.play === 'function') {
    sprite.once?.('animationcomplete', settle);
    sprite.play(animKey);
    return {played: true, animKey, settledFrame: finalFrame};
  }
  settle();
  return {played: false, animKey: null, settledFrame: finalFrame};
}

/**
 * All-in-one Phaser 4 Tiled room builder:
 *  - mounts Tiled terrain tilelayers (2px extruded tileset)
 *  - spawns Props, Entities, Triggers (+ optional Arcade Physics static groups & PointLights)
 *  - optionally bakes 3/4 rounded diorama walls + Arcade wall colliders from the Floor mask
 *  - optionally applies miniature Tilt-Shift & Vignette camera FX
 */
export function buildDioramaTiledRoom(
  scene,
  pack,
  {
    mapKey,
    tilesetName = 'diorama-terrain',
    tilesetImageKey = 'diorama-terrain',
    tileWidth = 64,
    tileHeight = 64,
    tileMargin = 2,
    tileSpacing = 4,
    atlasKey = DIORAMA_ATLAS_KEY,
    offsetX = 0,
    offsetY = 0,
    tileLayers = null,
    enclosure = 'auto',
    palette = {},
    gates = null,
    partitions = [],
    createColliders = true,
    createShadows = true,
    pointLightRig = null,
    cameraFx = false,
    ambientPreset = null,
    weatherPreset = null,
    wallLayoutKey = null,
    faceTextureKey = null,
    capTextureKey = null,
    nativeFaceSize = null,
    onSpawnProp = null,
    onSpawnActor = null,
    onSpawnTrigger = null,
  } = {}
) {
  if (!mapKey) {
    throw new Error('buildDioramaTiledRoom requires options.mapKey');
  }
  const tilemap = scene.make.tilemap({key: mapKey});
  const mapProps = parseTiledProperties(tilemap.properties);
  const tileset = tilemap.addTilesetImage(
    tilesetName,
    tilesetImageKey,
    tileWidth,
    tileHeight,
    tileMargin,
    tileSpacing
  );

  const hasWallsLayer = Boolean(tilemap.getLayer('Walls'));
  const hasFloorLayer = Boolean(tilemap.getLayer('Floor'));
  const hasGroundLayer = Boolean(tilemap.getLayer('Ground'));
  const resolvedEnclosure =
    enclosure === 'auto'
      ? mapProps.enclosure
        ? String(mapProps.enclosure)
        : hasWallsLayer || (hasFloorLayer && !hasGroundLayer)
          ? 'dungeon_walls'
          : 'open_overworld'
      : enclosure;

  const faceTileId = mapProps.wallFaceTile ? String(mapProps.wallFaceTile) : 'wall_face';
  const capTileId = mapProps.wallCapTile ? String(mapProps.wallCapTile) : 'wall_cap';
  const resolvedFaceTextureKey = faceTextureKey || getTileTextureKey(faceTileId);
  const resolvedCapTextureKey = capTextureKey || getTileTextureKey(capTileId);
  const resolvedNativeFaceSize =
    nativeFaceSize ||
    getAssetMeta(pack, faceTileId)?.nativeSize ||
    getAssetMeta(pack, 'wall_face')?.nativeSize ||
    [1344, 756];

  const createdTileLayers = [];
  const targetLayerNames =
    Array.isArray(tileLayers) && tileLayers.length > 0
      ? tileLayers
      : tilemap.layers
          .map(l => l.name)
          .filter(name => !(resolvedEnclosure === 'dungeon_walls' && name === 'Walls'));

  if (tileset) {
    targetLayerNames.forEach((name, idx) => {
      const layer = tilemap.createLayer(name, tileset, offsetX, offsetY);
      if (layer) {
        layer.setDepth(0.6 + idx * 0.4);
        createdTileLayers.push(layer);
      }
    });
  }

  const spawned = spawnTiledObjects(scene, pack, tilemap, {
    atlasKey,
    offsetX,
    offsetY,
    cellPx: pack?.cellPx || tileWidth,
    createColliders,
    createShadows,
    pointLightRig,
    onSpawnProp,
    onSpawnActor,
    onSpawnTrigger,
  });

  let walls = null;
  let wallColliders = null;
  const wallNodes = [];

  if (resolvedEnclosure === 'dungeon_walls') {
    const {width, height, floorMask} = extractTiledFloorMask(tilemap);
    const resolvedGates = Array.isArray(gates)
      ? gates
      : spawned.triggers
          .filter(tr => tr.kind === 'gate' && typeof tr.passageCell === 'number')
          .map(tr => tr.passageCell);

    const compiled = compileDioramaWallLayout({
      width,
      height,
      floorMask,
      partitions,
      gates: resolvedGates,
      nativeFaceSize: resolvedNativeFaceSize,
    });
    const baked = bakeDioramaWallTextures(scene, wallLayoutKey || mapKey, compiled, {
      palette,
      faceTextureKey: resolvedFaceTextureKey,
      capTextureKey: resolvedCapTextureKey,
      nativeFaceSize: resolvedNativeFaceSize,
      paintFloor: false,
    });

    const [bx, by] = baked.bounds;
    const bgSprite = scene.add.image(offsetX + bx, offsetY + by, baked.bgKey).setOrigin(0, 0).setDepth(2);
    const fgSprite = scene.add.image(offsetX + bx, offsetY + by, baked.fgKey).setOrigin(0, 0).setDepth(30);
    wallNodes.push(bgSprite, fgSprite);

    let lintelSprite = null;
    if (baked.lintelKey && baked.occlusionRect) {
      const [lx, ly] = baked.occlusionRect;
      lintelSprite = scene.add
        .image(offsetX + lx, offsetY + ly, baked.lintelKey)
        .setOrigin(0, 0)
        .setDepth(28)
        .setVisible(false);
      wallNodes.push(lintelSprite);
    }

    if (createColliders && scene?.physics?.add?.staticGroup) {
      wallColliders = attachArcadeWallColliders(scene, compiled, offsetX, offsetY);
    }

    walls = {
      compiled,
      baked,
      bgSprite,
      fgSprite,
      lintelSprite,
    };
  }

  const fxHandle = cameraFx
    ? applyDioramaCameraFX(scene.cameras.main, cameraFx === true ? {} : cameraFx)
    : null;
  const resolvedAmbientPreset = ambientPreset || (mapProps.ambientPreset ? String(mapProps.ambientPreset) : null);
  const ambientOverlay = resolvedAmbientPreset
    ? createDioramaAmbientOverlay(scene, {
        preset: resolvedAmbientPreset,
        pointLightRig,
        cameraFx: fxHandle,
      })
    : null;
  const resolvedWeatherPreset = weatherPreset || (mapProps.weatherPreset ? String(mapProps.weatherPreset) : null);
  const weatherFx =
    resolvedWeatherPreset && resolvedWeatherPreset !== 'none'
      ? createDioramaWeatherFX(scene, {preset: resolvedWeatherPreset})
      : null;

  return {
    tilemap,
    tileset,
    enclosure: resolvedEnclosure,
    tileLayers: createdTileLayers,
    walls,
    wallColliders,
    ...spawned,
    cameraFx: fxHandle,
    ambientOverlay,
    weatherFx,
    bounds: {
      x: offsetX,
      y: offsetY,
      width: tilemap.widthInPixels,
      height: tilemap.heightInPixels,
    },
    destroy() {
      for (const l of createdTileLayers) l.destroy();
      for (const n of wallNodes) n.destroy();
      for (const p of spawned.props) {
        p.sprite?.destroy();
        p.shadow?.destroy();
        p.light?.destroy();
      }
      for (const a of spawned.actors) {
        a.sprite?.destroy();
        a.shadow?.destroy();
      }
      for (const t of spawned.triggers) {
        t.sprite?.destroy();
        t.light?.destroy();
      }
      spawned.propColliders?.clear(true, true);
      spawned.triggerZones?.clear(true, true);
      wallColliders?.clear(true, true);
      ambientOverlay?.destroy();
      weatherFx?.destroy();
      fxHandle?.destroy();
      tilemap.destroy();
    },
  };
}
