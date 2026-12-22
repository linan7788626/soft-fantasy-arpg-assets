// Automated verification for the Phaser 4 Multi-Page MultiAtlas, WebP SDK & runtime showcase.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {readFile, stat} from 'node:fs/promises';
import {createServer} from 'node:http';
import {extname, resolve} from 'node:path';
import {chromium} from 'playwright';

const rootDir = resolve('.');
const phaserDir = resolve(rootDir, 'Prototypes/PhaserDungeon');
const assetsDir = resolve(phaserDir, 'assets');
const distPhaserDir = resolve(rootDir, 'dist/phaser');
const catalogPath = resolve(rootDir, 'Assets/NLI_Prototype_Kit/Documentation/sprite-catalog.json');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.tmj': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.css': 'text/css; charset=utf-8',
  '.tsx': 'application/xml; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
  '.ogg': 'audio/ogg',
};

function deriveExpectedPackFromCatalog(catalog) {
  const expectedFrames = new Set();
  const expectedTiles = new Map();

  const addFrame = name => {
    assert(!expectedFrames.has(name), `Duplicate expected packed frame in catalog: ${name}`);
    expectedFrames.add(name);
  };

  for (const asset of catalog.assets) {
    if (asset.role === 'tile') {
      assert(asset.tileExport && asset.tileExport.out, `Tile asset missing tileExport: ${asset.id}`);
      expectedTiles.set(asset.id, {
        out: asset.tileExport.out,
        width: Number(asset.tileExport.width),
        height: Number(asset.tileExport.height),
      });
    } else if (asset.role === 'sprite') {
      addFrame(asset.id);
    }
  }

  for (const [groupKey, kindName] of [
    ['walks', 'walk'],
    ['pushes', 'push'],
    ['idles', 'idle'],
  ]) {
    const group = catalog.clips?.[groupKey] || {};
    for (const [direction, clip] of Object.entries(group)) {
      for (const frame of clip.frames) {
        addFrame(`hero_${kindName}_${direction}_${frame.index}`);
      }
    }
  }

  const heroActions = catalog.combat?.heroActions || {};
  for (const [direction, actions] of Object.entries(heroActions)) {
    for (const actionName of ['attack', 'hurt']) {
      const poses = actions[actionName] || [];
      for (let idx = 0; idx < poses.length; idx++) {
        addFrame(`hero_${actionName}_${direction}_${idx}`);
      }
    }
  }

  for (const sheet of catalog.animSheets || []) {
    for (const frame of sheet.frames || []) {
      addFrame(frame.name);
    }
  }

  return {expectedFrames, expectedTiles};
}

