extends Node3D
const Build = preload("res://build.gd")
const Sfx = preload("res://sfx.gd")
const Sea = preload("res://sea.gd")
const Ship = preload("res://ship.gd")
const Stalker = preload("res://stalker.gd")
const Keeper = preload("res://player.gd")

## Saltmoor Light. Builds the whole world in code, then runs the night.

const GOAL := 7
const MAX_LOST := 3
const FLOOR := 28.0
const LAMP := Vector3(0, 32.0, 0)
const LAMP_TURN := 0.9  # rad/s: the lens is heavy
const BEAM_REACH := 480.0
const BUOY := Vector3(105, 0, -15)
const HARBOUR_RADIUS := 32.0
const DOCKS: Array[Vector3] = [
	Vector3(109, 0, 50), Vector3(127, 0, 50), Vector3(109, 0, 64), Vector3(127, 0, 64),
	Vector3(92, 0, 30), Vector3(145, 0, 32), Vector3(80, 0, 14), Vector3(156, 0, 14),
]
const NAMES := ["Margaret Ann", "Saint Brendan", "Grey Gull", "Providence", "Hester", "Corbie",
	"Lark of Whitby", "Ellen Vane", "Thrift", "Morning Star", "Annie Coyle", "Patience", "Good Intent"]

var rng := RandomNumberGenerator.new()
var state := "title"  # title, play, caught, over
var t := 0.0
var play_time := 0.0
var storm := 1.15
var saved := 0
var lost := 0
var dread := 0.0
var rocks: Array[Dictionary] = []  # pos (Vector3 top), x, z, r
var ships: Array = []
var names := NAMES.duplicate()
var spawn_timer := 5.0
var stalker_timer := 55.0
var lightning_timer := 6.0
var flashes: Array[Vector2] = []  # (time, strength)
var flash := 0.0
var lamp_dir := Vector3(0, -0.12, -1).normalized()

var _land := FastNoiseLite.new()
var _coast := FastNoiseLite.new()
var env: Environment
var sky_mat: ShaderMaterial
var ocean_mat: ShaderMaterial
var post_mat: ShaderMaterial
var moon: DirectionalLight3D
var lamp_pivot: Node3D
var spot: SpotLight3D
var lamp_omni: OmniLight3D
var gallery_lamp: OmniLight3D
var buoy: Node3D
var buoy_light: OmniLight3D
var door: Node3D
var giant: Node3D
var player: Keeper
var stalker: Stalker
var rain: GPUParticles3D
var heart: AudioStreamPlayer
var whisper: AudioStreamPlayer
var thunder: AudioStreamPlayer
var sting: AudioStreamPlayer
var door_audio: AudioStreamPlayer3D
var hud: Label
var msg: Label
var msg_time := 0.0
var overlay: ColorRect
var overlay_text: Label


func _ready() -> void:
	rng.seed = 1893
	_land.seed = 14
	_land.frequency = 0.012
	_land.fractal_octaves = 4
	_coast.seed = 11
	_coast.frequency = 0.006
	_build_environment()
	_build_sea_and_land()
	_build_lighthouse()
	_build_harbour()
	_build_lamp()
	_build_actors()
	_build_audio()
	_build_ui()
	rng.randomize()
	_show_overlay("SALTMOOR LIGHT", "The night of the 14th of November, 1893\n\n"
		+ "The boats are coming home blind through the storm.\n"
		+ "Hold the LEFT MOUSE BUTTON and the lamp turns to where you look.\n"
		+ "A boat that sees the light will follow it.\n"
		+ "Lead them past the Teeth to the green buoy at the harbour mouth.\n\n"
		+ "The last keeper never came down from this gallery.\n"
		+ "If you hear the door, turn around.\n\n"
		+ "WASD walk the gallery    Mouse look    Esc release the mouse\n\n"
		+ "Click to begin")


# ---------------------------------------------------------------- world

