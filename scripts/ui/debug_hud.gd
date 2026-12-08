class_name DebugHud
extends CanvasLayer

const REFRESH_INTERVAL := 0.25

var _label: Label
var _magnet: MagnetSystem
var _timer := 0.0
var _count := 0
var _radius := 0.0


func bind(magnet: MagnetSystem) -> void:
	_magnet = magnet
	magnet.size_changed.connect(_on_size_changed)


func _ready() -> void:
	_label = Label.new()
	_label.position = Vector2(32.0, 24.0)
	_label.add_theme_font_size_override("font_size", 34)
	_label.add_theme_color_override("font_color", Color(0.2, 0.21, 0.26))
	_label.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(_label)


func _on_size_changed(count: int, outer_radius: float) -> void:
	_count = count
	_radius = outer_radius


func _process(delta: float) -> void:
	_timer -= delta
	if _timer > 0.0:
		return
	_timer = REFRESH_INTERVAL
	var color_name: String = Palette.NAMES[_magnet.color_id] if _magnet != null else ""
	_label.text = "%s mıknatıs   Parça: %d   Çap: %.2f   FPS: %d" % [color_name, _count, _radius, Engine.get_frames_per_second()]
