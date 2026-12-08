class_name ArenaBuilder
extends RefCounted

const WALL_HEIGHT := 0.55
const WALL_THICKNESS := 0.8


static func build(root: Node3D, half_extents: Vector2) -> void:
	_build_environment(root)
	_build_light(root)
	_build_floor(root, half_extents)
	_build_walls(root, half_extents)


static func _build_environment(root: Node3D) -> void:
	var sky_material := ProceduralSkyMaterial.new()
	sky_material.sky_top_color = Color(0.72, 0.8, 0.9)
	sky_material.sky_horizon_color = Color(0.96, 0.92, 0.85)
	sky_material.ground_horizon_color = Color(0.96, 0.92, 0.85)
	sky_material.ground_bottom_color = Color(0.78, 0.73, 0.66)
	sky_material.sun_angle_max = 20.0
	var sky := Sky.new()
	sky.sky_material = sky_material

	var env := Environment.new()
	env.background_mode = Environment.BG_SKY
	env.sky = sky
	env.ambient_light_source = Environment.AMBIENT_SOURCE_SKY
	env.ambient_light_energy = 0.9
	env.reflected_light_source = Environment.REFLECTION_SOURCE_SKY
	env.tonemap_mode = Environment.TONE_MAPPER_FILMIC
	env.tonemap_white = 6.0
	env.glow_enabled = true
	env.glow_intensity = 0.6
	env.glow_bloom = 0.04
	env.glow_hdr_threshold = 1.1
	env.fog_enabled = true
	env.fog_light_color = Color(0.95, 0.91, 0.85)
	env.fog_density = 0.0095
	env.adjustment_enabled = true
	env.adjustment_contrast = 1.06
	env.adjustment_saturation = 1.08

	var world_env := WorldEnvironment.new()
	world_env.environment = env
	root.add_child(world_env)


static func _build_light(root: Node3D) -> void:
	var sun := DirectionalLight3D.new()
	sun.rotation_degrees = Vector3(-58.0, -32.0, 0.0)
	sun.light_energy = 1.15
	sun.light_color = Color(1.0, 0.96, 0.9)
	sun.shadow_enabled = true
	sun.shadow_blur = 1.6
	sun.directional_shadow_mode = DirectionalLight3D.SHADOW_ORTHOGONAL
	sun.directional_shadow_max_distance = 50.0
	root.add_child(sun)


static func _build_floor(root: Node3D, half_extents: Vector2) -> void:
	var shader_material := ShaderMaterial.new()
	shader_material.shader = load("res://shaders/floor.gdshader")
	shader_material.set_shader_parameter("half_extents", half_extents)

	var body := StaticBody3D.new()
	body.collision_layer = 1
	body.collision_mask = 0
	var plane := PlaneMesh.new()
	plane.size = (half_extents + Vector2.ONE * 6.0) * 2.0
	var mesh := MeshInstance3D.new()
	mesh.mesh = plane
	mesh.material_override = shader_material
	body.add_child(mesh)
	var shape := CollisionShape3D.new()
	var box := BoxShape3D.new()
	box.size = Vector3(plane.size.x, 1.0, plane.size.y)
	shape.shape = box
	shape.position.y = -0.5
	body.add_child(shape)
	root.add_child(body)


static func _build_walls(root: Node3D, half_extents: Vector2) -> void:
	var material := StandardMaterial3D.new()
	material.albedo_color = Color(0.2, 0.21, 0.26)
	material.metallic = 0.9
	material.roughness = 0.3
	material.rim_enabled = true
	material.rim = 0.2
	var specs := [
		[Vector3(0.0, 0.0, -half_extents.y), Vector3(half_extents.x * 2.0 + WALL_THICKNESS * 2.0, 0.0, WALL_THICKNESS)],
		[Vector3(0.0, 0.0, half_extents.y), Vector3(half_extents.x * 2.0 + WALL_THICKNESS * 2.0, 0.0, WALL_THICKNESS)],
		[Vector3(-half_extents.x, 0.0, 0.0), Vector3(WALL_THICKNESS, 0.0, half_extents.y * 2.0)],
		[Vector3(half_extents.x, 0.0, 0.0), Vector3(WALL_THICKNESS, 0.0, half_extents.y * 2.0)],
	]
	for spec in specs:
		var pos: Vector3 = spec[0]
		var size: Vector3 = spec[1]
		var body := StaticBody3D.new()
		body.collision_layer = 1
		body.collision_mask = 0
		body.position = pos
		var shape := CollisionShape3D.new()
		var box := BoxShape3D.new()
		box.size = Vector3(size.x, 8.0, size.z)
		shape.shape = box
		shape.position.y = 4.0
		body.add_child(shape)
		var box_mesh := BoxMesh.new()
		box_mesh.size = Vector3(size.x, WALL_HEIGHT, size.z)
		var mesh := MeshInstance3D.new()
		mesh.mesh = box_mesh
		mesh.material_override = material
		mesh.position.y = WALL_HEIGHT * 0.5
		body.add_child(mesh)
		root.add_child(body)
