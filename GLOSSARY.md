# Soft Fantasy ARPG Kit

Domain language for the modular dungeon art kit, playable world definitions, and multi-engine prototypes.

## Language

**Room**:
A single playable space—either an enclosed dungeon chamber or an open overworld area—with its own footprint, props, mechanisms, actors, and exits.
_Avoid_: Layout, stage, scene

**Run**:
One continuous play session across linked Rooms that tracks hero health, inventory, quest milestones, defeated enemies, and speedrun time.
_Avoid_: Trial, session

**Dungeon Simulation**:
The deterministic gameplay rules governing a Run—advancing movement, collision, mechanisms, combat, enemy behavior, and quest progression from player intents.
_Avoid_: Game loop, engine, preview state

**Presentation Adapter**:
A runtime target that translates user input into player intents for a Dungeon Simulation and renders the resulting state and events to screen and audio.
_Avoid_: Frontend, viewer, client

**Player Intent**:
An input-agnostic command submitted to a Dungeon Simulation—such as movement, interaction, sword swing, spin release, arrow shot, bomb placement, dash, shop purchase, or direct room jump—independent of keyboard or engine bindings.
_Avoid_: Keypress, input event, callback

**Room Mechanism**:
An interactive fixture inside a Room—such as a crate-and-pressure-plate pair, crystal switch and color barrier, periodic spike trap, portal, or dungeon stairs—whose state governs movement or passage.
_Avoid_: Gimmick, puzzle object, trigger

**World Spec**:
The authored room-centric definition of Rooms, footprints, spawns, Room Mechanisms, enemies, and exits consumed by the Dungeon Simulation and geometry compilers.
_Avoid_: Layout table, level config, manifest gameplay blob

**Sprite Calibration Catalog**:
The generated record of native sprite files, alpha bounds, foot anchors, directional action frames, cell-space push-contact offsets, and SHA-256 hashes.
_Avoid_: Manifest, sprite JSON, asset table

**Compiled Wall Geometry**:
The generated diorama wall polygons, carved doorway openings, cutaway ends, wall-base ambient occlusion, and fade-envelope parameters derived from enclosed Rooms in the World Spec.
_Avoid_: Walls blob, layout geometry

**Kit Asset Descriptor**:
The authored registry mapping each kit sprite or animation sheet to its asset ID, file, role, canonical pivot, logical display width, and packing metadata.
_Avoid_: Rows list, tile exports table, skip list
