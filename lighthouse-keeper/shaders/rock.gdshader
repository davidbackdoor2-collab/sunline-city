// Wet, weathered rock for the Teeth, the headland and the coast. Grass on flat tops when grass > 0.
shader_type spatial;

uniform sampler2D noise_tex : filter_linear_mipmap, repeat_enable;
uniform float grass = 0.0;
uniform float bump = 1.6;
uniform vec3 stone_a : source_color = vec3(0.07, 0.068, 0.064);
uniform vec3 stone_b : source_color = vec3(0.17, 0.16, 0.15);

varying vec3 wpos;
varying vec3 wnorm;

float tri(vec3 p, vec3 n, float s) {
	vec3 w = pow(abs(n), vec3(4.0));
	w /= (w.x + w.y + w.z);
	return texture(noise_tex, p.zy * s).r * w.x + texture(noise_tex, p.xz * s).r * w.y + texture(noise_tex, p.xy * s).r * w.z;
}

void vertex() {
	wpos = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz;
	wnorm = normalize((MODEL_MATRIX * vec4(NORMAL, 0.0)).xyz);
}

void fragment() {
	vec3 n = normalize(wnorm);
	float h = tri(wpos, n, 0.035) * 0.55 + tri(wpos, n, 0.21) * 0.3 + tri(wpos, n, 0.9) * 0.15;

	// Bump from the height field (surface gradient method).
	vec3 dpdx = dFdx(wpos);
	vec3 dpdy = dFdy(wpos);
	float dhx = dFdx(h) * bump;
	float dhy = dFdy(h) * bump;
	vec3 r1 = cross(dpdy, n);
	vec3 r2 = cross(n, dpdx);
	float det = dot(dpdx, r1);
	vec3 nb = normalize(abs(det) * n - sign(det) * (dhx * r1 + dhy * r2));
	NORMAL = normalize((VIEW_MATRIX * vec4(nb, 0.0)).xyz);

	float wet = 1.0 - smoothstep(0.3, 5.0, wpos.y);
	vec3 col = mix(stone_a, stone_b, smoothstep(0.3, 0.75, h));
	col = mix(col, vec3(0.025, 0.04, 0.03), wet * 0.85);
	float flat_top = smoothstep(0.75, 0.92, nb.y) * grass * smoothstep(1.5, 4.0, wpos.y);
	col = mix(col, vec3(0.035, 0.05, 0.03) * (0.7 + h * 0.6), flat_top);
	ALBEDO = col * (1.0 - wet * 0.35);
	// Everything is wet in the storm; the waterline is slick.
	ROUGHNESS = clamp(mix(0.55, 0.18, wet) + (h - 0.5) * 0.3 + flat_top * 0.3, 0.1, 1.0);
}
