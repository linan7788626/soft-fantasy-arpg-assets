extends Node2D

const CELL = 64.0
const ORIGIN = Vector2(100, 196)
const DIRECTIONS = ["east", "south", "west", "north"]
const WALL_FADE_SHADER = preload("res://wall_fade.gdshader")
const NORTH_EXIT_Y = -0.80
const ARENA_SPAWN = Vector2(2.5, 5.5)
const HALL_RETURN = Vector2(9.5, 4.6)
const FACING = {"east":Vector2.RIGHT, "south":Vector2.DOWN, "west":Vector2.LEFT, "north":Vector2.UP}
enum QuestStage { FIND_KEY, HAS_KEY, COMPLETE }
var manifest: Dictionary
var textures: Dictionary = {}
var modules: Dictionary = {}
var hero: AnimatedSprite2D
var idle_blend: Sprite2D
var crate_sprite: Sprite2D
var plate_sprite: Sprite2D
var gate_sprite: Sprite2D
var key_sprite: Sprite2D
var chest_sprite: Sprite2D
var elder_sprite: Sprite2D
var arena_portal_sprite: Sprite2D
var slime_sprite: Sprite2D
var combat_pose: Sprite2D
var slash_vfx: Sprite2D
var potion_sprite: Sprite2D
var potion_cue: Node2D
var decor_layer: Node2D
var room_props_layer: Node2D
var loot_layer: Node2D
var shadow_layer: Node2D
var vfx_layer: Node2D
var hud_layer: Node2D
var hud_hearts: Array = []
var hud_key_icon: Sprite2D
var hud_key_label: Label
var hud_gem_icon: Sprite2D
var hud_gem_label: Label
var hud_bomb_icon: Sprite2D
var hud_bomb_label: Label
var hud_arrow_icon: Sprite2D
var hud_arrow_label: Label
var hud_dialog_label: Label
var hud_victory_label: Label
var elder_dialog: String = ""
var dash_time: float = 0.0
var dash_cooldown: float = 0.0
var dash_dir: Vector2 = Vector2.RIGHT
var dash_dust2: bool = false
var bombs: int = 3
var arrows: int = 5
var arrow_cooldown: float = 0.0
var active_bombs: Array = []
var active_arrows: Array = []
var defeated_bats: Dictionary = {}
var combo_count: int = 0
var combo_timer: float = 0.0
var crystal_state: String = "blue"
var spike_invuln: float = 0.0
var crystal_sprites: Array = []
var bomb_layer: Node2D
var arrow_layer: Node2D
var bat_layer: Node2D
var bat_sprites: Array = []
var spin_vfx: Sprite2D
var spin_time: float = 0.0
var spin_resolved: bool = false
var sword_holding: bool = false
var sword_charge: float = 0.0
var charge_chimed: bool = false
var run_time: float = 0.0
var run_started: bool = false
var vfx_items: Array = []
var broken_props: Dictionary = {}
var room_loot: Dictionary = {}
var gems: int = 0
var explore_attack_time: float = 0.0
var explore_attack_resolved: bool = false
var explore_attack_dir: String = "east"
var popup_items: Array = []
var sfx_streams: Dictionary = {}
var sfx_player: AudioStreamPlayer
var shake_time: float = 0.0
var shake_duration: float = 0.0
var shake_mag: float = 0.0
var slime_cue: Node2D
var attack_cue: Node2D
var foreground: CanvasGroup
var cap_background: Node2D
var cap_front: Node2D
var north_occluder: CanvasGroup
var portal_detail: Node2D
var caption: Label
var objective: Label
var quest_stage = QuestStage.FIND_KEY
var hall_plate_activated = false
var player = Vector2(2.5, 5.5)
var crate = Vector2i(5, 4)
var plate = Vector2i(7, 4)
var direction = "east"
var layout = "hall"
var room_states: Dictionary = {}
var north_traversal_latched = false
var push_data: Dictionary = {}
var door = false
var pressed = false
var verifying = false
var hero_health = 0
var enemy_health = 0
var enemy_position = Vector2.ZERO
var enemy_windup = 0.0
var enemy_recovery = 0.0
var enemy_hurt = 0.0
var attack_time = 0.0
var attack_resolved = false
var attack_direction = "east"
var hurt_time = 0.0
var hurt_direction = "east"
var invulnerability = 0.0
var potion_active = false
var potion_dropped = false
var potion_collected = false
var potion_position = Vector2.ZERO
var arena_completed = false

func rect(r):
	return Rect2(r[0], r[1], r[2], r[3])

func clip(state: String, d: String) -> Dictionary:
	return manifest[{"walk":"walks", "idle":"idles", "push":"pushes"}[state]][d]

func _ready():
	manifest = JSON.parse_string(FileAccess.get_file_as_string("res://Art/manifest.json"))
	for entry in manifest.assets:
		textures[entry.id] = load("res://Art/" + entry.file)
		modules[entry.id] = entry
	hero = AnimatedSprite2D.new()
	hero.sprite_frames = SpriteFrames.new()
	hero.sprite_frames.remove_animation("default")
	hero.centered = false
	for d in DIRECTIONS:
		for state in ["walk", "idle", "push"]:
			var data = clip(state, d)
			var name = state + "_" + d
			textures[name] = load("res://Art/" + data.file)
			hero.sprite_frames.add_animation(name)
			hero.sprite_frames.set_animation_speed(name, data.fps)
			for f in data.frames:
				var atlas = AtlasTexture.new()
				atlas.atlas = textures[name]
				atlas.region = rect(f.rect)
				hero.sprite_frames.add_frame(name, atlas)
	var gate = manifest.walls.gate
	var leaf = gate.opening.leaf_rect
	gate_sprite = module_sprite("door_closed", ORIGIN + Vector2(leaf[0], leaf[1]), Vector2(leaf[2], leaf[3]))
	gate_sprite.z_index = 1
	gate_sprite.modulate = palette_color("door_closed")
	plate_sprite = module_sprite("plate", ORIGIN + Vector2(plate) * CELL, Vector2(64, 44.8))
	crate_sprite = module_sprite("crate", ORIGIN + Vector2(crate) * CELL + Vector2(0, -8), Vector2(64, 72))
	crate_sprite.z_index = 2
	key_sprite = Sprite2D.new()
	chest_sprite = Sprite2D.new()
	elder_sprite = Sprite2D.new()
	arena_portal_sprite = Sprite2D.new()
	slime_sprite = Sprite2D.new()
	combat_pose = Sprite2D.new()
	potion_sprite = Sprite2D.new()
	for sprite in [key_sprite, chest_sprite, elder_sprite, arena_portal_sprite, slime_sprite, combat_pose, potion_sprite]:
		sprite.centered = false
		add_child(sprite)
	arena_portal_sprite.z_index = 0
	slime_sprite.z_index = 2
	potion_sprite.z_index = 2
	combat_pose.z_index = 3
	slash_vfx = Sprite2D.new()
	slash_vfx.centered = true
	slash_vfx.visible = false
	slash_vfx.z_index = 4
	var slash_atlas = AtlasTexture.new()
	slash_atlas.atlas = textures["vfx_slash"]
	slash_atlas.region = rect(modules["vfx_slash"].rect)
	slash_vfx.texture = slash_atlas
	add_child(slash_vfx)
	potion_cue = Node2D.new()
	potion_cue.z_index = 1
	potion_cue.draw.connect(draw_potion_cue)
	add_child(potion_cue)
	shadow_layer = Node2D.new()
	shadow_layer.z_index = 0
	shadow_layer.draw.connect(draw_contact_shadows)
	add_child(shadow_layer)
	loot_layer = Node2D.new()
	loot_layer.z_index = 2
	add_child(loot_layer)
	bomb_layer = Node2D.new()
	bomb_layer.z_index = 2
	add_child(bomb_layer)
	arrow_layer = Node2D.new()
	arrow_layer.z_index = 3
	add_child(arrow_layer)
	bat_layer = Node2D.new()
	bat_layer.z_index = 3
	add_child(bat_layer)
	spin_vfx = Sprite2D.new()
	spin_vfx.centered = true
	spin_vfx.visible = false
	spin_vfx.z_index = 4
	var spin_atlas = AtlasTexture.new()
	spin_atlas.atlas = textures["vfx_spin_ring"]
	spin_atlas.region = rect(modules["vfx_spin_ring"].rect)
	spin_vfx.texture = spin_atlas
	add_child(spin_vfx)
	vfx_layer = Node2D.new()
	vfx_layer.z_index = 4
	add_child(vfx_layer)
	setup_sfx()
	setup_hud()
	slime_cue = Node2D.new()
	slime_cue.draw.connect(draw_slime_cue)
	add_child(slime_cue)
	attack_cue = Node2D.new()
	attack_cue.z_index = 1
	attack_cue.draw.connect(draw_attack_cue)
	add_child(attack_cue)
	reset_combat()
	place_quest_sprite(key_sprite, "quest_key", "key_pos", 40)
	update_quest_props()
	add_child(hero)
	idle_blend = Sprite2D.new()
	idle_blend.centered = false
	idle_blend.visible = false
	add_child(idle_blend)
	hero.frame_changed.connect(align_hero)
	hero.animation_changed.connect(align_hero)
	foreground = wall_group(4)
	foreground.hide()
	rebuild_wall_layers()
	portal_detail = Node2D.new()
	portal_detail.z_index = 2
	portal_detail.draw.connect(func(): draw_portal_rim(portal_detail))
	add_child(portal_detail)
	for i in range(4):
		var d = DIRECTIONS[i]
		var data = clip("idle", d)
		var f = data.frames[0]
		var preview = Sprite2D.new()
		preview.texture = hero.sprite_frames.get_frame_texture("idle_" + d, 0)
		preview.centered = false
		preview.offset = -Vector2(f.rect[2] * f.pivot[0], f.rect[3] * f.pivot[1])
		preview.scale = Vector2.ONE * data.pixel_scale * 0.85
		preview.position = Vector2(1010, 280 + i * 120)
		add_child(preview)
		var label = Label.new()
		label.text = d
		label.position = Vector2(940, 284 + i * 120)
		add_child(label)
	caption = Label.new()
	caption.position = Vector2(26, 726)
	add_child(caption)
	objective = Label.new()
	objective.position = Vector2(26, 749)
	objective.modulate = Color("#ffe09a")
	add_child(objective)
	set_motion(Vector2.ZERO)
	verifying = "--verify" in OS.get_cmdline_user_args()
	if verifying:
		run_validation.call_deferred()

func module_sprite(id: String, pos: Vector2, size: Vector2) -> Sprite2D:
	var sprite = Sprite2D.new()
	var atlas = AtlasTexture.new()
	atlas.atlas = textures[id]
	atlas.region = rect(modules[id].rect)
	sprite.texture = atlas
	sprite.centered = false
	sprite.position = pos
	sprite.scale = size / atlas.region.size
	add_child(sprite)
	return sprite

func set_module(sprite: Sprite2D, id: String):
	var size = sprite.texture.get_size() * sprite.scale
	var atlas = AtlasTexture.new()
	atlas.atlas = textures[id]
	atlas.region = rect(modules[id].rect)
	sprite.texture = atlas
	sprite.scale = size / atlas.region.size

func quest_position(field: String) -> Vector2:
	var position_cells: Array = manifest.quest[field]
	return Vector2(position_cells[0], position_cells[1])

func place_quest_sprite(sprite: Sprite2D, id: String, field: String, width: float):
	place_ground_sprite(sprite, id, quest_position(field), width)

func place_ground_sprite(sprite: Sprite2D, id: String, at: Vector2, width: float):
	var atlas: AtlasTexture = sprite.texture
	if atlas == null or atlas.atlas != textures[id]:
		atlas = AtlasTexture.new()
		atlas.atlas = textures[id]
		atlas.region = rect(modules[id].rect)
		sprite.texture = atlas
	var scale_factor = width / atlas.region.size.x
	var anchor = ORIGIN + at * CELL
	sprite.scale = Vector2.ONE * scale_factor
	sprite.position = anchor - Vector2(width / 2.0, atlas.region.size.y * scale_factor)

func elder_position() -> Vector2:
	var cells: Array = manifest.get("npc", {}).get("elder_pos", [3.65, 1.55])
	return Vector2(float(cells[0]), float(cells[1]))

func elder_line() -> String:
	if arena_completed:
		return "Splendid work, Hero! Dungeon cleared with %d gems collected!" % gems
	if quest_stage == QuestStage.COMPLETE:
		return "The blue portal is open! Press Shift in the arena to dash past the slime's lunge."
	if quest_stage == QuestStage.HAS_KEY:
		return "You found the golden key! Unlock the treasure chest on the right."
	if hall_plate_activated or door:
		return "The north gate is open! Venture into the mossy gallery to claim the golden key."
	return "Push the crate onto the plate to open the north gate! Press Space to smash barrels for gems."

func start_dash() -> bool:
	if not push_data.is_empty() or dash_time > 0.0 or dash_cooldown > 0.0 or explore_attack_time > 0.0:
		return false
	if layout == "arena" and (attack_time > 0.0 or hurt_time > 0.0 or hero_health <= 0 or arena_completed):
		return false
	var v = Vector2(float(Input.is_physical_key_pressed(KEY_RIGHT) or Input.is_physical_key_pressed(KEY_D)) - float(Input.is_physical_key_pressed(KEY_LEFT) or Input.is_physical_key_pressed(KEY_A)), float(Input.is_physical_key_pressed(KEY_DOWN) or Input.is_physical_key_pressed(KEY_S)) - float(Input.is_physical_key_pressed(KEY_UP) or Input.is_physical_key_pressed(KEY_W)))
	dash_dir = v.normalized() if not v.is_zero_approx() else FACING[direction]
	var cfg: Dictionary = manifest.get("dash", {})
	dash_time = float(cfg.get("duration", 0.18))
	dash_cooldown = float(cfg.get("cooldown", 0.55))
	dash_dust2 = false
	elder_dialog = ""
	if layout == "arena":
		invulnerability = maxf(invulnerability, 0.22)
	spawn_vfx("vfx_dust", player - Vector2(0, 0.04), 54.0, 0.32, 4.0)
	play_sfx("dash")
	return true

func update_quest_props():
	key_sprite.visible = layout == "elbow" and hall_plate_activated and quest_stage == QuestStage.FIND_KEY
	chest_sprite.visible = layout == "hall"
	elder_sprite.visible = layout == "hall" and manifest.has("npc")
	if elder_sprite.visible:
		place_ground_sprite(elder_sprite, "npc_elder", elder_position(), 72.0)
		elder_sprite.z_index = 1
	var chest_asset = "chest_open" if quest_stage == QuestStage.COMPLETE else "chest_closed"
	if chest_sprite.texture == null or chest_sprite.texture.atlas != textures[chest_asset]:
		place_quest_sprite(chest_sprite, chest_asset, "chest_pos", 60)
	var in_arena = layout == "arena"
	arena_portal_sprite.visible = in_arena or (layout == "hall" and quest_stage == QuestStage.COMPLETE)
	if arena_portal_sprite.visible:
		place_ground_sprite(arena_portal_sprite, "arena_portal", combat_point("arena_portal" if in_arena else "hall_portal"), 86)

func collect_nearby_key():
	if key_sprite.visible and player.distance_to(quest_position("key_pos")) <= manifest.quest.pickup_radius:
		quest_stage = QuestStage.HAS_KEY
		spawn_vfx("vfx_sparks", quest_position("key_pos") - Vector2(0, 0.25), 68.0, 0.40, 16.0)
		spawn_popup("Key!", quest_position("key_pos") - Vector2(0, 0.48), Color("#ffe694"))
		play_sfx("key")
		update_quest_props()

func collect_nearby_potion():
	if layout == "arena" and potion_active and hero_health > 0 and hero_health < int(manifest.combat.hero_hp):
		if player.distance_to(potion_position) <= float(manifest.combat.potion_pickup_radius):
			hero_health = mini(int(manifest.combat.hero_hp), hero_health + int(manifest.combat.potion_heal))
			spawn_vfx("vfx_sparks", potion_position - Vector2(0, 0.25), 76.0, 0.42, 18.0)
			spawn_popup("+1 HP", potion_position - Vector2(0, 0.45), Color("#ff8d96"))
			play_sfx("heal")
			potion_active = false
			potion_collected = true

