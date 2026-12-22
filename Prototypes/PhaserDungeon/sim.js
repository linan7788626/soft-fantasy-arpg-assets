/**
 * Engine-agnostic Dungeon Simulation core.
 * Pure ESM: zero DOM, zero Phaser, zero wall-clock timers, zero Math.random(), zero pixel math, zero UI strings.
 */

const MAX_SUBSTEP = 0.05;

const FACING_VECTORS = {
  east: [1, 0],
  south: [0, 1],
  west: [-1, 0],
  north: [0, -1],
};

const DEFAULT_PUSH_CONTACT_OFFSETS = {
  north: {dx: 0.5, dy: 1.6479166666666667},
  south: {dx: 0.5, dy: 0.6642368708971553},
  east: {dx: -0.5133495145631068, dy: 1.1608009708737863},
  west: {dx: 1.415392685851319, dy: 1.1603717026378897},
};

function deepClone(value) {
  if (value === null || typeof value !== 'object') return value;
  if (Array.isArray(value)) return value.map(deepClone);
  const out = {};
  for (const k of Object.keys(value)) {
    out[k] = deepClone(value[k]);
  }
  return out;
}

function deepFreeze(value) {
  if (value === null || typeof value !== 'object') return value;
  if (Array.isArray(value)) {
    for (let i = 0; i < value.length; i++) deepFreeze(value[i]);
  } else {
    for (const k of Object.keys(value)) deepFreeze(value[k]);
  }
  return Object.freeze(value);
}

function roundHalf(hp) {
  return Math.max(0, Math.round(hp * 2) / 2);
}

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

function dirFromVector(dx, dy, fallback = 'south') {
  if (!dx && !dy) return fallback;
  if (Math.abs(dx) >= Math.abs(dy)) return dx > 0 ? 'east' : 'west';
  return dy > 0 ? 'south' : 'north';
}

export function routeSimEvents(events, adapter = {}) {
  if (!Array.isArray(events) || !adapter) return;
  for (const ev of events) {
    if (!ev || typeof ev !== 'object') continue;
    adapter.onEvent?.(ev);
    switch (ev.type) {
      case 'sfx':
        adapter.onSfx?.(ev.cue, ev);
        break;
      case 'vfx':
        adapter.onVfx?.(ev);
        break;
      case 'shake':
        adapter.onShake?.(ev);
        break;
      case 'popup':
        adapter.onPopup?.(ev);
        break;
      case 'dialog':
        adapter.onDialog?.(ev);
        break;
      case 'toast':
        adapter.onToast?.(ev);
        break;
      case 'room_changed':
        adapter.onRoomChanged?.(ev);
        break;
      default:
        break;
    }
  }
}

