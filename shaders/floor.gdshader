shader_type spatial;

uniform vec3 base_color : source_color = vec3(0.93, 0.9, 0.85);
uniform vec3 accent_color : source_color = vec3(0.85, 0.81, 0.75);
uniform float tile_size = 2.0;
uniform vec2 half_extents = vec2(17.0, 26.0);

varying vec3 world_pos;

void vertex() {
	world_pos = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz;
}

void fragment() {
	vec2 g = world_pos.xz / tile_size;
	vec2 cell = floor(g);
	float checker = mod(cell.x + cell.y, 2.0);
	vec2 f = abs(fract(g) - 0.5);
	float seam = smoothstep(0.465, 0.5, max(f.x, f.y));
	vec3 col = mix(base_color, accent_color, checker * 0.55);
	col = mix(col, accent_color * 0.9, seam * 0.45);
	vec2 q = abs(world_pos.xz) / half_extents;
	col *= 1.0 - 0.14 * smoothstep(0.55, 1.1, max(q.x, q.y));
	ALBEDO = col;
	ROUGHNESS = 0.88;
	METALLIC = 0.0;
}