func interact():
	if not push_data.is_empty():
		return
	if not elder_dialog.is_empty():
		elder_dialog = ""
		return
	if layout == "arena":
		if hero_health <= 0:
			retry_combat()
		elif player.distance_to(combat_point("arena_portal")) <= manifest.combat.portal_radius:
			load_room("hall", true)
			player = HALL_RETURN
			set_motion(Vector2.ZERO)
		return
	if elder_sprite.visible and player.distance_to(elder_position()) <= float(manifest.get("npc", {}).get("talk_radius", 1.25)):
		elder_dialog = elder_line()
		play_sfx("talk")
		return
	if layout == "hall" and quest_stage == QuestStage.COMPLETE and player.distance_to(combat_point("hall_portal")) <= manifest.combat.portal_radius:
		room_states["hall"] = {"crate": crate, "door": door}
		load_room("arena")
		return
	for st in manifest.get("mechanisms_v2", {}).get("stairs", {}).get(layout, []):
		if player.distance_to(Vector2(float(st.x), float(st.y))) <= 1.05:
			play_sfx("stairs")
			load_room(String(st.get("target", "arena")))
			return
	if chest_sprite.visible and player.distance_to(quest_position("chest_pos")) <= manifest.quest.open_radius:
		if quest_stage == QuestStage.HAS_KEY:
			quest_stage = QuestStage.COMPLETE
			spawn_vfx("vfx_sparks", quest_position("chest_pos") - Vector2(0, 0.35), 84.0, 0.48, 18.0)
			var cpos = quest_position("chest_pos")
			spawn_loot("loot_coin", cpos - Vector2(0, 0.1), cpos + Vector2(0, 0.65))
			play_sfx("chest")
			update_quest_props()
		return
	push_crate()

func quest_objective() -> String:
	if layout == "arena":
		if arena_completed:
			return "Dungeon cleared! You reached the exit."
		if hero_health <= 0:
			return "You were knocked down. Press R or E to retry the fight."
		if door:
			return "Slime defeated. Walk through the north exit."
		var heal_hint = "  |  Pick up the red potion to heal" if potion_active and hero_health < int(manifest.combat.hero_hp) else ""
		return "Hero %d/%d  |  Slime %d/%d  |  Space: attack in the direction you face%s" % [hero_health, manifest.combat.hero_hp, enemy_health, manifest.combat.enemy_hp, heal_hint]
	if layout == "puzzle":
		return "Practice room: push the crate onto the pressure plate."
	if quest_stage == QuestStage.COMPLETE:
		if layout == "hall" and arena_portal_sprite.visible:
			return "Chest opened. Approach the blue portal and press E to enter the arena."
		return "Puzzle complete! Treasure chest opened."
	if quest_stage == QuestStage.HAS_KEY:
		return "Key collected. Return through the north door." if layout == "elbow" else "Approach the treasure chest and press E."
	if layout == "elbow":
		return "Walk up to the gold key." if key_sprite.visible else "Enter the gallery through the hall to start the treasure puzzle."
	if player.distance_to(quest_position("chest_pos")) <= manifest.quest.open_radius:
		return "The chest is locked. The key is in the gallery."
	return "Walk through the north door to find the key." if door else "Push the crate onto the plate to open the north door."

func push_state() -> Dictionary:
	if push_data.is_empty():
		return {}
	var elapsed = Time.get_ticks_msec() - push_data.started
	var move_time = elapsed - push_data.approach
	return {"phase":"approach" if elapsed < push_data.approach else "push" if move_time < 320 else "release", "approach":minf(1, elapsed / push_data.approach), "u":clampf(move_time / 320.0, 0, 1), "release":clampf((move_time - 320) / 100.0, 0, 1)}

func box_contact(box: Vector2) -> Vector2:
	var pos = ORIGIN + box * CELL + Vector2(0, -8)
	return pos + {"east":Vector2(2, 32),"west":Vector2(62, 32),"north":Vector2(32, 58),"south":Vector2(32, 10)}[direction]

func align_hero():
	if hero.animation.is_empty():
		return
	var state = String(hero.animation).get_slice("_", 0)
	var data = clip(state, direction)
	var f = data.frames[hero.frame]
	hero.offset = -Vector2(f.rect[2] * f.pivot[0], f.rect[3] * f.pivot[1])
	hero.scale = Vector2.ONE * data.pixel_scale
	hero.position = ORIGIN + player * CELL
	hero.modulate.a = 1
	if is_instance_valid(idle_blend):
		idle_blend.visible = false
	var pushing = push_state()
	if state == "push" and not pushing.is_empty():
		var delta_contact = Vector2((f.contact[0] - f.pivot[0]) * f.rect[2], (f.contact[1] - f.pivot[1]) * f.rect[3]) * data.pixel_scale
		hero.position = box_contact((crate_sprite.position - ORIGIN - Vector2(0, -8)) / CELL) - delta_contact
		hero.modulate.a = 1 - pushing.release
		if pushing.release > 0:
			var idle = clip("idle", direction)
			var idle_f = idle.frames[0]
			idle_blend.texture = hero.sprite_frames.get_frame_texture("idle_" + direction, 0)
			idle_blend.offset = -Vector2(idle_f.rect[2] * idle_f.pivot[0], idle_f.rect[3] * idle_f.pivot[1])
			idle_blend.scale = Vector2.ONE * idle.pixel_scale
			idle_blend.position = ORIGIN + player * CELL
			idle_blend.modulate.a = pushing.release
			idle_blend.visible = true
	if is_instance_valid(crate_sprite):
		var other_depth = ORIGIN.y + enemy_position.y * CELL if layout == "arena" else crate_sprite.position.y + 72
		hero.z_index = 1 if hero.position.y < other_depth else 3
		if is_instance_valid(idle_blend):
			idle_blend.z_index = hero.z_index
		chest_sprite.z_index = hero.z_index + 1 if player.y < quest_position("chest_pos").y else 0
		gate_sprite.z_index = 7 if player.y < 0 else 1
		if is_instance_valid(north_occluder):
			north_occluder.visible = player.y < 0
			update_wall_fade()

func update_wall_fade():
	var foot = player * CELL
	var center = to_global(ORIGIN + foot - Vector2(0, 50))
	var strength = 0.0
	for r in manifest.walls.layouts[layout].foreground_rects:
		var depth = foot.y - r[1]
		var distance_x = maxf(0.0, maxf(r[0] - foot.x, foot.x - r[0] - r[2]))
		var approach = smoothstep(-12.0, 16.0, depth)
		var lateral = 1.0 - smoothstep(0.0, 36.0, distance_x)
		var near_side = 1.0 - smoothstep(148.0, 176.0, depth)
		strength = maxf(strength, approach * lateral * near_side)
	foreground.material.set_shader_parameter("fade_center", center)
	foreground.material.set_shader_parameter("fade_strength", strength)
	north_occluder.material.set_shader_parameter("fade_center", center)

func set_motion(v: Vector2):
	if not v.is_zero_approx():
		direction = ("east" if v.x > 0 else "west") if abs(v.x) >= abs(v.y) else ("south" if v.y > 0 else "north")
	var name = ("idle_" if v.is_zero_approx() else "walk_") + direction
	if hero.animation != name:
		hero.play(name)
	if v.is_zero_approx():
		hero.pause()
	else:
		hero.play()
	align_hero()

func room(x: int, y: int) -> bool:
	return x >= 0 and x < 12 and y >= 0 and y < 8 and (layout != "elbow" or x < 6 or y < 4)

func obstacle(cell: Vector2i) -> bool:
	if door and cell == Vector2i(6, -1):
		return false
	return not room(cell.x, cell.y) or (layout == "puzzle" and cell.x == 8 and (cell.y < manifest.walls.puzzle_open_rows[0] or cell.y >= manifest.walls.puzzle_open_rows[1]))

func blocked(p: Vector2) -> bool:
	if obstacle(Vector2i(floor(p.x), floor(p.y))) or (layout != "arena" and p.x > crate.x + .08 and p.x < crate.x + .92 and p.y > crate.y + .84 and p.y < crate.y + 1):
		return true
	for sw in manifest.get("mechanisms_v2", {}).get("crystal_switches", {}).get(layout, []):
		for b in sw.get("barriers", []):
			if String(b.color) == crystal_state and absf(p.x - float(b.x)) < 0.44 and absf(p.y - float(b.y)) < 0.44:
				return true
	return false

func move_by(v: Vector2):
	if v.y >= 0:
		north_traversal_latched = false
	elif north_traversal_latched:
		v.y = 0
	var before = player
	if not blocked(player + Vector2(v.x, 0)):
		player.x += v.x
	if not blocked(player + Vector2(0, v.y)):
		player.y += v.y
	var through_north_gate = player.y <= NORTH_EXIT_Y and floori(player.x) == int(manifest.walls.gate.passage)
	if layout == "arena" and through_north_gate and door:
		if not arena_completed:
			play_sfx("victory")
		arena_completed = true
		player.y = -.78
	if v.y < 0 and door and through_north_gate and layout != "puzzle" and push_data.is_empty():
		if layout == "arena":
			set_motion(Vector2.ZERO)
			return
		room_states[layout] = {"crate": crate, "door": door}
		load_room("elbow" if layout == "hall" else "hall", true)
		north_traversal_latched = true
		return
	collect_nearby_key()
	collect_nearby_potion()
	if not v.is_zero_approx():
		set_motion(v)
	set_motion(player - before)

func update_push():
	var state = push_state()
	var k = state.u * state.u * (3 - 2 * state.u)
	if state.phase == "approach":
		player = push_data.player_from.lerp(push_data.contact_root, state.approach)
		set_motion(Vector2(push_data.step))
	else:
		player = push_data.contact_root + Vector2(push_data.step) * k
		if hero.animation != "push_" + direction:
			hero.play("push_" + direction)
		# Stop the independent clock: effort phases follow the crate movement.
		hero.pause()
		hero.frame = mini(3, int(state.u * 4))
	crate_sprite.position = ORIGIN + (Vector2(push_data.from) + Vector2(push_data.step) * k) * CELL + Vector2(0, -8)
	align_hero()
	if state.release == 1:
		push_data = {}
		spawn_vfx("vfx_dust", Vector2(crate) + Vector2(0.5, 0.92), 68.0, 0.42, 4.0)
		update_mechanism()
		collect_nearby_key()
		set_motion(Vector2.ZERO)

func _process(delta):
	if not push_data.is_empty():
		update_push()
	elif not verifying:
		if run_started and not arena_completed:
			run_time += delta
		dash_cooldown = maxf(0.0, dash_cooldown - delta)
		if sword_holding and push_data.is_empty() and not (layout == "arena" and (hero_health <= 0 or hurt_time > 0 or arena_completed)):
			sword_charge += delta
			var cmax = float(manifest.get("abilities", {}).get("spin_charge", 0.45))
			if not charge_chimed and sword_charge >= cmax:
				charge_chimed = true
				play_sfx("chargeReady")
		elif not sword_holding:
			sword_charge = 0.0
			charge_chimed = false
		if dash_time > 0.0:
			run_started = true
			var cfg: Dictionary = manifest.get("dash", {})
			var dur = float(cfg.get("duration", 0.18))
			dash_time = maxf(0.0, dash_time - delta)
			if not dash_dust2 and dash_time <= dur * 0.5:
				dash_dust2 = true
				spawn_vfx("vfx_dust", player - Vector2(0, 0.04), 48.0, 0.28, 3.0)
			move_by(dash_dir * delta * 2.2 * float(cfg.get("speed_mult", 3.2)))
		else:
			var v = Vector2(float(Input.is_physical_key_pressed(KEY_RIGHT) or Input.is_physical_key_pressed(KEY_D)) - float(Input.is_physical_key_pressed(KEY_LEFT) or Input.is_physical_key_pressed(KEY_A)), float(Input.is_physical_key_pressed(KEY_DOWN) or Input.is_physical_key_pressed(KEY_S)) - float(Input.is_physical_key_pressed(KEY_UP) or Input.is_physical_key_pressed(KEY_W)))
			if (layout != "arena" and explore_attack_time <= 0) or (layout == "arena" and hero_health > 0 and attack_time <= 0 and hurt_time <= 0):
				if not v.is_zero_approx():
					run_started = true
				move_by(v.normalized() * delta * 2.2)
		if not elder_dialog.is_empty() and (not elder_sprite.visible or player.distance_to(elder_position()) > float(manifest.get("npc", {}).get("talk_radius", 1.25)) + 0.55):
			elder_dialog = ""
		if layout == "arena":
			update_combat(minf(delta, 0.05))
		else:
			update_explore_swing(minf(delta, 0.05))
		update_spin_attack(minf(delta, 0.05))
		update_bombs(minf(delta, 0.05))
		update_arrows(minf(delta, 0.05))
		update_spike_traps(minf(delta, 0.05))
		update_bats()
		if combo_timer > 0.0:
			combo_timer = maxf(0.0, combo_timer - delta)
			if combo_timer == 0.0:
				combo_count = 0
	align_hero()
	if is_instance_valid(shadow_layer):
		shadow_layer.queue_redraw()
	update_loot(minf(delta, 0.05))
	update_vfx(minf(delta, 0.05))
	update_popups(minf(delta, 0.05))
	update_shake(minf(delta, 0.05))
	update_combat_props()
	update_hud()
	caption.text = "WASD/arrows move | E interact | Space attack | R retry fight | %s" % layout
	objective.text = quest_objective()

func _unhandled_key_input(event):
	if event is InputEventKey and not event.echo:
		if not event.pressed:
			if event.physical_keycode == KEY_SPACE:
				if sword_holding and sword_charge >= float(manifest.get("abilities", {}).get("spin_charge", 0.45)):
					start_spin_attack()
				sword_holding = false
				sword_charge = 0.0
				charge_chimed = false
			return
		if not elder_dialog.is_empty() and event.physical_keycode in [KEY_1, KEY_2]:
			buy_from_elder(1 if event.physical_keycode == KEY_1 else 2)
			return
		if event.physical_keycode == KEY_E:
			run_started = true
			interact()
		if event.physical_keycode == KEY_SPACE:
			run_started = true
			if not elder_dialog.is_empty():
				elder_dialog = ""
			else:
				sword_holding = true
				sword_charge = 0.0
				charge_chimed = false
				start_attack()
		if event.physical_keycode == KEY_F:
			fire_arrow()
		if event.physical_keycode == KEY_B:
			place_bomb()
		if event.physical_keycode == KEY_SHIFT:
			start_dash()
		if event.physical_keycode == KEY_R and layout == "arena" and hero_health <= 0:
			retry_combat()
		if event.physical_keycode in [KEY_1, KEY_2, KEY_3] and push_data.is_empty():
			set_layout(["hall", "elbow", "puzzle"][event.physical_keycode - KEY_1])

func set_layout(value: String):
	room_states.clear()
	broken_props.clear()
	clear_all_loot()
	gems = 0
	bombs = int(manifest.get("abilities", {}).get("bomb_count", 3))
	arrows = int(manifest.get("abilities", {}).get("arrow_count", 5))
	arrow_cooldown = 0.0
	combo_count = 0
	combo_timer = 0.0
	crystal_state = "blue"
	spike_invuln = 0.0
	defeated_bats.clear()
	clear_all_bombs()
	clear_all_arrows()
	run_time = 0.0
	run_started = false
	explore_attack_time = 0.0
	spin_time = 0.0
	sword_holding = false
	sword_charge = 0.0
	charge_chimed = false
	elder_dialog = ""
	dash_time = 0.0
	dash_cooldown = 0.0
	quest_stage = QuestStage.FIND_KEY
	hall_plate_activated = false
	north_traversal_latched = false
	reset_combat()
	load_room(value)

func load_room(value: String, arriving: bool = false):
	layout = value
	clear_vfx()
	explore_attack_time = 0.0
	elder_dialog = ""
	dash_time = 0.0
	north_traversal_latched = false
	attack_time = 0
	hurt_time = 0
	enemy_windup = 0
	player = ARENA_SPAWN
	crate = Vector2i(3, 4) if value == "elbow" else Vector2i(5, 4)
	plate = Vector2i(4, 4) if value == "elbow" else Vector2i(7, 4)
	if value == "puzzle":
		crate = Vector2i(5,3)
		plate = Vector2i(7,3)
	var saved = room_states.get(value, {})
	if arriving:
		player = Vector2(manifest.walls.gate.passage + 0.5, 0.58)
		direction = "south"
		crate = saved.get("crate", crate)
	crate_sprite.position = ORIGIN + Vector2(crate) * CELL + Vector2(0, -8)
	crate_sprite.visible = layout != "arena"
	plate_sprite.visible = layout != "arena"
	plate_sprite.position = ORIGIN + Vector2(plate) * CELL
	update_mechanism(saved.get("door", true) if arriving else null)
	update_quest_props()
	gate_sprite.modulate = palette_color("door_closed")
	set_motion(Vector2.ZERO)
	queue_redraw()
	rebuild_wall_layers()

func push_crate() -> bool:
	var v = Vector2(crate) + Vector2(.5, .96) - player
	if not push_data.is_empty() or v.length() > 1.8 or v.length() < .2:
		return false
	var step = Vector2i(sign(v.x), 0) if abs(v.x) >= abs(v.y) else Vector2i(0, sign(v.y))
	if obstacle(crate + step):
		return false
	set_motion(Vector2(step))
	var data = clip("push", direction)
	var f = data.frames[0]
	var contact_delta = Vector2((f.contact[0] - f.pivot[0]) * f.rect[2], (f.contact[1] - f.pivot[1]) * f.rect[3]) * data.pixel_scale
	var root = (box_contact(Vector2(crate)) - contact_delta - ORIGIN) / CELL
	var steps = maxi(1, int(ceil(player.distance_to(root) * 16)))
	for i in range(1, steps + 1):
		if blocked(player.lerp(root, float(i) / steps)):
			return false
	if obstacle(Vector2i(floor(root.x + step.x), floor(root.y + step.y))):
		return false
	push_data = {"from":crate,"step":step,"started":Time.get_ticks_msec(),"approach":maxf(60, player.distance_to(root) / 2.2 * 1000),"player_from":player,"contact_root":root}
	crate += step
	pressed = false
	set_module(plate_sprite, "plate")
	return true