func _build_environment() -> void:
	env = Environment.new()
	sky_mat = Build.shader_mat("res://shaders/sky.gdshader", {"cloud_noise": Build.noise_tex(0.007)})
	var sky := Sky.new()
	sky.sky_material = sky_mat
	sky.process_mode = Sky.PROCESS_MODE_REALTIME
	sky.radiance_size = Sky.RADIANCE_SIZE_256
	env.background_mode = Environment.BG_SKY
	env.sky = sky
	env.ambient_light_source = Environment.AMBIENT_SOURCE_SKY
	env.ambient_light_energy = 2.6
	env.reflected_light_source = Environment.REFLECTION_SOURCE_SKY
	env.tonemap_mode = Environment.TONE_MAPPER_AGX
	env.tonemap_exposure = 1.3
	env.glow_enabled = true
	env.glow_intensity = 0.9
	env.glow_bloom = 0.06
	env.glow_hdr_threshold = 0.8
	env.ssao_enabled = true
	env.ssr_enabled = true
	env.ssr_max_steps = 48
	env.fog_enabled = true
	env.fog_light_color = Color(0.045, 0.055, 0.07)
	env.fog_density = 0.0018
	env.fog_sky_affect = 0.4
	env.volumetric_fog_enabled = true
	env.volumetric_fog_density = 0.007
	env.volumetric_fog_albedo = Color(0.85, 0.88, 0.92)
	env.volumetric_fog_emission = Color(0.0015, 0.002, 0.003)
	env.volumetric_fog_emission_energy = 1.0
	env.volumetric_fog_anisotropy = 0.55
	env.volumetric_fog_length = 280.0
	env.volumetric_fog_detail_spread = 2.0
	env.volumetric_fog_sky_affect = 0.3
	env.adjustment_enabled = true
	env.adjustment_contrast = 1.08
	env.adjustment_saturation = 0.85
	var we := WorldEnvironment.new()
	we.environment = env
	add_child(we)

	moon = DirectionalLight3D.new()
	moon.light_color = Color(0.55, 0.65, 0.85)
	moon.light_energy = 0.12
	moon.shadow_enabled = true
	moon.directional_shadow_max_distance = 300.0
	moon.light_volumetric_fog_energy = 0.6
	add_child(moon)
	moon.look_at_from_position(Vector3.ZERO, Vector3(0.45, -0.32, 0.83), Vector3.UP)

	# Sea mist that lies on the water and drifts.
	var mist := FogVolume.new()
	mist.size = Vector3(1100, 22, 1100)
	mist.position = Vector3(0, 4, 0)
	var fm := FogMaterial.new()
	fm.density = 0.035
	fm.albedo = Color(0.8, 0.85, 0.9)
	fm.height_falloff = 0.15
	fm.edge_fade = 0.6
	var n3 := NoiseTexture3D.new()
	n3.width = 64
	n3.height = 64
	n3.depth = 64
	n3.seamless = true
	var nn := FastNoiseLite.new()
	nn.frequency = 0.04
	n3.noise = nn
	fm.density_texture = n3
	mist.material = fm
	add_child(mist)


func coast_z(x: float) -> float:
	return 62.0 + _coast.get_noise_1d(x) * 16.0 + 32.0 * exp(-pow((x - 118.0) / 40.0, 2.0))


## Height of the land and seabed. Below zero is sea.
func land_h(x: float, z: float) -> float:
	var n := _land.get_noise_2d(x, z)
	var inland := z - coast_z(x)
	var cove := 1.0 - 0.65 * exp(-pow((x - 118.0) / 50.0, 2.0))
	var cliff := smoothstep(-6.0, 16.0, inland) * (22.0 + n * 10.0) * cove
	var r := Vector2(x, z).length()
	var head := (1.0 - smoothstep(16.0, 36.0, r + n * 8.0)) * 14.0
	var neck := exp(-pow(x / (16.0 + n * 6.0), 2.0)) * smoothstep(0.0, 30.0, z) * 12.0
	return maxf(maxf(cliff, head), neck) + n * 2.5 - 6.0


func _build_sea_and_land() -> void:
	ocean_mat = Build.shader_mat("res://shaders/ocean.gdshader", {
		"detail_normal": Build.noise_tex(0.02, true),
		"foam_noise": Build.noise_tex(0.015),
		"storm": storm,
	})
	var plane := PlaneMesh.new()
	plane.size = Vector2(3000, 3000)
	plane.subdivide_width = 600
	plane.subdivide_depth = 600
	var sea := Build.mesh(plane, ocean_mat)
	sea.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	sea.extra_cull_margin = 4.0
	add_child(sea)

	var rock_mat := Build.shader_mat("res://shaders/rock.gdshader", {"noise_tex": Build.noise_tex(0.01)})
	var land_mat := Build.shader_mat("res://shaders/rock.gdshader", {"noise_tex": Build.noise_tex(0.01), "grass": 1.0, "bump": 3.0})

	# Coast, headland and seabed as one height field.
	var step := 4.0
	var nx := 261
	var nz := 121
	var verts := PackedVector3Array()
	var normals := PackedVector3Array()
	var idx := PackedInt32Array()
	for iz in nz:
		for ix in nx:
			var x := -520.0 + ix * step
			var z := -60.0 + iz * step
			verts.append(Vector3(x, land_h(x, z), z))
	for iz in nz:
		for ix in nx:
			var hl := verts[iz * nx + maxi(ix - 1, 0)].y
			var hr := verts[iz * nx + mini(ix + 1, nx - 1)].y
			var hd := verts[maxi(iz - 1, 0) * nx + ix].y
			var hu := verts[mini(iz + 1, nz - 1) * nx + ix].y
			normals.append(Vector3(hl - hr, 2.0 * step, hd - hu).normalized())
			if ix < nx - 1 and iz < nz - 1:
				var i := iz * nx + ix
				idx.append_array([i, i + 1, i + nx, i + 1, i + nx + 1, i + nx])
	var arrays := []
	arrays.resize(Mesh.ARRAY_MAX)
	arrays[Mesh.ARRAY_VERTEX] = verts
	arrays[Mesh.ARRAY_NORMAL] = normals
	arrays[Mesh.ARRAY_INDEX] = idx
	var land := ArrayMesh.new()
	land.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, arrays)
	add_child(Build.mesh(land, land_mat))

	# The Teeth: sea stacks between the open sea and the harbour.
	var tries := 0
	while rocks.size() < 46 and tries < 4000:
		tries += 1
		var a := rng.randf_range(-1.75, 1.45)
		var d := rng.randf_range(55.0, 300.0)
		var p := Vector3(sin(a) * d, 0, -cos(a) * d)
		var r := rng.randf_range(3.5, 9.5)
		if p.distance_to(BUOY) < 45.0 + r or land_h(p.x, p.z) > -4.0:
			continue
		if rocks.any(func(o): return Vector2(o.x - p.x, o.z - p.z).length() < o.r + r + 15.0):
			continue
		var made: Array = Build.rock(rng, r, rng.randf_range(4.0, 13.0))
		var mi := Build.mesh(made[0], rock_mat, p)
		mi.rotation.y = rng.randf() * TAU
		add_child(mi)
		rocks.append({"x": p.x, "z": p.z, "r": r, "top": mi.transform * (made[1] as Vector3)})
	# A few half-drowned ones for the surf to break over.
	for i in 30:
		var a := rng.randf_range(-1.9, 1.6)
		var p := Vector3(sin(a), 0, -cos(a)) * rng.randf_range(40.0, 330.0)
		if p.distance_to(BUOY) < 40.0 or land_h(p.x, p.z) > -4.0:
			continue
		var r := rng.randf_range(1.5, 3.0)
		var made: Array = Build.rock(rng, r, rng.randf_range(0.8, 1.8))
		add_child(Build.mesh(made[0], rock_mat, p - Vector3(0, 0.3, 0)))
		rocks.append({"x": p.x, "z": p.z, "r": r, "top": p})

	# Height map of land and rocks so the sea knows where to break into foam.
	var size := 512
	var img := Image.create(size, size, false, Image.FORMAT_RF)
	for y in size:
		for x in size:
			var wx := x * 2.0 - 512.0
			var wz := y * 2.0 - 512.0
			img.set_pixel(x, y, Color(land_h(wx, wz) if wz > -60.0 else -8.0, 0, 0))
	for rk in rocks:
		var cx := int((rk.x + 512.0) / 2.0)
		var cz := int((rk.z + 512.0) / 2.0)
		var reach := int(rk.r * 1.6) + 2
		for y in range(maxi(cz - reach, 0), mini(cz + reach, size - 1)):
			for x in range(maxi(cx - reach, 0), mini(cx + reach, size - 1)):
				var d := Vector2(x * 2.0 - 512.0 - rk.x, y * 2.0 - 512.0 - rk.z).length()
				img.set_pixel(x, y, Color(maxf(img.get_pixel(x, y).r, (1.0 - d / rk.r) * 5.0), 0, 0))
	ocean_mat.set_shader_parameter("shore_tex", ImageTexture.create_from_image(img))


