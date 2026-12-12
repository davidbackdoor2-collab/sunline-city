// Film grain, vignette and the way the edges of sight go when you are afraid.
shader_type canvas_item;

uniform sampler2D screen_tex : hint_screen_texture, filter_linear_mipmap;
uniform float dread = 0.0;
uniform float red = 0.0;
uniform float fade = 0.0;

void fragment() {
	vec2 uv = SCREEN_UV;
	vec2 c = uv - 0.5;
	float wob = dread * 0.0025 * sin(TIME * 1.3 + uv.y * 9.0);
	uv.x += wob;
	float ab = 0.0012 + dread * 0.008;
	vec3 col;
	col.r = texture(screen_tex, uv + c * ab).r;
	col.g = texture(screen_tex, uv).g;
	col.b = texture(screen_tex, uv - c * ab).b;
	float lum = dot(col, vec3(0.299, 0.587, 0.114));
	col = mix(col, vec3(lum) * vec3(0.95, 1.0, 1.05), 0.15 + dread * 0.45);
	float vig = 1.0 - smoothstep(0.25 - dread * 0.1, 0.85 - dread * 0.2, length(c * vec2(1.0, 0.85)));
	col *= mix(0.3, 1.0, vig);
	float g = fract(sin(dot(floor(uv * vec2(960.0, 540.0)) + fract(TIME * 7.13) * 91.7, vec2(12.9898, 78.233))) * 43758.5453);
	col += (g - 0.5) * (0.03 + dread * 0.06);
	col = mix(col, vec3(0.45, 0.0, 0.0), red);
	col = mix(col, vec3(0.0), fade);
	COLOR = vec4(col, 1.0);
}
