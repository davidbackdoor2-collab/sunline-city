extends Node3D
## Rosa's Diner: a first-person short-order cook simulator.
## Grill patties, build burgers on the plate, serve customers before they walk out,
## and make the day's rent before closing time. Everything is built from primitives in code.

const SHIFT := 180.0
const COOK_AT := 5.0
const BURN_AT := 12.0
const REACH := 2.6
const SEATS := [-3.0, 0.0, 3.0]
const DOOR := Vector3(0, 0, 5.5)
const PRICES := {"bun": 2.0, "patty": 5.0, "cheese": 1.5, "lettuce": 1.0}
const MENU := [
	["bun", "patty"],
	["bun", "patty", "cheese"],
	["bun", "patty", "lettuce"],
	["bun", "patty", "cheese", "lettuce"],
	["bun", "patty", "patty", "cheese"],
]
const NAMES := {
	"bun": "Bun", "raw": "Raw patty", "cooked": "Cooked patty", "burnt": "Burnt patty",
	"patty": "Patty", "cheese": "Cheese", "lettuce": "Lettuce", "plate": "Plate",
}
const COLORS := {
	"bun": Color(0.86, 0.58, 0.28), "raw": Color(0.85, 0.42, 0.45),
	"cooked": Color(0.36, 0.2, 0.1), "patty": Color(0.36, 0.2, 0.1),
	"burnt": Color(0.08, 0.06, 0.05), "cheese": Color(1.0, 0.78, 0.15),
	"lettuce": Color(0.38, 0.78, 0.28),
}

var day := 1
var goal := 60.0
var cash := 0.0
var time_left := SHIFT
var served := 0
var walked := 0
var held := ""  # "" or a NAMES key; "plate" means the plate is in your hands
var plate: Array[String] = []
var grill: Array[float] = [-1.0, -1.0]  # seconds on the heat, -1 = empty
var customers: Array[Dictionary] = []
var spawn_t := 3.0
var over := false
var passed := false
var rng := RandomNumberGenerator.new()

var player: CharacterBody3D
var cam: Camera3D
var hand: Node3D
var plate_node: Node3D
var grill_bodies: Array[StaticBody3D] = []
var grill_patties: Array[MeshInstance3D] = []
var hud := {}
var msg_t := 0.0
var vis_key := "?"


func _ready() -> void:
	rng.randomize()
	_build_world()
	_build_player()
	_build_hud()
	Input.mouse_mode = Input.MOUSE_MODE_CAPTURED


# ---------- building ----------

func mat(c: Color, rough := 0.7, glow := 0.0) -> StandardMaterial3D:
	var m := StandardMaterial3D.new()
	m.albedo_color = c
	m.roughness = rough
	if glow > 0.0:
		m.emission_enabled = true
		m.emission = c
		m.emission_energy_multiplier = glow
	return m


func mesh(m: Mesh, pos: Vector3, c: Color, parent: Node = self) -> MeshInstance3D:
	var mi := MeshInstance3D.new()
	mi.mesh = m
	mi.material_override = mat(c)
	mi.position = pos
	parent.add_child(mi)
	return mi


func box(size: Vector3, pos: Vector3, c: Color, solid := true, parent: Node = self) -> MeshInstance3D:
	var bm := BoxMesh.new()
	bm.size = size
	var mi := mesh(bm, pos, c, parent)
	if solid:
		var sb := StaticBody3D.new()
		var cs := CollisionShape3D.new()
		var sh := BoxShape3D.new()
		sh.size = size
		cs.shape = sh
		sb.add_child(cs)
		mi.add_child(sb)
	return mi


func label(text: String, pos: Vector3, parent: Node, size := 48) -> Label3D:
	var l := Label3D.new()
	l.text = text
	l.position = pos
	l.billboard = BaseMaterial3D.BILLBOARD_ENABLED
	l.font_size = size
	l.pixel_size = 0.003
	l.outline_size = 12
	parent.add_child(l)
	return l