async function verifyStaticMultiAtlasAndConfig(catalog, atlas, config) {
  for (const jsFile of [
    'game.js',
    'sim.js',
    'audio.js',
    'strings.js',
    'sdk/diorama-phaser.js',
    'sdk/wall-baker.js',
    'sdk/hud-kit.js',
    'sdk/fx-kit.js',
    'sdk/tiled-loader.js',
    'sdk/audio-kit.js',
    'sdk/starter-scene-example.js',
  ]) {
    execFileSync(process.execPath, ['--check', resolve(phaserDir, jsFile)]);
  }

  const {expectedFrames, expectedTiles} = deriveExpectedPackFromCatalog(catalog);

  assert(Array.isArray(atlas.textures) && atlas.textures.length >= 1, 'MultiAtlas must contain >= 1 texture page');
  assert(
    Array.isArray(config.stats?.atlas_pages) && config.stats.atlas_pages.length === atlas.textures.length,
    `stats.atlas_pages length (${config.stats?.atlas_pages?.length}) must match atlas.textures length (${atlas.textures.length})`
  );
  assert(
    config.stats.packed_bytes < 30 * 1024 * 1024,
    `Packed Phaser PNG assets exceed 30 MB ceiling: ${config.stats.packed_bytes}`
  );
  assert(config.stats.savings_percent >= 88, `Expected >= 88% size reduction, got ${config.stats.savings_percent}%`);

  // Verify standalone WebP consumer bundle in dist/phaser/
  const distPack = JSON.parse(await readFile(resolve(distPhaserDir, 'diorama-pack.json'), 'utf8'));
  const distAtlas = JSON.parse(await readFile(resolve(distPhaserDir, 'diorama-atlas.json'), 'utf8'));
  assert.equal(distPack.phaserMajor, 4, 'dist/phaser/diorama-pack.json must target phaserMajor === 4');
  assert(
    distPack.stats.packed_webp_bytes < 7.5 * 1024 * 1024,
    `dist/phaser WebP payload exceeds 7.5 MB ceiling: ${distPack.stats.packed_webp_bytes}`
  );
  assert(
    distPack.stats.savings_percent >= 95,
    `Expected >= 95% WebP savings vs raw kit, got ${distPack.stats.savings_percent}%`
  );
  assert.equal(distAtlas.textures.length, atlas.textures.length, 'WebP MultiAtlas page count must match PNG MultiAtlas');
  const distFrames = new Set();
  for (const tex of distAtlas.textures) {
    assert(tex.image.endsWith('.webp'), `Expected .webp atlas page in dist/phaser, got ${tex.image}`);
    const st = await stat(resolve(distPhaserDir, tex.image));
    assert(st.size > 10_000, `WebP atlas page too small: ${tex.image}`);
    for (const fr of tex.frames) distFrames.add(fr.filename);
  }
  assert.equal(distFrames.size, expectedFrames.size, 'dist/phaser WebP MultiAtlas frame count mismatch');
  for (const [tileId, relWebp] of Object.entries(distPack.textures.tiles)) {
    assert(relWebp.endsWith('.webp'), `Expected .webp tile for ${tileId}, got ${relWebp}`);
    const st = await stat(resolve(distPhaserDir, relWebp));
    assert(st.size > 0, `Missing WebP tile: ${relWebp}`);
  }
  const dtsText = await readFile(resolve(distPhaserDir, 'diorama-phaser.d.ts'), 'utf8');
  assert(dtsText.includes('export type DioramaAssetId ='), 'diorama-phaser.d.ts missing DioramaAssetId union');
  assert(dtsText.includes('export type DioramaAnimKey ='), 'diorama-phaser.d.ts missing DioramaAnimKey union');
  assert(dtsText.includes('export function preloadDioramaPack('), 'diorama-phaser.d.ts missing preloadDioramaPack');
  assert(dtsText.includes('export function applyDioramaCameraFX('), 'diorama-phaser.d.ts missing applyDioramaCameraFX');
  assert(dtsText.includes('export function createDioramaPointLightRig('), 'diorama-phaser.d.ts missing createDioramaPointLightRig');
  assert(dtsText.includes('export function buildDioramaTiledRoom('), 'diorama-phaser.d.ts missing buildDioramaTiledRoom');
  assert(dtsText.includes('export function spawnTiledObjects('), 'diorama-phaser.d.ts missing spawnTiledObjects');
  assert(dtsText.includes('export function updateTiledNpcWander('), 'diorama-phaser.d.ts missing updateTiledNpcWander');
  assert(dtsText.includes('export function createDioramaAmbientOverlay('), 'diorama-phaser.d.ts missing createDioramaAmbientOverlay');
  assert(dtsText.includes('export function extractTiledTerrainGrid('), 'diorama-phaser.d.ts missing extractTiledTerrainGrid');
  assert(dtsText.includes('export function autoTileWangCornerGrid('), 'diorama-phaser.d.ts missing autoTileWangCornerGrid');
  assert(dtsText.includes('export function tryTiledLedgeHop('), 'diorama-phaser.d.ts missing tryTiledLedgeHop');
  assert(dtsText.includes('export function stepTiledLedgeHop('), 'diorama-phaser.d.ts missing stepTiledLedgeHop');
  assert(dtsText.includes('elevationGrid: number[][];'), 'diorama-phaser.d.ts missing elevationGrid');
  assert(dtsText.includes('bridgeGrid: boolean[][];'), 'diorama-phaser.d.ts missing bridgeGrid');
  assert(dtsText.includes('export function createDioramaWeatherFX('), 'diorama-phaser.d.ts missing createDioramaWeatherFX');
  assert(dtsText.includes('export function resolveSpeakerPortrait('), 'diorama-phaser.d.ts missing resolveSpeakerPortrait');
  assert(dtsText.includes('export function createInputPromptBadge('), 'diorama-phaser.d.ts missing createInputPromptBadge');
  assert(dtsText.includes('export function openTiledChest('), 'diorama-phaser.d.ts missing openTiledChest');
  assert(dtsText.includes('export function preloadDioramaAudio('), 'diorama-phaser.d.ts missing preloadDioramaAudio');
  assert(dtsText.includes('export function createDioramaAudioController('), 'diorama-phaser.d.ts missing createDioramaAudioController');
  assert(dtsText.includes('export function inferRoomAmbience('), 'diorama-phaser.d.ts missing inferRoomAmbience');
  for (const distJs of [
    'diorama-phaser.js',
    'wall-baker.js',
    'hud-kit.js',
    'fx-kit.js',
    'tiled-loader.js',
    'audio-kit.js',
    'starter-scene-example.js',
  ]) {
    execFileSync(process.execPath, ['--check', resolve(distPhaserDir, distJs)]);
  }
  const distPkg = JSON.parse(await readFile(resolve(distPhaserDir, 'package.json'), 'utf8'));
  assert.equal(distPkg.name, '@nli/diorama-phaser-sdk');
  assert.equal(distPkg.type, 'module');
  for (const sub of ['.', './wall-baker', './hud-kit', './tiled-loader', './fx-kit', './audio-kit', './pack.json', './core-pack.json', './audio-manifest.json']) {
    assert(distPkg.exports?.[sub], `dist/phaser/package.json missing export "${sub}"`);
  }
  const distReadme = await readFile(resolve(distPhaserDir, 'README.md'), 'utf8');
  assert(distReadme.includes('pyquest'), 'dist/phaser/README.md should document pyquest setup');
  assert(distReadme.includes('diorama-core-pack.json'), 'dist/phaser/README.md should document Core tier loading');

  // Verify opt-in Foley .ogg audio sub-pack (< 450 KB total, 20 SFX + 6 stings + 6 seamless loops)
  const audioManifest = JSON.parse(await readFile(resolve(distPhaserDir, 'audio/audio-manifest.json'), 'utf8'));
  assert.equal(audioManifest.version, '1.6.0-curated-diorama-pack', 'audio-manifest.json must match v1.6.0-curated-diorama-pack');
  assert.equal(audioManifest.codec, 'opus-ogg');
  assert.equal(Object.keys(audioManifest.sfx || {}).length, 20, 'Expected 20 foley SFX .ogg files');
  assert.equal(Object.keys(audioManifest.stings || {}).length, 6, 'Expected 6 Zelda-style musical sting .ogg files');
  assert.equal(Object.keys(audioManifest.ambience || {}).length, 6, 'Expected 6 seamless ambient .ogg loops');
  assert(audioManifest.totalBytes > 10_000 && audioManifest.totalBytes < 450 * 1024, `Foley audio sub-pack bytes out of budget: ${audioManifest.totalBytes}`);
  for (const entry of [
    ...Object.values(audioManifest.sfx),
    ...Object.values(audioManifest.stings),
    ...Object.values(audioManifest.ambience),
  ]) {
    const stDist = await stat(resolve(distPhaserDir, entry.file));
    const stShow = await stat(resolve(assetsDir, entry.file));
    assert(stDist.size > 500 && stShow.size === stDist.size, `Missing or mismatched audio file: ${entry.file}`);
  }

  // Verify zero-duplication Core WebP tier (< 3.5 MB, shares leading pages of diorama-atlas.json)
  const corePack = JSON.parse(await readFile(resolve(distPhaserDir, 'diorama-core-pack.json'), 'utf8'));
  const coreAtlas = JSON.parse(await readFile(resolve(distPhaserDir, 'diorama-core-atlas.json'), 'utf8'));
  assert.equal(corePack.version, '1.6.0-curated-diorama-pack', 'Core pack must match v1.6.0-curated-diorama-pack');
  assert.equal(corePack.tier, 'core', 'Core pack tier field must equal "core"');
  assert.equal(corePack.textures?.atlas, 'diorama-core-atlas.json');
  assert(
    corePack.stats.packed_webp_bytes < 3.5 * 1024 * 1024,
    `Core WebP payload exceeds 3.5 MB budget: ${corePack.stats.packed_webp_bytes}`
  );
  assert(
    Array.isArray(coreAtlas.textures) && coreAtlas.textures.length >= 1 && coreAtlas.textures.length < distAtlas.textures.length,
    `Core atlas page count (${coreAtlas.textures?.length}) must be strictly smaller than Full (${distAtlas.textures.length})`
  );
  const coreFrames = new Set();
  for (let i = 0; i < coreAtlas.textures.length; i++) {
    assert.equal(
      coreAtlas.textures[i].image,
      distAtlas.textures[i].image,
      `Core atlas page ${i} must share leading WebP image ${distAtlas.textures[i].image} with zero duplication`
    );
    for (const fr of coreAtlas.textures[i].frames) coreFrames.add(fr.filename);
  }
  assert.equal(coreFrames.size, corePack.stats.total_frames, 'Core atlas frame count must match corePack.stats.total_frames');
  for (const reqFrame of ['hero_idle_south_0', 'hud_heart_full', 'ui_portrait_hero', 'item_sword_01']) {
    assert(coreFrames.has(reqFrame), `Core WebP atlas missing essential frame: ${reqFrame}`);
  }
  assert(Array.isArray(corePack.anims) && corePack.anims.length >= 60, 'Core pack must expose >= 60 animations');
  for (const anim of corePack.anims) {
    for (const f of anim.frames) {
      assert(coreFrames.has(f), `Core animation "${anim.key}" references non-core frame "${f}"`);
    }
  }

  // Verify unified offline root preview.html catalog (< 250 KB, zero base64 blobs)
  const previewPath = resolve(rootDir, 'preview.html');
  const previewStat = await stat(previewPath);
  assert(previewStat.size > 5_000 && previewStat.size < 250 * 1024, `Root preview.html size out of bounds: ${previewStat.size}`);
  const previewHtml = await readFile(previewPath, 'utf8');
  assert(previewHtml.includes('1.6.0-curated-diorama-pack'), 'Root preview.html missing 1.6.0-curated-diorama-pack version');
  assert(!previewHtml.includes('data:image/png;base64') && !previewHtml.includes('data:image/jpeg;base64'), 'preview.html must not embed base64 image blobs');

  // Verify Tiled .tsx / .tmj / .tiled-project bundle in both Prototypes/PhaserDungeon/assets/tiled and dist/phaser/tiled
  for (const tiledRoot of [resolve(assetsDir, 'tiled'), resolve(distPhaserDir, 'tiled')]) {
    for (const f of [
      'diorama-terrain.png',
      'diorama-terrain.tsx',
      'diorama-objects.tsx',
      'diorama.tiled-project',
      'sample-overworld.tmj',
      'sample-dungeon.tmj',
      'sample-interior.tmj',
      'sample-forge.tmj',
      'sample-inn.tmj',
      'sample-sanctum.tmj',
      'sample-highlands.tmj',
      'sample-town-plaza.tmj',
      'sample-volcanic-sanctum.tmj',
    ]) {
      const st = await stat(resolve(tiledRoot, f));
      assert(st.size > 100, `Missing or empty Tiled artifact: ${tiledRoot}/${f}`);
    }
    const tiledProj = JSON.parse(await readFile(resolve(tiledRoot, 'diorama.tiled-project'), 'utf8'));
    assert(Array.isArray(tiledProj.propertyTypes) && tiledProj.propertyTypes.length >= 9, `Invalid diorama.tiled-project in ${tiledRoot}`);
    const owMap = JSON.parse(await readFile(resolve(tiledRoot, 'sample-overworld.tmj'), 'utf8'));
    const terrainTsx = await readFile(resolve(tiledRoot, 'diorama-terrain.tsx'), 'utf8');
    assert(terrainTsx.includes('tilecount="221"'), `Expected 221 tiles in ${tiledRoot}/diorama-terrain.tsx`);
    assert(terrainTsx.includes('<wangsets>'), `Missing <wangsets> in ${tiledRoot}/diorama-terrain.tsx`);
    assert(terrainTsx.includes('name="Overworld Terrains"'), `Missing Overworld Terrains wangset in ${tiledRoot}/diorama-terrain.tsx`);
    assert(terrainTsx.includes('name="Dungeon Terrains"'), `Missing Dungeon Terrains wangset in ${tiledRoot}/diorama-terrain.tsx`);
    assert(terrainTsx.includes('name="Interior Terrains"'), `Missing Interior Terrains wangset in ${tiledRoot}/diorama-terrain.tsx`);
    assert(terrainTsx.includes('name="Frost Snow"'), `Missing Frost Snow Wang color in ${tiledRoot}/diorama-terrain.tsx`);
    assert(terrainTsx.includes('name="Astral Obsidian"'), `Missing Astral Obsidian Wang color in ${tiledRoot}/diorama-terrain.tsx`);
    assert(terrainTsx.includes('name="Cobble Plaza"'), `Missing Cobble Plaza Wang color in ${tiledRoot}/diorama-terrain.tsx`);
    assert(terrainTsx.includes('name="Volcanic Basalt"'), `Missing Volcanic Basalt Wang color in ${tiledRoot}/diorama-terrain.tsx`);
    assert.equal(owMap.width, 20);
    assert.equal(owMap.height, 14);
    assert.equal(owMap.tilesets?.[0]?.name, 'diorama-terrain', 'sample-overworld.tmj must embed diorama-terrain tileset');
    assert.equal(owMap.tilesets?.[0]?.tilecount, 221);
    assert.equal(owMap.tilesets?.[0]?.wangsets?.length, 3);
    assert.equal(owMap.tilesets?.[0]?.margin, 2);
    assert.equal(owMap.tilesets?.[0]?.spacing, 4);
    const hlMap = JSON.parse(await readFile(resolve(tiledRoot, 'sample-highlands.tmj'), 'utf8'));
    assert.equal(hlMap.width, 20);
    assert.equal(hlMap.height, 14);
    const hlLayerNames = hlMap.layers.map(l => l.name);
    for (const req of ['Ground', 'Plateau', 'Paths', 'Props', 'Entities', 'Triggers']) {
      assert(hlLayerNames.includes(req), `sample-highlands.tmj missing layer "${req}"`);
    }
    const owLayerNames = owMap.layers.map(l => l.name);
    for (const req of ['Ground', 'Paths', 'Props', 'Entities', 'Triggers']) {
      assert(owLayerNames.includes(req), `sample-overworld.tmj missing layer "${req}"`);
    }
    const dgMap = JSON.parse(await readFile(resolve(tiledRoot, 'sample-dungeon.tmj'), 'utf8'));
    assert.equal(dgMap.width, 16);
    assert.equal(dgMap.height, 12);
    assert.equal(dgMap.tilesets?.[0]?.name, 'diorama-terrain', 'sample-dungeon.tmj must embed diorama-terrain tileset');
    const dgLayerNames = dgMap.layers.map(l => l.name);
    for (const req of ['Floor', 'Walls', 'Props', 'Entities', 'Triggers']) {
      assert(dgLayerNames.includes(req), `sample-dungeon.tmj missing layer "${req}"`);
    }
    const inMap = JSON.parse(await readFile(resolve(tiledRoot, 'sample-interior.tmj'), 'utf8'));
    assert.equal(inMap.width, 12);
    assert.equal(inMap.height, 8);
    assert.equal(inMap.tilesets?.[0]?.name, 'diorama-terrain', 'sample-interior.tmj must embed diorama-terrain tileset');
    const inLayerNames = inMap.layers.map(l => l.name);
    for (const req of ['Floor', 'Walls', 'Props', 'Entities', 'Triggers']) {
      assert(inLayerNames.includes(req), `sample-interior.tmj missing layer "${req}"`);
    }
    const fgMap = JSON.parse(await readFile(resolve(tiledRoot, 'sample-forge.tmj'), 'utf8'));
    assert.equal(fgMap.width, 12);
    assert.equal(fgMap.height, 8);
    assert.equal(fgMap.tilesets?.[0]?.name, 'diorama-terrain', 'sample-forge.tmj must embed diorama-terrain tileset');
    const fgLayerNames = fgMap.layers.map(l => l.name);
    for (const req of ['Floor', 'Walls', 'Props', 'Entities', 'Triggers']) {
      assert(fgLayerNames.includes(req), `sample-forge.tmj missing layer "${req}"`);
    }
    const innMap = JSON.parse(await readFile(resolve(tiledRoot, 'sample-inn.tmj'), 'utf8'));
    assert.equal(innMap.width, 12);
    assert.equal(innMap.height, 8);
    assert.equal(innMap.tilesets?.[0]?.name, 'diorama-terrain', 'sample-inn.tmj must embed diorama-terrain tileset');
    const innLayerNames = innMap.layers.map(l => l.name);
    for (const req of ['Floor', 'Walls', 'Props', 'Entities', 'Triggers']) {
      assert(innLayerNames.includes(req), `sample-inn.tmj missing layer "${req}"`);
    }
  }

  const configTiles = config.textures?.tiles || {};
  assert.deepEqual(
    Object.keys(configTiles).sort(),
    [...expectedTiles.keys()].sort(),
    'config.textures.tiles keys must match role=="tile" entries in sprite-catalog.json'
  );
  for (const [tileId, spec] of expectedTiles.entries()) {
    assert.equal(configTiles[tileId], spec.out, `Tile output mismatch for ${tileId}`);
    const tileStat = await stat(resolve(assetsDir, spec.out));
    assert(tileStat.size > 0, `Tile JPEG empty or missing: ${spec.out}`);
  }

  const frameNames = new Set();
  const frameByName = new Map();
  const rectsByPage = new Map();

  for (let i = 0; i < atlas.textures.length; i++) {
    const tex = atlas.textures[i];
    const pageStat = config.stats.atlas_pages[i];
    assert.equal(pageStat.image, tex.image, `stats.atlas_pages[${i}].image mismatch`);
    assert.deepEqual(pageStat.size, [tex.size.w, tex.size.h], `stats.atlas_pages[${i}].size mismatch`);
    assert.equal(pageStat.frames, tex.frames.length, `stats.atlas_pages[${i}].frames mismatch`);

    const pngPath = resolve(assetsDir, tex.image);
    const st = await stat(pngPath);
    assert(st.size > 50_000, `Atlas PNG too small: ${tex.image}`);
    assert(tex.size.w <= 2048 && tex.size.h <= 2048, `Atlas page exceeds 2048x2048: ${tex.image}`);

    const placed = [];
    for (const fr of tex.frames) {
      assert(!frameNames.has(fr.filename), `Duplicate frame name across atlas pages: ${fr.filename}`);
      frameNames.add(fr.filename);
      frameByName.set(fr.filename, fr);
      const {x, y, w, h} = fr.frame;
      assert(x >= 0 && y >= 0 && w > 0 && h > 0, `Invalid frame rect: ${fr.filename}`);
      assert(x + w <= tex.size.w && y + h <= tex.size.h, `Frame out of atlas bounds: ${fr.filename}`);
      assert(fr.anchor.x >= 0 && fr.anchor.x <= 1 && fr.anchor.y >= 0 && fr.anchor.y <= 1, `Invalid anchor: ${fr.filename}`);

      for (const prev of placed) {
        const overlaps = x < prev.x + prev.w && x + w > prev.x && y < prev.y + prev.h && y + h > prev.y;
        assert(!overlaps, `Overlapping atlas frames on ${tex.image}: ${fr.filename} and ${prev.filename}`);
      }
      placed.push({filename: fr.filename, x, y, w, h});
    }
    rectsByPage.set(tex.image, {size: tex.size, frames: placed});
  }

  const missingFrames = [...expectedFrames].filter(f => !frameNames.has(f));
  const extraFrames = [...frameNames].filter(f => !expectedFrames.has(f));
  assert.deepEqual(missingFrames, [], `Missing catalog frames in MultiAtlas: ${missingFrames.join(', ')}`);
  assert.deepEqual(extraFrames, [], `Unexpected extra frames in MultiAtlas: ${extraFrames.join(', ')}`);
  for (const retiredRef of [
    'npc_elder',
    'enemy_bat',
    'boss_golem',
    'ref_enemy_boar',
    'ref_enemy_goblin',
    'ref_enemy_mushroom',
    'ref_enemy_skeleton',
    'ref_boss_crimson_knight',
  ]) {
    assert(!frameNames.has(retiredRef), `Static stand-in ref "${retiredRef}" must be excluded from PNG MultiAtlas`);
    assert(!distFrames.has(retiredRef), `Static stand-in ref "${retiredRef}" must be excluded from WebP MultiAtlas`);
  }
  for (const newProp of [
    'prop_cliff_ledge_south',
    'prop_cliff_corner_sw',
    'prop_cliff_face_segment',
    'prop_cliff_waterfall_mouth',
    'prop_bridge_rope_h',
    'prop_bridge_rope_v',
  ]) {
    assert(frameNames.has(newProp), `Missing v1.1 elevation prop in PNG MultiAtlas: ${newProp}`);
    assert(distFrames.has(newProp), `Missing v1.1 elevation prop in WebP MultiAtlas: ${newProp}`);
  }
  assert.equal(
    config.stats.total_frames,
    frameNames.size,
    `stats.total_frames (${config.stats.total_frames}) !== actual packed frame count (${frameNames.size})`
  );

  assert(config.anims.length >= 21, `Expected >= 21 Phaser animations, got ${config.anims.length}`);
  for (const anim of config.anims) {
    assert(anim.frames.length >= 1, `Empty animation: ${anim.key}`);
    for (const f of anim.frames) {
      assert(frameNames.has(f), `Animation ${anim.key} references missing frame ${f}`);
    }
  }

  // Uniform 2x world-density actor packing & head-centered idle/breathe alignment assertions
  assert.equal(config.atlasDensity, 2, `Expected config.atlasDensity === 2, got ${config.atlasDensity}`);
  const actorScale = 1 / config.atlasDensity;
  for (const dir of ['east', 'south', 'west', 'north']) {
    const idleFr = frameByName.get(`hero_idle_${dir}_0`);
    const breatheFr = frameByName.get(`hero_breathe_${dir}_0`);
    assert(idleFr && breatheFr, `Missing idle/breathe frame for direction ${dir}`);
    const idleH = idleFr.frame.h * actorScale;
    const breatheH = breatheFr.frame.h * actorScale;
    assert(idleH >= 99 && idleH <= 104, `hero_idle_${dir}_0 rendered height out of [99, 104]: ${idleH}`);
    assert(breatheH >= 99 && breatheH <= 104, `hero_breathe_${dir}_0 rendered height out of [99, 104]: ${breatheH}`);
    assert(
      Math.abs(idleH - breatheH) <= 2.5,
      `hero_idle_${dir}_0 (${idleH}) vs hero_breathe_${dir}_0 (${breatheH}) height drift > 2.5px`
    );
    assert(
      Math.abs(idleFr.anchor.x - breatheFr.anchor.x) <= 0.01,
      `hero_idle_${dir}_0 anchor.x (${idleFr.anchor.x}) vs hero_breathe_${dir}_0 (${breatheFr.anchor.x}) drift > 0.01`
    );

    const walkClip = catalog.clips.walks[dir];
    for (const frame of walkClip.frames) {
      const walkFr = frameByName.get(`hero_walk_${dir}_${frame.index}`);
      assert(walkFr, `Missing hero_walk_${dir}_${frame.index}`);
      const expectedW = frame.rect[2] * walkClip.pixelScale;
      const expectedH = frame.rect[3] * walkClip.pixelScale;
      assert(
        Math.abs(walkFr.frame.w * actorScale - expectedW) <= 0.6,
        `hero_walk_${dir}_${frame.index} rendered width ${walkFr.frame.w * actorScale} !== ${expectedW}`
      );
      assert(
        Math.abs(walkFr.frame.h * actorScale - expectedH) <= 0.6,
        `hero_walk_${dir}_${frame.index} rendered height ${walkFr.frame.h * actorScale} !== ${expectedH}`
      );
    }
  }

  const golemIdle0 = frameByName.get('boss_golem_idle_0');
  const golemAtk0 = frameByName.get('boss_golem_attack_0');
  const golemAtk1 = frameByName.get('boss_golem_attack_1');
  const golemAtk3 = frameByName.get('boss_golem_attack_3');
  assert(golemIdle0 && golemAtk0 && golemAtk1 && golemAtk3, 'Missing Boss Golem anim frames');
  const golemIdleW = golemIdle0.frame.w * actorScale;
  const golemAtk3W = golemAtk3.frame.w * actorScale;
  assert(golemIdleW >= 114 && golemIdleW <= 118, `boss_golem_idle_0 width out of [114, 118]: ${golemIdleW}`);
  assert(golemAtk3W >= 114 && golemAtk3W <= 118, `boss_golem_attack_3 width out of [114, 118]: ${golemAtk3W}`);
  assert(
    (golemAtk1.frame.h - golemAtk0.frame.h) * actorScale >= 15,
    `boss_golem_attack_1 should reach >= 15px taller than attack_0`
  );
  assert(
    golemAtk1.frame.w * actorScale >= 106,
    `boss_golem_attack_1 torso width shrunk below 106px: ${golemAtk1.frame.w * actorScale}`
  );

  // Phase 3: verify NS vs Side enemy rendered height parity (<= 3.5px) and all 5 VFX flipbook anims
  for (const [sideFrame, nsFrame, label] of [
    ['enemy_boar_anim_0', 'enemy_boar_ns_0', 'Boar'],
    ['enemy_goblin_anim_0', 'enemy_goblin_ns_0', 'Goblin'],
    ['enemy_skeleton_anim_0', 'enemy_skeleton_ns_0', 'Skeleton'],
    ['enemy_mage_anim_0', 'enemy_mage_ns_0', 'Arcane Mage'],
    ['boss_crimson_knight_idle_0', 'boss_crimson_knight_ns_0', 'Crimson Knight'],
  ]) {
    const sFr = frameByName.get(sideFrame);
    const nFr = frameByName.get(nsFrame);
    assert(sFr && nFr, `Missing ${label} side/NS frames (${sideFrame}, ${nsFrame})`);
    const drift = Math.abs((nFr.frame.h - sFr.frame.h) * actorScale);
    assert(drift <= 3.5, `${label} NS vs Side height drift ${drift.toFixed(2)}px exceeds 3.5px`);
  }
  const animKeys = new Set(config.anims.map(a => a.key));
  for (const vfxAnim of ['vfx-slash-arc', 'vfx-bomb-explosion', 'vfx-bush-leaves', 'vfx-water-splash', 'vfx-pickup-sparkle']) {
    assert(animKeys.has(vfxAnim), `Missing Phase 3 VFX flipbook anim: ${vfxAnim}`);
  }
  assert.equal(config.vfxAnimMap?.vfx_slash, 'vfx-slash-arc');
  assert.equal(config.vfxAnimMap?.vfx_explosion, 'vfx-bomb-explosion');
  assert.equal(config.vfxAnimMap?.vfx_leaves, 'vfx-bush-leaves');
  assert.equal(config.vfxAnimMap?.vfx_water_splash, 'vfx-water-splash');
  assert.equal(config.vfxAnimMap?.vfx_sparks, 'vfx-pickup-sparkle');

  // P2.3 + P2.4 + P2.5: Verify Town NPC height calibration ([58, 74]px) & idle-vs-walk height parity (<= 3.0px)
  for (const [frameName, label] of [
    ['npc_elder_anim_0', 'Elder Idle'],
    ['npc_elder_walk_side_0', 'Elder Walk Side'],
    ['npc_elder_walk_ns_0', 'Elder Walk NS'],
    ['npc_shopkeeper_anim_0', 'Shopkeeper Idle'],
    ['npc_shopkeeper_walk_side_0', 'Shopkeeper Walk Side'],
    ['npc_shopkeeper_walk_ns_0', 'Shopkeeper Walk NS'],
    ['npc_blacksmith_anim_0', 'Blacksmith Idle'],
    ['npc_blacksmith_walk_side_0', 'Blacksmith Walk Side'],
    ['npc_blacksmith_walk_ns_0', 'Blacksmith Walk NS'],
    ['npc_villager_anim_0', 'Villager Idle'],
    ['npc_villager_walk_side_0', 'Villager Walk Side'],
    ['npc_villager_walk_ns_0', 'Villager Walk NS'],
    ['npc_guard_anim_0', 'Town Guard Idle'],
    ['npc_guard_walk_side_0', 'Town Guard Walk Side'],
    ['npc_guard_walk_ns_0', 'Town Guard Walk NS'],
  ]) {
    const fr = frameByName.get(frameName);
    assert(fr, `Missing Town NPC frame: ${frameName}`);
    const hPx = fr.frame.h * actorScale;
    assert(hPx >= 58 && hPx <= 74, `${label} NPC rendered height ${hPx.toFixed(1)}px out of [58, 74]`);
  }
  for (const [idleName, sideName, nsName, label] of [
    ['npc_elder_anim_0', 'npc_elder_walk_side_0', 'npc_elder_walk_ns_0', 'Elder'],
    ['npc_shopkeeper_anim_0', 'npc_shopkeeper_walk_side_0', 'npc_shopkeeper_walk_ns_0', 'Shopkeeper'],
    ['npc_blacksmith_anim_0', 'npc_blacksmith_walk_side_0', 'npc_blacksmith_walk_ns_0', 'Blacksmith'],
    ['npc_villager_anim_0', 'npc_villager_walk_side_0', 'npc_villager_walk_ns_0', 'Villager'],
    ['npc_guard_anim_0', 'npc_guard_walk_side_0', 'npc_guard_walk_ns_0', 'Town Guard'],
  ]) {
    const ih = frameByName.get(idleName).frame.h * actorScale;
    const sh = frameByName.get(sideName).frame.h * actorScale;
    const nh = frameByName.get(nsName).frame.h * actorScale;
    assert(
      Math.max(Math.abs(ih - sh), Math.abs(ih - nh), Math.abs(sh - nh)) <= 3.0,
      `${label} idle/side/NS height drift exceeds 3.0px (idle=${ih.toFixed(1)}, side=${sh.toFixed(1)}, ns=${nh.toFixed(1)})`
    );
  }
  for (const npcAnim of [
    'elder-idle',
    'elder-talk',
    'elder-walk-side',
    'elder-walk-south',
    'elder-walk-north',
    'hero-bow-south',
    'hero-jump-south',
    'hero-swim-south',
    'mage-float',
    'mage-cast',
    'brazier-flame',
    'arcane-orb-pulse',
    'shopkeeper-idle',
    'shopkeeper-talk',
    'shopkeeper-walk-side',
    'shopkeeper-walk-south',
    'shopkeeper-walk-north',
    'blacksmith-idle',
    'blacksmith-talk',
    'blacksmith-walk-side',
    'blacksmith-walk-south',
    'blacksmith-walk-north',
    'villager-idle',
    'villager-talk',
    'villager-walk-side',
    'villager-walk-south',
    'villager-walk-north',
    'guard-idle',
    'guard-talk',
    'guard-walk-side',
    'guard-walk-south',
    'guard-walk-north',
    'tree-wind-sway',
    'flowers-wind-sway',
    'hearth-flame-flicker',
    'chimney-smoke-puff',
    'chest-open-seq',
  ]) {
    assert(animKeys.has(npcAnim), `Missing Town NPC anim: ${npcAnim}`);
  }

  return {frameNames, rectsByPage, expectedTiles};
}

