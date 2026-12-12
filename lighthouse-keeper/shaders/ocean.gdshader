// Storm sea. wave() must match Sea.sample() in sea.gd: ships ride the same waves.
shader_type spatial;
render_mode specular_schlick_ggx;

uniform float wave_time = 0.0;
uniform float storm = 1.0;
uniform vec3 deep_color : source_color = vec3(0.004, 0.014, 0.02);
uniform vec3 crest_color : source_color = vec3(0.02, 0.06, 0.065);
uniform vec3 foam_color : source_color = vec3(0.62, 0.66, 0.66);
uniform sampler2D detail_normal : hint_normal, filter_linear_mipmap, repeat_enable;
uniform sampler2D foam_noise : filter_linear_mipmap, repeat_enable;
// Land and rock heights around the coast, 1024 m square centred on the lighthouse.
uniform sampler2D shore_tex : filter_linear, repeat_disable;

varying vec3 wpos;
varying float wave_h;

vec3 wave(vec2 p, float t) {
	vec4 W[4] = vec4[4](
		vec4(0.96, 0.29, 62.0, 0.9),
		vec4(0.71, -0.70, 33.0, 0.5),
		vec4(-0.20, 0.98, 18.0, 0.25),
		vec4(0.67, 0.74, 9.5, 0.1));
	vec3 r = vec3(0.0);
	for (int i = 0; i < 4; i++) {
		float k = 6.2831853 / W[i].z;
		float ph = k * dot(W[i].xy, p) - sqrt(9.8 * k) * t;
		r.x += W[i].w * sin(ph);
		float c = W[i].w * k * cos(ph);
		r.y += c * W[i].x;
		r.z += c * W[i].y;
	}
	return r * storm;
}

void vertex() {
	wpos = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz;
	vec3 w = wave(wpos.xz, wave_time);
	VERTEX.y += w.x;
	wpos.y += w.x;
	wave_h = w.x;
	NORMAL = normalize(vec3(-w.y, 1.0, -w.z));
}

void fragment() {
	vec2 p = wpos.xz;
	vec3 n1 = texture(detail_normal, p * 0.029 + vec2(wave_time * 0.011, wave_time * 0.006)).rgb;
	vec3 n2 = texture(detail_normal, p * 0.087 + vec2(-wave_time * 0.016, wave_time * 0.012)).rgb;
	NORMAL_MAP = mix(n1, n2, 0.5);
	NORMAL_MAP_DEPTH = 0.9;

	float fn = texture(foam_noise, p * 0.045 + vec2(wave_time * 0.01, 0.0)).r;
	float fn2 = texture(foam_noise, p * 0.16 - vec2(0.0, wave_time * 0.025)).r;
	float crest = smoothstep(0.55 * storm, 1.5 * storm, wave_h + fn * 0.9) * fn2 * 1.4;

	float land = texture(shore_tex, (p + 512.0) / 1024.0).r;
	// Surf: bands of foam that wash in towards the rock and fall back.
	float surge = 0.5 + 0.5 * sin(wave_time * 1.7 + land * 1.3 + fn * 5.0);
	float shore = smoothstep(-4.5 + surge * 2.0, 0.0, land);
	shore *= smoothstep(0.2, 0.55, fn2 + shore * 0.35);

	float foam = clamp(crest + shore, 0.0, 1.0);
	vec3 water = mix(deep_color, crest_color, clamp(wave_h * 0.35 + 0.4, 0.0, 1.0));
	ALBEDO = mix(water, foam_color, foam);
	ROUGHNESS = mix(0.07, 0.75, foam);
	SPECULAR = 0.5;
}
