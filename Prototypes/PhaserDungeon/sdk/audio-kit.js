/**
 * Soft Fantasy ARPG — Opt-In Phaser 4 Foley SFX & Seamless Ambient Audio Kit.
 * Pure ESM (zero DOM dependencies). Degrades safely in headless Node, Canvas, or locked WebAudio browsers.
 *
 * Plays compact Opus-in-OGG foley one-shots and seamless biome ambient loops when preloaded,
 * and falls back transparently to procedural WebAudio recipes from `pack.sfxCues` for any missing cue.
 */

export const FOLEY_SFX_KEYS = Object.freeze([
  'slash',
  'spin',
  'hit',
  'block',
  'bow',
  'boomerang',
  'fuse',
  'boom',
  'pot_smash',
  'chest',
  'gem',
  'key',
  'door',
  'swim',
  'floor_crumble',
  'mimic_chomp',
]);

export const AMBIENT_LOOP_PRESETS = Object.freeze({
  village: 'ambient_village_breeze',
  interior: 'ambient_inn_hearth',
  dungeon: 'ambient_dungeon_echo',
  coast: 'ambient_ocean_surf',
});

const ROOM_AMBIENCE_DEFAULTS = Object.freeze({
  overworld: 'village',
  village: 'village',
  wilds: 'village',
  forest: 'village',
  highlands: 'village',
  crag: 'village',
  interior: 'interior',
  inn: 'interior',
  forge: 'interior',
  beach: 'coast',
  coast: 'coast',
  hall: 'dungeon',
  elbow: 'dungeon',
  puzzle: 'dungeon',
  crypt: 'dungeon',
  arena: 'dungeon',
  sanctum: 'dungeon',
  tiled_dungeon: 'dungeon',
});

/**
 * Infer a default ambient loop preset ('village' | 'interior' | 'dungeon' | 'coast') from a room ID or biome tag.
 */
export function inferRoomAmbience(roomIdOrTheme) {
  const key = String(roomIdOrTheme || '').trim().toLowerCase();
  if (!key) return 'dungeon';
  if (AMBIENT_LOOP_PRESETS[key]) return key;
  if (ROOM_AMBIENCE_DEFAULTS[key]) return ROOM_AMBIENCE_DEFAULTS[key];
  if (key.includes('coast') || key.includes('beach') || key.includes('ocean') || key.includes('shore')) return 'coast';
  if (key.includes('inn') || key.includes('interior') || key.includes('hearth') || key.includes('forge') || key.includes('house') || key.includes('cottage')) {
    return 'interior';
  }
  if (key.includes('village') || key.includes('overworld') || key.includes('wild') || key.includes('forest') || key.includes('highland') || key.includes('meadow') || key.includes('crag')) {
    return 'village';
  }
  return 'dungeon';
}

/**
 * Queue opt-in real foley .ogg one-shots and seamless ambient loops in a Phaser 4 Scene preload().
 */
export function preloadDioramaAudio(
  scene,
  {
    baseUrl = 'assets/diorama',
    audioDir = 'audio',
    sfxKeys = FOLEY_SFX_KEYS,
    ambientPresets = Object.keys(AMBIENT_LOOP_PRESETS),
    keyPrefix = 'diorama-sfx-',
    ambientPrefix = 'diorama-amb-',
  } = {}
) {
  if (!scene?.load || typeof scene.load.audio !== 'function') return [];
  const cleanBase = String(baseUrl || '').replace(/\/+$/, '');
  const cleanDir = String(audioDir || '').replace(/^\/+|\/+$/g, '');
  const prefixUrl = [cleanBase, cleanDir].filter(Boolean).join('/');
  const joinUrl = filename => (prefixUrl ? `${prefixUrl}/${filename}` : filename);

  const queued = [];
  for (const cueKey of sfxKeys || []) {
    const soundKey = `${keyPrefix}${cueKey}`;
    if (!scene.cache?.audio?.exists?.(soundKey)) {
      const url = joinUrl(`${cueKey}.ogg`);
      scene.load.audio(soundKey, url);
      queued.push([soundKey, url]);
    }
  }
  for (const preset of ambientPresets || []) {
    const fileStem = AMBIENT_LOOP_PRESETS[preset];
    if (!fileStem) continue;
    const soundKey = `${ambientPrefix}${preset}`;
    if (!scene.cache?.audio?.exists?.(soundKey)) {
      const url = joinUrl(`${fileStem}.ogg`);
      scene.load.audio(soundKey, url);
      queued.push([soundKey, url]);
    }
  }
  return queued;
}

function createProceduralFallback(cues) {
  let audioCtx = null;

  function ensureContext() {
    try {
      const g = typeof globalThis !== 'undefined' ? globalThis : null;
      const Ctx = g && (g.AudioContext || g.webkitAudioContext);
      if (!Ctx) return null;
      if (!audioCtx) audioCtx = new Ctx();
      if (audioCtx && audioCtx.state === 'suspended' && typeof audioCtx.resume === 'function') {
        audioCtx.resume().catch(() => {});
      }
      return audioCtx;
    } catch {
      return null;
    }
  }

  return function playSynth(key) {
    const recipe = cues && cues[key];
    if (!Array.isArray(recipe) || recipe.length === 0) return false;
    const ctx = ensureContext();
    if (!ctx) return false;
    try {
      const baseTime = ctx.currentTime;
      for (const tuple of recipe) {
        const [freq, freqEnd, dur, type = 'triangle', vol = 0.1, delay = 0] = tuple;
        const startAt = baseTime + (delay || 0);
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(freq, startAt);
        if (freqEnd !== freq) {
          osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), startAt + dur);
        }
        gain.gain.setValueAtTime(0.0001, startAt);
        gain.gain.linearRampToValueAtTime(vol, startAt + 0.01);
        gain.gain.exponentialRampToValueAtTime(0.0001, startAt + dur);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(startAt);
        osc.stop(startAt + dur + 0.02);
      }
      return true;
    } catch {
      return false;
    }
  };
}