func _build_lighthouse() -> void:
	var noise := Build.noise_tex(0.01)
	var painted := Build.shader_mat("res://shaders/tower.gdshader", {"noise_tex": noise})
	var plain := Build.shader_mat("res://shaders/tower.gdshader", {"noise_tex": noise, "stripes": false})
	var iron := Build.mat(Color(0.035, 0.045, 0.04), 0.35, 0.6)
	var grate := Build.mat(Color(0.07, 0.07, 0.068), 0.28, 0.5)
	grate.roughness_texture = noise
	var base_h := land_h(0, 0)

	add_child(Build.mesh(Build.cyl(5.6, 6.4, 4.0, 48), plain, Vector3(0, base_h + 0.5, 0)))
	add_child(Build.mesh(Build.cyl(3.0, 4.6, FLOOR - base_h, 48), painted, Vector3(0, (FLOOR + base_h) / 2.0 - 0.6, 0)))
	add_child(Build.mesh(Build.cyl(4.75, 3.0, 1.2, 48), plain, Vector3(0, FLOOR - 0.8, 0)))
	add_child(Build.mesh(Build.cyl(4.75, 4.75, 0.3, 48), grate, Vector3(0, FLOOR - 0.15, 0)))
	# Railing.
	for y in [FLOOR + 0.55, FLOOR + 1.1]:
		var rail := TorusMesh.new()
		rail.inner_radius = 4.47
		rail.outer_radius = 4.53
		rail.rings = 96
		add_child(Build.mesh(rail, iron, Vector3(0, y, 0)))
	for i in 36:
		var a := TAU * i / 36.0
		add_child(Build.mesh(Build.cyl(0.025, 0.025, 1.1, 6), iron, Vector3(sin(a) * 4.5, FLOOR + 0.55, cos(a) * 4.5)))
	# Watch room, with the stair door on the landward side.
	add_child(Build.mesh(Build.cyl(2.4, 2.4, 2.6, 48), plain, Vector3(0, FLOOR + 1.3, 0)))
	add_child(Build.mesh(Build.box(Vector3(1.0, 2.05, 0.3)), Build.mat(Color.BLACK, 1.0), Vector3(0, FLOOR + 1.02, 2.3)))
	door = Node3D.new()
	door.position = Vector3(-0.47, FLOOR, 2.43)
	add_child(door)
	door.add_child(Build.mesh(Build.box(Vector3(0.94, 2.0, 0.07)), Build.mat(Color(0.09, 0.06, 0.04), 0.7), Vector3(0.47, 1.0, 0)))
	door.add_child(Build.mesh(Build.sphere(0.04), iron, Vector3(0.82, 1.0, 0.06)))
	door_audio = AudioStreamPlayer3D.new()
	door_audio.position = Vector3(0, FLOOR + 1.2, 2.5)
	add_child(door_audio)
	var window := Build.mat(Color(0.1, 0.07, 0.04), 0.3, 0.0, Color(1.0, 0.55, 0.25), 1.6)
	for a in [PI * 0.5, PI, PI * 1.5]:
		var w := Build.mesh(Build.box(Vector3(0.5, 0.8, 0.06)), window, Vector3(sin(a) * 2.41, FLOOR + 1.5, cos(a) * 2.41), false)
		w.rotation.y = a
		add_child(w)
	# Lantern: glass, astragals, copper roof.
	var glass := StandardMaterial3D.new()
	glass.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	glass.albedo_color = Color(0.55, 0.65, 0.65, 0.07)
	glass.roughness = 0.03
	glass.metallic_specular = 1.0
	add_child(Build.mesh(Build.cyl(2.0, 2.0, 2.8, 48, false), glass, Vector3(0, LAMP.y, 0), false))
	for i in 12:
		var a := TAU * i / 12.0
		add_child(Build.mesh(Build.box(Vector3(0.06, 2.8, 0.06)), iron, Vector3(sin(a) * 2.0, LAMP.y, cos(a) * 2.0)))
	for y in [LAMP.y - 1.4, LAMP.y + 1.4]:
		add_child(Build.mesh(Build.cyl(2.1, 2.1, 0.12, 48), iron, Vector3(0, y, 0)))
	var copper := Build.mat(Color(0.06, 0.1, 0.085), 0.45, 0.5)
	add_child(Build.mesh(Build.cyl(0.15, 2.55, 1.5, 48), copper, Vector3(0, LAMP.y + 2.15, 0)))
	add_child(Build.mesh(Build.sphere(0.32), copper, Vector3(0, LAMP.y + 3.1, 0)))
	add_child(Build.mesh(Build.cyl(0.02, 0.03, 2.0, 6), iron, Vector3(0, LAMP.y + 4.2, 0)))
	# The keeper's cottage at the foot, long dark.
	_house(Vector3(14, land_h(14, 12), 12), 0.7, false)


