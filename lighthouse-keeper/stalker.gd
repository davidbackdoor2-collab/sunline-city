extends Node3D
const Build = preload("res://build.gd")
const Sfx = preload("res://sfx.gd")

## The last keeper. Comes up the stairs when you are not looking and walks the gallery towards you.
## It cannot move while watched; hold it in your gaze and it comes apart.

signal caught
signal banished

const R := 3.55
const FLOOR := 28.0
const BANISH_AFTER := 0.6

var active := false
var angle := 0.0  # 0 is the door, on the landward (south) side
var speed := 0.8
var watched := 0.0
var camera: Camera3D
var _step_left := 0.0
var _twitch := 0.0
var _audio: AudioStreamPlayer3D
var _voice: AudioStreamPlayer3D
var _head: Node3D


func _ready() -> void:
	var body := Build.mat(Color(0.05, 0.055, 0.055), 0.12)
	var eyes := Build.mat(Color.BLACK, 1.0, 0.0, Color(0.75, 0.9, 0.85), 7.0)
	var fig := Build.figure(body, eyes, 1.04)
	add_child(fig)
	_head = fig.find_child("Head", true, false)
	# It carries its own drowned light, just enough to make it out.
	var cold := OmniLight3D.new()
	cold.position = Vector3(0, 1.6, -0.9)
	cold.light_color = Color(0.45, 0.7, 0.75)
	cold.light_energy = 0.7
	cold.omni_range = 3.5
	add_child(cold)
	_audio = AudioStreamPlayer3D.new()
	_audio.position.y = 0.2
	add_child(_audio)
	_voice = AudioStreamPlayer3D.new()
	_voice.position.y = 2.0
	_voice.stream = Sfx.get_sound("whisper")
	_voice.volume_db = -6.0
	add_child(_voice)
	visible = false


func appear(walk_speed: float) -> void:
	active = true
	visible = true
	speed = walk_speed
	watched = 0.0
	angle = 0.0
	_place()
	_voice.play()


func vanish() -> void:
	active = false
	visible = false
	_voice.stop()


func is_seen() -> bool:
	var head := global_position + Vector3(0, 2.0, 0)
	var to := head - camera.global_position
	if -camera.global_transform.basis.z.dot(to.normalized()) < 0.955:
		return false
	# Hidden behind the watch room? Closest approach of the sight line to the tower's axis.
	var a := Vector2(camera.global_position.x, camera.global_position.z)
	var b := Vector2(head.x, head.z)
	var ab := b - a
	var k := clampf(-a.dot(ab) / ab.length_squared(), 0.0, 1.0)
	return (a + ab * k).length() > 2.45


func _place() -> void:
	position = Vector3(sin(angle) * R, FLOOR, cos(angle) * R)


func tick(delta: float) -> void:
	if not active:
		return
	var p := camera.global_position
	var diff := wrapf(atan2(p.x, p.z) - angle, -PI, PI)
	if is_seen():
		watched += delta
		if watched > BANISH_AFTER:
			_audio.stream = Sfx.get_sound("hiss")
			_audio.play()
			vanish()
			banished.emit()
			return
	else:
		watched = maxf(0.0, watched - delta * 0.5)
		var step := minf(absf(diff) * R, speed * delta)
		angle += signf(diff) * step / R
		_step_left -= step
		if _step_left <= 0.0:
			_step_left = 0.75
			_audio.stream = Sfx.get_sound("step")
			_audio.pitch_scale = randf_range(0.8, 1.0)
			_audio.play()
	_place()
	look_at(Vector3(p.x, FLOOR, p.z), Vector3.UP)
	# Twitches when watched, like something trying to remember how to stand still.
	_twitch -= delta
	if _twitch <= 0.0:
		_twitch = randf_range(0.05, 0.4) if watched > 0.0 else randf_range(0.8, 2.5)
		_head.rotation = Vector3(randf_range(0.1, 0.5), randf_range(-0.4, 0.4), randf_range(-0.6, 0.6))
	if Vector2(p.x - position.x, p.z - position.z).length() < 1.15:
		active = false
		caught.emit()
