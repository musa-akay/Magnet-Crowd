class_name MagnetSystem
extends Node3D

signal piece_absorbed(color_id: int)
signal wrong_color_hit(color_id: int)
signal size_changed(piece_count: int, outer_radius: float)

const GOLDEN_ANGLE := 2.399963229728653
const CONTACT_MASK := 2

@export_enum("Mercan", "Kobalt", "Hardal", "Zümrüt") var color_id := 0
@export_group("Shell")
@export var core_radius := 0.55
@export var shell_gap := 0.36
@export var shell_flatten := 0.72
@export var slot_jitter := 0.05
@export_group("Field")
@export var base_attract_radius := 3.4
@export var attract_growth_per_shell := 0.45
@export_group("Spring feel")
@export var piece_stiffness_min := 170.0
@export var piece_stiffness_max := 250.0
@export var piece_damping_ratio := 0.55
@export var inertia_lag := 0.05
@export var max_tilt := 0.45
@export var tilt_per_accel := 0.018
@export var tilt_per_speed := 0.012
@export_group("Reactions")
@export var absorb_kick := 0.35
@export var wrong_push_speed := 6.5
@export var wrong_kick := 0.9

var attraction_area: Area3D
var attract_radius := 3.4
var outer_radius := 0.55

var _contact_area: Area3D
var _attract_shape: SphereShape3D
var _contact_shape: SphereShape3D
var _visual: Node3D
var _shell_root: Node3D
var _core: MeshInstance3D
var _ring_a: MeshInstance3D
var _ring_b: MeshInstance3D
var _field: MeshInstance3D
var _ring_material: StandardMaterial3D
var _field_material: ShaderMaterial
var _tilt := Spring3.new(220.0, 0.42)
var _squash := Spring3.new(260.0, 0.35, Vector3.ONE)
var _field_scale := Spring3.new(70.0, 0.6, Vector3.ONE * 3.4)
var _tilt_target := Vector3.ZERO
var _accel := Vector3.ZERO
var _flash := 0.0
var _time := 0.0
var _pieces: Array[MeshInstance3D] = []
var _springs: Array[Spring3] = []
var _phases := PackedFloat32Array()
var _slots: Array[Vector3] = []
var _rng := RandomNumberGenerator.new()


func _ready() -> void:
	_rng.randomize()
	_build_visuals()
	_build_areas()
	_refresh_size()


func piece_count() -> int:
	return _pieces.size()


func apply_motion(velocity: Vector3, accel: Vector3, _delta: float) -> void:
	_accel = accel
	var raw := Vector3(accel.z, 0.0, -accel.x) * tilt_per_accel + Vector3(velocity.z, 0.0, -velocity.x) * tilt_per_speed
	_tilt_target = raw.limit_length(max_tilt)


func _process(delta: float) -> void:
	delta = minf(delta, 0.05)
	_time += delta
	_visual.rotation = _tilt.step(_tilt_target, delta)
	_visual.scale = _squash.step(Vector3.ONE, delta)
	_core.rotate_y(delta * 0.6)
	_ring_a.rotate_y(delta * 1.1)
	_ring_b.rotate_y(-delta * 0.8)
	_flash = maxf(0.0, _flash - delta * 3.0)
	_ring_material.emission_energy_multiplier = 1.6 + _flash * 4.0 + 0.15 * sin(_time * 2.4)
	_update_pieces(delta)
	_update_field(delta)