func update_mechanism(saved_door = null):
	if layout == "arena":
		pressed = false
		door = enemy_health <= 0
		gate_sprite.visible = not door
		queue_redraw()
		return
	pressed = crate == plate
	if layout == "hall" and pressed:
		hall_plate_activated = true
	var linked_elbow = layout == "elbow" and room_states.has("hall")
	door = pressed or linked_elbow if saved_door == null else saved_door
	set_module(plate_sprite, "plate_pressed" if pressed else "plate")
	gate_sprite.visible = not door
	queue_redraw()

func combat_point(field: String) -> Vector2:
	var cells: Array = manifest.combat[field]
	return Vector2(cells[0], cells[1])

func reset_combat():
	hero_health = int(manifest.combat.hero_hp)
	enemy_health = int(manifest.combat.enemy_hp)
	enemy_position = combat_point("enemy_spawn")
	enemy_windup = 0
	enemy_recovery = 0
	enemy_hurt = 0
	attack_time = 0
	hurt_time = 0
	hurt_direction = "east"
	invulnerability = 0
	potion_active = false
	potion_dropped = false
	potion_collected = false
	potion_position = Vector2.ZERO
	arena_completed = false
	clear_vfx()

func retry_combat():
	reset_combat()
	player = ARENA_SPAWN
	north_traversal_latched = false
	update_mechanism()
	set_motion(Vector2.ZERO)

func start_attack():
	if layout == "arena":
		if arena_completed or hero_health <= 0 or attack_time > 0 or hurt_time > 0:
			return
		attack_time = manifest.combat.attack_duration
		attack_direction = direction
		attack_resolved = false
		play_sfx("slash")
		set_motion(Vector2.ZERO)
	elif push_data.is_empty() and explore_attack_time <= 0:
		explore_attack_time = manifest.combat.attack_duration
		explore_attack_dir = direction
		explore_attack_resolved = false
		play_sfx("slash")
		set_motion(Vector2.ZERO)

func active_loot() -> Array:
	if not room_loot.has(layout):
		room_loot[layout] = []
	return room_loot[layout]

func spawn_loot(id: String, from_pos: Vector2, to_pos: Vector2):
	var val = int(manifest.get("loot_values", {}).get(id, 1))
	var sprite = Sprite2D.new()
	var atlas = AtlasTexture.new()
	atlas.atlas = textures[id]
	atlas.region = rect(modules[id].rect)
	sprite.texture = atlas
	sprite.centered = false
	var w = 24.0 if id == "loot_coin" else 26.0
	sprite.scale = Vector2.ONE * (w / atlas.region.size.x)
	if is_instance_valid(loot_layer):
		loot_layer.add_child(sprite)
	active_loot().append({"id": id, "from": from_pos, "to": to_pos, "age": 0.0, "value": val, "sprite": sprite, "w": w, "h": atlas.region.size.y * (w / atlas.region.size.x)})

func smash_props_in_arc(swing_dir: String):
	var props: Array = manifest.get("room_props", {}).get(layout, [])
	var fwd: Vector2 = FACING[swing_dir]
	var smashed = false
	for i in range(props.size()):
		var prop: Dictionary = props[i]
		var key = "%s:%d" % [layout, i]
		if not prop.get("breakable", false) or broken_props.has(key):
			continue
		var pos = Vector2(float(prop.x), float(prop.y))
		var offset = pos - player
		var dist = offset.length()
		var aimed = dist < 0.001 or offset.normalized().dot(fwd) >= float(manifest.combat.attack_dot) - 0.12
		if aimed and dist <= float(manifest.combat.attack_range) + 0.18:
			broken_props[key] = true
			smashed = true
			spawn_vfx("vfx_dust", pos - Vector2(0, 0.12), 68.0, 0.42, 8.0)
			spawn_vfx("vfx_sparks", pos - Vector2(0, 0.22), 64.0, 0.36, 14.0)
			play_sfx("smash")
			trigger_shake(3.2, 0.12)
			var dest = Vector2(
				clampf(pos.x + (0.58 if pos.x < 6.0 else -0.58), 1.1, 10.9),
				clampf(pos.y + (0.46 if pos.y < 4.0 else -0.46), 1.1, 6.9)
			)
			spawn_loot(prop.get("loot", "loot_gem_green"), pos - Vector2(0, 0.1), dest)
	if smashed:
		rebuild_room_props()

func update_explore_swing(dt: float):
	if explore_attack_time <= 0:
		return
	var settings: Dictionary = manifest.combat
	explore_attack_time = maxf(explore_attack_time - dt, 0.0)
	if not explore_attack_resolved and settings.attack_duration - explore_attack_time >= settings.attack_impact:
		explore_attack_resolved = true
		smash_props_in_arc(explore_attack_dir)
		var fwd: Vector2 = FACING[explore_attack_dir]
		hit_bats_in_radius(player + fwd * 0.75, 1.05)
		toggle_crystal_switches_in_radius(player + fwd * 0.75, 1.05)

func update_loot(dt: float):
	for room_key in room_loot.keys():
		var drops: Array = room_loot[room_key]
		var visible_here = room_key == layout
		for i in range(drops.size() - 1, -1, -1):
			var item: Dictionary = drops[i]
			var spr: Sprite2D = item.sprite
			if is_instance_valid(spr):
				spr.visible = visible_here
			if not visible_here:
				continue
			item.age += dt
			if item.age >= 0.18 and player.distance_to(item.to) <= 0.65:
				gems += int(item.value)
				spawn_vfx("vfx_sparks", item.to - Vector2(0, 0.22), 62.0, 0.36, 16.0)
				var pop_col = Color("#7ee2ff") if item.id == "loot_gem_blue" else Color("#ffe480") if item.id == "loot_coin" else Color("#8cf5a8")
				spawn_popup("+%d" % int(item.value), item.to - Vector2(0, 0.42), pop_col)
				play_sfx("gem")
				if is_instance_valid(spr):
					spr.queue_free()
				drops.remove_at(i)
				continue
			if is_instance_valid(spr):
				var pop_t = minf(1.0, item.age / 0.34)
				var pos = item.from.lerp(item.to, smoothstep(0.0, 1.0, pop_t))
				var arc = sin(pop_t * PI) * 22.0 if pop_t < 1.0 else sin(Time.get_ticks_msec() / 1000.0 * 5.2 + item.to.x * 2.1) * 2.5
				var anchor = ORIGIN + pos * CELL
				spr.position = anchor - Vector2(item.w * 0.5, item.h + 4.0 + arc)

func clear_all_loot():
	for drops in room_loot.values():
		for item in drops:
			if is_instance_valid(item.sprite):
				item.sprite.queue_free()
	room_loot.clear()

func clear_all_bombs():
	for b in active_bombs:
		if is_instance_valid(b.sprite):
			b.sprite.queue_free()
	active_bombs.clear()

func clear_all_arrows():
	for a in active_arrows:
		if is_instance_valid(a.sprite):
			a.sprite.queue_free()
	active_arrows.clear()

func register_combat_hit(dmg: int, at: Vector2):
	combo_count += 1
	combo_timer = 2.8
	spawn_popup(("-%d!" if dmg > 1 else "-%d") % dmg, at - Vector2(0, 0.52), Color("#ffcf5c") if dmg > 1 else Color("#ff8a7a"))

func bat_position(spec: Dictionary, idx: int) -> Dictionary:
	var t = Time.get_ticks_msec() / 1000.0 * float(spec.get("speed", 1.7)) + idx * 2.1
	var rx = float(spec.get("rx", 1.0))
	var ry = float(spec.get("ry", 0.5))
	return {"pos": Vector2(float(spec.x) + sin(t) * rx, float(spec.y) + sin(t * 2.0) * ry), "vx": cos(t) * rx}

func rebuild_bats():
	for spr in bat_sprites:
		if is_instance_valid(spr):
			spr.queue_free()
	bat_sprites.clear()
	var specs: Array = manifest.get("bats", {}).get(layout, [])
	for i in range(specs.size()):
		var spr = Sprite2D.new()
		var atlas = AtlasTexture.new()
		atlas.atlas = textures["enemy_bat"]
		atlas.region = rect(modules["enemy_bat"].rect)
		spr.texture = atlas
		spr.centered = true
		spr.scale = Vector2.ONE * (58.0 / atlas.region.size.x)
		if is_instance_valid(bat_layer):
			bat_layer.add_child(spr)
		bat_sprites.append(spr)
	update_bats()

func update_bats():
	var specs: Array = manifest.get("bats", {}).get(layout, [])
	var now = Time.get_ticks_msec() / 1000.0
	for i in range(mini(specs.size(), bat_sprites.size())):
		var spr: Sprite2D = bat_sprites[i]
		if not is_instance_valid(spr):
			continue
		var alive = not defeated_bats.has("%s:%d" % [layout, i])
		spr.visible = alive
		if not alive:
			continue
		var bp = bat_position(specs[i], i)
		var flap = sin(now * 14.0 + i * 2.3)
		spr.position = ORIGIN + bp.pos * CELL - Vector2(0, 36.0 + flap * 4.5)
		spr.flip_h = bp.vx < 0.0

func toggle_crystal_switches_in_radius(center: Vector2, radius: float) -> int:
	var switches: Array = manifest.get("mechanisms_v2", {}).get("crystal_switches", {}).get(layout, [])
	var toggled = 0
	for sw in switches:
		var pos = Vector2(float(sw.x), float(sw.y))
		if pos.distance_to(center) <= radius:
			crystal_state = "red" if crystal_state == "blue" else "blue"
			toggled += 1
			spawn_vfx("vfx_sparks", pos - Vector2(0, 0.32), 74.0, 0.40, 16.0)
			spawn_popup("Blue!" if crystal_state == "blue" else "Red!", pos - Vector2(0, 0.56), Color("#7ee2ff") if crystal_state == "blue" else Color("#ff8a96"))
			play_sfx("crystal")
			trigger_shake(2.8, 0.11)
	if toggled > 0:
		rebuild_room_props()
		queue_redraw()
	return toggled

func update_spike_traps(dt: float):
	if spike_invuln > 0.0:
		spike_invuln = maxf(0.0, spike_invuln - dt)
	var traps: Array = manifest.get("mechanisms_v2", {}).get("spike_traps", {}).get(layout, [])
	if traps.is_empty():
		return
	queue_redraw()
	if spike_invuln > 0.0 or dash_time > 0.0:
		return
	var now = Time.get_ticks_msec() / 1000.0
	for st in traps:
		var active = fmod(now, float(st.get("period", 2.4))) < float(st.get("active_window", 1.1))
		if active and player.distance_to(Vector2(float(st.x), float(st.y))) <= 0.44:
			var dmg = float(st.get("damage", 0.5))
			hero_health = maxf(0.0 if layout == "arena" else 0.5, float(hero_health) - dmg)
			spike_invuln = 0.9
			play_sfx("hurt")
			trigger_shake(3.8, 0.14)
			spawn_popup("-%.1f" % dmg, player - Vector2(0, 0.52), Color("#ff8a7a"))

func hit_bats_in_radius(center: Vector2, radius: float) -> int:
	var specs: Array = manifest.get("bats", {}).get(layout, [])
	var hits = 0
	for i in range(specs.size()):
		var key = "%s:%d" % [layout, i]
		if defeated_bats.has(key):
			continue
		var bp = bat_position(specs[i], i)
		if bp.pos.distance_to(center) <= radius:
			defeated_bats[key] = true
			hits += 1
			spawn_vfx("vfx_dust", bp.pos - Vector2(0, 0.35), 64.0, 0.40, 8.0)
			spawn_vfx("vfx_sparks", bp.pos - Vector2(0, 0.42), 72.0, 0.38, 14.0)
			register_combat_hit(1, bp.pos - Vector2(0, 0.15))
			play_sfx("hit")
			trigger_shake(3.2, 0.11)
			var drop_to = Vector2(bp.pos.x, clampf(bp.pos.y + 0.25, 1.2, 6.8))
			spawn_loot(specs[i].get("loot", "loot_gem_blue"), bp.pos - Vector2(0, 0.2), drop_to)
	if hits > 0:
		update_bats()
	return hits

func fire_arrow() -> bool:
	var abil: Dictionary = manifest.get("abilities", {})
	if arrows <= 0 or arrow_cooldown > 0.0 or not push_data.is_empty():
		return false
	if layout == "arena" and (hero_health <= 0 or arena_completed):
		return false
	run_started = true
	var fwd: Vector2 = FACING[direction]
	arrows -= 1
	arrow_cooldown = float(abil.get("arrow_cooldown", 0.22))
	var spr = Sprite2D.new()
	var atlas = AtlasTexture.new()
	atlas.atlas = textures["item_arrow"]
	atlas.region = rect(modules["item_arrow"].rect)
	spr.texture = atlas
	spr.centered = true
	spr.rotation = fwd.angle() + PI / 4.0
	spr.scale = Vector2.ONE * (44.0 / atlas.region.size.x)
	if is_instance_valid(arrow_layer):
		arrow_layer.add_child(spr)
	var pos = player + Vector2(fwd.x * 0.35, -0.1 + fwd.y * 0.35)
	spr.position = ORIGIN + pos * CELL - Vector2(0, 22.0)
	active_arrows.append({"room": layout, "pos": pos, "dir": fwd, "age": 0.0, "sprite": spr})
	play_sfx("bow")
	return true

func update_arrows(dt: float):
	if arrow_cooldown > 0.0:
		arrow_cooldown = maxf(0.0, arrow_cooldown - dt)
	var abil: Dictionary = manifest.get("abilities", {})
	var spd = float(abil.get("arrow_speed", 9.5))
	var dmg = int(abil.get("arrow_damage", 1))
	for i in range(active_arrows.size() - 1, -1, -1):
		var a: Dictionary = active_arrows[i]
		a.age += dt
		a.pos += a.dir * spd * dt
		var spr: Sprite2D = a.sprite
		if a.room != layout or a.age > 1.8 or not room(floori(a.pos.x), floori(a.pos.y)):
			if a.room == layout and a.age <= 1.8:
				spawn_vfx("vfx_sparks", a.pos - a.dir * 0.18, 40.0, 0.22, 6.0)
			if is_instance_valid(spr):
				spr.queue_free()
			active_arrows.remove_at(i)
			continue
		if is_instance_valid(spr):
			spr.position = ORIGIN + a.pos * CELL - Vector2(0, 22.0)
		if hit_bats_in_radius(a.pos, 0.74) > 0:
			if is_instance_valid(spr):
				spr.queue_free()
			active_arrows.remove_at(i)
			continue
		if toggle_crystal_switches_in_radius(a.pos, 0.66) > 0:
			if is_instance_valid(spr):
				spr.queue_free()
			active_arrows.remove_at(i)
			continue
		if layout == "arena" and enemy_health > 0 and enemy_position.distance_to(a.pos) <= 0.68:
			damage_slime(dmg, a.pos, 0.16)
			if is_instance_valid(spr):
				spr.queue_free()
			active_arrows.remove_at(i)
			continue
		if smash_props_in_radius(a.pos, 0.62, false) > 0:
			play_sfx("smash")
			if is_instance_valid(spr):
				spr.queue_free()
			active_arrows.remove_at(i)

func buy_from_elder(choice: int) -> bool:
	if elder_dialog.is_empty() or layout != "hall":
		return false
	var npc_cfg: Dictionary = manifest.get("npc", {})
	var cost = int(npc_cfg.get("shop_cost", 5))
	if gems < cost:
		elder_dialog = "You need %d gems! Smash barrels or snipe cave bats for more." % cost
		play_sfx("talk")
		return false
	gems -= cost
	var ep = elder_position()
	if choice == 1:
		var add_b = int(npc_cfg.get("shop_bombs", 2))
		bombs += add_b
		spawn_vfx("vfx_sparks", ep - Vector2(0, 0.4), 72.0, 0.42, 16.0)
		spawn_popup("+%d Bombs" % add_b, player - Vector2(0, 0.52), Color("#ffd5b0"))
		elder_dialog = "Added %d bombs to your pouch!" % add_b
	else:
		var add_a = int(npc_cfg.get("shop_arrows", 5))
		arrows += add_a
		spawn_vfx("vfx_sparks", ep - Vector2(0, 0.4), 72.0, 0.42, 16.0)
		spawn_popup("+%d Arrows" % add_a, player - Vector2(0, 0.52), Color("#ffe496"))
		elder_dialog = "Added %d arrows to your quiver!" % add_a
	play_sfx("buy")
	return true