func _house(p: Vector3, rot: float, lit: bool, size := Vector3(6, 4.5, 8)) -> void:
	var h := Node3D.new()
	h.position = p - Vector3(0, 0.8, 0)
	h.rotation.y = rot
	add_child(h)
	h.add_child(Build.mesh(Build.box(size), Build.mat(Color(0.2, 0.19, 0.18), 0.85), Vector3(0, size.y / 2.0, 0)))
	var roof := PrismMesh.new()
	roof.size = Vector3(size.x + 0.6, 2.6, size.z + 0.4)
	h.add_child(Build.mesh(roof, Build.mat(Color(0.05, 0.05, 0.055), 0.4), Vector3(0, size.y + 1.3, 0)))
	var glow := Build.mat(Color(0.05, 0.04, 0.03), 0.3, 0.0, Color(1.0, 0.6, 0.3), 2.5 if lit else 0.0)
	for side in [-1.0, 1.0]:
		h.add_child(Build.mesh(Build.box(Vector3(0.9, 1.0, 0.05)), glow, Vector3(side * 1.4, size.y * 0.55, -size.z / 2.0 - 0.02), false))


func _build_harbour() -> void:
	# Village above the cove.
	for i in 16:
		var x := rng.randf_range(55.0, 230.0)
		var z := coast_z(x) + rng.randf_range(14.0, 80.0)
		_house(Vector3(x, land_h(x, z), z), rng.randf_range(-0.4, 0.4), rng.randf() < 0.65,
				Vector3(rng.randf_range(5, 8), rng.randf_range(3.5, 5.5), rng.randf_range(6, 9)))
	var cx := 175.0
	var cz := coast_z(cx) + 45.0
	var church := Vector3(cx, land_h(cx, cz), cz)
	_house(church, 0.1, true, Vector3(8, 9, 16))
	var stone := Build.mat(Color(0.18, 0.17, 0.16), 0.85)
	add_child(Build.mesh(Build.box(Vector3(4.5, 16, 4.5)), stone, church + Vector3(0, 7.5, -9)))
	add_child(Build.mesh(Build.cyl(0.05, 3.3, 9.0, 4), Build.mat(Color(0.05, 0.05, 0.055), 0.4), church + Vector3(0, 20, -9)))

	# Pier.
	var wood := Build.mat(Color(0.12, 0.09, 0.065), 0.8)
	var shore := coast_z(118.0)
	var pier_len := shore - 36.0
	add_child(Build.mesh(Build.box(Vector3(4.0, 0.35, pier_len)), wood, Vector3(118, 2.2, 36.0 + pier_len / 2.0)))
	var z := 37.0
	while z < shore:
		for side in [-1.8, 1.8]:
			add_child(Build.mesh(Build.cyl(0.18, 0.2, 7.0, 8), wood, Vector3(118 + side, -1.2, z)))
		z += 5.0
	var warm := Build.mat(Color.BLACK, 0.3, 0.0, Color(1.0, 0.65, 0.3), 10.0)
	for side in [-1.7, 1.7]:
		var post := Vector3(118 + side, 2.2, 37.5)
		add_child(Build.mesh(Build.cyl(0.06, 0.06, 3.0, 6), wood, post + Vector3(0, 1.5, 0)))
		add_child(Build.mesh(Build.sphere(0.15), warm, post + Vector3(0, 3.1, 0), false))
		var l := OmniLight3D.new()
		l.position = post + Vector3(0, 3.1, 0)
		l.light_color = Color(1.0, 0.65, 0.35)
		l.light_energy = 1.6
		l.omni_range = 18.0
		l.light_volumetric_fog_energy = 3.0
		add_child(l)

	# The green buoy at the harbour mouth: the boats' goal.
	buoy = Node3D.new()
	buoy.position = BUOY
	add_child(buoy)
	var green_paint := Build.mat(Color(0.02, 0.09, 0.04), 0.5)
	buoy.add_child(Build.mesh(Build.cyl(0.9, 1.1, 2.4, 16), green_paint, Vector3(0, 0.4, 0)))
	buoy.add_child(Build.mesh(Build.cyl(0.05, 0.6, 1.6, 16), green_paint, Vector3(0, 2.4, 0)))
	buoy.add_child(Build.mesh(Build.sphere(0.22), Build.mat(Color.BLACK, 0.3, 0.0, Color(0.1, 1.0, 0.35), 14.0), Vector3(0, 3.4, 0), false))
	buoy_light = OmniLight3D.new()
	buoy_light.position = Vector3(0, 3.6, 0)
	buoy_light.light_color = Color(0.2, 1.0, 0.4)
	buoy_light.omni_range = 24.0
	buoy_light.light_volumetric_fog_energy = 5.0
	buoy.add_child(buoy_light)


