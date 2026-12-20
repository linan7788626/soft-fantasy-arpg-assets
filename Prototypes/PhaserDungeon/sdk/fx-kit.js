/**
 * Soft Fantasy ARPG — Phaser 4 Miniature Diorama FX & Dynamic Lighting Kit.
 * Pure ESM (zero DOM dependencies). All WebGL features guard cleanly for Canvas fallback.
 *
 * Includes:
 *  - applyDioramaCameraFX(): Switch Link's Awakening style camera tilt-shift + soft vignette
 *  - createDioramaPointLightRig(): Batched Layer of WebGL PointLights with organic flicker presets
 *  - createDioramaAmbientOverlay(): Camera-locked Day / Evening / Night ambient atmosphere tint + light boost
 *  - enableDioramaSceneLighting(): Opt-in per-pixel LightsManager helper for normal-mapped / lit scenes
 */

const WEBGL_RENDERER_TYPE = 2; // Phaser.WEBGL === 2
const ADD_BLEND_MODE = 1; // Phaser.BlendModes.ADD === 1

export const LIGHT_PRESETS = Object.freeze({
  torch: Object.freeze({
    color: 0xffb35c,
    radius: 98,
    intensity: 0.34,
    attenuation: 0.08,
    flickerAmp: 0.055,
    flickerSpeed: 7.2,
    offsetY: -10,
  }),
  lantern: Object.freeze({
    color: 0xffcf78,
    radius: 112,
    intensity: 0.38,
    attenuation: 0.08,
    flickerAmp: 0.045,
    flickerSpeed: 5.5,
    offsetY: -20,
  }),
  crystal_blue: Object.freeze({
    color: 0x5cd8ff,
    radius: 96,
    intensity: 0.36,
    attenuation: 0.09,
    flickerAmp: 0.05,
    flickerSpeed: 4.8,
    offsetY: -14,
  }),
  crystal_red: Object.freeze({
    color: 0xff7088,
    radius: 96,
    intensity: 0.36,
    attenuation: 0.09,
    flickerAmp: 0.05,
    flickerSpeed: 4.8,
    offsetY: -14,
  }),
  portal: Object.freeze({
    color: 0x62d4ff,
    radius: 130,
    intensity: 0.44,
    attenuation: 0.08,
    flickerAmp: 0.07,
    flickerSpeed: 4.2,
    offsetY: -6,
  }),
  mushroom_glow: Object.freeze({
    color: 0x6ef7d2,
    radius: 108,
    intensity: 0.4,
    attenuation: 0.08,
    flickerAmp: 0.06,
    flickerSpeed: 3.4,
    offsetY: -12,
  }),
  shrine: Object.freeze({
    color: 0x9cf0ff,
    radius: 124,
    intensity: 0.36,
    attenuation: 0.07,
    flickerAmp: 0.04,
    flickerSpeed: 2.8,
    offsetY: -22,
  }),
  campfire: Object.freeze({
    color: 0xff9a44,
    radius: 128,
    intensity: 0.45,
    attenuation: 0.09,
    flickerAmp: 0.08,
    flickerSpeed: 8.5,
    offsetY: -10,
  }),
});

export const DEFAULT_TILT_SHIFT_CONFIG = Object.freeze({
  radius: 0.24,
  amount: 0.9,
  contrast: 0.14,
  blurX: 0.9,
  blurY: 1.1,
  strength: 0.65,
});

export const DEFAULT_VIGNETTE_CONFIG = Object.freeze({
  x: 0.5,
  y: 0.5,
  radius: 0.76,
  strength: 0.18,
  color: 0x0b1016,
});

