class_name CollectibleManager
extends Node3D

const GOLDEN_ANGLE := 2.399963229728653

@export var cluster_count := 22
@export var pieces_per_cluster := Vector2i(5, 9)
@export var cluster_spacing := 0.62
@export var cluster_separation := 4.6
@export var player_color_weight := 0.5
@export var foreign_in_cluster := 0.12
@export var drop_height := 0.5
@export var arena_half_extents := Vector2(17.0, 26.0)
@export var start_clear_radius := 4.5

var spawned := 0
var _rng := RandomNumberGenerator.new()


func populate(player_color: int, start_position: Vector3, seed_value: int = 0) -> void:
	if seed_value == 0:
		_rng.randomize()
	else:
		_rng.seed = seed_value
	var centers: Array[Vector2] = []
	var limit := arena_half_extents - Vector2.ONE * 3.0
	var start_xz := Vector2(start_position.x, start_position.z)
	var attempts := 0
	while centers.size() < cluster_count and attempts < cluster_count * 40:
		attempts += 1
		var candidate := Vector2(_rng.randf_range(-limit.x, limit.x), _rng.randf_range(-limit.y, limit.y))
		if candidate.distance_to(start_xz) < start_clear_radius:
			continue
		var clear := true
		for c in centers:
			if c.distance_to(candidate) < cluster_separation:
				clear = false
				break
		if clear:
			centers.append(candidate)
	for center in centers:
		_spawn_cluster(center, _pick_color(player_color))


func _pick_color(player_color: int) -> int:
	if _rng.randf() < player_color_weight:
		return player_color
	var others: Array[int] = []
	for id in Palette.COUNT:
		if id != player_color:
			others.append(id)
	return others[_rng.randi() % others.size()]


func _pick_kind() -> int:
	var roll := _rng.randf()
	if roll < 0.36:
		return MeshFactory.Kind.NUT
	if roll < 0.72:
		return MeshFactory.Kind.BOLT
	return MeshFactory.Kind.CUBE


func _spawn_cluster(center: Vector2, color_id: int) -> void:
	var count := _rng.randi_range(pieces_per_cluster.x, pieces_per_cluster.y)
	var base_angle := _rng.randf() * TAU
	for i in count:
		var radius := sqrt(float(i)) * cluster_spacing
		var angle := base_angle + GOLDEN_ANGLE * float(i)
		var pos := Vector3(center.x + cos(angle) * radius, drop_height + _rng.randf() * 0.35, center.y + sin(angle) * radius)
		var id := color_id
		if i > 0 and _rng.randf() < foreign_in_cluster:
			id = (color_id + 1 + _rng.randi() % (Palette.COUNT - 1)) % Palette.COUNT
		var piece := Collectible.new()
		piece.setup(_pick_kind(), id, _rng)
		add_child(piece)
		piece.position = pos
		piece.rotation = Vector3(_rng.randf() * TAU, _rng.randf() * TAU, _rng.randf() * TAU)
		spawned += 1
