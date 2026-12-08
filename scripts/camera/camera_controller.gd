class_name CameraController
extends Camera3D

@export var pitch_degrees := 70.0
@export var base_distance := 20.0
@export var zoom_per_unit_radius := 3.0
@export var look_ahead := 0.28
@export var follow_stiffness := 38.0
@export var zoom_stiffness := 14.0

var _target: PlayerController
var _follow: Spring3
var _zoom: Spring3
var _desired_distance := 20.0


func bind(player: PlayerController) -> void:
	_target = player
	_desired_distance = base_distance
	_follow = Spring3.new(follow_stiffness, 1.0, _focus())
	_zoom = Spring3.new(zoom_stiffness, 1.0, Vector3(base_distance * _view_scale(), 0.0, 0.0))
	rotation_degrees = Vector3(-pitch_degrees, 0.0, 0.0)
	player.magnet.size_changed.connect(_on_size_changed)
	_place(0.0)


func _focus() -> Vector3:
	var p := _target.global_position + _target.velocity * look_ahead
	p.y = 0.0
	return p


func _on_size_changed(_count: int, outer_radius: float) -> void:
	_desired_distance = base_distance + maxf(0.0, outer_radius - 0.55) * zoom_per_unit_radius


# Portrait screens see far less to the sides: widen the view and pull back so roughly the
# same width of arena stays visible.
func _view_scale() -> float:
	var size := get_viewport().get_visible_rect().size
	var aspect := size.x / maxf(size.y, 1.0)
	if aspect >= 1.0:
		fov = 48.0
		return 1.0
	fov = 54.0
	return minf(1.75, 1.0 + (1.0 - aspect) * 1.25)


func _process(delta: float) -> void:
	if _target != null:
		_place(minf(delta, 0.05))


func _place(delta: float) -> void:
	var focus := _follow.step(_focus(), delta)
	var dist := _zoom.step(Vector3(_desired_distance * _view_scale(), 0.0, 0.0), delta).x
	var pitch := deg_to_rad(pitch_degrees)
	global_position = focus + Vector3(0.0, sin(pitch), cos(pitch)) * dist