func station(kind: String, title: String, size: Vector3, pos: Vector3, c: Color) -> StaticBody3D:
	var mi := box(size, pos, c)
	var sb := mi.get_child(0) as StaticBody3D
	sb.set_meta("kind", kind)
	label(title, Vector3(0, size.y / 2 + 0.3, 0), mi)
	return sb


func _build_world() -> void:
	var env := Environment.new()
	env.background_mode = Environment.BG_COLOR
	env.background_color = Color(0.05, 0.05, 0.08)
	env.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
	env.ambient_light_color = Color(1.0, 0.9, 0.8)
	env.ambient_light_energy = 0.35
	env.tonemap_mode = Environment.TONE_MAPPER_AGX
	env.glow_enabled = true
	var we := WorldEnvironment.new()
	we.environment = env
	add_child(we)

	for p in [Vector3(-4, 2.9, -2), Vector3(4, 2.9, -2), Vector3(-3, 2.9, 2.5), Vector3(3, 2.9, 2.5)]:
		var o := OmniLight3D.new()
		o.position = p
		o.light_color = Color(1.0, 0.88, 0.7)
		o.light_energy = 1.6
		o.omni_range = 8.0
		add_child(o)
		box(Vector3(0.5, 0.05, 0.5), p + Vector3(0, 0.27, 0), Color(1, 0.95, 0.8), false).material_override = mat(Color(1, 0.95, 0.8), 0.5, 3.0)

	# room: checkerboard floor, walls, ceiling
	box(Vector3(14, 0.2, 11), Vector3(0, -0.1, 0.5), Color.BLACK).visible = false
	var tile := PlaneMesh.new()
	tile.size = Vector2(1, 1)
	for x in range(-7, 7):
		for z in range(-5, 6):
			mesh(tile, Vector3(x + 0.5, 0.001, z + 0.5), Color(0.92, 0.9, 0.85) if (x + z) % 2 == 0 else Color(0.12, 0.12, 0.14))
	var wall := Color(0.55, 0.82, 0.8)
	box(Vector3(14, 3.2, 0.2), Vector3(0, 1.6, -5.1), wall)
	box(Vector3(14, 3.2, 0.2), Vector3(0, 1.6, 6.1), wall)
	box(Vector3(0.2, 3.2, 11.4), Vector3(-7.1, 1.6, 0.5), wall)
	box(Vector3(0.2, 3.2, 11.4), Vector3(7.1, 1.6, 0.5), wall)
	box(Vector3(14, 0.2, 11.4), Vector3(0, 3.3, 0.5), Color(0.9, 0.9, 0.88), false)
	box(Vector3(14, 0.15, 0.02), Vector3(0, 1.0, -4.99), Color(0.9, 0.15, 0.2), false)
	var sign := label("ROSA'S DINER", Vector3(0, 2.55, -4.95), self, 160)
	sign.billboard = BaseMaterial3D.BILLBOARD_DISABLED
	sign.modulate = Color(1.0, 0.3, 0.45)
	sign.outline_modulate = Color(1.0, 0.6, 0.7, 0.4)
	var neon := OmniLight3D.new()
	neon.position = Vector3(0, 2.5, -4.4)
	neon.light_color = Color(1.0, 0.3, 0.45)
	neon.light_energy = 1.5
	neon.omni_range = 4.0
	add_child(neon)

	# counter wall-to-wall keeps the cook in the kitchen; customers stand on the far side
	box(Vector3(14, 1.0, 0.8), Vector3(0, 0.5, 0.3), Color(0.8, 0.12, 0.18))
	box(Vector3(14, 0.06, 0.9), Vector3(0, 1.03, 0.3), Color(0.85, 0.86, 0.88), false).material_override = mat(Color(0.85, 0.86, 0.88), 0.25)
	var stool := CylinderMesh.new()
	stool.top_radius = 0.25
	stool.bottom_radius = 0.25
	stool.height = 0.1
	for sx: float in SEATS:
		mesh(stool, Vector3(sx, 0.7, 1.5), Color(0.85, 0.1, 0.15))
		box(Vector3(0.08, 0.7, 0.08), Vector3(sx, 0.35, 1.5), Color(0.7, 0.7, 0.72), false)

	# kitchen stations along the back wall
	station("bun", "Buns", Vector3(1.0, 0.9, 0.8), Vector3(-5.5, 0.45, -4.4), Color(0.6, 0.42, 0.25))
	station("raw", "Patty fridge", Vector3(1.2, 2.0, 0.9), Vector3(-3.6, 1.0, -4.45), Color(0.82, 0.85, 0.9))
	box(Vector3(2.2, 0.95, 0.9), Vector3(0, 0.475, -4.45), Color(0.25, 0.25, 0.27))
	label("Grill", Vector3(0, 1.45, -4.45), self)
	for s in 2:
		var gx := -0.5 + s
		var sb := station("grill", "", Vector3(0.9, 0.06, 0.75), Vector3(gx, 0.98, -4.45), Color(0.1, 0.1, 0.1))
		sb.set_meta("slot", s)
		grill_bodies.append(sb)
		var pm := CylinderMesh.new()
		pm.top_radius = 0.16
		pm.bottom_radius = 0.16
		pm.height = 0.05
		var p := mesh(pm, Vector3(gx, 1.04, -4.45), COLORS.raw)
		p.visible = false
		grill_patties.append(p)
	station("cheese", "Cheese", Vector3(1.0, 0.9, 0.8), Vector3(2.8, 0.45, -4.4), Color(0.95, 0.75, 0.2))
	station("lettuce", "Lettuce", Vector3(1.0, 0.9, 0.8), Vector3(4.4, 0.45, -4.4), Color(0.3, 0.6, 0.25))
	station("trash", "Trash", Vector3(0.6, 0.8, 0.6), Vector3(-6.5, 0.4, -1.8), Color(0.3, 0.3, 0.32))
	var spot := station("plate", "Pass", Vector3(0.7, 0.03, 0.6), Vector3(-1.5, 1.07, 0.15), Color(0.9, 0.5, 0.1))
	plate_node = Node3D.new()
	plate_node.position = Vector3(0, 0.02, 0)
	spot.get_parent().add_child(plate_node)


