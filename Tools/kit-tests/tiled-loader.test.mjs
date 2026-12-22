import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {resolve} from 'node:path';

import {
  ACTOR_PRESETS,
  autoTileWangCornerGrid,
  extractTiledFloorMask,
  extractTiledTerrainGrid,
  openTiledChest,
  parseTiledProperties,
  resolveTiledObjectAnchor,
  stepTiledLedgeHop,
  tryTiledLedgeHop,
  updateTiledNpcWander,
} from '../../Prototypes/PhaserDungeon/sdk/tiled-loader.js';
import {compileDioramaWallLayout} from '../../Prototypes/PhaserDungeon/sdk/wall-baker.js';
import {
  PORTRAIT_EMOTION_VARIANTS,
  createInputPromptBadge,
  resolveSpeakerPortrait,
} from '../../Prototypes/PhaserDungeon/sdk/hud-kit.js';
import {
  AMBIENT_LOOP_PRESETS,
  FOLEY_SFX_KEYS,
  FOLEY_STING_KEYS,
  createDioramaAudioController,
  inferRoomAmbience,
  preloadDioramaAudio,
} from '../../Prototypes/PhaserDungeon/sdk/audio-kit.js';
import {
  LIGHT_PRESETS,
  TIME_OF_DAY_PRESETS,
  WEATHER_PRESETS,
  applyDioramaCameraFX,
  createDioramaAmbientOverlay,
  createDioramaPointLightRig,
  createDioramaWeatherFX,
  inferLightPreset,
} from '../../Prototypes/PhaserDungeon/sdk/fx-kit.js';

const tiledDir = resolve('Prototypes/PhaserDungeon/assets/tiled');

test('parseTiledProperties normalizes Tiled array, plain object, and null inputs', () => {
  assert.deepEqual(parseTiledProperties(null), {});
  assert.deepEqual(parseTiledProperties(undefined), {});
  assert.deepEqual(
    parseTiledProperties([
      {name: 'glow', type: 'bool', value: true},
      {name: 'passageCell', type: 'int', value: 7},
      {name: 'targetRoom', type: 'string', value: 'arena'},
    ]),
    {glow: true, passageCell: 7, targetRoom: 'arena'}
  );
  assert.deepEqual(parseTiledProperties({facing: 'north', hp: 5}), {facing: 'north', hp: 5});
});

test('resolveTiledObjectAnchor handles Tiled Tile Objects (gid bottom-left) vs Rectangle vs Point', () => {
  const meta = {pivot: [0.5, 0.9]};

  // Rectangle object: (x, y) is top-left
  const rectAnchor = resolveTiledObjectAnchor({x: 100, y: 200, width: 80, height: 100}, meta);
  assert.equal(rectAnchor.isTileObject, false);
  assert.equal(rectAnchor.topLeftX, 100);
  assert.equal(rectAnchor.topLeftY, 200);
  assert.equal(rectAnchor.x, 140);
  assert.equal(rectAnchor.y, 290);

  // Tile object (has gid): (x, y) is bottom-left, so top-left Y is y - height
  const tileAnchor = resolveTiledObjectAnchor({gid: 42, x: 100, y: 300, width: 80, height: 100}, meta);
  assert.equal(tileAnchor.isTileObject, true);
  assert.equal(tileAnchor.topLeftX, 100);
  assert.equal(tileAnchor.topLeftY, 200);
  assert.equal(tileAnchor.x, 140);
  assert.equal(tileAnchor.y, 290);

  // Point object: returns exact coordinates
  const ptAnchor = resolveTiledObjectAnchor({point: true, x: 640, y: 480, width: 0, height: 0}, meta);
  assert.equal(ptAnchor.isTileObject, false);
  assert.equal(ptAnchor.x, 640);
  assert.equal(ptAnchor.y, 480);
});

