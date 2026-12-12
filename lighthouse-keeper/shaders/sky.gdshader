// Storm sky: low churning cloud, a drowned moon, and lightning that lights the cloud from within.
shader_type sky;

uniform float flash = 0.0;
uniform float dawn = 0.0;
uniform sampler2D cloud_noise : filter_linear_mipmap, repeat_enable;

void sky() {
	vec3 d = EYEDIR;
	float up = clamp(d.y, 0.0, 1.0);
	vec3 col = mix(vec3(0.03, 0.036, 0.046), vec3(0.008, 0.01, 0.016), pow(up, 0.6));
	vec2 uv = d.xz / max(d.y + 0.08, 0.06) * 0.25;
	float c = texture(cloud_noise, uv + vec2(TIME * 0.006, TIME * 0.003)).r * 0.65
			+ texture(cloud_noise, uv * 2.7 - vec2(TIME * 0.011, 0.0)).r * 0.35;
	c = smoothstep(0.25, 0.85, c);
	vec3 moon_dir = normalize(vec3(-0.45, 0.32, -0.83));
	float m = max(dot(d, moon_dir), 0.0);
	float glow = pow(m, 30.0) * 0.12 + pow(m, 6.0) * 0.03;
	col += vec3(0.5, 0.6, 0.7) * glow * (1.0 - c * 0.85);
	col += vec3(0.025, 0.03, 0.04) * c * (0.4 + pow(m, 4.0));
	col += vec3(0.55, 0.62, 0.85) * flash * (0.25 + c * 1.4);
	col = mix(col, vec3(0.38, 0.4, 0.42) * (0.6 + c * 0.4), dawn);
	if (d.y < 0.0) {
		col = mix(col, vec3(0.006, 0.01, 0.014) + flash * vec3(0.2, 0.22, 0.3), smoothstep(0.0, -0.08, d.y));
	}
	COLOR = col;
}
