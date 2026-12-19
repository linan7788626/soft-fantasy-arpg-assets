import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {resolve} from 'node:path';

import {
  ACTOR_PRESETS,
  extractTiledFloorMask,
  parseTiledProperties,
  resolveTiledObjectAnchor,
} from '../../Prototypes/PhaserDungeon/sdk/tiled-loader.js';
import {compileDioramaWallLayout} from '../../Prototypes/PhaserDungeon/sdk/wall-baker.js';
import {
  LIGHT_PRESETS,
  applyDioramaCameraFX,
  createDioramaPointLightRig,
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

  for (const npcType of ['npc_elder', 'npc_shopkeeper', 'npc_blacksmith', 'npc_villager']) {
    assert(ACTOR_PRESETS[npcType]?.frame, `Missing ACTOR_PRESETS.${npcType}.frame`);
    assert(ACTOR_PRESETS[npcType]?.animKey, `Missing ACTOR_PRESETS.${npcType}.animKey`);
    assert(ACTOR_PRESETS[npcType]?.talkAnimKey, `Missing ACTOR_PRESETS.${npcType}.talkAnimKey`);
  }
});

test('fx-kit inferLightPreset & Canvas fallback guards stay safe without WebGL', () => {
  assert.equal(inferLightPreset('wall_torch'), 'torch');
  assert.equal(inferLightPreset('prop_lantern'), 'lantern');
  assert.equal(inferLightPreset('prop_forest_glow_mushrooms'), 'mushroom_glow');
  assert.equal(inferLightPreset('prop_forest_shrine'), 'shrine');
  assert.equal(inferLightPreset('arena_portal'), 'portal');
  assert.equal(inferLightPreset('crystal_switch'), 'crystal_blue');
  assert.equal(inferLightPreset('prop_barrel'), null);
  assert(LIGHT_PRESETS.torch.radius > 0);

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
