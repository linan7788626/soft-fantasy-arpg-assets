/**
 * Soft Fantasy ARPG — Reusable Phaser 4 Runtime SDK.
 * Pure ESM (zero DOM dependencies). Works with both dist/phaser/ (WebP) and Prototypes/PhaserDungeon/assets/.
 */

export const DIORAMA_ATLAS_KEY = 'diorama';

export const VFX_FLIPBOOK_MAP = Object.freeze({
  vfx_slash: 'vfx-slash-arc',
  vfx_explosion: 'vfx-bomb-explosion',
  vfx_leaves: 'vfx-bush-leaves',
  vfx_water_splash: 'vfx-water-splash',
  vfx_sparks: 'vfx-pickup-sparkle',
  vfx_pot_shards: 'vfx-pot-shards',
});

export function getTileTextureKey(tileId) {
  return `tile-${String(tileId).replace(/_/g, '-')}`;
}

export function getActorScale(pack) {
  return 1 / (pack?.atlasDensity || 2);
}

/**
 * Queue pack manifest, MultiAtlas, and (when packData is supplied) tile images in a Phaser 4 Scene preload().
 */
export function preloadDioramaPack(
  scene,
  {
    baseUrl = 'assets/diorama',
    packKey = 'diorama-pack',
    atlasKey = DIORAMA_ATLAS_KEY,
    atlasJson = 'diorama-atlas.json',
    packJson = 'diorama-pack.json',
    packData = null,
  } = {}
) {
  const cleanBase = String(baseUrl || '').replace(/\/+$/, '');
  const joinUrl = rel => (cleanBase ? `${cleanBase}/${rel}` : rel);

  if (!packData && !scene.cache.json.exists(packKey)) {
    scene.load.json(packKey, joinUrl(packJson));
  }
  const resolvedAtlas = packData?.textures?.atlas || atlasJson;
  if (!scene.textures.exists(atlasKey)) {
    scene.load.multiatlas(atlasKey, joinUrl(resolvedAtlas), cleanBase || '.');
  }
  if (packData?.textures?.tiles) {
    loadDioramaTilesFromPack(scene, packData, {baseUrl: cleanBase, start: false});
  }
}

/**
 * Queue any tile textures declared in pack.textures.tiles that are not yet loaded.
 * Returns the list of queued [textureKey, url] pairs. If start=true, invokes scene.load.start() when non-empty.
 */
export function loadDioramaTilesFromPack(scene, pack, {baseUrl = 'assets/diorama', start = false, onComplete = null} = {}) {
  const cleanBase = String(baseUrl || '').replace(/\/+$/, '');
  const joinUrl = rel => (cleanBase ? `${cleanBase}/${rel}` : rel);
  const queued = [];
  for (const [tileId, filename] of Object.entries(pack?.textures?.tiles || {})) {
    const texKey = getTileTextureKey(tileId);
    if (!scene.textures.exists(texKey)) {
      const url = joinUrl(filename);
      scene.load.image(texKey, url);
      queued.push([texKey, url]);
    }
  }
  if (start) {
    if (queued.length > 0) {
      if (onComplete) scene.load.once('complete', onComplete);
      scene.load.start();
    } else if (onComplete) {
      onComplete();
    }
  }
  return queued;
}

/**
 * Register all animations defined in pack.anims idempotently on a Phaser 4 Scene.
 */
export function registerDioramaAnims(scene, pack, {atlasKey = DIORAMA_ATLAS_KEY} = {}) {
  const created = [];
  for (const anim of pack?.anims || []) {
    if (scene.anims.exists(anim.key)) continue;
    scene.anims.create({
      key: anim.key,
      frames: anim.frames.map(frame => ({key: atlasKey, frame})),
      frameRate: anim.frameRate,
      repeat: anim.repeat,
    });
    created.push(anim.key);
  }
  return created;
}

/**
 * Create an actor sprite calibrated to uniform world-space scale (1 / pack.atlasDensity) with frame foot pivot.
 */