export const TIME_OF_DAY_PRESETS = Object.freeze({
  day: Object.freeze({
    color: 0x1e1830,
    alpha: 0,
    lightMultiplier: 1.0,
    vignetteStrength: 0.18,
  }),
  evening: Object.freeze({
    color: 0x2a1533,
    alpha: 0.22,
    lightMultiplier: 1.28,
    vignetteStrength: 0.25,
  }),
  night: Object.freeze({
    color: 0x0c1836,
    alpha: 0.38,
    lightMultiplier: 1.55,
    vignetteStrength: 0.32,
  }),
});

function isWebGL(scene) {
  const webglType = typeof globalThis.Phaser?.WEBGL === 'number' ? globalThis.Phaser.WEBGL : WEBGL_RENDERER_TYPE;
  return Boolean(scene?.renderer && scene.renderer.type === webglType);
}

function setPointLightColor(light, hex) {
  if (!light?.color) return;
  const num = typeof hex === 'string' ? parseInt(hex.replace('#', ''), 16) : Number(hex);
  if (!Number.isFinite(num)) return;
  const r = (num >> 16) & 0xff;
  const g = (num >> 8) & 0xff;
  const b = num & 0xff;
  if (typeof light.color.setTo === 'function') {
    light.color.setTo(r, g, b);
  }
}

/**
 * Infer a default PointLight preset key from a Soft Fantasy ARPG assetId, or null if non-emissive.
 */
export function inferLightPreset(assetId) {
  const id = String(assetId || '').toLowerCase();
  if (!id) return null;
  if (id.includes('brazier_unlit')) return null;
  if (id.includes('torch') || id.includes('brazier_lit')) return 'torch';
  if (
    id.includes('lantern') ||
    id.includes('lamp') ||
    id.includes('brazier') ||
    id.includes('chandelier') ||
    id.includes('candle')
  ) {
    return 'lantern';
  }
  if (
    id.includes('campfire') ||
    id.includes('bonfire') ||
    id.includes('hearth') ||
    id.includes('furnace') ||
    id.includes('stove') ||
    (id.includes('forge') && !id.includes('anvil'))
  ) {
    return 'campfire';
  }
  if (id.includes('glow_mushroom') || id.includes('biolum')) return 'mushroom_glow';
  if (id.includes('shrine')) return 'shrine';
  if (id.includes('portal')) return 'portal';
  if (id.includes('crystal_switch') || id.includes('switch_crystal')) return 'crystal_blue';
  return null;
}

/**
 * Mount Switch Link's Awakening style Tilt-Shift depth blur + soft Vignette on a Phaser 4 Camera.
 * Guards automatically for Canvas fallback (returns a safe no-op handle when WebGL is unavailable).
 */
