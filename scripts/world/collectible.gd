class_name Collectible
extends RigidBody3D

const LAYER_COLLECTIBLE := 2
const MASK_WORLD_AND_COLLECTIBLE := 3

static var _physics_material: PhysicsMaterial

var color_id := 0
var kind := MeshFactory.Kind.NUT
var attracted := false
var field_time := 0.0
var swirl_sign := 1.0
var visual: MeshInstance3D


static func _shared_physics_material() -> PhysicsMaterial:
	if _physics_material == null:
		_physics_material = PhysicsMaterial.new()
		_physics_material.friction = 0.8
		_physics_material.bounce = 0.18
	return _physics_material


func setup(p_kind: int, p_color_id: int, rng: RandomNumberGenerator) -> void:
	kind = p_kind
	color_id = p_color_id
	swirl_sign = 1.0 if rng.randf() < 0.5 else -1.0
	mass = 0.25
	continuous_cd = true
	linear_damp = 0.3
	angular_damp = 0.6
	collision_layer = LAYER_COLLECTIBLE
	collision_mask = MASK_WORLD_AND_COLLECTIBLE
	physics_material_override = _shared_physics_material()

	visual = MeshInstance3D.new()
	visual.mesh = MeshFactory.get_mesh(kind)
	visual.material_override = Palette.metal(color_id)
	add_child(visual)

	var shape := CollisionShape3D.new()
	shape.shape = MeshFactory.get_shape(kind)
	add_child(shape)


func begin_attraction(hop_velocity: float) -> void:
	attracted = true
	field_time = 0.0
	gravity_scale = 0.35
	sleeping = false
	apply_central_impulse(Vector3.UP * hop_velocity * mass)


func end_attraction() -> void:
	attracted = false
	gravity_scale = 1.0


func take_visual() -> MeshInstance3D:
	var mesh := visual
	visual = null
	return mesh
