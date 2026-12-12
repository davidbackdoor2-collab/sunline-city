extends CharacterBody3D
## First-person walk and mouse look. Main toggles `enabled` between shifts.

const SPEED := 4.0
const SENS := 0.0025

var enabled := true
@onready var cam: Camera3D = $Camera3D


func _unhandled_input(e: InputEvent) -> void:
	if e is InputEventMouseMotion and Input.mouse_mode == Input.MOUSE_MODE_CAPTURED:
		rotate_y(-e.relative.x * SENS)
		cam.rotation.x = clampf(cam.rotation.x - e.relative.y * SENS, -1.4, 1.4)


func _key(a: Key, b: Key) -> float:
	return 1.0 if Input.is_physical_key_pressed(a) or Input.is_physical_key_pressed(b) else 0.0


func _physics_process(delta: float) -> void:
	var dir := Vector3.ZERO
	if enabled:
		var x := _key(KEY_D, KEY_RIGHT) - _key(KEY_A, KEY_LEFT)
		var z := _key(KEY_S, KEY_DOWN) - _key(KEY_W, KEY_UP)
		dir = (transform.basis * Vector3(x, 0, z)).normalized()
	velocity.x = dir.x * SPEED
	velocity.z = dir.z * SPEED
	velocity.y = 0.0 if is_on_floor() else velocity.y - 9.8 * delta
	move_and_slide()