export function applyDioramaCameraFX(
  camera,
  {
    enabled = true,
    tiltShift = true,
    vignette = true,
  } = {}
) {
  const scene = camera?.scene || null;
  const external = camera?.filters?.external || null;
  const supported = Boolean(
    isWebGL(scene) &&
      external &&
      typeof external.addTiltShift === 'function' &&
      typeof external.addVignette === 'function'
  );

  if (!supported) {
    let localEnabled = false;
    return {
      supported: false,
      get enabled() {
        return localEnabled;
      },
      tiltShift: null,
      vignette: null,
      setEnabled(next) {
        localEnabled = Boolean(next) && false;
        return localEnabled;
      },
      isEnabled() {
        return false;
      },
      setTiltShift() {},
      setVignette() {},
      getState() {
        return {
          supported: false,
          enabled: false,
          hasTiltShift: false,
          hasVignette: false,
        };
      },
      destroy() {},
    };
  }

  const tsOpts =
    tiltShift === false
      ? null
      : {
          ...DEFAULT_TILT_SHIFT_CONFIG,
          ...(typeof tiltShift === 'object' && tiltShift ? tiltShift : {}),
        };
  const vigOpts =
    vignette === false
      ? null
      : {
          ...DEFAULT_VIGNETTE_CONFIG,
          ...(typeof vignette === 'object' && vignette ? vignette : {}),
        };

  let tiltFilter = tsOpts
    ? external.addTiltShift(
        tsOpts.radius,
        tsOpts.amount,
        tsOpts.contrast,
        tsOpts.blurX,
        tsOpts.blurY,
        tsOpts.strength
      )
    : null;

  let vignetteFilter = vigOpts
    ? external.addVignette(
        vigOpts.x,
        vigOpts.y,
        vigOpts.radius,
        vigOpts.strength,
        vigOpts.color
      )
    : null;

  let isOn = Boolean(enabled);
  if (tiltFilter) tiltFilter.active = isOn;
  if (vignetteFilter) vignetteFilter.active = isOn;

  return {
    supported: true,
    get enabled() {
      return isOn;
    },
    get tiltShift() {
      return tiltFilter;
    },
    get vignette() {
      return vignetteFilter;
    },
    setEnabled(next) {
      isOn = Boolean(next);
      if (tiltFilter) tiltFilter.active = isOn;
      if (vignetteFilter) vignetteFilter.active = isOn;
      return isOn;
    },
    isEnabled() {
      return isOn;
    },
    setTiltShift(params = {}) {
      if (!tiltFilter) return;
      for (const key of ['radius', 'amount', 'contrast', 'blurX', 'blurY', 'strength']) {
        if (typeof params[key] === 'number') tiltFilter[key] = params[key];
      }
    },
    setVignette(params = {}) {
      if (!vignetteFilter) return;
      for (const key of ['x', 'y', 'radius', 'strength']) {
        if (typeof params[key] === 'number') vignetteFilter[key] = params[key];
      }
      if (params.color !== undefined && typeof vignetteFilter.setColor === 'function') {
        vignetteFilter.setColor(params.color);
      }
    },
    getState() {
      return {
        supported: true,
        enabled: isOn,
        hasTiltShift: Boolean(tiltFilter),
        hasVignette: Boolean(vignetteFilter),
      };
    },
    destroy() {
      if (tiltFilter) {
        external.remove(tiltFilter);
        tiltFilter = null;
      }
      if (vignetteFilter) {
        external.remove(vignetteFilter);
        vignetteFilter = null;
      }
      isOn = false;
    },
  };
}

/**
 * Create a batched Layer of Phaser 4 WebGL PointLight Game Objects with organic flicker presets.
 * Never calls setOrigin on PointLight (Phaser 4 PointLight has no origin component).
 */
