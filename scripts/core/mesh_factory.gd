class_name MeshFactory
extends RefCounted

enum Kind { NUT, BOLT, CUBE }

const SEGMENTS := 12

static var _mesh_cache: Dictionary = {}
static var _shape_cache: Dictionary = {}


class Builder:
	extends RefCounted

	var vertices := PackedVector3Array()
	var normals := PackedVector3Array()

	func tri(a: Vector3, b: Vector3, c: Vector3, outward: Vector3) -> void:
		var n := (b - a).cross(c - a)
		if n.length_squared() < 1e-10:
			return
		if n.dot(outward) > 0.0:
			var t := b
			b = c
			c = t
			n = -n
		var normal := -n.normalized()
		vertices.append(a)
		vertices.append(b)
		vertices.append(c)
		normals.append(normal)
		normals.append(normal)
		normals.append(normal)

	func quad(a: Vector3, b: Vector3, c: Vector3, d: Vector3, outward: Vector3) -> void:
		tri(a, b, c, outward)
		tri(a, c, d, outward)

	func build() -> ArrayMesh:
		var arrays := []
		arrays.resize(Mesh.ARRAY_MAX)
		arrays[Mesh.ARRAY_VERTEX] = vertices
		arrays[Mesh.ARRAY_NORMAL] = normals
		var mesh := ArrayMesh.new()
		mesh.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, arrays)
		return mesh


static func get_mesh(kind: int) -> ArrayMesh:
	if _mesh_cache.has(kind):
		return _mesh_cache[kind]
	var mesh: ArrayMesh
	match kind:
		Kind.NUT:
			mesh = hex_nut()
		Kind.BOLT:
			mesh = hex_bolt()
		_:
			mesh = bevel_cube(0.25, 0.08)
	_mesh_cache[kind] = mesh
	return mesh


static func get_shape(kind: int) -> Shape3D:
	if _shape_cache.has(kind):
		return _shape_cache[kind]
	var shape: Shape3D
	match kind:
		Kind.NUT:
			var cyl := CylinderShape3D.new()
			cyl.radius = 0.29
			cyl.height = 0.22
			shape = cyl
		Kind.BOLT:
			var cap := CapsuleShape3D.new()
			cap.radius = 0.2
			cap.height = 0.62
			shape = cap
		_:
			var box := BoxShape3D.new()
			box.size = Vector3.ONE * 0.5
			shape = box
	_shape_cache[kind] = shape
	return shape


static func hex_nut() -> ArrayMesh:
	var b := Builder.new()
	_hex_prism(b, 0.3, 0.11, 0.15, 0.13, 0.0)
	return b.build()


static func hex_bolt() -> ArrayMesh:
	var b := Builder.new()
	_hex_prism(b, 0.25, 0.07, 0.14, 0.0, 0.2)
	var profile: Array[Vector2] = [
		Vector2(0.11, 0.13), Vector2(0.11, 0.1), Vector2(0.085, 0.05), Vector2(0.11, 0.0),
		Vector2(0.085, -0.05), Vector2(0.11, -0.1), Vector2(0.085, -0.15), Vector2(0.11, -0.2),
		Vector2(0.085, -0.25), Vector2(0.11, -0.3), Vector2(0.06, -0.37),
	]
	_lathe(b, profile)
	var tip := Vector3(0.0, -0.37, 0.0)
	for i in SEGMENTS:
		var a0 := TAU * float(i) / SEGMENTS
		var a1 := TAU * float(i + 1) / SEGMENTS
		b.tri(tip, Vector3(cos(a0), 0.0, sin(a0)) * 0.06 + tip, Vector3(cos(a1), 0.0, sin(a1)) * 0.06 + tip, Vector3.DOWN)
	return b.build()


static func bevel_cube(half: float, bevel: float) -> ArrayMesh:
	var b := Builder.new()
	var signs := [-1.0, 1.0]
	for axis in 3:
		var u := (axis + 1) % 3
		var v := (axis + 2) % 3
		for sa in signs:
			var pts: Array[Vector3] = []
			for corner in [[-1.0, -1.0], [1.0, -1.0], [1.0, 1.0], [-1.0, 1.0]]:
				var s := Vector3.ZERO
				s[axis] = sa
				s[u] = corner[0]
				s[v] = corner[1]
				pts.append(_corner(s, axis, half, bevel))
			var out := Vector3.ZERO
			out[axis] = sa
			b.quad(pts[0], pts[1], pts[2], pts[3], out)
	for pair in [[0, 1, 2], [0, 2, 1], [1, 2, 0]]:
		var a: int = pair[0]
		var c: int = pair[1]
		var free: int = pair[2]
		for sa in signs:
			for sc in signs:
				var s0 := Vector3.ZERO
				s0[a] = sa
				s0[c] = sc
				s0[free] = -1.0
				var s1 := s0
				s1[free] = 1.0
				var out := Vector3.ZERO
				out[a] = sa
				out[c] = sc
				b.quad(_corner(s0, a, half, bevel), _corner(s1, a, half, bevel), _corner(s1, c, half, bevel), _corner(s0, c, half, bevel), out)
	for sx in signs:
		for sy in signs:
			for sz in signs:
				var s := Vector3(sx, sy, sz)
				b.tri(_corner(s, 0, half, bevel), _corner(s, 1, half, bevel), _corner(s, 2, half, bevel), s)
	return b.build()