async function startStaticServer(serveDir) {
  const server = createServer(async (req, res) => {
    try {
      const reqUrl = new URL(req.url || '/', 'http://127.0.0.1');
      let relPath = decodeURIComponent(reqUrl.pathname).replace(/^\/+/, '');
      if (!relPath) relPath = 'index.html';
      const absPath = resolve(serveDir, relPath);
      if (absPath !== serveDir && !absPath.startsWith(`${serveDir}/`)) {
        res.writeHead(403);
        res.end('Forbidden');
        return;
      }
      const data = await readFile(absPath);
      const ext = extname(absPath).toLowerCase();
      res.writeHead(200, {
        'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
        'Cache-Control': 'no-store',
        Connection: 'close',
      });
      res.end(data);
    } catch {
      res.writeHead(404);
      res.end('Not found');
    }
  });

  await new Promise((resolveListen, rejectListen) => {
    server.once('error', rejectListen);
    server.listen(0, '127.0.0.1', resolveListen);
  });
  const addr = server.address();
  const baseUrl = `http://127.0.0.1:${addr.port}`;

  return {
    baseUrl,
    async close() {
      server.closeAllConnections?.();
      await new Promise(resolveClose => server.close(resolveClose));
    },
  };
}

async function verifyDecodedAssetsInChromium(page, expectedTiles, rectsByPage) {
  for (const [tileId, spec] of expectedTiles.entries()) {
    const buf = await readFile(resolve(assetsDir, spec.out));
    const url = 'data:image/jpeg;base64,' + buf.toString('base64');
    const dims = await page.evaluate(async src => {
      const img = new Image();
      await new Promise((res, rej) => {
        img.onload = res;
        img.onerror = rej;
        img.src = src;
      });
      return [img.naturalWidth, img.naturalHeight];
    }, url);
    assert.deepEqual(dims, [spec.width, spec.height], `Unexpected tile dimensions for ${tileId} (${spec.out})`);
  }

  for (const [image, meta] of rectsByPage.entries()) {
    const buf = await readFile(resolve(assetsDir, image));
    const url = 'data:image/png;base64,' + buf.toString('base64');
    const check = await page.evaluate(
      async ({src, frames}) => {
        const img = new Image();
        await new Promise((res, rej) => {
          img.onload = res;
          img.onerror = rej;
          img.src = src;
        });
        const c = document.createElement('canvas');
        c.width = img.naturalWidth;
        c.height = img.naturalHeight;
        const ctx = c.getContext('2d');
        ctx.drawImage(img, 0, 0);
        const results = [];
        for (const fr of frames) {
          const d = ctx.getImageData(fr.x, fr.y, fr.w, fr.h).data;
          let opaque = 0;
          for (let i = 3; i < d.length; i += 4) {
            if (d[i] > 128) opaque++;
          }
          results.push({filename: fr.filename, opaque});
        }
        return {w: img.naturalWidth, h: img.naturalHeight, results};
      },
      {src: url, frames: meta.frames}
    );
    assert.equal(check.w, meta.size.w, `${image} decoded width mismatch`);
    assert.equal(check.h, meta.size.h, `${image} decoded height mismatch`);
    for (const s of check.results) {
      assert(s.opaque > 100, `Packed atlas frame appears blank on ${image}: ${s.filename} (${s.opaque} opaque px)`);
    }
  }
}