func _build_lamp() -> void:
	lamp_omni = OmniLight3D.new()
	lamp_omni.position = LAMP
	lamp_omni.light_color = Color(1.0, 0.74, 0.45)
	lamp_omni.light_energy = 3.0
	lamp_omni.omni_range = 30.0
	lamp_omni.shadow_enabled = true
	lamp_omni.light_volumetric_fog_energy = 0.8
	add_child(lamp_omni)
	add_child(Build.mesh(Build.sphere(0.45, 24), Build.mat(Color.BLACK, 0.2, 0.0, Color(1.0, 0.8, 0.55), 8.0), LAMP, false))

	lamp_pivot = Node3D.new()
	lamp_pivot.position = LAMP
	add_child(lamp_pivot)
	var brass := Build.mat(Color(0.35, 0.25, 0.1), 0.3, 1.0)
	var housing := Build.mesh(Build.cyl(0.95, 0.75, 1.3, 32, false), brass, Vector3(0, 0, 0.1), false)
	housing.rotation.x = -PI / 2
	lamp_pivot.add_child(housing)
	var lens := Build.mesh(Build.cyl(0.78, 0.78, 0.05, 32), Build.mat(Color.BLACK, 0.1, 0.0, Color(1.0, 0.88, 0.7), 30.0), Vector3(0, 0, -0.56), false)
	lens.rotation.x = PI / 2
	lamp_pivot.add_child(lens)

	spot = SpotLight3D.new()
	spot.position = Vector3(0, 0, -2.4)  # outside the glass so the astragals cast no shadow in the beam
	spot.light_color = Color(1.0, 0.87, 0.66)
	spot.light_energy = 40.0
	spot.spot_range = 560.0
	spot.spot_angle = 4.5
	spot.spot_attenuation = 0.35
	spot.spot_angle_attenuation = 0.7
	spot.shadow_enabled = true
	spot.light_volumetric_fog_energy = 1.2
	lamp_pivot.add_child(spot)

	var length := 320.0
	var cone := Build.mesh(Build.cyl(tan(deg_to_rad(4.5)) * length + 0.6, 0.6, length, 32, false),
		Build.shader_mat("res://shaders/beam.gdshader", {"noise_tex": Build.noise_tex(0.02), "length_m": length}),
		Vector3(0, 0, -length / 2.0), false)
	cone.rotation.x = -PI / 2
	lamp_pivot.add_child(cone)

	# Storm lantern hung by the seaward window, so the keeper is not entirely in the dark.
	var hook := Vector3(0, FLOOR + 2.0, -2.5)
	add_child(Build.mesh(Build.box(Vector3(0.22, 0.3, 0.22)), Build.mat(Color(0.2, 0.12, 0.05), 0.3, 0.0, Color(1.0, 0.6, 0.25), 6.0), hook, false))
	gallery_lamp = OmniLight3D.new()
	gallery_lamp.position = hook + Vector3(0, 0, -0.3)
	gallery_lamp.light_color = Color(1.0, 0.62, 0.32)
	gallery_lamp.light_energy = 2.2
	gallery_lamp.omni_range = 12.0
	gallery_lamp.shadow_enabled = true
	add_child(gallery_lamp)