func _build_player() -> void:
	player = CharacterBody3D.new()
	player.set_script(preload("res://player.gd"))
	var cs := CollisionShape3D.new()
	var cap := CapsuleShape3D.new()
	cap.radius = 0.3
	cap.height = 1.7
	cs.shape = cap
	cs.position.y = 0.85
	player.add_child(cs)
	cam = Camera3D.new()
	cam.name = "Camera3D"
	cam.position.y = 1.6
	cam.fov = 75
	cam.current = true
	player.add_child(cam)
	hand = Node3D.new()
	hand.position = Vector3(0.35, -0.35, -0.75)
	hand.scale = Vector3.ONE * 0.6
	cam.add_child(hand)
	player.position = Vector3(0, 0, -2.5)
	add_child(player)


func _hud_label(preset: Control.LayoutPreset, size: int, parent: Node) -> Label:
	var l := Label.new()
	l.add_theme_font_size_override("font_size", size)
	l.add_theme_constant_override("outline_size", 6)
	l.add_theme_color_override("font_outline_color", Color.BLACK)
	l.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	l.grow_horizontal = Control.GROW_DIRECTION_BEGIN if preset == Control.PRESET_TOP_RIGHT \
		else (Control.GROW_DIRECTION_END if preset == Control.PRESET_TOP_LEFT else Control.GROW_DIRECTION_BOTH)
	l.grow_vertical = Control.GROW_DIRECTION_BEGIN if preset == Control.PRESET_CENTER_BOTTOM \
		else (Control.GROW_DIRECTION_BOTH if preset == Control.PRESET_CENTER else Control.GROW_DIRECTION_END)
	parent.add_child(l)
	l.set_anchors_and_offsets_preset(preset, Control.PRESET_MODE_MINSIZE, 16)
	return l


