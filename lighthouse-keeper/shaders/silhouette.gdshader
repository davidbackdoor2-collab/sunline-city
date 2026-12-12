// Pure black shape that ignores the fog, seen only against lightning.
shader_type spatial;
render_mode unshaded, fog_disabled, shadows_disabled;

void fragment() {
	ALBEDO = vec3(0.0);
}