func smash_props_in_radius(center: Vector2, radius: float, include_bombable: bool = false) -> int:
	var props: Array = manifest.get("room_props", {}).get(layout, [])
	var count = 0
	for i in range(props.size()):
		var prop: Dictionary = props[i]
		var key = "%s:%d" % [layout, i]
		var valid = prop.get("breakable", false) or (include_bombable and prop.get("bombable", false))
		if not valid or broken_props.has(key):
			continue
		var pos = Vector2(float(prop.x), float(prop.y))
		if pos.distance_to(center) <= radius:
			broken_props[key] = true
			count += 1
			spawn_vfx("vfx_dust", pos - Vector2(0, 0.12), 72.0, 0.44, 8.0)
			spawn_vfx("vfx_sparks", pos - Vector2(0, 0.22), 68.0, 0.38, 14.0)
			var dest = Vector2(
				clampf(pos.x + (0.58 if pos.x < 6.0 else -0.58), 1.1, 10.9),
				clampf(pos.y + (0.46 if pos.y < 4.0 else -0.46), 1.1, 6.9)
			)
			spawn_loot(prop.get("loot", "loot_gem_green"), pos - Vector2(0, 0.1), dest)
	if count > 0:
		rebuild_room_props()
	return count

func damage_slime(amount: int, from_pos: Vector2, knock: float = 0.22) -> bool:
	if layout != "arena" or enemy_health <= 0:
		return false
	var offset = enemy_position - from_pos
	var dist = offset.length()
	enemy_health = maxi(0, enemy_health - amount)
	enemy_hurt = 0.24
	if enemy_health > 0 and knock > 0.0 and dist > 0.001:
		var next = Vector2(
			clampf(enemy_position.x + offset.x / dist * knock, 1.2, 10.8),
			clampf(enemy_position.y + offset.y / dist * knock, 1.2, 6.8)
		)
		if not blocked(next):
			enemy_position = next
	spawn_vfx("vfx_sparks", enemy_position - Vector2(0, 0.35), 84.0, 0.38, 14.0)
	register_combat_hit(amount, enemy_position)
	play_sfx("hit")
	trigger_shake(5.2 if amount > 1 else 3.8, 0.15)
	if not potion_dropped and enemy_health > 0 and enemy_health <= int(manifest.combat.potion_drop_hp):
		var offset_dir = offset.normalized() if dist > 0.001 else Vector2.RIGHT
		potion_position = Vector2(
			clampf(enemy_position.x + offset_dir.x * 0.7, 1.4, 10.6),
			clampf(enemy_position.y + offset_dir.y * 0.7, 1.4, 6.6)
		)
		potion_active = true
		potion_dropped = true
		spawn_vfx("vfx_sparks", potion_position - Vector2(0, 0.2), 56.0, 0.32, 10.0)
	if enemy_health == 0:
		spawn_vfx("vfx_dust", enemy_position - Vector2(0, 0.08), 94.0, 0.48, 8.0)
		play_sfx("door")
		update_mechanism()
	enemy_windup = 0
	enemy_recovery = maxf(enemy_recovery, 0.28)
	return true

func start_spin_attack() -> bool:
	if not push_data.is_empty() or spin_time > 0.0:
		return false
	if layout == "arena" and (hero_health <= 0 or hurt_time > 0.0 or arena_completed):
		return false
	run_started = true
	attack_time = 0.0
	explore_attack_time = 0.0
	spin_time = float(manifest.get("abilities", {}).get("spin_duration", 0.36))
	spin_resolved = false
	play_sfx("spin")
	trigger_shake(4.2, 0.16)
	return true

func update_spin_attack(dt: float):
	if spin_time <= 0.0:
		if is_instance_valid(spin_vfx):
			spin_vfx.visible = false
		return
	var abil: Dictionary = manifest.get("abilities", {})
	var dur = float(abil.get("spin_duration", 0.36))
	spin_time = maxf(0.0, spin_time - dt)
	var elapsed = dur - spin_time
	if not spin_resolved and elapsed >= 0.08:
		spin_resolved = true
		var rng = float(abil.get("spin_range", 1.65))
		if smash_props_in_radius(player, rng, false) > 0:
			play_sfx("smash")
		hit_bats_in_radius(player, rng + 0.15)
		toggle_crystal_switches_in_radius(player, rng)
		if layout == "arena" and enemy_health > 0 and enemy_position.distance_to(player) <= rng:
			damage_slime(int(abil.get("spin_damage", 2)), player, 0.34)
	if is_instance_valid(spin_vfx):
		var p = clampf(elapsed / maxf(0.01, dur), 0.0, 1.0)
		spin_vfx.visible = spin_time > 0.0
		spin_vfx.position = ORIGIN + player * CELL - Vector2(0, 24)
		var ring_w = 186.0 * (0.72 + 0.36 * smoothstep(0.0, 1.0, p))
		spin_vfx.scale = Vector2.ONE * (ring_w / rect(modules["vfx_spin_ring"].rect).size.x)
		spin_vfx.modulate.a = (1.0 - smoothstep(0.55, 1.0, p)) * 0.94

func place_bomb() -> bool:
	if bombs <= 0 or not push_data.is_empty():
		return false
	if layout == "arena" and (hero_health <= 0 or arena_completed):
		return false
	run_started = true
	var fwd: Vector2 = FACING[direction]
	var candidate = Vector2(clampf(player.x + fwd.x * 0.46, 0.8, 11.2), clampf(player.y + fwd.y * 0.46, 0.8, 7.3))
	var pos = player if blocked(candidate) else candidate
	bombs -= 1
	var spr = Sprite2D.new()
	var atlas = AtlasTexture.new()
	atlas.atlas = textures["item_bomb"]
	atlas.region = rect(modules["item_bomb"].rect)
	spr.texture = atlas
	spr.centered = false
	var w = 32.0
	spr.scale = Vector2.ONE * (w / atlas.region.size.x)
	if is_instance_valid(bomb_layer):
		bomb_layer.add_child(spr)
	var fuse = float(manifest.get("abilities", {}).get("bomb_fuse", 1.10))
	active_bombs.append({"room": layout, "pos": pos, "age": 0.0, "fuse": fuse, "sprite": spr, "w": w, "h": atlas.region.size.y * (w / atlas.region.size.x)})
	play_sfx("fuse")
	return true

func detonate_bomb(b: Dictionary):
	if is_instance_valid(b.sprite):
		b.sprite.queue_free()
	var pos: Vector2 = b.pos
	spawn_vfx("vfx_explosion", pos - Vector2(0, 0.2), 162.0, 0.54, 10.0)
	spawn_vfx("vfx_dust", pos - Vector2(0, 0.06), 112.0, 0.48, 6.0)
	spawn_vfx("vfx_sparks", pos - Vector2(0, 0.25), 96.0, 0.42, 16.0)
	play_sfx("boom")
	trigger_shake(6.5, 0.22)
	if b.room == layout:
		var abil: Dictionary = manifest.get("abilities", {})
		var rad = float(abil.get("bomb_radius", 1.95))
		smash_props_in_radius(pos, rad, true)
		hit_bats_in_radius(pos, rad)
		toggle_crystal_switches_in_radius(pos, rad)
		if layout == "arena" and enemy_health > 0 and enemy_position.distance_to(pos) <= rad:
			damage_slime(int(abil.get("bomb_damage", 2)), pos, 0.38)

func update_bombs(dt: float):
	for i in range(active_bombs.size() - 1, -1, -1):
		var b: Dictionary = active_bombs[i]
		b.age += dt
		var spr: Sprite2D = b.sprite
		if is_instance_valid(spr):
			spr.visible = b.room == layout
			if spr.visible:
				var anchor = ORIGIN + b.pos * CELL
				spr.position = anchor - Vector2(b.w * 0.5, b.h + 2.0)
		if b.age >= b.fuse:
			active_bombs.remove_at(i)
			detonate_bomb(b)

func resolve_attack():
	if enemy_health <= 0:
		return
	var to_enemy = enemy_position - player
	if not in_attack_sector(to_enemy):
		return
	enemy_health -= 1
	enemy_hurt = .22
	spawn_vfx("vfx_sparks", enemy_position - Vector2(0, 0.35), 78.0, 0.36, 14.0)
	play_sfx("hit")
	trigger_shake(3.8, 0.13)
	if not potion_dropped and enemy_health <= int(manifest.combat.potion_drop_hp):
		var offset_dir = to_enemy.normalized() if not to_enemy.is_zero_approx() else Vector2.RIGHT
		potion_position = Vector2(
			clampf(enemy_position.x + offset_dir.x * 0.7, 1.4, 10.6),
			clampf(enemy_position.y + offset_dir.y * 0.7, 1.4, 6.6)
		)
		potion_active = true
		potion_dropped = true
		spawn_vfx("vfx_sparks", potion_position - Vector2(0, 0.2), 56.0, 0.32, 10.0)
	if enemy_health == 0:
		spawn_vfx("vfx_dust", enemy_position - Vector2(0, 0.08), 94.0, 0.48, 8.0)
		update_mechanism()
	enemy_windup = 0
	enemy_recovery = maxf(enemy_recovery, 0.28)

func attack_forward() -> Vector2:
	return FACING[attack_direction]

func in_attack_sector(offset: Vector2) -> bool:
	return offset.length() <= manifest.combat.attack_range and (
		offset.is_zero_approx() or offset.normalized().dot(attack_forward()) >= manifest.combat.attack_dot
	)

func hurt_hero():
	if invulnerability > 0:
		return
	var retreat = (player - enemy_position).normalized() * .28
	if not blocked(player + retreat):
		player += retreat
	hero_health -= 1
	hurt_direction = attack_direction if attack_time > 0 else direction
	attack_time = 0
	hurt_time = manifest.combat.hurt_duration
	invulnerability = manifest.combat.invulnerability
	set_motion(Vector2.ZERO)

func update_combat(dt: float):
	if arena_completed:
		return
	var settings: Dictionary = manifest.combat
	hurt_time = maxf(hurt_time - dt, 0)
	invulnerability = maxf(invulnerability - dt, 0)
	enemy_hurt = maxf(enemy_hurt - dt, 0)
	if attack_time > 0:
		attack_time = maxf(attack_time - dt, 0)
		if not attack_resolved and settings.attack_duration - attack_time >= settings.attack_impact:
			attack_resolved = true
			resolve_attack()
	collect_nearby_potion()
	if enemy_health <= 0 or hero_health <= 0:
		return
	var distance = enemy_position.distance_to(player)
	if enemy_windup > 0:
		enemy_windup = maxf(enemy_windup - dt, 0)
		if enemy_windup == 0:
			if distance <= settings.enemy_range + .13:
				hurt_hero()
			enemy_recovery = settings.enemy_recovery
	elif enemy_recovery > 0:
		enemy_recovery = maxf(enemy_recovery - dt, 0)
	elif distance <= settings.enemy_range + .002:
		enemy_windup = settings.enemy_windup
	else:
		var next = enemy_position.move_toward(player, minf(settings.enemy_speed * dt, distance - settings.enemy_range))
		if room(floori(next.x), floori(next.y)):
			enemy_position = next

func update_combat_props():
	var in_arena = layout == "arena"
	slime_sprite.visible = in_arena and (enemy_health > 0 or enemy_hurt > 0)
	slime_cue.visible = in_arena and enemy_health > 0
	slime_cue.queue_redraw()
	potion_sprite.visible = in_arena and potion_active
	potion_cue.visible = in_arena and potion_active
	potion_cue.queue_redraw()
	if potion_sprite.visible:
		var bob = sin(Time.get_ticks_msec() / 1000.0 * 4.5) * 3.0
		place_ground_sprite(potion_sprite, "item_potion", potion_position, 32.0)
		potion_sprite.position.y += bob - 4.0
		potion_sprite.z_index = 2 if potion_position.y >= player.y else 1
	attack_cue.visible = in_arena and attack_time > 0
	attack_cue.queue_redraw()
	var settings: Dictionary = manifest.combat
	var slash_active = false
	var active_swing_time = attack_time if in_arena else explore_attack_time
	var active_swing_dir = attack_direction if in_arena else explore_attack_dir
	if active_swing_time > 0:
		var elapsed_attack: float = settings.attack_duration - active_swing_time
		if elapsed_attack >= settings.attack_impact and elapsed_attack < settings.attack_recover:
			slash_active = true
			var fwd: Vector2 = FACING[active_swing_dir]
			var progress = (elapsed_attack - settings.attack_impact) / maxf(0.01, settings.attack_recover - settings.attack_impact)
			slash_vfx.position = ORIGIN + player * CELL + Vector2(0, -24) + Vector2(fwd.x * 24.0, fwd.y * 20.0)
			slash_vfx.rotation = fwd.angle()
			slash_vfx.scale = Vector2.ONE * (112.0 / rect(modules["vfx_slash"].rect).size.x)
			slash_vfx.modulate.a = 0.92 * (1.0 - 0.22 * progress)
	slash_vfx.visible = slash_active
	var show_pose = (in_arena and (attack_time > 0 or hurt_time > 0 or hero_health <= 0)) or (not in_arena and explore_attack_time > 0)
	combat_pose.visible = show_pose
	hero.visible = not show_pose
	if slime_sprite.visible:
		var slime_id = "slime_3" if enemy_hurt > 0 else "slime_2" if enemy_windup > 0 or int(Time.get_ticks_msec() / 200.0) % 2 == 0 else "slime_1"
		slime_sprite.modulate.a = 1.0 if enemy_health > 0 else enemy_hurt / .22
		place_ground_sprite(slime_sprite, slime_id, enemy_position, 66)
	if not show_pose:
		return
	var pose: Dictionary
	if in_arena and (hurt_time > 0 or hero_health <= 0):
		var hurt_frame = 0 if hurt_time > settings.hurt_duration * .5 and hero_health > 0 else 1
		pose = settings.hero_actions[hurt_direction].hurt[hurt_frame]
	else:
		var elapsed: float = settings.attack_duration - active_swing_time
		var attack_frame = 0 if elapsed < settings.attack_impact else 1 if elapsed < settings.attack_recover else 2
		pose = settings.hero_actions[active_swing_dir].attack[attack_frame]
	var region: Rect2 = rect(pose.rect)
	var source: Texture2D = textures[pose.id]
	if combat_pose.texture == null or combat_pose.texture.atlas != source or combat_pose.texture.region != region:
		var atlas = AtlasTexture.new()
		atlas.atlas = source
		atlas.region = region
		combat_pose.texture = atlas
	var pivot = Vector2(pose.pivot[0], pose.pivot[1])
	combat_pose.scale = Vector2.ONE * float(pose.scale)
	combat_pose.position = ORIGIN + player * CELL - region.size * pivot * float(pose.scale)
	combat_pose.z_index = hero.z_index

func draw_potion_cue():
	if not potion_active:
		return
	var foot = ORIGIN + potion_position * CELL - Vector2(0, 4)
	var halo = Transform2D(0, Vector2(1, 0.5), 0, foot)
	potion_cue.draw_set_transform_matrix(halo)
	potion_cue.draw_circle(Vector2.ZERO, 20.0, Color(1.0, 0.47, 0.41, 0.24), true, -1, true)
	potion_cue.draw_set_transform_matrix(Transform2D.IDENTITY)

func spawn_vfx(id: String, at: Vector2, size: float = 76.0, duration: float = 0.36, rise: float = 14.0):
	if not is_instance_valid(vfx_layer):
		return
	var sprite = Sprite2D.new()
	var atlas = AtlasTexture.new()
	atlas.atlas = textures[id]
	atlas.region = rect(modules[id].rect)
	sprite.texture = atlas
	sprite.centered = true
	vfx_layer.add_child(sprite)
	var item = {"sprite": sprite, "pos": at, "size": size, "age": 0.0, "duration": duration, "rise": rise, "region_w": atlas.region.size.x}
	vfx_items.append(item)
	apply_vfx_frame(item)

func apply_vfx_frame(item: Dictionary):
	var p = clampf(item.age / item.duration, 0.0, 1.0)
	var scale_factor = (0.68 + 0.46 * smoothstep(0.0, 1.0, p)) * item.size / item.region_w
	var sprite: Sprite2D = item.sprite
	sprite.scale = Vector2.ONE * scale_factor
	sprite.position = ORIGIN + item.pos * CELL - Vector2(0, item.rise * p)
	sprite.modulate.a = 1.0 - smoothstep(0.35, 1.0, p)

func update_vfx(dt: float):
	for i in range(vfx_items.size() - 1, -1, -1):
		var item: Dictionary = vfx_items[i]
		item.age += dt
		if item.age >= item.duration:
			if is_instance_valid(item.sprite):
				item.sprite.queue_free()
			vfx_items.remove_at(i)
		else:
			apply_vfx_frame(item)

func clear_vfx():
	for item in vfx_items:
		if is_instance_valid(item.sprite):
			item.sprite.queue_free()
	vfx_items.clear()
	for p in popup_items:
		if is_instance_valid(p.label):
			p.label.queue_free()
	popup_items.clear()