func _build_actors() -> void:
	player = Keeper.new()
	add_child(player)
	stalker = Stalker.new()
	add_child(stalker)
	stalker.camera = player.camera
	stalker.caught.connect(_on_caught)
	stalker.banished.connect(_on_banished)

	giant = Build.figure(Build.shader_mat("res://shaders/silhouette.gdshader"), Build.shader_mat("res://shaders/silhouette.gdshader"), 130.0)
	giant.visible = false
	add_child(giant)

	rain = GPUParticles3D.new()
	rain.amount = 5000
	rain.lifetime = 1.4
	rain.local_coords = false
	rain.visibility_aabb = AABB(Vector3(-40, -40, -40), Vector3(80, 80, 80))
	var pm := ParticleProcessMaterial.new()
	pm.emission_shape = ParticleProcessMaterial.EMISSION_SHAPE_BOX
	pm.emission_box_extents = Vector3(22, 1, 22)
	pm.direction = Vector3(0.25, -1, 0.1)
	pm.spread = 4.0
	pm.initial_velocity_min = 20.0
	pm.initial_velocity_max = 25.0
	pm.gravity = Vector3(0, -6, 0)
	rain.process_material = pm
	var drop := QuadMesh.new()
	drop.size = Vector2(0.012, 0.6)
	var dm := StandardMaterial3D.new()
	dm.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	dm.albedo_color = Color(0.75, 0.8, 0.85, 0.22)
	dm.roughness = 0.2
	dm.billboard_mode = BaseMaterial3D.BILLBOARD_FIXED_Y
	dm.billboard_keep_scale = true
	drop.material = dm
	rain.draw_pass_1 = drop
	add_child(rain)


func _build_audio() -> void:
	var loop := func(sound: String, db: float) -> AudioStreamPlayer:
		var p := AudioStreamPlayer.new()
		p.stream = Sfx.get_sound(sound)
		p.volume_db = db
		add_child(p)
		p.play()
		return p
	loop.call("wind", -4.0)
	loop.call("rain", -12.0)
	loop.call("surf", -8.0)
	heart = loop.call("heartbeat", -60.0)
	whisper = loop.call("whisper", -60.0)
	thunder = AudioStreamPlayer.new()
	thunder.stream = Sfx.get_sound("thunder")
	add_child(thunder)
	sting = AudioStreamPlayer.new()
	sting.stream = Sfx.get_sound("scare")
	sting.volume_db = 2.0
	add_child(sting)


func _build_ui() -> void:
	var post_layer := CanvasLayer.new()
	add_child(post_layer)
	var post := ColorRect.new()
	post.set_anchors_preset(Control.PRESET_FULL_RECT)
	post.mouse_filter = Control.MOUSE_FILTER_IGNORE
	post_mat = Build.shader_mat("res://shaders/post.gdshader")
	post.material = post_mat
	post_layer.add_child(post)

	var ui := CanvasLayer.new()
	ui.layer = 2
	add_child(ui)
	var font := SystemFont.new()
	font.font_names = PackedStringArray(["Georgia", "Palatino Linotype", "Book Antiqua", "Times New Roman", "DejaVu Serif", "serif"])
	var theme := Theme.new()
	theme.default_font = font
	theme.set_color("font_color", "Label", Color(0.85, 0.82, 0.74))
	theme.set_color("font_shadow_color", "Label", Color(0, 0, 0, 0.8))
	theme.set_constant("shadow_offset_x", "Label", 2)
	theme.set_constant("shadow_offset_y", "Label", 2)
	var root := Control.new()
	root.set_anchors_preset(Control.PRESET_FULL_RECT)
	root.mouse_filter = Control.MOUSE_FILTER_IGNORE
	root.theme = theme
	ui.add_child(root)

	hud = Label.new()
	hud.position = Vector2(36, 28)
	hud.add_theme_font_size_override("font_size", 22)
	root.add_child(hud)
	var dot := ColorRect.new()
	dot.color = Color(1, 1, 1, 0.35)
	dot.anchor_left = 0.5
	dot.anchor_right = 0.5
	dot.anchor_top = 0.5
	dot.anchor_bottom = 0.5
	dot.offset_left = -1.5
	dot.offset_right = 1.5
	dot.offset_top = -1.5
	dot.offset_bottom = 1.5
	root.add_child(dot)
	msg = Label.new()
	msg.set_anchors_preset(Control.PRESET_CENTER_BOTTOM)
	msg.grow_horizontal = Control.GROW_DIRECTION_BOTH
	msg.position.y -= 120
	msg.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	msg.add_theme_font_size_override("font_size", 26)
	root.add_child(msg)

	overlay = ColorRect.new()
	overlay.set_anchors_preset(Control.PRESET_FULL_RECT)
	overlay.color = Color(0, 0, 0, 0.55)
	overlay.mouse_filter = Control.MOUSE_FILTER_IGNORE
	root.add_child(overlay)
	overlay_text = Label.new()
	overlay_text.set_anchors_preset(Control.PRESET_FULL_RECT)
	overlay_text.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	overlay_text.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
	overlay_text.add_theme_font_size_override("font_size", 24)
	overlay.add_child(overlay_text)


func _show_overlay(title: String, body: String) -> void:
	overlay.visible = true
	overlay_text.text = title + "\n\n" + body


func say(text: String, seconds := 6.0) -> void:
	msg.text = text
	msg_time = seconds


# ---------------------------------------------------------------- input

func _unhandled_input(event: InputEvent) -> void:
	if event is InputEventMouseButton and event.pressed:
		match state:
			"title":
				state = "play"
				overlay.visible = false
				player.enabled = true
				Input.mouse_mode = Input.MOUSE_MODE_CAPTURED
				say("Hold the left mouse button to turn the lamp.", 7.0)
			"play":
				Input.mouse_mode = Input.MOUSE_MODE_CAPTURED
			"over":
				if overlay.modulate.a > 0.9:
					get_tree().reload_current_scene()
	elif event.is_action_pressed("ui_cancel"):
		Input.mouse_mode = Input.MOUSE_MODE_VISIBLE