async function verifyPhaserRuntimeSmoke(page, baseUrl, config) {
  const errors = [];
  page.on('pageerror', err => errors.push(`pageerror: ${err.message}`));
  page.on('console', msg => {
    if (msg.type() === 'error') errors.push(`console.error: ${msg.text()}`);
  });

  await page.route('**/phaser@4.3.0/dist/phaser.min.js', route =>
    route.fulfill({
      path: resolve(rootDir, 'node_modules/phaser/dist/phaser.min.js'),
      contentType: 'text/javascript; charset=utf-8',
    })
  );

  await page.goto(`${baseUrl}/index.html`, {waitUntil: 'domcontentloaded', timeout: 20000});
  await page.waitForFunction(() => Boolean(window.__PHASER_PACK__), {timeout: 20000});

  const phaserVersion = await page.evaluate(() => window.Phaser?.VERSION || '');
  assert(
    phaserVersion.startsWith('4.'),
    `Expected Phaser 4.x runtime, got Phaser.VERSION=${JSON.stringify(phaserVersion)}`
  );
  const sdkExports = await page.evaluate(async () => {
    const mod = await import('./sdk/diorama-phaser.js');
    return Object.keys(mod).sort();
  });
  for (const fn of [
    'createActorSprite',
    'createPropSprite',
    'getActorScale',
    'loadDioramaTilesFromPack',
    'preloadDioramaPack',
    'registerDioramaAnims',
    'spawnDioramaVfx',
  ]) {
    assert(sdkExports.includes(fn), `Missing SDK export in /sdk/diorama-phaser.js: ${fn}`);
  }

  const bannerDisplay = await page.evaluate(() => {
    const el = document.getElementById('fallback-banner');
    return el ? getComputedStyle(el).display : null;
  });
  assert.equal(bannerDisplay, 'none', '#fallback-banner must stay hidden when Phaser boots');

  await page.waitForFunction(
    ({totalFrames, pageCount}) => {
      const txt = document.getElementById('pack-stats-badge')?.textContent || '';
      return txt.includes(`${totalFrames} Frames`) && txt.includes(`${pageCount} Atlas Pages`);
    },
    {totalFrames: config.stats.total_frames, pageCount: config.stats.atlas_pages.length},
    {timeout: 20000}
  );

  const roomIds = Object.keys(config.worldSpec.rooms);
  assert.deepEqual(roomIds, [
    'overworld',
    'wilds',
    'hall',
    'elbow',
    'puzzle',
    'arena',
    'crypt',
    'tiled_overworld',
    'tiled_dungeon',
    'beach',
    'forest',
    'crag',
    'interior',
    'forge',
    'inn',
    'sanctum',
    'highlands',
    'town_plaza',
    'volcanic_sanctum',
  ]);

  const renderedRoomBtns = await page.evaluate(() =>
    Array.from(document.querySelectorAll('#room-buttons button')).map(b => b.dataset.room)
  );
  assert.deepEqual(renderedRoomBtns, roomIds, 'Header room buttons must match worldSpec.rooms');

  // Verify Camera FX starts enabled at boot, then pause software Bokeh during the 17-room SwiftShader sweep
  const bootFx = await page.evaluate(() => window.__PHASER_PACK__.getFxState());
  assert.equal(bootFx.supported, true, `Expected WebGL camera FX supported at boot, got ${JSON.stringify(bootFx)}`);
  assert.equal(bootFx.enabled, true, 'Camera FX should start enabled at boot');
  assert.equal(bootFx.hasTiltShift, true, 'Tilt-Shift Bokeh filter must be attached at boot');
  assert.equal(bootFx.hasVignette, true, 'Vignette filter must be attached at boot');
  await page.evaluate(() => window.__PHASER_PACK__.setCameraFxEnabled(false));

  // Switch across all 15 rooms and revisit baked 'hall' to verify ensureBakedRoomShell cache reuse
  for (const targetRoom of [
    'overworld',
    'wilds',
    'hall',
    'elbow',
    'puzzle',
    'arena',
    'crypt',
    'tiled_overworld',
    'tiled_dungeon',
    'beach',
    'forest',
    'crag',
    'interior',
    'forge',
    'inn',
    'sanctum',
    'highlands',
    'town_plaza',
    'volcanic_sanctum',
    'hall',
    'overworld',
  ]) {
    await page.locator(`#room-buttons button[data-room="${targetRoom}"]`).click({timeout: 20000});
    await page.waitForFunction(
      id =>
        window.__PHASER_PACK__.roomId === id &&
        document.querySelector('#room-buttons button.active')?.dataset.room === id,
      targetRoom,
      {timeout: 20000}
    );
    await page.waitForTimeout(50);
  }

  // Verify Tiled scrolling overworld (20x14) camera follow + TilemapLayer rendering & runtime-baked tiled_dungeon (16x12)
  await page.locator('#room-buttons button[data-room="tiled_overworld"]').click({timeout: 20000});
  await page.waitForFunction(() => window.__PHASER_PACK__.roomId === 'tiled_overworld', {timeout: 20000});
  const tiledOwScroll = await page.evaluate(async () => {
    const pack = window.__PHASER_PACK__;
    const snap = pack.sim.snapshot();
    snap.hero.x = 15.0;
    snap.hero.y = 10.5;
    pack.sim.restore(snap);
    pack.syncVisuals();
    return pack.getSceneState();
  });
  await page.waitForTimeout(350);
  const tiledOwAfter = await page.evaluate(() => window.__PHASER_PACK__.getSceneState());
  assert(tiledOwScroll.tilemapLayerCount >= 2, `Expected >= 2 TilemapLayers in tiled_overworld, got ${tiledOwScroll.tilemapLayerCount}`);
  assert(tiledOwAfter.camera.scrollX > 40, `Expected tiled_overworld camera.scrollX > 40, got ${tiledOwAfter.camera.scrollX}`);
  assert(tiledOwAfter.camera.scrollY > 40, `Expected tiled_overworld camera.scrollY > 40, got ${tiledOwAfter.camera.scrollY}`);

  await page.locator('#room-buttons button[data-room="tiled_dungeon"]').click({timeout: 20000});
  await page.waitForFunction(() => window.__PHASER_PACK__.roomId === 'tiled_dungeon', {timeout: 20000});
  const tiledDgState = await page.evaluate(() => window.__PHASER_PACK__.getSceneState());
  assert(tiledDgState.tilemapLayerCount >= 1, `Expected >= 1 TilemapLayer in tiled_dungeon, got ${tiledDgState.tilemapLayerCount}`);
  assert.equal(tiledDgState.hasBakedBgTexture, true, 'tiled_dungeon must dynamically bake diorama-bg-tiled_dungeon at runtime');

  // Track A: Verify Phaser 4 Miniature Tilt-Shift + Vignette + PointLight FX kit and #fx-btn toggle
  await page.locator('#room-buttons button[data-room="hall"]').click({timeout: 20000});
  await page.waitForFunction(() => window.__PHASER_PACK__.roomId === 'hall', {timeout: 20000});
  await page.evaluate(() => window.__PHASER_PACK__.setCameraFxEnabled(true));
  const hallFx = await page.evaluate(() => window.__PHASER_PACK__.getFxState());
  assert.equal(hallFx.supported, true, `Expected WebGL camera FX supported, got ${JSON.stringify(hallFx)}`);
  assert.equal(hallFx.enabled, true, 'Camera FX should be enabled');
  assert.equal(hallFx.hasTiltShift, true, 'Tilt-Shift Bokeh filter must be attached');
  assert.equal(hallFx.hasVignette, true, 'Vignette filter must be attached');
  assert.equal(hallFx.pointLightSupported, true, 'WebGL PointLight rig must be supported');
  assert(hallFx.pointLightCount > 0, `Expected hall room to mount PointLights for wall torches/lanterns, got ${hallFx.pointLightCount}`);

  await page.locator('#fx-btn').click({timeout: 20000});
  await page.waitForFunction(() => window.__PHASER_PACK__.getFxState().enabled === false, {timeout: 10000});
  const fxBtnOffText = await page.locator('#fx-btn').textContent();
  assert(fxBtnOffText?.includes('关'), `Expected #fx-btn to indicate off state, got ${fxBtnOffText}`);
  await page.locator('#fx-btn').click({timeout: 20000});
  await page.waitForFunction(() => window.__PHASER_PACK__.getFxState().enabled === true, {timeout: 10000});
  // Keep full-screen software Bokeh paused after FX verification so remaining SwiftShader room/Inspector checks stay responsive
  await page.evaluate(() => window.__PHASER_PACK__.setCameraFxEnabled(false));

  // Verify Deep Forest bioluminescent mushrooms & shrine attach PointLights
  await page.locator('#room-buttons button[data-room="forest"]').click({timeout: 20000});
  await page.waitForFunction(() => window.__PHASER_PACK__.roomId === 'forest', {timeout: 20000});
  const forestFx = await page.evaluate(() => window.__PHASER_PACK__.getFxState());
  assert(
    forestFx.pointLightCount >= 3,
    `Expected >= 3 PointLights in forest room (bioluminescent mushrooms + shrine + portal), got ${forestFx.pointLightCount}`
  );

  // Track A: Live dynamic import & execution of /sdk/tiled-loader.js against sample-dungeon Tilemap in Phaser 4
  const tiledLoaderSmoke = await page.evaluate(async () => {
    const mod = await import('./sdk/tiled-loader.js');
    const fxMod = await import('./sdk/fx-kit.js');
    const packHandle = window.__PHASER_PACK__;
    const scene = packHandle.game.scene.getScene('DungeonScene');
    const cfg = scene.cfg;
    const tempLayer = scene.add.layer().setVisible(false);
    const tempRig = fxMod.createDioramaPointLightRig(scene, {depth: 6.5});
    const map = scene.make.tilemap({key: 'sample-dungeon'});
    const mask = mod.extractTiledFloorMask(map);
    const dgTerrain = mod.extractTiledTerrainGrid(map);
    const owMap = scene.make.tilemap({key: 'sample-overworld'});
    const owTerrain = mod.extractTiledTerrainGrid(owMap);
    owMap.destroy();
    const spawned = mod.spawnTiledObjects(scene, cfg, map, {
      atlasKey: 'dungeon',
      layer: tempLayer,
      createColliders: false,
      pointLightRig: tempRig,
    });
    const summary = {
      width: mask.width,
      height: mask.height,
      floorCount: mask.floorCount,
      dgPitHazard: dgTerrain.hazardGrid[4]?.[5] === true,
      dgNorthBrinkId: dgTerrain.tileIds[3]?.[5] || null,
      owHazardCount: owTerrain.hazardCount,
      owRoadWalkable: owTerrain.walkableGrid[5]?.[9] === true,
      playerSpawn: spawned.playerSpawn
        ? {x: spawned.playerSpawn.x, y: spawned.playerSpawn.y, facing: spawned.playerSpawn.facing}
        : null,
      propCount: spawned.props.length,
      actorCount: spawned.actors.length,
      actorAnim: spawned.actors[0]?.animKey || null,
      triggerCount: spawned.triggers.length,
      gateCell: spawned.triggers.find(t => t.kind === 'gate')?.passageCell ?? null,
      lightCount: spawned.lights.length,
    };
    tempLayer.removeAll(true);
    tempLayer.destroy();
    tempRig.destroy();
    map.destroy();
    return summary;
  });
  assert.equal(tiledLoaderSmoke.width, 16);
  assert.equal(tiledLoaderSmoke.height, 12);
  assert.equal(tiledLoaderSmoke.floorCount, 172);
  assert.equal(tiledLoaderSmoke.dgPitHazard, true, 'Live Phaser Tilemap sample-dungeon must flag pit (5,4) as hazard');
  assert(tiledLoaderSmoke.dgNorthBrinkId?.startsWith('wang_floor_pit_'), `Expected live sample-dungeon brink wang_floor_pit_*, got ${tiledLoaderSmoke.dgNorthBrinkId}`);
  assert(tiledLoaderSmoke.owHazardCount >= 6, `Expected >= 6 live hazard tiles in sample-overworld, got ${tiledLoaderSmoke.owHazardCount}`);
  assert.equal(tiledLoaderSmoke.owRoadWalkable, true, 'Live Phaser Tilemap sample-overworld road (9,5) must be walkable');
  assert.deepEqual(tiledLoaderSmoke.playerSpawn, {x: 480, y: 608, facing: 'north'});
  assert(tiledLoaderSmoke.propCount >= 4, `Expected >= 4 spawned Tiled props, got ${tiledLoaderSmoke.propCount}`);
  assert(tiledLoaderSmoke.actorCount >= 1, `Expected >= 1 spawned Tiled actor, got ${tiledLoaderSmoke.actorCount}`);
  assert.equal(tiledLoaderSmoke.actorAnim, 'skeleton-walk');
  assert(tiledLoaderSmoke.triggerCount >= 3, `Expected >= 3 spawned Tiled triggers, got ${tiledLoaderSmoke.triggerCount}`);
  assert.equal(tiledLoaderSmoke.gateCell, 7);
  assert(tiledLoaderSmoke.lightCount >= 3, `Expected >= 3 auto-attached PointLights on Tiled map, got ${tiledLoaderSmoke.lightCount}`);

  // v1.1: Live Phaser 4 verification of highlands (3 tilemap layers, elevationGrid, bridgeGrid, ledges)
  await page.locator('#room-buttons button[data-room="highlands"]').click({timeout: 20000});
  await page.waitForFunction(() => window.__PHASER_PACK__.roomId === 'highlands', {timeout: 20000});
  const highlandsSmoke = await page.evaluate(async () => {
    const mod = await import('./sdk/tiled-loader.js');
    const packHandle = window.__PHASER_PACK__;
    const scene = packHandle.game.scene.getScene('DungeonScene');
    const scState = packHandle.getSceneState();
    const hlMap = scene.make.tilemap({key: 'sample-highlands'});
    const hlTerrain = mod.extractTiledTerrainGrid(hlMap);
    const tmpLayer = scene.add.layer().setVisible(false);
    const spawned = mod.spawnTiledObjects(scene, scene.cfg, hlMap, {
      atlasKey: 'dungeon',
      layer: tmpLayer,
      createColliders: false,
    });
    const out = {
      tilemapLayerCount: scState.tilemapLayerCount,
      plateauElev: hlTerrain.elevationGrid[2]?.[7] ?? -1,
      valleyElev: hlTerrain.elevationGrid[8]?.[7] ?? -1,
      bridgeHWalkable: hlTerrain.bridgeGrid[8]?.[14] === true && hlTerrain.walkableGrid[8]?.[14] === true && hlTerrain.hazardGrid[8]?.[14] === false,
      bridgeVWalkable: hlTerrain.bridgeGrid[10]?.[3] === true && hlTerrain.walkableGrid[10]?.[3] === true && hlTerrain.hazardGrid[10]?.[3] === false,
      ledgeCount: spawned.ledges.length,
      ledgeDir: spawned.ledges[0]?.direction || null,
      bridgePropDepth: spawned.props.find(p => p.assetId === 'prop_bridge_rope_h')?.sprite?.depth ?? null,
    };
    tmpLayer.removeAll(true);
    tmpLayer.destroy();
    hlMap.destroy();
    return out;
  });
  assert(highlandsSmoke.tilemapLayerCount >= 3, `Expected >= 3 TilemapLayers (Ground/Plateau/Paths) in highlands, got ${highlandsSmoke.tilemapLayerCount}`);
  assert.equal(highlandsSmoke.plateauElev, 1, 'Live Phaser Tilemap sample-highlands plateau cell (7,2) must have elevation 1');
  assert.equal(highlandsSmoke.valleyElev, 0, 'Live Phaser Tilemap sample-highlands valley cell (7,8) must have elevation 0');
  assert.equal(highlandsSmoke.bridgeHWalkable, true, 'Live Phaser Tilemap horizontal rope bridge must override river hazard');
  assert.equal(highlandsSmoke.bridgeVWalkable, true, 'Live Phaser Tilemap vertical rope bridge must override creek hazard');
  assert(highlandsSmoke.ledgeCount >= 1 && highlandsSmoke.ledgeDir === 'south', 'Live spawnTiledObjects must extract south 1-way ledge');
  assert.equal(highlandsSmoke.bridgePropDepth, 4.5, 'Bridge prop must render at floor depth 4.5');

  // P2.3: Verify walkable cottage interior room, custom wood/plaster wall baking, hearth lights, Town NPC talk animation & buildDioramaTiledRoom('sample-interior')
  await page.locator('#room-buttons button[data-room="interior"]').click({timeout: 20000});
  await page.waitForFunction(() => window.__PHASER_PACK__.roomId === 'interior', {timeout: 20000});
  const interiorState = await page.evaluate(() => {
    const pack = window.__PHASER_PACK__;
    const sc = pack.getSceneState();
    const fx = pack.getFxState();
    // Move hero in front of Shopkeeper counter and interact -> triggers shopkeeper-talk animation
    const snap = pack.sim.snapshot();
    snap.hero.x = 3.1;
    snap.hero.y = 3.6;
    pack.sim.restore(snap);
    pack.sim.step(0, {intents: [{type: 'interact'}]});
    pack.syncVisuals();
    const scAfterTalk = pack.getSceneState();
    const talkDialog = pack.sim.run.dialog;
    pack.sim.step(0, {intents: [{type: 'interact'}]});
    pack.syncVisuals();
    return {sc, fx, scAfterTalk, talkDialog};
  });
  assert.equal(interiorState.sc.hasBakedBgTexture, true, 'interior must dynamically bake custom wood/plaster walls');
  assert(interiorState.sc.tilemapLayerCount >= 1, 'interior must render sample-interior TilemapLayer');
  assert(interiorState.fx.pointLightCount >= 3, `Expected >= 3 PointLights in interior (hearth + 2 lanterns), got ${interiorState.fx.pointLightCount}`);
  assert.equal(interiorState.sc.npcs.length, 3, 'interior must render all 3 animated Town NPCs');
  assert.equal(interiorState.talkDialog?.npcId, 'cottage_shopkeeper');
  assert.equal(
    interiorState.scAfterTalk.npcs.find(n => n.id === 'cottage_shopkeeper')?.anim,
    'shopkeeper-talk',
    'Shopkeeper must switch to shopkeeper-talk animation while dialog is open'
  );

  const interiorBuilderSmoke = await page.evaluate(async () => {
    const mod = await import('./sdk/tiled-loader.js');
    const fxMod = await import('./sdk/fx-kit.js');
    const scene = window.__PHASER_PACK__.game.scene.getScene('DungeonScene');
    const rig = fxMod.createDioramaPointLightRig(scene, {depth: 6.5});
    const built = mod.buildDioramaTiledRoom(scene, scene.cfg, {
      mapKey: 'sample-interior',
      atlasKey: 'dungeon',
      wallLayoutKey: 'smoke-interior-check',
      createColliders: false,
      pointLightRig: rig,
    });
    const out = {
      enclosure: built.enclosure,
      tileLayers: built.tileLayers.length,
      hasWalls: Boolean(built.walls?.baked?.bgKey),
      floorCells: built.walls?.compiled?.floorCells?.length ?? 0,
      propCount: built.props.length,
      actorCount: built.actors.length,
      triggerCount: built.triggers.length,
      lightCount: built.lights.length,
      playerSpawn: built.playerSpawn ? {x: built.playerSpawn.x, y: built.playerSpawn.y} : null,
    };
    built.destroy();
    rig.destroy();
    return out;
  });
  assert.equal(interiorBuilderSmoke.enclosure, 'dungeon_walls');
  assert(interiorBuilderSmoke.tileLayers >= 1);
  assert.equal(interiorBuilderSmoke.hasWalls, true);
  assert.equal(interiorBuilderSmoke.floorCells, 92);
  assert(interiorBuilderSmoke.propCount >= 8, `Expected >= 8 props in sample-interior.tmj, got ${interiorBuilderSmoke.propCount}`);
  assert.equal(interiorBuilderSmoke.actorCount, 3, 'Expected 3 Town NPCs spawned in sample-interior.tmj');
  assert.equal(interiorBuilderSmoke.triggerCount, 2, 'Expected 2 triggers in sample-interior.tmj');
  assert(interiorBuilderSmoke.lightCount >= 2, `Expected hearth + lantern PointLights in sample-interior.tmj, got ${interiorBuilderSmoke.lightCount}`);
  assert.deepEqual(interiorBuilderSmoke.playerSpawn, {x: 384, y: 416});

  // P2.4: Verify Blacksmith Forge room, 4-way patrolling guard animation, and buildDioramaTiledRoom('sample-forge') + updateTiledNpcWander
  await page.locator('#room-buttons button[data-room="forge"]').click({timeout: 20000});
  await page.waitForFunction(() => window.__PHASER_PACK__.roomId === 'forge', {timeout: 20000});
  const forgeRuntime = await page.evaluate(() => {
    const pack = window.__PHASER_PACK__;
    pack.sim.step(0, {intents: [{type: 'retry_room'}]});
    pack.syncVisuals();
    const sc0 = pack.getSceneState();
    const fx = pack.getFxState();
    const guard0 = sc0.npcs.find(n => n.id === 'forge_guard');
    for (let i = 0; i < 72; i++) pack.sim.step(1 / 60, {});
    pack.syncVisuals();
    const sc1 = pack.getSceneState();
    const guard1 = sc1.npcs.find(n => n.id === 'forge_guard');
    return {sc0, fx, guard0, guard1};
  });
  assert.equal(forgeRuntime.sc0.hasBakedBgTexture, true, 'forge must dynamically bake custom interior walls');
  assert(forgeRuntime.sc0.tilemapLayerCount >= 1, 'forge must render sample-forge TilemapLayer');
  assert(forgeRuntime.fx.pointLightCount >= 3, `Expected >= 3 PointLights in forge (furnace + 2 lanterns), got ${forgeRuntime.fx.pointLightCount}`);
  assert.equal(forgeRuntime.sc0.npcs.length, 2, 'forge must render master_blacksmith + forge_guard');
  assert(
    forgeRuntime.guard1.x > forgeRuntime.guard0.x + 0.8,
    `forge_guard must patrol east over 1.2s (from ${forgeRuntime.guard0.x} to ${forgeRuntime.guard1.x})`
  );
  assert(
    forgeRuntime.guard1.anim?.startsWith('guard-walk-'),
    `Expected forge_guard walking anim guard-walk-*, got ${forgeRuntime.guard1.anim}`
  );

  const forgeBuilderSmoke = await page.evaluate(async () => {
    const mod = await import('./sdk/tiled-loader.js');
    const fxMod = await import('./sdk/fx-kit.js');
    const scene = window.__PHASER_PACK__.game.scene.getScene('DungeonScene');
    const rig = fxMod.createDioramaPointLightRig(scene, {depth: 6.5});
    const built = mod.buildDioramaTiledRoom(scene, scene.cfg, {
      mapKey: 'sample-forge',
      atlasKey: 'dungeon',
      wallLayoutKey: 'smoke-forge-check',
      createColliders: false,
      pointLightRig: rig,
    });
    const guard = built.actors.find(a => a.type === 'npc_guard');
    const x0 = guard?.x ?? 0;
    const moving1 = mod.updateTiledNpcWander(built.actors, 0.25);
    const moving2 = mod.updateTiledNpcWander(built.actors, 0.25);
    const x1 = guard?.x ?? 0;
    const guardAnim = guard?.sprite?.anims?.currentAnim?.key || null;
    const out = {
      enclosure: built.enclosure,
      tileLayers: built.tileLayers.length,
      hasWalls: Boolean(built.walls?.baked?.bgKey),
      floorCells: built.walls?.compiled?.floorCells?.length ?? 0,
      propCount: built.props.length,
      actorCount: built.actors.length,
      triggerCount: built.triggers.length,
      lightCount: built.lights.length,
      guardMoved: x1 > x0 + 10,
      guardMovingCount: moving1 + moving2,
      guardAnim,
      playerSpawn: built.playerSpawn ? {x: built.playerSpawn.x, y: built.playerSpawn.y} : null,
    };
    built.destroy();
    rig.destroy();
    return out;
  });
  assert.equal(forgeBuilderSmoke.enclosure, 'dungeon_walls');
  assert(forgeBuilderSmoke.tileLayers >= 1);
  assert.equal(forgeBuilderSmoke.hasWalls, true);
  assert.equal(forgeBuilderSmoke.floorCells, 92);
  assert(forgeBuilderSmoke.propCount >= 7, `Expected >= 7 props in sample-forge.tmj, got ${forgeBuilderSmoke.propCount}`);
  assert.equal(forgeBuilderSmoke.actorCount, 2, 'Expected 2 Town NPCs in sample-forge.tmj');
  assert.equal(forgeBuilderSmoke.triggerCount, 1, 'Expected 1 exit trigger in sample-forge.tmj');
  assert(forgeBuilderSmoke.lightCount >= 2, `Expected furnace + lantern PointLights in sample-forge.tmj, got ${forgeBuilderSmoke.lightCount}`);
  assert.equal(forgeBuilderSmoke.guardMoved, true, 'updateTiledNpcWander must move patrolling forge_guard');
  assert(forgeBuilderSmoke.guardMovingCount >= 2);
  assert(forgeBuilderSmoke.guardAnim?.startsWith('guard-walk-'), `Expected guard-walk-* anim, got ${forgeBuilderSmoke.guardAnim}`);
  assert.deepEqual(forgeBuilderSmoke.playerSpawn, {x: 384, y: 416});

  // P2.5: Verify Village Inn room, auto evening ambient lighting, #time-btn day/evening/night cycle,
  // 4-way patrolling Shopkeeper & Blacksmith, and buildDioramaTiledRoom('sample-inn')
  await page.locator('#room-buttons button[data-room="inn"]').click({timeout: 20000});
  await page.waitForFunction(() => window.__PHASER_PACK__.roomId === 'inn', {timeout: 20000});
  const innRuntime = await page.evaluate(() => {
    const pack = window.__PHASER_PACK__;
    pack.sim.step(0, {intents: [{type: 'retry_room'}]});
    pack.syncVisuals();
    const sc0 = pack.getSceneState();
    const fx0 = pack.getFxState();
    const host0 = sc0.npcs.find(n => n.id === 'inn_host');
    const smith0 = sc0.npcs.find(n => n.id === 'inn_patron_smith');
    for (let i = 0; i < 66; i++) pack.sim.step(1 / 60, {});
    pack.syncVisuals();
    const sc1 = pack.getSceneState();
    const host1 = sc1.npcs.find(n => n.id === 'inn_host');
    const smith1 = sc1.npcs.find(n => n.id === 'inn_patron_smith');
    return {sc0, fx0, host0, host1, smith0, smith1};
  });
  assert.equal(innRuntime.sc0.hasBakedBgTexture, true, 'inn must dynamically bake custom interior walls');
  assert(innRuntime.sc0.tilemapLayerCount >= 1, 'inn must render sample-inn TilemapLayer');
  assert.equal(innRuntime.fx0.timeOfDay, 'evening', 'inn must auto-activate evening ambient lighting');
  assert(innRuntime.fx0.lightMultiplier > 1.1, `Expected evening lightMultiplier > 1.1, got ${innRuntime.fx0.lightMultiplier}`);
  assert(innRuntime.fx0.pointLightCount >= 4, `Expected >= 4 PointLights in inn (chandelier + stove + banquet + lanterns), got ${innRuntime.fx0.pointLightCount}`);
  assert(
    innRuntime.host1.x > innRuntime.host0.x + 0.6,
    `inn_host must patrol east in inn (from ${innRuntime.host0?.x} to ${innRuntime.host1?.x})`
  );
  assert(innRuntime.host1.anim?.startsWith('shopkeeper-walk-'), `Expected shopkeeper-walk-* anim, got ${innRuntime.host1.anim}`);
  assert(
    innRuntime.smith1.y < innRuntime.smith0.y - 0.6,
    `inn_patron_smith must patrol north in inn (from ${innRuntime.smith0?.y} to ${innRuntime.smith1?.y})`
  );
  assert(innRuntime.smith1.anim?.startsWith('blacksmith-walk-'), `Expected blacksmith-walk-* anim, got ${innRuntime.smith1.anim}`);

  // Test #time-btn cycle (evening -> night -> day) and restore auto
  await page.locator('#time-btn').click({timeout: 20000});
  await page.waitForFunction(() => window.__PHASER_PACK__.getFxState().timeOfDay === 'night', {timeout: 10000});
  await page.locator('#time-btn').click({timeout: 20000});
  await page.waitForFunction(() => window.__PHASER_PACK__.getFxState().timeOfDay === 'day', {timeout: 10000});
  await page.evaluate(() => window.__PHASER_PACK__.setTimeOfDay('auto'));
  await page.waitForFunction(() => window.__PHASER_PACK__.getFxState().timeOfDay === 'evening', {timeout: 10000});

  const innBuilderSmoke = await page.evaluate(async () => {
    const mod = await import('./sdk/tiled-loader.js');
    const fxMod = await import('./sdk/fx-kit.js');
    const scene = window.__PHASER_PACK__.game.scene.getScene('DungeonScene');
    const rig = fxMod.createDioramaPointLightRig(scene, {depth: 23.8});
    const built = mod.buildDioramaTiledRoom(scene, scene.cfg, {
      mapKey: 'sample-inn',
      atlasKey: 'dungeon',
      wallLayoutKey: 'smoke-inn-check',
      createColliders: false,
      pointLightRig: rig,
    });
    const host = built.actors.find(a => a.type === 'npc_shopkeeper');
    const smith = built.actors.find(a => a.type === 'npc_blacksmith');
    const hx0 = host?.x ?? 0;
    const sy0 = smith?.y ?? 0;
    mod.updateTiledNpcWander(built.actors, 0.25);
    mod.updateTiledNpcWander(built.actors, 0.25);
    const out = {
      enclosure: built.enclosure,
      tileLayers: built.tileLayers.length,
      hasWalls: Boolean(built.walls?.baked?.bgKey),
      floorCells: built.walls?.compiled?.floorCells?.length ?? 0,
      ambientPreset: built.ambientOverlay?.getPreset() || null,
      propCount: built.props.length,
      actorCount: built.actors.length,
      triggerCount: built.triggers.length,
      lightCount: built.lights.length,
      hostMoved: (host?.x ?? 0) > hx0 + 10,
      hostAnim: host?.sprite?.anims?.currentAnim?.key || null,
      smithMoved: (smith?.y ?? 0) < sy0 - 10,
      smithAnim: smith?.sprite?.anims?.currentAnim?.key || null,
    };
    built.destroy();
    rig.destroy();
    return out;
  });
  assert.equal(innBuilderSmoke.enclosure, 'dungeon_walls');
  assert(innBuilderSmoke.tileLayers >= 1);
  assert.equal(innBuilderSmoke.hasWalls, true);
  assert.equal(innBuilderSmoke.floorCells, 92);
  assert.equal(innBuilderSmoke.ambientPreset, 'evening', 'sample-inn.tmj must auto-mount evening ambientOverlay');
  assert(innBuilderSmoke.propCount >= 9, `Expected >= 9 props in sample-inn.tmj, got ${innBuilderSmoke.propCount}`);
  assert.equal(innBuilderSmoke.actorCount, 2, 'Expected 2 patrolling NPCs in sample-inn.tmj');
  assert.equal(innBuilderSmoke.triggerCount, 1);
  assert(innBuilderSmoke.lightCount >= 4, `Expected >= 4 PointLights in sample-inn.tmj, got ${innBuilderSmoke.lightCount}`);
  assert.equal(innBuilderSmoke.hostMoved, true);
  assert(innBuilderSmoke.hostAnim?.startsWith('shopkeeper-walk-'), `Expected shopkeeper-walk-*, got ${innBuilderSmoke.hostAnim}`);
  assert.equal(innBuilderSmoke.smithMoved, true);
  assert(innBuilderSmoke.smithAnim?.startsWith('blacksmith-walk-'), `Expected blacksmith-walk-*, got ${innBuilderSmoke.smithAnim}`);

  // P2.8: Verify Royal Shrine Sanctum room, sunmotes Weather FX, #weather-btn cycle, patrolling Elder (elder-walk-*),
  // dynamic painted speaker portraits (Elder vs Shopkeeper vs Blacksmith), and buildDioramaTiledRoom('sample-sanctum')
  await page.locator('#room-buttons button[data-room="sanctum"]').click({timeout: 20000});
  await page.waitForFunction(() => window.__PHASER_PACK__.roomId === 'sanctum', {timeout: 20000});
  const sanctumRuntime = await page.evaluate(() => {
    const pack = window.__PHASER_PACK__;
    pack.sim.step(0, {intents: [{type: 'retry_room'}]});
    pack.syncVisuals();
    const sc0 = pack.getSceneState();
    const fx0 = pack.getFxState();
    const elder0 = sc0.npcs.find(n => n.id === 'sanctum_elder');
    for (let i = 0; i < 66; i++) pack.sim.step(1 / 60, {});
    pack.syncVisuals();
    const sc1 = pack.getSceneState();
    const elder1 = sc1.npcs.find(n => n.id === 'sanctum_elder');

    // Open dialog with sanctum_elder -> verifies ui_portrait_elder
    const snap = pack.sim.snapshot();
    const curE = snap.rooms.sanctum.npcs.find(n => n.id === 'sanctum_elder');
    snap.hero.x = curE.x;
    snap.hero.y = curE.y + 0.85;
    pack.sim.restore(snap);
    pack.sim.step(0, {intents: [{type: 'interact'}]});
    pack.syncVisuals();
    const elderHud = pack.getHudState();

    // Open dialog with cottage_shopkeeper in interior -> verifies ui_portrait_shopkeeper
    pack.sim.step(0, {intents: [{type: 'jump_room', roomId: 'interior'}]});
    const sSnap = pack.sim.snapshot();
    sSnap.hero.x = 3.1;
    sSnap.hero.y = 3.5;
    pack.sim.restore(sSnap);
    pack.sim.step(0, {intents: [{type: 'interact'}]});
    pack.syncVisuals();
    const shopHud = pack.getHudState();

    // Open dialog with forge_blacksmith in forge -> verifies ui_portrait_blacksmith
    pack.sim.step(0, {intents: [{type: 'jump_room', roomId: 'forge'}]});
    const fSnap = pack.sim.snapshot();
    fSnap.hero.x = 7.4;
    fSnap.hero.y = 2.65;
    pack.sim.restore(fSnap);
    pack.sim.step(0, {intents: [{type: 'interact'}]});
    pack.syncVisuals();
    const smithHud = pack.getHudState();

    return {sc0, fx0, elder0, elder1, elderHud, shopHud, smithHud};
  });
  assert.equal(sanctumRuntime.sc0.hasBakedBgTexture, true, 'sanctum must dynamically bake marble temple walls');
  assert(sanctumRuntime.sc0.tilemapLayerCount >= 1, 'sanctum must render sample-sanctum TilemapLayer');
  assert.equal(sanctumRuntime.fx0.weather, 'sunmotes', 'sanctum must auto-activate sunmotes Weather FX');
  assert(sanctumRuntime.fx0.weatherCount >= 16, `Expected >= 16 weather particles in sanctum, got ${sanctumRuntime.fx0.weatherCount}`);
  assert(
    sanctumRuntime.elder1.x > sanctumRuntime.elder0.x + 0.6,
    `sanctum_elder must patrol east in sanctum (from ${sanctumRuntime.elder0?.x} to ${sanctumRuntime.elder1?.x})`
  );
  assert(sanctumRuntime.elder1.anim?.startsWith('elder-walk-'), `Expected elder-walk-* anim, got ${sanctumRuntime.elder1.anim}`);
  assert.equal(sanctumRuntime.elderHud?.dialogPortraitFrame, 'ui_portrait_elder');
  assert.equal(sanctumRuntime.shopHud?.dialogPortraitFrame, 'ui_portrait_shopkeeper');
  assert.equal(sanctumRuntime.smithHud?.dialogPortraitFrame, 'ui_portrait_blacksmith');

  // Test #weather-btn click cycle and restore auto
  await page.locator('#room-buttons button[data-room="sanctum"]').click({timeout: 20000});
  await page.waitForFunction(() => window.__PHASER_PACK__.roomId === 'sanctum', {timeout: 20000});
  await page.locator('#weather-btn').click({timeout: 20000});
  await page.waitForFunction(() => window.__PHASER_PACK__.getFxState().weather === 'fireflies', {timeout: 10000});
  await page.evaluate(() => window.__PHASER_PACK__.setWeather('auto'));
  await page.waitForFunction(() => window.__PHASER_PACK__.getFxState().weather === 'sunmotes', {timeout: 10000});

  const sanctumBuilderSmoke = await page.evaluate(async () => {
    const mod = await import('./sdk/tiled-loader.js');
    const fxMod = await import('./sdk/fx-kit.js');
    const scene = window.__PHASER_PACK__.game.scene.getScene('DungeonScene');
    const rig = fxMod.createDioramaPointLightRig(scene, {depth: 23.8});
    const built = mod.buildDioramaTiledRoom(scene, scene.cfg, {
      mapKey: 'sample-sanctum',
      atlasKey: 'dungeon',
      wallLayoutKey: 'smoke-sanctum-check',
      createColliders: false,
      pointLightRig: rig,
    });
    const elder = built.actors.find(a => a.type === 'npc_elder');
    const ex0 = elder?.x ?? 0;
    mod.updateTiledNpcWander(built.actors, 0.25);
    mod.updateTiledNpcWander(built.actors, 0.25);
    const out = {
      enclosure: built.enclosure,
      tileLayers: built.tileLayers.length,
      hasWalls: Boolean(built.walls?.baked?.bgKey),
      floorCells: built.walls?.compiled?.floorCells?.length ?? 0,
      weatherPreset: built.weatherFx?.getPreset() || null,
      propCount: built.props.length,
      actorCount: built.actors.length,
      triggerCount: built.triggers.length,
      lightCount: built.lights.length,
      elderMoved: (elder?.x ?? 0) > ex0 + 10,
      elderAnim: elder?.sprite?.anims?.currentAnim?.key || null,
    };
    built.destroy();
    rig.destroy();
    return out;
  });
  assert.equal(sanctumBuilderSmoke.enclosure, 'dungeon_walls');
  assert(sanctumBuilderSmoke.tileLayers >= 1);
  assert.equal(sanctumBuilderSmoke.hasWalls, true);
  assert.equal(sanctumBuilderSmoke.floorCells, 88);
  assert.equal(sanctumBuilderSmoke.weatherPreset, 'sunmotes');
  assert(sanctumBuilderSmoke.propCount >= 8, `Expected >= 8 props in sample-sanctum.tmj, got ${sanctumBuilderSmoke.propCount}`);
  assert.equal(sanctumBuilderSmoke.actorCount, 2);
  assert.equal(sanctumBuilderSmoke.triggerCount, 1);
  assert(sanctumBuilderSmoke.lightCount >= 5, `Expected >= 5 PointLights in sample-sanctum.tmj, got ${sanctumBuilderSmoke.lightCount}`);
  assert.equal(sanctumBuilderSmoke.elderMoved, true);
  assert(sanctumBuilderSmoke.elderAnim?.startsWith('elder-walk-'), `Expected elder-walk-*, got ${sanctumBuilderSmoke.elderAnim}`);

  // Phase 4: Verify painted HUD panels, Inventory Subscreen toggle ('I'), and Boss HP bar
  const initialHud = await page.evaluate(() => window.__PHASER_PACK__.getHudState());
  assert(initialHud && initialHud.paintedPanels >= 5, `Expected painted HUD mounted, got ${JSON.stringify(initialHud)}`);
  assert(initialHud.minimapRoomCount >= 9, `Expected >= 9 minimap rooms, got ${initialHud.minimapRoomCount}`);
  assert.equal(initialHud.subscreenOpen, false, 'Subscreen should start closed');
  await page.locator('#game-wrap canvas').click({position: {x: 480, y: 360}, timeout: 20000});
  await page.keyboard.press('i');
  await page.waitForFunction(() => window.__PHASER_PACK__.getHudState()?.subscreenOpen === true, {timeout: 10000});
  await page.keyboard.press('i');
  await page.waitForFunction(() => window.__PHASER_PACK__.getHudState()?.subscreenOpen === false, {timeout: 10000});

  // Engage Boss Golem in overworld and assert painted Boss HP bar becomes visible
  await page.evaluate(() => {
    const pack = window.__PHASER_PACK__;
    pack.sim.step(0, {intents: [{type: 'reset_run', roomId: 'overworld'}]});
    for (let i = 0; i < 60; i++) pack.sim.step(1 / 60, {move: {x: 1, y: 0}});
    pack.syncVisuals();
  });
  const bossHud = await page.evaluate(() => window.__PHASER_PACK__.getHudState());
  assert.equal(bossHud.bossBarVisible, true, 'Painted Boss HP bar must appear when engaging Boss Golem');

  // Verify Hero scale stability (idle vs walk East), Spin Attack pose, Push release alpha, and Quest Chest open width in hall
  const hallBugFixChecks = await page.evaluate(() => {
    const pack = window.__PHASER_PACK__;
    const dt = 1 / 60;
    const stepFor = (sec, input = {}) => {
      let rem = sec;
      while (rem > 1e-6) {
        const d = Math.min(dt, rem);
        pack.sim.step(d, input);
        rem -= d;
      }
    };

    // 1) Idle Hero scale & height
    pack.sim.step(0, {intents: [{type: 'reset_run', roomId: 'hall'}]});
    pack.syncVisuals();
    const idleHero = pack.getSceneState().hero;

    // 2) Walk East Hero scale & height
    stepFor(0.25, {move: {x: 1, y: 0}});
    pack.syncVisuals();
    const walkHero = pack.getSceneState().hero;

    // 3) Charged Spin Attack pose frame
    stepFor(0.5, {chargeHold: true});
    pack.sim.step(0, {intents: [{type: 'spin_release'}]});
    stepFor(0.05, {});
    pack.syncVisuals();
    const spinHero = pack.getSceneState().hero;

    // 4) Crate push release window alpha === 1 (must not vanish)
    pack.sim.step(0, {intents: [{type: 'reset_run', roomId: 'hall'}]});
    const pushSnap = pack.sim.snapshot();
    pushSnap.hero.x = 4.35;
    pushSnap.hero.y = 4.5;
    pushSnap.hero.facing = 'east';
    pack.sim.restore(pushSnap);
    pack.sim.step(0, {intents: [{type: 'interact'}]});
    let pushReleaseHero = null;
    for (let i = 0; i < 60; i++) {
      pack.sim.step(dt, {});
      if (pack.sim.room.hero.activity === 'push' && pack.sim.room.hero.pushRelease > 0.25) {
        pack.syncVisuals();
        pushReleaseHero = pack.getSceneState().hero;
        break;
      }
    }

    // 5) Quest Chest open preserves displayWidth (no -14.3% shrink)
    pack.sim.step(0, {intents: [{type: 'reset_run', roomId: 'hall'}]});
    pack.syncVisuals();
    const closedChest = pack.getSceneState().questChest;
    const chestSnap = pack.sim.snapshot();
    chestSnap.run.questStage = 'chest';
    chestSnap.hero.x = 9.5;
    chestSnap.hero.y = 3.0;
    pack.sim.restore(chestSnap);
    pack.sim.step(0, {intents: [{type: 'interact'}]});
    pack.syncVisuals();
    const openChest = pack.getSceneState().questChest;

    // 6) Shield guard pose renders hero_shield_*_0 at uniform 0.5 scale
    pack.sim.step(0, {intents: [{type: 'reset_run', roomId: 'hall'}]});
    pack.sim.step(dt, {shieldHold: true});
    pack.syncVisuals();
    const shieldHero = pack.getSceneState().hero;

    // 7) Lift barrel pose renders hero_lift_north_0 at uniform 0.5 scale + overhead carried sprite
    pack.sim.step(0, {intents: [{type: 'reset_run', roomId: 'hall'}]});
    const liftSnap = pack.sim.snapshot();
    liftSnap.hero.x = 1.46;
    liftSnap.hero.y = 1.5;
    liftSnap.hero.facing = 'north';
    pack.sim.restore(liftSnap);
    pack.sim.step(0, {intents: [{type: 'lift_throw'}]});
    pack.syncVisuals();
    const liftHero = pack.getSceneState().hero;

    return {idleHero, walkHero, spinHero, pushReleaseHero, closedChest, openChest, shieldHero, liftHero};
  });

  assert.equal(hallBugFixChecks.idleHero.scaleX, 0.5, 'Idle Hero scaleX must equal 1 / atlasDensity (0.5)');
  assert.equal(hallBugFixChecks.idleHero.scaleY, 0.5, 'Idle Hero scaleY must equal 1 / atlasDensity (0.5)');
  assert(
    hallBugFixChecks.idleHero.displayHeight >= 99 && hallBugFixChecks.idleHero.displayHeight <= 103,
    `Idle Hero displayHeight out of [99, 103]: ${hallBugFixChecks.idleHero.displayHeight}`
  );
  assert(
    hallBugFixChecks.walkHero.frame?.startsWith('hero_walk_east_'),
    `Expected hero_walk_east_* while walking East, got ${hallBugFixChecks.walkHero.frame}`
  );
  assert.equal(hallBugFixChecks.walkHero.scaleX, 0.5, 'Walking Hero scaleX must stay constant at 0.5');
  assert(
    hallBugFixChecks.walkHero.displayHeight >= 95 && hallBugFixChecks.walkHero.displayHeight <= 100,
    `Walking East Hero displayHeight out of [95, 100]: ${hallBugFixChecks.walkHero.displayHeight}`
  );
  assert(
    /^hero_attack_(south|east|north|west)_1$/.test(hallBugFixChecks.spinHero.frame || ''),
    `Spin Attack must render hero_attack_*_1, got ${hallBugFixChecks.spinHero.frame}`
  );
  assert.equal(hallBugFixChecks.spinHero.scaleX, 0.5, 'Spin Attack Hero scaleX must stay 0.5');
  assert(hallBugFixChecks.pushReleaseHero, 'Failed to capture Hero during crate push release window');
  assert.equal(hallBugFixChecks.pushReleaseHero.alpha, 1, 'Hero must remain alpha=1 during crate push release');
  assert.equal(hallBugFixChecks.pushReleaseHero.scaleX, 0.5, 'Pushing Hero scaleX must stay 0.5');
  assert.equal(hallBugFixChecks.closedChest?.frame, 'chest_closed');
  assert.equal(hallBugFixChecks.openChest?.frame, 'chest_open');
  assert(
    Math.abs(hallBugFixChecks.openChest.displayWidth - hallBugFixChecks.closedChest.displayWidth) <= 1.0,
    `Quest Chest displayWidth shrunk/popped on open: closed=${hallBugFixChecks.closedChest.displayWidth}, open=${hallBugFixChecks.openChest.displayWidth}`
  );
  assert.equal(hallBugFixChecks.shieldHero?.frame, 'hero_shield_south_0', `Expected hero_shield_south_0, got ${hallBugFixChecks.shieldHero?.frame}`);
  assert.equal(hallBugFixChecks.shieldHero?.scaleX, 0.5, 'Shield Hero scaleX must stay 0.5');
  assert.equal(hallBugFixChecks.liftHero?.frame, 'hero_lift_north_0', `Expected hero_lift_north_0, got ${hallBugFixChecks.liftHero?.frame}`);
  assert.equal(hallBugFixChecks.liftHero?.scaleX, 0.5, 'Lift Hero scaleX must stay 0.5');
  assert.equal(hallBugFixChecks.liftHero?.carryingVisible, true, 'Overhead carried sprite must be visible when lifting');

  // P2.7: Verify live rendering of Hero bow/jump/swim poses, Puzzle braziers ignition + PointLight, and Arcane Mage orb
  const p27Runtime = await page.evaluate(() => {
    const pack = window.__PHASER_PACK__;
    const dt = 1 / 60;
    pack.sim.step(0, {intents: [{type: 'reset_run', roomId: 'puzzle'}]});
    pack.syncVisuals();
    const initialBraziers = pack.getSceneState().braziers;
    const lightsBefore = pack.getFxState().pointLightCount;

    // Bow pose + arrow lighting brazier 0
    const s = pack.sim.snapshot();
    s.hero.x = 3.5;
    s.hero.y = 2.2;
    s.hero.facing = 'west';
    pack.sim.restore(s);
    pack.sim.step(dt, {intents: [{type: 'face', direction: 'west'}, {type: 'arrow'}]});
    pack.syncVisuals();
    const bowHero = pack.getSceneState().hero;
    for (let i = 0; i < 20; i++) pack.sim.step(dt, {});
    pack.syncVisuals();
    const litBraziers = pack.getSceneState().braziers;
    const lightsAfter = pack.getFxState().pointLightCount;

    // Roc's Feather jump pose
    const js = pack.sim.snapshot();
    js.hero.bowTimer = 0;
    js.hero.facing = 'south';
    pack.sim.restore(js);
    pack.sim.step(dt, {intents: [{type: 'jump'}]});
    pack.syncVisuals();
    const jumpHero = pack.getSceneState().hero;

    // Shallow-water swim pose in beach
    pack.sim.step(0, {intents: [{type: 'jump_room', roomId: 'beach'}]});
    const ws = pack.sim.snapshot();
    ws.hero.x = 4.5;
    ws.hero.y = 6.7;
    ws.hero.facing = 'east';
    pack.sim.restore(ws);
    pack.sim.step(dt, {move: {x: 1, y: 0}});
    pack.syncVisuals();
    const swimHero = pack.getSceneState().hero;

    // Arcane Mage + arcane-orb-pulse in tiled_dungeon
    pack.sim.step(0, {intents: [{type: 'jump_room', roomId: 'tiled_dungeon'}]});
    const ms = pack.sim.snapshot();
    ms.hero.x = 9.5;
    ms.hero.y = 6.8;
    pack.sim.restore(ms);
    let orbState = [];
    for (let i = 0; i < 120; i++) {
      pack.sim.step(dt, {shieldHold: true});
      if (pack.sim.room.enemyProjectiles.length > 0) {
        pack.syncVisuals();
        orbState = pack.getSceneState().enemyProjectiles;
        break;
      }
    }
    const mageView = pack.getSceneState().enemies.find(e => e.id === 'tiled_dg_mage') || null;
    return {initialBraziers, lightsBefore, litBraziers, lightsAfter, bowHero, jumpHero, swimHero, orbState, mageView};
  });
  assert.equal(p27Runtime.initialBraziers.length, 2, 'Expected 2 rendered braziers in puzzle');
  assert.equal(p27Runtime.initialBraziers[0].frame, 'prop_brazier_unlit');
  assert.equal(p27Runtime.bowHero?.frame, 'hero_bow_west_0', `Expected hero_bow_west_0, got ${p27Runtime.bowHero?.frame}`);
  assert.equal(p27Runtime.bowHero?.scaleX, 0.5);
  assert.equal(p27Runtime.litBraziers.filter(b => b.lit).length, 1, 'Arrow must visually ignite puzzle brazier');
  assert.equal(p27Runtime.litBraziers.find(b => b.lit)?.anim, 'brazier-flame');
  assert(p27Runtime.lightsAfter > p27Runtime.lightsBefore, 'Igniting brazier must add dynamic torch PointLight');
  assert.equal(p27Runtime.jumpHero?.frame, 'hero_jump_south_0', `Expected hero_jump_south_0, got ${p27Runtime.jumpHero?.frame}`);
  assert.equal(p27Runtime.jumpHero?.scaleX, 0.5);
  assert.equal(p27Runtime.swimHero?.frame, 'hero_swim_east_0', `Expected hero_swim_east_0, got ${p27Runtime.swimHero?.frame}`);
  assert.equal(p27Runtime.swimHero?.scaleX, 0.5);
  assert(p27Runtime.mageView && p27Runtime.mageView.visible, 'Expected visible Arcane Mage in tiled_dungeon');
  assert(p27Runtime.orbState.length >= 1, 'Expected rendered Arcane Orb projectile in tiled_dungeon');
  assert.equal(p27Runtime.orbState[0].anim, 'arcane-orb-pulse');

  // v1.2 Track 2: Live Phaser 4 verification of multi-frame bow/swim cycles, hero-item-get, boomerang,
  // cracked floor -> pit swap, timed switch glow, Moss Guardian boss bar/anim, and Mimic Chest disguise -> chomp
  const v12Runtime = await page.evaluate(async () => {
    const pack = window.__PHASER_PACK__;
    const dt = 1 / 60;
    // 1) Multi-frame hero-bow-west (frame 0 -> frame 1, deterministic frame check without wall-clock race)
    const scene = pack.game.scene.getScene('DungeonScene');
    pack.sim.step(0, {intents: [{type: 'reset_run', roomId: 'puzzle'}]});
    const b0Snap = pack.sim.snapshot();
    b0Snap.hero.x = 3.5;
    b0Snap.hero.y = 2.2;
    b0Snap.hero.facing = 'west';
    pack.sim.restore(b0Snap);
    pack.sim.step(dt, {intents: [{type: 'arrow'}]});
    pack.syncVisuals();
    const bowStart = pack.getSceneState().hero;
    const bowAnimFrames = scene.anims.get('hero-bow-west')?.frames.map(f => f.textureFrame) || [];
    scene.heroSprite.anims.nextFrame();
    const bowLater = pack.getSceneState().hero;

    // 2) Multi-frame hero-swim-east (frame 0 -> frame 1) in beach
    pack.sim.step(0, {intents: [{type: 'jump_room', roomId: 'beach'}]});
    const swSnap = pack.sim.snapshot();
    swSnap.hero.x = 4.5;
    swSnap.hero.y = 6.7;
    swSnap.hero.facing = 'east';
    pack.sim.restore(swSnap);
    pack.sim.step(dt, {move: {x: 1, y: 0}});
    pack.syncVisuals();
    const swimStart = pack.getSceneState().hero;
    const swimAnimFrames = scene.anims.get('hero-swim-east')?.frames.map(f => f.textureFrame) || [];
    scene.heroSprite.anims.nextFrame();
    const swimLater = pack.getSceneState().hero;

    // 3) Boomerang sprite + cracked floor collapse + timed switch in puzzle
    pack.sim.step(0, {intents: [{type: 'reset_run', roomId: 'puzzle'}]});
    pack.sim.step(dt, {intents: [{type: 'boomerang'}]});
    pack.syncVisuals();
    const boomSprites = pack.getSceneState().boomerangs;
    const cfSnap = pack.sim.snapshot();
    cfSnap.hero.x = 4.5;
    cfSnap.hero.y = 6.8;
    pack.sim.restore(cfSnap);
    for (let i = 0; i < 45; i++) pack.sim.step(dt, {});
    pack.syncVisuals();
    const crackedAfter = pack.getSceneState().crackedFloors;

    // 4) 2f hero-item-get on opening Hall Quest Chest
    pack.sim.step(0, {intents: [{type: 'reset_run', roomId: 'hall'}]});
    const igSnap = pack.sim.snapshot();
    igSnap.run.questStage = 'chest';
    igSnap.hero.x = 9.5;
    igSnap.hero.y = 3.0;
    pack.sim.restore(igSnap);
    pack.sim.step(0, {intents: [{type: 'interact'}]});
    pack.syncVisuals();
    const itemGetHero = pack.getSceneState().hero;

    // 5) Moss Guardian Boss in forest (animated sprite + Boss HP bar)
    pack.sim.step(0, {intents: [{type: 'jump_room', roomId: 'forest'}]});
    const mgSnap = pack.sim.snapshot();
    mgSnap.hero.x = 7.4;
    mgSnap.hero.y = 5.6;
    pack.sim.restore(mgSnap);
    pack.sim.step(dt, {});
    pack.syncVisuals();
    const mossView = pack.getSceneState().enemies.find(e => e.id === 'forest_moss_guardian') || null;
    const mossHud = pack.getHudState();

    // 6) Mimic Chest disguise -> chomp in tiled_dungeon
    pack.sim.step(0, {intents: [{type: 'jump_room', roomId: 'tiled_dungeon'}]});
    pack.syncVisuals();
    const mimicDisguise = pack.getSceneState().enemies.find(e => e.id === 'tiled_dg_mimic') || null;
    const mmSnap = pack.sim.snapshot();
    mmSnap.hero.x = 12.2;
    mmSnap.hero.y = 2.4;
    pack.sim.restore(mmSnap);
    pack.sim.step(dt, {});
    pack.syncVisuals();
    const mimicAwake = pack.getSceneState().enemies.find(e => e.id === 'tiled_dg_mimic') || null;

    return {bowStart, bowAnimFrames, bowLater, swimStart, swimAnimFrames, swimLater, boomSprites, crackedAfter, itemGetHero, mossView, mossHud, mimicDisguise, mimicAwake};
  });
  assert.equal(v12Runtime.bowStart?.anim, 'hero-bow-west');
  assert.deepEqual(v12Runtime.bowAnimFrames, ['hero_bow_west_0', 'hero_bow_west_1']);
  assert.equal(v12Runtime.bowLater?.frame, 'hero_bow_west_1', `Expected hero-bow-west to advance to hero_bow_west_1, got ${v12Runtime.bowLater?.frame}`);
  assert.equal(v12Runtime.bowLater?.scaleX, 0.5);
  assert.equal(v12Runtime.swimStart?.anim, 'hero-swim-east');
  assert.deepEqual(v12Runtime.swimAnimFrames, ['hero_swim_east_0', 'hero_swim_east_1']);
  assert.equal(v12Runtime.swimLater?.frame, 'hero_swim_east_1', `Expected hero-swim-east to advance to hero_swim_east_1, got ${v12Runtime.swimLater?.frame}`);
  assert.equal(v12Runtime.boomSprites.length, 1, 'Expected rendered item_boomerang sprite');
  assert.equal(v12Runtime.boomSprites[0].frame, 'item_boomerang');
  assert.equal(v12Runtime.crackedAfter[0]?.pitVisible, true, 'Collapsed cracked floor must show abyss pit tile');
  assert.equal(v12Runtime.itemGetHero?.anim, 'hero-item-get', `Expected hero-item-get anim, got ${v12Runtime.itemGetHero?.anim}`);
  assert.equal(v12Runtime.itemGetHero?.carryingVisible, true, 'Overhead reward icon must be visible during item_get');
  assert(v12Runtime.mossView && v12Runtime.mossView.visible, 'Expected visible Ancient Moss Guardian in forest');
  assert.equal(v12Runtime.mossHud?.bossBarVisible, true, 'Boss HP bar must appear when engaging Moss Guardian');
  assert(v12Runtime.mossHud?.bossName?.includes('Moss Guardian'), `Unexpected Moss Guardian boss bar label: ${v12Runtime.mossHud?.bossName}`);
  assert.equal(v12Runtime.mimicDisguise?.anim, 'mimic-disguise', `Expected mimic-disguise initially, got ${v12Runtime.mimicDisguise?.anim}`);
  assert.equal(v12Runtime.mimicAwake?.anim, 'mimic-chomp', `Expected mimic-chomp on ambush, got ${v12Runtime.mimicAwake?.anim}`);

  // v1.3 Track 3: Verify Opus-in-OGG audio decoding in Chromium OfflineAudioContext, live audio controller state,
  // room ambience switching, portrait emotions, keycap prompt badge, openTiledChest, and living environment anims
  const v13Runtime = await page.evaluate(async () => {
    const pack = window.__PHASER_PACK__;
    const scene = pack.game.scene.getScene('DungeonScene');
    const decoded = {};
    for (const rel of [
      'assets/audio/slash.ogg',
      'assets/audio/pot_smash.ogg',
      'assets/audio/dash.ogg',
      'assets/audio/jump.ogg',
      'assets/audio/charge_ready.ogg',
      'assets/audio/boss_roar.ogg',
      'assets/audio/sting_puzzle_secret.ogg',
      'assets/audio/sting_item_fanfare.ogg',
      'assets/audio/sting_boss_intro.ogg',
      'assets/audio/sting_inn_rest.ogg',
      'assets/audio/sting_victory_clear.ogg',
      'assets/audio/sting_game_over.ogg',
      'assets/audio/ambient_village_breeze.ogg',
      'assets/audio/ambient_dungeon_echo.ogg',
      'assets/audio/ambient_alpine_wind.ogg',
      'assets/audio/ambient_volcanic_forge.ogg',
    ]) {
      const resp = await fetch(rel);
      const buf = await resp.arrayBuffer();
      const ctx = new OfflineAudioContext(1, 48000, 48000);
      const audioBuf = await ctx.decodeAudioData(buf);
      decoded[rel] = {duration: Number(audioBuf.duration.toFixed(3)), sampleRate: audioBuf.sampleRate, channels: audioBuf.numberOfChannels};
    }

    // Room ambience transitions + living environment animations
    pack.sim.step(0, {intents: [{type: 'jump_room', roomId: 'overworld'}]});
    pack.syncVisuals();
    const owAudio = pack.getAudioState();
    const owAmbientAnims = pack.getSceneState().ambientAnims.map(a => a.anim);

    pack.sim.step(0, {intents: [{type: 'jump_room', roomId: 'interior'}]});
    pack.syncVisuals();
    const intAudio = pack.getAudioState();
    const intAmbientAnims = pack.getSceneState().ambientAnims.map(a => a.anim);

    pack.sim.step(0, {intents: [{type: 'jump_room', roomId: 'hall'}]});
    pack.syncVisuals();
    const hallAudio = pack.getAudioState();
    const hallAmbientAnims = pack.getSceneState().ambientAnims.map(a => a.anim);

    pack.sim.step(0, {intents: [{type: 'jump_room', roomId: 'beach'}]});
    pack.syncVisuals();
    const beachAudio = pack.getAudioState();
    const beachSerpentSegCount = scene.entityViews.enemies.get('beach_serpent_moldorm')?.segmentSprites?.length || 0;

    pack.sim.step(0, {intents: [{type: 'jump_room', roomId: 'town_plaza'}]});
    pack.syncVisuals();
    const plazaAudio = pack.getAudioState();
    const plazaAmbientAnims = pack.getSceneState().ambientAnims.map(a => a.anim);

    pack.sim.step(0, {intents: [{type: 'jump_room', roomId: 'volcanic_sanctum'}]});
    pack.syncVisuals();
    const volcanicAudio = pack.getAudioState();
    const volcanicAmbientAnims = pack.getSceneState().ambientAnims.map(a => a.anim);

    pack.sim.step(0, {intents: [{type: 'jump_room', roomId: 'crag'}]});
    pack.syncVisuals();
    const cragAudio = pack.getAudioState();

    // Portrait emotions, keycap prompt badge & openTiledChest live Phaser 4 helpers
    const tex = scene.textures.get('dungeon');
    const emotions = {
      heroDet: pack.sdkHelpers.resolveSpeakerPortrait('hero', 'determined', tex),
      heroSur: pack.sdkHelpers.resolveSpeakerPortrait('hero', 'surprised', tex),
      elderHappy: pack.sdkHelpers.resolveSpeakerPortrait('npc.elder', 'happy', tex),
      shopkeeperHappy: pack.sdkHelpers.resolveSpeakerPortrait('npc.shopkeeper', 'happy', tex),
      innkeeperHappy: pack.sdkHelpers.resolveSpeakerPortrait('npc.innkeeper', 'happy', tex),
      blacksmithProud: pack.sdkHelpers.resolveSpeakerPortrait('npc.blacksmith', 'proud', tex),
      villagerExcited: pack.sdkHelpers.resolveSpeakerPortrait('npc.villager', 'excited', tex),
      guardAlert: pack.sdkHelpers.resolveSpeakerPortrait('npc.guard', 'alert', tex),
    };
    const badge = pack.sdkHelpers.createInputPromptBadge(scene, {x: 120, y: 120, key: 'E', label: '交互', atlasKey: 'dungeon'});
    const badgeE = badge.getState();
    badge.setKey('SPACE');
    const badgeSpace = badge.getState();
    badge.setKey('ABXY');
    const badgeAbxy = badge.getState();
    badge.destroy();

    const chestSp = scene.add.sprite(200, 200, 'dungeon', 'chest_closed');
    const chestRes = pack.sdkHelpers.openTiledChest(scene, chestSp, {atlasKey: 'dungeon'});
    const chestAnimRunning = chestSp.anims?.currentAnim?.key || null;
    chestSp.destroy();

    return {
      decoded,
      owAudio,
      owAmbientAnims,
      intAudio,
      intAmbientAnims,
      hallAudio,
      hallAmbientAnims,
      beachAudio,
      beachSerpentSegCount,
      plazaAudio,
      plazaAmbientAnims,
      volcanicAudio,
      volcanicAmbientAnims,
      cragAudio,
      emotions,
      badgeE,
      badgeSpace,
      badgeAbxy,
      chestRes,
      chestAnimRunning,
    };
  });
  assert(v13Runtime.decoded['assets/audio/slash.ogg'].duration > 0.1, 'slash.ogg failed OfflineAudioContext decode');
  assert(v13Runtime.decoded['assets/audio/pot_smash.ogg'].duration > 0.2, 'pot_smash.ogg failed OfflineAudioContext decode');
  assert(
    v13Runtime.decoded['assets/audio/ambient_village_breeze.ogg'].duration >= 2.95,
    `Expected ~3.0s seamless village loop, got ${v13Runtime.decoded['assets/audio/ambient_village_breeze.ogg'].duration}`
  );
  assert(
    v13Runtime.decoded['assets/audio/ambient_dungeon_echo.ogg'].duration >= 2.95,
    `Expected ~3.0s seamless dungeon loop, got ${v13Runtime.decoded['assets/audio/ambient_dungeon_echo.ogg'].duration}`
  );
  assert(v13Runtime.decoded['assets/audio/sting_puzzle_secret.ogg'].duration > 0.9, 'sting_puzzle_secret.ogg failed decode');
  assert(v13Runtime.decoded['assets/audio/sting_item_fanfare.ogg'].duration > 1.2, 'sting_item_fanfare.ogg failed decode');
  assert(v13Runtime.decoded['assets/audio/sting_boss_intro.ogg'].duration > 1.1, 'sting_boss_intro.ogg failed decode');
  assert(v13Runtime.decoded['assets/audio/sting_inn_rest.ogg'].duration > 1.2, 'sting_inn_rest.ogg failed decode');
  assert(v13Runtime.decoded['assets/audio/boss_roar.ogg'].duration > 0.35, 'boss_roar.ogg failed decode');
  assert(v13Runtime.decoded['assets/audio/sting_victory_clear.ogg'].duration > 1.2, 'sting_victory_clear.ogg failed decode');
  assert(v13Runtime.decoded['assets/audio/sting_game_over.ogg'].duration > 1.1, 'sting_game_over.ogg failed decode');
  assert(v13Runtime.decoded['assets/audio/ambient_alpine_wind.ogg'].duration >= 2.95, 'ambient_alpine_wind.ogg failed 3s loop check');
  assert(v13Runtime.decoded['assets/audio/ambient_volcanic_forge.ogg'].duration >= 2.95, 'ambient_volcanic_forge.ogg failed 3s loop check');
  assert.equal(v13Runtime.owAudio?.loadedFoleyCount, 20, `Expected 20 loaded foley SFX cues, got ${v13Runtime.owAudio?.loadedFoleyCount}`);
  assert.equal(v13Runtime.owAudio?.loadedStingCount, 6, `Expected 6 loaded musical stings, got ${v13Runtime.owAudio?.loadedStingCount}`);
  assert.equal(v13Runtime.owAudio?.loadedAmbientCount, 6, `Expected 6 loaded ambient loops, got ${v13Runtime.owAudio?.loadedAmbientCount}`);
  assert.equal(v13Runtime.owAudio?.desiredAmbience, 'village');
  assert.equal(v13Runtime.intAudio?.desiredAmbience, 'interior');
  assert.equal(v13Runtime.hallAudio?.desiredAmbience, 'dungeon');
  assert.equal(v13Runtime.beachAudio?.desiredAmbience, 'coast');
  assert.equal(v13Runtime.plazaAudio?.desiredAmbience, 'village');
  assert.equal(v13Runtime.volcanicAudio?.desiredAmbience, 'volcanic');
  assert.equal(v13Runtime.cragAudio?.desiredAmbience, 'alpine');
  assert(v13Runtime.plazaAmbientAnims.includes('plaza-fountain-flow'), `Expected plaza-fountain-flow in town_plaza, got ${v13Runtime.plazaAmbientAnims}`);
  assert(v13Runtime.plazaAmbientAnims.includes('campfire-flame-flicker'), `Expected campfire-flame-flicker in town_plaza, got ${v13Runtime.plazaAmbientAnims}`);
  assert(v13Runtime.volcanicAmbientAnims.includes('dungeon-torch-flicker'), `Expected dungeon-torch-flicker in volcanic_sanctum, got ${v13Runtime.volcanicAmbientAnims}`);
  assert(v13Runtime.owAmbientAnims.includes('tree-wind-sway'), `Expected tree-wind-sway in overworld, got ${v13Runtime.owAmbientAnims}`);
  assert(v13Runtime.owAmbientAnims.includes('flowers-wind-sway'), `Expected flowers-wind-sway in overworld, got ${v13Runtime.owAmbientAnims}`);
  assert(v13Runtime.owAmbientAnims.includes('chimney-smoke-puff'), `Expected chimney-smoke-puff in overworld, got ${v13Runtime.owAmbientAnims}`);
  assert(v13Runtime.intAmbientAnims.includes('hearth-flame-flicker'), `Expected hearth-flame-flicker in interior, got ${v13Runtime.intAmbientAnims}`);
  assert(v13Runtime.hallAmbientAnims.includes('dungeon-torch-flicker'), `Expected dungeon-torch-flicker in hall, got ${v13Runtime.hallAmbientAnims}`);
  assert.equal(v13Runtime.beachSerpentSegCount, 4, `Expected 4 rendered Moldorm segments in beach, got ${v13Runtime.beachSerpentSegCount}`);
  assert.equal(v13Runtime.emotions.heroDet, 'ui_portrait_hero_determined');
  assert.equal(v13Runtime.emotions.heroSur, 'ui_portrait_hero_surprised');
  assert.equal(v13Runtime.emotions.elderHappy, 'ui_portrait_elder_happy');
  assert.equal(v13Runtime.emotions.shopkeeperHappy, 'ui_portrait_shopkeeper_happy');
  assert.equal(v13Runtime.emotions.innkeeperHappy, 'ui_portrait_shopkeeper_happy');
  assert.equal(v13Runtime.emotions.blacksmithProud, 'ui_portrait_blacksmith_proud');
  assert.equal(v13Runtime.emotions.villagerExcited, 'ui_portrait_villager_excited');
  assert.equal(v13Runtime.emotions.guardAlert, 'ui_portrait_townguard_alert');
  assert.equal(v13Runtime.badgeE.frame, 'ui_keycap_e');
  assert.equal(v13Runtime.badgeE.rendered, true);
  assert.equal(v13Runtime.badgeSpace.frame, 'ui_keycap_space');
  assert.equal(v13Runtime.badgeAbxy.frame, 'ui_gamepad_abxy');
  assert.equal(v13Runtime.chestRes.played, true);
  assert.equal(v13Runtime.chestAnimRunning, 'chest-open-seq');

  // In overworld, defeat Boss Golem through sim combat intents and verify 2 distinct loot_coin drops
  const bossResult = await page.evaluate(() => {
    const pack = window.__PHASER_PACK__;
    pack.sim.step(0, {intents: [{type: 'reset_run', roomId: 'overworld'}]});

    const stepUntil = (predicate, maxSec, inputFn) => {
      let elapsed = 0;
      const dt = 1 / 60;
      while (elapsed < maxSec) {
        if (predicate(pack.sim.room, pack.sim.run)) return true;
        pack.sim.step(dt, inputFn(pack.sim.room, pack.sim.run));
        elapsed += dt;
      }
      return Boolean(predicate(pack.sim.room, pack.sim.run));
    };

    const stepFor = (sec, input = {}) => {
      let rem = sec;
      const dt = 1 / 60;
      while (rem > 1e-6) {
        const d = Math.min(dt, rem);
        pack.sim.step(d, input);
        rem -= d;
      }
    };

    const approached = stepUntil(
      r => {
        const g = r.enemies.find(e => e.id === 'overworld_golem');
        return Boolean(g && Math.hypot(g.x - r.hero.x, g.y - r.hero.y) <= 1.3);
      },
      6,
      () => ({move: {x: 1, y: 0}})
    );

    for (let i = 0; i < 8; i++) {
      const g = pack.sim.room.enemies.find(e => e.id === 'overworld_golem');
      if (!g || !g.alive) break;
      stepFor(0.9, {intents: [{type: 'face', direction: 'east'}]});
      stepUntil(
        r => {
          const gm = r.enemies.find(e => e.id === 'overworld_golem');
          return !gm || !gm.alive || Math.hypot(gm.x - r.hero.x, gm.y - r.hero.y) <= 1.25;
        },
        2,
        () => ({move: {x: 1, y: 0}})
      );
      if (!pack.sim.room.enemies.find(e => e.id === 'overworld_golem')?.alive) break;
      stepFor(0.02, {intents: [{type: 'face', direction: 'east'}, {type: 'attack'}]});
      stepFor(0.4);
    }

    const golem = pack.sim.room.enemies.find(e => e.id === 'overworld_golem');
    const coins = pack.sim.room.loots
      .filter(l => l.assetId === 'loot_coin')
      .map(l => ({id: l.id, x: l.x, y: l.y}));
    const {width, height} = pack.sim.room.grid;

    return {
      approached,
      roomId: pack.roomId,
      golemAlive: golem?.alive,
      golemHp: golem?.hp,
      coins,
      grid: {width, height},
    };
  });

  assert.equal(bossResult.approached, true, 'Hero must approach Overworld Boss Golem');
  assert.equal(bossResult.roomId, 'overworld');
  assert.equal(bossResult.golemAlive, false, 'Overworld Boss Golem must be defeated');
  assert.equal(bossResult.golemHp, 0);
  assert.equal(bossResult.coins.length, 2, 'Defeating Boss Golem must spawn 2 loot_coin drops');
  for (const coin of bossResult.coins) {
    assert(Number.isFinite(coin.x) && Number.isFinite(coin.y), `Invalid coin coords: ${JSON.stringify(coin)}`);
    assert(
      coin.x >= 0 && coin.y >= 0 && coin.x < bossResult.grid.width && coin.y < bossResult.grid.height,
      `Coin drop out of room bounds: ${JSON.stringify(coin)}`
    );
  }
  assert(
    Math.hypot(bossResult.coins[0].x - bossResult.coins[1].x, bossResult.coins[0].y - bossResult.coins[1].y) > 0.1,
    'Double coin drops must spawn at distinct coordinates'
  );

  // Let Phaser render the defeated boss + 2 loot_coin sprites cleanly
  await page.waitForTimeout(80);

  // Snapshot Play state before entering Pack Inspector
  const beforeInspector = await page.evaluate(() => {
    const pack = window.__PHASER_PACK__;
    return {
      roomId: pack.roomId,
      hp: pack.sim.run.hp,
      gems: pack.sim.run.gems,
      runTime: pack.sim.run.runTime,
      lootCount: pack.sim.room.loots.filter(l => l.assetId === 'loot_coin').length,
    };
  });

  // Toggle Pack Inspector mode via real DOM controls, test category filter + backdrop + Scale Lineup + paused sim ticks
  await page.locator('#mode-switch button[data-mode="inspector"]').click({timeout: 20000});
  await page.waitForFunction(
    () =>
      window.__PHASER_PACK__.mode === 'inspector' &&
      document.getElementById('inspector-panel')?.classList.contains('visible'),
    {timeout: 20000}
  );

  const runTimeAtEnter = await page.evaluate(() => window.__PHASER_PACK__.sim.run.runTime);
  assert(runTimeAtEnter > 0, `Expected runTimeAtEnter > 0 before entering Pack Inspector, got ${runTimeAtEnter}`);
  await page.waitForTimeout(180);
  const runTimeWhileInspecting = await page.evaluate(() => window.__PHASER_PACK__.sim.run.runTime);
  assert.equal(runTimeWhileInspecting, runTimeAtEnter, 'Simulation ticks must pause while in Pack Inspector mode');

  assert.equal(
    config.catalogMeta.categories.enemies_static_ref,
    undefined,
    'All 5 enemies_static_ref entries should be graduated to enemies'
  );
  for (const category of ['buildings', 'items', 'enemies', 'tiles']) {
    await page.locator(`#inspector-categories button[data-category="${category}"]`).click({timeout: 20000});
    await page.waitForFunction(
      cat =>
        window.__PHASER_PACK__.inspectorState.category === cat &&
        document.querySelector(`#inspector-categories button[data-category="${cat}"]`)?.classList.contains('active'),
      category,
      {timeout: 20000}
    );
    const inspState = await page.evaluate(() => window.__PHASER_PACK__.inspectorState);
    assert.equal(inspState.category, category);
    assert.deepEqual(
      inspState.filteredIds,
      config.catalogMeta.categories[category],
      `Inspector category "${category}" filteredIds mismatch`
    );
    if (category === 'tiles') {
      assert.equal(inspState.filteredIds.length, 37, 'Expected 23 base/9-slice + 14 Wang autotile sheets in tiles category');
      assert(inspState.filteredIds.includes('autotile_wang_grass_water'), 'Missing autotile_wang_grass_water in tiles inspector');
      assert(inspState.filteredIds.includes('autotile_wang_grass_slate'), 'Missing autotile_wang_grass_slate in tiles inspector');
      assert(inspState.filteredIds.includes('autotile_wang_wood_stone'), 'Missing autotile_wang_wood_stone in tiles inspector');
      assert(inspState.filteredIds.includes('autotile_wang_slate_snow'), 'Missing autotile_wang_slate_snow in tiles inspector');
      assert(inspState.filteredIds.includes('autotile_wang_floor_obsidian'), 'Missing autotile_wang_floor_obsidian in tiles inspector');
      assert(inspState.filteredIds.includes('autotile_wang_grass_cobble'), 'Missing autotile_wang_grass_cobble in tiles inspector');
      assert(inspState.filteredIds.includes('autotile_wang_floor_volcanic'), 'Missing autotile_wang_floor_volcanic in tiles inspector');
      const hasWangTex = await page.evaluate(
        () =>
          window.__PHASER_PACK__.game.textures.exists('wang-preview-autotile_wang_grass_water') &&
          window.__PHASER_PACK__.game.textures.exists('wang-preview-autotile_wang_grass_slate') &&
          window.__PHASER_PACK__.game.textures.exists('wang-preview-autotile_wang_slate_snow') &&
          window.__PHASER_PACK__.game.textures.exists('wang-preview-autotile_wang_floor_obsidian') &&
          window.__PHASER_PACK__.game.textures.exists('wang-preview-autotile_wang_grass_cobble') &&
          window.__PHASER_PACK__.game.textures.exists('wang-preview-autotile_wang_floor_volcanic')
      );
      assert.equal(hasWangTex, true, 'Expected pre-baked Wang preview canvas textures');
    }
    await page.waitForTimeout(40);
  }

  // Verify Anim Sheets category browser exposes all 17 animSheets
  await page.locator('#inspector-categories button[data-category="anim_sheets"]').click({timeout: 20000});
  await page.waitForFunction(
    () =>
      window.__PHASER_PACK__.inspectorState.category === 'anim_sheets' &&
      document.querySelector('#inspector-categories button[data-category="anim_sheets"]')?.classList.contains('active'),
    {timeout: 20000}
  );
  const animSheetsInspState = await page.evaluate(() => window.__PHASER_PACK__.inspectorState);
  assert.equal(
    animSheetsInspState.filteredIds.length,
    Object.keys(config.catalogMeta.animSheets || {}).length,
    `Expected all ${Object.keys(config.catalogMeta.animSheets || {}).length} animSheets in inspector`
  );
  assert.equal(animSheetsInspState.filteredIds.length, 70, 'Expected 70 animSheets in Pack Inspector');
  await page.waitForTimeout(40);

  await page.locator('#inspector-bg').selectOption('checker', {timeout: 20000});
  await page.locator('#inspector-lineup-btn').click({timeout: 20000});
  await page.waitForFunction(
    () =>
      window.__PHASER_PACK__.inspectorState.backdrop === 'checker' &&
      window.__PHASER_PACK__.inspectorState.lineup === true &&
      document.getElementById('inspector-lineup-btn')?.classList.contains('active'),
    {timeout: 20000}
  );
  await page.waitForTimeout(40);

  // Verify 3x3 Tile Wrap inspector mode + seam grid toggle
  await page.locator('#inspector-tilewrap-btn').click({timeout: 20000});
  await page.waitForFunction(
    () =>
      window.__PHASER_PACK__.inspectorState.tileWrap === true &&
      window.__PHASER_PACK__.inspectorState.lineup === false &&
      document.getElementById('inspector-tilewrap-btn')?.classList.contains('active'),
    {timeout: 20000}
  );
  await page.locator('#inspector-seamgrid-btn').click({timeout: 20000});
  await page.waitForFunction(
    () => window.__PHASER_PACK__.inspectorState.showSeamLines === false,
    {timeout: 20000}
  );
  await page.locator('#inspector-seamgrid-btn').click({timeout: 20000});
  await page.waitForTimeout(40);
  // Exit Tile Wrap and verify dynamic P1 actor animations in the Animation Scrubber
  await page.locator('#inspector-tilewrap-btn').click({timeout: 20000});
  await page.waitForFunction(
    () => window.__PHASER_PACK__.inspectorState.tileWrap === false,
    {timeout: 20000}
  );
  for (const animOpt of ['boss-golem-attack', 'bat-flap', 'elder-talk', 'shopkeeper-talk', 'shopkeeper-walk-side', 'shopkeeper-walk-north', 'blacksmith-talk', 'blacksmith-walk-side', 'blacksmith-walk-south', 'villager-talk', 'villager-walk-side', 'villager-walk-north', 'guard-talk', 'guard-walk-side', 'guard-walk-south', 'hero-defeat', 'hero-item-get', 'boar-trot', 'crimson-knight-cleave', 'moss-guardian-slam', 'astral-archmage-idle', 'astral-archmage-cast', 'serpent-head-idle', 'serpent-tail-glow', 'slime-king-idle', 'slime-king-slam', 'astral-dragon-idle', 'astral-dragon-breath', 'mimic-chomp', 'goblin-walk-south', 'vfx-slash-arc', 'vfx-bomb-explosion', 'vfx-pot-shards', 'beach-wet-shore', 'tree-wind-sway', 'flowers-wind-sway', 'hearth-flame-flicker', 'chimney-smoke-puff', 'chest-open-seq', 'dungeon-torch-flicker', 'plaza-fountain-flow', 'campfire-flame-flicker']) {
    await page.locator('#inspector-anim-key').selectOption(animOpt, {timeout: 20000});
    await page.waitForFunction(
      key => window.__PHASER_PACK__.inspectorState.animKey === key,
      animOpt,
      {timeout: 20000}
    );
  }
  await page.waitForTimeout(40);

  // Return to Play Showcase via real DOM button and verify room & run state preserved
  await page.locator('#mode-switch button[data-mode="play"]').click({timeout: 20000});
  await page.waitForFunction(
    () =>
      window.__PHASER_PACK__.mode === 'play' &&
      !document.getElementById('inspector-panel')?.classList.contains('visible'),
    {timeout: 20000}
  );
  await page.waitForTimeout(60);

  const afterPlayReturn = await page.evaluate(() => {
    const pack = window.__PHASER_PACK__;
    return {
      roomId: pack.roomId,
      hp: pack.sim.run.hp,
      gems: pack.sim.run.gems,
      lootCount: pack.sim.room.loots.filter(l => l.assetId === 'loot_coin').length,
    };
  });
  assert.equal(afterPlayReturn.roomId, beforeInspector.roomId, 'Room ID must be preserved across Inspector toggle');
  assert.equal(afterPlayReturn.hp, beforeInspector.hp, 'Hero HP must be preserved across Inspector toggle');
  assert.equal(afterPlayReturn.gems, beforeInspector.gems, 'Gems must be preserved across Inspector toggle');
  assert.equal(
    afterPlayReturn.lootCount,
    beforeInspector.lootCount,
    'Room loot drops must be preserved across Inspector toggle'
  );

  // Verify retry_room ('R') rebuilds defeated enemy sprite cleanly in DungeonScene
  const beforeRetryOverworld = await page.evaluate(() => window.__PHASER_PACK__.getSceneState());
  assert.equal(
    beforeRetryOverworld.enemies.some(e => e.id === 'overworld_golem'),
    false,
    'Defeated golem sprite should be removed before retry_room'
  );
  await page.locator('#game-wrap canvas').click({timeout: 20000});
  await page.keyboard.press('r');
  await page.waitForFunction(
    () => {
      const pack = window.__PHASER_PACK__;
      const simGolem = pack.sim.room.enemies.find(e => e.id === 'overworld_golem');
      const viewGolem = pack.getSceneState().enemies.find(e => e.id === 'overworld_golem');
      return Boolean(simGolem?.alive && viewGolem?.visible && viewGolem?.active);
    },
    {timeout: 20000}
  );

  // Verify retry_room ('R') in hall also recreates smashed breakable prop sprites in DungeonScene
  await page.locator('#room-buttons button[data-room="hall"]').click({timeout: 20000});
  await page.waitForFunction(
    () =>
      window.__PHASER_PACK__.roomId === 'hall' &&
      window.__PHASER_PACK__.getSceneState().renderedRoomId === 'hall',
    {timeout: 20000}
  );
  const initialHallProps = await page.evaluate(() => window.__PHASER_PACK__.getSceneState().props.length);
  assert(initialHallProps >= 6, `Expected >= 6 rendered props in hall, got ${initialHallProps}`);

  const smashedPropId = await page.evaluate(() => {
    const pack = window.__PHASER_PACK__;
    const dt = 1 / 60;
    const stepUntil = (predicate, maxSec, inputFn) => {
      let t = 0;
      while (t < maxSec) {
        if (predicate(pack.sim.room)) return true;
        pack.sim.step(dt, inputFn(pack.sim.room));
        t += dt;
      }
      return Boolean(predicate(pack.sim.room));
    };
    stepUntil(r => r.hero.x <= 1.5, 4, () => ({move: {x: -1, y: 0}}));
    stepUntil(r => r.hero.y <= 1.85, 4, () => ({move: {x: 0, y: -1}}));
    pack.sim.step(dt, {intents: [{type: 'face', direction: 'north'}, {type: 'attack'}]});
    for (let t = 0; t < 0.36; t += dt) pack.sim.step(dt, {});
    const broken = pack.sim.room.props.find(p => p.broken);
    return broken ? broken.id : null;
  });
  assert(smashedPropId, 'Expected a breakable hall prop to smash before retry_room');

  await page.waitForFunction(
    id => !window.__PHASER_PACK__.getSceneState().props.some(p => p.id === id),
    smashedPropId,
    {timeout: 20000}
  );
  await page.keyboard.press('r');
  await page.waitForFunction(
    ({id, count}) => {
      const pack = window.__PHASER_PACK__;
      const simProp = pack.sim.room.props.find(p => p.id === id);
      const sceneState = pack.getSceneState();
      const viewProp = sceneState.props.find(p => p.id === id);
      return Boolean(
        simProp &&
        !simProp.broken &&
        sceneState.props.length === count &&
        viewProp?.visible &&
        viewProp?.active
      );
    },
    {id: smashedPropId, count: initialHallProps},
    {timeout: 20000}
  );

  assert.deepEqual(errors, [], `Expected 0 browser errors, got: ${errors.join('; ')}`);
}

