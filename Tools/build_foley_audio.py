#!/usr/bin/env python3
"""Deterministic physical-modeled Foley SFX, musical stings & seamless ambient .ogg audio sub-pack generator.

Synthesizes 20 toy-diorama ARPG foley one-shots (matching keys in sfx-cues.json), 6 musical stings, and
6 mathematically periodic zero-click 3.0s seamless ambient loops using NumPy + SciPy,
encoding to compact Opus-in-OGG (`libopus`) via ffmpeg into both:
  - Prototypes/PhaserDungeon/assets/audio/
  - dist/phaser/audio/
"""
from __future__ import annotations

import json
import math
import shutil
import subprocess
from pathlib import Path

import numpy as np
from scipy.signal import butter, sosfilt

ROOT = Path(__file__).resolve().parents[1]
KIT_ASSETS_PATH = ROOT / 'Assets/NLI_Prototype_Kit/Documentation/kit-assets.json'
OUT_DIRS = (
    ROOT / 'Prototypes/PhaserDungeon/assets/audio',
    ROOT / 'dist/phaser/audio',
)

SR = 48000
MAX_TOTAL_BYTES = 450 * 1024

ROOM_AMBIENCE_MAP = {
    'overworld': 'village',
    'village': 'village',
    'wilds': 'village',
    'forest': 'village',
    'highlands': 'village',
    'town_plaza': 'village',
    'crag': 'alpine',
    'alpine': 'alpine',
    'interior': 'interior',
    'inn': 'interior',
    'forge': 'interior',
    'beach': 'coast',
    'coast': 'coast',
    'volcanic_sanctum': 'volcanic',
    'volcanic': 'volcanic',
    'hall': 'dungeon',
    'elbow': 'dungeon',
    'puzzle': 'dungeon',
    'crypt': 'dungeon',
    'arena': 'dungeon',
    'sanctum': 'dungeon',
    'tiled_dungeon': 'dungeon',
}


def find_ffmpeg() -> str:
    ff = shutil.which('ffmpeg') or '/opt/homebrew/bin/ffmpeg'
    assert Path(ff).exists(), f'ffmpeg binary not found (checked PATH and {ff})'
    return ff


def bandpass(x: np.ndarray, lo: float, hi: float, order: int = 3) -> np.ndarray:
    nyq = SR * 0.5
    sos = butter(order, [max(20.0, lo) / nyq, min(nyq - 100.0, hi) / nyq], btype='band', output='sos')
    return sosfilt(sos, x)


def lowpass(x: np.ndarray, cutoff: float, order: int = 3) -> np.ndarray:
    nyq = SR * 0.5
    sos = butter(order, min(nyq - 100.0, max(20.0, cutoff)) / nyq, btype='low', output='sos')
    return sosfilt(sos, x)


def highpass(x: np.ndarray, cutoff: float, order: int = 3) -> np.ndarray:
    nyq = SR * 0.5
    sos = butter(order, min(nyq - 100.0, max(20.0, cutoff)) / nyq, btype='high', output='sos')
    return sosfilt(sos, x)


def normalize_peak(x: np.ndarray, peak: float = 0.88) -> np.ndarray:
    m = float(np.max(np.abs(x))) if len(x) else 0.0
    if m < 1e-8:
        return np.zeros_like(x, dtype=np.float64)
    return (x / m) * peak


def apply_fade(x: np.ndarray, fade_in_ms: float = 2.0, fade_out_ms: float = 8.0) -> np.ndarray:
    y = x.copy()
    n_in = min(len(y), max(1, int(SR * fade_in_ms / 1000.0)))
    n_out = min(len(y), max(1, int(SR * fade_out_ms / 1000.0)))
    y[:n_in] *= np.linspace(0.0, 1.0, n_in)
    y[-n_out:] *= np.linspace(1.0, 0.0, n_out)
    return y


def chirp_wave(t: np.ndarray, f0: float, f1: float) -> np.ndarray:
    dur = max(1e-6, float(t[-1]))
    if abs(f1 - f0) < 1e-3:
        return np.sin(2.0 * math.pi * f0 * t)
    k = (f1 / max(1.0, f0)) ** (1.0 / dur)
    phase = 2.0 * math.pi * f0 * (k ** t - 1.0) / math.log(k)
    return np.sin(phase)


def periodic_filtered_noise(n: int, lo_hz: float, hi_hz: float, rng: np.random.Generator, slope: float = -0.6) -> np.ndarray:
    """Generate a mathematically periodic (zero-click wraparound) band-shaped noise signal of length n."""
    freqs = np.fft.rfftfreq(n, d=1.0 / SR)
    spec = np.zeros_like(freqs, dtype=np.complex128)
    mask = (freqs >= lo_hz) & (freqs <= hi_hz)
    k = int(mask.sum())
    if k > 0:
        phases = rng.uniform(0.0, 2.0 * math.pi, size=k)
        amps = (freqs[mask] / max(1.0, lo_hz)) ** slope
        # Smooth spectral roll-in/out at band edges
        edge_lo = np.clip((freqs[mask] - lo_hz) / max(1.0, (hi_hz - lo_hz) * 0.12), 0.0, 1.0)
        edge_hi = np.clip((hi_hz - freqs[mask]) / max(1.0, (hi_hz - lo_hz) * 0.18), 0.0, 1.0)
        amps *= np.sin(0.5 * math.pi * edge_lo) * np.sin(0.5 * math.pi * edge_hi)
        spec[mask] = amps * np.exp(1j * phases)
    sig = np.fft.irfft(spec, n=n)
    return normalize_peak(sig, 1.0)