func synth_wav(notes: Array, volume: float = 0.22) -> AudioStreamWAV:
	var rate = 22050
	var total = 0.0
	for n in notes:
		total = maxf(total, float(n[3]) + float(n[2]))
	var count = maxi(1, int(total * rate))
	var pcm = PackedByteArray()
	pcm.resize(count * 2)
	for i in range(count):
		var t = float(i) / rate
		var s = 0.0
		for n in notes:
			var f0 = float(n[0])
			var f1 = float(n[1])
			var dur = float(n[2])
			var delay = float(n[3])
			if t >= delay and t < delay + dur:
				var u = (t - delay) / maxf(0.001, dur)
				var freq = lerpf(f0, f1, u)
				var env = minf(1.0, u / 0.08) * (1.0 - u)
				s += sin(TAU * freq * (t - delay)) * env * volume
		var sample = clampi(int(s * 32767.0), -32767, 32767)
		pcm[i * 2] = sample & 0xFF
		pcm[i * 2 + 1] = (sample >> 8) & 0xFF
	var wav = AudioStreamWAV.new()
	wav.format = AudioStreamWAV.FORMAT_16_BITS
	wav.mix_rate = rate
	wav.data = pcm
	return wav

func setup_sfx():
	sfx_player = AudioStreamPlayer.new()
	add_child(sfx_player)
	if DisplayServer.get_name() == "headless":
		return
	sfx_streams["slash"] = synth_wav([[520, 210, 0.09, 0.0]])
	sfx_streams["hit"] = synth_wav([[210, 75, 0.11, 0.0], [460, 160, 0.08, 0.0]])
	sfx_streams["smash"] = synth_wav([[280, 95, 0.12, 0.0], [640, 240, 0.08, 0.02]])
	sfx_streams["gem"] = synth_wav([[988, 988, 0.08, 0.0], [1319, 1319, 0.15, 0.06]])
	sfx_streams["key"] = synth_wav([[880, 880, 0.08, 0.0], [1109, 1109, 0.08, 0.06], [1319, 1319, 0.16, 0.12]])
	sfx_streams["chest"] = synth_wav([[523, 523, 0.09, 0.0], [659, 659, 0.09, 0.08], [784, 784, 0.09, 0.16], [1047, 1047, 0.22, 0.24]])
	sfx_streams["heal"] = synth_wav([[784, 784, 0.08, 0.0], [988, 988, 0.08, 0.06], [1175, 1175, 0.09, 0.12], [1568, 1568, 0.18, 0.18]])
	sfx_streams["door"] = synth_wav([[140, 86, 0.16, 0.0]])
	sfx_streams["hurt"] = synth_wav([[240, 105, 0.16, 0.0]])
	sfx_streams["portal"] = synth_wav([[440, 880, 0.18, 0.0], [660, 1320, 0.20, 0.05]])
	sfx_streams["push"] = synth_wav([[130, 90, 0.09, 0.0]])
	sfx_streams["dash"] = synth_wav([[340, 150, 0.10, 0.0], [620, 240, 0.07, 0.02]])
	sfx_streams["talk"] = synth_wav([[587, 660, 0.07, 0.0], [784, 880, 0.09, 0.06]])
	sfx_streams["chargeReady"] = synth_wav([[1175, 1568, 0.11, 0.0], [1568, 2093, 0.13, 0.06]])
	sfx_streams["spin"] = synth_wav([[380, 920, 0.13, 0.0], [760, 310, 0.18, 0.06]])
	sfx_streams["fuse"] = synth_wav([[720, 480, 0.06, 0.0]])
	sfx_streams["boom"] = synth_wav([[130, 36, 0.30, 0.0], [92, 28, 0.34, 0.02]])
	sfx_streams["bow"] = synth_wav([[680, 1040, 0.06, 0.0], [420, 260, 0.08, 0.03]])
	sfx_streams["buy"] = synth_wav([[659, 659, 0.07, 0.0], [880, 880, 0.08, 0.06], [1319, 1319, 0.15, 0.12]])
	sfx_streams["crystal"] = synth_wav([[660, 990, 0.10, 0.0], [990, 1320, 0.13, 0.06]])
	sfx_streams["stairs"] = synth_wav([[440, 352, 0.09, 0.0], [330, 250, 0.13, 0.08]])
	sfx_streams["victory"] = synth_wav([[523, 523, 0.09, 0.0], [659, 659, 0.09, 0.09], [784, 784, 0.09, 0.18], [1047, 1047, 0.14, 0.27], [1319, 1319, 0.26, 0.38]])

func play_sfx(name: String):
	if verifying or DisplayServer.get_name() == "headless" or not sfx_streams.has(name) or not is_instance_valid(sfx_player):
		return
	sfx_player.stream = sfx_streams[name]
	sfx_player.play()

func spawn_popup(text: String, at: Vector2, color: Color):
	if not is_instance_valid(vfx_layer):
		return
	var lbl = Label.new()
	lbl.text = text
	lbl.modulate = color
	lbl.z_index = 9
	lbl.position = ORIGIN + at * CELL - Vector2(18, 12)
	vfx_layer.add_child(lbl)
	popup_items.append({"label": lbl, "base": lbl.position, "age": 0.0, "duration": 0.72})

func update_popups(dt: float):
	for i in range(popup_items.size() - 1, -1, -1):
		var p: Dictionary = popup_items[i]
		p.age += dt
		if p.age >= p.duration:
			if is_instance_valid(p.label):
				p.label.queue_free()
			popup_items.remove_at(i)
		elif is_instance_valid(p.label):
			var u = clampf(p.age / p.duration, 0.0, 1.0)
			p.label.position = p.base - Vector2(0, 26.0 * smoothstep(0.0, 1.0, u))
			p.label.modulate.a = 1.0 - smoothstep(0.45, 1.0, u)

func trigger_shake(mag: float, dur: float):
	if verifying:
		return
	shake_mag = maxf(shake_mag, mag)
	shake_duration = dur
	shake_time = dur

func update_shake(dt: float):
	if shake_time > 0.0:
		shake_time = maxf(0.0, shake_time - dt)
		var k = shake_time / maxf(0.001, shake_duration)
		var t = Time.get_ticks_msec() / 1000.0
		position = Vector2(sin(t * 95.0) * shake_mag * k, cos(t * 113.0) * shake_mag * 0.7 * k)
		if shake_time == 0.0:
			shake_mag = 0.0
			position = Vector2.ZERO

func setup_hud():
	hud_layer = Node2D.new()
	hud_layer.z_index = 10
	hud_layer.draw.connect(draw_hud_pill)
	add_child(hud_layer)
	hud_hearts.clear()
	for i in range(int(manifest.combat.hero_hp)):
		var heart = Sprite2D.new()
		heart.centered = true
		heart.position = Vector2(110 + i * 36, 25)
		hud_layer.add_child(heart)
		hud_hearts.append(heart)
	hud_key_icon = Sprite2D.new()
	hud_key_icon.centered = true
	var key_atlas = AtlasTexture.new()
	key_atlas.atlas = textures["quest_key"]
	key_atlas.region = rect(modules["quest_key"].rect)
	hud_key_icon.texture = key_atlas
	hud_key_icon.scale = Vector2.ONE * (22.0 / key_atlas.region.size.y)
	hud_key_icon.position = Vector2(104, 25)
	hud_layer.add_child(hud_key_icon)
	hud_key_label = Label.new()
	hud_key_label.text = "Key"
	hud_key_label.position = Vector2(124, 14)
	hud_key_label.modulate = Color("#ffe29c")
	hud_layer.add_child(hud_key_label)
	hud_gem_icon = Sprite2D.new()
	hud_gem_icon.centered = true
	var gem_atlas = AtlasTexture.new()
	gem_atlas.atlas = textures["loot_gem_green"]
	gem_atlas.region = rect(modules["loot_gem_green"].rect)
	hud_gem_icon.texture = gem_atlas
	hud_gem_icon.scale = Vector2.ONE * (22.0 / gem_atlas.region.size.y)
	hud_gem_icon.position = Vector2(798, 25)
	hud_layer.add_child(hud_gem_icon)
	hud_gem_label = Label.new()
	hud_gem_label.text = "00"
	hud_gem_label.position = Vector2(820, 14)
	hud_gem_label.modulate = Color("#ffe6a3")
	hud_layer.add_child(hud_gem_label)
	hud_bomb_icon = Sprite2D.new()
	hud_bomb_icon.centered = true
	var bomb_atlas = AtlasTexture.new()
	bomb_atlas.atlas = textures["item_bomb"]
	bomb_atlas.region = rect(modules["item_bomb"].rect)
	hud_bomb_icon.texture = bomb_atlas
	hud_bomb_icon.scale = Vector2.ONE * (22.0 / bomb_atlas.region.size.y)
	hud_bomb_icon.position = Vector2(702, 25)
	hud_layer.add_child(hud_bomb_icon)
	hud_bomb_label = Label.new()
	hud_bomb_label.text = "3"
	hud_bomb_label.position = Vector2(724, 14)
	hud_bomb_label.modulate = Color("#ffd5b0")
	hud_layer.add_child(hud_bomb_label)
	hud_arrow_icon = Sprite2D.new()
	hud_arrow_icon.centered = true
	var arr_atlas = AtlasTexture.new()
	arr_atlas.atlas = textures["item_arrow"]
	arr_atlas.region = rect(modules["item_arrow"].rect)
	hud_arrow_icon.texture = arr_atlas
	hud_arrow_icon.scale = Vector2.ONE * (22.0 / arr_atlas.region.size.y)
	hud_arrow_icon.position = Vector2(604, 25)
	hud_layer.add_child(hud_arrow_icon)
	hud_arrow_label = Label.new()
	hud_arrow_label.text = "5"
	hud_arrow_label.position = Vector2(626, 14)
	hud_arrow_label.modulate = Color("#ffe496")
	hud_layer.add_child(hud_arrow_label)
	hud_dialog_label = Label.new()
	hud_dialog_label.position = Vector2(154, 608)
	hud_dialog_label.modulate = Color("#f7eed8")
	hud_dialog_label.visible = false
	hud_layer.add_child(hud_dialog_label)
	hud_victory_label = Label.new()
	hud_victory_label.position = Vector2(276, 250)
	hud_victory_label.modulate = Color("#ffe27a")
	hud_victory_label.visible = false
	hud_layer.add_child(hud_victory_label)
	update_hud()

func draw_hud_pill():
	var show_hearts = layout == "arena" or layout == "puzzle"
	var show_key = layout != "arena" and layout != "puzzle" and quest_stage == QuestStage.HAS_KEY
	if show_hearts or show_key:
		var pill_rect = Rect2(82, 8, 128 if show_hearts else 98, 34)
		hud_layer.draw_rect(pill_rect, Color(15/255.0, 28/255.0, 36/255.0, 0.78), true)
		hud_layer.draw_rect(pill_rect, Color(230/255.0, 191/255.0, 112/255.0, 0.55), false, 1.5)
	var arr_pill = Rect2(582, 8, 86, 34)
	hud_layer.draw_rect(arr_pill, Color(15/255.0, 28/255.0, 36/255.0, 0.78), true)
	hud_layer.draw_rect(arr_pill, Color(230/255.0, 191/255.0, 112/255.0, 0.55), false, 1.5)
	var bomb_pill = Rect2(678, 8, 86, 34)
	hud_layer.draw_rect(bomb_pill, Color(15/255.0, 28/255.0, 36/255.0, 0.78), true)
	hud_layer.draw_rect(bomb_pill, Color(230/255.0, 191/255.0, 112/255.0, 0.55), false, 1.5)
	var gem_pill = Rect2(774, 8, 94, 34)
	hud_layer.draw_rect(gem_pill, Color(15/255.0, 28/255.0, 36/255.0, 0.78), true)
	hud_layer.draw_rect(gem_pill, Color(230/255.0, 191/255.0, 112/255.0, 0.55), false, 1.5)
	# Compact Dungeon Minimap in top-right corner (x = 924..1096, y = 44..186)
	var map_rect = Rect2(924, 44, 172, 142)
	hud_layer.draw_rect(map_rect, Color(15/255.0, 28/255.0, 36/255.0, 0.80), true)
	hud_layer.draw_rect(map_rect, Color(230/255.0, 191/255.0, 112/255.0, 0.55), false, 1.5)
	var rooms_map = [
		["elbow", Rect2(942, 62, 66, 44), Color(116/255.0, 176/255.0, 128/255.0, 0.26)],
		["hall", Rect2(942, 120, 66, 44), Color(222/255.0, 174/255.0, 102/255.0, 0.26)],
		["arena", Rect2(1024, 120, 54, 44), Color(208/255.0, 128/255.0, 136/255.0, 0.26)],
	]
	hud_layer.draw_line(Vector2(975, 106), Vector2(975, 120), Color("#ffd46c") if (door or hall_plate_activated) else Color(0.6, 0.7, 0.75, 0.35), 3.0)
	hud_layer.draw_line(Vector2(1008, 142), Vector2(1024, 142), Color("#5ad4ff") if quest_stage == QuestStage.COMPLETE else Color(0.6, 0.7, 0.75, 0.25), 2.5)
	for entry in rooms_map:
		var active = layout == entry[0]
		var r: Rect2 = entry[1]
		hud_layer.draw_rect(r, Color(1.0, 0.86, 0.51, 0.30) if active else entry[2], true)
		hud_layer.draw_rect(r, Color("#ffe082") if active else Color(0.9, 0.82, 0.65, 0.42), false, 2.0 if active else 1.2)
		if active:
			var dot = r.position + Vector2(4 + clampf(player.x / 12.0, 0.0, 1.0) * (r.size.x - 8), 4 + clampf(player.y / 8.0, 0.0, 1.0) * (r.size.y - 8))
			hud_layer.draw_circle(dot, 3.5, Color("#ffe878"))
	if not elder_dialog.is_empty():
		var dlg = Rect2(126, 584, 716, 102)
		hud_layer.draw_rect(dlg, Color(15/255.0, 28/255.0, 36/255.0, 0.90), true)
		hud_layer.draw_rect(dlg, Color(230/255.0, 191/255.0, 112/255.0, 0.75), false, 2.0)
	if layout == "arena" and arena_completed:
		var vic = Rect2(214, 226, 540, 96)
		hud_layer.draw_rect(vic, Color(15/255.0, 28/255.0, 36/255.0, 0.90), true)
		hud_layer.draw_rect(vic, Color(255/255.0, 226/255.0, 122/255.0, 0.85), false, 2.0)

func update_hud():
	if not is_instance_valid(hud_layer):
		return
	var show_hearts = layout == "arena" or layout == "puzzle"
	var show_key = layout != "arena" and layout != "puzzle" and quest_stage == QuestStage.HAS_KEY
	for i in range(hud_hearts.size()):
		var heart: Sprite2D = hud_hearts[i]
		heart.visible = show_hearts
		if show_hearts:
			var diff = float(hero_health) - float(i)
			var id = "hud_heart_full" if diff >= 1.0 else ("hud_heart_half" if diff >= 0.5 else "hud_heart_empty")
			if heart.texture == null or heart.texture.atlas != textures[id]:
				var atlas = AtlasTexture.new()
				atlas.atlas = textures[id]
				atlas.region = rect(modules[id].rect)
				heart.texture = atlas
				heart.scale = Vector2.ONE * (28.0 / atlas.region.size.x)
	hud_key_icon.visible = show_key
	hud_key_label.visible = show_key
	if is_instance_valid(hud_gem_label):
		hud_gem_label.text = "%02d" % gems
	if is_instance_valid(hud_bomb_label):
		hud_bomb_label.text = "%d" % bombs
	if is_instance_valid(hud_arrow_label):
		hud_arrow_label.text = "%d" % arrows
	if is_instance_valid(hud_dialog_label):
		hud_dialog_label.visible = not elder_dialog.is_empty()
		hud_dialog_label.text = "Dungeon Elder: %s  [E to close]" % elder_dialog
	if is_instance_valid(hud_victory_label):
		hud_victory_label.visible = layout == "arena" and arena_completed
		hud_victory_label.text = "DUNGEON CLEARED!  |  Gems: %d" % gems
	hud_layer.queue_redraw()

func rebuild_decor():
	if is_instance_valid(decor_layer):
		decor_layer.hide()
		decor_layer.queue_free()
	decor_layer = Node2D.new()
	decor_layer.z_index = 1
	add_child(decor_layer)
	var props: Array = manifest.get("decor", {}).get(layout, [])
	var glow_node = Node2D.new()
	glow_node.draw.connect(func():
		for prop in props:
			var region_size = rect(modules[prop.id].rect).size
			var w = float(prop.width)
			var h = w * region_size.y / region_size.x
			var center = ORIGIN + Vector2(float(prop.cell_x) * CELL, float(prop.wall_y))
			if prop.get("glow", false):
				var flame = center + Vector2(0, -h * 0.18)
				glow_node.draw_circle(flame, 36.0, Color(1.0, 0.65, 0.28, 0.09), true, -1, true)
				glow_node.draw_circle(flame, 24.0, Color(1.0, 0.78, 0.36, 0.15), true, -1, true)
				glow_node.draw_circle(flame, 13.0, Color(1.0, 0.88, 0.50, 0.20), true, -1, true)
			var xform = Transform2D(0, Vector2(1, h / maxf(w, 1.0)), 0, center + Vector2(2, 4))
			glow_node.draw_set_transform_matrix(xform)
			glow_node.draw_circle(Vector2.ZERO, w * 0.44, Color(26/255.0, 18/255.0, 12/255.0, 0.22), true, -1, true)
			glow_node.draw_set_transform_matrix(Transform2D.IDENTITY)
	)
	decor_layer.add_child(glow_node)
	for prop in props:
		var sprite = Sprite2D.new()
		var atlas = AtlasTexture.new()
		atlas.atlas = textures[prop.id]
		atlas.region = rect(modules[prop.id].rect)
		sprite.texture = atlas
		sprite.centered = true
		sprite.scale = Vector2.ONE * (float(prop.width) / atlas.region.size.x)
		sprite.position = ORIGIN + Vector2(float(prop.cell_x) * CELL, float(prop.wall_y))
		decor_layer.add_child(sprite)