func _build_visuals() -> void:
	_visual = Node3D.new()
	add_child(_visual)

	var core_material := StandardMaterial3D.new()
	core_material.albedo_color = Color(0.13, 0.14, 0.18)
	core_material.metallic = 1.0
	core_material.roughness = 0.24
	core_material.rim_enabled = true
	core_material.rim = 0.25
	_core = MeshInstance3D.new()
	_core.mesh = MeshFactory.bevel_cube(0.36, 0.17)
	_core.material_override = core_material
	_visual.add_child(_core)

	_ring_material = StandardMaterial3D.new()
	_ring_material.albedo_color = Palette.COLORS[color_id]
	_ring_material.emission_enabled = true
	_ring_material.emission = Palette.COLORS[color_id]
	_ring_material.emission_energy_multiplier = 1.6
	_ring_material.metallic = 0.4
	_ring_material.roughness = 0.35
	var torus := TorusMesh.new()
	torus.inner_radius = 0.5
	torus.outer_radius = 0.58
	torus.rings = 40
	torus.ring_segments = 10
	_ring_a = MeshInstance3D.new()
	_ring_a.mesh = torus
	_ring_a.material_override = _ring_material
	_ring_a.rotation_degrees = Vector3(38.0, 0.0, 0.0)
	_visual.add_child(_ring_a)
	_ring_b = MeshInstance3D.new()
	_ring_b.mesh = torus
	_ring_b.material_override = _ring_material
	_ring_b.rotation_degrees = Vector3(-38.0, 0.0, 90.0)
	_visual.add_child(_ring_b)

	_shell_root = Node3D.new()
	_visual.add_child(_shell_root)

	_field_material = ShaderMaterial.new()
	_field_material.shader = load("res://shaders/field_ring.gdshader")
	_field_material.set_shader_parameter("tint", Palette.COLORS[color_id])
	var plane := PlaneMesh.new()
	plane.size = Vector2(2.0, 2.0)
	_field = MeshInstance3D.new()
	_field.mesh = plane
	_field.material_override = _field_material
	_field.top_level = true
	_field.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	add_child(_field)


func _build_areas() -> void:
	attraction_area = Area3D.new()
	attraction_area.collision_layer = 0
	attraction_area.collision_mask = CONTACT_MASK
	attraction_area.monitorable = false
	_attract_shape = SphereShape3D.new()
	var attract_cs := CollisionShape3D.new()
	attract_cs.shape = _attract_shape
	attraction_area.add_child(attract_cs)
	add_child(attraction_area)

	_contact_area = Area3D.new()
	_contact_area.collision_layer = 0
	_contact_area.collision_mask = CONTACT_MASK
	_contact_area.monitorable = false
	_contact_shape = SphereShape3D.new()
	var contact_cs := CollisionShape3D.new()
	contact_cs.shape = _contact_shape
	_contact_area.add_child(contact_cs)
	add_child(_contact_area)
	_contact_area.body_entered.connect(_on_contact)


func _on_contact(body: Node3D) -> void:
	var piece := body as Collectible
	if piece == null:
		return
	if piece.color_id == color_id:
		_absorb(piece)
	else:
		_repel(piece)


func _absorb(piece: Collectible) -> void:
	var mesh := piece.take_visual()
	if mesh == null:
		return
	var carried := piece.linear_velocity
	mesh.reparent(_shell_root, true)
	piece.queue_free()

	var index := _pieces.size()
	var slot := _slot(index)
	var spring := Spring3.new(_rng.randf_range(piece_stiffness_min, piece_stiffness_max), piece_damping_ratio, mesh.position)
	spring.velocity = _shell_root.global_basis.inverse() * (carried * 0.35)
	_pieces.append(mesh)
	_springs.append(spring)
	_phases.append(_rng.randf() * TAU)

	var outward := slot.normalized()
	var target_basis := Quaternion(Vector3.UP, outward)
	if piece.kind == MeshFactory.Kind.CUBE:
		target_basis = Quaternion.from_euler(Vector3(_rng.randf() * TAU, _rng.randf() * TAU, _rng.randf() * TAU))
	else:
		target_basis = target_basis * Quaternion(Vector3.UP, _rng.randf() * TAU)
		var wobble_axis := Vector3(_rng.randf_range(-1.0, 1.0), 0.0, _rng.randf_range(-1.0, 1.0)).normalized()
		target_basis = Quaternion(wobble_axis, _rng.randf_range(0.0, 0.22)) * target_basis

	var tween := mesh.create_tween().set_parallel(true)
	tween.tween_property(mesh, "quaternion", target_basis, 0.42).set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_OUT)
	mesh.scale = Vector3.ONE * 1.3
	tween.tween_property(mesh, "scale", Vector3.ONE * 0.9, 0.38).set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_OUT)

	_squash.velocity += Vector3(0.6, -1.4, 0.6) * absorb_kick * 4.0
	_refresh_size()
	piece_absorbed.emit(color_id)