static func _corner(sign_vec: Vector3, axis: int, half: float, bevel: float) -> Vector3:
	var p := sign_vec * (half - bevel)
	p[axis] = sign_vec[axis] * half
	return p


static func _hex_radius(angle: float, apothem: float) -> float:
	var sector := fposmod(angle, PI / 3.0) - PI / 6.0
	return apothem / cos(sector)


static func _hex_prism(b: Builder, apothem: float, half_h: float, chamfer: float, hole_radius: float, y_offset: float) -> void:
	var side_y := half_h * 0.62
	var top: Array[Vector3] = []
	var bottom: Array[Vector3] = []
	var side_top: Array[Vector3] = []
	var side_bottom: Array[Vector3] = []
	var hole_top: Array[Vector3] = []
	var hole_bottom: Array[Vector3] = []
	for i in SEGMENTS:
		var a := TAU * float(i) / SEGMENTS
		var dir := Vector3(cos(a), 0.0, sin(a))
		var r := _hex_radius(a, apothem)
		side_top.append(dir * r + Vector3(0.0, y_offset + side_y, 0.0))
		side_bottom.append(dir * r + Vector3(0.0, y_offset - side_y, 0.0))
		top.append(dir * r * (1.0 - chamfer) + Vector3(0.0, y_offset + half_h, 0.0))
		bottom.append(dir * r * (1.0 - chamfer) + Vector3(0.0, y_offset - half_h, 0.0))
		hole_top.append(dir * hole_radius + Vector3(0.0, y_offset + half_h, 0.0))
		hole_bottom.append(dir * hole_radius + Vector3(0.0, y_offset - half_h, 0.0))
	var center_top := Vector3(0.0, y_offset + half_h, 0.0)
	var center_bottom := Vector3(0.0, y_offset - half_h, 0.0)
	for i in SEGMENTS:
		var j := (i + 1) % SEGMENTS
		var mid_a := TAU * (float(i) + 0.5) / SEGMENTS
		var mid := Vector3(cos(mid_a), 0.0, sin(mid_a))
		b.quad(side_top[i], side_top[j], side_bottom[j], side_bottom[i], mid)
		b.quad(top[i], top[j], side_top[j], side_top[i], mid + Vector3.UP * 0.8)
		b.quad(bottom[i], bottom[j], side_bottom[j], side_bottom[i], mid + Vector3.DOWN * 0.8)
		if hole_radius > 0.0:
			b.quad(top[i], top[j], hole_top[j], hole_top[i], Vector3.UP)
			b.quad(bottom[i], bottom[j], hole_bottom[j], hole_bottom[i], Vector3.DOWN)
			b.quad(hole_top[i], hole_top[j], hole_bottom[j], hole_bottom[i], -mid)
		else:
			b.tri(center_top, top[i], top[j], Vector3.UP)
			b.tri(center_bottom, bottom[i], bottom[j], Vector3.DOWN)


static func _lathe(b: Builder, profile: Array[Vector2]) -> void:
	for p in profile.size() - 1:
		var r0 := profile[p].x
		var y0 := profile[p].y
		var r1 := profile[p + 1].x
		var y1 := profile[p + 1].y
		for i in SEGMENTS:
			var a0 := TAU * float(i) / SEGMENTS
			var a1 := TAU * float(i + 1) / SEGMENTS
			var d0 := Vector3(cos(a0), 0.0, sin(a0))
			var d1 := Vector3(cos(a1), 0.0, sin(a1))
			var mid := (d0 + d1).normalized()
			b.quad(d0 * r0 + Vector3(0.0, y0, 0.0), d1 * r0 + Vector3(0.0, y0, 0.0), d1 * r1 + Vector3(0.0, y1, 0.0), d0 * r1 + Vector3(0.0, y1, 0.0), mid)