def add_wrapped(buf: np.ndarray, grain: np.ndarray, start_idx: int, gain: float = 1.0) -> None:
    """Circularly overlap-add a short grain into a periodic loop buffer for exact seam continuity."""
    n = len(buf)
    m = len(grain)
    idx = (np.arange(m) + start_idx) % n
    np.add.at(buf, idx, grain * gain)


def synthesize_sfx(rng: np.random.Generator) -> dict[str, np.ndarray]:
    cues: dict[str, np.ndarray] = {}

    # 1. slash: airy sword whoosh + crisp metallic edge glint
    n = int(SR * 0.19)
    t = np.arange(n) / SR
    noise = rng.standard_normal(n)
    whoosh = bandpass(noise, 700, 3800) * np.exp(-((t - 0.045) / 0.042) ** 2)
    blade = (0.45 * chirp_wave(t, 1480, 520) + 0.25 * chirp_wave(t, 2860, 1120)) * np.exp(-t * 22.0)
    cues['slash'] = apply_fade(normalize_peak(0.75 * whoosh + 0.55 * blade, 0.86), 1.5, 10.0)

    # 2. spin: twin whirling hurricane sweep + bright harmonic ring
    n = int(SR * 0.42)
    t = np.arange(n) / SR
    noise = rng.standard_normal(n)
    swirl_env = (0.55 + 0.45 * np.sin(2.0 * math.pi * 6.5 * t)) * np.sin(math.pi * t / 0.42) ** 0.7
    whoosh = bandpass(noise, 500, 4200) * swirl_env
    ring = (
        0.5 * chirp_wave(t, 520, 1180) * np.exp(-t * 4.5)
        + 0.35 * np.sin(2.0 * math.pi * 1568 * t) * np.exp(-((t - 0.14) / 0.11) ** 2)
    )
    cues['spin'] = apply_fade(normalize_peak(0.7 * whoosh + 0.65 * ring, 0.88), 2.0, 18.0)

    # 3. hit: punchy leather/wood impact thud + crisp transient crack
    n = int(SR * 0.16)
    t = np.arange(n) / SR
    thud = chirp_wave(t, 210, 58) * np.exp(-t * 24.0)
    crack = bandpass(rng.standard_normal(n), 900, 4800) * np.exp(-t * 68.0)
    cues['hit'] = apply_fade(normalize_peak(0.82 * thud + 0.6 * crack, 0.90), 1.0, 10.0)

    # 4. block: solid wooden shield with iron rim clang + harmonic decay
    n = int(SR * 0.24)
    t = np.arange(n) / SR
    clang = (
        0.55 * np.sin(2.0 * math.pi * 920 * t) * np.exp(-t * 17.0)
        + 0.38 * np.sin(2.0 * math.pi * 1495 * t) * np.exp(-t * 22.0)
        + 0.28 * np.sin(2.0 * math.pi * 2340 * t) * np.exp(-t * 28.0)
    )
    wood_knock = chirp_wave(t, 340, 140) * np.exp(-t * 36.0)
    cues['block'] = apply_fade(normalize_peak(0.75 * clang + 0.5 * wood_knock, 0.88), 1.0, 12.0)

    # 5. bow: taut bowstring twang + quick feathered zip
    n = int(SR * 0.22)
    t = np.arange(n) / SR
    twang = (
        0.6 * chirp_wave(t, 290, 185) * np.exp(-t * 15.0)
        + 0.35 * np.sin(2.0 * math.pi * 580 * t) * np.exp(-t * 22.0)
    )
    zip_n = bandpass(rng.standard_normal(n), 1800, 6200) * np.exp(-((t - 0.03) / 0.025) ** 2)
    cues['bow'] = apply_fade(normalize_peak(0.72 * twang + 0.55 * zip_n, 0.85), 1.0, 12.0)

    # 6. boomerang: rhythmic spinning wooden airfoil whirr (3 pulses)
    n = int(SR * 0.36)
    t = np.arange(n) / SR
    pulse = 0.5 + 0.5 * np.sin(2.0 * math.pi * 11.5 * t - 0.8)
    env = np.sin(math.pi * t / 0.36) ** 0.6 * (0.25 + 0.75 * pulse)
    air = bandpass(rng.standard_normal(n), 380, 2200) * env
    hum = np.sin(2.0 * math.pi * (310 + 95 * pulse) * t) * env * 0.35
    cues['boomerang'] = apply_fade(normalize_peak(0.75 * air + 0.5 * hum, 0.84), 2.0, 16.0)

    # 7. fuse: sizzling spark hiss
    n = int(SR * 0.26)
    t = np.arange(n) / SR
    hiss = highpass(rng.standard_normal(n), 3400) * (0.65 + 0.35 * np.sin(2.0 * math.pi * 24 * t))
    sparks = (rng.random(n) < 0.004).astype(np.float64) * rng.uniform(-1.0, 1.0, n)
    sparks = bandpass(sparks, 2400, 7200) * 6.0
    cues['fuse'] = apply_fade(normalize_peak(0.65 * hiss + 0.5 * sparks, 0.76), 3.0, 20.0)

    # 8. boom: punchy toy-diorama bomb blast + stone debris rumble
    n = int(SR * 0.55)
    t = np.arange(n) / SR
    sub = chirp_wave(t, 135, 34) * np.exp(-t * 6.2)
    blast = lowpass(rng.standard_normal(n), 1150) * np.exp(-t * 7.8)
    crackle = bandpass(rng.standard_normal(n), 1400, 4600) * np.exp(-t * 19.0) * 0.45
    cues['boom'] = apply_fade(normalize_peak(0.9 * sub + 0.85 * blast + crackle, 0.92), 1.0, 28.0)

    # 9. pot_smash: terracotta hollow shatter + tumbling ceramic shards
    n = int(SR * 0.34)
    t = np.arange(n) / SR
    out = np.zeros(n)
    out += chirp_wave(t, 480, 190) * np.exp(-t * 32.0) * 0.5
    out += bandpass(rng.standard_normal(n), 1200, 5600) * np.exp(-t * 28.0) * 0.65
    for delay, freq, amp in (
        (0.004, 1640, 0.45),
        (0.018, 2290, 0.42),
        (0.042, 1980, 0.36),
        (0.075, 2740, 0.28),
        (0.115, 2120, 0.22),
        (0.155, 2950, 0.16),
    ):
        i0 = int(delay * SR)
        m = n - i0
        if m > 0:
            tt = np.arange(m) / SR
            shard = (
                np.sin(2.0 * math.pi * freq * tt) + 0.45 * np.sin(2.0 * math.pi * freq * 1.47 * tt)
            ) * np.exp(-tt * 34.0)
            out[i0:] += shard * amp
    cues['pot_smash'] = apply_fade(normalize_peak(out, 0.88), 1.0, 18.0)

    # 10. chest: wooden latch pop + warm 4-note toy celesta fanfare (C5-E5-G5-C6)
    n = int(SR * 0.68)
    t = np.arange(n) / SR
    out = chirp_wave(t, 260, 120) * np.exp(-t * 42.0) * 0.35
    for delay, freq, dur in ((0.02, 523.25, 0.18), (0.11, 659.25, 0.18), (0.20, 783.99, 0.20), (0.29, 1046.5, 0.38)):
        i0 = int(delay * SR)
        m = min(n - i0, int(dur * SR))
        if m > 0:
            tt = np.arange(m) / SR
            tone = (
                0.7 * np.sin(2.0 * math.pi * freq * tt)
                + 0.25 * np.sin(2.0 * math.pi * freq * 2.0 * tt) * np.exp(-tt * 9.0)
                + 0.12 * np.sin(2.0 * math.pi * freq * 3.0 * tt) * np.exp(-tt * 16.0)
            ) * (1.0 - np.exp(-tt * 220.0)) * np.exp(-tt * (7.5 if dur < 0.3 else 4.8))
            out[i0 : i0 + m] += tone * 0.55
    cues['chest'] = apply_fade(normalize_peak(out, 0.86), 1.0, 24.0)

    # 11. gem: bright sparkling two-note crystal chime (B5 -> E6)
    n = int(SR * 0.28)
    out = np.zeros(n)
    for delay, freq in ((0.0, 987.77), (0.06, 1318.51)):
        i0 = int(delay * SR)
        m = n - i0
        tt = np.arange(m) / SR
        ping = (
            0.72 * np.sin(2.0 * math.pi * freq * tt)
            + 0.28 * np.sin(2.0 * math.pi * freq * 2.01 * tt) * np.exp(-tt * 14.0)
        ) * np.exp(-tt * 11.5)
        out[i0:] += ping
    cues['gem'] = apply_fade(normalize_peak(out, 0.84), 1.0, 14.0)

    # 12. key: gleaming brass key jingle (3 bright metallic partials)
    n = int(SR * 0.34)
    out = np.zeros(n)
    for delay, base in ((0.0, 880.0), (0.055, 1108.73), (0.11, 1318.51)):
        i0 = int(delay * SR)
        m = n - i0
        tt = np.arange(m) / SR
        jingle = (
            0.6 * np.sin(2.0 * math.pi * base * tt)
            + 0.3 * np.sin(2.0 * math.pi * base * 2.32 * tt) * np.exp(-tt * 18.0)
            + 0.2 * np.sin(2.0 * math.pi * base * 3.74 * tt) * np.exp(-tt * 26.0)
        ) * np.exp(-tt * 10.5)
        out[i0:] += jingle
    cues['key'] = apply_fade(normalize_peak(out, 0.85), 1.0, 16.0)

    # 13. door: heavy carved stone & oak gate slide + deep latch clunk
    n = int(SR * 0.36)
    t = np.arange(n) / SR
    grind = bandpass(rng.standard_normal(n), 110, 540) * np.sin(math.pi * np.clip(t / 0.28, 0.0, 1.0))
    clunk_t = np.maximum(0.0, t - 0.19)
    clunk = (t >= 0.19) * (
        chirp_wave(clunk_t, 165, 58) * np.exp(-clunk_t * 22.0)
        + bandpass(rng.standard_normal(n), 320, 1200) * np.exp(-clunk_t * 36.0) * 0.4
    )
    cues['door'] = apply_fade(normalize_peak(0.65 * grind + 0.85 * clunk, 0.88), 2.0, 18.0)

    # 14. swim: buoyant water paddle splash + rising bubble bloop
    n = int(SR * 0.28)
    t = np.arange(n) / SR
    splash = bandpass(rng.standard_normal(n), 600, 3200) * np.exp(-((t - 0.05) / 0.055) ** 2)
    bloop = chirp_wave(t, 260, 620) * np.exp(-((t - 0.09) / 0.045) ** 2) * 0.48
    cues['swim'] = apply_fade(normalize_peak(0.75 * splash + bloop, 0.82), 2.0, 16.0)

    # 15. floor_crumble: cracking limestone + falling pebble clatter
    n = int(SR * 0.38)
    t = np.arange(n) / SR
    crack = lowpass(rng.standard_normal(n), 900) * np.exp(-t * 9.5) * 0.7
    out = crack + chirp_wave(t, 175, 52) * np.exp(-t * 14.0) * 0.55
    for delay, freq in ((0.03, 740), (0.08, 920), (0.14, 620), (0.21, 1080), (0.27, 810)):
        i0 = int(delay * SR)
        m = n - i0
        tt = np.arange(m) / SR
        pebble = np.sin(2.0 * math.pi * freq * tt) * np.exp(-tt * 42.0)
        out[i0:] += pebble * 0.25
    cues['floor_crumble'] = apply_fade(normalize_peak(out, 0.86), 1.5, 20.0)

    # 16. mimic_chomp: heavy snapping chest jaw clack + raspy ambush bark
    n = int(SR * 0.28)
    t = np.arange(n) / SR
    snap = bandpass(rng.standard_normal(n), 750, 4200) * np.exp(-t * 48.0) * 0.8
    bite = chirp_wave(t, 360, 95) * np.exp(-t * 16.0) * 0.7
    growl = (
        0.35 * np.sin(2.0 * math.pi * 135 * t) * np.sin(2.0 * math.pi * 27 * t)
        * np.exp(-((t - 0.09) / 0.075) ** 2)
    )
    cues['mimic_chomp'] = apply_fade(normalize_peak(snap + bite + growl, 0.88), 1.0, 14.0)

    # 17. dash: Pegasus Boots crisp leather sprint tap + airy Doppler wind burst
    n = int(SR * 0.22)
    t = np.arange(n) / SR
    boot_tap = chirp_wave(t, 280, 95) * np.exp(-t * 42.0) * 0.55
    wind_burst = bandpass(rng.standard_normal(n), 550, 3600) * np.exp(-((t - 0.06) / 0.055) ** 2) * 0.85
    doppler = chirp_wave(t, 640, 210) * np.exp(-t * 16.0) * 0.35
    cues['dash'] = apply_fade(normalize_peak(boot_tap + wind_burst + doppler, 0.86), 1.5, 14.0)

    # 18. jump: Roc's Feather airy upward wing-plume whoosh + buoyant lift chime
    n = int(SR * 0.24)
    t = np.arange(n) / SR
    plume = bandpass(rng.standard_normal(n), 900, 4800) * np.exp(-((t - 0.065) / 0.055) ** 2) * 0.65
    lift = (0.65 * chirp_wave(t, 340, 820) + 0.32 * chirp_wave(t, 560, 1180)) * np.exp(-t * 13.0)
    cues['jump'] = apply_fade(normalize_peak(plume + lift, 0.85), 1.5, 16.0)

    # 19. charge_ready: resonant crystal-steel spin-slash ready harmonic chime
    n = int(SR * 0.28)
    out = np.zeros(n)
    for delay, freq in ((0.0, 1174.66), (0.06, 1567.98), (0.11, 2093.0)):
        i0 = int(delay * SR)
        m = n - i0
        tt = np.arange(m) / SR
        ring = (
            0.65 * np.sin(2.0 * math.pi * freq * tt)
            + 0.25 * np.sin(2.0 * math.pi * freq * 2.02 * tt) * np.exp(-tt * 16.0)
        ) * np.exp(-tt * 12.0)
        out[i0:] += ring
    cues['charge_ready'] = apply_fade(normalize_peak(out, 0.86), 1.0, 18.0)

    # 20. boss_roar: deep formant-filtered monster roar + sub-bass chest rumble
    n = int(SR * 0.52)
    t = np.arange(n) / SR
    env = (1.0 - np.exp(-t * 28.0)) * np.exp(-((np.maximum(0.0, t - 0.14)) / 0.26) ** 1.4)
    growl_base = chirp_wave(t, 155, 58) + 0.65 * chirp_wave(t, 232, 87) + 0.4 * np.sin(2.0 * math.pi * 46 * t)
    rasp = bandpass(rng.standard_normal(n), 180, 1150) * (0.65 + 0.35 * np.sin(2.0 * math.pi * 26.0 * t))
    roar = (0.72 * np.tanh(growl_base * 1.45) + 0.55 * rasp) * env
    cues['boss_roar'] = apply_fade(normalize_peak(roar, 0.90), 2.0, 30.0)

    return cues