func rebuild_room_props():
	if is_instance_valid(room_props_layer):
		room_props_layer.hide()
		room_props_layer.queue_free()
	room_props_layer = Node2D.new()
	add_child(room_props_layer)
	crystal_sprites.clear()
	for sw in manifest.get("mechanisms_v2", {}).get("crystal_switches", {}).get(layout, []):
		var cspr = Sprite2D.new()
		var catlas = AtlasTexture.new()
		catlas.atlas = textures["crystal_switch"]
		catlas.region = rect(modules["crystal_switch"].rect)
		cspr.texture = catlas
		cspr.centered = false
		var cw = float(sw.get("width", 50.0))
		var cscale = cw / catlas.region.size.x
		var ch = catlas.region.size.y * cscale
		var canchor = ORIGIN + Vector2(float(sw.x), float(sw.y)) * CELL
		cspr.scale = Vector2.ONE * cscale
		cspr.position = canchor - Vector2(cw * 0.5, ch)
		cspr.modulate = Color("#ff8a96") if crystal_state == "red" else Color.WHITE
		cspr.z_index = 1
		room_props_layer.add_child(cspr)
		crystal_sprites.append(cspr)
	var props: Array = manifest.get("room_props", {}).get(layout, [])
	for i in range(props.size()):
		if broken_props.has("%s:%d" % [layout, i]):
			continue
		var prop: Dictionary = props[i]
		var sprite = Sprite2D.new()
		var atlas = AtlasTexture.new()
		atlas.atlas = textures[prop.id]
		atlas.region = rect(modules[prop.id].rect)
		sprite.texture = atlas
		sprite.centered = false
		sprite.flip_h = bool(prop.get("flip", false))
		var w = float(prop.width)
		var scale_factor = w / atlas.region.size.x
		var h = atlas.region.size.y * scale_factor
		var anchor = ORIGIN + Vector2(float(prop.x), float(prop.y)) * CELL
		sprite.scale = Vector2.ONE * scale_factor
		sprite.position = anchor - Vector2(w * 0.5, h)
		sprite.z_index = 1 if float(prop.y) < 3.5 else 3
		room_props_layer.add_child(sprite)
		if prop.get("glow", false):
			var halo = Node2D.new()
			halo.z_index = sprite.z_index + 1
			var lamp_x = anchor.x + (-w * 0.24 if sprite.flip_h else w * 0.24)
			var lamp_y = anchor.y - h * 0.56
			halo.draw.connect(func():
				halo.draw_circle(Vector2(lamp_x, lamp_y), 32.0, Color(1.0, 0.72, 0.30, 0.14), true, -1, true)
				halo.draw_circle(Vector2(lamp_x, lamp_y), 16.0, Color(1.0, 0.88, 0.52, 0.20), true, -1, true)
			)
			room_props_layer.add_child(halo)

func draw_slime_cue():
	var foot = ORIGIN + enemy_position * CELL
	var shadow = Transform2D(0, Vector2(1, .42), 0, foot)
	slime_cue.draw_set_transform_matrix(shadow)
	slime_cue.draw_circle(Vector2.ZERO, 30, Color(.10,.12,.11,.32), true, -1, true)
	if enemy_windup > 0:
		slime_cue.draw_arc(Vector2.ZERO, 36, 0, TAU, 32, Color("#ffd46c"), 4, true)
	slime_cue.draw_set_transform_matrix(Transform2D.IDENTITY)
	for i in range(int(manifest.combat.enemy_hp)):
		slime_cue.draw_rect(Rect2(foot + Vector2(-15 + 11 * i, -64), Vector2(9,4)), Color("#a9e178") if i < enemy_health else Color("#584b4c"))

func draw_attack_cue():
	var settings: Dictionary = manifest.combat
	var elapsed: float = settings.attack_duration - attack_time
	if elapsed < settings.attack_impact or elapsed >= settings.attack_recover:
		return
	var center = ORIGIN + player * CELL
	var angle = attack_forward().angle()
	var half = acos(float(settings.attack_dot))
	var radius = float(settings.attack_range) * CELL
	var sector = PackedVector2Array([center])
	for step in range(25):
		sector.append(center + Vector2.from_angle(angle - half + 2.0 * half * step / 24.0) * radius)
	attack_cue.draw_colored_polygon(sector, Color(1, .76, .30, .17))
	attack_cue.draw_arc(center, radius, angle - half, angle + half, 24, Color(1, .88, .56, .85), 3, true)

func points(values) -> PackedVector2Array:
	var out = PackedVector2Array()
	for p in values:
		out.append(Vector2(p[0], p[1]))
	return out

func palette_color(id: String) -> Color:
	return Color.from_string(manifest.get("palette", {}).get(layout, {}).get(id, "#ffffff"), Color.WHITE)

func cap_polygon(polygon: PackedVector2Array, parent: Node2D):
	if polygon.size() < 3:
		return
	var shape = Polygon2D.new()
	shape.polygon = polygon
	shape.position = ORIGIN
	shape.texture = textures.wall_cap
	shape.modulate = palette_color("wall_cap")
	shape.texture_repeat = CanvasItem.TEXTURE_REPEAT_ENABLED
	shape.texture_filter = CanvasItem.TEXTURE_FILTER_LINEAR
	shape.antialiased = true
	var uv = PackedVector2Array()
	for p in polygon:
		uv.append(p / float(manifest.walls.texture_period) * textures.wall_cap.get_size())
	shape.uv = uv
	parent.add_child(shape)

func rect_polygon(r: Array, padding: float = 0) -> PackedVector2Array:
	return PackedVector2Array([Vector2(r[0]-padding,r[1]-padding),Vector2(r[0]+r[2]+padding,r[1]-padding),Vector2(r[0]+r[2]+padding,r[1]+r[3]+padding),Vector2(r[0]-padding,r[1]+r[3]+padding)])

func cap_parts(region: PackedVector2Array, excluded: Array = []) -> Array:
	var geometry = manifest.walls.layouts[layout]
	var result: Array = []
	for outer in geometry.cap_outer_contours:
		var parts: Array = Geometry2D.intersect_polygons(points(outer), region)
		var holes = excluded.duplicate()
		for hole in geometry.cap_hole_contours:
			holes.append(points(hole))
		for hole in holes:
			var next: Array = []
			for part in parts:
				next.append_array(Geometry2D.clip_polygons(part, hole))
			parts = next
		result.append_array(parts)
	return result

func add_face(q: Dictionary, parent: Node2D, clip_region = null):
	var m = q.transform
	var mapping = Transform2D(Vector2(m[0],m[1]),Vector2(m[2],m[3]),Vector2(m[4],m[5]))
	var polygon = PackedVector2Array([mapping*Vector2.ZERO,mapping*Vector2.RIGHT,mapping*Vector2.ONE,mapping*Vector2.DOWN])
	var opening = points(manifest.walls.gate.opening.contour)
	opening[0].y += 2
	opening[opening.size()-1].y += 2
	var pieces: Array = Geometry2D.clip_polygons(polygon, opening)
	if clip_region != null:
		var clipped: Array = []
		for part in pieces:
			clipped.append_array(Geometry2D.intersect_polygons(part, clip_region))
		pieces = clipped
	var inverse = mapping.affine_inverse()
	for part in pieces:
		if part.size() < 3:
			continue
		var shape = Polygon2D.new()
		shape.position = ORIGIN
		shape.polygon = part
		shape.texture = textures[q.asset]
		shape.modulate = palette_color(q.asset)
		# Adjacent material bands share exact edges; avoid internal AA seam lines.
		shape.antialiased = false
		var uv = PackedVector2Array()
		for v in part:
			uv.append(Vector2(q.src[0],q.src[1]) + (inverse*v)*Vector2(q.src[2],q.src[3]))
		shape.uv = uv
		parent.add_child(shape)
		var face_x = minf(float(m[4]), float(m[4]) + float(m[0]))
		var face_w = absf(float(m[0]))
		var face_top = float(m[5])
		var face_h = absf(float(m[3]))
		if face_w > 2.0 and face_h > 24.0:
			for band in Geometry2D.intersect_polygons(part, rect_polygon([face_x, face_top, face_w, 22.0])):
				if band.size() < 3:
					continue
				var top_shade = Polygon2D.new()
				top_shade.position = ORIGIN
				top_shade.polygon = band
				var top_cols = PackedColorArray()
				for v in band:
					var ty = clampf((v.y - face_top) / 22.0, 0.0, 1.0)
					top_cols.append(Color(26/255.0, 20/255.0, 18/255.0, 0.44 * (1.0 - ty)))
				top_shade.vertex_colors = top_cols
				parent.add_child(top_shade)
			for band in Geometry2D.intersect_polygons(part, rect_polygon([face_x, face_top + face_h - 12.0, face_w, 12.0])):
				if band.size() < 3:
					continue
				var bot_shade = Polygon2D.new()
				bot_shade.position = ORIGIN
				bot_shade.polygon = band
				var bot_cols = PackedColorArray()
				for v in band:
					var by = clampf((face_top + face_h - v.y) / 12.0, 0.0, 1.0)
					bot_cols.append(Color(26/255.0, 18/255.0, 12/255.0, 0.26 * (1.0 - by)))
				bot_shade.vertex_colors = bot_cols
				parent.add_child(bot_shade)

func add_portal_shadow(parent: Node2D):
	var shape = Polygon2D.new()
	shape.position = ORIGIN
	shape.polygon = points(manifest.walls.gate.opening.contour)
	var colors = PackedColorArray()
	var r = manifest.walls.gate.opening.rect
	for p in shape.polygon:
		colors.append(Color(44/255.0,36/255.0,28/255.0,.48*(1-(p.y-r[1])/r[3])))
	shape.vertex_colors = colors
	shape.antialiased = true
	parent.add_child(shape)

func wall_group(depth: int) -> CanvasGroup:
	var group = CanvasGroup.new()
	var shader = ShaderMaterial.new()
	shader.shader = WALL_FADE_SHADER
	group.material = shader
	group.z_index = depth
	add_child(group)
	return group

func rebuild_wall_layers():
	for layer in [cap_background,cap_front,north_occluder]:
		if is_instance_valid(layer):
			layer.hide()
			layer.queue_free()
	cap_background = Node2D.new()
	add_child(cap_background)
	cap_front = Node2D.new()
	foreground.add_child(cap_front)
	north_occluder = wall_group(6)
	north_occluder.visible = player.y < 0
	north_occluder.material.set_shader_parameter("fade_strength", 1.0)
	var geometry = manifest.walls.layouts[layout]
	var north_rect = rect_polygon(manifest.walls.gate.occlusion_rect)
	add_portal_shadow(cap_background)
	for q in geometry.faces:
		add_face(q, cap_front if q.foreground else cap_background)
		if not q.foreground:
			add_face(q, north_occluder, north_rect)
	var bounds = geometry.bounds
	var foreground_regions: Array = []
	for r in geometry.foreground_rects:
		foreground_regions.append(rect_polygon(r))
	# Closed caps have an interior hole. Small overlapping tiles keep that hole
	# empty while retaining smooth exterior edges and continuous texture phase.
	for y in range(int(floor(bounds[1]/64.0))*64,int(bounds[1]+bounds[3])+64,64):
		for x in range(int(floor(bounds[0]/64.0))*64,int(bounds[0]+bounds[2])+64,64):
			for part in cap_parts(rect_polygon([x,y,64,64],1), foreground_regions):
				cap_polygon(part, cap_background)
	for region in foreground_regions:
		for part in cap_parts(region):
			cap_polygon(part, cap_front)
	for ending in geometry.cutaway_ends:
		cap_polygon(points(ending), cap_background)
	for part in cap_parts(north_rect):
		cap_polygon(part, north_occluder)
	var back_bevel = Node2D.new()
	back_bevel.draw.connect(func(): draw_bevels(back_bevel, false))
	cap_background.add_child(back_bevel)
	var front_bevel = Node2D.new()
	front_bevel.draw.connect(func(): draw_bevels(front_bevel, true))
	cap_front.add_child(front_bevel)
	rebuild_decor()
	rebuild_room_props()
	rebuild_bats()
	update_wall_fade()

func draw_portal_rim(target: Node2D):
	var path = points(manifest.walls.gate.opening.contour)
	for i in range(path.size()):
		path[i] += ORIGIN
	target.draw_polyline(path,Color(65/255.0,49/255.0,31/255.0,.30),3,true)
	for i in range(path.size()):
		path[i] -= Vector2(.5,.5)
	target.draw_polyline(path,Color(1,239/255.0,199/255.0,.45),1,true)

func draw_bevels(target: Node2D, front: bool):
	for line in manifest.walls.layouts[layout].outlines:
		if line.foreground == front:
			var path = points(line.points)
			for i in range(path.size()):
				path[i] += ORIGIN
			target.draw_polyline(path, Color(44/255.0,38/255.0,36/255.0,.42), 2.4, true)
			for i in range(path.size()):
				path[i] -= Vector2(.6,.6)
			target.draw_polyline(path, Color(1.0,248/255.0,228/255.0,.58), 1.2, true)

func draw_soft_oval(target: Node2D, center: Vector2, rx: float, ry: float, alpha: float):
	var xform = Transform2D(0, Vector2(1.0, ry / maxf(rx, 1.0)), 0, center)
	target.draw_set_transform_matrix(xform)
	target.draw_circle(Vector2.ZERO, rx, Color(26/255.0, 18/255.0, 12/255.0, alpha * 0.45), true, -1, true)
	target.draw_circle(Vector2.ZERO, rx * 0.65, Color(26/255.0, 18/255.0, 12/255.0, alpha * 0.55), true, -1, true)
	target.draw_set_transform_matrix(Transform2D.IDENTITY)

func draw_contact_shadows():
	if manifest.is_empty():
		return
	if plate_sprite.visible:
		shadow_layer.draw_rect(Rect2(plate_sprite.position + Vector2(2, 3), Vector2(60, 42.8)), Color(26/255.0, 18/255.0, 12/255.0, 0.28))
	var props_list: Array = manifest.get("room_props", {}).get(layout, [])
	for i in range(props_list.size()):
		if broken_props.has("%s:%d" % [layout, i]):
			continue
		var prop: Dictionary = props_list[i]
		var anchor = ORIGIN + Vector2(float(prop.x), float(prop.y)) * CELL
		var w = float(prop.width)
		if prop.get("glow", false):
			var gx = Transform2D(0, Vector2(1.0, 0.58), 0, anchor - Vector2(0, 6))
			shadow_layer.draw_set_transform_matrix(gx)
			shadow_layer.draw_circle(Vector2.ZERO, 66.0, Color(1.0, 0.72, 0.32, 0.12), true, -1, true)
			shadow_layer.draw_circle(Vector2.ZERO, 36.0, Color(1.0, 0.84, 0.46, 0.16), true, -1, true)
			shadow_layer.draw_set_transform_matrix(Transform2D.IDENTITY)
		draw_soft_oval(shadow_layer, anchor - Vector2(0, 3), w * 0.48, maxf(8.0, w * 0.19), 0.34)
	draw_soft_oval(shadow_layer, ORIGIN + player * CELL - Vector2(0, 2), 20.0, 9.0, 0.34)
	if elder_sprite.visible:
		draw_soft_oval(shadow_layer, ORIGIN + elder_position() * CELL - Vector2(0, 2), 24.0, 9.0, 0.36)
	if crate_sprite.visible:
		draw_soft_oval(shadow_layer, crate_sprite.position + Vector2(32, 68), 31.0, 11.0, 0.38)
	if chest_sprite.visible:
		var chest_anchor = ORIGIN + quest_position("chest_pos") * CELL
		if quest_stage == QuestStage.COMPLETE:
			var cg = Transform2D(0, Vector2(1.0, 0.62), 0, chest_anchor - Vector2(0, 10))
			shadow_layer.draw_set_transform_matrix(cg)
			shadow_layer.draw_circle(Vector2.ZERO, 56.0, Color(1.0, 0.82, 0.36, 0.14), true, -1, true)
			shadow_layer.draw_set_transform_matrix(Transform2D.IDENTITY)
		draw_soft_oval(shadow_layer, chest_anchor - Vector2(0, 3), 28.0, 10.0, 0.36)
	if key_sprite.visible:
		var key_anchor = ORIGIN + quest_position("key_pos") * CELL
		var kg = Transform2D(0, Vector2(1.0, 0.62), 0, key_anchor - Vector2(0, 8))
		shadow_layer.draw_set_transform_matrix(kg)
		shadow_layer.draw_circle(Vector2.ZERO, 34.0, Color(1.0, 0.84, 0.38, 0.13), true, -1, true)
		shadow_layer.draw_set_transform_matrix(Transform2D.IDENTITY)
		draw_soft_oval(shadow_layer, key_anchor - Vector2(0, 2), 16.0, 7.0, 0.30)
	if arena_portal_sprite.visible:
		var p = combat_point("arena_portal" if layout == "arena" else "hall_portal")
		var pa = ORIGIN + p * CELL
		var pg = Transform2D(0, Vector2(1.0, 0.60), 0, pa - Vector2(0, 12))
		shadow_layer.draw_set_transform_matrix(pg)
		shadow_layer.draw_circle(Vector2.ZERO, 68.0, Color(0.28, 0.76, 1.0, 0.16), true, -1, true)
		shadow_layer.draw_circle(Vector2.ZERO, 38.0, Color(0.45, 0.88, 1.0, 0.20), true, -1, true)
		shadow_layer.draw_set_transform_matrix(Transform2D.IDENTITY)
		draw_soft_oval(shadow_layer, pa - Vector2(0, 6), 38.0, 14.0, 0.24)