export function createActorSprite(scene, pack, x, y, initialFrame, {atlasKey = DIORAMA_ATLAS_KEY, scaleMultiplier = 1} = {}) {
  const sp = scene.add.sprite(x, y, atlasKey, initialFrame);
  sp.setOriginFromFrame();
  sp.setScale(getActorScale(pack) * scaleMultiplier);
  return sp;
}

/**
 * Create a prop/building/item sprite scaled to its calibrated displayWidth and foot/center pivot.
 */
export function createPropSprite(scene, pack, x, y, assetId, {atlasKey = DIORAMA_ATLAS_KEY, displayWidth = null} = {}) {
  const meta = pack?.assets?.[assetId] || pack?.catalogMeta?.assets?.[assetId] || null;
  const sp = scene.add.sprite(x, y, atlasKey, assetId);
  sp.setOriginFromFrame();
  const targetWidth = displayWidth ?? meta?.displayWidth ?? sp.width;
  sp.setScale(targetWidth / Math.max(1, sp.width));
  return sp;
}

/**
 * Spawn a VFX burst using a multi-frame flipbook animation when registered, or a smooth scale/fade burst fallback.
 */
export function spawnDioramaVfx(
  scene,
  pack,
  {
    x,
    y,
    assetId = 'vfx_sparks',
    animKey = null,
    size = 76,
    duration = 0.36,
    rise = 0,
    direction = null,
    atlasKey = DIORAMA_ATLAS_KEY,
    layer = null,
    depth = 25,
  } = {}
) {
  const vfxMap = pack?.vfxAnimMap || VFX_FLIPBOOK_MAP;
  const resolvedAnim = animKey || vfxMap?.[assetId] || null;
  const tex = scene.textures.get(atlasKey);
  const canPlayFlipbook = Boolean(resolvedAnim && scene.anims.exists(resolvedAnim));

  let sp;
  if (canPlayFlipbook) {
    const animDef = scene.anims.get(resolvedAnim);
    const firstFrame = animDef?.frames?.[0]?.textureFrame || assetId;
    sp = scene.add.sprite(x, y, atlasKey, firstFrame).setDepth(depth);
    sp.setOrigin(0.5, 0.5);
    const targetScale = size / Math.max(1, sp.width);
    sp.setScale(targetScale);
    if (direction) {
      const angles = {east: 0, south: Math.PI / 2, west: Math.PI, north: -Math.PI / 2};
      sp.setRotation(angles[direction] || 0);
    }
    if (layer) layer.add(sp);

    let destroyed = false;
    const cleanup = () => {
      if (destroyed) return;
      destroyed = true;
      if (sp && sp.scene) sp.destroy();
    };
    sp.once('animationcomplete', cleanup);
    const estMs = Math.max(220, ((animDef?.frames?.length || 4) / Math.max(1, animDef?.frameRate || 14)) * 1000 + 180);
    scene.time.delayedCall(estMs, cleanup);
    sp.play(resolvedAnim);
    if (rise) {
      scene.tweens.add({
        targets: sp,
        y: y - rise,
        duration: Math.max(160, duration * 1000),
      });
    }
    return sp;
  }

  const resolvedFrame = tex && tex.has(assetId) ? assetId : 'vfx_sparks';
  sp = scene.add.sprite(x, y, atlasKey, resolvedFrame).setDepth(depth);
  const targetScale = size / Math.max(1, sp.width);
  sp.setScale(targetScale * 0.72);
  if (direction) {
    const angles = {east: 0, south: Math.PI / 2, west: Math.PI, north: -Math.PI / 2};
    sp.setRotation(angles[direction] || 0);
  }
  if (layer) layer.add(sp);
  scene.tweens.add({
    targets: sp,
    y: y - (rise || 0),
    scale: targetScale * 1.12,
    alpha: 0,
    duration: Math.max(120, (duration || 0.36) * 1000),
    onComplete: () => sp.destroy(),
  });
  return sp;
}