func _build_hud() -> void:
	var ui := CanvasLayer.new()
	add_child(ui)
	hud.stats = _hud_label(Control.PRESET_TOP_LEFT, 22, ui)
	hud.stats.horizontal_alignment = HORIZONTAL_ALIGNMENT_LEFT
	hud.cross = _hud_label(Control.PRESET_CENTER, 28, ui)
	hud.cross.text = "+"
	hud.prompt = _hud_label(Control.PRESET_CENTER, 22, ui)
	hud.prompt.position.y += 40
	hud.msg = _hud_label(Control.PRESET_CENTER_TOP, 26, ui)
	hud.held = _hud_label(Control.PRESET_CENTER_BOTTOM, 24, ui)
	hud.help = _hud_label(Control.PRESET_TOP_RIGHT, 16, ui)
	hud.help.text = "WASD move · Mouse look · E / click use · Esc free mouse"
	hud.panel = ColorRect.new()
	hud.panel.color = Color(0, 0, 0, 0.7)
	ui.add_child(hud.panel)
	hud.panel.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	hud.end = _hud_label(Control.PRESET_CENTER, 34, hud.panel)
	hud.panel.visible = false


# ---------- input ----------

func _unhandled_input(e: InputEvent) -> void:
	if e is InputEventKey and e.pressed and not e.echo:
		match e.physical_keycode:
			KEY_ESCAPE:
				Input.mouse_mode = Input.MOUSE_MODE_VISIBLE
			KEY_E:
				use()
			KEY_ENTER, KEY_KP_ENTER, KEY_SPACE:
				if over:
					next_shift()
	elif e is InputEventMouseButton and e.pressed and e.button_index == MOUSE_BUTTON_LEFT:
		if Input.mouse_mode != Input.MOUSE_MODE_CAPTURED:
			Input.mouse_mode = Input.MOUSE_MODE_CAPTURED
		else:
			use()


func look_target() -> StaticBody3D:
	var from := cam.global_position
	var q := PhysicsRayQueryParameters3D.create(from, from - cam.global_basis.z * REACH)
	q.exclude = [player.get_rid()]
	var hit := get_world_3d().direct_space_state.intersect_ray(q)
	if hit.is_empty() or not hit.collider.has_meta("kind"):
		return null
	return hit.collider


func use() -> void:
	if over:
		return
	var t := look_target()
	if t:
		interact(t.get_meta("kind"), t)


# ---------- rules ----------

static func order_matches(a: Array, b: Array) -> bool:
	var x := a.duplicate()
	var y := b.duplicate()
	x.sort()
	y.sort()
	return x == y


static func patty_state(t: float) -> String:
	return "raw" if t < COOK_AT else ("cooked" if t < BURN_AT else "burnt")


func price(order: Array) -> float:
	var p := 0.0
	for i: String in order:
		p += PRICES[i]
	return p


func say(text: String) -> void:
	hud.msg.text = text
	msg_t = 2.5


func interact(kind: String, body: Node = null) -> void:
	match kind:
		"bun", "raw", "cheese", "lettuce":
			if held == "":
				held = kind
			else:
				say("Your hands are full")
		"trash":
			if held == "plate":
				plate.clear()
				say("Scraped the plate")
			elif held != "":
				say("Binned " + NAMES[held].to_lower())
			held = ""
		"grill":
			var s: int = body.get_meta("slot")
			if grill[s] < 0.0:
				if held == "raw":
					grill[s] = 0.0
					held = ""
				else:
					say("Grab a raw patty from the fridge")
			elif held == "":
				held = patty_state(grill[s])
				grill[s] = -1.0
			else:
				say("Your hands are full")
		"plate":
			if held == "" or held == "plate":
				held = "plate" if held == "" else ""
			elif held == "raw" or held == "burnt":
				say("Nobody wants a " + NAMES[held].to_lower())
			elif plate.size() >= 6:
				say("The plate is full")
			else:
				plate.append("patty" if held == "cooked" else held)
				held = ""
		"customer":
			serve(body.get_meta("cust"))