test('extractTiledFloorMask parses sample-overworld.tmj and sample-dungeon.tmj accurately', async () => {
  const owTmj = JSON.parse(await readFile(resolve(tiledDir, 'sample-overworld.tmj'), 'utf8'));
  const owMask = extractTiledFloorMask(owTmj);
  assert.equal(owMask.width, 20);
  assert.equal(owMask.height, 14);
  assert.equal(owMask.floorMask.length, 14);
  assert.equal(owMask.floorMask[0].length, 20);
  assert.equal(owMask.floorCount, 280);

  const dgTmj = JSON.parse(await readFile(resolve(tiledDir, 'sample-dungeon.tmj'), 'utf8'));
  const dgMask = extractTiledFloorMask(dgTmj);
  assert.equal(dgMask.width, 16);
  assert.equal(dgMask.height, 12);
  // SE cutout is x in [11..15] (5 cols) x y in [8..11] (4 rows) = 20 non-floor cells -> 192 - 20 = 172 floor cells
  assert.equal(dgMask.floorCount, 172);
  assert.equal(dgMask.floorMask[0][0], true);
  assert.equal(dgMask.floorMask[4][5], true, 'Internal dungeon pit cell stays enclosed inside floor mask');
  assert.equal(dgMask.floorMask[8][11], false, 'SE cutout cell must be non-floor');
  assert.equal(dgMask.floorMask[11][15], false, 'SE cutout corner must be non-floor');

  // Verify extracted floorMask compiles cleanly with compileDioramaWallLayout + north gate at cell 7
  const compiled = compileDioramaWallLayout({
    width: dgMask.width,
    height: dgMask.height,
    floorMask: dgMask.floorMask,
    gates: [7],
  });
  assert.equal(compiled.floorCells.length, 172);
  assert.equal(compiled.gates.length, 1);
  assert.equal(compiled.gates[0].passage, 7);
  assert(compiled.colliders.length > 20, 'Expected non-empty Arcade collider rects around Tiled floor mask');

  // Verify sample-interior.tmj (12x8 with 2x2 SE pantry cutout -> 92 wood floor cells + Town NPC presets)
  const inTmj = JSON.parse(await readFile(resolve(tiledDir, 'sample-interior.tmj'), 'utf8'));
  const inProps = parseTiledProperties(inTmj.properties);
  assert.equal(inProps.enclosure, 'dungeon_walls');
  assert.equal(inProps.wallFaceTile, 'tile_interior_wall_face');
  assert.equal(inProps.wallCapTile, 'tile_interior_wall_cap');
  const inMask = extractTiledFloorMask(inTmj);
  assert.equal(inMask.width, 12);
  assert.equal(inMask.height, 8);
  assert.equal(inMask.floorCount, 92, '12x8 interior minus 2x2 SE pantry cutout must have 92 floor cells');
  assert.equal(inMask.floorMask[6][10], false, 'SE pantry cutout must be non-floor');
  const compiledInterior = compileDioramaWallLayout({
    width: inMask.width,
    height: inMask.height,
    floorMask: inMask.floorMask,
  });
  assert.equal(compiledInterior.floorCells.length, 92);
  assert(compiledInterior.colliders.length > 16, 'Expected interior perimeter Arcade colliders');

  for (const npcType of ['npc_elder', 'npc_shopkeeper', 'npc_blacksmith', 'npc_villager', 'npc_guard']) {
    assert(ACTOR_PRESETS[npcType]?.frame, `Missing ACTOR_PRESETS.${npcType}.frame`);
    assert(ACTOR_PRESETS[npcType]?.animKey, `Missing ACTOR_PRESETS.${npcType}.animKey`);
    assert(ACTOR_PRESETS[npcType]?.talkAnimKey, `Missing ACTOR_PRESETS.${npcType}.talkAnimKey`);
  }
  assert.equal(ACTOR_PRESETS.npc_villager.walkAnimPrefix, 'villager-walk');
  assert.equal(ACTOR_PRESETS.npc_guard.walkAnimPrefix, 'guard-walk');
  assert.equal(ACTOR_PRESETS.npc_shopkeeper.walkAnimPrefix, 'shopkeeper-walk');
  assert.equal(ACTOR_PRESETS.npc_blacksmith.walkAnimPrefix, 'blacksmith-walk');

  // Verify sample-inn.tmj (12x8 with 2x2 NE cutout -> 92 wood floor cells + evening ambientPreset)
  const innTmj = JSON.parse(await readFile(resolve(tiledDir, 'sample-inn.tmj'), 'utf8'));
  const innProps = parseTiledProperties(innTmj.properties);
  assert.equal(innProps.enclosure, 'dungeon_walls');
  assert.equal(innProps.wallFaceTile, 'tile_interior_wall_face');
  assert.equal(innProps.wallCapTile, 'tile_interior_wall_cap');
  assert.equal(innProps.ambientPreset, 'evening');
  const innMask = extractTiledFloorMask(innTmj);
  assert.equal(innMask.width, 12);
  assert.equal(innMask.height, 8);
  assert.equal(innMask.floorCount, 92, '12x8 inn minus 2x2 NE cutout must have 92 floor cells');
  assert.equal(innMask.floorMask[0][10], false, 'NE cellar alcove cutout (10,0) must be non-floor');
  assert.equal(innMask.floorMask[1][11], false, 'NE cellar alcove cutout (11,1) must be non-floor');
  assert.equal(innMask.floorMask[3][5], true, 'Inn main hall must be walkable floor');
  const compiledInn = compileDioramaWallLayout({
    width: innMask.width,
    height: innMask.height,
    floorMask: innMask.floorMask,
  });
  assert.equal(compiledInn.floorCells.length, 92);
  assert(compiledInn.colliders.length > 16, 'Expected inn perimeter Arcade colliders');

  // Verify sample-forge.tmj (12x8 with 2x2 NW coal-alcove cutout -> 92 tile_interior_stone floor cells)
  const fgTmj = JSON.parse(await readFile(resolve(tiledDir, 'sample-forge.tmj'), 'utf8'));
  const fgProps = parseTiledProperties(fgTmj.properties);
  assert.equal(fgProps.enclosure, 'dungeon_walls');
  assert.equal(fgProps.wallFaceTile, 'tile_interior_wall_face');
  assert.equal(fgProps.wallCapTile, 'tile_interior_wall_cap');
  const fgMask = extractTiledFloorMask(fgTmj);
  assert.equal(fgMask.width, 12);
  assert.equal(fgMask.height, 8);
  assert.equal(fgMask.floorCount, 92, '12x8 forge minus 2x2 NW cutout must have 92 floor cells');
  assert.equal(fgMask.floorMask[0][0], false, 'NW coal-alcove cutout (0,0) must be non-floor');
  assert.equal(fgMask.floorMask[1][1], false, 'NW coal-alcove cutout (1,1) must be non-floor');
  assert.equal(fgMask.floorMask[2][2], true, 'Forge center cell must be walkable floor');
  const compiledForge = compileDioramaWallLayout({
    width: fgMask.width,
    height: fgMask.height,
    floorMask: fgMask.floorMask,
  });
  assert.equal(compiledForge.floorCells.length, 92);
  assert(compiledForge.colliders.length > 16, 'Expected forge perimeter Arcade colliders');
});

