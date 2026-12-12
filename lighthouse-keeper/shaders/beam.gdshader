// The lamp's beam: a soft additive cone that fades with distance and where it meets the sea.
shader_type spatial;
render_mode blend_add, unshaded, cull_disabled, depth_draw_never, shadows_disabled;

uniform vec3 color : source_color = vec3(1.0, 0.84, 0.6);
uniform float intensity = 0.13;
uniform float length_m = 320.0;
uniform sampler2D depth_tex : hint_depth_texture;
uniform sampler2D noise_tex : filter_linear_mipmap, repeat_enable;

varying float along;

void vertex() {
	along = VERTEX.y / length_m + 0.5;
}

void fragment() {
	float edge = pow(abs(dot(NORMAL, VIEW)), 2.5);
	float fade = pow(1.0 - along, 1.6) * smoothstep(0.0, 0.015, along);
	float depth = texture(depth_tex, SCREEN_UV).r;
	vec4 v = INV_PROJECTION_MATRIX * vec4(SCREEN_UV * 2.0 - 1.0, depth, 1.0);
	float scene_z = -v.z / v.w;
	float soft = clamp((scene_z + VERTEX.z) / 6.0, 0.0, 1.0);
	float dust = 0.55 + 0.45 * texture(noise_tex, vec2(UV.x * 3.0, along * 5.0 - TIME * 0.06)).r;
	ALBEDO = color;
	ALPHA = clamp(intensity * edge * fade * soft * dust, 0.0, 1.0);
}