def synthesize_ambience(rng: np.random.Generator) -> dict[str, np.ndarray]:
    dur = 3.0
    n = int(SR * dur)
    t = np.arange(n) / SR
    loops: dict[str, np.ndarray] = {}

    # 1. ambient_village_breeze: gentle meadow wind + periodic wooden chime & soft bird chirp
    breeze = periodic_filtered_noise(n, 160.0, 1100.0, rng, slope=-0.85) * (
        0.55 + 0.35 * np.sin(2.0 * math.pi * t / dur) + 0.1 * np.sin(4.0 * math.pi * t / dur + 0.7)
    )
    leaves = periodic_filtered_noise(n, 1400.0, 4200.0, rng, slope=-0.4) * (
        0.18 + 0.12 * np.sin(2.0 * math.pi * t / dur + 1.1)
    )
    buf = 0.55 * breeze + 0.22 * leaves
    # Two soft pentatonic wooden wind-chime touches wrapped cleanly
    for start_s, freq in ((0.45, 783.99), (1.92, 1046.5)):
        m = int(SR * 0.55)
        tt = np.arange(m) / SR
        chime = np.sin(2.0 * math.pi * freq * tt) * np.sin(math.pi * np.clip(tt / 0.03, 0.0, 1.0)) * np.exp(-tt * 7.5)
        add_wrapped(buf, chime, int(start_s * SR), gain=0.11)
    loops['ambient_village_breeze'] = normalize_peak(buf, 0.62)

    # 2. ambient_inn_hearth: warm low fire bed + gentle periodic ember crackles
    warm_bed = periodic_filtered_noise(n, 75.0, 420.0, rng, slope=-1.0) * (
        0.72 + 0.22 * np.sin(2.0 * math.pi * 2.0 * t / dur)
    )
    hiss_bed = periodic_filtered_noise(n, 900.0, 3200.0, rng, slope=-0.6) * 0.18
    buf = 0.65 * warm_bed + hiss_bed
    for idx_pos in rng.integers(0, n, size=24):
        m = int(SR * 0.028)
        tt = np.arange(m) / SR
        pop = bandpass(rng.standard_normal(m), 1600, 6400) * np.exp(-tt * 145.0)
        add_wrapped(buf, normalize_peak(pop, 1.0), int(idx_pos), gain=float(rng.uniform(0.14, 0.34)))
    loops['ambient_inn_hearth'] = normalize_peak(buf, 0.64)

    # 3. ambient_dungeon_echo: deep cavernous draft + resonant echoing water droplet
    cavern = periodic_filtered_noise(n, 55.0, 260.0, rng, slope=-1.1) * (
        0.7 + 0.25 * np.sin(2.0 * math.pi * t / dur + 0.4)
    )
    hum = 0.14 * np.sin(2.0 * math.pi * 64.0 * t) * (0.65 + 0.35 * np.sin(2.0 * math.pi * t / dur))
    buf = 0.72 * cavern + hum
    # Two echoing droplets cleanly circularly wrapped
    for start_s, freq, gain in ((0.55, 1180.0, 0.22), (0.90, 1180.0, 0.11), (1.25, 1180.0, 0.05), (2.15, 960.0, 0.17), (2.48, 960.0, 0.08)):
        m = int(SR * 0.14)
        tt = np.arange(m) / SR
        drop = chirp_wave(tt, freq * 0.78, freq * 1.18) * np.exp(-tt * 28.0)
        add_wrapped(buf, drop, int(start_s * SR), gain=gain)
    loops['ambient_dungeon_echo'] = normalize_peak(buf, 0.60)

    # 4. ambient_ocean_surf: rhythmic coastal wave swell + foamy surf hiss
    swell_env = 0.38 + 0.62 * (0.5 - 0.5 * np.cos(2.0 * math.pi * t / dur)) ** 1.35
    foam_env = 0.2 + 0.8 * (0.5 - 0.5 * np.cos(2.0 * math.pi * (t / dur - 0.12))) ** 2.2
    low_surf = periodic_filtered_noise(n, 90.0, 620.0, rng, slope=-0.9) * swell_env
    foam = periodic_filtered_noise(n, 1100.0, 4800.0, rng, slope=-0.5) * foam_env
    buf = 0.68 * low_surf + 0.32 * foam
    loops['ambient_ocean_surf'] = normalize_peak(buf, 0.64)

    # 5. ambient_alpine_wind: high-altitude whistling mountain wind + shimmering frost chimes
    gust_env = 0.45 + 0.40 * np.sin(2.0 * math.pi * t / dur) + 0.15 * np.sin(4.0 * math.pi * t / dur + 1.2)
    whistle = periodic_filtered_noise(n, 380.0, 1850.0, rng, slope=-0.7) * gust_env
    frost_air = periodic_filtered_noise(n, 2200.0, 5600.0, rng, slope=-0.5) * (0.16 + 0.12 * gust_env)
    buf = 0.66 * whistle + 0.24 * frost_air
    for start_s, freq in ((0.35, 1318.51), (1.45, 1567.98), (2.25, 1975.53)):
        m = int(SR * 0.48)
        tt = np.arange(m) / SR
        ice_bell = (
            np.sin(2.0 * math.pi * freq * tt)
            + 0.3 * np.sin(2.0 * math.pi * freq * 2.0 * tt) * np.exp(-tt * 10.0)
        ) * np.sin(math.pi * np.clip(tt / 0.025, 0.0, 1.0)) * np.exp(-tt * 8.0)
        add_wrapped(buf, ice_bell, int(start_s * SR), gain=0.09)
    loops['ambient_alpine_wind'] = normalize_peak(buf, 0.62)

    # 6. ambient_volcanic_forge: deep caldera magma convection rumble + fiery ember pops
    magma = periodic_filtered_noise(n, 42.0, 220.0, rng, slope=-1.15) * (
        0.72 + 0.24 * np.sin(2.0 * math.pi * t / dur + 0.5)
    )
    steam = periodic_filtered_noise(n, 600.0, 2600.0, rng, slope=-0.75) * (
        0.16 + 0.14 * (0.5 - 0.5 * np.cos(2.0 * math.pi * 2.0 * t / dur))
    )
    sub_pulse = 0.16 * np.sin(2.0 * math.pi * 52.0 * t) * (0.65 + 0.35 * np.sin(2.0 * math.pi * t / dur))
    buf = 0.72 * magma + 0.22 * steam + sub_pulse
    for idx_pos in rng.integers(0, n, size=20):
        m = int(SR * 0.036)
        tt = np.arange(m) / SR
        ember = bandpass(rng.standard_normal(m), 950, 4800) * np.exp(-tt * 110.0)
        add_wrapped(buf, normalize_peak(ember, 1.0), int(idx_pos), gain=float(rng.uniform(0.12, 0.28)))
    loops['ambient_volcanic_forge'] = normalize_peak(buf, 0.64)

    return loops