export function createDioramaPointLightRig(scene, {depth = 6.5} = {}) {
  const supported = Boolean(isWebGL(scene) && typeof scene?.add?.pointlight === 'function');
  const addBlend = typeof globalThis.Phaser?.BlendModes?.ADD === 'number'
    ? globalThis.Phaser.BlendModes.ADD
    : ADD_BLEND_MODE;

  let layer = supported && typeof scene.add?.layer === 'function'
    ? scene.add.layer().setDepth(depth)
    : null;
  const entries = new Map();
  let seq = 0;
  let intensityMultiplier = 1.0;

  function setIntensityMultiplier(mult = 1.0) {
    const clamped = Number.isFinite(Number(mult)) ? Math.max(0.1, Math.min(3.0, Number(mult))) : 1.0;
    intensityMultiplier = clamped;
    for (const rec of entries.values()) {
      if (rec.light?.active) {
        rec.light.intensity = Math.max(0.02, rec.baseIntensity * intensityMultiplier);
      }
    }
    return intensityMultiplier;
  }

  function getIntensityMultiplier() {
    return intensityMultiplier;
  }

  function addLight({
    id = null,
    x = 0,
    y = 0,
    preset = 'torch',
    color = null,
    radius = null,
    intensity = null,
    attenuation = null,
    flickerAmp = null,
    flickerSpeed = null,
    phase = null,
    offsetY = null,
  } = {}) {
    if (!supported) return null;
    const base = LIGHT_PRESETS[preset] || LIGHT_PRESETS.torch;
    const resolvedId = id || `pl_${++seq}`;
    if (entries.has(resolvedId)) {
      removeLight(resolvedId);
    }

    const finalColor = color ?? base.color;
    const finalRadius = radius ?? base.radius;
    const finalIntensity = intensity ?? base.intensity;
    const finalAttenuation = attenuation ?? base.attenuation;
    const finalOffsetY = offsetY ?? base.offsetY ?? 0;

    // Phaser 4 add.pointlight(x, y, color, radius, intensity, attenuation) — color comes BEFORE radius!
    const light = scene.add.pointlight(
      x,
      y + finalOffsetY,
      finalColor,
      finalRadius,
      finalIntensity * intensityMultiplier,
      finalAttenuation
    );
    light.setBlendMode(addBlend);
    if (layer) {
      layer.add(light);
    } else {
      light.setDepth(depth);
    }

    const rec = {
      id: resolvedId,
      preset,
      light,
      offsetY: finalOffsetY,
      baseIntensity: finalIntensity,
      flickerAmp: flickerAmp ?? base.flickerAmp ?? 0.05,
      flickerSpeed: flickerSpeed ?? base.flickerSpeed ?? 6.0,
      phase: phase ?? seq * 1.37,
      setColor(hex) {
        setPointLightColor(light, hex);
      },
      setVisible(visible) {
        light.setVisible(Boolean(visible));
      },
      setPosition(nx, ny) {
        light.setPosition(nx, ny + rec.offsetY);
      },
      destroy() {
        removeLight(resolvedId);
      },
    };
    entries.set(resolvedId, rec);
    return rec;
  }

  function removeLight(idOrRec) {
    const key = typeof idOrRec === 'string' ? idOrRec : idOrRec?.id;
    if (!key) return false;
    const rec = entries.get(key);
    if (!rec) return false;
    if (rec.light?.scene) rec.light.destroy();
    entries.delete(key);
    return true;
  }

  function setColor(id, hex) {
    const rec = entries.get(id);
    if (rec) rec.setColor(hex);
  }

  function update(timeSec = 0) {
    if (!supported) return;
    for (const rec of entries.values()) {
      if (!rec.light?.active || !rec.light.visible) continue;
      const wave = Math.sin(timeSec * rec.flickerSpeed + rec.phase) * rec.flickerAmp * intensityMultiplier;
      rec.light.intensity = Math.max(0.02, rec.baseIntensity * intensityMultiplier + wave);
    }
  }

  function clear() {
    for (const rec of entries.values()) {
      if (rec.light?.scene) rec.light.destroy();
    }
    entries.clear();
  }

  function getCount() {
    return entries.size;
  }

  function getState() {
    return {
      supported,
      count: entries.size,
      depth,
      intensityMultiplier,
      ids: Array.from(entries.keys()),
    };
  }

  function destroy() {
    clear();
    if (layer?.scene) {
      layer.destroy();
    }
    layer = null;
  }

  return {
    supported,
    get layer() {
      return layer;
    },
    addLight,
    removeLight,
    setColor,
    setIntensityMultiplier,
    getIntensityMultiplier,
    update,
    clear,
    getCount,
    getState,
    destroy,
  };
}

/**
 * Create a camera-locked Day / Evening / Night ambient atmosphere overlay that boosts
 * paired WebGL PointLights and deepens soft Vignette at dusk and night.
 * Safe in both WebGL and Canvas modes (and headless/unit-test environments).
 */
