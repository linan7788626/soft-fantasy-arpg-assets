// Automated verification for the Phaser 3 MultiAtlas export & starter game.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {readFile, stat} from 'node:fs/promises';
import {resolve} from 'node:path';
import {chromium} from 'playwright';

const dir = resolve('Prototypes/PhaserDungeon');
const assetsDir = resolve(dir, 'assets');

// 1. Verify JS syntax of Phaser 3 starter game
execFileSync(process.execPath, ['--check', resolve(dir, 'game.js')]);

// 2. Verify atlas & config JSON schema and total packed budget (< 6 MB)
const atlas = JSON.parse(await readFile(resolve(assetsDir, 'dungeon-atlas.json'), 'utf8'));
const config = JSON.parse(await readFile(resolve(assetsDir, 'dungeon-config.json'), 'utf8'));

assert(Array.isArray(atlas.textures) && atlas.textures.length >= 1, 'MultiAtlas must contain >= 1 texture page');
assert(config.stats.packed_bytes < 6 * 1024 * 1024, `Packed Phaser assets too large: ${config.stats.packed_bytes}`);
assert(config.stats.savings_percent >= 85, `Expected >= 85% size reduction, got ${config.stats.savings_percent}%`);

const frameNames = new Set();
const rectsByPage = new Map();

for (const tex of atlas.textures) {
  const pngPath = resolve(assetsDir, tex.image);
  const st = await stat(pngPath);
  assert(st.size > 50_000, `Atlas PNG too small: ${tex.image}`);
  assert(tex.size.w <= 2048 && tex.size.h <= 2048, `Atlas page exceeds 2048x2048: ${tex.image}`);

  const placed = [];
  for (const fr of tex.frames) {
    assert(!frameNames.has(fr.filename), `Duplicate frame name: ${fr.filename}`);
    frameNames.add(fr.filename);
    const {x, y, w, h} = fr.frame;
    assert(x >= 0 && y >= 0 && w > 0 && h > 0, `Invalid frame rect: ${fr.filename}`);
    assert(x + w <= tex.size.w && y + h <= tex.size.h, `Frame out of atlas bounds: ${fr.filename}`);
    assert(fr.anchor.x >= 0 && fr.anchor.x <= 1 && fr.anchor.y >= 0 && fr.anchor.y <= 1, `Invalid anchor: ${fr.filename}`);

    // Verify zero overlap with any other frame on the same page
    for (const prev of placed) {
      const overlaps = x < prev.x + prev.w && x + w > prev.x && y < prev.y + prev.h && y + h > prev.y;
      assert(!overlaps, `Overlapping atlas frames: ${fr.filename} and ${prev.filename}`);
    }
    placed.push({filename: fr.filename, x, y, w, h});
  }
  rectsByPage.set(tex.image, {size: tex.size, frames: placed});
}

// 3. Verify all critical P0 + Hero + Enemy + HUD frames exist
const requiredFrames = [
  'stairs_down', 'crystal_switch', 'floor_spikes',
  'prop_tree', 'prop_cottage', 'boss_golem',
  'hud_heart_full', 'hud_heart_half', 'hud_heart_empty',
  'npc_elder', 'enemy_bat', 'item_bomb', 'item_arrow', 'vfx_explosion', 'vfx_spin_ring',
  'slime_1', 'slime_2', 'slime_3',
  'hero_walk_south_0', 'hero_walk_north_0', 'hero_walk_east_0', 'hero_walk_west_0',
  'hero_attack_south_1', 'hero_attack_north_1', 'hero_hurt_east_0',
];
for (const req of requiredFrames) {
  assert(frameNames.has(req), `Missing required frame in Phaser atlas: ${req}`);
}

// 4. Verify every Phaser animation in dungeon-config.json references valid atlas frames
assert(config.anims.length >= 21, `Expected >= 21 Phaser animations, got ${config.anims.length}`);
for (const anim of config.anims) {
  assert(anim.frames.length >= 1, `Empty animation: ${anim.key}`);
  for (const f of anim.frames) {
    assert(frameNames.has(f), `Animation ${anim.key} references missing frame ${f}`);
  }
}

// 5. Verify TileSprite textures exist and decode cleanly in Chromium, and sample atlas frames for non-empty pixels
const browser = await chromium.launch();
try {
  const page = await browser.newPage();
  for (const [key, filename] of Object.entries(config.textures.tiles)) {
    const buf = await readFile(resolve(assetsDir, filename));
    const url = 'data:image/jpeg;base64,' + buf.toString('base64');
    const dims = await page.evaluate(async src => {
      const img = new Image();
      await new Promise((res, rej) => { img.onload = res; img.onerror = rej; img.src = src; });
      return [img.naturalWidth, img.naturalHeight];
    }, url);
    assert(dims[0] === 512 && dims[1] >= 256, `Unexpected tile size for ${key}: ${dims}`);
  }

  for (const [image, meta] of rectsByPage.entries()) {
    const buf = await readFile(resolve(assetsDir, image));
    const url = 'data:image/png;base64,' + buf.toString('base64');
    const check = await page.evaluate(async ({src, size, sampleFrames}) => {
      const img = new Image();
      await new Promise((res, rej) => { img.onload = res; img.onerror = rej; img.src = src; });
      const c = document.createElement('canvas');
      c.width = img.naturalWidth;
      c.height = img.naturalHeight;
      const ctx = c.getContext('2d');
      ctx.drawImage(img, 0, 0);
      const nonEmpty = [];
      for (const fr of sampleFrames) {
        const d = ctx.getImageData(fr.x, fr.y, fr.w, fr.h).data;
        let opaque = 0;
        for (let i = 3; i < d.length; i += 4) if (d[i] > 128) opaque++;
        nonEmpty.push({filename: fr.filename, opaque});
      }
      return {w: img.naturalWidth, h: img.naturalHeight, nonEmpty};
    }, {
      src: url,
      size: meta.size,
      sampleFrames: meta.frames.filter(f => requiredFrames.includes(f.filename)),
    });
    assert.equal(check.w, meta.size.w);
    assert.equal(check.h, meta.size.h);
    for (const s of check.nonEmpty) {
      assert(s.opaque > 100, `Packed atlas frame appears blank: ${s.filename} (${s.opaque} opaque px)`);
    }
  }
} finally {
  await browser.close();
}

console.log(`Phaser 3 pack verified: ${frameNames.size} non-overlapping frames, ${config.anims.length} animations, ${(config.stats.packed_bytes / (1024 * 1024)).toFixed(2)} MB (${config.stats.savings_percent}% smaller than raw kit).`);