# ---------------------------------------------------------------- the night

func _process(delta: float) -> void:
	t += delta
	ocean_mat.set_shader_parameter("wave_time", t)
	rain.global_position = player.camera.global_position + Vector3(-4, 14, -2)
	buoy.position.y = Sea.sample(BUOY.x, BUOY.z, t, storm).x - 0.3
	buoy_light.light_energy = 3.0 if fmod(t, 3.0) < 0.7 else 0.0
	gallery_lamp.light_energy = 2.2 + sin(t * 13.0) * 0.06 + sin(t * 7.3) * 0.05
	_update_lightning(delta)
	if state == "play" or state == "ending":
		play_time += delta
		_update_lamp(delta)
		_update_ships(delta)
		if state == "play":
			_update_stalker(delta)
	else:
		lamp_pivot.look_at(LAMP + lamp_dir, Vector3.UP)
	_update_dread(delta)
	if msg_time > 0.0:
		msg_time -= delta
		msg.modulate.a = clampf(msg_time, 0.0, 1.0)
	if state == "play":
		hud.text = "Brought home  %d / %d\nLost to the Teeth  %d / %d" % [saved, GOAL, lost, MAX_LOST]


func _update_lamp(delta: float) -> void:
	if Input.mouse_mode == Input.MOUSE_MODE_CAPTURED and Input.is_mouse_button_pressed(MOUSE_BUTTON_LEFT):
		var cam: Camera3D = player.camera
		var o := cam.global_position
		var d := -cam.global_transform.basis.z
		var target := o + d * (minf(-o.y / d.y, 600.0) if d.y < -0.02 else 600.0)
		var want := (target - LAMP).normalized()
		var ang := lamp_dir.angle_to(want)
		if ang > 0.0001:
			lamp_dir = lamp_dir.slerp(want, minf(1.0, LAMP_TURN * delta / ang)).normalized()
	lamp_pivot.look_at(LAMP + lamp_dir, Vector3.UP)
	# The light gutters when it is near.
	var gutter := randf_range(0.2, 1.0) if stalker.active and randf() < 0.25 else 1.0
	spot.light_energy = 40.0 * gutter
	lamp_omni.light_energy = 3.0 * gutter


func beam_spot() -> Variant:
	if lamp_dir.y > -0.01:
		return null
	var p := LAMP + lamp_dir * (-LAMP.y / lamp_dir.y)
	return p if p.length() < BEAM_REACH else null


func _update_ships(delta: float) -> void:
	var sailing := ships.filter(func(s): return s.state == Ship.SAILING)
	spawn_timer -= delta
	if spawn_timer <= 0.0 and sailing.size() < 3 and saved + sailing.size() < GOAL:
		_spawn_ship()
		spawn_timer = lerpf(32.0, 18.0, progress())
	var spot_pos: Variant = beam_spot()
	for s in ships.duplicate():
		if not is_instance_valid(s):
			ships.erase(s)
			continue
		s.tick(delta, t, storm, spot_pos)
		if s.state != Ship.SAILING:
			continue
		if s.position.distance_to(BUOY) < HARBOUR_RADIUS:
			s.make_safe(DOCKS[saved % DOCKS.size()])
			continue
		var bow: Vector3 = s.position + s.forward() * 6.0
		for p in [bow, s.position]:
			if land_h(p.x, p.z) > -1.5:
				s.wreck()
				break
			var hit := rocks.filter(func(r): return Vector2(r.x - p.x, r.z - p.z).length() < r.r * 0.85 + 2.0)
			if not hit.is_empty():
				s.wreck()
				_drowned_on(hit[0])
				break


func progress() -> float:
	return clampf(float(saved + lost) / GOAL, 0.0, 1.0)


func _spawn_ship() -> void:
	var a := rng.randf_range(-1.3, 0.75)
	var s := Ship.new()
	s.position = Vector3(sin(a) * 420.0, 0, -cos(a) * 420.0)
	s.heading = atan2(s.position.x, s.position.z) + rng.randf_range(-0.2, 0.2)
	s.speed = rng.randf_range(5.5, 7.0) + progress() * 1.5
	if names.is_empty():
		names = NAMES.duplicate()
	s.ship_name = names.pop_at(rng.randi() % names.size())
	s.wrecked.connect(_on_wrecked)
	s.saved.connect(_on_saved)
	add_child(s)
	ships.append(s)
	var dirs := ["west", "north-west", "north", "north-east"]
	var dir: String = dirs[clampi(int(round((a + PI / 2.0) / (PI / 4.0))), 0, 3)]
	say("A horn to the %s: the %s, coming in blind." % [dir, s.ship_name])


func _drowned_on(rock: Dictionary) -> void:
	var f := Build.figure(Build.mat(Color(0.4, 0.43, 0.41), 0.65), Build.mat(Color.BLACK), 0.95)
	add_child(f)
	f.position = rock.top - Vector3(0, 0.3, 0)
	f.look_at(Vector3(0, f.position.y, 0), Vector3.UP)