def _render_note(
    buf: np.ndarray,
    start_s: float,
    freq: float,
    dur_s: float,
    gain: float = 0.4,
    timbre: str = 'celesta',
) -> None:
    i0 = int(start_s * SR)
    m = min(len(buf) - i0, int(dur_s * SR))
    if i0 < 0 or m <= 8:
        return
    tt = np.arange(m) / SR
    if timbre == 'celesta':
        tone = (
            0.70 * np.sin(2.0 * math.pi * freq * tt)
            + 0.24 * np.sin(2.0 * math.pi * freq * 2.0 * tt) * np.exp(-tt * 7.0)
            + 0.12 * np.sin(2.0 * math.pi * freq * 3.0 * tt) * np.exp(-tt * 14.0)
            + 0.06 * np.sin(2.0 * math.pi * freq * 4.0 * tt) * np.exp(-tt * 20.0)
        )
        env = (1.0 - np.exp(-tt * 260.0)) * np.exp(-tt * (4.2 / max(0.18, dur_s)))
    elif timbre == 'harp':
        tone = (
            0.66 * np.sin(2.0 * math.pi * freq * tt)
            + 0.28 * np.sin(2.0 * math.pi * freq * 2.0 * tt) * np.exp(-tt * 5.0)
            + 0.14 * np.sin(2.0 * math.pi * freq * 3.0 * tt) * np.exp(-tt * 10.0)
            + 0.07 * np.sin(2.0 * math.pi * freq * 5.0 * tt) * np.exp(-tt * 18.0)
        )
        env = (1.0 - np.exp(-tt * 340.0)) * np.exp(-tt * (3.4 / max(0.22, dur_s)))
    elif timbre == 'brass':
        # Warm mellow horn/brass swell with odd+even filtered harmonics
        vib = 1.0 + 0.004 * np.sin(2.0 * math.pi * 5.2 * tt)
        phase = 2.0 * math.pi * np.cumsum(freq * vib) / SR
        tone = (
            0.62 * np.sin(phase)
            + 0.34 * np.sin(2.0 * phase)
            + 0.18 * np.sin(3.0 * phase) * np.exp(-tt * 2.5)
            + 0.09 * np.sin(4.0 * phase) * np.exp(-tt * 4.5)
        )
        env = (1.0 - np.exp(-tt * 45.0)) * np.exp(-tt * (2.6 / max(0.25, dur_s)))
    else:
        tone = np.sin(2.0 * math.pi * freq * tt)
        env = (1.0 - np.exp(-tt * 180.0)) * np.exp(-tt * (3.5 / max(0.2, dur_s)))
    buf[i0 : i0 + m] += tone * env * gain


