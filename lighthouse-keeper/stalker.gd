extends Node3D
const Build = preload("res://build.gd")
const Sfx = preload("res://sfx.gd")

## What came up the stairs wearing Tom's oilskin. Walks the gallery towards you.
## It cannot move while watched, moves fastest where you cannot see it at all,
## and is never standing quite the way it was when you look back.

signal caught
signal banished

const R := 3.55
const FLOOR := 28.0
const BANISH_AFTER := 0.9

var active := false
var angle := 0.0  # 0 is the door, on the landward (south) side
var speed := 0.8
var watched := 0.0
var closeness := 0.0  # 0 far or absent, 1 at arm's length
var camera: Camera3D
var _step_left := 0.0
var _twitch := 0.0
var _was_seen := false
var _audio: AudioStreamPlayer3D
var _voice: AudioStreamPlayer3D
var _fig: Node3D
var _head: Node3D
var _arms: Array[Node3D] = []


func _ready() -> void:
	var body := Build.mat(Color(0.05, 0.055, 0.055), 0.12)
	var eyes := Build.mat(Color.BLACK, 1.0, 0.0, Color(0.75, 0.9, 0.85), 7.0)
	var skin := Build.mat(Color(0.5, 0.53, 0.49), 0.35)
	skin.subsurf_scatter_enabled = true
	skin.subsurf_scatter_strength = 0.4
	var hole := Build.mat(Color.BLACK, 1.0)
	_fig = Build.figure(body, eyes, 1.08)
	add_child(_fig)
	_head = _fig.find_child("Head", true, false)
	_head.position.y += 0.12  # a neck too long for the coat
	# A drowned face: pale, slack, the mouth hanging open.
	var face := Build.mesh(Build.sphere(0.12, 16), skin, Vector3(0, -0.01, -0.035))
	face.scale = Vector3(0.85, 1.3, 0.75)
	_head.add_child(face)
	for side in [-1.0, 1.0]:
		_head.add_child(Build.mesh(Build.sphere(0.034, 8), hole, Vector3(0.045 * side, 0.03, -0.1), false))
	var mouth := Build.mesh(Build.capsule(0.022, 0.13), hole, Vector3(0, -0.085, -0.105), false)
	_head.add_child(mouth)
	# Arms that reach past the knees, and too many long fingers.
	for name in ["ArmL", "ArmR"]:
		var arm: Node3D = _fig.find_child(name, true, false)
		arm.scale.y = 1.4
		for f in 5:
			var finger := Build.mesh(Build.capsule(0.011, 0.3), skin, Vector3((f - 2) * 0.018, -0.75, (f % 2) * 0.012), false)
			finger.rotation.z = (f - 2) * 0.12
			arm.add_child(finger)
		_arms.append(arm)
	# It carries its own drowned light, just enough to make it out.
	var cold := OmniLight3D.new()
	cold.position = Vector3(0, 1.8, -0.9)
	cold.light_color = Color(0.45, 0.7, 0.75)
	cold.light_energy = 0.8
	cold.omni_range = 3.5
	add_child(cold)
	_audio = AudioStreamPlayer3D.new()
	_audio.position.y = 0.2
	add_child(_audio)
	_voice = AudioStreamPlayer3D.new()
	_voice.position.y = 2.0
	_voice.stream = Sfx.get_sound("whisper")
	_voice.unit_size = 2.0
	add_child(_voice)
	visible = false


func appear(walk_speed: float) -> void:
	active = true
	visible = true
	speed = walk_speed
	watched = 0.0
	angle = 0.0
	_place()
	_new_pose()
	_voice.play()


func vanish() -> void:
	active = false
	visible = false
	closeness = 0.0
	_voice.stop()


func is_seen() -> bool:
	var head := global_position + Vector3(0, 2.0, 0)
	var to := head - camera.global_position
	if -camera.global_transform.basis.z.dot(to.normalized()) < 0.955:
		return false
	return not _behind_tower(head)


## True when the watch room stands between the camera and this point.
func _behind_tower(p: Vector3) -> bool:
	var a := Vector2(camera.global_position.x, camera.global_position.z)
	var ab := Vector2(p.x, p.z) - a
	var k := clampf(-a.dot(ab) / ab.length_squared(), 0.0, 1.0)
	return (a + ab * k).length() < 2.45


func _place() -> void:
	position = Vector3(sin(angle) * R, FLOOR, cos(angle) * R)


## Each time you look back it is standing differently: reaching, or arms hanging, or head on one side.
func _new_pose() -> void:
	var reach := randf() < 0.5
	for i in _arms.size():
		var side := -1.0 if i == 0 else 1.0
		_arms[i].rotation = Vector3(randf_range(-1.3, -0.7) if reach else randf_range(-0.2, 0.1), 0, side * randf_range(0.05, 0.3))
	_head.rotation = Vector3(randf_range(0.0, 0.6), randf_range(-0.5, 0.5), randf_range(-1.1, 1.1))


func tick(delta: float) -> void:
	if not active:
		return
	var p := camera.global_position
	var diff := wrapf(atan2(p.x, p.z) - angle, -PI, PI)
	var seen := is_seen()
	if seen and not _was_seen:
		_new_pose()
	_was_seen = seen
	_fig.position = Vector3.ZERO
	if seen:
		watched += delta
		# It shakes apart under your eyes.
		_fig.position = Vector3(randf_range(-1, 1), 0, randf_range(-1, 1)) * 0.04 * watched
		if watched > BANISH_AFTER:
			_audio.stream = Sfx.get_sound("hiss")
			_audio.play()
			vanish()
			banished.emit()
			return
	else:
		watched = maxf(0.0, watched - delta * 0.5)
		var head := global_position + Vector3(0, 2.0, 0)
		var on_screen := camera.is_position_in_frustum(head) and not _behind_tower(head)
		var step := minf(absf(diff) * R, speed * delta * (1.0 if on_screen else 2.3))
		angle += signf(diff) * step / R
		_step_left -= step
		if _step_left <= 0.0:
			_step_left = 0.7
			_audio.stream = Sfx.get_sound("step")
			_audio.pitch_scale = randf_range(0.75, 0.95)
			_audio.play()
	_place()
	look_at(Vector3(p.x, FLOOR, p.z), Vector3.UP)
	_twitch -= delta
	if _twitch <= 0.0 and seen:
		_twitch = randf_range(0.05, 0.3)
		_head.rotation += Vector3(randf_range(-0.2, 0.2), randf_range(-0.3, 0.3), randf_range(-0.4, 0.4))
	var dist := Vector2(p.x - position.x, p.z - position.z).length()
	closeness = clampf(1.0 - (dist - 1.2) / 6.0, 0.0, 1.0)
	_voice.volume_db = lerpf(-8.0, 6.0, closeness)
	if dist < 1.15:
		active = false
		caught.emit()


## Arms up and reaching, for the last half second.
func lunge() -> void:
	visible = true
	for i in _arms.size():
		_arms[i].rotation = Vector3(-1.45, 0, (-1.0 if i == 0 else 1.0) * 0.12)
	_head.rotation = Vector3(-0.1, 0, 0.35)
