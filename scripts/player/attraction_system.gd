class_name AttractionSystem
extends Node

@export var pull_acceleration := 42.0
@export var proximity_exponent := 1.7
@export var proximity_gain := 2.4
@export var base_pull := 0.3
@export var swirl_ratio := 0.4
@export var anticipation_time := 0.12
@export var hop_velocity := 2.4
@export var max_pull_speed := 14.0

var _magnet: MagnetSystem
var _tracked: Array[Collectible] = []


func bind(magnet: MagnetSystem) -> void:
	_magnet = magnet
	magnet.attraction_area.body_entered.connect(_on_body_entered)
	magnet.attraction_area.body_exited.connect(_on_body_exited)


func _on_body_entered(body: Node3D) -> void:
	var piece := body as Collectible
	if piece == null or piece.color_id != _magnet.color_id or piece.attracted:
		return
	piece.begin_attraction(hop_velocity)
	_tracked.append(piece)


func _on_body_exited(body: Node3D) -> void:
	var piece := body as Collectible
	if piece == null:
		return
	_tracked.erase(piece)
	if is_instance_valid(piece):
		piece.end_attraction()


func _physics_process(delta: float) -> void:
	if _tracked.is_empty():
		return
	var center := _magnet.global_position
	var field_radius := _magnet.attract_radius
	for piece in _tracked:
		piece.field_time += delta
		if piece.field_time < anticipation_time:
			continue
		var to_center := center - piece.global_position
		var dist := to_center.length()
		if dist < 0.001:
			continue
		var dir := to_center / dist
		var proximity := clampf(1.0 - dist / field_radius, 0.0, 1.0)
		var accel := pull_acceleration * (base_pull + proximity_gain * pow(proximity, proximity_exponent))
		var tangent := Vector3.UP.cross(dir) * piece.swirl_sign
		piece.apply_central_force((dir + tangent * swirl_ratio) * accel * piece.mass)
		var speed := piece.linear_velocity.length()
		if speed > max_pull_speed:
			piece.linear_velocity *= max_pull_speed / speed