def synthesize_stings(rng: np.random.Generator) -> dict[str, np.ndarray]:
    """Synthesize 6 compact Zelda-style musical stings (~1.15s-1.56s) for key ARPG beats."""
    stings: dict[str, np.ndarray] = {}

    # 1. sting_puzzle_secret (~1.15s): iconic 8-note mysterious ascending discovery celesta/harp chime
    # G5 -> F#5 -> D#5 -> A4 -> G#4 -> E5 -> G#5 -> C6
    n = int(SR * 1.18)
    buf = np.zeros(n)
    notes = (
        (0.00, 783.99, 0.24, 0.42),
        (0.11, 739.99, 0.24, 0.42),
        (0.22, 622.25, 0.24, 0.42),
        (0.33, 440.00, 0.26, 0.44),
        (0.44, 415.30, 0.26, 0.44),
        (0.55, 659.25, 0.28, 0.46),
        (0.66, 830.61, 0.30, 0.48),
        (0.77, 1046.50, 0.41, 0.56),
    )
    for start_s, freq, dur_s, gain in notes:
        _render_note(buf, start_s, freq, dur_s, gain=gain, timbre='celesta')
        _render_note(buf, start_s + 0.008, freq * 0.5, dur_s * 0.9, gain=gain * 0.26, timbre='harp')
    stings['sting_puzzle_secret'] = apply_fade(normalize_peak(buf, 0.88), 2.0, 40.0)

    # 2. sting_item_fanfare (~1.45s): triumphant rising brass + celesta treasure item-get cadence
    # A4 -> B4 -> C#5 -> D5 -> A5 shimmering major9 resolution chord
    n = int(SR * 1.48)
    buf = np.zeros(n)
    for start_s, freq in ((0.00, 440.00), (0.14, 493.88), (0.28, 554.37), (0.42, 587.33)):
        _render_note(buf, start_s, freq, 0.24, gain=0.40, timbre='brass')
        _render_note(buf, start_s, freq * 2.0, 0.22, gain=0.22, timbre='celesta')
    # Triumphant final chord at 0.56s: D4 + A4 + D5 + F#5 + A5 + C#6
    for freq, gain, timbre in (
        (293.66, 0.34, 'brass'),
        (440.00, 0.36, 'brass'),
        (587.33, 0.42, 'brass'),
        (739.99, 0.34, 'celesta'),
        (880.00, 0.44, 'celesta'),
        (1108.73, 0.24, 'harp'),
    ):
        _render_note(buf, 0.56, freq, 0.90, gain=gain, timbre=timbre)
    stings['sting_item_fanfare'] = apply_fade(normalize_peak(buf, 0.90), 2.0, 55.0)

    # 3. sting_boss_intro (~1.40s): dramatic ominous low timpani roll + brass fifth + astral tension chord
    n = int(SR * 1.42)
    t = np.arange(n) / SR
    buf = np.zeros(n)
    # Timpani rumble swell + two low strikes (0.04s, 0.42s)
    rumble = lowpass(rng.standard_normal(n), 180.0) * np.sin(math.pi * np.clip(t / 0.85, 0.0, 1.0)) * 0.28
    buf += rumble
    for strike_s, f0, f1, amp in ((0.03, 118.0, 73.42, 0.65), (0.44, 110.0, 58.27, 0.78)):
        i0 = int(strike_s * SR)
        m = min(n - i0, int(0.52 * SR))
        tt = np.arange(m) / SR
        buf[i0 : i0 + m] += chirp_wave(tt, f0, f1) * np.exp(-tt * 5.2) * amp
    # Dark brass fifth D2/A2 -> sinister Bb2/F3/C#4/E4 chord + crystalline high harmonic glint
    for freq, gain in ((146.83, 0.38), (220.00, 0.32)):
        _render_note(buf, 0.04, freq, 0.44, gain=gain, timbre='brass')
    for freq, gain, timbre in (
        (116.54, 0.46, 'brass'),
        (174.61, 0.38, 'brass'),
        (277.18, 0.36, 'brass'),
        (329.63, 0.26, 'brass'),
        (1108.73, 0.22, 'celesta'),
    ):
        _render_note(buf, 0.44, freq, 0.96, gain=gain, timbre=timbre)
    stings['sting_boss_intro'] = apply_fade(normalize_peak(buf, 0.90), 2.0, 55.0)

    # 4. sting_inn_rest (~1.55s): cozy warm lullaby music-box & harp cadence resolving to Fmaj9
    # F4 -> A4 -> C5 -> E5 -> G5 -> F5 warm resolution
    n = int(SR * 1.56)
    buf = np.zeros(n)
    for start_s, freq, dur_s in (
        (0.00, 349.23, 0.50),
        (0.16, 440.00, 0.50),
        (0.32, 523.25, 0.52),
        (0.48, 659.25, 0.54),
        (0.64, 783.99, 0.52),
    ):
        _render_note(buf, start_s, freq, dur_s, gain=0.38, timbre='harp')
        _render_note(buf, start_s + 0.01, freq * 2.0, dur_s * 0.7, gain=0.14, timbre='celesta')
    # Warm Fmaj9 resolution chord at 0.80s
    for freq, gain, timbre in (
        (174.61, 0.34, 'harp'),
        (349.23, 0.36, 'harp'),
        (440.00, 0.32, 'harp'),
        (523.25, 0.32, 'celesta'),
        (659.25, 0.26, 'celesta'),
        (698.46, 0.36, 'celesta'),
    ):
        _render_note(buf, 0.80, freq, 0.74, gain=gain, timbre=timbre)
    stings['sting_inn_rest'] = apply_fade(normalize_peak(buf, 0.86), 2.0, 60.0)

    # 5. sting_victory_clear (~1.45s): triumphant 6-note brass & celesta dungeon-clear fanfare (Cmaj9)
    n = int(SR * 1.46)
    buf = np.zeros(n)
    for start_s, freq, dur_s in (
        (0.00, 523.25, 0.22),
        (0.13, 659.25, 0.22),
        (0.26, 783.99, 0.22),
        (0.39, 1046.50, 0.24),
        (0.54, 987.77, 0.20),
    ):
        _render_note(buf, start_s, freq, dur_s, gain=0.40, timbre='brass')
        _render_note(buf, start_s, freq * 2.0, dur_s * 0.85, gain=0.18, timbre='celesta')
    for freq, gain, timbre in (
        (261.63, 0.34, 'brass'),
        (392.00, 0.34, 'brass'),
        (523.25, 0.42, 'brass'),
        (659.25, 0.36, 'celesta'),
        (783.99, 0.36, 'celesta'),
        (1046.50, 0.42, 'celesta'),
        (1318.51, 0.24, 'harp'),
    ):
        _render_note(buf, 0.70, freq, 0.74, gain=gain, timbre=timbre)
    stings['sting_victory_clear'] = apply_fade(normalize_peak(buf, 0.90), 2.0, 55.0)

    # 6. sting_game_over (~1.38s): gentle melancholic descending harp & celesta cadence resolving to D minor
    n = int(SR * 1.38)
    buf = np.zeros(n)
    for start_s, freq, dur_s in (
        (0.00, 440.00, 0.36),
        (0.20, 392.00, 0.36),
        (0.40, 349.23, 0.38),
        (0.62, 329.63, 0.40),
    ):
        _render_note(buf, start_s, freq, dur_s, gain=0.40, timbre='harp')
        _render_note(buf, start_s + 0.01, freq * 2.0, dur_s * 0.65, gain=0.14, timbre='celesta')
    for freq, gain, timbre in (
        (146.83, 0.36, 'harp'),
        (220.00, 0.32, 'harp'),
        (293.66, 0.40, 'harp'),
        (349.23, 0.28, 'celesta'),
        (440.00, 0.24, 'celesta'),
    ):
        _render_note(buf, 0.84, freq, 0.52, gain=gain, timbre=timbre)
    stings['sting_game_over'] = apply_fade(normalize_peak(buf, 0.84), 2.0, 65.0)

    return stings