test('updateTiledNpcWander steps 4-way patrol, flipX, waypoint pauses, and polite player yield', () => {
  const played = [];
  const makeMockActor = (id, waypoints, prefix) => ({
    id,
    name: id,
    x: waypoints[0].x,
    y: waypoints[0].y,
    animKey: `${prefix.replace('-walk', '')}-idle`,
    idleAnimKey: `${prefix.replace('-walk', '')}-idle`,
    walkAnimPrefix: prefix,
    patrolState: {
      waypoints,
      waypointIdx: 1,
      speed: 100,
      pauseDuration: 0.5,
      pauseTimer: 0,
      facing: 'south',
      moving: false,
      paused: false,
    },
    sprite: {
      x: waypoints[0].x,
      y: waypoints[0].y,
      flipX: false,
      depth: 10,
      anims: {currentAnim: {key: null}},
      setPosition(x, y) {
        this.x = x;
        this.y = y;
      },
      setDepth(d) {
        this.depth = d;
      },
      setFlipX(f) {
        this.flipX = f;
      },
      play(key) {
        this.anims.currentAnim = {key};
        played.push(key);
      },
    },
    shadow: {
      x: 0,
      y: 0,
      setPosition(x, y) {
        this.x = x;
        this.y = y;
      },
    },
  });

  const guard = makeMockActor(
    'guard_1',
    [
      {x: 100, y: 100},
      {x: 200, y: 100},
      {x: 200, y: 200},
      {x: 100, y: 200},
    ],
    'guard-walk'
  );

  // Move east -> guard-walk-side, flipX=false
  let moving = updateTiledNpcWander([guard], 0.25);
  assert.equal(moving, 1);
  assert.equal(guard.x, 125);
  assert.equal(guard.patrolState.facing, 'east');
  assert.equal(guard.sprite.anims.currentAnim.key, 'guard-walk-side');
  assert.equal(guard.sprite.flipX, false);

  // Polite yield when player is close (<= 40px)
  moving = updateTiledNpcWander([guard], 0.2, {playerX: 125, playerY: 130, yieldRadius: 40});
  assert.equal(moving, 0);
  assert.equal(guard.x, 125);
  assert.equal(guard.patrolState.facing, 'south');
  assert.equal(guard.sprite.anims.currentAnim.key, 'guard-idle');

  // Arrive at (200, 100) and pause for 0.5s, then move south -> guard-walk-south
  for (let i = 0; i < 4; i++) updateTiledNpcWander([guard], 0.2);
  assert.equal(guard.x, 200);
  assert.equal(guard.patrolState.moving, false);
  for (let i = 0; i < 3; i++) updateTiledNpcWander([guard], 0.2); // clear 0.5s pause
  updateTiledNpcWander([guard], 0.2);
  assert.equal(guard.patrolState.facing, 'south');
  assert.equal(guard.sprite.anims.currentAnim.key, 'guard-walk-south');

  // Reach (200, 200), clear pause, move west -> guard-walk-side + flipX=true
  for (let i = 0; i < 5; i++) updateTiledNpcWander([guard], 0.2);
  for (let i = 0; i < 3; i++) updateTiledNpcWander([guard], 0.2);
  updateTiledNpcWander([guard], 0.2);
  assert.equal(guard.patrolState.facing, 'west');
  assert.equal(guard.sprite.anims.currentAnim.key, 'guard-walk-side');
  assert.equal(guard.sprite.flipX, true);

  // Reach (100, 200), clear pause, move north -> guard-walk-north
  for (let i = 0; i < 5; i++) updateTiledNpcWander([guard], 0.2);
  for (let i = 0; i < 3; i++) updateTiledNpcWander([guard], 0.2);
  updateTiledNpcWander([guard], 0.2);
  assert.equal(guard.patrolState.facing, 'north');
  assert.equal(guard.sprite.anims.currentAnim.key, 'guard-walk-north');
  assert.equal(guard.sprite.flipX, false);
});