func serve(c: Dictionary) -> void:
	if c.state != "wait":
		return
	if held != "plate":
		say("Bring their order on the plate")
		return
	if not order_matches(plate, c.order):
		say("\"That's not what I ordered!\"")
		c.patience -= 8.0
		return
	var p := price(c.order)
	var tip: float = roundf(p * 0.6 * c.patience / c.max)
	cash += p + tip
	served += 1
	say("+$%.2f  (tip $%d)" % [p, tip])
	plate.clear()
	held = ""
	c.state = "leave"


func spawn_customer(order: Array = []) -> Dictionary:
	var free := []
	for i in SEATS.size():
		if not customers.any(func(c): return c.seat == i and c.state != "leave"):
			free.append(i)
	if free.is_empty():
		return {}
	var root := Node3D.new()
	root.position = DOOR
	add_child(root)
	var cap := CapsuleMesh.new()
	cap.radius = 0.25
	cap.height = 1.1
	mesh(cap, Vector3(0, 0.75, 0), Color.from_hsv(rng.randf(), 0.6, 0.8), root)
	var head := SphereMesh.new()
	head.radius = 0.17
	head.height = 0.34
	mesh(head, Vector3(0, 1.48, 0), Color.from_hsv(0.07, rng.randf_range(0.3, 0.6), rng.randf_range(0.4, 0.9)), root)
	var body := StaticBody3D.new()
	var cs := CollisionShape3D.new()
	var sh := BoxShape3D.new()
	sh.size = Vector3(0.6, 1.7, 0.6)
	cs.shape = sh
	cs.position.y = 0.85
	body.add_child(cs)
	root.add_child(body)
	var patience := maxf(30.0, 65.0 - day * 5.0)
	var c := {
		"node": root, "body": body, "seat": free[rng.randi() % free.size()],
		"order": order if not order.is_empty() else MENU[rng.randi() % mini(MENU.size(), day + 2)],
		"patience": patience, "max": patience, "state": "in",
		"label": label("", Vector3(0, 2.0, 0), root, 40),
	}
	body.set_meta("kind", "customer")
	body.set_meta("cust", c)
	customers.append(c)
	return c


func _walk(c: Dictionary, target: Vector3, delta: float) -> bool:
	var n: Node3D = c.node
	if n.position.distance_to(target) > 0.05:
		n.look_at(target)
	n.position = n.position.move_toward(target, 1.8 * delta)
	return n.position.distance_to(target) < 0.01


func _update_customer(c: Dictionary, delta: float) -> void:
	var l: Label3D = c.label
	match c.state:
		"in":
			l.text = "..."
			if _walk(c, Vector3(SEATS[c.seat], 0, 1.0), delta):
				c.state = "wait"
				c.node.look_at(Vector3(SEATS[c.seat], 0, -5))
		"wait":
			c.patience -= delta
			var f: float = clampf(c.patience / c.max, 0, 1)
			var names: Array = c.order.map(func(i): return NAMES[i])
			l.text = " + ".join(names) + "\n" + "|".repeat(int(ceil(f * 20)))
			l.modulate = Color(1, 0.3, 0.3).lerp(Color(0.5, 1, 0.5), f)
			if c.patience <= 0:
				walked += 1
				c.state = "leave"
				say("A customer walked out!")
		"leave":
			l.text = ""
			if _walk(c, DOOR, delta):
				c.node.queue_free()
				customers.erase(c)


func tick(delta: float) -> void:
	time_left -= delta
	for s in grill.size():
		if grill[s] >= 0.0:
			grill[s] += delta
	spawn_t -= delta
	if spawn_t <= 0.0 and time_left > 20.0:
		spawn_customer()
		spawn_t = rng.randf_range(8.0, 14.0) * maxf(0.5, 1.0 - (day - 1) * 0.1)
	for c in customers.duplicate():
		_update_customer(c, delta)
	if time_left <= 0.0:
		end_shift()


