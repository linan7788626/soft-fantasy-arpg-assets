# 0002 — Split Kit Artifacts and Python Pillow Target Export Seam

status: accepted

We retire the monolithic 10,857-line `Assets/NLI_Prototype_Kit/Documentation/manifest.json` and split it into authored vs. generated artifacts with separate change frequencies: hand-authored `kit-assets.json` (Kit Asset Descriptor) and `world-spec.json` (room-centric World Spec), plus generated `sprite-catalog.json` (Sprite Calibration Catalog) and `walls.json` (Compiled Wall Geometry including derived wall-base AO and fade parameters). All three target builds (`preview`, `godot`, `phaser`) sit behind a single Python Target Export Seam (`Tools/export_kit.py`), using Pillow (`LANCZOS`) directly for Phaser 3 tile downscaling and MultiAtlas shelf-packing instead of launching headless Chromium via Playwright.

## Considered Options
- **Retain `manifest.json` as a generated compatibility shim**: rejected because duplicate contracts drift and keep 7,626 lines of wall vertices entangled with authored room data and sprite hashes.
- **Keep Playwright Chromium canvas packing in `build-phaser-pack.mjs`**: rejected because launching a headless browser solely to downscale 4 JPEGs and pack a PNG is slow and redundant when Python + Pillow is already required by sprite calibration (`Tools/build_prototype_kit.py`).
- **Keep `world-spec` data hardcoded as Python dicts inside `build_prototype_kit.py`**: rejected because editing a room, enemy, or prop forced Python edits and full PNG re-calibration.