export function createDioramaAmbientOverlay(
  scene,
  {
    preset = 'day',
    depth = 23.2,
    width = null,
    height = null,
    pointLightRig = null,
    cameraFx = null,
  } = {}
) {
  const resolvePresetName = name => (TIME_OF_DAY_PRESETS[name] ? name : 'day');
  let currentPreset = resolvePresetName(preset);
  let cfg = TIME_OF_DAY_PRESETS[currentPreset];

  const cam = scene?.cameras?.main || null;
  const viewW = Number(width) || Number(cam?.width) || Number(scene?.scale?.width) || 960;
  const viewH = Number(height) || Number(cam?.height) || Number(scene?.scale?.height) || 720;

  let rect = null;
  if (typeof scene?.add?.rectangle === 'function') {
    rect = scene.add
      .rectangle(0, 0, viewW, viewH, cfg.color, cfg.alpha)
      .setOrigin(0, 0)
      .setScrollFactor(0)
      .setDepth(depth)
      .setVisible(cfg.alpha > 0);
  }

  function applyCurrent() {
    cfg = TIME_OF_DAY_PRESETS[currentPreset];
    if (rect) {
      if (typeof rect.setFillStyle === 'function') {
        rect.setFillStyle(cfg.color, cfg.alpha);
      }
      if (typeof rect.setVisible === 'function') {
        rect.setVisible(cfg.alpha > 0);
      }
    }
    pointLightRig?.setIntensityMultiplier?.(cfg.lightMultiplier);
    cameraFx?.setVignette?.({strength: cfg.vignetteStrength});
  }

  applyCurrent();

  return {
    get preset() {
      return currentPreset;
    },
    get rect() {
      return rect;
    },
    setPreset(nextPreset) {
      currentPreset = resolvePresetName(nextPreset);
      applyCurrent();
      return currentPreset;
    },
    getPreset() {
      return currentPreset;
    },
    getState() {
      return {
        preset: currentPreset,
        alpha: cfg.alpha,
        color: cfg.color,
        lightMultiplier: cfg.lightMultiplier,
        vignetteStrength: cfg.vignetteStrength,
        visible: Boolean(cfg.alpha > 0),
      };
    },
    destroy() {
      if (rect?.scene) rect.destroy();
      rect = null;
    },
  };
}

/**
 * Opt-in helper to enable Phaser 4 per-pixel WebGL LightsManager (scene.lights).
 * Call enableOn(...sprites) only after enabling lights — unlit scenes stay bright by default.
 */
export function enableDioramaSceneLighting(
  scene,
  {
    ambientColor = 0xcfd6e4,
  } = {}
) {
  const supported = Boolean(isWebGL(scene) && scene?.lights && typeof scene.lights.enable === 'function');
  if (!supported) {
    return {
      supported: false,
      setAmbientColor() {},
      addLight() {
        return null;
      },
      addConeLight() {
        return null;
      },
      enableOn() {},
      disableOn() {},
      clearLights() {},
    };
  }

  scene.lights.enable().setAmbientColor(ambientColor);
  const managedLights = [];

  return {
    supported: true,
    setAmbientColor(hex) {
      scene.lights.setAmbientColor(hex);
    },
    addLight(x, y, radius = 160, color = 0xffd08a, intensity = 1.4) {
      const light = scene.lights.addLight(x, y, radius, color, intensity);
      managedLights.push(light);
      return light;
    },
    addConeLight(x, y, radius = 200, color = 0xfff0c4, intensity = 1.5, rotation = 0, innerAngle = 0.25, outerAngle = 0.55) {
      if (typeof scene.lights.addConeLight !== 'function') return null;
      const light = scene.lights.addConeLight(x, y, radius, color, intensity, rotation, innerAngle, outerAngle);
      managedLights.push(light);
      return light;
    },
    enableOn(...gameObjects) {
      for (const obj of gameObjects) {
        if (obj && typeof obj.setLighting === 'function') obj.setLighting(true);
      }
    },
    disableOn(...gameObjects) {
      for (const obj of gameObjects) {
        if (obj && typeof obj.setLighting === 'function') obj.setLighting(false);
      }
    },
    clearLights() {
      for (const l of managedLights) {
        scene.lights.removeLight(l);
      }
      managedLights.length = 0;
    },
  };
}