func end_shift() -> void:
	over = true
	passed = cash >= goal
	player.enabled = false
	hud.end.text = ("Day %d done!\nTakings $%.2f of $%.0f rent\nServed %d · Walked out %d\n\nPress Enter for day %d" % [day, cash, goal, served, walked, day + 1]) if passed \
		else ("Rosa can't make rent.\nTakings $%.2f of $%.0f\n\nPress Enter to retry day %d" % [cash, goal, day])
	hud.panel.visible = true


func next_shift() -> void:
	if passed:
		day += 1
		goal = 60.0 + (day - 1) * 30.0
	for c in customers:
		c.node.queue_free()
	customers.clear()
	cash = 0.0
	served = 0
	walked = 0
	time_left = SHIFT
	spawn_t = 3.0
	grill = [-1.0, -1.0]
	plate.clear()
	held = ""
	over = false
	player.enabled = true
	hud.panel.visible = false


# ---------- per frame ----------

func _process(delta: float) -> void:
	if over:
		return
	tick(delta)
	_update_visuals(delta)


func _prompt(t: StaticBody3D) -> String:
	if t == null:
		return ""
	var kind: String = t.get_meta("kind")
	match kind:
		"bun", "raw", "cheese", "lettuce":
			return "" if held != "" else "E  Take " + NAMES[kind].to_lower()
		"trash":
			return "" if held == "" else "E  Bin " + NAMES[held].to_lower()
		"grill":
			var g := grill[t.get_meta("slot")]
			if g < 0.0:
				return "E  Grill patty" if held == "raw" else ""
			return "E  Take patty (%s)" % patty_state(g) if held == "" else patty_state(g)
		"plate":
			if held == "":
				return "E  Pick up plate"
			return "E  Put plate down" if held == "plate" else "E  Add " + NAMES[held].to_lower()
		"customer":
			return "E  Serve" if held == "plate" else ""
	return ""


func _stack(items: Array, parent: Node3D) -> void:
	var dish := CylinderMesh.new()
	dish.top_radius = 0.24
	dish.bottom_radius = 0.2
	dish.height = 0.02
	mesh(dish, Vector3.ZERO, Color(0.97, 0.97, 0.95), parent)
	var y := 0.02
	for i: String in items:
		y += _item(i, Vector3(0, y, 0), parent)


func _item(i: String, pos: Vector3, parent: Node3D) -> float:
	var h := {"bun": 0.07, "cheese": 0.012, "lettuce": 0.015}.get(i, 0.04) as float
	var m := CylinderMesh.new()
	m.top_radius = 0.15 if i != "cheese" else 0.17
	m.bottom_radius = m.top_radius
	m.height = h
	if i == "cheese":
		m.radial_segments = 4
	mesh(m, pos + Vector3(0, h / 2, 0), COLORS[i], parent)
	return h


func _update_visuals(delta: float) -> void:
	for s in grill.size():
		grill_patties[s].visible = grill[s] >= 0.0
		if grill[s] >= 0.0:
			var t := grill[s]
			var c: Color = COLORS.raw.lerp(COLORS.cooked, clampf(t / COOK_AT, 0, 1)).lerp(COLORS.burnt, clampf((t - BURN_AT + 3) / 3, 0, 1))
			grill_patties[s].material_override.albedo_color = c

	var key := held + "|" + ",".join(plate)
	if key != vis_key:
		vis_key = key
		for n in hand.get_children() + plate_node.get_children():
			n.queue_free()
		if held == "plate":
			_stack(plate, hand)
		elif held != "":
			_item(held, Vector3.ZERO, hand)
		if held != "plate":
			_stack(plate, plate_node)

	var m := int(maxf(time_left, 0))
	hud.stats.text = "Day %d   %d:%02d left\nTakings $%.2f / rent $%.0f\nServed %d   Walked out %d" % [day, m / 60, m % 60, cash, goal, served, walked]
	hud.held.text = "" if held == "" else "Holding: " + (("Plate (" + ", ".join(plate.map(func(i): return NAMES[i])) + ")") if held == "plate" and not plate.is_empty() else NAMES[held])
	hud.prompt.text = _prompt(look_target())
	msg_t -= delta
	if msg_t <= 0.0:
		hud.msg.text = ""
