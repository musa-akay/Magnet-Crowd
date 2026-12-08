class_name PlayerController
extends Node3D

const NO_POINTER := -1
const MOUSE_POINTER := -2

@export_enum("Mercan", "Kobalt", "Hardal", "Zümrüt") var color_id := 0
@export var max_speed := 9.0
@export var acceleration_sharpness := 9.0
@export var deceleration_sharpness := 6.0
@export_range(0.05, 0.4) var drag_radius_ratio := 0.14
@export_range(0.0, 0.3) var dead_zone := 0.05
@export var response_exponent := 1.15
@export var arena_half_extents := Vector2(17.0, 26.0)
@export var arena_margin := 0.9

var velocity := Vector3.ZERO
var magnet: MagnetSystem
var attraction: AttractionSystem

var _pointer := NO_POINTER
var _origin := Vector2.ZERO
var _current := Vector2.ZERO
var _accel := Vector3.ZERO


func _ready() -> void:
	magnet = MagnetSystem.new()
	magnet.color_id = color_id
	add_child(magnet)
	attraction = AttractionSystem.new()
	add_child(attraction)
	attraction.bind(magnet)


func _unhandled_input(event: InputEvent) -> void:
	if event is InputEventScreenTouch:
		if event.pressed:
			if _pointer == NO_POINTER:
				_begin(event.index, event.position)
		elif event.index == _pointer:
			_pointer = NO_POINTER
	elif event is InputEventScreenDrag:
		if event.index == _pointer:
			_current = event.position
	elif event is InputEventMouseButton:
		if event.button_index != MOUSE_BUTTON_LEFT:
			return
		if event.pressed:
			if _pointer == NO_POINTER:
				_begin(MOUSE_POINTER, event.position)
		elif _pointer == MOUSE_POINTER:
			_pointer = NO_POINTER
	elif event is InputEventMouseMotion:
		if _pointer == MOUSE_POINTER:
			_current = event.position


func _begin(pointer: int, pos: Vector2) -> void:
	_pointer = pointer
	_origin = pos
	_current = pos


# W A S D or the arrow keys, read by physical key so any keyboard layout works.
func _keyboard_stick() -> Vector2:
	var dir := Vector2.ZERO
	if Input.is_physical_key_pressed(KEY_W) or Input.is_physical_key_pressed(KEY_UP):
		dir.y -= 1.0
	if Input.is_physical_key_pressed(KEY_S) or Input.is_physical_key_pressed(KEY_DOWN):
		dir.y += 1.0
	if Input.is_physical_key_pressed(KEY_A) or Input.is_physical_key_pressed(KEY_LEFT):
		dir.x -= 1.0
	if Input.is_physical_key_pressed(KEY_D) or Input.is_physical_key_pressed(KEY_RIGHT):
		dir.x += 1.0
	return dir.normalized()


func _stick() -> Vector2:
	if _pointer == NO_POINTER:
		return _keyboard_stick()
	var size := get_viewport().get_visible_rect().size
	var radius := minf(size.x, size.y) * drag_radius_ratio
	var offset := _current - _origin
	var dist := offset.length()
	if dist > radius:
		_origin = _current - offset / dist * radius
		offset = _current - _origin
		dist = radius
	if dist < radius * dead_zone:
		return Vector2.ZERO
	return offset / dist * pow(dist / radius, response_exponent)


func _process(delta: float) -> void:
	delta = minf(delta, 0.05)
	var stick := _stick()
	var target := Vector3(stick.x, 0.0, stick.y) * max_speed
	var sharpness := acceleration_sharpness if target.length_squared() > 0.0001 else deceleration_sharpness
	var previous := velocity
	velocity = velocity.lerp(target, 1.0 - exp(-sharpness * delta))
	var raw_accel := (velocity - previous) / maxf(delta, 0.0001)
	_accel = _accel.lerp(raw_accel, 1.0 - exp(-14.0 * delta))

	var next := position + velocity * delta
	var limit := arena_half_extents - Vector2.ONE * arena_margin
	if absf(next.x) > limit.x:
		next.x = clampf(next.x, -limit.x, limit.x)
		velocity.x = 0.0
	if absf(next.z) > limit.y:
		next.z = clampf(next.z, -limit.y, limit.y)
		velocity.z = 0.0
	position = next
	magnet.apply_motion(velocity, _accel, delta)