func _repel(piece: Collectible) -> void:
	var away := piece.global_position - global_position
	away.y = 0.0
	away = away.normalized() if away.length_squared() > 0.0001 else Vector3.FORWARD
	piece.sleeping = false
	piece.linear_velocity = (away + Vector3.UP * 0.55).normalized() * wrong_push_speed
	piece.angular_velocity = Vector3(_rng.randf_range(-8.0, 8.0), _rng.randf_range(-8.0, 8.0), _rng.randf_range(-8.0, 8.0))
	_squash.velocity += Vector3(-away.x * 0.5, 1.0, -away.z * 0.5) * wrong_kick * 4.0
	_flash = 1.0
	wrong_color_hit.emit(piece.color_id)


func _update_pieces(delta: float) -> void:
	var lag := Vector3(-_accel.x, 0.0, -_accel.z) * inertia_lag
	for i in _pieces.size():
		var slot := _slots[i]
		var reach := slot.length() / maxf(outer_radius, 0.01)
		var phase := _phases[i]
		var breathe := Vector3(sin(_time * 1.7 + phase), cos(_time * 1.3 + phase * 1.7), sin(_time * 1.1 + phase * 0.6)) * 0.012
		var target := slot + lag * reach * reach + breathe
		_pieces[i].position = _springs[i].step(target, delta)


func _update_field(delta: float) -> void:
	var pulse := 1.0 + 0.025 * sin(_time * 3.1) + 0.012 * sin(_time * 1.3)
	var scale_value := _field_scale.step(Vector3.ONE * attract_radius, delta).x * pulse
	_field.global_position = Vector3(global_position.x, 0.03, global_position.z)
	_field.scale = Vector3(scale_value, 1.0, scale_value)


func _refresh_size() -> void:
	var count := _pieces.size()
	var shells := 0 if count == 0 else _shell_of(count - 1) + 1
	outer_radius = core_radius + shell_gap * shells
	attract_radius = base_attract_radius + attract_growth_per_shell * shells
	_apply_radii.call_deferred(core_radius + shell_gap * (shells + 1) + 0.05, attract_radius)
	size_changed.emit(count, outer_radius)


func _apply_radii(contact: float, attract: float) -> void:
	_contact_shape.radius = contact
	_attract_shape.radius = attract


func _capacity(shell: int) -> int:
	return int(round(6.0 * pow(float(shell + 1), 1.6))) + 4


func _shell_of(index: int) -> int:
	var shell := 0
	var first := 0
	while index >= first + _capacity(shell):
		first += _capacity(shell)
		shell += 1
	return shell


func _stride(capacity: int) -> int:
	var stride := int(round(capacity * 0.618))
	while _gcd(stride, capacity) != 1:
		stride += 1
	return stride


func _gcd(a: int, b: int) -> int:
	while b != 0:
		var t := b
		b = a % b
		a = t
	return a


func _slot(index: int) -> Vector3:
	while _slots.size() <= index:
		var i := _slots.size()
		var shell := _shell_of(i)
		var first := 0
		for s in shell:
			first += _capacity(s)
		var capacity := _capacity(shell)
		var k := ((i - first) * _stride(capacity)) % capacity
		var y := 1.0 - 2.0 * (float(k) + 0.5) / float(capacity)
		var r := sqrt(maxf(0.0, 1.0 - y * y))
		var theta := GOLDEN_ANGLE * float(k) + float(shell) * 1.7
		var dir := Vector3(cos(theta) * r, y * shell_flatten, sin(theta) * r)
		var radius := (core_radius + shell_gap * float(shell + 1)) * (1.0 + _rng.randf_range(-slot_jitter, slot_jitter))
		_slots.append(dir * radius)
	return _slots[index]
