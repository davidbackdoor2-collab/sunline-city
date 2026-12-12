extends Node3D
const Sfx = preload("res://sfx.gd")

## The keeper: walks the gallery, looks where the mouse points.

const FLOOR := 28.0
const EYE := 1.65
const SPEED := 2.1
const SENS := 0.0022

var camera: Camera3D
var enabled := false
var yaw := 0.0
var pitch := -0.12
var _bob := 0.0
var _steps: AudioStreamPlayer


func _ready() -> void:
	camera = Camera3D.new()
	camera.fov = 72.0
	camera.near = 0.05
	camera.far = 4000.0
	camera.position.y = EYE
	add_child(camera)
	position = Vector3(0, FLOOR, -3.6)
	_steps = AudioStreamPlayer.new()
	_steps.stream = Sfx.get_sound("step")
	_steps.volume_db = -14.0
	add_child(_steps)


func _unhandled_input(event: InputEvent) -> void:
	if enabled and event is InputEventMouseMotion and Input.mouse_mode == Input.MOUSE_MODE_CAPTURED:
		yaw -= event.relative.x * SENS
		pitch = clampf(pitch - event.relative.y * SENS, -1.45, 1.45)


func _key(a: Key, b: Key) -> float:
	return 1.0 if Input.is_physical_key_pressed(a) or Input.is_physical_key_pressed(b) else 0.0


func _process(delta: float) -> void:
	rotation.y = yaw
	camera.rotation.x = pitch
	camera.rotation.z = sin(Time.get_ticks_msec() * 0.0007) * 0.006  # the tower sways in the wind
	if not enabled:
		return
	var input := Vector2(_key(KEY_D, KEY_RIGHT) - _key(KEY_A, KEY_LEFT), _key(KEY_S, KEY_DOWN) - _key(KEY_W, KEY_UP))
	if input == Vector2.ZERO:
		camera.position.y = lerpf(camera.position.y, EYE, delta * 6.0)
		return
	position += (transform.basis * Vector3(input.x, 0, input.y)).normalized() * SPEED * delta
	# Stay on the gallery: between the watch-room wall and the railing.
	var flat := Vector2(position.x, position.z)
	flat = flat.normalized() * clampf(flat.length(), 2.85, 4.15)
	position = Vector3(flat.x, FLOOR, flat.y)
	var before := sin(_bob)
	_bob += delta * 8.5
	camera.position.y = EYE + sin(_bob) * 0.035
	if before > 0.0 and sin(_bob) <= 0.0 or before < 0.0 and sin(_bob) >= 0.0:
		_steps.pitch_scale = randf_range(0.9, 1.15)
		_steps.play()