/**
 * Create a hybrid Phaser 4 Foley + Ambient Audio controller with automatic WebAudio synth fallback.
 */
export function createDioramaAudioController(
  scene,
  {
    sfxCues = {},
    enabled = true,
    mode = 'hybrid',
    volume = 0.72,
    ambientVolume = 0.28,
    keyPrefix = 'diorama-sfx-',
    ambientPrefix = 'diorama-amb-',
  } = {}
) {
  let isAudioEnabled = Boolean(enabled);
  let audioMode = mode === 'foley' || mode === 'synth' ? mode : 'hybrid';
  let desiredAmbience = null;
  let activeAmbience = null;
  let activeAmbienceSound = null;
  let lastSource = null;
  const playSynth = createProceduralFallback(sfxCues);

  function countLoaded(prefix, keys) {
    const cache = scene?.cache?.audio;
    if (!cache || typeof cache.exists !== 'function') return 0;
    let n = 0;
    for (const k of keys) {
      if (cache.exists(`${prefix}${k}`)) n++;
    }
    return n;
  }

  function stopAmbientSound() {
    if (activeAmbienceSound) {
      try {
        activeAmbienceSound.stop?.();
        activeAmbienceSound.destroy?.();
      } catch {
        // Ignore teardown errors on locked/destroyed managers
      }
      activeAmbienceSound = null;
    }
    activeAmbience = null;
  }

  function tryStartAmbience() {
    if (!isAudioEnabled || audioMode === 'synth' || !desiredAmbience) {
      stopAmbientSound();
      return false;
    }
    if (!scene?.sound || typeof scene.sound.add !== 'function') {
      activeAmbience = null;
      return false;
    }
    const soundKey = `${ambientPrefix}${desiredAmbience}`;
    if (!scene.cache?.audio?.exists?.(soundKey)) {
      stopAmbientSound();
      return false;
    }
    if (activeAmbience === desiredAmbience && activeAmbienceSound?.isPlaying) {
      return true;
    }
    stopAmbientSound();
    if (scene.sound.locked) {
      if (typeof scene.sound.once === 'function') {
        scene.sound.once('unlocked', () => {
          tryStartAmbience();
        });
      }
      return false;
    }
    try {
      const snd = scene.sound.add(soundKey, {loop: true, volume: ambientVolume});
      if (snd && typeof snd.play === 'function') {
        snd.play();
        activeAmbienceSound = snd;
        activeAmbience = desiredAmbience;
        return true;
      }
    } catch {
      stopAmbientSound();
    }
    return false;
  }

  function play(key) {
    if (!isAudioEnabled || !key) return false;
    const soundKey = `${keyPrefix}${key}`;
    const hasFoley = Boolean(
      audioMode !== 'synth' &&
        scene?.sound &&
        typeof scene.sound.play === 'function' &&
        scene.cache?.audio?.exists?.(soundKey)
    );
    if (hasFoley && !scene.sound.locked) {
      try {
        const played = Boolean(scene.sound.play(soundKey, {volume}));
        if (played) {
          lastSource = 'foley';
          return true;
        }
      } catch {
        // Fall through to procedural fallback when in hybrid mode
      }
    }
    if (audioMode === 'foley') {
      lastSource = null;
      return false;
    }
    const ok = playSynth(key);
    lastSource = ok ? 'synth' : null;
    return ok;
  }

  function setAmbience(presetOrNull) {
    if (!presetOrNull) {
      desiredAmbience = null;
      stopAmbientSound();
      return null;
    }
    const resolved = AMBIENT_LOOP_PRESETS[presetOrNull] ? presetOrNull : inferRoomAmbience(presetOrNull);
    desiredAmbience = resolved;
    tryStartAmbience();
    return desiredAmbience;
  }

  function getAmbience() {
    return desiredAmbience;
  }

  function setMode(nextMode) {
    if (nextMode === 'hybrid' || nextMode === 'foley' || nextMode === 'synth') {
      audioMode = nextMode;
      tryStartAmbience();
    }
    return audioMode;
  }

  function getMode() {
    return audioMode;
  }

  function setEnabled(next) {
    isAudioEnabled = Boolean(next);
    if (!isAudioEnabled) {
      stopAmbientSound();
    } else {
      tryStartAmbience();
    }
    return isAudioEnabled;
  }

  function isEnabled() {
    return isAudioEnabled;
  }

  function getState() {
    return {
      enabled: isAudioEnabled,
      mode: audioMode,
      desiredAmbience,
      activeAmbience,
      lastSource,
      loadedFoleyCount: countLoaded(keyPrefix, FOLEY_SFX_KEYS),
      loadedAmbientCount: countLoaded(ambientPrefix, Object.keys(AMBIENT_LOOP_PRESETS)),
    };
  }

  function destroy() {
    desiredAmbience = null;
    stopAmbientSound();
  }

  return {
    play,
    setAmbience,
    getAmbience,
    setMode,
    getMode,
    setEnabled,
    isEnabled,
    getState,
    destroy,
  };
}
