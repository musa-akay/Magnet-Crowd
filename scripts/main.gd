extends Node3D

@export var arena_half_extents := Vector2(17.0, 26.0)
@export var start_position := Vector3(0.0, 0.55, 20.0)
@export var player_color: Palette.Id = Palette.Id.CORAL


func _ready() -> void:
	ArenaBuilder.build(self, arena_half_extents)

	var player := PlayerController.new()
	player.arena_half_extents = arena_half_extents
	player.position = start_position
	player.color_id = player_color
	add_child(player)

	var collectibles := CollectibleManager.new()
	collectibles.arena_half_extents = arena_half_extents
	add_child(collectibles)
	collectibles.populate(player_color, start_position)

	var camera := CameraController.new()
	camera.fov = 48.0
	camera.far = 200.0
	add_child(camera)
	camera.current = true
	camera.bind(player)

	var hud := DebugHud.new()
	add_child(hud)
	hud.bind(player.magnet)
