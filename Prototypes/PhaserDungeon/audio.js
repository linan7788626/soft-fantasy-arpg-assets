/**
 * Shared Web Audio procedural SFX adapter consuming Assets/NLI_Prototype_Kit/Documentation/sfx-cues.json.
 * Pure ESM; degrades safely in headless Node environments without AudioContext.
 */
export function createWebAudioAdapter(cues = {}, {enabled = true} = {}) {
  let isAudioEnabled = Boolean(enabled);
  let audioCtx = null;

  function ensureContext() {
    if (!isAudioEnabled) return null;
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

  function play(key) {
    if (!isAudioEnabled) return false;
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
  }

  function setEnabled(next) {
    isAudioEnabled = Boolean(next);
  }

  function isEnabled() {
    return isAudioEnabled;
  }

  return {
    play,
    setEnabled,
    isEnabled,
  };
}