func draw_gradient_rect(r: Rect2, c0: Color, c1: Color, vertical: bool):
	var pts = PackedVector2Array([
		r.position,
		Vector2(r.end.x, r.position.y),
		r.end,
		Vector2(r.position.x, r.end.y),
	])
	var cols = PackedColorArray([c0, c0, c1, c1] if vertical else [c0, c1, c1, c0])
	draw_primitive(pts, cols, PackedVector2Array())

func _draw():
	if manifest.is_empty():
		return
	var texture: Texture2D = textures.floor
	var tile = texture.get_size() / 6.0
	var tint = palette_color("floor")
	for y in range(8):
		for x in range(12):
			if room(x, y):
				draw_texture_rect_region(texture, Rect2(ORIGIN + Vector2(x, y) * CELL, Vector2.ONE * CELL), Rect2(Vector2(x % 6, y % 6) * tile, tile), tint)
	if door:
		draw_texture_rect_region(texture, Rect2(ORIGIN + Vector2(manifest.walls.gate.passage,-1)*CELL, Vector2.ONE*CELL), Rect2(Vector2(0,5)*tile,tile), tint)
	# Sculpted royal floor rugs & recessed stone drainage grates
	for prop in manifest.get("floor_props", {}).get(layout, []):
		var src: Rect2 = rect(modules[prop.id].rect)
		var w = float(prop.width)
		var h = w * src.size.y / src.size.x
		var pos = ORIGIN + Vector2(float(prop.x) * CELL - w * 0.5, float(prop.y) * CELL - h * 0.5)
		if prop.id == "floor_rug":
			draw_rect(Rect2(pos + Vector2(4, 8), Vector2(w - 6, h - 12)), Color(28/255.0, 18/255.0, 10/255.0, 0.22))
		draw_texture_rect_region(textures[prop.id], Rect2(pos, Vector2(w, h)), src)
	# P0 Descending Dungeon Stairs, Retractable Floor Spikes & Crystal Barrier Blocks
	for st in manifest.get("mechanisms_v2", {}).get("stairs", {}).get(layout, []):
		var st_src: Rect2 = rect(modules["stairs_down"].rect)
		var st_w = float(st.get("width", 62.0))
		var st_h = st_w * st_src.size.y / st_src.size.x
		draw_texture_rect_region(textures["stairs_down"], Rect2(ORIGIN + Vector2(float(st.x) * CELL - st_w * 0.5, float(st.y) * CELL - st_h * 0.5), Vector2(st_w, st_h)), st_src)
	var now_sec = Time.get_ticks_msec() / 1000.0
	for sp in manifest.get("mechanisms_v2", {}).get("spike_traps", {}).get(layout, []):
		var sp_src: Rect2 = rect(modules["floor_spikes"].rect)
		var sp_w = float(sp.get("width", 58.0))
		var sp_h = sp_w * sp_src.size.y / sp_src.size.x
		var sp_pos = ORIGIN + Vector2(float(sp.x) * CELL - sp_w * 0.5, float(sp.y) * CELL - sp_h * 0.5)
		if fmod(now_sec, float(sp.get("period", 2.4))) < float(sp.get("active_window", 1.1)):
			draw_texture_rect_region(textures["floor_spikes"], Rect2(sp_pos, Vector2(sp_w, sp_h)), sp_src)
		else:
			var pl_src: Rect2 = rect(modules["plate"].rect)
			draw_texture_rect_region(textures["plate"], Rect2(sp_pos + Vector2(2, 6), Vector2(sp_w - 4, sp_h - 12)), pl_src, Color(1, 1, 1, 0.68))
	for sw in manifest.get("mechanisms_v2", {}).get("crystal_switches", {}).get(layout, []):
		for b in sw.get("barriers", []):
			var raised = String(b.color) == crystal_state
			var bpos = ORIGIN + Vector2(float(b.x) * CELL - 24.0, float(b.y) * CELL - 24.0)
			var col = Color(42/255.0, 132/255.0, 232/255.0, 0.92 if raised else 0.22) if String(b.color) == "blue" else Color(226/255.0, 74/255.0, 94/255.0, 0.92 if raised else 0.22)
			draw_rect(Rect2(bpos, Vector2(48, 48)), col)
			draw_rect(Rect2(bpos + Vector2(4, 4), Vector2(40, 10 if raised else 4)), Color(1, 1, 1, 0.32 if raised else 0.10))
	# Wall-base ambient occlusion & warm torchlight pools aligned to the 20px wall half-thickness
	var half = float(manifest.walls.thickness) * 0.5
	var ao_dark = Color(32/255.0, 20/255.0, 12/255.0, 0.44)
	var ao_side = Color(32/255.0, 20/255.0, 12/255.0, 0.34)
	var ao_clear = Color(32/255.0, 20/255.0, 12/255.0, 0.0)
	if door:
		var gx0 = float(manifest.walls.gate.opening.rect[0])
		var gx1 = gx0 + float(manifest.walls.gate.opening.rect[2])
		draw_gradient_rect(Rect2(ORIGIN + Vector2(half, half), Vector2(gx0 - half, 34)), ao_dark, ao_clear, true)
		draw_gradient_rect(Rect2(ORIGIN + Vector2(gx1, half), Vector2(12 * CELL - half - gx1, 34)), ao_dark, ao_clear, true)
	else:
		draw_gradient_rect(Rect2(ORIGIN + Vector2(half, half), Vector2(12 * CELL - 2 * half, 34)), ao_dark, ao_clear, true)
	draw_gradient_rect(Rect2(ORIGIN + Vector2(half, half), Vector2(24, 8 * CELL - half)), ao_side, ao_clear, false)
	if layout == "elbow":
		draw_gradient_rect(Rect2(ORIGIN + Vector2(12 * CELL - half - 24, half), Vector2(24, 4 * CELL - half)), ao_clear, ao_side, false)
		draw_gradient_rect(Rect2(ORIGIN + Vector2(6 * CELL - half - 24, 4 * CELL), Vector2(24, 4 * CELL)), ao_clear, ao_side, false)
		draw_gradient_rect(Rect2(ORIGIN + Vector2(6 * CELL + half, 4 * CELL - 14), Vector2(6 * CELL - 2 * half, 14)), ao_clear, Color(32/255.0, 20/255.0, 12/255.0, 0.22), true)
	else:
		draw_gradient_rect(Rect2(ORIGIN + Vector2(12 * CELL - half - 24, half), Vector2(24, 8 * CELL - half)), ao_clear, ao_side, false)
	if layout == "puzzle":
		var open_start = float(manifest.walls.puzzle_open_rows[0])
		var open_end = float(manifest.walls.puzzle_open_rows[1])
		var wx = 8 * CELL
		draw_gradient_rect(Rect2(ORIGIN + Vector2(wx - half - 22, half), Vector2(22, open_start * CELL - half)), ao_clear, ao_side, false)
		draw_gradient_rect(Rect2(ORIGIN + Vector2(wx + half, half), Vector2(22, open_start * CELL - half)), ao_side, ao_clear, false)
		draw_gradient_rect(Rect2(ORIGIN + Vector2(wx - half - 22, open_end * CELL), Vector2(22, (8 - open_end) * CELL)), ao_clear, ao_side, false)
		draw_gradient_rect(Rect2(ORIGIN + Vector2(wx + half, open_end * CELL), Vector2(22, (8 - open_end) * CELL)), ao_side, ao_clear, false)
		draw_gradient_rect(Rect2(ORIGIN + Vector2(wx - half, open_start * CELL), Vector2(2 * half, 26)), ao_dark, ao_clear, true)
	var bottom_w = (6 * CELL if layout == "elbow" else 12 * CELL) - 2 * half
	draw_gradient_rect(Rect2(ORIGIN + Vector2(half, 8 * CELL - 14), Vector2(bottom_w, 14)), ao_clear, Color(26/255.0, 18/255.0, 12/255.0, 0.20), true)
	for prop in manifest.get("decor", {}).get(layout, []):
		if prop.get("glow", false):
			var pool = ORIGIN + Vector2(float(prop.cell_x) * CELL, 58.0)
			var xform = Transform2D(0, Vector2(1.0, 0.60), 0, pool)
			draw_set_transform_matrix(xform)
			draw_circle(Vector2.ZERO, 92.0, Color(1.0, 0.72, 0.34, 0.10), true, -1, true)
			draw_circle(Vector2.ZERO, 54.0, Color(1.0, 0.82, 0.44, 0.14), true, -1, true)
			draw_set_transform_matrix(Transform2D.IDENTITY)
	for lip in manifest.walls.layouts[layout].cutaway_lips:
		var edge = ORIGIN + Vector2(lip[0], lip[1])
		var width: float = lip[2] - lip[0]
		draw_rect(Rect2(edge, Vector2(width, 5)), Color(20/255.0,24/255.0,28/255.0,.76))
		draw_rect(Rect2(edge - Vector2(0, 2), Vector2(width, 2)), Color(244/255.0,210/255.0,148/255.0,.62))

func wait_push():
	while not push_data.is_empty():
		await get_tree().process_frame

func capture(name: String):
	if DisplayServer.get_name() != "headless":
		await RenderingServer.frame_post_draw
		get_viewport().get_texture().get_image().save_png("res://Validation/" + name + ".png")

func run_validation():
	var checks: Array = []
	assert(manifest.walls.gate.height == manifest.walls.height + manifest.walls.thickness)
	assert(manifest.walls.height >= 104 and manifest.walls.gate.integrated)
	assert(is_equal_approx(gate_sprite.position.y, ORIGIN.y + manifest.walls.gate.opening.leaf_rect[1]))
	assert(manifest.walls.corner_radius >= 8)
	checks.append("Tall 168px closed enclosure; carved doorway, continuous cap and shared masonry")
	for x in [5.5,7.5]:
		player = Vector2(x,1.5)
		move_by(Vector2(0,-1))
		assert(is_equal_approx(player.y,.5))
		move_by(Vector2(0,-1))
		assert(is_equal_approx(player.y,.5))
	checks.append("Former detached jamb cells are free floor; the continuous north wall still blocks exits")
	for entry in manifest.assets:
		assert(textures[entry.id].get_size() == Vector2(entry.native_size[0], entry.native_size[1]))
	for d in DIRECTIONS:
		for state in ["walk", "idle", "push"]:
			var data = clip(state, d)
			assert(hero.sprite_frames.get_frame_count(state + "_" + d) == data.frames.size())
			for i in range(data.frames.size()):
				var atlas: AtlasTexture = hero.sprite_frames.get_frame_texture(state + "_" + d, i)
				assert(atlas.region == rect(data.frames[i].rect))
				assert(atlas.atlas.get_size() == Vector2(data.native_size[0], data.native_size[1]))
		set_motion({"east":Vector2.RIGHT,"west":Vector2.LEFT,"north":Vector2.UP,"south":Vector2.DOWN}[d])
		var before = hero.frame
		await get_tree().create_timer(.16).timeout
		assert(hero.frame != before and hero.is_playing())
		set_motion(Vector2.ZERO)
		assert(hero.animation == "idle_" + d and not hero.is_playing())
	checks.append("%d native module textures, plus 44 calibrated AtlasTexture movement frames" % modules.size())
	player = Vector2(.01, 2.5)
	move_by(Vector2(-.1, 0))
	assert(is_equal_approx(player.x, .01) and not hero.is_playing())
	for row in [["east",Vector2(4.5,4.5),Vector2i(6,4)],["west",Vector2(6.5,4.5),Vector2i(4,4)],["north",Vector2(5.5,5.8),Vector2i(5,3)],["south",Vector2(5.5,3.5),Vector2i(5,5)]]:
		set_layout("hall")
		player = row[1]
		assert(push_crate())
		assert(not push_crate())
		while push_state().get("phase", "") != "push":
			await get_tree().process_frame
		await get_tree().create_timer(.1).timeout
		assert(hero.animation == "push_" + row[0])
		await capture("contact-" + row[0])
		await wait_push()
		assert(crate == row[2] and hero.animation == "idle_" + row[0])
		assert(push_crate())
		await wait_push()
		assert(direction == row[0])
	checks.append("Four-direction approach/contact/effort/release; repeat push rejection; continued south pushing without tile trapping")
	set_layout("hall")
	player = Vector2(5.5,3.5)
	for i in range(3):
		assert(push_crate())
		await wait_push()
	player = Vector2(4.5,7.5)
	assert(not push_crate() and crate == Vector2i(5,7))
	checks.append("Auto-approach cannot carry the character outside the south wall")
	set_layout("hall")
	player = Vector2(4.5,4.5)
	assert(push_crate())
	await wait_push()
	assert(push_crate())
	await wait_push()
	assert(pressed and door and plate_sprite.texture.atlas == textures.plate_pressed)
	assert(push_crate())
	await wait_push()
	assert(not pressed and not door and plate_sprite.texture.atlas == textures.plate)
	checks.append("Pressure plate press/release and gate transitions")
	for value in ["hall", "elbow", "puzzle"]:
		set_layout(value)
		assert(manifest.walls.layouts[value].cap_contours.size() > 0)
		if value == "puzzle":
			player = Vector2(7.5,3.5)
			move_by(Vector2(1,0))
			assert(is_equal_approx(player.x,8.5))
			player = Vector2(2.5,5.5)
		await get_tree().process_frame
		await capture("walls-" + value)
	checks.append("Three layouts use the same unioned wall-cap geometry as Canvas")
	set_layout("hall")
	await capture("engine")
	await validate_wall_fade()
	checks.append("Wall fade follows the hero, stays local, and leaves collision intact")
	await validate_room_link()
	checks.append("North gate travels both ways and preserves each room's crate and gate state")
	await validate_treasure_quest()
	checks.append("Hall crate opens the gallery, key is collected once, and chest opens only after return")
	checks.append("South foreground is hidden while the floor edge still blocks the hero")
	checks.append("Chest unlocks arena travel, windup causes hurt, one hit per swing, defeated slime opens the north exit")
	await validate_directional_combat()
	checks.append("Four attack and hurt directions use independent atlas frames and anchored feet; locked hit sectors reject the opposite side and targets beyond reach")
	await validate_breakables_and_loot()
	checks.append("Sword swings in exploration rooms smash breakable barrels/bushes into bouncing gems, auto-collect increments HUD counter, and reset restores props")
	await validate_elder_and_dash()
	checks.append("Hall Dungeon Elder dialogue toggles on interact, Shift dash triggers cooldown and dust burst, and top-right minimap tracks rooms")
	await validate_spin_and_bombs()
	checks.append("360-degree Charge Spin Attack smashes nearby barrels/slime, and B Dungeon Bombs detonate bombable corner boulders into gold coins")
	await validate_arrows_bats_and_shop()
	checks.append("F ranged arrows snipe cave bats for sapphire gems, and Hall Elder shop exchanges 5 gems for extra bombs or arrows")
	await validate_p0_mechanisms()
	checks.append("P0 Crystal Switch toggles Blue/Red barrier blocks, Floor Spikes render with Half-Heart HUD support, and Elbow Descending Stairs lead to Arena")
	checks.append("North-wall torches/banners, directional slash and impact VFX, native heart HUD, and slime red-potion drop/heal verified")
	checks.append("The cutaway retains rounded side wall ends and a low floor lip")
	if DisplayServer.get_name() != "headless":
		checks.append("Rendered floors use distinct hall and elbow palettes")
	var report = {"status":"passed","engine":Engine.get_version_info().string,"display_server":DisplayServer.get_name(),"checks":checks,"limits":["Art still requires user visual acceptance","Unity Editor not validated","Floor is not a complete autotile set"]}
	FileAccess.open("res://Validation/report.json", FileAccess.WRITE).store_string(JSON.stringify(report,"\t") + "\n")
	print(JSON.stringify(report))
	get_tree().quit()