test('fx-kit inferLightPreset & Canvas fallback guards stay safe without WebGL', () => {
  assert.equal(inferLightPreset('wall_torch'), 'torch');
  assert.equal(inferLightPreset('prop_lantern'), 'lantern');
  assert.equal(inferLightPreset('prop_forest_glow_mushrooms'), 'mushroom_glow');
  assert.equal(inferLightPreset('prop_forest_shrine'), 'shrine');
  assert.equal(inferLightPreset('arena_portal'), 'portal');
  assert.equal(inferLightPreset('crystal_switch'), 'crystal_blue');
  assert.equal(inferLightPreset('prop_forge_furnace'), 'campfire');
  assert.equal(inferLightPreset('prop_inn_stove'), 'campfire');
  assert.equal(inferLightPreset('prop_inn_chandelier'), 'lantern');
  assert.equal(inferLightPreset('prop_forge_anvil'), null);
  assert.equal(inferLightPreset('prop_barrel'), null);
  assert(LIGHT_PRESETS.torch.radius > 0);
  assert.equal(TIME_OF_DAY_PRESETS.day.alpha, 0);
  assert(TIME_OF_DAY_PRESETS.evening.alpha > 0 && TIME_OF_DAY_PRESETS.evening.lightMultiplier > 1);
  assert(TIME_OF_DAY_PRESETS.night.alpha > TIME_OF_DAY_PRESETS.evening.alpha);

  // Mock ambient overlay with light rig + cameraFx synchronization
  let lastLightMult = 1;
  let lastVigStrength = 0.18;
  const mockRect = {
    color: 0,
    alpha: 0,
    visible: false,
    setOrigin() { return this; },
    setScrollFactor() { return this; },
    setDepth() { return this; },
    setVisible(v) { this.visible = v; return this; },
    setFillStyle(c, a) { this.color = c; this.alpha = a; return this; },
    destroy() {},
  };
  const ambient = createDioramaAmbientOverlay(
    {add: {rectangle: () => mockRect}},
    {
      preset: 'evening',
      pointLightRig: {setIntensityMultiplier: m => { lastLightMult = m; }},
      cameraFx: {setVignette: ({strength}) => { lastVigStrength = strength; }},
    }
  );
  assert.equal(ambient.getPreset(), 'evening');
  assert.equal(mockRect.visible, true);
  assert.equal(lastLightMult, TIME_OF_DAY_PRESETS.evening.lightMultiplier);
  assert.equal(lastVigStrength, TIME_OF_DAY_PRESETS.evening.vignetteStrength);
  ambient.setPreset('night');
  assert.equal(ambient.getState().preset, 'night');
  assert.equal(lastLightMult, TIME_OF_DAY_PRESETS.night.lightMultiplier);
  ambient.setPreset('day');
  assert.equal(mockRect.visible, false);
  assert.equal(lastLightMult, 1.0);
  ambient.destroy();

  // Mock Canvas renderer (type: 1)
  const canvasScene = {renderer: {type: 1}};
  const camFx = applyDioramaCameraFX({scene: canvasScene, filters: null}, {enabled: true});
  assert.equal(camFx.supported, false);
  assert.equal(camFx.enabled, false);
  assert.deepEqual(camFx.getState(), {
    supported: false,
    enabled: false,
    hasTiltShift: false,
    hasVignette: false,
  });

  const rig = createDioramaPointLightRig(canvasScene);
  assert.equal(rig.supported, false);
  assert.equal(rig.addLight({x: 100, y: 100, preset: 'torch'}), null);
  assert.equal(rig.getCount(), 0);
  rig.update(1.5);
  rig.destroy();
});