const catalog = JSON.parse(await readFile(catalogPath, 'utf8'));
const atlas = JSON.parse(await readFile(resolve(assetsDir, 'dungeon-atlas.json'), 'utf8'));
const config = JSON.parse(await readFile(resolve(assetsDir, 'dungeon-config.json'), 'utf8'));

const {frameNames, rectsByPage, expectedTiles} = await verifyStaticMultiAtlasAndConfig(catalog, atlas, config);

const server = await startStaticServer(phaserDir);
try {
  const browser = await chromium.launch({headless: true});
  try {
    const page = await browser.newPage({viewport: {width: 1280, height: 960}});
    await verifyDecodedAssetsInChromium(page, expectedTiles, rectsByPage);
    await verifyPhaserRuntimeSmoke(page, server.baseUrl, config);
  } finally {
    await browser.close();
  }
} finally {
  await server.close();
}

console.log(
  `Phaser 4 MultiAtlas & runtime verified: ${frameNames.size} non-overlapping frames across ${atlas.textures.length} pages, ` +
    `${config.anims.length} animations, ${(config.stats.packed_bytes / (1024 * 1024)).toFixed(2)} MB PNG ` +
    `(${config.stats.savings_percent}% saved) / ${(config.stats.packed_webp_bytes / (1024 * 1024)).toFixed(2)} MB WebP ` +
    `(${config.stats.webp_savings_percent}% saved), ${Object.keys(config.worldSpec.rooms).length} rooms + Boss Golem + Pack Inspector passed with 0 errors.`
);