func validate_wall_fade():
	# Capture opaque and nearby views at the same wall locations.
	foreground.show()
	var opaque: Image
	if DisplayServer.get_name() != "headless":
		await RenderingServer.frame_post_draw
		opaque = get_viewport().get_texture().get_image()
	player = Vector2(4.5, 7.5)
	set_motion(Vector2.ZERO)
	assert(is_equal_approx(foreground.material.get_shader_parameter("fade_strength"), 1.0))
	assert(foreground.material.get_shader_parameter("fade_center") == Vector2(388, 626))
	assert(blocked(player + Vector2.DOWN))
	if opaque != null:
		await RenderingServer.frame_post_draw
		var faded = get_viewport().get_texture().get_image()
		faded.save_png("res://Validation/wall-fade.png")
		# Transparent cap reveals the warm room floor; the facade below it reveals the dark surround.
		assert(faded.get_pixel(433, 590).r > opaque.get_pixel(433, 590).r + 0.08)
		assert(faded.get_pixel(413, 719).r < opaque.get_pixel(413, 719).r - 0.05)
		assert(faded.get_pixel(660, 590).is_equal_approx(opaque.get_pixel(660, 590)))
	player = Vector2(4.5, 5.5)
	set_motion(Vector2.ZERO)
	assert(is_zero_approx(foreground.material.get_shader_parameter("fade_strength")))
	foreground.hide()

func validate_room_link():
	set_layout("hall")
	var gate_center = manifest.walls.gate.passage + 0.5
	player = Vector2(gate_center, 0.05)
	move_by(Vector2.UP * 0.12)
	assert(layout == "hall" and is_equal_approx(player.y, 0.05))
	player = Vector2(4.5, 4.5)
	assert(push_crate())
	await wait_push()
	assert(push_crate())
	await wait_push()
	assert(pressed and door)
	await capture("linked-hall")
	var hall_floor: Color
	if DisplayServer.get_name() != "headless":
		hall_floor = get_viewport().get_texture().get_image().get_pixel(260, 330)

	player = Vector2(gate_center, -0.72)
	move_by(Vector2.UP * 0.12)
	assert(layout == "elbow" and door and not pressed and direction == "south")
	assert(player.is_equal_approx(Vector2(gate_center, 0.58)))
	await capture("linked-elbow")
	if DisplayServer.get_name() != "headless":
		var elbow_floor = get_viewport().get_texture().get_image().get_pixel(260, 330)
		assert(hall_floor.r > elbow_floor.r + 0.06 and elbow_floor.g > hall_floor.g + 0.06)

	# Continuing to hold north must not immediately take the return passage.
	for i in range(15):
		move_by(Vector2.UP * 0.12)
	assert(layout == "elbow" and is_equal_approx(player.y, 0.58))
	move_by(Vector2.ZERO)
	for i in range(12):
		move_by(Vector2.UP * 0.12)
	assert(layout == "hall" and crate == plate and pressed and door)
	move_by(Vector2.ZERO)
	player = Vector2(gate_center, -0.72)
	move_by(Vector2.UP * 0.12)
	assert(layout == "elbow")

	# The return route stays open when the elbow's independent puzzle changes.
	player = Vector2(2.5, 4.5)
	assert(push_crate())
	await wait_push()
	assert(pressed and door)
	assert(push_crate())
	await wait_push()
	assert(crate == Vector2i(5, 4) and not pressed and door)
	move_by(Vector2.ZERO)
	player = Vector2(gate_center, -0.72)
	move_by(Vector2.UP * 0.12)
	assert(layout == "hall" and crate == Vector2i(7, 4) and door)
	move_by(Vector2.ZERO)
	player = Vector2(gate_center, -0.72)
	move_by(Vector2.UP * 0.12)
	assert(layout == "elbow" and crate == Vector2i(5, 4) and door)
	set_layout("elbow")
	assert(crate == Vector2i(3, 4) and not door and room_states.is_empty())

func validate_treasure_quest():
	set_layout("elbow")
	player = quest_position("key_pos")
	move_by(Vector2.ZERO)
	assert(quest_stage == QuestStage.FIND_KEY and not key_sprite.visible)

	set_layout("hall")
	assert(not foreground.visible and chest_sprite.visible)
	player = Vector2(4.5, 7.75)
	move_by(Vector2.DOWN * 0.35)
	assert(is_equal_approx(player.y, 7.75))
	if DisplayServer.get_name() != "headless":
		await RenderingServer.frame_post_draw
		var frame_image = get_viewport().get_texture().get_image()
		assert(frame_image.get_pixel(660, 719).is_equal_approx(frame_image.get_pixel(660, 745)))
		assert(not frame_image.get_pixel(660, 695).is_equal_approx(frame_image.get_pixel(660, 719)))
		assert(not frame_image.get_pixel(92, 650).is_equal_approx(frame_image.get_pixel(75, 650)))

	player = quest_position("chest_pos") + Vector2.DOWN * 0.7
	interact()
	assert(quest_stage == QuestStage.FIND_KEY and chest_sprite.texture.atlas == textures.chest_closed)
	player = Vector2(4.5, 4.5)
	interact()
	assert(not push_data.is_empty())
	await wait_push()
	interact()
	assert(not push_data.is_empty())
	await wait_push()
	assert(door and pressed and hall_plate_activated)

	var gate_x = manifest.walls.gate.passage + 0.5
	player = Vector2(gate_x, -0.72)
	move_by(Vector2.UP * 0.12)
	assert(layout == "elbow" and key_sprite.visible and not chest_sprite.visible)
	await capture("quest-key")
	player = quest_position("key_pos") + Vector2.LEFT * 0.65
	move_by(Vector2.RIGHT * 0.2)
	assert(quest_stage == QuestStage.HAS_KEY and not key_sprite.visible)

	player = Vector2(gate_x, -0.72)
	move_by(Vector2.UP * 0.12)
	assert(layout == "hall" and quest_stage == QuestStage.HAS_KEY and crate == plate)
	player = quest_position("chest_pos") + Vector2.DOWN * 1.5
	interact()
	assert(quest_stage == QuestStage.HAS_KEY)
	player = quest_position("chest_pos") + Vector2.RIGHT * 0.95
	interact()
	assert(quest_stage == QuestStage.COMPLETE and chest_sprite.texture.atlas == textures.chest_open)
	interact()
	assert(quest_stage == QuestStage.COMPLETE)
	set_motion(Vector2.ZERO)
	await capture("quest-complete")
	await validate_combat_room()

	set_layout("hall")
	assert(quest_stage == QuestStage.FIND_KEY and not hall_plate_activated and chest_sprite.texture.atlas == textures.chest_closed)

func validate_combat_room():
	assert(arena_portal_sprite.visible and layout == "hall")
	player = combat_point("hall_portal")
	interact()
	assert(layout == "arena" and player == ARENA_SPAWN and not door)
	assert(not crate_sprite.visible and not plate_sprite.visible and not foreground.visible)
	var gate_center = manifest.walls.gate.passage + 0.5
	player = Vector2(gate_center, .05)
	move_by(Vector2.UP * .12)
	assert(not arena_completed and player.y >= 0)

	for i in range(int(manifest.combat.hero_hp)):
		invulnerability = 0
		hurt_hero()
	assert(hero_health == 0 and not door)
	interact()
	assert(player == ARENA_SPAWN and hero_health == manifest.combat.hero_hp and not door)

	player = enemy_position - Vector2.RIGHT * .8
	update_combat(.01)
	assert(enemy_windup > 0)
	await capture("arena-windup")
	update_combat(manifest.combat.enemy_windup)
	assert(hero_health == manifest.combat.hero_hp - 1 and hurt_time > 0)
	await capture("arena-hurt")
	var damaged_health = hero_health
	hurt_hero()
	assert(hero_health == damaged_health)

	player = combat_point("arena_portal")
	interact()
	assert(layout == "hall" and quest_stage == QuestStage.COMPLETE and player == HALL_RETURN and crate == plate)
	player = combat_point("hall_portal")
	interact()
	assert(layout == "arena" and hero_health == damaged_health and not door)

	player = enemy_position - Vector2.RIGHT
	direction = "west"
	start_attack()
	update_combat(manifest.combat.attack_impact + .01)
	assert(enemy_health == manifest.combat.enemy_hp)
	update_combat(manifest.combat.attack_duration)
	direction = "east"
	assert(manifest.decor[layout].size() == 4 and decor_layer.get_child_count() == 5)
	for i in range(int(manifest.combat.enemy_hp)):
		var before = enemy_health
		start_attack()
		update_combat(manifest.combat.attack_impact + .01)
		assert(enemy_health == before - 1)
		update_combat_props()
		update_hud()
		if i == 0:
			assert(slash_vfx.visible and is_equal_approx(slash_vfx.rotation, 0.0))
			await capture("arena-attack")
		update_combat(manifest.combat.attack_duration)
		assert(enemy_health == before - 1)
		if enemy_health == int(manifest.combat.potion_drop_hp):
			assert(potion_active and potion_dropped)
			var hp_before = hero_health
			hero_health = int(manifest.combat.hero_hp)
			player = potion_position
			collect_nearby_potion()
			assert(potion_active, "full-HP hero must leave potion on the floor")
			hero_health = 2
			player = potion_position - Vector2.RIGHT * 1.1
			update_combat_props()
			update_hud()
			await capture("arena-potion")
			player = potion_position
			collect_nearby_potion()
			assert(not potion_active and potion_collected and hero_health == 3)
			hero_health = hp_before
			player = enemy_position - Vector2.RIGHT
	assert(door and not gate_sprite.visible and not arena_completed)
	player = Vector2(gate_center, -.72)
	move_by(Vector2.UP * .12)
	assert(layout == "arena" and arena_completed)
	await capture("arena-complete")

func assert_combat_frame(pose: Dictionary):
	assert(combat_pose.visible and not combat_pose.flip_h)
	assert(combat_pose.texture.atlas == textures[pose.id])
	var region = rect(pose.rect)
	assert(combat_pose.texture.region == region)
	var anchor = combat_pose.position + region.size * Vector2(pose.pivot[0], pose.pivot[1]) * float(pose.scale)
	assert(anchor.is_equal_approx(ORIGIN + player * CELL))

func validate_directional_combat():
	load_room("arena")
	var settings: Dictionary = manifest.combat
	var used_regions: Dictionary = {}
	for d in DIRECTIONS:
		var actions: Dictionary = settings.hero_actions[d]
		assert(actions.attack.size() == 3 and actions.hurt.size() == 2)
		for pose in actions.attack + actions.hurt:
			var key = "%s:%s" % [pose.id, pose.rect]
			assert(not used_regions.has(key))
			used_regions[key] = true
			var region = rect(pose.rect)
			assert(Rect2(Vector2.ZERO, textures[pose.id].get_size()).encloses(region))
			assert(region.size.x > 0 and region.size.y > 0 and pose.scale > 0)
			assert(pose.pivot[0] >= 0 and pose.pivot[0] <= 1 and pose.pivot[1] >= 0 and pose.pivot[1] <= 1)

		reset_combat()
		player = Vector2(6.5, 4)
		var forward: Vector2 = FACING[d]
		direction = d
		start_attack()
		assert(attack_direction == d and attack_forward().is_equal_approx(forward))
		var reach: float = settings.attack_range
		assert(in_attack_sector(forward * reach * .99))
		assert(not in_attack_sector(-forward))
		assert(not in_attack_sector(forward * (reach + .02)))
		assert(not in_attack_sector(forward.orthogonal()))
		# A direction change elsewhere must not rotate this in-progress swing.
		direction = DIRECTIONS[(DIRECTIONS.find(d) + 2) % DIRECTIONS.size()]
		update_combat_props()
		assert_combat_frame(actions.attack[0])
		enemy_position = player + forward * (reach * .85)
		update_combat(settings.attack_impact + .01)
		assert(enemy_health == settings.enemy_hp - 1)
		update_combat_props()
		update_hud()
		assert_combat_frame(actions.attack[1])
		assert(slash_vfx.visible and is_equal_approx(slash_vfx.rotation, forward.angle()))
		await capture("directional-attack-" + d)
		attack_time = settings.attack_duration - settings.attack_recover - .01
		update_combat_props()
		assert_combat_frame(actions.attack[2])
		hurt_hero()
		assert(hurt_direction == d and attack_time == 0)
		update_combat_props()
		update_hud()
		assert_combat_frame(actions.hurt[0])
		await capture("directional-hurt-" + d)
		hurt_time = settings.hurt_duration * .2
		update_combat_props()
		assert_combat_frame(actions.hurt[1])

		for bad_target in [-forward, forward * (reach + .2)]:
			reset_combat()
			direction = d
			enemy_position = player + bad_target
			start_attack()
			update_combat(settings.attack_impact + .01)
			assert(enemy_health == settings.enemy_hp)
	set_layout("hall")

func validate_breakables_and_loot():
	set_layout("hall")
	assert(gems == 0 and broken_props.is_empty() and active_loot().is_empty())
	player = Vector2(1.4, 1.9)
	direction = "north"
	start_attack()
	assert(explore_attack_time > 0)
	update_explore_swing(float(manifest.combat.attack_impact) + 0.02)
	assert(broken_props.size() >= 1 and active_loot().size() >= 1)
	var drop_pos: Vector2 = active_loot()[0].to
	update_loot(0.25)
	player = drop_pos
	update_loot(0.05)
	assert(gems >= 1)
	set_layout("hall")
	assert(gems == 0 and broken_props.is_empty() and active_loot().is_empty())

func validate_elder_and_dash():
	set_layout("hall")
	assert(elder_sprite.visible and elder_dialog.is_empty())
	player = elder_position() + Vector2(0, 0.8)
	interact()
	assert(not elder_dialog.is_empty())
	interact()
	assert(elder_dialog.is_empty())
	assert(start_dash())
	assert(dash_time > 0.0 and dash_cooldown > 0.0)
	assert(not start_dash())
	set_layout("hall")
	assert(elder_dialog.is_empty() and dash_time == 0.0)

func validate_spin_and_bombs():
	set_layout("hall")
	assert(bombs == int(manifest.abilities.bomb_count) and active_bombs.is_empty())
	player = Vector2(1.4, 1.9)
	assert(start_spin_attack())
	update_spin_attack(0.10)
	assert(broken_props.size() >= 1 and active_loot().size() >= 1)
	update_spin_attack(0.35)
	assert(spin_time == 0.0)
	# Blast the SW bombable stone cluster with a Dungeon Bomb
	player = Vector2(1.3, 7.1)
	direction = "west"
	assert(place_bomb())
	assert(bombs == int(manifest.abilities.bomb_count) - 1 and active_bombs.size() == 1)
	update_bombs(float(manifest.abilities.bomb_fuse) + 0.05)
	assert(active_bombs.is_empty() and broken_props.has("hall:3"))
	set_layout("hall")
	assert(bombs == int(manifest.abilities.bomb_count) and active_bombs.is_empty())

func validate_arrows_bats_and_shop():
	set_layout("puzzle")
	assert(arrows == int(manifest.abilities.arrow_count) and defeated_bats.is_empty())
	var bp = bat_position(manifest.bats.puzzle[0], 0).pos
	player = Vector2(clampf(bp.x - 1.5, 1.5, 10.5), bp.y + 0.1)
	direction = "east"
	assert(fire_arrow())
	assert(arrows == int(manifest.abilities.arrow_count) - 1 and active_arrows.size() == 1)
	for step in range(10):
		update_arrows(0.04)
	assert(defeated_bats.has("puzzle:0") and active_loot().size() >= 1)
	set_layout("hall")
	gems = 10
	player = elder_position() + Vector2(0, 0.8)
	interact()
	assert(not elder_dialog.is_empty())
	assert(buy_from_elder(1))
	assert(gems == 5 and bombs == int(manifest.abilities.bomb_count) + int(manifest.npc.shop_bombs))
	assert(buy_from_elder(2))
	assert(gems == 0 and arrows == int(manifest.abilities.arrow_count) + int(manifest.npc.shop_arrows))
	set_layout("hall")
	assert(gems == 0 and arrows == int(manifest.abilities.arrow_count) and defeated_bats.is_empty())

func validate_p0_mechanisms():
	set_layout("puzzle")
	assert(crystal_state == "blue" and crystal_sprites.size() == 1)
	assert(blocked(Vector2(9.5, 4.5)) and not blocked(Vector2(9.5, 5.5)))
	player = Vector2(5.2, 2.35)
	direction = "north"
	start_attack()
	update_explore_swing(float(manifest.combat.attack_impact) + 0.02)
	assert(crystal_state == "red")
	assert(not blocked(Vector2(9.5, 4.5)) and blocked(Vector2(9.5, 5.5)))
	hero_health = 2.5
	update_hud()
	assert(hud_hearts[2].texture.atlas == textures["hud_heart_half"])
	set_layout("elbow")
	player = Vector2(10.25, 2.85)
	interact()
	assert(layout == "arena")
	set_layout("hall")
	assert(crystal_state == "blue")