test('P2.6 + v1.1 + v1.4 + v1.5 Tiled Wang sets, extractTiledTerrainGrid, and autoTileWangCornerGrid', async () => {
  const terrainTsx = await readFile(resolve(tiledDir, 'diorama-terrain.tsx'), 'utf8');
  assert(terrainTsx.includes('tilecount="221"'), 'diorama-terrain.tsx must export 221 terrain tiles');
  assert(terrainTsx.includes('<wangsets>'), 'diorama-terrain.tsx missing <wangsets>');
  assert(terrainTsx.includes('name="Overworld Terrains" type="corner"'), 'Missing Overworld Terrains corner wangset');
  assert(terrainTsx.includes('name="Dungeon Terrains" type="corner"'), 'Missing Dungeon Terrains corner wangset');
  assert(terrainTsx.includes('name="Interior Terrains" type="corner"'), 'Missing Interior Terrains corner wangset');

  const owTmj = JSON.parse(await readFile(resolve(tiledDir, 'sample-overworld.tmj'), 'utf8'));
  const ts = owTmj.tilesets[0];
  assert.equal(ts.tilecount, 221);
  assert.equal(ts.wangsets.length, 3);

  // Verify GIDs 1..191 (local IDs 0..190) stay 100% backwards-compatible and v1.5 tiles/transitions append at 191..220
  const tileIdAt = id => parseTiledProperties(ts.tiles.find(t => t.id === id)?.properties).tileId;
  assert.equal(tileIdAt(0), 'floor');
  assert.equal(tileIdAt(1), 'floor_grass');
  assert.equal(tileIdAt(3), 'tile_path_dirt');
  assert.equal(tileIdAt(4), 'tile_water');
  assert.equal(tileIdAt(5), 'tile_dungeon_pit');
  assert.equal(tileIdAt(6), 'tile_beach_sand');
  assert.equal(tileIdAt(7), 'tile_forest_moss');
  assert.equal(tileIdAt(8), 'tile_mountain_slate');
  assert.equal(tileIdAt(9), 'tile_interior_wood');
  assert.equal(tileIdAt(11), 'tile_interior_stone');
  assert.equal(tileIdAt(104), 'tile_sanctum_marble', 'GID 105 (local ID 104) must remain tile_sanctum_marble');
  assert.equal(tileIdAt(105), 'wang_grass_slate_01', 'v1.1 Wang transitions must append starting at local ID 105');
  assert.equal(tileIdAt(160), 'wang_wood_stone_14', 'Final v1.1 Wang transition must sit at local ID 160');
  assert.equal(tileIdAt(161), 'tile_frost_snow', 'v1.4 tile_frost_snow must append at local ID 161 (GID 162)');
  assert.equal(tileIdAt(162), 'tile_astral_obsidian', 'v1.4 tile_astral_obsidian must append at local ID 162 (GID 163)');
  assert.equal(tileIdAt(163), 'wang_slate_snow_01', 'v1.4 slate_snow Wang transitions must append starting at local ID 163');
  assert.equal(tileIdAt(190), 'wang_floor_obsidian_14', 'Final v1.4 Wang transition must sit at local ID 190');
  assert.equal(tileIdAt(191), 'tile_cobble_plaza', 'v1.5 tile_cobble_plaza must append at local ID 191 (GID 192)');
  assert.equal(tileIdAt(192), 'tile_volcanic_basalt', 'v1.5 tile_volcanic_basalt must append at local ID 192 (GID 193)');
  assert.equal(tileIdAt(193), 'wang_grass_cobble_01', 'v1.5 grass_cobble Wang transitions must append starting at local ID 193');
  assert.equal(tileIdAt(220), 'wang_floor_volcanic_14', 'Final v1.5 Wang transition must sit at local ID 220');

  const owSet = ts.wangsets.find(w => w.name === 'Overworld Terrains');
  const dgSet = ts.wangsets.find(w => w.name === 'Dungeon Terrains');
  const inSet = ts.wangsets.find(w => w.name === 'Interior Terrains');
  assert.equal(owSet.colors.length, 8);
  assert.equal(owSet.wangtiles.length, 134, '8 pure + 9*14 transition wangtiles in Overworld Terrains');
  assert.equal(dgSet.colors.length, 5);
  assert.equal(dgSet.wangtiles.length, 61, '5 pure + 4*14 transition wangtiles in Dungeon Terrains');
  assert.equal(inSet.colors.length, 2);
  assert.equal(inSet.wangtiles.length, 16, '2 pure + 14 transition wangtiles in Interior Terrains');
  assert.equal(ACTOR_PRESETS.serpent_moldorm_boss.frame, 'boss_serpent_head_0');
  assert.equal(ACTOR_PRESETS.serpent_moldorm_boss.animKey, 'serpent-head-idle');

  // Verify extractTiledTerrainGrid on sample-overworld.tmj (stacked Ground + Paths)
  const owTerrain = extractTiledTerrainGrid(owTmj);
  assert.equal(owTerrain.width, 20);
  assert.equal(owTerrain.height, 14);
  assert(owTerrain.hazardCount >= 6, `Expected lake & pond hazard cells in sample-overworld, got ${owTerrain.hazardCount}`);
  assert(owTerrain.walkableCount >= 220, `Expected walkable meadow/road/beach cells, got ${owTerrain.walkableCount}`);
  // Road intersection at (9, 5) must resolve to a walkable Grass<->Dirt Wang tile
  assert.equal(owTerrain.walkableGrid[5][9], true);
  assert.equal(owTerrain.hazardGrid[5][9], false);
  assert(owTerrain.tileIds[5][9]?.startsWith('wang_grass_dirt_') || owTerrain.tileIds[5][9] === 'tile_path_dirt');
  // Lake interior at (16, 9) must be non-walkable water hazard
  assert.equal(owTerrain.walkableGrid[9][16], false);
  assert.equal(owTerrain.hazardGrid[9][16], true);

  // Verify extractTiledTerrainGrid on sample-dungeon.tmj (beveled abyss pit + SE wall cutout)
  const dgTmj = JSON.parse(await readFile(resolve(tiledDir, 'sample-dungeon.tmj'), 'utf8'));
  const dgTerrain = extractTiledTerrainGrid(dgTmj);
  assert.equal(dgTerrain.width, 16);
  assert.equal(dgTerrain.height, 12);
  assert.equal(dgTerrain.walkableGrid[4][5], false, 'Pit center (5,4) must be non-walkable');
  assert.equal(dgTerrain.hazardGrid[4][5], true, 'Pit center (5,4) must be hazard');
  assert.equal(dgTerrain.tileIds[4][5], 'tile_dungeon_pit');
  assert(dgTerrain.tileIds[3][5]?.startsWith('wang_floor_pit_'), `Pit north brink (5,3) should be wang_floor_pit_*, got ${dgTerrain.tileIds[3][5]}`);
  assert.equal(dgTerrain.walkableGrid[8][11], false, 'SE cutout (11,8) must be non-walkable');
  assert.equal(dgTerrain.walkableGrid[1][1], true, 'Open dungeon stone (1,1) must be walkable');

  // Verify autoTileWangCornerGrid solves all 16 combinations for Dungeon Terrains & Overworld pairs with 0 unmatched
  const testCorners = [
    [1, 1, 1, 1, 1],
    [1, 2, 2, 1, 1],
    [1, 2, 2, 2, 1],
    [1, 1, 2, 1, 1],
    [1, 1, 1, 1, 1],
  ];
  const solvedDg = autoTileWangCornerGrid(testCorners, dgTmj, {wangSetName: 'Dungeon Terrains'});
  assert.equal(solvedDg.width, 4);
  assert.equal(solvedDg.height, 4);
  assert.equal(solvedDg.unmatchedCount, 0);
  assert.equal(solvedDg.tileIds[1][1], 5, 'All-4-pit corners must map to local tileId 5 (tile_dungeon_pit)');
  assert.equal(solvedDg.tileIds[0][0], 91, 'Single BR pit corner (mask=2) must map to wang_floor_pit_02 (local tileId 91)');

  const solvedOwPaths = autoTileWangCornerGrid(testCorners, owTmj, {
    wangSetName: 'Overworld Terrains',
    omitPureColor: 1,
  });
  assert.equal(solvedOwPaths.unmatchedCount, 0);
  assert.equal(solvedOwPaths.gids[0][3], 0, 'Pure Grass cell omitted when omitPureColor=1');
  assert.equal(solvedOwPaths.tileIds[1][1], 3, 'Pure Dirt cell maps to local tileId 3 (tile_path_dirt)');
});

