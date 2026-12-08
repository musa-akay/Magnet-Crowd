class_name Palette
extends RefCounted

enum Id { CORAL, COBALT, MUSTARD, EMERALD }

const COLORS: Array[Color] = [
	Color(1.0, 0.353, 0.373),
	Color(0.228, 0.525, 1.0),
	Color(1.0, 0.745, 0.043),
	Color(0.024, 0.839, 0.627),
]
const NAMES: Array[String] = ["Mercan", "Kobalt", "Hardal", "Zümrüt"]
const COUNT := 4

static var _metal_cache: Dictionary = {}


static func metal(id: int) -> StandardMaterial3D:
	if _metal_cache.has(id):
		return _metal_cache[id]
	var m := StandardMaterial3D.new()
	m.albedo_color = COLORS[id]
	m.metallic = 0.8
	m.metallic_specular = 0.7
	m.roughness = 0.32
	m.rim_enabled = true
	m.rim = 0.3
	m.rim_tint = 0.6
	m.emission_enabled = true
	m.emission = COLORS[id]
	m.emission_energy_multiplier = 0.07
	_metal_cache[id] = m
	return m
