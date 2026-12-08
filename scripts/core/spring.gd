class_name Spring3
extends RefCounted

const MAX_STEP := 1.0 / 90.0

var value := Vector3.ZERO
var velocity := Vector3.ZERO
var stiffness: float
var damping: float


func _init(p_stiffness: float = 120.0, p_damping_ratio: float = 0.8, p_value: Vector3 = Vector3.ZERO) -> void:
	stiffness = p_stiffness
	damping = 2.0 * p_damping_ratio * sqrt(p_stiffness)
	value = p_value


func step(target: Vector3, delta: float) -> Vector3:
	var steps := maxi(1, ceili(delta / MAX_STEP))
	var h := delta / float(steps)
	for _i in steps:
		velocity += ((target - value) * stiffness - velocity * damping) * h
		value += velocity * h
	return value