test('P2.8 sample-sanctum.tmj floor mask (88 marble cells), weatherPreset, WEATHER_PRESETS & headless createDioramaWeatherFX', async () => {
  const sancTmj = JSON.parse(await readFile(resolve(tiledDir, 'sample-sanctum.tmj'), 'utf8'));
  const props = parseTiledProperties(sancTmj.properties);
  assert.equal(props.enclosure, 'dungeon_walls');
  assert.equal(props.wallFaceTile, 'tile_sanctum_wall_face');
  assert.equal(props.wallCapTile, 'tile_interior_wall_cap');
  assert.equal(props.weatherPreset, 'sunmotes');
  const mask = extractTiledFloorMask(sancTmj);
  assert.equal(mask.width, 12);
  assert.equal(mask.height, 8);
  assert.equal(mask.floorCount, 88, '12x8 sanctum minus NW 2x2 and NE 2x2 cutouts must have 88 floor cells');
  assert.equal(mask.floorMask[0][0], false);
  assert.equal(mask.floorMask[0][11], false);
  assert.equal(mask.floorMask[4][6], true);

  assert.equal(inferLightPreset('prop_brazier_unlit'), null);
  assert.equal(inferLightPreset('prop_brazier_lit'), 'torch');
  assert.equal(inferLightPreset('prop_sanctum_altar'), 'lantern');
  assert.equal(inferLightPreset('prop_sanctum_window'), 'lantern');
  assert.equal(inferLightPreset('prop_sanctum_statue'), 'shrine');
  assert.equal(ACTOR_PRESETS.npc_elder.walkAnimPrefix, 'elder-walk');
  assert.equal(ACTOR_PRESETS.arcane_mage.animKey, 'mage-float');

  for (const key of ['none', 'fireflies', 'embers', 'leaves', 'rain', 'snow', 'sunmotes']) {
    assert(WEATHER_PRESETS[key], `Missing WEATHER_PRESETS.${key}`);
  }
  const wx = createDioramaWeatherFX(null, {preset: 'sunmotes'});
  assert.equal(wx.getPreset(), 'sunmotes');
  assert(wx.getState().activeCount >= 16);
  wx.update(0.05);
  wx.setPreset('none');
  assert.equal(wx.getState().activeCount, 0);
  wx.destroy();
});

test('v1.1 diorama.tiled-project, sample-highlands elevation/bridges, new biome Wang sets, and 1-way ledge hop helpers', async () => {
  // 1) Turnkey diorama.tiled-project schema
  const proj = JSON.parse(await readFile(resolve(tiledDir, 'diorama.tiled-project'), 'utf8'));
  assert.equal(proj.compatibilityVersion, 1100);
  assert(Array.isArray(proj.propertyTypes) && proj.propertyTypes.length >= 9);
  const typeNames = new Set(proj.propertyTypes.map(p => p.name));
  for (const req of ['DioramaEnclosure', 'DioramaAmbientPreset', 'DioramaWeatherPreset', 'DioramaJumpDirection', 'DioramaLedge', 'DioramaBridge']) {
    assert(typeNames.has(req), `diorama.tiled-project missing propertyType ${req}`);
  }

  // 2) sample-highlands.tmj elevationGrid + bridgeGrid walkability overrides
  const hlTmj = JSON.parse(await readFile(resolve(tiledDir, 'sample-highlands.tmj'), 'utf8'));
  assert.equal(hlTmj.width, 20);
  assert.equal(hlTmj.height, 14);
  const hlTerrain = extractTiledTerrainGrid(hlTmj);
  assert.equal(hlTerrain.width, 20);
  assert.equal(hlTerrain.height, 14);
  assert.equal(hlTerrain.elevationGrid[2][7], 1, 'Upper plateau path cell (7,2) must inherit Plateau elevation 1');
  assert.equal(hlTerrain.elevationGrid[8][7], 0, 'Lower valley road cell (7,8) must be elevation 0');
  assert(
    hlTerrain.tileIds[2][7]?.startsWith('wang_dirt_slate_') || hlTerrain.tileIds[2][7] === 'tile_path_dirt',
    `Expected upper plateau trail to use Dirt<->Slate Wang tiles, got ${hlTerrain.tileIds[2][7]}`
  );
  // Unbridged river gorge cell (14, 6) stays water hazard
  assert.equal(hlTerrain.bridgeGrid[6][14], false);
  assert.equal(hlTerrain.walkableGrid[6][14], false);
  assert.equal(hlTerrain.hazardGrid[6][14], true);
  // Horizontal rope bridge over river gorge at (14, 8) flips water to dry walkable
  assert.equal(hlTerrain.bridgeGrid[8][14], true, 'Horizontal rope bridge must mark (14,8) as bridge');
  assert.equal(hlTerrain.walkableGrid[8][14], true, 'Horizontal rope bridge must make (14,8) walkable');
  assert.equal(hlTerrain.hazardGrid[8][14], false, 'Horizontal rope bridge must clear water hazard at (14,8)');
  // Vertical rope bridge over SW creek at (3, 10) flips water to dry walkable
  assert.equal(hlTerrain.bridgeGrid[10][3], true, 'Vertical rope bridge must mark (3,10) as bridge');
  assert.equal(hlTerrain.walkableGrid[10][3], true, 'Vertical rope bridge must make (3,10) walkable');
  assert.equal(hlTerrain.hazardGrid[10][3], false, 'Vertical rope bridge must clear water hazard at (3,10)');
  assert(hlTerrain.bridgeCount >= 6, `Expected >= 6 bridge cells (H + V bridges), got ${hlTerrain.bridgeCount}`);

  const hlRawNoBridges = extractTiledTerrainGrid(hlTmj, {applyBridgeOverrides: false});
  assert.equal(hlRawNoBridges.bridgeCount, 0);
  assert.equal(hlRawNoBridges.hazardGrid[8][14], true, 'Without bridge overrides (14,8) is water hazard');
  assert.equal(hlRawNoBridges.hazardGrid[10][3], true, 'Without bridge overrides (3,10) is water hazard');

  // 3) All 4 new v1.1 biome Wang pairs solve with 0 unmatched, and sample-sanctum / sample-inn use them
  const pairCorners = [
    [1, 1, 1, 1],
    [1, 6, 6, 1],
    [1, 6, 1, 1],
    [1, 1, 1, 1],
  ];
  assert.equal(autoTileWangCornerGrid(pairCorners, hlTmj, {wangSetName: 'Overworld Terrains'}).unmatchedCount, 0);
  const dirtSlateCorners = [
    [6, 6, 6, 6],
    [6, 2, 2, 6],
    [6, 2, 6, 6],
    [6, 6, 6, 6],
  ];
  assert.equal(autoTileWangCornerGrid(dirtSlateCorners, hlTmj, {wangSetName: 'Overworld Terrains'}).unmatchedCount, 0);
  const marbleCorners = [
    [1, 1, 1, 1],
    [1, 3, 3, 1],
    [1, 3, 3, 1],
    [1, 1, 1, 1],
  ];
  assert.equal(autoTileWangCornerGrid(marbleCorners, hlTmj, {wangSetName: 'Dungeon Terrains'}).unmatchedCount, 0);
  const interiorCorners = [
    [1, 1, 1, 1],
    [1, 2, 2, 1],
    [1, 2, 1, 1],
    [1, 1, 1, 1],
  ];
  assert.equal(autoTileWangCornerGrid(interiorCorners, hlTmj, {wangSetName: 'Interior Terrains'}).unmatchedCount, 0);

  const sancTerrain = extractTiledTerrainGrid(JSON.parse(await readFile(resolve(tiledDir, 'sample-sanctum.tmj'), 'utf8')));
  assert(
    sancTerrain.tileIds.flat().some(id => id?.startsWith('wang_floor_marble_')),
    'sample-sanctum.tmj should showcase Dungeon Stone <-> Sanctum Marble Wang transitions'
  );
  const innTerrain = extractTiledTerrainGrid(JSON.parse(await readFile(resolve(tiledDir, 'sample-inn.tmj'), 'utf8')));
  assert(
    innTerrain.tileIds.flat().some(id => id?.startsWith('wang_wood_stone_')),
    'sample-inn.tmj should showcase Interior Wood <-> Interior Stone Wang transitions'
  );

  // 4) Pure-ESM 1-way ledge hop planner & stepper
  const ledges = [
    {
      id: 'ledge_mid',
      name: 'cliff_ledge_south_mid',
      x: 512,
      y: 328,
      width: 128,
      height: 64,
      direction: 'south',
      dropTiles: 2,
      elevationDelta: -1,
      oneWayJump: true,
    },
  ];
  // Walking north against a south ledge must return null (1-way!)
  assert.equal(tryTiledLedgeHop({x: 512, y: 296}, 'north', ledges), null);
  // Walking south onto uphill lip initiates parabolic hop
  const plan = tryTiledLedgeHop({x: 512, y: 296}, 'south', ledges, {cellPx: 64, duration: 0.4, arcHeightPx: 40});
  assert(plan !== null, 'Walking south onto south ledge must return a ledge hop plan');
  assert.equal(plan.direction, 'south');
  assert.equal(plan.elevationDelta, -1);
  assert(plan.endY > plan.startY + 90, `Expected hop endY > startY + 90, got ${plan.endY} vs ${plan.startY}`);

  const mid = stepTiledLedgeHop(plan, 0.2);
  assert.equal(mid.done, false);
  assert(mid.z > 35, `Expected parabolic peak arc height > 35px at midpoint, got ${mid.z}`);
  assert(mid.y > plan.startY && mid.y < plan.endY);

  const end = stepTiledLedgeHop(plan, 0.25);
  assert.equal(end.done, true);
  assert.equal(end.y, plan.endY);
  assert(end.z < 1e-6);
});

