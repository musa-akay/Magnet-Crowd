shader_type spatial;
render_mode unshaded, blend_add, depth_draw_never, cull_disabled;

uniform vec4 tint : source_color = vec4(1.0, 0.35, 0.37, 1.0);
uniform float ring_width = 0.035;
uniform float fill_strength = 0.07;
uniform float flow_speed = 0.6;

void fragment() {
	vec2 p = UV * 2.0 - 1.0;
	float d = length(p);
	float edge = 1.0 - smoothstep(1.0 - ring_width, 1.0, d);
	float inner = smoothstep(1.0 - ring_width * 2.5, 1.0 - ring_width, d);
	float ring = edge * inner;
	float angle = atan(p.y, p.x);
	float flow = 0.65 + 0.35 * sin(angle * 5.0 + TIME * flow_speed * 6.0);
	float fill = (1.0 - smoothstep(0.0, 1.0, d)) * fill_strength;
	ALBEDO = tint.rgb;
	ALPHA = (ring * 0.75 * flow + fill) * tint.a;
}
