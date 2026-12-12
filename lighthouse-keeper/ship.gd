extends Node3D
const Build = preload("res://build.gd")
const Sfx = preload("res://sfx.gd")
const Sea = preload("res://sea.gd")

## A lost boat. Sails straight on until it sees the lamp, then makes for the light.

signal wrecked(ship)
signal saved(ship)

enum { SAILING, SAVED, WRECKED }

const TURN_RATE := 0.22  # rad/s
const SEES_LIGHT := 48.0  # metres from the beam's spot on the water

var ship_name := ""
var state := SAILING
var heading := 0.0  # forward is (-sin, 0, -cos)
var speed := 6.0
var dock := Vector3.ZERO
var sink := 0.0
var horn_t := 0.0
var ghost := false  # the Endeavour: does not follow the light
var lantern: OmniLight3D
var audio: AudioStreamPlayer3D
var _lit_meshes: Array[MeshInstance3D] = []


func _ready() -> void:
	var length := 14.0
	var wood := Build.mat(Color.WHITE, 0.55)
	wood.vertex_color_use_as_albedo = true
	add_child(Build.mesh(Build.hull(length, 4.2, 1.6, 1.4), wood))
	var cabin_mat := Build.mat(Color(0.2, 0.17, 0.13), 0.6)
	add_child(Build.mesh(Build.box(Vector3(2.4, 1.7, 3.2)), cabin_mat, Vector3(0, 2.3, 3.0)))
	add_child(Build.mesh(Build.box(Vector3(2.7, 0.15, 3.5)), Build.mat(Color(0.08, 0.08, 0.08), 0.4), Vector3(0, 3.2, 3.0)))
	var glow := Build.mat(Color(0.1, 0.07, 0.03), 0.4, 0.0, Color(1.0, 0.62, 0.28), 4.0)
	for side in [-1.0, 1.0]:
		for z in [2.2, 3.6]:
			_lit(Build.mesh(Build.box(Vector3(0.05, 0.45, 0.55)), glow, Vector3(1.21 * side, 2.5, z), false))
	var spar := Build.mat(Color(0.12, 0.1, 0.08), 0.7)
	add_child(Build.mesh(Build.cyl(0.07, 0.13, 10.0, 8), spar, Vector3(0, 6.3, -1.5)))
	var boom := Build.mesh(Build.cyl(0.25, 0.25, 6.0, 8), Build.mat(Color(0.35, 0.3, 0.24), 0.9), Vector3(0, 3.2, 1.2))
	boom.rotation.x = PI / 2
	add_child(boom)
	var lamp_col := Color(0.55, 1.0, 0.8) if ghost else Color(1.0, 0.7, 0.35)
	_lit(Build.mesh(Build.sphere(0.16), Build.mat(Color.BLACK, 0.3, 0.0, lamp_col, 12.0), Vector3(0, 11.2, -1.5), false))
	_lit(Build.mesh(Build.sphere(0.1), Build.mat(Color.BLACK, 0.3, 0.0, Color(1.0, 0.05, 0.03), 10.0), Vector3(-2.1, 2.0, -2.0), false))
	_lit(Build.mesh(Build.sphere(0.1), Build.mat(Color.BLACK, 0.3, 0.0, Color(0.05, 1.0, 0.25), 10.0), Vector3(2.1, 2.0, -2.0), false))
	lantern = OmniLight3D.new()
	lantern.position = Vector3(0, 10.8, -1.5)
	lantern.light_color = lamp_col
	lantern.light_energy = 2.5
	lantern.omni_range = 28.0
	lantern.light_volumetric_fog_energy = 4.0
	add_child(lantern)
	audio = AudioStreamPlayer3D.new()
	audio.unit_size = 60.0
	audio.max_distance = 900.0
	audio.position.y = 3.0
	add_child(audio)


func _lit(mi: MeshInstance3D) -> void:
	add_child(mi)
	_lit_meshes.append(mi)


func play(sound: String, db := 0.0) -> void:
	audio.stream = Sfx.get_sound(sound)
	audio.volume_db = db
	audio.pitch_scale = 0.62 if ghost else 1.0
	audio.play()


func forward() -> Vector3:
	return Vector3(-sin(heading), 0, -cos(heading))


func steer_towards(target: Vector3, delta: float, rate := TURN_RATE) -> void:
	var d := target - position
	var want := atan2(-d.x, -d.z)
	heading += clampf(wrapf(want - heading, -PI, PI), -rate * delta, rate * delta)


## beam_spot is where the lamp meets the sea, or null when it points at the sky.
func tick(delta: float, t: float, storm: float, beam_spot: Variant) -> void:
	match state:
		SAILING:
			horn_t -= delta
			if horn_t <= 0.0:
				horn_t = randf_range(16.0, 28.0)
				play("horn", 6.0)
			if not ghost and beam_spot != null and position.distance_to(beam_spot) < SEES_LIGHT + 0.12 * position.length():
				steer_towards(beam_spot, delta)
			position += forward() * speed * delta
		SAVED:
			var to_dock := dock - position
			to_dock.y = 0
			speed = move_toward(speed, minf(4.0, to_dock.length() * 0.25), delta * 1.5)
			if to_dock.length() > 3.0:
				steer_towards(dock, delta, 0.5)
				position += forward() * speed * delta
		WRECKED:
			sink += delta
			lantern.light_energy = 0.0 if sink > 2.5 or randf() < 0.3 else 2.5
			if sink > 2.5:
				for mi in _lit_meshes:
					mi.visible = false
			if sink > 25.0:
				queue_free()
	var w := Sea.sample(position.x, position.z, t, storm)
	position.y = w.x - minf(sink * 0.45, 20.0)
	var f := forward()
	var pitch := atan(w.y * f.x + w.z * f.z)
	var roll := atan(w.y * f.z - w.z * f.x)
	if state == WRECKED:
		pitch += minf(sink * 0.08, 0.5)
		roll += minf(sink * 0.12, 0.9)
	rotation = Vector3(pitch, heading, roll * 0.8)


## Lantern out, and nobody aboard but the drowned.
func lights_out() -> void:
	lantern.visible = false
	for mi in _lit_meshes:
		mi.visible = false


func wreck() -> void:
	state = WRECKED
	speed = 0.0
	play("crash", 6.0)
	get_tree().create_timer(1.2).timeout.connect(play.bind("wail", 2.0))
	wrecked.emit(self)


func make_safe(dock_at: Vector3) -> void:
	state = SAVED
	dock = dock_at
	play("bell", 0.0)
	saved.emit(self)