test('v1.3 hud-kit portrait emotion resolver, input prompt badge & openTiledChest helper', () => {
  assert.equal(PORTRAIT_EMOTION_VARIANTS.hero.determined, 'ui_portrait_hero_determined');
  assert.equal(resolveSpeakerPortrait('hero', 'determined'), 'ui_portrait_hero_determined');
  assert.equal(resolveSpeakerPortrait('hero', 'surprised'), 'ui_portrait_hero_surprised');
  assert.equal(resolveSpeakerPortrait('npc.elder', 'happy'), 'ui_portrait_elder_happy');
  assert.equal(resolveSpeakerPortrait('npc.elder', 'neutral'), 'ui_portrait_elder');
  assert.equal(resolveSpeakerPortrait('npc.elder', 'happy', new Set(['ui_portrait_elder'])), 'ui_portrait_elder');
  assert.equal(resolveSpeakerPortrait('unknown.npc', 'neutral'), 'ui_portrait_elder');

  // Headless createInputPromptBadge safely tracks key/frame/label without Phaser scene
  const badge = createInputPromptBadge(null, {key: 'E', label: '对话'});
  assert.deepEqual(badge.getState(), {key: 'E', frame: 'ui_keycap_e', label: '对话', visible: true, rendered: false});
  assert.equal(badge.setKey('SPACE'), 'ui_keycap_space');
  assert.equal(badge.setKey('ABXY'), 'ui_gamepad_abxy');
  assert.equal(badge.setVisible(false), false);
  badge.destroy();

  // openTiledChest plays chest-open-seq and settles cleanly on finalFrame
  let completeCb = null;
  let lastPlayed = null;
  let currentFrame = 'chest_closed';
  const mockSprite = {
    active: true,
    width: 116,
    displayWidth: 58,
    once(ev, cb) {
      if (ev === 'animationcomplete') completeCb = cb;
    },
    play(key) {
      lastPlayed = key;
    },
    setFrame(f) {
      currentFrame = f;
    },
    setOriginFromFrame() {},
    setScale() {},
  };
  const mockScene = {
    anims: {exists: k => k === 'chest-open-seq'},
    textures: {exists: () => true, get: () => ({has: f => f === 'chest_open'})},
  };
  const res = openTiledChest(mockScene, mockSprite);
  assert.equal(res.played, true);
  assert.equal(lastPlayed, 'chest-open-seq');
  assert(typeof completeCb === 'function');
  completeCb();
  assert.equal(currentFrame, 'chest_open');
});