def encode_opus_ogg(ffmpeg_bin: str, samples: np.ndarray, out_path: Path, bitrate: str = '48k') -> int:
    pcm = np.clip(samples * 32767.0, -32768.0, 32767.0).astype('<i2').tobytes()
    out_path.parent.mkdir(parents=True, exist_ok=True)
    cmd = [
        ffmpeg_bin,
        '-v',
        'error',
        '-y',
        '-f',
        's16le',
        '-ar',
        str(SR),
        '-ac',
        '1',
        '-i',
        '-',
        '-c:a',
        'libopus',
        '-b:a',
        bitrate,
        '-vbr',
        'on',
        '-compression_level',
        '10',
        '-application',
        'audio',
        '-f',
        'ogg',
        str(out_path),
    ]
    res = subprocess.run(cmd, input=pcm, capture_output=True, check=False)
    if res.returncode != 0:
        raise RuntimeError(f'ffmpeg encoding failed for {out_path.name}: {res.stderr.decode("utf-8", "replace")}')
    return out_path.stat().st_size


def build_foley_audio() -> dict:
    ffmpeg_bin = find_ffmpeg()
    kit_meta = json.loads(KIT_ASSETS_PATH.read_text(encoding='utf-8'))
    version = str(kit_meta.get('version', '1.3.0-curated-diorama-pack'))

    rng = np.random.default_rng(42)
    sfx_waves = synthesize_sfx(rng)
    sting_waves = synthesize_stings(rng)
    amb_waves = synthesize_ambience(rng)

    primary_dir = OUT_DIRS[0]
    primary_dir.mkdir(parents=True, exist_ok=True)
    for stale in primary_dir.glob('*.ogg'):
        stale.unlink()

    sfx_entries: dict[str, dict] = {}
    sting_entries: dict[str, dict] = {}
    amb_entries: dict[str, dict] = {}
    total_bytes = 0

    for key, wave in sfx_waves.items():
        fname = f'{key}.ogg'
        size = encode_opus_ogg(ffmpeg_bin, wave, primary_dir / fname, bitrate='48k')
        total_bytes += size
        sfx_entries[key] = {
            'file': f'audio/{fname}',
            'bytes': size,
            'durationSec': round(len(wave) / SR, 3),
        }

    for key, wave in sting_waves.items():
        fname = f'{key}.ogg'
        size = encode_opus_ogg(ffmpeg_bin, wave, primary_dir / fname, bitrate='28k')
        total_bytes += size
        sting_entries[key] = {
            'file': f'audio/{fname}',
            'bytes': size,
            'durationSec': round(len(wave) / SR, 3),
            'sting': True,
        }

    for key, wave in amb_waves.items():
        fname = f'{key}.ogg'
        size = encode_opus_ogg(ffmpeg_bin, wave, primary_dir / fname, bitrate='36k')
        total_bytes += size
        amb_entries[key] = {
            'file': f'audio/{fname}',
            'bytes': size,
            'durationSec': round(len(wave) / SR, 3),
            'loop': True,
        }

    manifest = {
        'version': version,
        'codec': 'opus-ogg',
        'sampleRate': SR,
        'sfxCount': len(sfx_entries),
        'stingCount': len(sting_entries),
        'ambienceCount': len(amb_entries),
        'totalBytes': total_bytes,
        'sfx': sfx_entries,
        'stings': sting_entries,
        'ambience': amb_entries,
        'roomAmbienceMap': ROOM_AMBIENCE_MAP,
    }
    manifest_text = json.dumps(manifest, ensure_ascii=False, indent=2) + '\n'
    manifest_bytes = len(manifest_text.encode('utf-8'))
    manifest['totalBytes'] = total_bytes + manifest_bytes
    manifest_text = json.dumps(manifest, ensure_ascii=False, indent=2) + '\n'
    (primary_dir / 'audio-manifest.json').write_text(manifest_text, encoding='utf-8')

    assert manifest['totalBytes'] < MAX_TOTAL_BYTES, (
        f'Foley audio sub-pack exceeds {MAX_TOTAL_BYTES} byte budget: {manifest["totalBytes"]}'
    )

    for mirror_dir in OUT_DIRS[1:]:
        mirror_dir.mkdir(parents=True, exist_ok=True)
        for stale in mirror_dir.glob('*.ogg'):
            stale.unlink()
        for src in sorted(primary_dir.iterdir()):
            if src.is_file():
                shutil.copy2(src, mirror_dir / src.name)

    print(
        f'Foley audio sub-pack built: {len(sfx_entries)} SFX + {len(sting_entries)} stings + {len(amb_entries)} seamless loops '
        f'({manifest["totalBytes"] / 1024:.1f} KB Opus-in-OGG) -> assets/audio/ & dist/phaser/audio/.'
    )
    return manifest


if __name__ == '__main__':
    build_foley_audio()
