// Painted lighthouse masonry: red and white bands, streaked with rust and salt.
shader_type spatial;

uniform sampler2D noise_tex : filter_linear_mipmap, repeat_enable;
uniform bool stripes = true;
uniform vec3 white : source_color = vec3(0.72, 0.7, 0.64);
uniform vec3 red : source_color = vec3(0.42, 0.045, 0.035);

varying vec3 wpos;
varying vec3 wnorm;

void vertex() {
	wpos = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz;
	wnorm = normalize((MODEL_MATRIX * vec4(NORMAL, 0.0)).xyz);
}

void fragment() {
	float ang = atan(wpos.x, wpos.z);
	vec2 cyl = vec2(ang * 3.0, wpos.y);
	float streak = texture(noise_tex, cyl * vec2(0.5, 0.025)).r;
	float blot = texture(noise_tex, cyl * vec2(0.9, 0.3)).r;
	float band = stripes ? step(0.5, fract(wpos.y / 11.0)) : 0.0;
	vec3 col = mix(white, red, band);
	// Rust runs down from the top, grime climbs from the sea.
	float grime = smoothstep(0.45, 0.8, streak) * 0.6 + (1.0 - smoothstep(0.0, 9.0, wpos.y)) * 0.6;
	col *= 1.0 - clamp(grime, 0.0, 0.8);
	col = mix(col, vec3(0.2, 0.09, 0.04), smoothstep(0.62, 0.8, blot) * 0.5);
	ALBEDO = col;
	ROUGHNESS = 0.35 + blot * 0.35;
	// Pitted paint: bump from the blot noise (surface gradient method).
	float h = blot * 0.03;
	vec3 n = normalize(wnorm);
	vec3 dpdx = dFdx(wpos);
	vec3 dpdy = dFdy(wpos);
	vec3 r1 = cross(dpdy, n);
	vec3 r2 = cross(n, dpdx);
	float det = dot(dpdx, r1);
	vec3 nb = normalize(abs(det) * n - sign(det) * (dFdx(h) * r1 + dFdy(h) * r2));
	NORMAL = normalize((VIEW_MATRIX * vec4(nb, 0.0)).xyz);
}
