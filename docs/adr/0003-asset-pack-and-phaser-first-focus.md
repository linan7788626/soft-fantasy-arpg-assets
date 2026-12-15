# 0003 — Pivot to Unified Link's Awakening Asset Pack and Phaser-First Pipeline

status: accepted
supersedes: ADR-0001, ADR-0002 (scope deferred until Phaser kit matures)

The primary goal of this repository is composing a cohesive *Link's Awakening* (Switch)–style toy-diorama ARPG asset pack—first for personal game development, then for publication once mature—rather than maintaining three parallel playable game runtimes simultaneously. We therefore freeze `Prototypes/DungeonWalk/` and `Prototypes/GodotImport/` as-is until the Phaser kit is mature, curate compatible sprites from `Assets/NLI_SoftFantasy_ARPG/Sprites/` alongside `Assets/NLI_Prototype_Kit/Sprites/` via a single declarative `kit-assets.json` (zero PNG byte duplication), pack multi-page Phaser 3 MultiAtlases with Python Pillow instead of Chromium, and evolve `Prototypes/PhaserDungeon/` as the single interactive pack showcase, animation/scale inspector, and clean engine-agnostic game starter (`sim.js` + `world-spec.json`).

## Consequences
- Cuts ~75% of near-term engine-maintenance churn (no parallel Canvas 2D / GDScript rewrites right now).
- Keeps `sim.js`, `kit-assets.json`, `sprite-catalog.json`, and `world-spec.json` engine-agnostic so extending back to Godot, Unity, and Canvas later is straightforward once the art catalog and autotiles are mature.
- Existing `manifest.json` stays untouched for frozen `DungeonWalk` and `GodotImport` until they are upgraded or retired in the multi-engine release phase.