func _on_wrecked(s: Ship) -> void:
	lost += 1
	dread = minf(dread + 0.45, 1.0)
	say("The %s has struck the Teeth." % s.ship_name)
	if lost >= MAX_LOST:
		_end("THE TEETH", "Three boats lay broken on the rocks by morning.\n"
			+ "The Board of Trade found the lamp still burning,\nand no keeper on the gallery.", 5.0)


func _on_saved(s: Ship) -> void:
	saved += 1
	say("The %s is past the buoy. A bell rings in the harbour." % s.ship_name)
	if saved >= GOAL:
		_end("DAWN", "The storm blew itself out a little after five.\n"
			+ "Seven boats came home to Saltmoor.\n\n"
			+ "Nobody could explain the wet footprints\nthat went up the stairs, and did not come down.", 4.0, true)


func _update_stalker(delta: float) -> void:
	stalker.tick(delta)
	if stalker.active:
		return
	stalker_timer -= delta
	if stalker_timer <= 0.0:
		stalker_timer = lerpf(45.0, 24.0, progress()) + rng.randf_range(0.0, 12.0)
		door_audio.stream = Sfx.get_sound("creak")
		door_audio.play()
		create_tween().tween_property(door, "rotation:y", deg_to_rad(105.0), 1.6).set_trans(Tween.TRANS_SINE)
		get_tree().create_timer(1.5).timeout.connect(func():
			if state == "play":
				stalker.appear(0.75 + 0.6 * progress()))


func _on_banished() -> void:
	dread = maxf(dread - 0.2, 0.0)
	create_tween().tween_property(door, "rotation:y", 0.0, 0.4)
	door_audio.stream = Sfx.get_sound("step")
	door_audio.play()


func _on_caught() -> void:
	state = "caught"
	player.enabled = false
	var cam: Camera3D = player.camera
	var fwd := -cam.global_transform.basis.z
	fwd.y = 0
	stalker.visible = true
	stalker.global_position = cam.global_position + fwd.normalized() * 0.55 - Vector3(0, 2.2, 0)
	stalker.look_at(Vector3(cam.global_position.x, stalker.global_position.y, cam.global_position.z), Vector3.UP)
	player.pitch = 0.0
	sting.play()
	post_mat.set_shader_parameter("red", 0.35)
	_end("THE STAIRS", "Something came up the stairs.\n\nThe lamp burned on until morning,\nand the boats came in on their own, or did not.", 1.2)


func _end(title: String, body: String, delay: float, won := false) -> void:
	if state == "ending" or state == "over":
		return
	state = "ending"
	await get_tree().create_timer(delay).timeout
	state = "over"
	player.enabled = false
	stalker.vanish()
	Input.mouse_mode = Input.MOUSE_MODE_VISIBLE
	if won:
		create_tween().tween_method(func(v): sky_mat.set_shader_parameter("dawn", v), 0.0, 0.6, 6.0)
	_show_overlay(title, body + "\n\n\nClick to keep the light again")
	overlay.modulate.a = 0.0
	create_tween().tween_property(overlay, "modulate:a", 1.0, 2.0)


func _update_lightning(delta: float) -> void:
	lightning_timer -= delta
	if lightning_timer <= 0.0:
		lightning_timer = rng.randf_range(8.0, 20.0)
		var strength := rng.randf_range(0.6, 1.0)
		flashes = [Vector2(t, strength)]
		for i in rng.randi_range(1, 3):
			flashes.append(Vector2(t + rng.randf_range(0.08, 0.5), strength * rng.randf_range(0.4, 1.0)))
		get_tree().create_timer(rng.randf_range(0.6, 2.5)).timeout.connect(func():
			thunder.volume_db = linear_to_db(strength) + 2.0
			thunder.pitch_scale = rng.randf_range(0.8, 1.1)
			thunder.play())
		# Something stands out at sea. It is closer each time.
		if state == "play" and play_time > 40.0:
			var a := rng.randf_range(-1.3, 1.0)
			var dist := lerpf(900.0, 420.0, progress())
			giant.position = Vector3(sin(a) * dist, -150.0, -cos(a) * dist)
			giant.look_at(Vector3(0, giant.position.y, 0), Vector3.UP)
			giant.set_meta("armed", true)
	flash = 0.0
	for f in flashes:
		if t >= f.x:
			flash = maxf(flash, f.y * exp(-(t - f.x) * 9.0))
	sky_mat.set_shader_parameter("flash", flash)
	moon.light_energy = 0.12 + flash * 4.0
	giant.visible = giant.has_meta("armed") and flash > 0.2
	if giant.visible:
		dread = minf(dread + delta * 0.4, 1.0)


func _update_dread(delta: float) -> void:
	var floor_level := 0.08 * lost + (0.55 if stalker.active else 0.0)
	dread = move_toward(dread, floor_level, delta * (0.25 if floor_level > dread else 0.04))
	post_mat.set_shader_parameter("dread", dread)
	heart.volume_db = lerpf(-50.0, -2.0, sqrt(dread))
	heart.pitch_scale = 0.9 + dread * 0.5
	whisper.volume_db = lerpf(-50.0, -10.0, dread)
	if state == "over":
		post_mat.set_shader_parameter("red", move_toward(post_mat.get_shader_parameter("red"), 0.0, delta * 0.3))
