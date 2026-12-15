// Pack Assets/NLI_Prototype_Kit into WebGL-friendly Phaser 3 MultiAtlas + TileSprite textures.
// Source PNG/JPG files under Assets/NLI_Prototype_Kit/Sprites/ are NEVER modified.
import {mkdir, readFile, stat, writeFile} from 'node:fs/promises';
import {dirname, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const kit = resolve(root, 'Assets/NLI_Prototype_Kit');
const outDir = resolve(root, 'Prototypes/PhaserDungeon/assets');
const manifest = JSON.parse(await readFile(resolve(kit, 'Documentation/manifest.json'), 'utf8'));

const TILE_EXPORTS = [
  {id: 'floor', out: 'floor.jpg', width: 512, height: 512, quality: 0.88},
  {id: 'floor_grass', out: 'grass.jpg', width: 512, height: 512, quality: 0.88},
  {id: 'wall_cap', out: 'wall_cap.jpg', width: 512, height: 512, quality: 0.88},
  {id: 'wall_face', out: 'wall_face.jpg', width: 512, height: 288, quality: 0.88},
];
const TILE_IDS = new Set(TILE_EXPORTS.map(t => t.id));
// Combat composite sheets are unpacked into their calibrated directional attack/hurt frames below.
const SKIP_MODULE_IDS = new Set([
  ...TILE_IDS,
  'combat_south', 'combat_west', 'combat_north',
  'attack_1', 'attack_2', 'attack_3', 'hurt_1', 'hurt_2',
]);

function maxDimFor(name) {
  if (name === 'prop_cottage' || name === 'boss_golem') return 256;
  if (name === 'prop_tree') return 224;
  if (name.startsWith('hud_') || name.startsWith('loot_') || name.startsWith('item_')) return 128;
  if (name.startsWith('floor_') || name === 'arena_portal' || name === 'stairs_down') return 224;
  if (name.startsWith('vfx_')) return 192;
  if (name.startsWith('hero_')) return 176;
  if (name.startsWith('slime_') || name === 'npc_elder' || name === 'enemy_bat') return 176;
  return 160;
}

const framesToPack = [];

// 1. Standalone calibrated modules
for (const asset of manifest.assets) {
  if (SKIP_MODULE_IDS.has(asset.id)) continue;
  const pivot = (asset.id === 'npc_elder' || asset.id === 'boss_golem' || asset.id.startsWith('prop_') || asset.id === 'crystal_switch' || asset.id === 'chest_closed' || asset.id === 'chest_open' || asset.id.startsWith('slime_'))
    ? [0.5, 0.92]
    : [0.5, 0.5];
  framesToPack.push({
    filename: asset.id,
    file: asset.file,
    rect: asset.rect,
    pivot,
    maxDim: maxDimFor(asset.id),
  });
}

// 2. Calibrated 4-direction hero walk, push, idle frames (preserving exact foot anchor pivot)
for (const [kind, group] of [['walk', manifest.walks], ['push', manifest.pushes], ['idle', manifest.idles]]) {
  for (const [dir, clip] of Object.entries(group)) {
    for (const f of clip.frames) {
      framesToPack.push({
        filename: `hero_${kind}_${dir}_${f.index}`,
        file: clip.file,
        rect: f.rect,
        pivot: f.pivot,
        maxDim: maxDimFor(`hero_${kind}`),
      });
    }
  }
}

// 3. Calibrated 4-direction hero attack & hurt combat frames
const assetById = Object.fromEntries(manifest.assets.map(a => [a.id, a]));
for (const [dir, actions] of Object.entries(manifest.combat.hero_actions)) {
  for (const [actionName, list] of [['attack', actions.attack], ['hurt', actions.hurt]]) {
    list.forEach((pose, idx) => {
      framesToPack.push({
        filename: `hero_${actionName}_${dir}_${idx}`,
        file: assetById[pose.id].file,
        rect: pose.rect,
        pivot: pose.pivot,
        maxDim: maxDimFor(`hero_${actionName}`),
        scaleHint: pose.scale,
      });
    });
  }
}

// Read unique source files once into base64 data URLs
const uniqueFiles = new Set([
  ...TILE_EXPORTS.map(t => assetById[t.id].file),
  ...framesToPack.map(f => f.file),
]);
let rawSourceBytes = 0;
const dataUrls = {};
for (const rel of uniqueFiles) {
  const abs = resolve(kit, rel);
  const bytes = await readFile(abs);
  rawSourceBytes += bytes.length;
  const isJpg = rel.toLowerCase().endsWith('.jpg') || rel.toLowerCase().endsWith('.jpeg');
  dataUrls[rel] = `data:image/${isJpg ? 'jpeg' : 'png'};base64,` + bytes.toString('base64');
}
// Also count raw bytes of all 62 active kit files for honest comparison
const allKitFiles = new Set([
  ...manifest.assets.map(a => a.file),
  ...Object.values(manifest.walks).map(w => w.file),
  ...Object.values(manifest.idles).map(w => w.file),
  ...Object.values(manifest.pushes).map(w => w.file),
]);
let totalKitBytes = 0;
for (const rel of allKitFiles) {
  totalKitBytes += (await stat(resolve(kit, rel))).size;
}

await mkdir(outDir, {recursive: true});

const browser = await chromium.launch();
try {
  const page = await browser.newPage();

  const packed = await page.evaluate(async ({dataUrls, tileExports, assetById, framesToPack}) => {
    const imgCache = new Map();
    async function loadImg(rel) {
      if (imgCache.has(rel)) return imgCache.get(rel);
      const img = new Image();
      await new Promise((res, rej) => { img.onload = res; img.onerror = rej; img.src = dataUrls[rel]; });
      imgCache.set(rel, img);
      return img;
    }

    // 1. Export downscaled seamless TileSprite JPEG textures
    const tileOutputs = [];
    for (const t of tileExports) {
      const img = await loadImg(assetById[t.id].file);
      const c = document.createElement('canvas');
      c.width = t.width;
      c.height = t.height;
      const ctx = c.getContext('2d');
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(img, 0, 0, t.width, t.height);
      tileOutputs.push({
        id: t.id,
        out: t.out,
        width: t.width,
        height: t.height,
        dataUrl: c.toDataURL('image/jpeg', t.quality),
      });
    }

    // 2. Measure target packed sizes for all sprites & sort tallest-first for tight shelf packing
    const prepared = framesToPack.map(item => {
      const [sx, sy, sw, sh] = item.rect;
      const ratio = Math.min(1, item.maxDim / Math.max(sw, sh));
      const dw = Math.max(1, Math.round(sw * ratio));
      const dh = Math.max(1, Math.round(sh * ratio));
      return {...item, dw, dh, packScale: ratio};
    });
    prepared.sort((a, b) => (b.dh - a.dh) || (b.dw - a.dw) || a.filename.localeCompare(b.filename));

    const MAX_PAGE = 2048;
    const PAD = 4;
    const pages = [];
    let curPage = {placements: [], x: PAD, y: PAD, rowH: 0, maxX: 0, maxY: 0};

    for (const item of prepared) {
      if (curPage.x + item.dw + PAD > MAX_PAGE) {
        curPage.x = PAD;
        curPage.y += curPage.rowH + PAD;
        curPage.rowH = 0;
      }
      if (curPage.y + item.dh + PAD > MAX_PAGE) {
        pages.push(curPage);
        curPage = {placements: [], x: PAD, y: PAD, rowH: 0, maxX: 0, maxY: 0};
      }
      curPage.placements.push({...item, px: curPage.x, py: curPage.y});
      curPage.x += item.dw + PAD;
      curPage.rowH = Math.max(curPage.rowH, item.dh);
      curPage.maxX = Math.max(curPage.maxX, curPage.x);
      curPage.maxY = Math.max(curPage.maxY, curPage.y + curPage.rowH + PAD);
    }
    if (curPage.placements.length) pages.push(curPage);

    const nextPow2 = n => {
      let p = 256;
      while (p < n && p < MAX_PAGE) p *= 2;
      return Math.min(MAX_PAGE, p);
    };

    const pageOutputs = [];
    for (let i = 0; i < pages.length; i++) {
      const p = pages[i];
      const pw = nextPow2(p.maxX);
      const ph = nextPow2(p.maxY);
      const c = document.createElement('canvas');
      c.width = pw;
      c.height = ph;
      const ctx = c.getContext('2d');
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';

      const framesJson = [];
      for (const item of p.placements) {
        const img = await loadImg(item.file);
        const [sx, sy, sw, sh] = item.rect;
        ctx.drawImage(img, sx, sy, sw, sh, item.px, item.py, item.dw, item.dh);
        framesJson.push({
          filename: item.filename,
          rotated: false,
          trimmed: false,
          sourceSize: {w: item.dw, h: item.dh},
          spriteSourceSize: {x: 0, y: 0, w: item.dw, h: item.dh},
          frame: {x: item.px, y: item.py, w: item.dw, h: item.dh},
          anchor: {
            x: Number(item.pivot[0].toFixed(4)),
            y: Number(item.pivot[1].toFixed(4)),
          },
        });
      }

      pageOutputs.push({
        image: `dungeon-atlas-${i}.png`,
        width: pw,
        height: ph,
        dataUrl: c.toDataURL('image/png'),
        frames: framesJson,
      });
    }

    return {tileOutputs, pageOutputs};
  }, {dataUrls, tileExports: TILE_EXPORTS, assetById, framesToPack});

  let packedBytes = 0;

  for (const t of packed.tileOutputs) {
    const buf = Buffer.from(t.dataUrl.split(',')[1], 'base64');
    await writeFile(resolve(outDir, t.out), buf);
    packedBytes += buf.length;
  }

  const textures = [];
  for (const pg of packed.pageOutputs) {
    const buf = Buffer.from(pg.dataUrl.split(',')[1], 'base64');
    await writeFile(resolve(outDir, pg.image), buf);
    packedBytes += buf.length;
    textures.push({
      image: pg.image,
      format: 'RGBA8888',
      size: {w: pg.width, h: pg.height},
      scale: 1,
      frames: pg.frames,
    });
  }

  const atlasJson = {
    textures,
    meta: {
      app: 'NLI Soft Fantasy ARPG — Tools/build-phaser-pack.mjs',
      version: manifest.version,
      format: 'Phaser 3 MultiAtlas',
      source_kit_pixel_postprocessing: manifest.pixel_postprocessing,
      derived_export_note: 'Downscaled & shelf-packed for Phaser 3 WebGL runtime; source PNGs under Assets/NLI_Prototype_Kit/Sprites/ remain byte-identical.',
    },
  };
  const atlasStr = JSON.stringify(atlasJson, null, 2) + '\n';
  await writeFile(resolve(outDir, 'dungeon-atlas.json'), atlasStr);
  packedBytes += Buffer.byteLength(atlasStr);

  // Build Phaser 3 animation definitions + gameplay config
  const dirs = ['south', 'north', 'east', 'west'];
  const anims = [];
  for (const d of dirs) {
    anims.push({
      key: `hero-walk-${d}`,
      frames: Array.from({length: 6}, (_, i) => `hero_walk_${d}_${i}`),
      frameRate: 9,
      repeat: -1,
    });
    anims.push({
      key: `hero-push-${d}`,
      frames: Array.from({length: 4}, (_, i) => `hero_push_${d}_${i}`),
      frameRate: 8,
      repeat: -1,
    });
    anims.push({
      key: `hero-idle-${d}`,
      frames: [`hero_idle_${d}_0`],
      frameRate: 1,
      repeat: 0,
    });
    anims.push({
      key: `hero-attack-${d}`,
      frames: [0, 1, 2].map(i => `hero_attack_${d}_${i}`),
      frameRate: 12,
      repeat: 0,
    });
    anims.push({
      key: `hero-hurt-${d}`,
      frames: [0, 1].map(i => `hero_hurt_${d}_${i}`),
      frameRate: 8,
      repeat: 0,
    });
  }
  anims.push({
    key: 'slime-idle',
    frames: ['slime_1', 'slime_2', 'slime_3', 'slime_2'],
    frameRate: 6,
    repeat: -1,
  });

  const config = {
    version: manifest.version,
    style_code: manifest.style_code,
    cell: 64,
    textures: {
      atlas: 'dungeon-atlas.json',
      tiles: Object.fromEntries(packed.tileOutputs.map(t => [t.id, t.out])),
    },
    stats: {
      total_frames: framesToPack.length,
      atlas_pages: packed.pageOutputs.map(p => ({image: p.image, size: [p.width, p.height], frames: p.frames.length})),
      raw_kit_bytes: totalKitBytes,
      packed_bytes: packedBytes,
      savings_percent: Number(((1 - packedBytes / totalKitBytes) * 100).toFixed(1)),
    },
    anims,
    palette: manifest.palette,
    decor: manifest.decor,
    floor_props: manifest.floor_props,
    room_props: manifest.room_props,
    loot_values: manifest.loot_values,
    quest: manifest.quest,
    npc: manifest.npc,
    dash: manifest.dash,
    abilities: manifest.abilities,
    bats: manifest.bats,
    mechanisms_v2: manifest.mechanisms_v2,
    overworld: manifest.overworld,
    combat: {
      hall_portal: manifest.combat.hall_portal,
      arena_portal: manifest.combat.arena_portal,
      portal_radius: manifest.combat.portal_radius,
      enemy_spawn: manifest.combat.enemy_spawn,
      hero_hp: manifest.combat.hero_hp,
      enemy_hp: manifest.combat.enemy_hp,
      enemy_speed: manifest.combat.enemy_speed,
      enemy_range: manifest.combat.enemy_range,
      attack_range: manifest.combat.attack_range,
    },
  };
  const cfgStr = JSON.stringify(config, null, 2) + '\n';
  await writeFile(resolve(outDir, 'dungeon-config.json'), cfgStr);
  packedBytes += Buffer.byteLength(cfgStr);

  const rawMB = (totalKitBytes / (1024 * 1024)).toFixed(2);
  const packedMB = (packedBytes / (1024 * 1024)).toFixed(2);
  console.log(
    `Phaser 3 pack built: ${framesToPack.length} frames across ${packed.pageOutputs.length} atlas page(s) + ${packed.tileOutputs.length} TileSprite textures.\n` +
    `Size: ${packedMB} MB packed vs ${rawMB} MB raw kit (${config.stats.savings_percent}% reduction).`
  );
  for (const p of packed.pageOutputs) {
    console.log(`  - ${p.image}: ${p.width}x${p.height} (${p.frames.length} frames)`);
  }
} finally {
  await browser.close();
}