test('v1.3–v1.6 audio-kit room ambience inference, stings, preload queue & headless hybrid fallback', () => {
  assert.equal(FOLEY_SFX_KEYS.length, 20);
  assert.equal(FOLEY_STING_KEYS.length, 6);
  assert.equal(Object.keys(AMBIENT_LOOP_PRESETS).length, 6);
  assert.equal(inferRoomAmbience('overworld'), 'village');
  assert.equal(inferRoomAmbience('village'), 'village');
  assert.equal(inferRoomAmbience('town_plaza'), 'village');
  assert.equal(inferRoomAmbience('interior'), 'interior');
  assert.equal(inferRoomAmbience('inn'), 'interior');
  assert.equal(inferRoomAmbience('beach'), 'coast');
  assert.equal(inferRoomAmbience('coast'), 'coast');
  assert.equal(inferRoomAmbience('crag'), 'alpine');
  assert.equal(inferRoomAmbience('alpine'), 'alpine');
  assert.equal(inferRoomAmbience('volcanic_sanctum'), 'volcanic');
  assert.equal(inferRoomAmbience('volcanic'), 'volcanic');
  assert.equal(inferRoomAmbience('hall'), 'dungeon');
  assert.equal(inferRoomAmbience('sanctum'), 'dungeon');

  // Verify preloadDioramaAudio queues all 20 foley + 6 stings + 6 ambient .ogg URLs
  const loaded = [];
  const mockLoadScene = {
    load: {audio: (k, url) => loaded.push([k, url])},
    cache: {audio: {exists: () => false}},
  };
  const queued = preloadDioramaAudio(mockLoadScene, {baseUrl: 'assets/diorama'});
  assert.equal(queued.length, 32);
  assert(queued.some(([k, u]) => k === 'diorama-sfx-slash' && u === 'assets/diorama/audio/slash.ogg'));
  assert(queued.some(([k, u]) => k === 'diorama-sfx-boss_roar' && u === 'assets/diorama/audio/boss_roar.ogg'));
  assert(queued.some(([k, u]) => k === 'diorama-sfx-sting_item_fanfare' && u === 'assets/diorama/audio/sting_item_fanfare.ogg'));
  assert(queued.some(([k, u]) => k === 'diorama-sfx-sting_victory_clear' && u === 'assets/diorama/audio/sting_victory_clear.ogg'));
  assert(queued.some(([k, u]) => k === 'diorama-amb-village' && u === 'assets/diorama/audio/ambient_village_breeze.ogg'));
  assert(queued.some(([k, u]) => k === 'diorama-amb-alpine' && u === 'assets/diorama/audio/ambient_alpine_wind.ogg'));
  assert(queued.some(([k, u]) => k === 'diorama-amb-volcanic' && u === 'assets/diorama/audio/ambient_volcanic_forge.ogg'));
  assert.equal(ACTOR_PRESETS.slime_king_boss?.animKey, 'slime-king-idle');
  assert.equal(ACTOR_PRESETS.astral_dragon_boss?.animKey, 'astral-dragon-idle');

  // Verify controller uses loaded foley & stings when unlocked and tracks ambience cleanly
  const playedKeys = [];
  const startedLoops = [];
  const mockPlayScene = {
    cache: {
      audio: {
        exists: k =>
          k === 'diorama-sfx-slash' ||
          k === 'diorama-sfx-sting_item_fanfare' ||
          k === 'diorama-amb-village',
      },
    },
    sound: {
      locked: false,
      play: k => {
        playedKeys.push(k);
        return true;
      },
      add: k => ({
        isPlaying: false,
        play() {
          this.isPlaying = true;
          startedLoops.push(k);
        },
        stop() {
          this.isPlaying = false;
        },
        destroy() {},
      }),
    },
  };
  const ctrl = createDioramaAudioController(mockPlayScene, {sfxCues: {slash: [[440, 220, 0.1]]}});
  assert.equal(ctrl.play('slash'), true);
  assert.equal(ctrl.playSting('sting_item_fanfare'), true);
  assert.deepEqual(playedKeys, ['diorama-sfx-slash', 'diorama-sfx-sting_item_fanfare']);
  assert.equal(ctrl.getState().loadedStingCount, 1);
  assert.equal(ctrl.setAmbience('overworld'), 'village');
  assert.deepEqual(startedLoops, ['diorama-amb-village']);
  assert.equal(ctrl.getState().activeAmbience, 'village');
  assert.equal(ctrl.getState().lastSource, 'foley');
  ctrl.setEnabled(false);
  assert.equal(ctrl.play('slash'), false);
  assert.equal(ctrl.getState().activeAmbience, null);
  ctrl.destroy();

  // Headless null-scene fallback never throws
  const headless = createDioramaAudioController(null, {sfxCues: {}});
  assert.equal(headless.play('slash'), false);
  assert.equal(headless.setAmbience('hall'), 'dungeon');
  assert.equal(headless.getState().loadedFoleyCount, 0);
  headless.destroy();
});
