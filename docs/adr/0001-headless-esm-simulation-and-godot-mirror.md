# 0001 — Headless Zero-Bundler ESM Dungeon Simulation and Godot 4 Contract Mirror

status: accepted

We extract gameplay rules into a single, dependency-free ES module (`Dungeon Simulation`) that advances a `Run` strictly in logical grid cells and explicit `dt` seconds via `{ step(dt, input), room, run, snapshot(), restore(snap) }`, returning plain semantic events instead of firing synchronous mid-tick callbacks or exposing an external JS plugin kernel. Zero bundler is introduced: Node tests import the ESM directly, `build:preview` inlines it into standalone offline `file://` `Prototypes/DungeonWalk/index.html`, and `build:phaser` stages it alongside `Prototypes/PhaserDungeon/` so static serving from that directory continues to work.

## Considered Options
- **Bundler (Vite/esbuild) + shared workspace package**: rejected to keep the asset repository zero-config and preserve standalone offline `file://` preview builds without a build-tool stack.
- **External `Rulebook` JS plugin kernel**: rejected under YAGNI because there is no third-party JS plugin ecosystem and imperative JS plugins cannot run in Godot 4's GDScript mirror; Room Mechanisms, enemy profiles, and abilities stay behind an internal seam.
- **Synchronous injected port callbacks inside `step()`**: rejected to prevent mid-substep re-entrancy and partial-state reads; `routeSimEvents(events, adapter)` runs strictly after `step()` returns.
- **WASM / shared runtime for Godot 4**: rejected as disproportionate complexity; `Prototypes/GodotImport/main.gd` stays a contract-aligned GDScript mirror validated against shared JSON `snapshot()`/`events` fixtures.