export function createDungeonSimulation(worldSpec, options = {}) {
  if (!worldSpec || !worldSpec.rooms) {
    throw new Error('createDungeonSimulation requires a valid worldSpec with rooms');
  }

  const rules = worldSpec.rules || {};
  const heroRules = rules.hero || {};
  const combatRules = rules.combat || {};
  const abilityRules = rules.abilities || {};
  const dashRules = rules.dash || {};
  const lootValues = rules.lootValues || {};
  const speedrunRanks = rules.speedrun?.ranks || [
    {rank: 'S', maxSeconds: 25},
    {rank: 'A', maxSeconds: 45},
    {rank: 'B', maxSeconds: null},
  ];
  const pushContactOffsets =
    options?.calibration?.pushContactOffsets || DEFAULT_PUSH_CONTACT_OFFSETS;

  const defaultStartRoomId = options.startRoomId || worldSpec.startRoomId || 'hall';

  let state = null;
  let cachedRoomView = null;
  let cachedRunView = null;

  function invalidateCache() {
    cachedRoomView = null;
    cachedRunView = null;
  }

  function makeInitialRoomState(roomId) {
    const spec = worldSpec.rooms[roomId];
    return {
      id: roomId,
      door: spec.gate ? Boolean(spec.gate.initiallyOpen) : false,
      crate: spec.cratePlate
        ? {x: spec.cratePlate.crate[0], y: spec.cratePlate.crate[1]}
        : null,
      plate: spec.cratePlate
        ? {x: spec.cratePlate.plate[0], y: spec.cratePlate.plate[1]}
        : null,
      plateBlend: 0,
      pushing: null,
      props: (spec.props || []).map((p, idx) => ({
        id: `${roomId}:prop:${idx}`,
        assetId: p.assetId,
        x: p.x,
        y: p.y,
        width: p.width,
        solid: Boolean(p.solid),
        breakable: Boolean(p.breakable),
        bombable: Boolean(p.bombable),
        liftable: Boolean(p.liftable),
        loot: p.loot || null,
        glow: Boolean(p.glow),
        flip: Boolean(p.flip),
        layer: p.layer || null,
        bridge: Boolean(p.bridge),
        bridgeBounds: p.bridgeBounds ? deepClone(p.bridgeBounds) : null,
        oneWayJump: Boolean(p.oneWayJump),
        jumpDirection: p.jumpDirection || 'south',
        dropTiles: p.dropTiles ?? 1.65,
        ledgeBounds: p.ledgeBounds ? deepClone(p.ledgeBounds) : null,
        revealsSecret: Boolean(p.revealsSecret),
        dialogKey: p.dialogKey || null,
        collisionBox: p.collisionBox ? deepClone(p.collisionBox) : null,
        broken: false,
      })),
      pits: (spec.pits || []).map((pit, idx) => ({
        id: pit.id || `${roomId}:pit:${idx}`,
        tile: pit.tile || 'tile_dungeon_pit',
        x: pit.x,
        y: pit.y,
        width: pit.width,
        height: pit.height,
        damage: pit.damage ?? 0.5,
        respawn: pit.respawn ? [...pit.respawn] : null,
      })),
      waterZones: (spec.waterZones || []).map((wz, idx) => ({
        id: wz.id || `${roomId}:water:${idx}`,
        x: wz.x,
        y: wz.y,
        width: wz.width,
        height: wz.height,
      })),
      braziers: (spec.braziers || []).map((b, idx) => ({
        id: b.id || `${roomId}:brazier:${idx}`,
        x: b.x,
        y: b.y,
        width: b.width || 52,
        lit: Boolean(b.lit),
        rewardLoot: b.rewardLoot || null,
      })),
      brazierPuzzleSolved: Boolean(
        (spec.braziers || []).length > 0 && (spec.braziers || []).every(b => Boolean(b.lit))
      ),
      crackedFloors: (spec.crackedFloors || []).map((cf, idx) => ({
        id: cf.id || `${roomId}:cracked:${idx}`,
        x: cf.x,
        y: cf.y,
        width: cf.width ?? 1.0,
        height: cf.height ?? 1.0,
        crumbleDuration: cf.crumbleDuration ?? 0.55,
        state: 'intact',
        timer: 0,
        heroInside: false,
        damage: cf.damage ?? 0.5,
        respawn: cf.respawn ? [...cf.respawn] : null,
      })),
      pushBlocks: (spec.pushBlocks || []).map((b, idx) => ({
        id: b.id || `${roomId}:block:${idx}`,
        assetId: b.assetId || 'prop_movable_statue',
        x: b.x,
        y: b.y,
        width: b.width ?? 58,
      })),
      pushingBlock: null,
      timedSwitches: (spec.timedSwitches || []).map((ts, idx) => ({
        id: ts.id || `${roomId}:tswitch:${idx}`,
        assetId: ts.assetId || 'prop_timed_switch',
        x: ts.x,
        y: ts.y,
        width: ts.width ?? 52,
        duration: ts.duration ?? 4.5,
        timer: 0,
        active: false,
        weighted: false,
        opensGate: Boolean(ts.opensGate),
        rewardLoot: ts.rewardLoot || null,
        rewarded: false,
      })),
      enemies: (spec.enemies || []).map((e, idx) => ({
        id: e.id || `${roomId}:enemy:${idx}`,
        assetId: e.assetId,
        profile: e.profile,
        spawnX: e.x,
        spawnY: e.y,
        x: e.x,
        y: e.y,
        width: e.width || 64,
        hp: e.hp,
        maxHp: e.hp,
        speed: e.speed,
        chargeSpeed: e.chargeSpeed || 4.2,
        lungeSpeed: e.lungeSpeed || 4.6,
        damage: e.damage,
        loot: e.loot || null,
        lootCount: e.lootCount || 1,
        rx: e.rx || 0,
        ry: e.ry || 0,
        attackRange: e.attackRange || 1.0,
        windup: e.windup || 0.45,
        recovery: e.recovery || 0.75,
        slamRadius: e.slamRadius || 1.5,
        projectileSpeed: e.projectileSpeed || 4.4,
        dropsPotionAtHp: e.dropsPotionAtHp ?? null,
        alive: true,
        aggroed: e.profile === 'slime_boss',
        phase:
          e.profile === 'bat_orbit'
            ? 'orbit'
            : e.profile === 'goblin_patrol'
              ? 'patrol'
              : e.profile === 'mimic_ambush'
                ? 'disguise'
                : 'chase',
        timer: 0,
        hurtTimer: 0,
        stunTimer: 0,
        vx: 0,
        vy: 0,
        chargeDx: 0,
        chargeDy: 0,
        lungeDir: [1, 0],
        cycleCount: 0,
        facing: 'south',
        slamTarget: null,
        segments:
          e.profile === 'serpent_moldorm_boss'
            ? Array.from({length: Math.max(2, e.segmentCount || 4)}, (_, sIdx) => ({
                x: e.x + (sIdx + 1) * 0.48,
                y: e.y,
                kind: sIdx === Math.max(2, e.segmentCount || 4) - 1 ? 'tail' : sIdx % 2 === 0 ? 'body0' : 'body1',
              }))
            : null,
      })),
      loots: [],
      potions: [],
      potionDropped: false,
      potionCollected: false,
      crystalSwitches: (spec.crystalSwitches || []).map((sw, idx) => ({
        id: sw.id || `${roomId}:switch:${idx}`,
        assetId: sw.assetId,
        x: sw.x,
        y: sw.y,
        width: sw.width,
        radius: sw.radius,
        cooldown: 0,
        barriers: (sw.barriers || []).map((b, bi) => ({
          id: `${sw.id || `${roomId}:switch:${idx}`}:barrier:${bi}`,
          x: b.x,
          y: b.y,
          color: b.color,
        })),
      })),
      spikeTraps: (spec.spikeTraps || []).map((st, idx) => ({
        id: st.id || `${roomId}:spike:${idx}`,
        assetId: st.assetId,
        baseAssetId: st.baseAssetId,
        x: st.x,
        y: st.y,
        width: st.width,
        period: st.period,
        activeWindow: st.activeWindow,
        damage: st.damage,
        hitRadius: st.hitRadius,
        active: false,
      })),
      questKey: spec.questKey
        ? {
            id: `${roomId}:quest_key`,
            assetId: spec.questKey.assetId,
            x: spec.questKey.x,
            y: spec.questKey.y,
            width: spec.questKey.width,
            pickupRadius: spec.questKey.pickupRadius,
            collected: false,
          }
        : null,
      questChest: spec.questChest
        ? {
            id: `${roomId}:quest_chest`,
            closedAssetId: spec.questChest.closedAssetId,
            openAssetId: spec.questChest.openAssetId,
            x: spec.questChest.x,
            y: spec.questChest.y,
            width: spec.questChest.width,
            openRadius: spec.questChest.openRadius,
            rewardLoot: spec.questChest.rewardLoot,
            opened: false,
          }
        : null,
      elder: spec.elder
        ? {
            id: `${roomId}:elder`,
            ...deepClone(spec.elder),
          }
        : null,
      npcs: (spec.npcs || []).map((n, idx) => ({
        id: n.id || `${roomId}:npc:${idx}`,
        ...deepClone(n),
        facing: n.facing || 'south',
        moving: false,
        waypointIdx: Array.isArray(n.waypoints) && n.waypoints.length >= 2 ? 1 : 0,
        pauseTimer: 0,
        speed: n.speed ?? 1.2,
        pauseDuration: n.pauseDuration ?? 1.1,
      })),
      portals: (spec.portals || []).map((p, idx) => ({
        id: p.id || `${roomId}:portal:${idx}`,
        ...deepClone(p),
      })),
      stairs: (spec.stairs || []).map((st, idx) => ({
        id: st.id || `${roomId}:stairs:${idx}`,
        ...deepClone(st),
      })),
      bombs: [],
      arrows: [],
      boomerangs: [],
      enemyProjectiles: [],
      thrownProps: [],
      arrivedViaGate: false,
      escaped: false,
    };
  }

  function initFullState(startRoomId) {
    const targetRoomId = worldSpec.rooms[startRoomId] ? startRoomId : defaultStartRoomId;
    const startSpec = worldSpec.rooms[targetRoomId];
    const rooms = {};
    for (const rid of Object.keys(worldSpec.rooms)) {
      rooms[rid] = makeInitialRoomState(rid);
    }

    state = {
      version: worldSpec.version,
      activeRoomId: targetRoomId,
      simTime: 0,
      nextSeq: 1,
      hero: {
        x: startSpec.spawn[0],
        y: startSpec.spawn[1],
        facing: heroRules.defaultFacing || 'south',
        hp: heroRules.hp ?? 3,
        maxHp: heroRules.maxHp ?? 3,
        invulnTimer: 0,
        hurtTimer: 0,
        hurtDirection: heroRules.defaultFacing || 'south',
        moving: false,
        dash: null,
        dashCooldown: 0,
        jump: null,
        jumpCooldown: 0,
        bowTimer: 0,
        swimming: false,
        swimSplashTimer: 0,
        arrowCooldown: 0,
        attack: null,
        spinAttack: null,
        chargeTime: 0,
        chargeChimed: false,
        shielding: false,
        blockCooldown: 0,
        carrying: null,
        itemGet: null,
      },
      run: {
        gems: 0,
        bombs: abilityRules.bombCount ?? 3,
        arrows: abilityRules.arrowCount ?? 5,
        crystalState: 'blue',
        questStage: 'gate',
        questNotice: null,
        comboCount: 0,
        comboTimer: 0,
        runStarted: false,
        runTime: 0,
        bestTime: null,
        cleared: false,
        dialog: null,
      },
      latches: {
        northGateLatch: false,
        spikeInvuln: 0,
      },
      rooms,
    };
    invalidateCache();
  }

  function activeRoom() {
    return state.rooms[state.activeRoomId];
  }

  function activeSpec() {
    return worldSpec.rooms[state.activeRoomId];
  }

  function inRoomCell(spec, ix, iy) {
    const {width, height, cutouts = []} = spec.grid;
    if (ix < 0 || iy < 0 || ix >= width || iy >= height) return false;
    for (const cut of cutouts) {
      if (ix >= cut.xMin && ix < cut.xMax && iy >= cut.yMin && iy < cut.yMax) return false;
    }
    return true;
  }

  function isFloorCell(roomState, ix, iy) {
    const spec = worldSpec.rooms[roomState.id];
    if (inRoomCell(spec, ix, iy)) return true;
    if (roomState.door && spec.gate && iy === -1 && ix === spec.gate.passageCell) return true;
    return false;
  }

  function isObstacleCell(roomState, ix, iy) {
    if (!isFloorCell(roomState, ix, iy)) return true;
    const spec = worldSpec.rooms[roomState.id];
    for (const part of spec.grid.partitions || []) {
      if (ix === part.col && (iy < part.openRowStart || iy >= part.openRowEnd)) return true;
    }
    return false;
  }

  function isSolid(roomState, x, y) {
    const spec = worldSpec.rooms[roomState.id];
    if (spec.enclosure === 'open_overworld') {
      if (x < 0.25 || x > spec.grid.width - 0.25 || y < 0.35 || y > spec.grid.height - 0.15) {
        return true;
      }
    }
    const ix = Math.floor(x);
    const iy = Math.floor(y);
    if (isObstacleCell(roomState, ix, iy)) return true;

    if (roomState.crate) {
      const c = roomState.crate;
      if (x > c.x + 0.08 && x < c.x + 0.92 && y > c.y + 0.84 && y < c.y + 1) return true;
    }
    if (roomState.pushing && ix === roomState.pushing.from.x && iy === roomState.pushing.from.y) {
      return true;
    }
    for (const blk of roomState.pushBlocks || []) {
      if (x > blk.x + 0.08 && x < blk.x + 0.92 && y > blk.y + 0.14 && y < blk.y + 0.96) {
        return true;
      }
    }
    if (roomState.pushingBlock && ix === roomState.pushingBlock.from.x && iy === roomState.pushingBlock.from.y) {
      return true;
    }

    for (const sw of roomState.crystalSwitches) {
      for (const b of sw.barriers) {
        if (b.color === state.run.crystalState && Math.abs(x - b.x) < 0.44 && Math.abs(y - b.y) < 0.44) {
          return true;
        }
      }
    }

    for (const prop of roomState.props) {
      if (prop.broken) continue;
      if (prop.oneWayJump && !state.hero.jump?.ledgeHop) {
        const lb = prop.ledgeBounds || {cx: prop.x, cy: prop.y - 0.3, rx: 0.95, ry: 0.34};
        if (Math.abs(x - lb.cx) < lb.rx && Math.abs(y - lb.cy) < lb.ry) return true;
      }
      if (!prop.solid) continue;
      if (prop.collisionBox) {
        const box = prop.collisionBox;
        if (Math.abs(x - box.cx) < box.rx && Math.abs(y - box.cy) < box.ry) return true;
      } else if (Math.abs(x - prop.x) < 0.4 && Math.abs(y - prop.y) < 0.3) {
        return true;
      }
    }
    for (const b of roomState.braziers || []) {
      if (Math.abs(x - b.x) < 0.32 && Math.abs(y - b.y) < 0.32) return true;
    }
    return false;
  }

  function isSolidForEnemy(roomState, x, y, pad = 0.28) {
    const spec = worldSpec.rooms[roomState.id];
    if (x < 0.55 || x > spec.grid.width - 0.55 || y < 0.65 || y > spec.grid.height - 0.35) {
      return true;
    }
    if (isObstacleCell(roomState, Math.floor(x), Math.floor(y))) return true;
    for (const sw of roomState.crystalSwitches) {
      for (const b of sw.barriers) {
        if (b.color === state.run.crystalState && Math.abs(x - b.x) < 0.44 + pad && Math.abs(y - b.y) < 0.44 + pad) {
          return true;
        }
      }
    }
    for (const prop of roomState.props) {
      if (prop.broken || !prop.solid) continue;
      if (prop.collisionBox) {
        const box = prop.collisionBox;
        if (Math.abs(x - box.cx) < box.rx + pad && Math.abs(y - box.cy) < box.ry + pad) return true;
      }
    }
    for (const pit of roomState.pits || []) {
      if (x > pit.x - pad && x < pit.x + pit.width + pad && y > pit.y - pad && y < pit.y + pit.height + pad) {
        return true;
      }
    }
    for (const b of roomState.braziers || []) {
      if (Math.abs(x - b.x) < 0.32 + pad && Math.abs(y - b.y) < 0.32 + pad) return true;
    }
    for (const blk of roomState.pushBlocks || []) {
      if (Math.abs(x - (blk.x + 0.5)) < 0.44 + pad && Math.abs(y - (blk.y + 0.5)) < 0.44 + pad) return true;
    }
    for (const cf of roomState.crackedFloors || []) {
      if (cf.state === 'collapsed' && x > cf.x - pad && x < cf.x + cf.width + pad && y > cf.y - pad && y < cf.y + cf.height + pad) {
        return true;
      }
    }
    return false;
  }

  function isOnBridge(roomState, x, y) {
    for (const prop of roomState.props || []) {
      if (prop.broken || !prop.bridge) continue;
      const bb = prop.bridgeBounds || {cx: prop.x, cy: prop.y, rx: 1.5, ry: 0.72};
      if (Math.abs(x - bb.cx) <= bb.rx && Math.abs(y - bb.cy) <= bb.ry) {
        return true;
      }
    }
    return false;
  }

  function isInWaterZone(roomState, x, y) {
    if (isOnBridge(roomState, x, y)) return false;
    for (const wz of roomState.waterZones || []) {
      if (x >= wz.x && x <= wz.x + wz.width && y >= wz.y && y <= wz.y + wz.height) {
        return true;
      }
    }
    return false;
  }

  function isPlateDown(roomState) {
    return (
      Boolean(roomState.crate && roomState.plate) &&
      !roomState.pushing &&
      roomState.crate.x === roomState.plate.x &&
      roomState.crate.y === roomState.plate.y
    );
  }

  function getCrateVisual(roomState) {
    if (!roomState.crate) return null;
    if (!roomState.pushing) return {x: roomState.crate.x, y: roomState.crate.y};
    const p = roomState.pushing;
    const moveTime = p.elapsed - p.approach;
    const u = clamp(moveTime / p.slide, 0, 1);
    const k = u * u * (3 - 2 * u);
    return {
      x: p.from.x + (p.to.x - p.from.x) * k,
      y: p.from.y + (p.to.y - p.from.y) * k,
    };
  }

  function getPushPhaseInfo(roomState) {
    const p = roomState.pushing;
    if (!p) return null;
    const moveTime = p.elapsed - p.approach;
    const phase = p.elapsed < p.approach ? 'approach' : moveTime < p.slide ? 'push' : 'release';
    const approach = clamp(p.elapsed / p.approach, 0, 1);
    const u = clamp(moveTime / p.slide, 0, 1);
    const release = clamp((moveTime - p.slide) / p.release, 0, 1);
    return {phase, approach, u, release};
  }

  function resolveLootDropPos(roomState, baseX, baseY, offsetX = 0, offsetY = 0, avoid = []) {
    const spec = worldSpec.rooms[roomState.id];
    const minX = 0.85;
    const maxX = spec.grid.width - 0.85;
    const minY = 0.85;
    const maxY = spec.grid.height - 0.85;

    const candidates = [
      [baseX + offsetX, baseY + offsetY],
      [baseX - offsetX, baseY - offsetY],
      [baseX + offsetX, baseY + 0.55],
      [baseX - 0.55, baseY],
      [baseX + 0.55, baseY],
      [baseX, baseY + 0.55],
      [baseX, baseY - 0.55],
      [baseX, baseY],
    ];
    for (const r of [0.55, 0.9, 1.25, 1.6]) {
      for (let k = 0; k < 8; k++) {
        const ang = (k * Math.PI) / 4;
        candidates.push([baseX + Math.cos(ang) * r, baseY + Math.sin(ang) * r]);
      }
    }

    const isClear = (tx, ty, checkAvoid) =>
      !isSolid(roomState, tx, ty) &&
      (!checkAvoid || avoid.every(a => Math.hypot(tx - a.x, ty - a.y) >= 0.35));

    for (const [cx, cy] of candidates) {
      const tx = clamp(cx, minX, maxX);
      const ty = clamp(cy, minY, maxY);
      if (isClear(tx, ty, true)) return {x: tx, y: ty};
    }
    if (avoid.length > 0) {
      for (const [cx, cy] of candidates) {
        const tx = clamp(cx, minX, maxX);
        const ty = clamp(cy, minY, maxY);
        if (isClear(tx, ty, false)) return {x: tx, y: ty};
      }
    }
    return {x: clamp(baseX, minX, maxX), y: clamp(baseY, minY, maxY)};
  }

  function spawnLoot(roomState, assetId, fromX, fromY, toX, toY) {
    const id = `${roomState.id}:loot:${state.nextSeq++}`;
    roomState.loots.push({
      id,
      assetId,
      fromX,
      fromY,
      x: toX,
      y: toY,
      age: 0,
      value: lootValues[assetId] ?? 1,
    });
  }

  function emitSfx(events, cue) {
    events.push({type: 'sfx', cue});
  }

  function emitVfx(events, assetId, x, y, size = 76, duration = 0.36, rise = 14, extra = {}) {
    events.push({type: 'vfx', assetId, x, y, size, duration, rise, ...extra});
  }

  function emitShake(events, mag = 4, duration = 0.14) {
    events.push({type: 'shake', mag, duration});
  }

  function emitPopup(events, key, x, y, params = {}, color = '#ffe694') {
    events.push({type: 'popup', key, params, x, y, color});
  }

  function emitToast(events, key, params = {}) {
    events.push({type: 'toast', key, params});
  }

  function registerCombatHit(dmg, x, y, events) {
    state.run.comboCount += 1;
    state.run.comboTimer = 2.8;
    emitPopup(
      events,
      dmg > 1 ? 'popup.damage_crit' : 'popup.damage',
      x,
      y - 0.52,
      {amount: dmg},
      dmg > 1 ? '#ffcf5c' : '#ff8a7a'
    );
  }

  function computeRank(runTime) {
    for (const entry of speedrunRanks) {
      if (entry.maxSeconds === null || runTime < entry.maxSeconds) return entry.rank;
    }
    return 'B';
  }

  function switchToRoom(targetRoomId, targetSpawn, reason, events, {preserveRun = true, fromGate = false} = {}) {
    const fromRoomId = state.activeRoomId;
    const prevRoom = activeRoom();
    if (!preserveRun) {
      initFullState(targetRoomId);
      const nextRoom = activeRoom();
      if (targetSpawn) {
        state.hero.x = targetSpawn[0];
        state.hero.y = targetSpawn[1];
      }
      events.push({type: 'room_changed', fromRoomId, toRoomId: nextRoom.id, reason});
      return;
    }

    prevRoom.pushing = null;
    prevRoom.pushingBlock = null;
    prevRoom.boomerangs = [];
    prevRoom.plateBlend = isPlateDown(prevRoom) ? 1 : 0;
    state.hero.attack = null;
    state.hero.spinAttack = null;
    state.hero.dash = null;
    state.hero.jump = null;
    state.hero.bowTimer = 0;
    state.hero.itemGet = null;
    state.hero.swimming = false;
    state.hero.swimSplashTimer = 0;
    state.hero.hurtTimer = 0;
    if (state.hero.hp <= 0) {
      state.hero.hp = state.hero.maxHp;
      state.hero.invulnTimer = 0;
      state.hero.hurtTimer = 0;
    }
    state.hero.moving = false;
    state.hero.chargeTime = 0;
    state.hero.chargeChimed = false;
    state.hero.shielding = false;
    state.hero.carrying = null;
    state.run.questNotice = null;
    if (state.run.dialog) {
      state.run.dialog = null;
      events.push({type: 'dialog', dialog: null});
    }

    state.activeRoomId = targetRoomId;
    const nextRoom = activeRoom();
    const nextSpec = activeSpec();
    const spawn = targetSpawn || nextSpec.spawn;
    state.hero.x = spawn[0];
    state.hero.y = spawn[1];

    if (fromGate) {
      if (targetRoomId === 'elbow') {
        nextRoom.arrivedViaGate = true;
        nextRoom.door = true;
      }
      state.hero.facing = 'south';
      state.latches.northGateLatch = true;
    } else {
      state.latches.northGateLatch = false;
      state.hero.facing = heroRules.defaultFacing || 'south';
    }

    nextRoom.plateBlend = isPlateDown(nextRoom) ? 1 : 0;
    events.push({type: 'room_changed', fromRoomId, toRoomId: targetRoomId, reason});
  }

  function checkQuestKeyPickup(roomState, events) {
    const qk = roomState.questKey;
    if (!qk || qk.collected || state.run.questStage !== 'key') return;
    if (Math.hypot(state.hero.x - qk.x, state.hero.y - qk.y) <= qk.pickupRadius) {
      qk.collected = true;
      state.run.questStage = 'chest';
      emitVfx(events, 'vfx_sparks', qk.x, qk.y - 0.25, 68, 0.4, 16);
      emitPopup(events, 'popup.key_acquired', qk.x, qk.y - 0.48, {}, '#ffe694');
      emitSfx(events, 'key');
    }
  }

  function checkPotionPickup(roomState, events) {
    if (state.hero.hp <= 0 || state.hero.hp >= state.hero.maxHp) return false;
    for (let i = roomState.potions.length - 1; i >= 0; i--) {
      const pot = roomState.potions[i];
      if (Math.hypot(state.hero.x - pot.x, state.hero.y - pot.y) <= (combatRules.potionPickupRadius ?? 0.65)) {
        state.hero.hp = roundHalf(Math.min(state.hero.maxHp, state.hero.hp + pot.heal));
        emitVfx(events, 'vfx_sparks', pot.x, pot.y - 0.25, 76, 0.42, 18);
        emitPopup(events, 'popup.heal', pot.x, pot.y - 0.45, {amount: pot.heal}, '#ff8d96');
        emitSfx(events, 'heal');
        roomState.potions.splice(i, 1);
        roomState.potionCollected = true;
        return true;
      }
    }
    return false;
  }

  function tryShieldBlock(fromX, fromY, events) {
    if (!state.hero.shielding || state.hero.hp <= 0) return false;
    if (fromX == null || fromY == null) return false;
    const roomState = activeRoom();
    const dx = fromX - state.hero.x;
    const dy = fromY - state.hero.y;
    const dist = Math.hypot(dx, dy);
    const [fx, fy] = FACING_VECTORS[state.hero.facing];
    const minDot = heroRules.shieldBlockDot ?? 0.15;
    if (dist >= 0.001 && (fx * dx + fy * dy) / dist < minDot) {
      return false;
    }
    if (state.hero.blockCooldown <= 0) {
      state.hero.blockCooldown = 0.18;
      if (dist > 0.001) {
        const nx = state.hero.x - (dx / dist) * 0.16;
        const ny = state.hero.y - (dy / dist) * 0.16;
        if (!isSolid(roomState, nx, ny)) {
          state.hero.x = nx;
          state.hero.y = ny;
        }
      }
      emitSfx(events, 'block');
      emitVfx(events, 'vfx_sparks', state.hero.x + fx * 0.35, state.hero.y - 0.25 + fy * 0.35, 64, 0.28, 8);
      emitPopup(events, 'popup.blocked', state.hero.x, state.hero.y - 0.55, {}, '#9ee8ff');
      emitShake(events, 2.4, 0.09);
    }
    return true;
  }

  function damageHero(amount, knockDx, knockDy, knockDist, events, {setHurtState = true} = {}) {
    if (state.hero.invulnTimer > 0 || state.hero.hp === 0) return false;
    const roomState = activeRoom();
    const spec = activeSpec();
    state.hero.hp = roundHalf(Math.max(0, state.hero.hp - amount));
    state.hero.invulnTimer = combatRules.invulnerability ?? heroRules.invulnerability ?? 0.85;
    if (setHurtState) {
      state.hero.hurtDirection = state.hero.attack?.direction ?? state.hero.facing;
      state.hero.hurtTimer = combatRules.hurtDuration ?? heroRules.hurtDuration ?? 0.3;
      state.hero.attack = null;
    }
    emitSfx(events, 'hurt');
    emitShake(events, 4.8, 0.16);
    emitPopup(events, 'popup.damage', state.hero.x, state.hero.y - 0.52, {amount}, '#ff8a7a');

    if (knockDist > 0.001) {
      const nx = state.hero.x + (knockDx / knockDist) * 0.28;
      const ny = state.hero.y + (knockDy / knockDist) * 0.28;
      if (!isSolid(roomState, nx, ny)) {
        state.hero.x = nx;
        state.hero.y = ny;
      }
    }

    if (state.hero.hp <= 0) {
      state.hero.shielding = false;
      state.hero.carrying = null;
    }
    if (state.hero.hp <= 0 && spec.id !== 'arena') {
      state.hero.hp = state.hero.maxHp;
      state.hero.hurtTimer = 0;
      state.hero.x = spec.spawn[0];
      state.hero.y = spec.spawn[1];
      emitToast(events, 'toast.revived');
    }
    return true;
  }

  function damageBoss(roomState, enemy, amount, fromX, fromY, knock, events) {
    if (!enemy || !enemy.alive || enemy.hp <= 0) return false;
    const dx = enemy.x - fromX;
    const dy = enemy.y - fromY;
    const dist = Math.hypot(dx, dy);

    enemy.hp = Math.max(0, enemy.hp - amount);
    enemy.hurtTimer = 0.24;
    enemy.aggroed = true;

    if (enemy.profile === 'slime_boss') {
      enemy.timer = enemy.phase === 'recover' ? Math.max(enemy.timer, 0.28) : 0.28;
      enemy.phase = 'recover';
    } else if (enemy.profile === 'crimson_knight_boss' && enemy.phase === 'guard') {
      enemy.phase = 'recover';
      enemy.timer = 0.35;
    } else if (enemy.profile === 'astral_archmage_boss' && enemy.phase === 'ward') {
      enemy.phase = 'recover';
      enemy.timer = 0.35;
    } else if (enemy.profile === 'mimic_ambush' && enemy.phase === 'disguise') {
      enemy.phase = 'chase';
      emitSfx(events, 'mimic_chomp');
      emitPopup(events, 'popup.ambush', enemy.x, enemy.y - 0.6, {}, '#ffd07a');
    }

    if (enemy.hp > 0 && knock > 0 && dist > 0.001) {
      const nx = clamp(enemy.x + (dx / dist) * knock, 1.2, 10.8);
      const ny = clamp(enemy.y + (dy / dist) * knock, 1.2, 6.8);
      if (!isSolidForEnemy(roomState, nx, ny, 0.22)) {
        enemy.x = nx;
        enemy.y = ny;
      }
    }

    emitVfx(events, 'vfx_sparks', enemy.x, enemy.y - 0.35, 84, 0.38, 14);
    registerCombatHit(amount, enemy.x, enemy.y, events);
    emitSfx(events, 'hit');
    emitShake(events, amount > 1 ? 5.2 : 3.8, 0.15);

    if (
      !roomState.potionDropped &&
      enemy.hp > 0 &&
      enemy.dropsPotionAtHp != null &&
      enemy.hp <= enemy.dropsPotionAtHp
    ) {
      const ux = dist > 0.001 ? dx / dist : 1;
      const uy = dist > 0.001 ? dy / dist : 0;
      const pos = resolveLootDropPos(roomState, enemy.x, enemy.y, ux * 0.7, uy * 0.7);
      roomState.potions.push({
        id: `${roomState.id}:potion:${state.nextSeq++}`,
        assetId: 'item_potion',
        x: pos.x,
        y: pos.y,
        heal: combatRules.potionHeal ?? 1,
      });
      roomState.potionDropped = true;
      emitVfx(events, 'vfx_sparks', pos.x, pos.y - 0.2, 56, 0.32, 10);
    }

    if (enemy.hp === 0) {
      enemy.alive = false;
      enemy.phase = 'defeated';
      enemy.slamTarget = null;
      const spec = worldSpec.rooms[roomState.id];

      if (
        enemy.profile === 'golem_boss' ||
        enemy.profile === 'crimson_knight_boss' ||
        enemy.profile === 'moss_guardian_boss' ||
        enemy.profile === 'astral_archmage_boss' ||
        enemy.profile === 'serpent_moldorm_boss' ||
        enemy.profile === 'slime_king_boss' ||
        enemy.profile === 'astral_dragon_boss'
      ) {
        emitVfx(
          events,
          enemy.profile === 'moss_guardian_boss'
            ? 'vfx_leaves'
            : enemy.profile === 'astral_archmage_boss' ||
                enemy.profile === 'serpent_moldorm_boss' ||
                enemy.profile === 'astral_dragon_boss'
              ? 'vfx_star_sparks_01'
              : 'vfx_rock_impact_01',
          enemy.x,
          enemy.y - 0.15,
          118,
          0.48,
          6
        );
        emitVfx(events, 'vfx_dust', enemy.x, enemy.y - 0.08, 104, 0.48, 8);
        emitSfx(events, 'boom');
        emitShake(events, 6.2, 0.22);
      } else {
        emitVfx(events, 'vfx_dust', enemy.x, enemy.y - 0.08, 94, 0.48, 8);
      }

      if (enemy.loot) {
        const count = Math.max(1, enemy.lootCount || 1);
        const placed = [];
        for (let i = 0; i < count; i++) {
          const offsetX = count > 1 ? (i - (count - 1) / 2) * 0.72 : 0;
          const pos = resolveLootDropPos(roomState, enemy.x, enemy.y, offsetX, 0, placed);
          placed.push(pos);
          spawnLoot(roomState, enemy.loot, enemy.x, enemy.y - 0.1, pos.x, pos.y);
        }
      }

      if (spec.gate && spec.gate.opensOnClear && !roomState.door) {
        const allCleared = roomState.enemies.every(e => !e.alive);
        if (allCleared) {
          roomState.door = true;
          emitSfx(events, 'door');
        }
      }

      if (enemy.profile === 'golem_boss') {
        emitToast(events, 'toast.golem_defeated');
      } else if (enemy.profile === 'slime_boss') {
        emitToast(events, 'toast.slime_defeated');
      } else if (enemy.profile === 'crimson_knight_boss') {
        emitToast(events, 'toast.crimson_knight_defeated');
      } else if (enemy.profile === 'moss_guardian_boss') {
        emitToast(events, 'toast.moss_guardian_defeated');
      } else if (enemy.profile === 'astral_archmage_boss') {
        emitToast(events, 'toast.astral_archmage_defeated');
      } else if (enemy.profile === 'serpent_moldorm_boss') {
        emitToast(events, 'toast.serpent_moldorm_defeated');
      } else if (enemy.profile === 'slime_king_boss') {
        emitToast(events, 'toast.slime_king_defeated');
      } else if (enemy.profile === 'astral_dragon_boss') {
        emitToast(events, 'toast.astral_dragon_defeated');
      }
    }
    return true;
  }

  function advanceSerpentSegments(enemy, spacing = 0.48) {
    if (!Array.isArray(enemy.segments) || enemy.segments.length === 0) return;
    let prevX = enemy.x;
    let prevY = enemy.y;
    for (const seg of enemy.segments) {
      const sdx = seg.x - prevX;
      const sdy = seg.y - prevY;
      const sd = Math.hypot(sdx, sdy);
      if (sd > spacing) {
        seg.x = prevX + (sdx / sd) * spacing;
        seg.y = prevY + (sdy / sd) * spacing;
      }
      prevX = seg.x;
      prevY = seg.y;
    }
  }

  function smashPropsInArc(roomState, swingDir, events) {
    const [fx, fy] = FACING_VECTORS[swingDir];
    const dotMin = (combatRules.attackDot ?? 0.35) - (combatRules.explorePropDotPenalty ?? 0.12);
    const maxRange = (combatRules.attackRange ?? 1.45) + (combatRules.explorePropRangeBoost ?? 0.18);
    let count = 0;
    for (const prop of roomState.props) {
      if (!prop.breakable || prop.broken) continue;
      const dx = prop.x - state.hero.x;
      const dy = prop.y - state.hero.y;
      const dist = Math.hypot(dx, dy);
      const aimed = dist < 0.001 || (fx * dx + fy * dy) / dist >= dotMin;
      if (aimed && dist <= maxRange) {
        prop.broken = true;
        count += 1;
        const isPot = prop.assetId === 'prop_clay_pot';
        const isFoliage = prop.assetId === 'prop_bush' || prop.assetId.startsWith('nature_');
        emitVfx(
          events,
          isPot ? 'vfx_pot_shards' : isFoliage ? 'vfx_leaves' : 'vfx_dust',
          prop.x,
          prop.y - 0.12,
          isPot ? 78 : isFoliage ? 84 : 68,
          isPot ? 0.38 : 0.42,
          isPot ? 6 : 8
        );
        emitVfx(events, 'vfx_sparks', prop.x, prop.y - 0.22, 64, 0.36, 14);
        emitSfx(events, isPot ? 'pot_smash' : 'smash');
        emitShake(events, 3.2, 0.12);
        const dropPos = resolveLootDropPos(
          roomState,
          prop.x,
          prop.y,
          prop.x < 6 ? 0.58 : -0.58,
          prop.y < 4 ? 0.46 : -0.46
        );
        spawnLoot(roomState, prop.loot || 'loot_gem_green', prop.x, prop.y - 0.1, dropPos.x, dropPos.y);
      }
    }
    return count;
  }

  function smashPropsInRadius(roomState, cx, cy, radius, includeBombable, events) {
    let count = 0;
    for (const prop of roomState.props) {
      if (prop.broken) continue;
      const valid = prop.breakable || (includeBombable && prop.bombable);
      if (!valid) continue;
      if (Math.hypot(prop.x - cx, prop.y - cy) <= radius) {
        prop.broken = true;
        count += 1;
        const isPot = prop.assetId === 'prop_clay_pot';
        const isFoliage = prop.assetId === 'prop_bush' || prop.assetId.startsWith('nature_');
        emitVfx(
          events,
          isPot ? 'vfx_pot_shards' : isFoliage ? 'vfx_leaves' : 'vfx_dust',
          prop.x,
          prop.y - 0.12,
          isPot ? 78 : isFoliage ? 88 : 72,
          isPot ? 0.38 : 0.44,
          isPot ? 6 : 8
        );
        emitVfx(events, 'vfx_sparks', prop.x, prop.y - 0.22, 68, 0.38, 14);
        if (isPot) emitSfx(events, 'pot_smash');
        const dropPos = resolveLootDropPos(
          roomState,
          prop.x,
          prop.y,
          prop.x < 6 ? 0.58 : -0.58,
          prop.y < 4 ? 0.46 : -0.46
        );
        spawnLoot(roomState, prop.loot || 'loot_gem_green', prop.x, prop.y - 0.1, dropPos.x, dropPos.y);
      }
    }
    return count;
  }

  function toggleCrystalSwitchesInRadius(roomState, cx, cy, radius, events) {
    let toggled = 0;
    for (const sw of roomState.crystalSwitches) {
      if (sw.cooldown <= 0 && Math.hypot(sw.x - cx, sw.y - cy) <= radius) {
        sw.cooldown = combatRules.crystalSwitchCooldown ?? 0.45;
        state.run.crystalState = state.run.crystalState === 'blue' ? 'red' : 'blue';
        toggled += 1;
        emitVfx(events, 'vfx_sparks', sw.x, sw.y - 0.32, 74, 0.4, 16);
        emitPopup(
          events,
          state.run.crystalState === 'blue' ? 'popup.crystal_blue' : 'popup.crystal_red',
          sw.x,
          sw.y - 0.56,
          {},
          state.run.crystalState === 'blue' ? '#7ee2ff' : '#ff8a96'
        );
        emitToast(
          events,
          state.run.crystalState === 'blue' ? 'toast.crystal_blue' : 'toast.crystal_red'
        );
        emitSfx(events, 'crystal');
        emitShake(events, 2.8, 0.11);
      }
    }
    return toggled;
  }

  function igniteBraziersInRadius(roomState, cx, cy, radius, events) {
    let litCount = 0;
    let lastLit = null;
    for (const b of roomState.braziers || []) {
      if (b.lit) continue;
      if (Math.hypot(b.x - cx, b.y - cy) <= radius) {
        b.lit = true;
        litCount += 1;
        lastLit = b;
        emitVfx(events, 'vfx_sparks', b.x, b.y - 0.42, 74, 0.4, 16);
        emitSfx(events, 'brazier_light');
        emitShake(events, 2.4, 0.09);
      }
    }
    if (
      litCount > 0 &&
      !roomState.brazierPuzzleSolved &&
      roomState.braziers.length > 0 &&
      roomState.braziers.every(b => b.lit)
    ) {
      roomState.brazierPuzzleSolved = true;
      const spec = worldSpec.rooms[roomState.id];
      const anchor = lastLit || roomState.braziers[0];
      const dropPos = resolveLootDropPos(roomState, anchor.x, anchor.y, 0.72, 0);
      spawnLoot(
        roomState,
        anchor.rewardLoot || spec.brazierRewardLoot || 'loot_gem_blue',
        anchor.x,
        anchor.y - 0.2,
        dropPos.x,
        dropPos.y
      );
      if (spec.gate && spec.gate.opensOnBraziers && !roomState.door) {
        roomState.door = true;
        emitSfx(events, 'door');
      }
      emitSfx(events, 'sting_puzzle_secret');
      emitToast(events, 'toast.braziers_lit');
    }
    return litCount;
  }

  function hitBatsInRadius(roomState, cx, cy, radius, events) {
    let hits = 0;
    for (const enemy of roomState.enemies) {
      if (!enemy.alive || enemy.profile !== 'bat_orbit') continue;
      if (Math.hypot(enemy.x - cx, enemy.y - cy) <= radius) {
        enemy.alive = false;
        enemy.hp = 0;
        hits += 1;
        emitVfx(events, 'vfx_dust', enemy.x, enemy.y - 0.35, 64, 0.4, 8);
        emitVfx(events, 'vfx_sparks', enemy.x, enemy.y - 0.42, 72, 0.38, 14);
        registerCombatHit(1, enemy.x, enemy.y - 0.15, events);
        emitSfx(events, 'hit');
        emitShake(events, 3.2, 0.11);
        const pos = resolveLootDropPos(roomState, enemy.x, enemy.y, 0, 0.25);
        spawnLoot(roomState, enemy.loot || 'loot_gem_blue', enemy.x, enemy.y - 0.2, pos.x, pos.y);
      }
    }
    return hits;
  }

  function hitBossesInRadius(roomState, cx, cy, radius, dmg, knock, events) {
    let hits = 0;
    for (const enemy of roomState.enemies) {
      if (!enemy.alive || enemy.profile === 'bat_orbit') continue;
      if (enemy.profile === 'serpent_moldorm_boss' && Array.isArray(enemy.segments) && enemy.segments.length > 0) {
        const tail = enemy.segments[enemy.segments.length - 1];
        if (Math.hypot(tail.x - cx, tail.y - cy) <= Math.max(radius, 0.95)) {
          emitPopup(events, 'popup.tail_crit', tail.x, tail.y - 0.5, {}, '#ffd86b');
          emitVfx(events, 'vfx_star_sparks_01', tail.x, tail.y - 0.2, 84, 0.34, 8);
          if (damageBoss(roomState, enemy, dmg * 2, cx, cy, knock, events)) {
            hits += 1;
          }
          continue;
        }
      }
      const extra =
        enemy.profile === 'golem_boss' ||
        enemy.profile === 'crimson_knight_boss' ||
        enemy.profile === 'moss_guardian_boss' ||
        enemy.profile === 'astral_archmage_boss' ||
        enemy.profile === 'serpent_moldorm_boss' ||
        enemy.profile === 'slime_king_boss' ||
        enemy.profile === 'astral_dragon_boss'
          ? 0.45
          : 0;
      if (Math.hypot(enemy.x - cx, enemy.y - cy) <= radius + extra) {
        if (damageBoss(roomState, enemy, dmg, cx, cy, knock, events)) {
          hits += 1;
        }
      }
    }
    return hits;
  }

  function activateTimedSwitch(roomState, ts, events) {
    const wasActive = ts.active;
    ts.active = true;
    ts.timer = ts.duration;
    if (!wasActive) {
      emitSfx(events, 'switch_tick');
      emitVfx(events, 'vfx_sparks', ts.x, ts.y - 0.18, 62, 0.32, 12);
    }
    if (ts.rewardLoot && !ts.rewarded) {
      ts.rewarded = true;
      const dropPos = resolveLootDropPos(roomState, ts.x, ts.y, 0.65, 0);
      spawnLoot(roomState, ts.rewardLoot, ts.x, ts.y - 0.1, dropPos.x, dropPos.y);
    }
    if (ts.opensGate && !roomState.door) {
      roomState.door = true;
      emitSfx(events, 'door');
    }
  }

  function startBlockPush(events) {
    const roomState = activeRoom();
    if (!roomState.pushBlocks || roomState.pushBlocks.length === 0 || roomState.pushingBlock || state.hero.carrying) {
      return false;
    }
    let best = null;
    let bestDist = Infinity;
    for (const blk of roomState.pushBlocks) {
      const d = Math.hypot(blk.x + 0.5 - state.hero.x, blk.y + 0.5 - state.hero.y);
      if (d <= (heroRules.pushDetectRadius ?? 1.8) && d >= 0.2 && d < bestDist) {
        best = blk;
        bestDist = d;
      }
    }
    if (!best) return false;
    const dx = best.x + 0.5 - state.hero.x;
    const dy = best.y + 0.5 - state.hero.y;
    const stepX = Math.abs(dx) >= Math.abs(dy) ? Math.sign(dx) : 0;
    const stepY = Math.abs(dy) > Math.abs(dx) ? Math.sign(dy) : 0;
    const nx = best.x + stepX;
    const ny = best.y + stepY;
    if (isObstacleCell(roomState, nx, ny)) return false;
    if (roomState.crate && roomState.crate.x === nx && roomState.crate.y === ny) return false;
    if (roomState.pushBlocks.some(other => other.id !== best.id && other.x === nx && other.y === ny)) return false;

    const dir = dirFromVector(stepX, stepY, state.hero.facing);
    state.hero.facing = dir;
    roomState.pushingBlock = {
      blockId: best.id,
      from: {x: best.x, y: best.y},
      to: {x: nx, y: ny},
      elapsed: 0,
      duration: 0.28,
    };
    best.x = nx;
    best.y = ny;
    emitSfx(events, 'push');
    emitVfx(events, 'vfx_dust', nx + 0.5, ny + 0.85, 62, 0.36, 4);
    return true;
  }

  function stepBlockPush(roomState, dt) {
    const pb = roomState.pushingBlock;
    if (!pb) return;
    pb.elapsed += dt;
    if (pb.elapsed >= pb.duration) {
      roomState.pushingBlock = null;
    }
  }

  function startPush(events) {
    const roomState = activeRoom();
    if (!roomState.crate || roomState.pushing || state.hero.carrying) return false;
    const dx = roomState.crate.x + 0.5 - state.hero.x;
    const dy = roomState.crate.y + 0.96 - state.hero.y;
    const dist = Math.hypot(dx, dy);
    if (dist > (heroRules.pushDetectRadius ?? 1.8) || dist < 0.2) return false;

    const stepX = Math.abs(dx) >= Math.abs(dy) ? Math.sign(dx) : 0;
    const stepY = Math.abs(dy) > Math.abs(dx) ? Math.sign(dy) : 0;
    const nx = roomState.crate.x + stepX;
    const ny = roomState.crate.y + stepY;
    if (isObstacleCell(roomState, nx, ny)) return false;

    const dir = dirFromVector(stepX, stepY, state.hero.facing);
    state.hero.facing = dir;
    const off = pushContactOffsets[dir] || DEFAULT_PUSH_CONTACT_OFFSETS[dir];
    const contactRoot = {
      x: roomState.crate.x + off.dx,
      y: roomState.crate.y + off.dy,
    };

    const approachSteps = Math.max(
      1,
      Math.ceil(Math.hypot(contactRoot.x - state.hero.x, contactRoot.y - state.hero.y) * 16)
    );
    for (let i = 1; i <= approachSteps; i++) {
      const px = state.hero.x + ((contactRoot.x - state.hero.x) * i) / approachSteps;
      const py = state.hero.y + ((contactRoot.y - state.hero.y) * i) / approachSteps;
      if (isSolid(roomState, px, py)) return false;
    }
    if (isObstacleCell(roomState, Math.floor(contactRoot.x + stepX), Math.floor(contactRoot.y + stepY))) {
      return false;
    }

    const approach = Math.max(
      heroRules.pushApproachMinSec ?? 0.06,
      Math.hypot(contactRoot.x - state.hero.x, contactRoot.y - state.hero.y) /
        (heroRules.pushApproachSpeed ?? 2.2)
    );

    roomState.pushing = {
      from: {x: roomState.crate.x, y: roomState.crate.y},
      to: {x: nx, y: ny},
      elapsed: 0,
      approach,
      slide: heroRules.pushSlideDuration ?? 0.32,
      release: heroRules.pushReleaseDuration ?? 0.1,
      playerFrom: {x: state.hero.x, y: state.hero.y},
      contactRoot,
      playerTo: {x: contactRoot.x + stepX, y: contactRoot.y + stepY},
    };
    roomState.crate = {x: nx, y: ny};
    void events;
    return true;
  }

  function stepPush(roomState, dt, events) {
    const p = roomState.pushing;
    if (!p) return false;
    p.elapsed += dt;
    const moveTime = p.elapsed - p.approach;
    const phase = p.elapsed < p.approach ? 'approach' : moveTime < p.slide ? 'push' : 'release';
    const approachRatio = clamp(p.elapsed / p.approach, 0, 1);
    const u = clamp(moveTime / p.slide, 0, 1);
    const k = u * u * (3 - 2 * u);
    const releaseRatio = clamp((moveTime - p.slide) / p.release, 0, 1);

    if (phase === 'approach') {
      state.hero.x = p.playerFrom.x + (p.contactRoot.x - p.playerFrom.x) * approachRatio;
      state.hero.y = p.playerFrom.y + (p.contactRoot.y - p.playerFrom.y) * approachRatio;
    } else {
      state.hero.x = p.contactRoot.x + (p.playerTo.x - p.contactRoot.x) * k;
      state.hero.y = p.contactRoot.y + (p.playerTo.y - p.contactRoot.y) * k;
    }

    if (releaseRatio >= 1) {
      roomState.pushing = null;
      emitVfx(events, 'vfx_dust', roomState.crate.x + 0.5, roomState.crate.y + 0.92, 68, 0.42, 4);
      emitSfx(events, 'push');
      const spec = worldSpec.rooms[roomState.id];
      const prevDoor = roomState.door;
      if (spec.gate && spec.gate.opensOnPlate) {
        roomState.door =
          (roomState.id === 'elbow' && roomState.arrivedViaGate) || isPlateDown(roomState);
        if (roomState.door !== prevDoor) emitSfx(events, 'door');
      }
      if (roomState.id === 'hall' && isPlateDown(roomState) && state.run.questStage === 'gate') {
        state.run.questStage = 'key';
      }
    }
    return Boolean(roomState.pushing);
  }

  function elderLineKey() {
    if (state.run.cleared) return 'dialog.elder.victory';
    if (state.run.questStage === 'complete') return 'dialog.elder.complete';
    if (state.run.questStage === 'chest') return 'dialog.elder.chest';
    if (state.run.questStage === 'key') return 'dialog.elder.key';
    return 'dialog.elder.gate';
  }

  function retryCurrentRoom(events) {
    const roomId = state.activeRoomId;
    const spec = activeSpec();
    state.rooms[roomId] = makeInitialRoomState(roomId);
    state.hero.hp = state.hero.maxHp;
    state.hero.x = spec.spawn[0];
    state.hero.y = spec.spawn[1];
    state.hero.facing = heroRules.defaultFacing || 'south';
    state.hero.attack = null;
    state.hero.spinAttack = null;
    state.hero.hurtTimer = 0;
    state.hero.invulnTimer = 0;
    state.hero.dash = null;
    state.hero.jump = null;
    state.hero.jumpCooldown = 0;
    state.hero.bowTimer = 0;
    state.hero.itemGet = null;
    state.hero.swimming = false;
    state.hero.swimSplashTimer = 0;
    state.hero.moving = false;
    state.hero.chargeTime = 0;
    state.hero.chargeChimed = false;
    state.hero.shielding = false;
    state.hero.blockCooldown = 0;
    state.hero.carrying = null;
    state.latches.northGateLatch = false;
    state.run.questNotice = null;
    if (state.run.dialog) {
      state.run.dialog = null;
      events.push({type: 'dialog', dialog: null});
    }
    events.push({type: 'room_changed', fromRoomId: roomId, toRoomId: roomId, reason: 'retry'});
  }

  function handleInteract(events) {
    const roomState = activeRoom();
    const spec = activeSpec();
    if (roomState.pushing) return false;
    state.run.runStarted = true;

    if (state.run.dialog) {
      state.run.dialog = null;
      events.push({type: 'dialog', dialog: null});
      return true;
    }

    if (state.hero.hp === 0) {
      retryCurrentRoom(events);
      return true;
    }

    if (
      roomState.elder &&
      Math.hypot(state.hero.x - roomState.elder.x, state.hero.y - roomState.elder.y) <=
        roomState.elder.talkRadius
    ) {
      const dialog = {
        speakerKey: 'npc.elder',
        lineKey: elderLineKey(),
        params: {
          gems: state.run.gems,
          cost: roomState.elder.shopCost,
        },
        shopCost: roomState.elder.shopCost,
        shopBombs: roomState.elder.shopBombs,
        shopArrows: roomState.elder.shopArrows,
      };
      state.run.dialog = dialog;
      emitSfx(events, 'talk');
      events.push({type: 'dialog', dialog: deepClone(dialog)});
      return true;
    }

    if (roomState.npcs && roomState.npcs.length > 0) {
      let nearest = null;
      let nearestDist = Infinity;
      for (const npc of roomState.npcs) {
        const d = Math.hypot(state.hero.x - npc.x, state.hero.y - npc.y);
        if (d <= (npc.talkRadius ?? 1.35) && d < nearestDist) {
          nearest = npc;
          nearestDist = d;
        }
      }
      if (nearest) {
        nearest.facing = dirFromVector(
          state.hero.x - nearest.x,
          state.hero.y - nearest.y,
          nearest.facing || 'south'
        );
        nearest.moving = false;
        const dialog = {
          npcId: nearest.id,
          speakerKey: nearest.speakerKey || `npc.${nearest.role || 'villager'}`,
          lineKey: nearest.lineKey || `dialog.${nearest.role || 'villager'}.welcome`,
          params: {
            gems: state.run.gems,
            cost: nearest.shopCost ?? 5,
          },
          shopType: nearest.shopType || null,
          shopCost: nearest.shopCost ?? null,
          shopBombs: nearest.shopBombs ?? null,
          shopArrows: nearest.shopArrows ?? null,
        };
        state.run.dialog = dialog;
        emitSfx(events, 'talk');
        events.push({type: 'dialog', dialog: deepClone(dialog)});
        return true;
      }
    }

    if (roomState.props && roomState.props.length > 0) {
      let nearProp = null;
      let nearDist = Infinity;
      for (const prop of roomState.props) {
        if (prop.broken || !prop.dialogKey) continue;
        const d = Math.hypot(state.hero.x - prop.x, state.hero.y - prop.y);
        if (d <= 1.5 && d < nearDist) {
          nearProp = prop;
          nearDist = d;
        }
      }
      if (nearProp) {
        const dialog = {
          speakerKey: 'npc.owl_statue',
          lineKey: nearProp.dialogKey,
          emotion: 'alert',
          params: {},
          shopType: null,
          shopCost: null,
        };
        state.run.dialog = dialog;
        emitSfx(events, 'talk');
        events.push({type: 'dialog', dialog: deepClone(dialog)});
        return true;
      }
    }

    for (const portal of roomState.portals) {
      const reqOk = !portal.requiresQuestStage || state.run.questStage === portal.requiresQuestStage;
      if (reqOk && Math.hypot(state.hero.x - portal.x, state.hero.y - portal.y) <= portal.radius) {
        emitSfx(events, 'portal');
        switchToRoom(portal.targetRoomId, portal.targetSpawn, 'portal', events, {preserveRun: true});
        return true;
      }
    }

    for (const st of roomState.stairs) {
      const rad = st.radius ?? 1.05;
      if (Math.hypot(state.hero.x - st.x, state.hero.y - st.y) <= rad) {
        emitSfx(events, 'stairs');
        switchToRoom(st.targetRoomId, st.targetSpawn, 'stairs', events, {preserveRun: true});
        return true;
      }
    }

    if (
      roomState.questChest &&
      Math.hypot(state.hero.x - roomState.questChest.x, state.hero.y - roomState.questChest.y) <=
        roomState.questChest.openRadius
    ) {
      if (state.run.questStage === 'chest' && !roomState.questChest.opened) {
        roomState.questChest.opened = true;
        state.run.questStage = 'complete';
        emitVfx(
          events,
          'vfx_sparks',
          roomState.questChest.x,
          roomState.questChest.y - 0.35,
          84,
          0.48,
          18
        );
        const dropPos = resolveLootDropPos(
          roomState,
          roomState.questChest.x,
          roomState.questChest.y,
          0,
          0.65
        );
        spawnLoot(
          roomState,
          roomState.questChest.rewardLoot || 'loot_coin',
          roomState.questChest.x,
          roomState.questChest.y - 0.1,
          dropPos.x,
          dropPos.y
        );
        state.hero.facing = 'south';
        state.hero.itemGet = {
          timer: 0.65,
          elapsed: 0,
          assetId: roomState.questChest.rewardLoot || 'loot_coin',
        };
        emitSfx(events, 'chest');
        emitSfx(events, 'sting_item_fanfare');
      } else if (state.run.questStage !== 'complete') {
        state.run.questNotice = {key: 'notice.chest_locked', params: {}};
        emitToast(events, 'notice.chest_locked');
      }
      return true;
    }

    if (spec.cratePlate && startPush(events)) {
      return true;
    }
    if (startBlockPush(events)) {
      return true;
    }
    return false;
  }

  function handleAttack(events) {
    const roomState = activeRoom();
    if (state.run.dialog) {
      state.run.dialog = null;
      events.push({type: 'dialog', dialog: null});
    }
    if (
      roomState.pushing ||
      roomState.escaped ||
      state.hero.hp <= 0 ||
      state.hero.hurtTimer > 0 ||
      state.hero.attack ||
      state.hero.spinAttack ||
      state.hero.carrying
    ) {
      return false;
    }
    state.hero.shielding = false;
    state.run.runStarted = true;
    state.hero.attack = {
      elapsed: 0,
      hit: false,
      direction: state.hero.facing,
      duration: combatRules.attackDuration ?? 0.34,
      impact: combatRules.attackImpact ?? 0.13,
      recover: combatRules.attackRecover ?? 0.23,
    };
    emitSfx(events, 'slash');
    return true;
  }

  function handleSpinRelease(events) {
    const roomState = activeRoom();
    const minCharge = abilityRules.spinCharge ?? 0.45;
    const charged = state.hero.chargeTime >= minCharge;
    state.hero.chargeTime = 0;
    state.hero.chargeChimed = false;
    if (!charged) return false;
    if (
      roomState.pushing ||
      roomState.escaped ||
      state.hero.hp <= 0 ||
      state.hero.hurtTimer > 0 ||
      state.hero.spinAttack ||
      state.hero.carrying
    ) {
      return false;
    }
    state.hero.shielding = false;
    state.run.runStarted = true;
    state.hero.attack = null;
    state.hero.spinAttack = {
      elapsed: 0,
      hit: false,
      duration: abilityRules.spinDuration ?? 0.36,
      hitDelay: abilityRules.spinHitDelay ?? 0.08,
    };
    emitSfx(events, 'spin');
    emitShake(events, 4.2, 0.16);
    emitVfx(events, 'vfx_spin_ring', state.hero.x, state.hero.y - 0.35, 168, abilityRules.spinDuration ?? 0.36, 0);
    return true;
  }

  function handleArrow(events) {
    const roomState = activeRoom();
    if (
      state.run.arrows <= 0 ||
      state.hero.arrowCooldown > 0 ||
      roomState.pushing ||
      roomState.escaped ||
      state.hero.hp <= 0 ||
      state.hero.carrying
    ) {
      return false;
    }
    state.run.runStarted = true;
    const [fx, fy] = FACING_VECTORS[state.hero.facing];
    state.run.arrows -= 1;
    state.hero.arrowCooldown = abilityRules.arrowCooldown ?? 0.22;
    state.hero.bowTimer = heroRules.bowDrawDuration ?? 0.24;
    roomState.arrows.push({
      id: `${roomState.id}:arrow:${state.nextSeq++}`,
      x: state.hero.x + fx * 0.35,
      y: state.hero.y - 0.1 + fy * 0.35,
      dx: fx,
      dy: fy,
      age: 0,
    });
    emitSfx(events, 'bow');
    return true;
  }

  function handleBoomerang(events) {
    const roomState = activeRoom();
    if (
      (roomState.boomerangs || []).length > 0 ||
      roomState.pushing ||
      roomState.escaped ||
      state.hero.hp <= 0 ||
      state.hero.carrying
    ) {
      return false;
    }
    if (state.run.dialog) {
      state.run.dialog = null;
      events.push({type: 'dialog', dialog: null});
    }
    state.run.runStarted = true;
    state.hero.shielding = false;
    const [fx, fy] = FACING_VECTORS[state.hero.facing];
    state.hero.bowTimer = Math.max(state.hero.bowTimer, 0.18);
    roomState.boomerangs.push({
      id: `${roomState.id}:boomerang:${state.nextSeq++}`,
      x: state.hero.x + fx * 0.4,
      y: state.hero.y + fy * 0.4,
      dx: fx,
      dy: fy,
      speed: abilityRules.boomerangSpeed ?? 6.4,
      maxDist: abilityRules.boomerangRange ?? 3.6,
      traveled: 0,
      age: 0,
      returning: false,
      hitIds: [],
    });
    emitSfx(events, 'boomerang');
    return true;
  }

  function handleBomb(events) {
    const roomState = activeRoom();
    if (
      state.run.bombs <= 0 ||
      roomState.pushing ||
      roomState.escaped ||
      state.hero.hp <= 0 ||
      state.hero.carrying
    ) {
      return false;
    }
    state.run.runStarted = true;
    const [fx, fy] = FACING_VECTORS[state.hero.facing];
    const spec = activeSpec();
    const bx = clamp(state.hero.x + fx * 0.46, 0.8, spec.grid.width - 0.8);
    const by = clamp(state.hero.y + fy * 0.46, 0.8, spec.grid.height - 0.7);
    const solidTarget = isSolid(roomState, bx, by);
    state.run.bombs -= 1;
    roomState.bombs.push({
      id: `${roomState.id}:bomb:${state.nextSeq++}`,
      x: solidTarget ? state.hero.x : bx,
      y: solidTarget ? state.hero.y : by,
      age: 0,
      fuse: abilityRules.bombFuse ?? 1.1,
      tickStep: 0,
    });
    emitSfx(events, 'fuse');
    return true;
  }

  function handleDash(moveVec, intent, events) {
    const roomState = activeRoom();
    if (
      roomState.pushing ||
      roomState.escaped ||
      state.hero.dash ||
      state.hero.dashCooldown > 0 ||
      state.hero.attack ||
      state.hero.spinAttack ||
      state.hero.hurtTimer > 0 ||
      state.hero.hp <= 0 ||
      state.hero.carrying
    ) {
      return false;
    }
    state.hero.shielding = false;
    let dx = intent.dx ?? moveVec?.x ?? 0;
    let dy = intent.dy ?? moveVec?.y ?? 0;
    if (!dx && !dy) {
      [dx, dy] = FACING_VECTORS[state.hero.facing];
    }
    const len = Math.hypot(dx, dy) || 1;
    state.run.runStarted = true;
    if (state.run.dialog) {
      state.run.dialog = null;
      events.push({type: 'dialog', dialog: null});
    }
    state.hero.dash = {
      dx: dx / len,
      dy: dy / len,
      elapsed: 0,
      duration: dashRules.duration ?? 0.18,
      dust2: false,
    };
    state.hero.dashCooldown = dashRules.cooldown ?? 0.55;
    state.hero.invulnTimer = Math.max(state.hero.invulnTimer, dashRules.invulnerability ?? 0.22);
    emitVfx(events, 'vfx_dust', state.hero.x, state.hero.y - 0.04, 54, 0.32, 4);
    emitSfx(events, 'dash');
    return true;
  }

  function handleJump(events) {
    const roomState = activeRoom();
    if (
      roomState.pushing ||
      roomState.escaped ||
      state.hero.jump ||
      state.hero.jumpCooldown > 0 ||
      state.hero.dash ||
      state.hero.attack ||
      state.hero.spinAttack ||
      state.hero.hurtTimer > 0 ||
      state.hero.hp <= 0 ||
      state.hero.carrying
    ) {
      return false;
    }
    state.hero.shielding = false;
    state.run.runStarted = true;
    if (state.run.dialog) {
      state.run.dialog = null;
      events.push({type: 'dialog', dialog: null});
    }
    state.hero.jump = {
      elapsed: 0,
      duration: heroRules.jumpDuration ?? 0.42,
    };
    state.hero.jumpCooldown = heroRules.jumpCooldown ?? 0.5;
    emitVfx(events, 'vfx_dust', state.hero.x, state.hero.y - 0.04, 48, 0.28, 3);
    emitSfx(events, 'jump');
    return true;
  }

  function handleShopBuy(slot, events) {
    const roomState = activeRoom();
    if (!state.run.dialog) return false;
    let vendor = null;
    if (state.run.dialog.npcId) {
      const npc = (roomState.npcs || []).find(n => n.id === state.run.dialog.npcId);
      if (npc && npc.shopCost != null) vendor = npc;
    } else if (roomState.elder) {
      vendor = roomState.elder;
    }
    if (!vendor) return false;
    const isForge = vendor.shopType === 'forge' || state.run.dialog.shopType === 'forge';
    const isInn = vendor.shopType === 'inn' || state.run.dialog.shopType === 'inn';
    const isShopkeeper = state.run.dialog.speakerKey === 'npc.shopkeeper';
    const prefix = isForge
      ? 'dialog.blacksmith'
      : isInn
        ? 'dialog.innkeeper'
        : isShopkeeper
          ? 'dialog.shopkeeper'
          : 'dialog.elder';
    const cost = vendor.shopCost ?? (isInn ? 4 : 5);
    if (state.run.gems < cost) {
      state.run.dialog = {
        ...state.run.dialog,
        lineKey: `${prefix}.not_enough_gems`,
        params: {cost},
      };
      emitSfx(events, 'talk');
      events.push({type: 'dialog', dialog: deepClone(state.run.dialog)});
      return false;
    }

    state.run.gems -= cost;
    if (isInn) {
      if (slot === 1) {
        const healed = Math.max(0, state.hero.maxHp - state.hero.hp);
        const addBombs = vendor.shopBombs ?? 1;
        state.hero.hp = state.hero.maxHp;
        state.run.bombs += addBombs;
        emitVfx(events, 'vfx_sparks', vendor.x, vendor.y - 0.4, 76, 0.44, 16);
        emitPopup(
          events,
          'popup.heal',
          state.hero.x,
          state.hero.y - 0.52,
          {amount: healed || state.hero.maxHp},
          '#9effb8'
        );
        emitPopup(events, 'popup.bombs_added', state.hero.x + 0.28, state.hero.y - 0.66, {count: addBombs}, '#ffd5b0');
        state.run.dialog = {
          ...state.run.dialog,
          lineKey: 'dialog.innkeeper.bought_stew',
          params: {hp: state.hero.hp, bombs: addBombs},
        };
        emitSfx(events, 'sting_inn_rest');
      } else {
        const addArrows = vendor.shopArrows ?? 5;
        const addBombs = vendor.shopBombs ?? 1;
        state.run.arrows += addArrows;
        state.run.bombs += addBombs;
        emitVfx(events, 'vfx_sparks', vendor.x, vendor.y - 0.4, 76, 0.44, 16);
        emitPopup(events, 'popup.arrows_added', state.hero.x - 0.25, state.hero.y - 0.52, {count: addArrows}, '#ffe496');
        emitPopup(events, 'popup.bombs_added', state.hero.x + 0.25, state.hero.y - 0.64, {count: addBombs}, '#ffd5b0');
        state.run.dialog = {
          ...state.run.dialog,
          lineKey: 'dialog.innkeeper.bought_rations',
          params: {arrows: addArrows, bombs: addBombs},
        };
      }
      emitSfx(events, 'buy');
      events.push({type: 'dialog', dialog: deepClone(state.run.dialog)});
      return true;
    }

    if (isForge) {
      if (slot === 1) {
        const healed = Math.max(0, state.hero.maxHp - state.hero.hp);
        state.hero.hp = state.hero.maxHp;
        emitVfx(events, 'vfx_sparks', vendor.x, vendor.y - 0.4, 76, 0.44, 16);
        emitPopup(
          events,
          'popup.heal',
          state.hero.x,
          state.hero.y - 0.52,
          {amount: healed || state.hero.maxHp},
          '#9effb8'
        );
        state.run.dialog = {
          ...state.run.dialog,
          lineKey: 'dialog.blacksmith.bought_repair',
          params: {hp: state.hero.hp, maxHp: state.hero.maxHp},
        };
      } else {
        const addBombs = vendor.shopBombs ?? 3;
        const addArrows = vendor.shopArrows ?? 5;
        state.run.bombs += addBombs;
        state.run.arrows += addArrows;
        emitVfx(events, 'vfx_sparks', vendor.x, vendor.y - 0.4, 76, 0.44, 16);
        emitPopup(events, 'popup.bombs_added', state.hero.x - 0.25, state.hero.y - 0.52, {count: addBombs}, '#ffd5b0');
        emitPopup(events, 'popup.arrows_added', state.hero.x + 0.25, state.hero.y - 0.64, {count: addArrows}, '#ffe496');
        state.run.dialog = {
          ...state.run.dialog,
          lineKey: 'dialog.blacksmith.bought_bundle',
          params: {bombs: addBombs, arrows: addArrows},
        };
      }
      emitSfx(events, 'buy');
      events.push({type: 'dialog', dialog: deepClone(state.run.dialog)});
      return true;
    }

    if (slot === 1) {
      const add = vendor.shopBombs ?? 2;
      state.run.bombs += add;
      emitVfx(events, 'vfx_sparks', vendor.x, vendor.y - 0.4, 72, 0.42, 16);
      emitPopup(events, 'popup.bombs_added', state.hero.x, state.hero.y - 0.52, {count: add}, '#ffd5b0');
      state.run.dialog = {
        ...state.run.dialog,
        lineKey: `${prefix}.bought_bombs`,
        params: {count: add},
      };
    } else {
      const add = vendor.shopArrows ?? 5;
      state.run.arrows += add;
      emitVfx(events, 'vfx_sparks', vendor.x, vendor.y - 0.4, 72, 0.42, 16);
      emitPopup(events, 'popup.arrows_added', state.hero.x, state.hero.y - 0.52, {count: add}, '#ffe496');
      state.run.dialog = {
        ...state.run.dialog,
        lineKey: `${prefix}.bought_arrows`,
        params: {count: add},
      };
    }
    emitSfx(events, 'buy');
    events.push({type: 'dialog', dialog: deepClone(state.run.dialog)});
    return true;
  }

  function handleLiftThrow(events) {
    const roomState = activeRoom();
    if (
      roomState.pushing ||
      roomState.escaped ||
      state.hero.hp <= 0 ||
      state.hero.hurtTimer > 0 ||
      state.hero.attack ||
      state.hero.spinAttack ||
      state.hero.dash
    ) {
      return false;
    }
    if (state.run.dialog) {
      state.run.dialog = null;
      events.push({type: 'dialog', dialog: null});
    }
    state.run.runStarted = true;
    const [fx, fy] = FACING_VECTORS[state.hero.facing];

    if (state.hero.carrying) {
      const carried = state.hero.carrying;
      state.hero.carrying = null;
      roomState.thrownProps.push({
        id: `${roomState.id}:thrown:${state.nextSeq++}`,
        assetId: carried.assetId,
        width: carried.width,
        loot: carried.loot,
        x: state.hero.x,
        y: state.hero.y,
        z: 0.95,
        dx: fx,
        dy: fy,
        speed: heroRules.throwSpeed ?? 7.2,
        age: 0,
        maxAge: heroRules.throwDuration ?? 0.34,
      });
      emitSfx(events, 'throw');
      return true;
    }

    const liftRad = heroRules.liftRadius ?? 1.25;
    let best = null;
    let bestDist = Infinity;
    for (const prop of roomState.props) {
      if (prop.broken || !prop.liftable) continue;
      const dx = prop.x - state.hero.x;
      const dy = prop.y - state.hero.y;
      const dist = Math.hypot(dx, dy);
      if (dist > liftRad) continue;
      const inFront = dist <= 0.72 || (fx * dx + fy * dy) / dist >= 0.1;
      if (inFront && dist < bestDist) {
        best = prop;
        bestDist = dist;
      }
    }
    if (!best) return false;

    best.broken = true;
    state.hero.shielding = false;
    state.hero.carrying = {
      propId: best.id,
      assetId: best.assetId,
      width: best.width || 40,
      loot: best.loot || 'loot_gem_green',
    };
    emitVfx(events, 'vfx_dust', best.x, best.y - 0.08, 48, 0.25, 4);
    emitSfx(events, 'lift');
    return true;
  }

  function handleToggleDoor(events) {
    const roomState = activeRoom();
    const spec = activeSpec();
    if (!spec.gate) return false;
    if (roomState.id === 'elbow' && roomState.arrivedViaGate) return false;
    roomState.door = !roomState.door;
    if (!roomState.door && state.hero.y < 0) state.hero.y = 0.5;
    emitSfx(events, 'door');
    return true;
  }

  function processIntents(intents, moveVec, events) {
    if (!Array.isArray(intents)) return;
    for (const intent of intents) {
      if (!intent || typeof intent !== 'object') continue;
      switch (intent.type) {
        case 'face':
          if (intent.direction && FACING_VECTORS[intent.direction]) {
            state.hero.facing = intent.direction;
          } else if (intent.dx != null || intent.dy != null) {
            state.hero.facing = dirFromVector(intent.dx || 0, intent.dy || 0, state.hero.facing);
          }
          break;
        case 'interact':
          handleInteract(events);
          break;
        case 'attack':
          handleAttack(events);
          break;
        case 'spin_release':
          handleSpinRelease(events);
          break;
        case 'arrow':
          handleArrow(events);
          break;
        case 'boomerang':
          handleBoomerang(events);
          break;
        case 'bomb':
          handleBomb(events);
          break;
        case 'dash':
          handleDash(moveVec, intent, events);
          break;
        case 'jump':
          handleJump(events);
          break;
        case 'lift_throw':
          handleLiftThrow(events);
          break;
        case 'shop_buy':
          handleShopBuy(intent.slot === 2 ? 2 : 1, events);
          break;
        case 'jump_room':
          if (intent.roomId && worldSpec.rooms[intent.roomId]) {
            const preserve = intent.preserveRun !== false;
            switchToRoom(intent.roomId, intent.spawn || null, 'jump', events, {preserveRun: preserve});
          }
          break;
        case 'retry_room':
          retryCurrentRoom(events);
          break;
        case 'reset_run': {
          const prevBestTime = intent.clearBestTime === true ? null : (state?.run?.bestTime ?? null);
          initFullState(intent.roomId || defaultStartRoomId);
          state.run.bestTime = prevBestTime;
          events.push({
            type: 'room_changed',
            fromRoomId: null,
            toRoomId: state.activeRoomId,
            reason: 'reset',
          });
          break;
        }
        case 'toggle_door':
          handleToggleDoor(events);
          break;
        default:
          break;
      }
    }
  }

  function moveHero(dx, dy, events) {
    const roomState = activeRoom();
    const spec = activeSpec();
    if (dy >= 0) state.latches.northGateLatch = false;
    if (state.latches.northGateLatch && dy < 0) dy = 0;

    if (dx || dy) {
      state.hero.facing = dirFromVector(dx, dy, state.hero.facing);
    }

    const oldX = state.hero.x;
    const oldY = state.hero.y;
    if (!isSolid(roomState, state.hero.x + dx, state.hero.y)) state.hero.x += dx;

    // 1-way south jumpable cliff ledge hop: moving south into uphill ledge lip launches parabolic hop down
    if (dy > 0 && !state.hero.jump && !state.hero.carrying) {
      for (const prop of roomState.props || []) {
        if (prop.broken || !prop.oneWayJump || prop.jumpDirection !== 'south') continue;
        const lb = prop.ledgeBounds || {cx: prop.x, cy: prop.y - 0.3, rx: 0.95, ry: 0.34};
        const topLip = lb.cy - lb.ry;
        const nextY = state.hero.y + dy;
        if (
          Math.abs(state.hero.x - lb.cx) < lb.rx &&
          state.hero.y <= topLip + 0.08 &&
          nextY >= topLip - 0.06
        ) {
          const drop = Number(prop.dropTiles) > 0 ? Number(prop.dropTiles) : 1.65;
          const endY = clamp(lb.cy + lb.ry + Math.max(0.95, drop - lb.ry), 0.75, spec.grid.height - 0.55);
          state.hero.facing = 'south';
          state.hero.jump = {
            elapsed: 0,
            duration: 0.36,
            ledgeHop: true,
            startX: state.hero.x,
            startY: state.hero.y,
            endX: state.hero.x,
            endY,
          };
          state.hero.dash = null;
          state.hero.shielding = false;
          emitSfx(events, 'jump');
          return true;
        }
      }
    }

    if (!isSolid(roomState, state.hero.x, state.hero.y + dy)) state.hero.y += dy;

    const northExitY = heroRules.northExitY ?? -0.8;
    if (spec.gate && roomState.door && state.hero.y <= northExitY) {
      if (spec.gate.triggersVictory) {
        if (!roomState.escaped) {
          roomState.escaped = true;
          state.run.cleared = true;
          if (state.run.bestTime === null || state.run.runTime < state.run.bestTime) {
            state.run.bestTime = state.run.runTime;
          }
          const rank = computeRank(state.run.runTime);
          emitSfx(events, 'victory');
          emitToast(events, 'toast.victory', {
            runTime: state.run.runTime,
            rank,
            gems: state.run.gems,
          });
        }
        state.hero.y = northExitY + 0.02;
        return false;
      }
      if (dy < 0 && spec.gate.targetRoomId && worldSpec.rooms[spec.gate.targetRoomId]) {
        emitSfx(events, 'door');
        switchToRoom(spec.gate.targetRoomId, spec.gate.targetSpawn, 'gate', events, {
          preserveRun: true,
          fromGate: true,
        });
        return false;
      }
    }

    const moved = Math.hypot(state.hero.x - oldX, state.hero.y - oldY) > 0.00001;
    if (moved) {
      state.run.questNotice = null;
      checkQuestKeyPickup(roomState, events);
      checkPotionPickup(roomState, events);
    }
    return moved;
  }

  function stepAttack(roomState, dt, events) {
    const atk = state.hero.attack;
    if (!atk) return;
    atk.elapsed += dt;
    if (!atk.hit && atk.elapsed >= atk.impact) {
      atk.hit = true;
      const [fx, fy] = FACING_VECTORS[atk.direction];
      emitVfx(events, 'vfx_slash', state.hero.x + fx * 0.45, state.hero.y - 0.35 + fy * 0.4, 96, 0.18, 0, {
        direction: atk.direction,
      });

      smashPropsInArc(roomState, atk.direction, events);
      const hitOffset = combatRules.exploreHitOffset ?? 0.75;
      const batRad = combatRules.exploreBatRadius ?? 1.05;
      hitBatsInRadius(roomState, state.hero.x + fx * hitOffset, state.hero.y + fy * hitOffset, batRad, events);
      toggleCrystalSwitchesInRadius(
        roomState,
        state.hero.x + fx * hitOffset,
        state.hero.y + fy * hitOffset,
        batRad,
        events
      );
      igniteBraziersInRadius(
        roomState,
        state.hero.x + fx * hitOffset,
        state.hero.y + fy * hitOffset,
        batRad,
        events
      );

      for (const enemy of roomState.enemies) {
        if (!enemy.alive || enemy.profile === 'bat_orbit') continue;
        if (enemy.profile === 'serpent_moldorm_boss' && Array.isArray(enemy.segments) && enemy.segments.length > 0) {
          const tail = enemy.segments[enemy.segments.length - 1];
          const tdx = tail.x - state.hero.x;
          const tdy = tail.y - state.hero.y;
          const tDist = Math.hypot(tdx, tdy);
          const tAimed = tDist < 0.00001 || (fx * tdx + fy * tdy) / tDist >= (combatRules.attackDot ?? 0.35) - 0.15;
          if (tAimed && tDist <= Math.max(0.95, (combatRules.attackRange ?? 1.45) + 0.15)) {
            emitPopup(events, 'popup.tail_crit', tail.x, tail.y - 0.5, {}, '#ffd86b');
            emitVfx(events, 'vfx_star_sparks_01', tail.x, tail.y - 0.2, 84, 0.34, 8);
            damageBoss(roomState, enemy, 2, state.hero.x, state.hero.y, 0.14, events);
            continue;
          }
        }
        const dx = enemy.x - state.hero.x;
        const dy = enemy.y - state.hero.y;
        const dist = Math.hypot(dx, dy);
        const aimed = dist < 0.00001 || (fx * dx + fy * dy) / dist >= (combatRules.attackDot ?? 0.35);
        const isLargeBoss =
          enemy.profile === 'golem_boss' ||
          enemy.profile === 'crimson_knight_boss' ||
          enemy.profile === 'moss_guardian_boss' ||
          enemy.profile === 'astral_archmage_boss' ||
          enemy.profile === 'serpent_moldorm_boss' ||
          enemy.profile === 'slime_king_boss' ||
          enemy.profile === 'astral_dragon_boss';
        const maxRange = (combatRules.attackRange ?? 1.45) + (isLargeBoss ? 0.45 : 0);
        if (aimed && dist <= maxRange) {
          if (enemy.profile === 'astral_archmage_boss' && enemy.phase === 'ward') {
            emitSfx(events, 'block');
            emitVfx(events, 'vfx_star_sparks_01', enemy.x, enemy.y - 0.35, 76, 0.3, 8);
            emitPopup(events, 'popup.blocked', enemy.x, enemy.y - 0.6, {}, '#9ee8ff');
            emitShake(events, 2.2, 0.08);
            continue;
          }
          if (enemy.profile === 'crimson_knight_boss' && enemy.phase === 'guard') {
            const [efx, efy] = FACING_VECTORS[enemy.facing];
            const toHeroDot = dist < 0.00001 ? 1 : (efx * -dx + efy * -dy) / dist;
            if (toHeroDot >= 0.15) {
              emitSfx(events, 'block');
              emitVfx(events, 'vfx_sparks', enemy.x, enemy.y - 0.35, 68, 0.28, 8);
              emitPopup(events, 'popup.blocked', enemy.x, enemy.y - 0.6, {}, '#ffd07a');
              emitShake(events, 2.2, 0.08);
              continue;
            }
          }
          damageBoss(
            roomState,
            enemy,
            1,
            state.hero.x,
            state.hero.y,
            isLargeBoss ? 0.12 : 0.2,
            events
          );
        }
      }
    }
    if (atk.elapsed >= atk.duration) {
      state.hero.attack = null;
    }
  }

  function stepSpinAttack(roomState, dt, events) {
    const spin = state.hero.spinAttack;
    if (!spin) return;
    spin.elapsed += dt;
    if (!spin.hit && spin.elapsed >= spin.hitDelay) {
      spin.hit = true;
      const range = abilityRules.spinRange ?? 1.65;
      if (smashPropsInRadius(roomState, state.hero.x, state.hero.y, range, false, events) > 0) {
        emitSfx(events, 'smash');
      }
      hitBatsInRadius(roomState, state.hero.x, state.hero.y, range + 0.15, events);
      toggleCrystalSwitchesInRadius(roomState, state.hero.x, state.hero.y, range, events);
      igniteBraziersInRadius(roomState, state.hero.x, state.hero.y, range, events);
      hitBossesInRadius(
        roomState,
        state.hero.x,
        state.hero.y,
        range,
        abilityRules.spinDamage ?? 2,
        0.34,
        events
      );
    }
    if (spin.elapsed >= spin.duration) {
      state.hero.spinAttack = null;
    }
  }

  function stepBombs(dt, events) {
    const activeId = state.activeRoomId;
    for (const roomId of Object.keys(state.rooms)) {
      const rs = state.rooms[roomId];
      for (let i = rs.bombs.length - 1; i >= 0; i--) {
        const b = rs.bombs[i];
        b.age += dt;
        const stepNum = Math.floor(b.age / 0.28);
        if (stepNum > b.tickStep && b.age < b.fuse) {
          b.tickStep = stepNum;
          if (roomId === activeId) emitSfx(events, 'fuse');
        }
        if (b.age >= b.fuse) {
          rs.bombs.splice(i, 1);
          const radius = abilityRules.bombRadius ?? 1.95;
          const dmg = abilityRules.bombDamage ?? 2;
          if (roomId === activeId) {
            emitVfx(events, 'vfx_explosion', b.x, b.y - 0.2, 162, 0.54, 10);
            emitVfx(events, 'vfx_dust', b.x, b.y - 0.06, 112, 0.48, 6);
            emitVfx(events, 'vfx_sparks', b.x, b.y - 0.25, 96, 0.42, 16);
            emitSfx(events, 'boom');
            emitShake(events, 6.5, 0.22);
          }
          const targetEvents = roomId === activeId ? events : [];
          smashPropsInRadius(rs, b.x, b.y, radius, true, targetEvents);
          hitBatsInRadius(rs, b.x, b.y, radius, targetEvents);
          toggleCrystalSwitchesInRadius(rs, b.x, b.y, radius, targetEvents);
          igniteBraziersInRadius(rs, b.x, b.y, radius, targetEvents);
          hitBossesInRadius(rs, b.x, b.y, radius, dmg, 0.38, targetEvents);
        }
      }
    }
  }

  function stepArrows(roomState, dt, events) {
    if (state.hero.arrowCooldown > 0) {
      state.hero.arrowCooldown = Math.max(0, state.hero.arrowCooldown - dt);
    }
    const speed = abilityRules.arrowSpeed ?? 9.5;
    const dmg = abilityRules.arrowDamage ?? 1;
    const maxAge = abilityRules.arrowMaxAge ?? 1.8;
    const spec = worldSpec.rooms[roomState.id];

    for (let i = roomState.arrows.length - 1; i >= 0; i--) {
      const a = roomState.arrows[i];
      a.age += dt;
      a.x += a.dx * speed * dt;
      a.y += a.dy * speed * dt;

      if (a.age > maxAge || !inRoomCell(spec, Math.floor(a.x), Math.floor(a.y))) {
        if (a.age <= maxAge) {
          emitVfx(events, 'vfx_sparks', a.x - a.dx * 0.18, a.y - a.dy * 0.18, 40, 0.22, 6);
        }
        roomState.arrows.splice(i, 1);
        continue;
      }

      if (hitBatsInRadius(roomState, a.x, a.y, 0.74, events) > 0) {
        roomState.arrows.splice(i, 1);
        continue;
      }
      if (toggleCrystalSwitchesInRadius(roomState, a.x, a.y, 0.66, events) > 0) {
        roomState.arrows.splice(i, 1);
        continue;
      }
      if (igniteBraziersInRadius(roomState, a.x, a.y, 0.68, events) > 0) {
        roomState.arrows.splice(i, 1);
        continue;
      }
      if (hitBossesInRadius(roomState, a.x, a.y, 0.68, dmg, 0.16, events) > 0) {
        roomState.arrows.splice(i, 1);
        continue;
      }
      if (smashPropsInRadius(roomState, a.x, a.y, 0.62, false, events) > 0) {
        emitSfx(events, 'smash');
        roomState.arrows.splice(i, 1);
        continue;
      }
      if (isSolid(roomState, a.x, a.y)) {
        emitVfx(events, 'vfx_sparks', a.x - a.dx * 0.15, a.y - a.dy * 0.15, 36, 0.2, 4);
        roomState.arrows.splice(i, 1);
      }
    }
  }

  function stepThrownProps(roomState, dt, events) {
    const spec = worldSpec.rooms[roomState.id];
    const dmg = heroRules.throwDamage ?? 2;
    for (let i = roomState.thrownProps.length - 1; i >= 0; i--) {
      const tp = roomState.thrownProps[i];
      tp.age += dt;
      tp.x += tp.dx * tp.speed * dt;
      tp.y += tp.dy * tp.speed * dt;
      const u = clamp(tp.age / tp.maxAge, 0, 1);
      tp.z = Math.max(0, 0.95 * (1 - u * u));

      const hitEnemy = roomState.enemies.some(e => {
        if (!e.alive) return false;
        const rad =
          e.profile === 'golem_boss' ||
          e.profile === 'crimson_knight_boss' ||
          e.profile === 'moss_guardian_boss' ||
          e.profile === 'astral_archmage_boss' ||
          e.profile === 'serpent_moldorm_boss' ||
          e.profile === 'slime_king_boss' ||
          e.profile === 'astral_dragon_boss'
            ? 1.15
            : 0.78;
        return Math.hypot(e.x - tp.x, e.y - tp.y) <= rad;
      });
      const outBounds = !inRoomCell(spec, Math.floor(tp.x), Math.floor(tp.y));
      const hitWall = outBounds || isSolid(roomState, tp.x, tp.y);

      if (hitEnemy || hitWall || tp.age >= tp.maxAge) {
        roomState.thrownProps.splice(i, 1);
        const ix = clamp(tp.x - (hitWall ? tp.dx * 0.18 : 0), 0.7, spec.grid.width - 0.7);
        const iy = clamp(tp.y - (hitWall ? tp.dy * 0.18 : 0), 0.7, spec.grid.height - 0.7);
        const isPot = tp.assetId === 'prop_clay_pot';
        emitSfx(events, isPot ? 'pot_smash' : 'smash');
        emitVfx(events, isPot ? 'vfx_pot_shards' : 'vfx_dust', ix, iy - 0.08, isPot ? 78 : 72, isPot ? 0.38 : 0.4, isPot ? 6 : 8);
        emitVfx(events, 'vfx_sparks', ix, iy - 0.22, 68, 0.36, 14);
        emitShake(events, 3.4, 0.12);
        hitBatsInRadius(roomState, ix, iy, 1.05, events);
        hitBossesInRadius(roomState, ix, iy, 1.05, dmg, 0.28, events);
        toggleCrystalSwitchesInRadius(roomState, ix, iy, 0.85, events);
        if (tp.loot) {
          const dropPos = resolveLootDropPos(roomState, ix, iy, 0, 0.25);
          spawnLoot(roomState, tp.loot, ix, iy - 0.1, dropPos.x, dropPos.y);
        }
      }
    }
  }

  function stepBoomerangs(roomState, dt, events) {
    const spec = worldSpec.rooms[roomState.id];
    const list = roomState.boomerangs || [];
    for (let i = list.length - 1; i >= 0; i--) {
      const b = list[i];
      b.age += dt;
      if (!b.returning) {
        const step = b.speed * dt;
        const nx = b.x + b.dx * step;
        const ny = b.y + b.dy * step;
        b.traveled += step;
        if (!inRoomCell(spec, Math.floor(nx), Math.floor(ny)) || isObstacleCell(roomState, Math.floor(nx), Math.floor(ny))) {
          b.returning = true;
          emitVfx(events, 'vfx_sparks', b.x, b.y - 0.15, 42, 0.22, 6);
        } else {
          b.x = nx;
          b.y = ny;
          if (b.traveled >= b.maxDist) {
            b.returning = true;
          }
        }
      } else {
        const dx = state.hero.x - b.x;
        const dy = state.hero.y - b.y;
        const dist = Math.hypot(dx, dy);
        if (dist <= 0.42 || b.age >= 2.6) {
          list.splice(i, 1);
          continue;
        }
        const step = b.speed * 1.15 * dt;
        b.x += (dx / dist) * Math.min(step, dist);
        b.y += (dy / dist) * Math.min(step, dist);
      }

      for (const sw of roomState.crystalSwitches) {
        if (!b.hitIds.includes(sw.id) && Math.hypot(sw.x - b.x, sw.y - b.y) <= 0.72) {
          b.hitIds.push(sw.id);
          toggleCrystalSwitchesInRadius(roomState, sw.x, sw.y, 0.1, events);
        }
      }
      for (const ts of roomState.timedSwitches || []) {
        if (Math.hypot(ts.x - b.x, ts.y - b.y) <= 0.72 && !b.hitIds.includes(ts.id)) {
          b.hitIds.push(ts.id);
          activateTimedSwitch(roomState, ts, events);
        }
      }
      smashPropsInRadius(roomState, b.x, b.y, 0.62, false, events);
      hitBatsInRadius(roomState, b.x, b.y, 0.72, events);

      for (const enemy of roomState.enemies) {
        if (!enemy.alive || enemy.profile === 'bat_orbit' || b.hitIds.includes(enemy.id)) continue;
        const isLargeBoss =
          enemy.profile === 'golem_boss' ||
          enemy.profile === 'crimson_knight_boss' ||
          enemy.profile === 'moss_guardian_boss' ||
          enemy.profile === 'astral_archmage_boss' ||
          enemy.profile === 'serpent_moldorm_boss' ||
          enemy.profile === 'slime_king_boss' ||
          enemy.profile === 'astral_dragon_boss';
        if (Math.hypot(enemy.x - b.x, enemy.y - b.y) <= (isLargeBoss ? 1.05 : 0.72)) {
          b.hitIds.push(enemy.id);
          damageBoss(roomState, enemy, 0.5, b.x, b.y, 0.1, events);
          if (!isLargeBoss && enemy.alive) {
            enemy.stunTimer = Math.max(enemy.stunTimer || 0, 0.65);
            emitPopup(events, 'popup.stunned', enemy.x, enemy.y - 0.62, {}, '#9ee8ff');
          }
          if (!b.returning) b.returning = true;
        }
      }

      // Snag loose loot and carry it back to Hero
      for (const loot of roomState.loots) {
        if (Math.hypot(loot.x - b.x, loot.y - b.y) <= 0.75) {
          loot.x = b.x;
          loot.y = b.y;
          loot.fromX = b.x;
          loot.fromY = b.y;
          loot.age = Math.max(loot.age, 0.2);
        }
      }
    }
  }

  function stepEnemies(roomState, dt, events) {
    if (roomState.escaped) return;
    let batIdx = 0;

    for (const enemy of roomState.enemies) {
      if (!enemy.alive) continue;
      if (enemy.hurtTimer > 0) enemy.hurtTimer = Math.max(0, enemy.hurtTimer - dt);
      if (enemy.stunTimer > 0) {
        enemy.stunTimer = Math.max(0, enemy.stunTimer - dt);
        continue;
      }

      if (enemy.profile === 'bat_orbit') {
        const t = state.simTime * (enemy.speed || 1.7) + batIdx * 2.1;
        batIdx += 1;
        enemy.x = enemy.spawnX + Math.sin(t) * (enemy.rx || 1.0);
        enemy.y = enemy.spawnY + Math.sin(t * 2) * (enemy.ry || 0.5);
        enemy.vx = Math.cos(t) * (enemy.rx || 1.0);
        if (
          !state.hero.dash &&
          state.hero.hp > 0 &&
          Math.hypot(state.hero.x - enemy.x, state.hero.y - enemy.y) < 0.48
        ) {
          if (!tryShieldBlock(enemy.x, enemy.y, events)) {
            damageHero(
              enemy.damage ?? 0.5,
              state.hero.x - enemy.x,
              state.hero.y - enemy.y,
              Math.hypot(state.hero.x - enemy.x, state.hero.y - enemy.y),
              events
            );
          }
        }
        continue;
      }

      if (state.hero.hp <= 0) continue;

      const dx = state.hero.x - enemy.x;
      const dy = state.hero.y - enemy.y;
      const dist = Math.hypot(dx, dy);
      enemy.facing = dirFromVector(dx, dy, enemy.facing);

      if (enemy.profile === 'golem_boss') {
        if (!enemy.aggroed && dist <= 5.2) {
          enemy.aggroed = true;
        }
        if (!enemy.aggroed) continue;

        if (enemy.phase === 'chase') {
          if (dist <= enemy.attackRange + 0.002) {
            enemy.phase = 'windup';
            enemy.timer = enemy.windup;
            enemy.slamTarget = {x: enemy.x, y: enemy.y};
          } else if (dist > 0.0001) {
            const stepDist = Math.min(dt * enemy.speed, dist - enemy.attackRange);
            const stepX = (dx / dist) * stepDist;
            const stepY = (dy / dist) * stepDist;
            if (!isSolidForEnemy(roomState, enemy.x + stepX, enemy.y)) enemy.x += stepX;
            if (!isSolidForEnemy(roomState, enemy.x, enemy.y + stepY)) enemy.y += stepY;
          }
        } else {
          enemy.timer -= dt;
          if (enemy.timer <= 0) {
            if (enemy.phase === 'windup') {
              emitSfx(events, 'slam');
              emitVfx(events, 'vfx_rock_impact_01', enemy.x, enemy.y - 0.1, 124, 0.48, 4);
              emitVfx(events, 'vfx_ground_impact', enemy.x, enemy.y + 0.05, 142, 0.42, 0);
              emitShake(events, 7.2, 0.24);
              const slamDist = Math.hypot(state.hero.x - enemy.x, state.hero.y - enemy.y);
              if (slamDist <= enemy.slamRadius) {
                if (!tryShieldBlock(enemy.x, enemy.y, events)) {
                  damageHero(
                    enemy.damage ?? 1,
                    state.hero.x - enemy.x,
                    state.hero.y - enemy.y,
                    slamDist,
                    events
                  );
                }
              }
              enemy.slamTarget = null;
              enemy.phase = 'recover';
              enemy.timer = enemy.recovery;
            } else {
              enemy.phase = 'chase';
            }
          }
        }
        continue;
      }

      if (enemy.profile === 'slime_boss') {
        if (enemy.phase === 'chase') {
          if (dist <= enemy.attackRange + 0.002) {
            enemy.phase = 'windup';
            enemy.timer = enemy.windup;
          } else if (dist > 0.0001) {
            const stepDist = Math.min(dt * enemy.speed, dist - enemy.attackRange);
            const stepX = (dx / dist) * stepDist;
            const stepY = (dy / dist) * stepDist;
            if (!isSolidForEnemy(roomState, enemy.x + stepX, enemy.y, 0.2)) enemy.x += stepX;
            if (!isSolidForEnemy(roomState, enemy.x, enemy.y + stepY, 0.2)) enemy.y += stepY;
          }
        } else {
          enemy.timer -= dt;
          if (enemy.timer <= 0) {
            if (enemy.phase === 'windup') {
              if (dist <= enemy.attackRange + 0.13) {
                if (!tryShieldBlock(enemy.x, enemy.y, events)) {
                  damageHero(enemy.damage ?? 1, dx, dy, dist, events);
                }
              }
              enemy.phase = 'recover';
              enemy.timer = enemy.recovery;
            } else {
              enemy.phase = 'chase';
            }
          }
        }
        continue;
      }

      if (enemy.profile === 'boar_charge') {
        if (!enemy.aggroed && dist <= 5.0) enemy.aggroed = true;
        if (!enemy.aggroed) continue;

        if (enemy.phase === 'chase') {
          if (dist <= enemy.attackRange) {
            enemy.phase = 'windup';
            enemy.timer = enemy.windup;
            const norm = dist > 0.0001 ? dist : 1;
            enemy.chargeDx = dx / norm;
            enemy.chargeDy = dy / norm;
            enemy.vx = enemy.chargeDx;
            enemy.vy = enemy.chargeDy;
            enemy.facing = dirFromVector(enemy.chargeDx, enemy.chargeDy, enemy.facing);
          } else if (dist > 0.0001) {
            const stepDist = Math.min(dt * enemy.speed, dist - 0.4);
            const sx = (dx / dist) * stepDist;
            const sy = (dy / dist) * stepDist;
            enemy.vx = sx;
            enemy.vy = sy;
            enemy.facing = dirFromVector(sx, sy, enemy.facing);
            if (!isSolidForEnemy(roomState, enemy.x + sx, enemy.y, 0.22)) enemy.x += sx;
            if (!isSolidForEnemy(roomState, enemy.x, enemy.y + sy, 0.22)) enemy.y += sy;
          }
        } else if (enemy.phase === 'windup') {
          enemy.timer -= dt;
          if (enemy.timer <= 0) {
            enemy.phase = 'charge';
            enemy.timer = 0.42;
            emitVfx(events, 'vfx_dust', enemy.x, enemy.y - 0.05, 58, 0.3, 4);
          }
        } else if (enemy.phase === 'charge') {
          enemy.timer -= dt;
          const stepDist = dt * (enemy.chargeSpeed || 4.2);
          const nx = enemy.x + enemy.chargeDx * stepDist;
          const ny = enemy.y + enemy.chargeDy * stepDist;
          enemy.vx = enemy.chargeDx;
          enemy.vy = enemy.chargeDy;
          enemy.facing = dirFromVector(enemy.chargeDx, enemy.chargeDy, enemy.facing);
          if (isSolidForEnemy(roomState, nx, ny, 0.22)) {
            enemy.phase = 'recover';
            enemy.timer = enemy.recovery;
            emitVfx(events, 'vfx_dust', enemy.x, enemy.y - 0.05, 62, 0.3, 4);
          } else {
            enemy.x = nx;
            enemy.y = ny;
            const hitDist = Math.hypot(state.hero.x - enemy.x, state.hero.y - enemy.y);
            if (!state.hero.dash && hitDist <= 0.72) {
              if (tryShieldBlock(enemy.x, enemy.y, events)) {
                enemy.phase = 'recover';
                enemy.timer = 0.9;
              } else {
                damageHero(enemy.damage ?? 1, state.hero.x - enemy.x, state.hero.y - enemy.y, hitDist, events);
                enemy.phase = 'recover';
                enemy.timer = enemy.recovery;
              }
            } else if (enemy.timer <= 0) {
              enemy.phase = 'recover';
              enemy.timer = enemy.recovery;
            }
          }
        } else {
          enemy.timer -= dt;
          if (enemy.timer <= 0) enemy.phase = 'chase';
        }
        continue;
      }

      if (enemy.profile === 'goblin_patrol') {
        if (!enemy.aggroed && dist <= 4.5) {
          enemy.aggroed = true;
          enemy.phase = 'chase';
        }
        if (!enemy.aggroed) {
          const targetX = enemy.spawnX + Math.sin(state.simTime * 1.4) * 1.0;
          const stepX = clamp(targetX - enemy.x, -dt * enemy.speed * 0.65, dt * enemy.speed * 0.65);
          enemy.vx = stepX;
          enemy.facing = stepX < 0 ? 'west' : 'east';
          if (!isSolidForEnemy(roomState, enemy.x + stepX, enemy.y, 0.2)) enemy.x += stepX;
          continue;
        }
        if (enemy.phase === 'chase' || enemy.phase === 'patrol') {
          enemy.phase = 'chase';
          if (dist <= enemy.attackRange) {
            enemy.phase = 'windup';
            enemy.timer = enemy.windup;
            enemy.facing = dirFromVector(dx, dy, enemy.facing);
          } else if (dist > 0.0001) {
            const stepDist = Math.min(dt * enemy.speed, dist - enemy.attackRange * 0.85);
            const sx = (dx / dist) * stepDist;
            const sy = (dy / dist) * stepDist;
            enemy.vx = sx;
            enemy.vy = sy;
            enemy.facing = dirFromVector(sx, sy, enemy.facing);
            if (!isSolidForEnemy(roomState, enemy.x + sx, enemy.y, 0.2)) enemy.x += sx;
            if (!isSolidForEnemy(roomState, enemy.x, enemy.y + sy, 0.2)) enemy.y += sy;
          }
        } else {
          enemy.timer -= dt;
          if (enemy.timer <= 0) {
            if (enemy.phase === 'windup') {
              if (dist <= enemy.attackRange + 0.18) {
                if (!tryShieldBlock(enemy.x, enemy.y, events)) {
                  damageHero(enemy.damage ?? 0.5, dx, dy, dist, events);
                }
              }
              enemy.phase = 'recover';
              enemy.timer = enemy.recovery;
            } else {
              enemy.phase = 'chase';
            }
          }
        }
        continue;
      }

      if (enemy.profile === 'mushroom_hopper') {
        if (!enemy.aggroed && dist <= 4.5) enemy.aggroed = true;
        if (!enemy.aggroed) continue;
        if (enemy.phase === 'chase') {
          if (dist <= enemy.attackRange) {
            enemy.phase = 'windup';
            enemy.timer = enemy.windup;
          } else if (dist > 0.0001) {
            const stepDist = Math.min(dt * enemy.speed, dist - enemy.attackRange * 0.85);
            const sx = (dx / dist) * stepDist;
            const sy = (dy / dist) * stepDist;
            enemy.vx = sx;
            if (!isSolidForEnemy(roomState, enemy.x + sx, enemy.y, 0.18)) enemy.x += sx;
            if (!isSolidForEnemy(roomState, enemy.x, enemy.y + sy, 0.18)) enemy.y += sy;
          }
        } else {
          enemy.timer -= dt;
          if (enemy.timer <= 0) {
            if (enemy.phase === 'windup') {
              emitVfx(events, 'vfx_dust', enemy.x, enemy.y - 0.12, 108, 0.45, 10);
              const puffDist = Math.hypot(state.hero.x - enemy.x, state.hero.y - enemy.y);
              if (puffDist <= (enemy.slamRadius || 1.35)) {
                if (!tryShieldBlock(enemy.x, enemy.y, events)) {
                  damageHero(enemy.damage ?? 0.5, state.hero.x - enemy.x, state.hero.y - enemy.y, puffDist, events);
                }
              }
              enemy.phase = 'recover';
              enemy.timer = enemy.recovery;
            } else {
              enemy.phase = 'chase';
            }
          }
        }
        continue;
      }

      if (enemy.profile === 'skeleton_guard') {
        if (!enemy.aggroed && dist <= 4.8) enemy.aggroed = true;
        if (!enemy.aggroed) continue;
        if (enemy.phase === 'chase') {
          if (dist <= enemy.attackRange) {
            enemy.phase = 'windup';
            enemy.timer = enemy.windup;
            enemy.facing = dirFromVector(dx, dy, enemy.facing);
          } else if (dist > 0.0001) {
            const stepDist = Math.min(dt * enemy.speed, dist - enemy.attackRange * 0.85);
            const sx = (dx / dist) * stepDist;
            const sy = (dy / dist) * stepDist;
            enemy.vx = sx;
            enemy.vy = sy;
            enemy.facing = dirFromVector(sx, sy, enemy.facing);
            if (!isSolidForEnemy(roomState, enemy.x + sx, enemy.y, 0.2)) enemy.x += sx;
            if (!isSolidForEnemy(roomState, enemy.x, enemy.y + sy, 0.2)) enemy.y += sy;
          }
        } else {
          enemy.timer -= dt;
          if (enemy.timer <= 0) {
            if (enemy.phase === 'windup') {
              emitSfx(events, 'slash');
              if (dist <= enemy.attackRange + 0.2) {
                if (!tryShieldBlock(enemy.x, enemy.y, events)) {
                  damageHero(enemy.damage ?? 1, dx, dy, dist, events);
                }
              }
              enemy.phase = 'recover';
              enemy.timer = enemy.recovery;
            } else {
              enemy.phase = 'chase';
            }
          }
        }
        continue;
      }

      if (enemy.profile === 'crimson_knight_boss') {
        if (!enemy.aggroed && dist <= 5.5) enemy.aggroed = true;
        if (!enemy.aggroed) continue;
        if (enemy.phase === 'chase') {
          if (dist <= enemy.attackRange + 0.05) {
            enemy.facing = dirFromVector(dx, dy, enemy.facing);
            enemy.cycleCount = (enemy.cycleCount || 0) + 1;
            if (enemy.cycleCount % 2 === 1) {
              enemy.phase = 'guard';
              enemy.timer = 0.65;
            } else {
              enemy.phase = 'windup';
              enemy.timer = enemy.windup;
              enemy.slamTarget = {x: enemy.x, y: enemy.y};
            }
          } else if (dist > 0.0001) {
            const stepDist = Math.min(dt * enemy.speed, dist - enemy.attackRange);
            const sx = (dx / dist) * stepDist;
            const sy = (dy / dist) * stepDist;
            enemy.vx = sx;
            enemy.vy = sy;
            enemy.facing = dirFromVector(sx, sy, enemy.facing);
            if (!isSolidForEnemy(roomState, enemy.x + sx, enemy.y, 0.26)) enemy.x += sx;
            if (!isSolidForEnemy(roomState, enemy.x, enemy.y + sy, 0.26)) enemy.y += sy;
          }
        } else {
          enemy.timer -= dt;
          if (enemy.timer <= 0) {
            if (enemy.phase === 'guard') {
              enemy.phase = 'windup';
              enemy.timer = enemy.windup;
              enemy.slamTarget = {x: enemy.x, y: enemy.y};
            } else if (enemy.phase === 'windup') {
              emitSfx(events, 'slam');
              emitVfx(events, 'vfx_spin_ring', enemy.x, enemy.y - 0.28, 176, 0.4, 0);
              emitShake(events, 6.8, 0.22);
              const cleaveDist = Math.hypot(state.hero.x - enemy.x, state.hero.y - enemy.y);
              if (cleaveDist <= (enemy.slamRadius || 1.75)) {
                if (!tryShieldBlock(enemy.x, enemy.y, events)) {
                  damageHero(enemy.damage ?? 1, state.hero.x - enemy.x, state.hero.y - enemy.y, cleaveDist, events);
                }
              }
              enemy.slamTarget = null;
              enemy.phase = 'recover';
              enemy.timer = enemy.recovery;
            } else {
              enemy.phase = 'chase';
            }
          }
        }
        continue;
      }

      if (enemy.profile === 'arcane_mage') {
        if (!enemy.aggroed && dist <= 6.2) enemy.aggroed = true;
        if (!enemy.aggroed) continue;
        const preferredMin = 2.6;
        const preferredMax = enemy.attackRange || 4.4;
        if (enemy.phase === 'chase') {
          if (dist >= preferredMin && dist <= preferredMax) {
            enemy.phase = 'windup';
            enemy.timer = enemy.windup || 0.48;
            enemy.vx = 0;
            enemy.vy = 0;
          } else if (dist > 0.0001) {
            const dirSign = dist < preferredMin ? -1 : 1;
            const stepDist = dt * enemy.speed;
            const sx = (dx / dist) * stepDist * dirSign;
            const sy = (dy / dist) * stepDist * dirSign;
            enemy.vx = sx;
            enemy.vy = sy;
            if (!isSolidForEnemy(roomState, enemy.x + sx, enemy.y, 0.22)) enemy.x += sx;
            if (!isSolidForEnemy(roomState, enemy.x, enemy.y + sy, 0.22)) enemy.y += sy;
            // If cornered while retreating, fire anyway
            if (dirSign < 0 && isSolidForEnemy(roomState, enemy.x + sx, enemy.y + sy, 0.22)) {
              enemy.phase = 'windup';
              enemy.timer = enemy.windup || 0.48;
            }
          }
        } else {
          enemy.timer -= dt;
          if (enemy.timer <= 0) {
            if (enemy.phase === 'windup') {
              const norm = dist > 0.0001 ? dist : 1;
              const ox = dx / norm;
              const oy = dy / norm;
              roomState.enemyProjectiles.push({
                id: `${roomState.id}:orb:${state.nextSeq++}`,
                assetId: 'vfx_arcane_orb',
                x: enemy.x + ox * 0.42,
                y: enemy.y + oy * 0.42,
                dx: ox,
                dy: oy,
                speed: enemy.projectileSpeed || 4.4,
                damage: enemy.damage ?? 0.5,
                age: 0,
                maxAge: 2.4,
              });
              emitSfx(events, 'mage_cast');
              enemy.phase = 'recover';
              enemy.timer = enemy.recovery || 1.15;
            } else {
              enemy.phase = 'chase';
            }
          }
        }
        continue;
      }

      if (enemy.profile === 'moss_guardian_boss') {
        if (!enemy.aggroed && dist <= 3.4) enemy.aggroed = true;
        if (!enemy.aggroed) continue;
        if (enemy.phase === 'chase') {
          if (dist <= enemy.attackRange + 0.05) {
            enemy.facing = dirFromVector(dx, dy, enemy.facing);
            enemy.phase = 'windup';
            enemy.timer = enemy.windup || 0.6;
            enemy.cycleCount = (enemy.cycleCount || 0) + 1;
            enemy.slamTarget = {x: enemy.x, y: enemy.y};
          } else if (dist > 0.0001) {
            const stepDist = Math.min(dt * enemy.speed, dist - enemy.attackRange);
            const sx = (dx / dist) * stepDist;
            const sy = (dy / dist) * stepDist;
            enemy.vx = sx;
            enemy.vy = sy;
            if (!isSolidForEnemy(roomState, enemy.x + sx, enemy.y, 0.26)) enemy.x += sx;
            if (!isSolidForEnemy(roomState, enemy.x, enemy.y + sy, 0.26)) enemy.y += sy;
          }
        } else {
          enemy.timer -= dt;
          if (enemy.timer <= 0) {
            if (enemy.phase === 'windup') {
              if ((enemy.cycleCount || 1) % 2 === 1) {
                emitSfx(events, 'slam');
                emitVfx(events, 'vfx_leaves', enemy.x, enemy.y - 0.12, 128, 0.48, 8);
                emitVfx(events, 'vfx_ground_impact', enemy.x, enemy.y + 0.05, 148, 0.42, 0);
                emitShake(events, 7.0, 0.24);
                const slamDist = Math.hypot(state.hero.x - enemy.x, state.hero.y - enemy.y);
                if (slamDist <= (enemy.slamRadius || 1.65)) {
                  if (!tryShieldBlock(enemy.x, enemy.y, events)) {
                    damageHero(enemy.damage ?? 1, state.hero.x - enemy.x, state.hero.y - enemy.y, slamDist, events);
                  }
                }
              } else {
                const baseAngle = Math.atan2(dy, dx);
                for (const offset of [-0.32, 0, 0.32]) {
                  const ang = baseAngle + offset;
                  const ox = Math.cos(ang);
                  const oy = Math.sin(ang);
                  roomState.enemyProjectiles.push({
                    id: `${roomState.id}:moss_orb:${state.nextSeq++}`,
                    assetId: 'vfx_arcane_orb',
                    x: enemy.x + ox * 0.55,
                    y: enemy.y + oy * 0.55,
                    dx: ox,
                    dy: oy,
                    speed: enemy.projectileSpeed || 4.1,
                    damage: 0.5,
                    age: 0,
                    maxAge: 2.3,
                  });
                }
                emitSfx(events, 'mage_cast');
                emitShake(events, 4.2, 0.16);
              }
              enemy.slamTarget = null;
              enemy.phase = 'recover';
              enemy.timer = enemy.recovery || 0.85;
            } else {
              enemy.phase = 'chase';
            }
          }
        }
        continue;
      }

      if (enemy.profile === 'astral_archmage_boss') {
        if (!enemy.aggroed && dist <= 4.2) {
          enemy.aggroed = true;
          emitSfx(events, 'sting_boss_intro');
        }
        if (!enemy.aggroed) continue;
        if (enemy.phase === 'chase') {
          const desiredRange = enemy.attackRange || 3.6;
          if (dist <= desiredRange + 0.25) {
            enemy.facing = dirFromVector(dx, dy, enemy.facing);
            enemy.cycleCount = (enemy.cycleCount || 0) + 1;
            if (enemy.cycleCount % 3 === 0) {
              enemy.phase = 'ward';
              enemy.timer = 0.85;
              emitSfx(events, 'block');
            } else {
              enemy.phase = 'windup';
              enemy.timer = enemy.windup || 0.58;
            }
          } else if (dist > 0.0001) {
            const stepDist = Math.min(dt * enemy.speed, dist - desiredRange * 0.75);
            const sx = (dx / dist) * stepDist;
            const sy = (dy / dist) * stepDist;
            enemy.vx = sx;
            enemy.vy = sy;
            if (!isSolidForEnemy(roomState, enemy.x + sx, enemy.y, 0.24)) enemy.x += sx;
            if (!isSolidForEnemy(roomState, enemy.x, enemy.y + sy, 0.24)) enemy.y += sy;
          }
        } else {
          enemy.timer -= dt;
          if (enemy.timer <= 0) {
            if (enemy.phase === 'windup') {
              const baseAngle = Math.atan2(dy, dx);
              const offsets = (enemy.cycleCount || 1) % 2 === 1 ? [-0.42, -0.21, 0, 0.21, 0.42] : [-0.28, 0, 0.28];
              for (const offset of offsets) {
                const ang = baseAngle + offset;
                const ox = Math.cos(ang);
                const oy = Math.sin(ang);
                roomState.enemyProjectiles.push({
                  id: `${roomState.id}:astral_orb:${state.nextSeq++}`,
                  assetId: 'vfx_arcane_orb',
                  x: enemy.x + ox * 0.55,
                  y: enemy.y + oy * 0.55,
                  dx: ox,
                  dy: oy,
                  speed: enemy.projectileSpeed || 4.4,
                  damage: 0.5,
                  age: 0,
                  maxAge: 2.5,
                });
              }
              emitSfx(events, 'mage_cast');
              emitVfx(events, 'vfx_star_sparks_01', enemy.x, enemy.y - 0.35, 112, 0.42, 10);
              emitShake(events, 4.4, 0.16);
              enemy.phase = 'recover';
              enemy.timer = enemy.recovery || 0.85;
            } else {
              enemy.phase = 'chase';
            }
          }
        }
        continue;
      }

      if (enemy.profile === 'serpent_moldorm_boss') {
        if (!enemy.aggroed && dist <= 3.6) {
          enemy.aggroed = true;
          emitSfx(events, 'sting_boss_intro');
        }
        if (!enemy.aggroed) continue;
        if (enemy.phase === 'chase') {
          if (dist <= (enemy.attackRange || 2.35)) {
            const norm = dist > 0.0001 ? dist : 1;
            enemy.lungeDir = [dx / norm, dy / norm];
            enemy.facing = dirFromVector(dx, dy, enemy.facing);
            enemy.phase = 'windup';
            enemy.timer = enemy.windup || 0.48;
          } else if (dist > 0.0001) {
            const ux = dx / dist;
            const uy = dy / dist;
            const weave = Math.sin((state.simTime || 0) * 5.2) * 0.45;
            const mx = ux - uy * weave;
            const my = uy + ux * weave;
            const mn = Math.hypot(mx, my) || 1;
            const stepDist = Math.min(dt * (enemy.speed || 1.95), dist);
            const sx = (mx / mn) * stepDist;
            const sy = (my / mn) * stepDist;
            enemy.vx = sx;
            enemy.vy = sy;
            enemy.facing = dirFromVector(sx, sy, enemy.facing);
            if (!isSolidForEnemy(roomState, enemy.x + sx, enemy.y, 0.24)) enemy.x += sx;
            if (!isSolidForEnemy(roomState, enemy.x, enemy.y + sy, 0.24)) enemy.y += sy;
            advanceSerpentSegments(enemy);
          }
        } else if (enemy.phase === 'windup') {
          enemy.timer -= dt;
          if (enemy.timer <= 0) {
            enemy.phase = 'lunge';
            enemy.timer = 0.36;
            emitSfx(events, 'slash');
          }
        } else if (enemy.phase === 'lunge') {
          enemy.timer -= dt;
          const [ldx, ldy] = enemy.lungeDir || [1, 0];
          const stepDist = dt * (enemy.lungeSpeed || 4.6);
          const nx = enemy.x + ldx * stepDist;
          const ny = enemy.y + ldy * stepDist;
          enemy.vx = ldx;
          enemy.vy = ldy;
          enemy.facing = dirFromVector(ldx, ldy, enemy.facing);
          if (!isSolidForEnemy(roomState, nx, enemy.y, 0.24)) enemy.x = nx;
          if (!isSolidForEnemy(roomState, enemy.x, ny, 0.24)) enemy.y = ny;
          advanceSerpentSegments(enemy);
          const hitDist = Math.hypot(state.hero.x - enemy.x, state.hero.y - enemy.y);
          if (!state.hero.dash && hitDist <= 0.88) {
            if (tryShieldBlock(enemy.x, enemy.y, events)) {
              enemy.phase = 'recover';
              enemy.timer = enemy.recovery || 0.72;
            } else {
              damageHero(enemy.damage ?? 1, state.hero.x - enemy.x, state.hero.y - enemy.y, hitDist, events);
              enemy.phase = 'recover';
              enemy.timer = enemy.recovery || 0.72;
            }
          } else if (enemy.timer <= 0) {
            enemy.phase = 'recover';
            enemy.timer = enemy.recovery || 0.72;
          }
        } else {
          enemy.timer -= dt;
          if (enemy.timer <= 0) {
            enemy.phase = 'chase';
          }
        }
        continue;
      }

      if (enemy.profile === 'slime_king_boss') {
        if (!enemy.aggroed && dist <= 4.0) {
          enemy.aggroed = true;
          emitSfx(events, 'sting_boss_intro');
        }
        if (!enemy.aggroed) continue;
        if (enemy.phase === 'chase') {
          if (dist <= (enemy.attackRange || 2.8)) {
            const norm = dist > 0.0001 ? dist : 1;
            enemy.lungeDir = [dx / norm, dy / norm];
            enemy.facing = dirFromVector(dx, dy, enemy.facing);
            enemy.slamTarget = {x: state.hero.x, y: state.hero.y};
            enemy.phase = 'windup';
            enemy.timer = enemy.windup || 0.55;
          } else if (dist > 0.0001) {
            const stepDist = Math.min(dt * (enemy.speed || 1.45), dist);
            const sx = (dx / dist) * stepDist;
            const sy = (dy / dist) * stepDist;
            enemy.vx = sx;
            enemy.vy = sy;
            enemy.facing = dirFromVector(sx, sy, enemy.facing);
            if (!isSolidForEnemy(roomState, enemy.x + sx, enemy.y, 0.28)) enemy.x += sx;
            if (!isSolidForEnemy(roomState, enemy.x, enemy.y + sy, 0.28)) enemy.y += sy;
          }
        } else if (enemy.phase === 'windup') {
          enemy.timer -= dt;
          if (enemy.timer <= 0) {
            enemy.phase = 'leap';
            enemy.timer = 0.38;
            emitSfx(events, 'jump');
          }
        } else if (enemy.phase === 'leap') {
          enemy.timer -= dt;
          const [ldx, ldy] = enemy.lungeDir || [1, 0];
          const leapStep = dt * 4.2;
          const nx = enemy.x + ldx * leapStep;
          const ny = enemy.y + ldy * leapStep;
          if (!isSolidForEnemy(roomState, nx, enemy.y, 0.28)) enemy.x = nx;
          if (!isSolidForEnemy(roomState, enemy.x, ny, 0.28)) enemy.y = ny;
          if (enemy.timer <= 0) {
            const slamRad = enemy.slamRadius || 1.85;
            emitSfx(events, 'boss_roar');
            emitSfx(events, 'slam');
            emitVfx(events, 'vfx_water_splash', enemy.x, enemy.y - 0.1, 134, 0.44, 8);
            emitShake(events, 5.8, 0.2);
            const hitDist = Math.hypot(state.hero.x - enemy.x, state.hero.y - enemy.y);
            if (!state.hero.dash && !state.hero.jump && hitDist <= slamRad) {
              if (!tryShieldBlock(enemy.x, enemy.y, events)) {
                damageHero(enemy.damage ?? 1, state.hero.x - enemy.x, state.hero.y - enemy.y, hitDist, events);
              }
            }
            if (enemy.hp <= Math.ceil((enemy.maxHp || 6) / 2)) {
              for (const ang of [0, Math.PI * 0.5, Math.PI, Math.PI * 1.5]) {
                const ox = Math.cos(ang);
                const oy = Math.sin(ang);
                roomState.enemyProjectiles.push({
                  id: `${roomState.id}:slime_drop:${state.nextSeq++}`,
                  assetId: 'vfx_arcane_orb',
                  x: enemy.x + ox * 0.5,
                  y: enemy.y + oy * 0.5,
                  dx: ox,
                  dy: oy,
                  speed: 3.8,
                  damage: 0.5,
                  age: 0,
                  maxAge: 1.8,
                });
              }
            }
            enemy.slamTarget = null;
            enemy.phase = 'slam';
            enemy.timer = enemy.recovery || 0.8;
          }
        } else {
          enemy.timer -= dt;
          if (enemy.timer <= 0) {
            enemy.phase = 'chase';
          }
        }
        continue;
      }

      if (enemy.profile === 'astral_dragon_boss') {
        if (!enemy.aggroed && dist <= 4.4) {
          enemy.aggroed = true;
          emitSfx(events, 'sting_boss_intro');
        }
        if (!enemy.aggroed) continue;
        if (enemy.phase === 'chase') {
          const desiredRange = enemy.attackRange || 3.8;
          if (dist <= desiredRange) {
            enemy.facing = dirFromVector(dx, dy, enemy.facing);
            enemy.cycleCount = (enemy.cycleCount || 0) + 1;
            enemy.phase = 'windup';
            enemy.timer = enemy.windup || 0.56;
          } else if (dist > 0.0001) {
            const stepDist = Math.min(dt * (enemy.speed || 1.6), dist - desiredRange * 0.65);
            const sx = (dx / dist) * stepDist;
            const sy = (dy / dist) * stepDist;
            enemy.vx = sx;
            enemy.vy = sy;
            enemy.facing = dirFromVector(sx, sy, enemy.facing);
            if (!isSolidForEnemy(roomState, enemy.x + sx, enemy.y, 0.28)) enemy.x += sx;
            if (!isSolidForEnemy(roomState, enemy.x, enemy.y + sy, 0.28)) enemy.y += sy;
          }
        } else if (enemy.phase === 'windup') {
          enemy.timer -= dt;
          if (enemy.timer <= 0) {
            const closeSweep = dist <= 2.15 || (enemy.cycleCount || 1) % 3 === 0;
            if (closeSweep) {
              emitSfx(events, 'boss_roar');
              emitSfx(events, 'slash');
              emitVfx(events, 'vfx_star_sparks_01', enemy.x, enemy.y - 0.2, 136, 0.42, 10);
              emitShake(events, 5.2, 0.18);
              if (!state.hero.dash && dist <= 2.25) {
                if (!tryShieldBlock(enemy.x, enemy.y, events)) {
                  damageHero(enemy.damage ?? 1, dx, dy, dist, events);
                }
              }
              enemy.phase = 'sweep';
              enemy.timer = enemy.recovery || 0.82;
            } else {
              const baseAngle = Math.atan2(dy, dx);
              for (const offset of [-0.3, 0, 0.3]) {
                const ang = baseAngle + offset;
                const ox = Math.cos(ang);
                const oy = Math.sin(ang);
                roomState.enemyProjectiles.push({
                  id: `${roomState.id}:dragon_starfire:${state.nextSeq++}`,
                  assetId: 'vfx_arcane_orb',
                  x: enemy.x + ox * 0.6,
                  y: enemy.y + oy * 0.6,
                  dx: ox,
                  dy: oy,
                  speed: enemy.projectileSpeed || 5.0,
                  damage: 0.5,
                  age: 0,
                  maxAge: 2.6,
                });
              }
              emitSfx(events, 'boss_roar');
              emitSfx(events, 'mage_cast');
              emitVfx(events, 'vfx_star_sparks_01', enemy.x, enemy.y - 0.3, 124, 0.44, 12);
              emitShake(events, 4.8, 0.16);
              enemy.phase = 'breath';
              enemy.timer = enemy.recovery || 0.82;
            }
          }
        } else {
          enemy.timer -= dt;
          if (enemy.timer <= 0) {
            enemy.phase = 'chase';
          }
        }
        continue;
      }

      if (enemy.profile === 'mimic_ambush') {
        if (!enemy.aggroed) {
          if (dist <= 2.1) {
            enemy.aggroed = true;
            enemy.phase = 'chase';
            emitSfx(events, 'mimic_chomp');
            emitPopup(events, 'popup.ambush', enemy.x, enemy.y - 0.6, {}, '#ffd07a');
            emitShake(events, 3.0, 0.1);
          } else {
            continue;
          }
        }
        if (enemy.phase === 'chase' || enemy.phase === 'disguise') {
          enemy.phase = 'chase';
          if (dist <= enemy.attackRange) {
            enemy.phase = 'windup';
            enemy.timer = enemy.windup || 0.28;
          } else if (dist > 0.0001) {
            const stepDist = Math.min(dt * enemy.speed, dist - enemy.attackRange * 0.8);
            const sx = (dx / dist) * stepDist;
            const sy = (dy / dist) * stepDist;
            enemy.vx = sx;
            enemy.vy = sy;
            if (!isSolidForEnemy(roomState, enemy.x + sx, enemy.y, 0.2)) enemy.x += sx;
            if (!isSolidForEnemy(roomState, enemy.x, enemy.y + sy, 0.2)) enemy.y += sy;
          }
        } else {
          enemy.timer -= dt;
          if (enemy.timer <= 0) {
            if (enemy.phase === 'windup') {
              emitSfx(events, 'mimic_chomp');
              if (dist <= enemy.attackRange + 0.22) {
                if (!tryShieldBlock(enemy.x, enemy.y, events)) {
                  damageHero(enemy.damage ?? 1, dx, dy, dist, events);
                }
              }
              enemy.phase = 'recover';
              enemy.timer = enemy.recovery || 0.55;
            } else {
              enemy.phase = 'chase';
            }
          }
        }
        continue;
      }
    }
  }

  function stepEnemyProjectiles(roomState, dt, events) {
    const spec = worldSpec.rooms[roomState.id];
    const jumpZ = state.hero.jump
      ? Math.sin(Math.PI * clamp(state.hero.jump.elapsed / state.hero.jump.duration, 0, 1))
      : 0;
    for (let i = roomState.enemyProjectiles.length - 1; i >= 0; i--) {
      const p = roomState.enemyProjectiles[i];
      p.age += dt;
      p.x += p.dx * p.speed * dt;
      p.y += p.dy * p.speed * dt;
      if (
        p.age >= p.maxAge ||
        !inRoomCell(spec, Math.floor(p.x), Math.floor(p.y)) ||
        isObstacleCell(roomState, Math.floor(p.x), Math.floor(p.y))
      ) {
        if (p.age < p.maxAge) {
          emitVfx(events, 'vfx_sparks', p.x - p.dx * 0.14, p.y - p.dy * 0.14, 46, 0.24, 6);
        }
        roomState.enemyProjectiles.splice(i, 1);
        continue;
      }
      // Sword slash or spin attack deflects arcane orb harmlessly
      const distHero = Math.hypot(state.hero.x - p.x, state.hero.y - p.y);
      if ((state.hero.attack || state.hero.spinAttack) && distHero <= 1.25) {
        emitSfx(events, 'block');
        emitVfx(events, 'vfx_sparks', p.x, p.y - 0.2, 62, 0.28, 10);
        emitPopup(events, 'popup.blocked', p.x, p.y - 0.5, {}, '#9ee8ff');
        roomState.enemyProjectiles.splice(i, 1);
        continue;
      }
      if (!state.hero.dash && jumpZ < 0.45 && state.hero.hp > 0 && distHero <= 0.48) {
        if (!tryShieldBlock(p.x, p.y, events)) {
          damageHero(p.damage ?? 0.5, state.hero.x - p.x, state.hero.y - p.y, distHero, events);
        }
        emitVfx(events, 'vfx_sparks', p.x, p.y - 0.2, 54, 0.26, 8);
        roomState.enemyProjectiles.splice(i, 1);
      }
    }
  }

  function stepNpcs(roomState, dt) {
    if (!roomState.npcs || roomState.npcs.length === 0) return;
    for (const npc of roomState.npcs) {
      if (!Array.isArray(npc.waypoints) || npc.waypoints.length < 2) {
        npc.moving = false;
        continue;
      }
      if (state.run.dialog && state.run.dialog.npcId === npc.id) {
        npc.moving = false;
        npc.facing = dirFromVector(state.hero.x - npc.x, state.hero.y - npc.y, npc.facing || 'south');
        continue;
      }
      const hdx = state.hero.x - npc.x;
      const hdy = state.hero.y - npc.y;
      if (Math.hypot(hdx, hdy) <= 0.62) {
        npc.moving = false;
        npc.facing = dirFromVector(hdx, hdy, npc.facing || 'south');
        continue;
      }
      if (npc.pauseTimer > 0) {
        npc.pauseTimer = Math.max(0, npc.pauseTimer - dt);
        npc.moving = false;
        continue;
      }
      const target = npc.waypoints[npc.waypointIdx % npc.waypoints.length];
      const tx = Array.isArray(target) ? target[0] : target.x;
      const ty = Array.isArray(target) ? target[1] : target.y;
      const dx = tx - npc.x;
      const dy = ty - npc.y;
      const dist = Math.hypot(dx, dy);
      const stepLen = (npc.speed ?? 1.2) * dt;
      if (dist <= Math.max(0.03, stepLen)) {
        npc.x = tx;
        npc.y = ty;
        npc.waypointIdx = (npc.waypointIdx + 1) % npc.waypoints.length;
        npc.pauseTimer = npc.pauseDuration ?? 1.1;
        npc.moving = false;
      } else if (stepLen > 0) {
        const nx = npc.x + (dx / dist) * stepLen;
        const ny = npc.y + (dy / dist) * stepLen;
        if (isSolid(roomState, nx, ny)) {
          npc.waypointIdx = (npc.waypointIdx + 1) % npc.waypoints.length;
          npc.pauseTimer = npc.pauseDuration ?? 1.1;
          npc.moving = false;
        } else {
          npc.x = nx;
          npc.y = ny;
          npc.facing = dirFromVector(dx, dy, npc.facing || 'south');
          npc.moving = true;
        }
      } else {
        npc.moving = false;
      }
    }
  }

  function stepSpikeTraps(roomState, dt, events) {
    if (state.latches.spikeInvuln > 0) {
      state.latches.spikeInvuln = Math.max(0, state.latches.spikeInvuln - dt);
    }
    for (const st of roomState.spikeTraps) {
      const phase = state.simTime % (st.period || 2.4);
      st.active = phase < (st.activeWindow || 1.1);
      if (
        st.active &&
        state.latches.spikeInvuln <= 0 &&
        !state.hero.dash &&
        !state.hero.jump &&
        state.hero.hp > 0 &&
        Math.hypot(state.hero.x - st.x, state.hero.y - st.y) <= (st.hitRadius || 0.44)
      ) {
        const dmg = st.damage || 0.5;
        state.latches.spikeInvuln = 0.9;
        damageHero(dmg, 0, 0, 0, events, {setHurtState: false});
      }
    }
  }

  function stepCrackedFloors(roomState, dt, events) {
    const heroAirborne = Boolean(state.hero.dash || state.hero.jump || roomState.pushing);
    for (const cf of roomState.crackedFloors || []) {
      if (cf.state === 'collapsed') continue;
      const inside =
        !heroAirborne &&
        state.hero.hp > 0 &&
        state.hero.x > cf.x + 0.08 &&
        state.hero.x < cf.x + cf.width - 0.08 &&
        state.hero.y > cf.y + 0.08 &&
        state.hero.y < cf.y + cf.height - 0.08;
      if (cf.state === 'intact') {
        if (inside) {
          cf.state = 'crumbling';
          cf.timer = cf.crumbleDuration;
          cf.heroInside = true;
          emitSfx(events, 'floor_crumble');
          emitShake(events, 1.8, 0.08);
        }
      } else if (cf.state === 'crumbling') {
        cf.timer -= dt;
        if ((!inside && cf.heroInside) || cf.timer <= 0) {
          cf.state = 'collapsed';
          cf.heroInside = false;
          emitVfx(events, 'vfx_dust', cf.x + cf.width * 0.5, cf.y + cf.height * 0.5, 68, 0.36, 4);
          emitSfx(events, 'floor_crumble');
        }
      }
    }
  }

  function stepTimedSwitches(roomState, dt, events) {
    for (const ts of roomState.timedSwitches || []) {
      const heroOn =
        state.hero.hp > 0 &&
        !state.hero.jump &&
        Math.hypot(state.hero.x - ts.x, state.hero.y - ts.y) <= 0.48;
      const crateOn =
        Boolean(roomState.crate && !roomState.pushing) &&
        Math.hypot(roomState.crate.x + 0.5 - ts.x, roomState.crate.y + 0.5 - ts.y) <= 0.55;
      const blockOn = (roomState.pushBlocks || []).some(
        blk => Math.hypot(blk.x + 0.5 - ts.x, blk.y + 0.5 - ts.y) <= 0.55
      );
      if (crateOn || blockOn) {
        ts.weighted = true;
        activateTimedSwitch(roomState, ts, events);
      } else if (heroOn) {
        ts.weighted = false;
        activateTimedSwitch(roomState, ts, events);
      } else {
        ts.weighted = false;
        if (ts.timer > 0) {
          ts.timer = Math.max(0, ts.timer - dt);
          ts.active = ts.timer > 0;
        }
      }
    }
  }

  function stepPits(roomState, events) {
    if (state.hero.hp <= 0 || state.hero.dash || state.hero.jump || roomState.pushing) return;
    if (isOnBridge(roomState, state.hero.x, state.hero.y)) return;
    const spec = worldSpec.rooms[roomState.id];
    const hazards = [...(roomState.pits || [])];
    for (const cf of roomState.crackedFloors || []) {
      if (cf.state === 'collapsed') hazards.push(cf);
    }
    for (const pit of hazards) {
      if (
        state.hero.x > pit.x + 0.12 &&
        state.hero.x < pit.x + pit.width - 0.12 &&
        state.hero.y > pit.y + 0.12 &&
        state.hero.y < pit.y + pit.height - 0.12
      ) {
        emitSfx(events, 'pit');
        emitVfx(events, 'vfx_dust', state.hero.x, state.hero.y, 58, 0.34, 0);
        const respawn = pit.respawn || spec.spawn;
        state.hero.x = respawn[0];
        state.hero.y = respawn[1];
        damageHero(pit.damage ?? 0.5, 0, 0, 0, events, {setHurtState: false});
        return;
      }
    }
  }

  function stepLoots(roomState, dt, events) {
    const pickupDelay = combatRules.lootPickupDelay ?? 0.18;
    const pickupRadius = combatRules.lootPickupRadius ?? 0.65;
    for (let i = roomState.loots.length - 1; i >= 0; i--) {
      const item = roomState.loots[i];
      item.age += dt;
      if (item.age >= pickupDelay && Math.hypot(state.hero.x - item.x, state.hero.y - item.y) <= pickupRadius) {
        if (item.assetId === 'item_heart_container') {
          state.hero.maxHp = Math.min(6, (state.hero.maxHp || 3) + 1);
          state.hero.hp = state.hero.maxHp;
          emitVfx(events, 'vfx_star_sparks_01', item.x, item.y - 0.22, 84, 0.42, 16);
          emitPopup(events, 'popup.heal', item.x, item.y - 0.42, {amount: 1}, '#ff84a0');
          emitSfx(events, 'sting_item_fanfare');
        } else {
          state.run.gems += item.value;
          emitVfx(events, 'vfx_sparks', item.x, item.y - 0.22, 62, 0.36, 16);
          emitPopup(
            events,
            'popup.gem',
            item.x,
            item.y - 0.42,
            {amount: item.value, assetId: item.assetId},
            item.assetId === 'loot_gem_blue' ? '#7ee2ff' : item.assetId === 'loot_coin' ? '#ffe480' : '#8cf5a8'
          );
          emitSfx(events, 'gem');
        }
        roomState.loots.splice(i, 1);
      }
    }
  }

  function stepSub(dt, moveVec, chargeHold, shieldHold, events) {
    const roomState = activeRoom();
    state.simTime += dt;

    if (state.run.runStarted && !state.run.cleared) {
      state.run.runTime += dt;
    }

    if (state.hero.hurtTimer > 0) state.hero.hurtTimer = Math.max(0, state.hero.hurtTimer - dt);
    if (state.hero.invulnTimer > 0) state.hero.invulnTimer = Math.max(0, state.hero.invulnTimer - dt);
    if (state.hero.dashCooldown > 0) state.hero.dashCooldown = Math.max(0, state.hero.dashCooldown - dt);
    if (state.hero.jumpCooldown > 0) state.hero.jumpCooldown = Math.max(0, state.hero.jumpCooldown - dt);
    if (state.hero.bowTimer > 0) state.hero.bowTimer = Math.max(0, state.hero.bowTimer - dt);
    if (state.hero.itemGet) {
      state.hero.itemGet.elapsed += dt;
      state.hero.itemGet.timer -= dt;
      if (
        state.hero.itemGet.timer <= 0 ||
        (state.hero.itemGet.elapsed >= 0.12 && ((moveVec?.x || 0) !== 0 || (moveVec?.y || 0) !== 0))
      ) {
        state.hero.itemGet = null;
      }
    }
    if (state.hero.blockCooldown > 0) state.hero.blockCooldown = Math.max(0, state.hero.blockCooldown - dt);
    if (state.hero.jump) {
      const jp = state.hero.jump;
      jp.elapsed += dt;
      if (jp.ledgeHop) {
        const u = clamp(jp.elapsed / jp.duration, 0, 1);
        state.hero.x = jp.startX + (jp.endX - jp.startX) * u;
        state.hero.y = jp.startY + (jp.endY - jp.startY) * u;
      }
      if (jp.elapsed >= jp.duration) {
        if (jp.ledgeHop) {
          state.hero.x = jp.endX;
          state.hero.y = jp.endY;
          emitVfx(events, 'vfx_dust', state.hero.x, state.hero.y - 0.04, 54, 0.3, 4);
        }
        state.hero.jump = null;
      }
    }
    for (const sw of roomState.crystalSwitches) {
      if (sw.cooldown > 0) sw.cooldown = Math.max(0, sw.cooldown - dt);
    }
    if (state.run.comboTimer > 0) {
      state.run.comboTimer = Math.max(0, state.run.comboTimer - dt);
      if (state.run.comboTimer === 0) state.run.comboCount = 0;
    }

    state.hero.shielding = Boolean(
      shieldHold &&
      !roomState.pushing &&
      !roomState.escaped &&
      state.hero.hp > 0 &&
      state.hero.hurtTimer <= 0 &&
      !state.hero.attack &&
      !state.hero.spinAttack &&
      !state.hero.dash &&
      !state.hero.jump &&
      !state.hero.carrying
    );

    if (chargeHold && !roomState.pushing && !roomState.escaped && !state.hero.carrying && state.hero.hurtTimer === 0 && state.hero.hp > 0) {
      state.hero.chargeTime += dt;
      const minCharge = abilityRules.spinCharge ?? 0.45;
      if (!state.hero.chargeChimed && state.hero.chargeTime >= minCharge) {
        state.hero.chargeChimed = true;
        emitSfx(events, 'charge_ready');
      }
    }

    const pushed = stepPush(roomState, dt, events);
    stepBlockPush(roomState, dt);
    stepAttack(roomState, dt, events);
    stepSpinAttack(roomState, dt, events);
    stepBombs(dt, events);
    stepArrows(roomState, dt, events);
    stepBoomerangs(roomState, dt, events);
    stepThrownProps(roomState, dt, events);
    stepEnemies(roomState, dt, events);
    stepEnemyProjectiles(roomState, dt, events);
    stepNpcs(roomState, dt);
    stepSpikeTraps(roomState, dt, events);
    stepCrackedFloors(roomState, dt, events);
    stepTimedSwitches(roomState, dt, events);
    stepPits(roomState, events);
    checkPotionPickup(roomState, events);
    stepLoots(roomState, dt, events);

    const plateTarget = isPlateDown(roomState) ? 1 : 0;
    roomState.plateBlend +=
      Math.sign(plateTarget - roomState.plateBlend) *
      Math.min(Math.abs(plateTarget - roomState.plateBlend), dt / 0.12);

    const mx = moveVec?.x || 0;
    const my = moveVec?.y || 0;
    if (my >= 0) state.latches.northGateLatch = false;

    const actionLocked = Boolean(
      state.hero.attack || state.hero.hurtTimer > 0 || state.hero.hp === 0 || roomState.escaped
    );
    const speed = heroRules.moveSpeed ?? 2.2;
    let moving = pushed;

    if (state.hero.jump?.ledgeHop) {
      state.run.runStarted = true;
      moving = true;
    } else if (state.hero.dash) {
      state.run.runStarted = true;
      const d = state.hero.dash;
      d.elapsed += dt;
      if (!d.dust2 && d.elapsed >= d.duration * 0.5) {
        d.dust2 = true;
        emitVfx(events, 'vfx_dust', state.hero.x, state.hero.y - 0.04, 48, 0.28, 3);
      }
      const dashSpeed = speed * (dashRules.speedMult ?? 3.2);
      moving = moveHero(d.dx * dt * dashSpeed, d.dy * dt * dashSpeed, events);
      if (d.elapsed >= d.duration) state.hero.dash = null;
    } else if (!pushed && !actionLocked && (mx !== 0 || my !== 0)) {
      state.run.runStarted = true;
      const norm = Math.hypot(mx, my) || 1;
      const inWater = !state.hero.jump && isInWaterZone(roomState, state.hero.x, state.hero.y);
      const speedMult = state.hero.carrying
        ? (heroRules.carryMoveMult ?? 0.88)
        : state.hero.shielding
          ? (heroRules.shieldMoveMult ?? 0.55)
          : inWater
            ? (heroRules.swimMoveMult ?? 0.78)
            : 1;
      moving = moveHero((mx / norm) * dt * speed * speedMult, (my / norm) * dt * speed * speedMult, events);
    }

    state.hero.moving = Boolean(moving);
    const nowSwimming = Boolean(
      !state.hero.jump &&
      !state.hero.dash &&
      state.hero.hp > 0 &&
      isInWaterZone(roomState, state.hero.x, state.hero.y)
    );
    state.hero.swimming = nowSwimming;
    if (nowSwimming && state.hero.moving) {
      state.hero.swimSplashTimer += dt;
      if (state.hero.swimSplashTimer >= 0.45) {
        state.hero.swimSplashTimer = 0;
        emitVfx(events, 'vfx_water_splash', state.hero.x, state.hero.y - 0.08, 60, 0.36, 4);
        emitSfx(events, 'swim');
      }
    } else if (!nowSwimming) {
      state.hero.swimSplashTimer = 0;
    }

    // Auto-close Elder or Town NPC dialog when hero walks away
    if (state.run.dialog) {
      const curRoom = activeRoom();
      const activeSpeaker = state.run.dialog.npcId
        ? (curRoom.npcs || []).find(n => n.id === state.run.dialog.npcId) || null
        : curRoom.elder;
      if (
        !activeSpeaker ||
        Math.hypot(state.hero.x - activeSpeaker.x, state.hero.y - activeSpeaker.y) >
          (activeSpeaker.talkRadius ?? 1.35) + 0.55
      ) {
        state.run.dialog = null;
        events.push({type: 'dialog', dialog: null});
      }
    }
  }

  function computeObjective() {
    if (state.run.questNotice) return state.run.questNotice;
    const roomState = activeRoom();
    const rid = roomState.id;

    if (rid === 'overworld') {
      const golem = roomState.enemies.find(e => e.profile === 'golem_boss');
      if (golem && golem.alive) {
        return {key: 'objective.overworld_golem', params: {hp: golem.hp, maxHp: golem.maxHp}};
      }
      return {key: 'objective.overworld_cleared', params: {}};
    }

    if (rid === 'wilds') {
      const aliveCount = roomState.enemies.filter(e => e.alive).length;
      return {key: 'objective.wilds', params: {remaining: aliveCount, total: roomState.enemies.length}};
    }

    if (rid === 'crypt') {
      const knight = roomState.enemies.find(e => e.profile === 'crimson_knight_boss');
      return {
        key: 'objective.crypt',
        params: {
          hp: knight?.alive ? knight.hp : 0,
          maxHp: knight?.maxHp ?? 8,
          cleared: roomState.enemies.every(e => !e.alive),
        },
      };
    }

    if (rid === 'arena') {
      if (roomState.escaped) return {key: 'objective.arena_escaped', params: {}};
      if (state.hero.hp === 0) return {key: 'objective.arena_defeated', params: {}};
      const slime = roomState.enemies.find(e => e.profile === 'slime_boss');
      if (!slime || !slime.alive) return {key: 'objective.arena_slime_defeated', params: {}};
      return {
        key: 'objective.arena_fight',
        params: {
          heroHp: state.hero.hp,
          maxHp: state.hero.maxHp,
          enemyHp: slime.hp,
          enemyMaxHp: slime.maxHp,
          hasPotion: roomState.potions.length > 0 && state.hero.hp < state.hero.maxHp,
        },
      };
    }

    if (rid === 'interior') {
      return {
        key: 'objective.interior',
        params: {
          npcCount: (roomState.npcs || []).length,
        },
      };
    }

    if (rid === 'forge') {
      return {
        key: 'objective.forge',
        params: {
          npcCount: (roomState.npcs || []).length,
        },
      };
    }

    if (rid === 'inn') {
      return {
        key: 'objective.inn',
        params: {
          npcCount: (roomState.npcs || []).length,
        },
      };
    }

    if (rid === 'sanctum') {
      return {
        key: 'objective.sanctum',
        params: {
          npcCount: (roomState.npcs || []).length,
        },
      };
    }

    if (rid === 'beach' || rid === 'forest' || rid === 'crag') {
      const remaining = roomState.enemies.filter(e => e.alive).length;
      return {
        key: `objective.${rid}`,
        params: {
          remaining,
          total: roomState.enemies.length,
        },
      };
    }

    if (rid === 'town_plaza') {
      const king = roomState.enemies.find(e => e.profile === 'slime_king_boss');
      return {
        key: 'objective.town_plaza',
        params: {
          hp: king?.alive ? king.hp : 0,
          maxHp: king?.maxHp ?? 6,
          cleared: !king || !king.alive,
        },
      };
    }

    if (rid === 'volcanic_sanctum') {
      const dragon = roomState.enemies.find(e => e.profile === 'astral_dragon_boss');
      return {
        key: 'objective.volcanic_sanctum',
        params: {
          hp: dragon?.alive ? dragon.hp : 0,
          maxHp: dragon?.maxHp ?? 8,
          cleared: !dragon || !dragon.alive,
        },
      };
    }

    if (rid === 'tiled_overworld' || rid === 'tiled_dungeon' || rid === 'highlands') {
      const roomSpec = activeSpec();
      const remaining = roomState.enemies.filter(e => e.alive).length;
      return {
        key:
          rid === 'tiled_overworld'
            ? 'objective.tiled_overworld'
            : rid === 'tiled_dungeon'
              ? 'objective.tiled_dungeon'
              : 'objective.highlands',
        params: {
          width: roomSpec.grid.width,
          height: roomSpec.grid.height,
          remaining,
        },
      };
    }

    if (rid === 'puzzle') {
      return {
        key: 'objective.puzzle',
        params: {
          crystalState: state.run.crystalState,
          plateDown: isPlateDown(roomState),
        },
      };
    }

    const stage = state.run.questStage;
    if (stage === 'complete') return {key: 'objective.quest_complete', params: {}};
    if (stage === 'chest') {
      return {
        key: rid === 'hall' ? 'objective.quest_chest_hall' : 'objective.quest_chest_elbow',
        params: {},
      };
    }
    if (stage === 'key') {
      return {
        key: rid === 'elbow' ? 'objective.quest_key_elbow' : 'objective.quest_key_hall',
        params: {},
      };
    }
    return {key: 'objective.quest_gate', params: {}};
  }

  function buildRoomView() {
    const roomState = activeRoom();
    const spec = activeSpec();
    const pushInfo = getPushPhaseInfo(roomState);
    const h = state.hero;

    let activity = 'idle';
    if (h.hp === 0 || h.hurtTimer > 0) activity = 'hurt';
    else if (h.spinAttack) activity = 'spin';
    else if (h.attack) activity = 'attack';
    else if (pushInfo) activity = pushInfo.phase === 'approach' ? 'walk' : 'push';
    else if (h.itemGet) activity = 'item_get';
    else if (h.carrying) activity = 'lift';
    else if (h.jump) activity = 'jump';
    else if (h.bowTimer > 0) activity = 'bow';
    else if (h.swimming) activity = 'swim';
    else if (h.shielding) activity = 'shield';
    else if (h.dash) activity = 'dash';
    else if (h.moving) activity = 'walk';
    const jumpZ = h.jump ? Math.sin(Math.PI * clamp(h.jump.elapsed / h.jump.duration, 0, 1)) : 0;

    let pose = {kind: activity, direction: h.facing, frameIndex: 0};
    if (activity === 'attack' && h.attack) {
      const idx = h.attack.elapsed < h.attack.impact ? 0 : h.attack.elapsed < h.attack.recover ? 1 : 2;
      pose = {kind: 'attack', direction: h.attack.direction, frameIndex: idx};
    } else if (activity === 'hurt') {
      const hurtDur = combatRules.hurtDuration ?? heroRules.hurtDuration ?? 0.3;
      const idx = h.hp > 0 && h.hurtTimer > hurtDur / 2 ? 0 : 1;
      pose = {kind: 'hurt', direction: h.hurtDirection, frameIndex: idx};
    } else if (pushInfo && activity === 'push') {
      pose = {kind: 'push', direction: h.facing, frameIndex: Math.min(3, Math.floor(pushInfo.u * 4))};
    }

    const barriers = [];
    for (const sw of roomState.crystalSwitches) {
      for (const b of sw.barriers) {
        barriers.push({
          id: b.id,
          x: b.x,
          y: b.y,
          color: b.color,
          raised: b.color === state.run.crystalState,
        });
      }
    }

    return deepFreeze({
      id: roomState.id,
      label: spec.label,
      enclosure: spec.enclosure,
      floorTile: spec.floorTile,
      wallFaceTile: spec.wallFaceTile || null,
      wallCapTile: spec.wallCapTile || null,
      groundTile: spec.groundTile || null,
      backgroundColor: spec.backgroundColor || null,
      tiledMap: spec.tiledMap || null,
      ambientPreset: spec.ambientPreset || 'day',
      weatherPreset: spec.weatherPreset || 'none',
      runtimeWallBaker: Boolean(spec.runtimeWallBaker),
      palette: spec.palette ? deepClone(spec.palette) : null,
      grid: deepClone(spec.grid),
      spawn: [...spec.spawn],
      gate: spec.gate ? deepClone(spec.gate) : null,
      door: roomState.door,
      plateDown: isPlateDown(roomState),
      plateBlend: roomState.plateBlend,
      crate: roomState.crate ? {...roomState.crate} : null,
      crateVisual: getCrateVisual(roomState),
      plate: roomState.plate ? {...roomState.plate} : null,
      pushing: Boolean(roomState.pushing),
      escaped: roomState.escaped,
      simTime: state.simTime,
      decor: deepClone(spec.decor || {wall: [], floor: []}),
      crystalSwitches: roomState.crystalSwitches.map(sw => ({
        id: sw.id,
        assetId: sw.assetId,
        x: sw.x,
        y: sw.y,
        width: sw.width,
        radius: sw.radius,
        cooldown: sw.cooldown,
      })),
      barriers,
      spikeTraps: roomState.spikeTraps.map(st => ({
        id: st.id,
        assetId: st.assetId,
        baseAssetId: st.baseAssetId,
        x: st.x,
        y: st.y,
        width: st.width,
        active: st.active,
      })),
      portals: roomState.portals.map(p => ({
        ...p,
        active: !p.requiresQuestStage || state.run.questStage === p.requiresQuestStage,
      })),
      stairs: deepClone(roomState.stairs),
      elder: roomState.elder ? deepClone(roomState.elder) : null,
      npcs: (roomState.npcs || []).map(n => deepClone(n)),
      questKey: roomState.questKey ? deepClone(roomState.questKey) : null,
      questChest: roomState.questChest ? deepClone(roomState.questChest) : null,
      pits: (roomState.pits || []).map(pit => deepClone(pit)),
      waterZones: (roomState.waterZones || []).map(wz => ({...wz})),
      braziers: (roomState.braziers || []).map(b => ({...b})),
      braziersLit: (roomState.braziers || []).filter(b => b.lit).length,
      braziersTotal: (roomState.braziers || []).length,
      crackedFloors: (roomState.crackedFloors || []).map(cf => deepClone(cf)),
      pushBlocks: (roomState.pushBlocks || []).map(blk => {
        const pb = roomState.pushingBlock;
        if (pb && pb.blockId === blk.id) {
          const u = clamp(pb.elapsed / pb.duration, 0, 1);
          const k = u * u * (3 - 2 * u);
          return {
            ...blk,
            visualX: pb.from.x + (pb.to.x - pb.from.x) * k,
            visualY: pb.from.y + (pb.to.y - pb.from.y) * k,
          };
        }
        return {...blk, visualX: blk.x, visualY: blk.y};
      }),
      timedSwitches: (roomState.timedSwitches || []).map(ts => ({...ts})),
      props: roomState.props.map(p => deepClone(p)),
      enemies: roomState.enemies.map(e => ({
        id: e.id,
        assetId: e.assetId,
        profile: e.profile,
        x: e.x,
        y: e.y,
        width: e.width,
        hp: e.hp,
        maxHp: e.maxHp,
        alive: e.alive,
        aggroed: e.aggroed,
        phase: e.phase,
        timer: e.timer,
        windup: e.windup,
        slamRadius: e.slamRadius,
        hurtTimer: e.hurtTimer,
        stunTimer: e.stunTimer || 0,
        vx: e.vx,
        vy: e.vy,
        facing: e.facing,
        slamTarget: e.slamTarget ? {...e.slamTarget} : null,
        segments: e.segments ? e.segments.map(s => ({...s})) : null,
      })),
      loots: roomState.loots.map(l => ({...l})),
      potions: roomState.potions.map(p => ({...p})),
      bombs: roomState.bombs.map(b => ({...b})),
      arrows: roomState.arrows.map(a => ({...a})),
      boomerangs: (roomState.boomerangs || []).map(b => ({...b, hitIds: [...b.hitIds]})),
      enemyProjectiles: (roomState.enemyProjectiles || []).map(p => ({...p})),
      thrownProps: (roomState.thrownProps || []).map(tp => ({...tp})),
      hero: {
        x: h.x,
        y: h.y,
        facing: h.facing,
        activity,
        pose,
        moving: h.moving,
        hp: h.hp,
        maxHp: h.maxHp,
        invulnTimer: h.invulnTimer,
        hurtTimer: h.hurtTimer,
        hurtDirection: h.hurtDirection,
        dashing: Boolean(h.dash),
        jumping: Boolean(h.jump),
        jumpZ,
        bowTimer: h.bowTimer || 0,
        swimming: Boolean(h.swimming),
        shielding: Boolean(h.shielding),
        carrying: h.carrying ? {...h.carrying} : null,
        itemGetAssetId: h.itemGet ? h.itemGet.assetId : null,
        attack: h.attack ? {...h.attack} : null,
        spinning: Boolean(h.spinAttack),
        spinProgress: h.spinAttack ? clamp(h.spinAttack.elapsed / h.spinAttack.duration, 0, 1) : 0,
        pushPhase: pushInfo ? pushInfo.phase : null,
        pushProgress: pushInfo ? pushInfo.u : 0,
        pushRelease: pushInfo ? pushInfo.release : 0,
      },
    });
  }

  function buildRunView() {
    const dashCd = dashRules.cooldown ?? 0.55;
    const spinCharge = abilityRules.spinCharge ?? 0.45;
    const hallRoom = state.rooms.hall;
    const hallOpen =
      Boolean(hallRoom && hallRoom.door) ||
      Boolean(state.rooms.elbow?.arrivedViaGate) ||
      state.run.questStage !== 'gate';
    const portalOpen = state.run.questStage === 'complete';
    const arenaSlime = state.rooms.arena?.enemies?.find(e => e.profile === 'slime_boss');
    const minimapRooms = {};
    for (const [id, meta] of Object.entries(worldSpec.minimap?.rooms || {})) {
      minimapRooms[id] = {
        ...deepClone(meta),
        active: id === state.activeRoomId,
        heroPos: id === state.activeRoomId ? {x: state.hero.x, y: state.hero.y} : null,
      };
    }

    return deepFreeze({
      hp: state.hero.hp,
      maxHp: state.hero.maxHp,
      gems: state.run.gems,
      bombs: state.run.bombs,
      arrows: state.run.arrows,
      crystalState: state.run.crystalState,
      combo: state.run.comboCount,
      questMilestone: state.run.questStage,
      objective: computeObjective(),
      dashReadyRatio: state.hero.dashCooldown <= 0 ? 1 : clamp(1 - state.hero.dashCooldown / dashCd, 0, 1),
      chargeRatio: clamp(state.hero.chargeTime / spinCharge, 0, 1),
      runTime: state.run.runTime,
      bestTime: state.run.bestTime,
      rank: computeRank(state.run.runTime),
      cleared: state.run.cleared,
      dialog: state.run.dialog ? deepClone(state.run.dialog) : null,
      minimap: {
        activeRoomId: state.activeRoomId,
        hallOpen,
        portalOpen,
        questMilestone: state.run.questStage,
        slimeAlive: Boolean(arenaSlime && arenaSlime.alive),
        rooms: minimapRooms,
      },
    });
  }

  function getRoomView() {
    if (!cachedRoomView) cachedRoomView = buildRoomView();
    return cachedRoomView;
  }

  function getRunView() {
    if (!cachedRunView) cachedRunView = buildRunView();
    return cachedRunView;
  }

  function step(dt = 0, input = {}) {
    invalidateCache();
    const events = [];
    const safeDt = Math.max(0, Number(dt) || 0);
    const moveVec = input?.move || null;
    const chargeHold = Boolean(input?.chargeHold);
    const shieldHold = Boolean(input?.shieldHold);

    processIntents(input?.intents, moveVec, events);

    if (input?.chargeHold === false) {
      state.hero.chargeTime = 0;
      state.hero.chargeChimed = false;
    }

    if (safeDt === 0) {
      const curRoom = activeRoom();
      if (input && 'shieldHold' in input) {
        state.hero.shielding = Boolean(
          shieldHold &&
          !curRoom.pushing &&
          !curRoom.escaped &&
          state.hero.hp > 0 &&
          state.hero.hurtTimer <= 0 &&
          !state.hero.attack &&
          !state.hero.spinAttack &&
          !state.hero.dash &&
          !state.hero.carrying
        );
      }
      if (!moveVec || moveVec.y >= 0) {
        state.latches.northGateLatch = false;
      }
    } else {
      let remaining = safeDt;
      while (remaining > 1e-9) {
        const subDt = Math.min(MAX_SUBSTEP, remaining);
        stepSub(subDt, moveVec, chargeHold, shieldHold, events);
        remaining -= subDt;
      }
    }

    invalidateCache();
    return {
      room: getRoomView(),
      run: getRunView(),
      events,
    };
  }

  function snapshot() {
    return deepClone(state);
  }

  function restore(snap) {
    if (!snap || typeof snap !== 'object' || !snap.rooms || !snap.hero || !snap.run) {
      throw new Error('Invalid simulation snapshot');
    }
    state = deepClone(snap);
    invalidateCache();
  }

  if (options.initialSnapshot) {
    restore(options.initialSnapshot);
  } else {
    initFullState(defaultStartRoomId);
  }

  return {
    step,
    get room() {
      return getRoomView();
    },
    get run() {
      return getRunView();
    },
    snapshot,
    restore,
  };
}
