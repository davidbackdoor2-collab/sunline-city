## Procedural meshes and materials. Nothing in the game is imported.

static var _tex := {}


static func noise_tex(freq: float, normal := false, size := 512) -> NoiseTexture2D:
	var key := "%s_%s_%s" % [freq, normal, size]
	if not _tex.has(key):
		var n := FastNoiseLite.new()
		n.noise_type = FastNoiseLite.TYPE_SIMPLEX_SMOOTH
		n.frequency = freq
		n.fractal_octaves = 5
		var t := NoiseTexture2D.new()
		t.width = size
		t.height = size
		t.seamless = true
		t.noise = n
		t.as_normal_map = normal
		t.bump_strength = 6.0
		t.generate_mipmaps = true
		_tex[key] = t
	return _tex[key]


static func shader_mat(path: String, params := {}) -> ShaderMaterial:
	var m := ShaderMaterial.new()
	m.shader = load(path)
	for k in params:
		m.set_shader_parameter(k, params[k])
	return m


static func mat(color: Color, rough := 0.6, metal := 0.0, emission := Color.BLACK, emit_energy := 0.0) -> StandardMaterial3D:
	var m := StandardMaterial3D.new()
	m.albedo_color = color
	m.roughness = rough
	m.metallic = metal
	if emit_energy > 0.0:
		m.emission_enabled = true
		m.emission = emission
		m.emission_energy_multiplier = emit_energy
	return m


static func mesh(m: Mesh, material: Material, pos := Vector3.ZERO, shadows := true) -> MeshInstance3D:
	var mi := MeshInstance3D.new()
	mi.mesh = m
	mi.material_override = material
	mi.position = pos
	if not shadows:
		mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	return mi


static func box(size: Vector3) -> BoxMesh:
	var b := BoxMesh.new()
	b.size = size
	return b


static func cyl(top: float, bottom: float, height: float, segs := 32, caps := true) -> CylinderMesh:
	var c := CylinderMesh.new()
	c.top_radius = top
	c.bottom_radius = bottom
	c.height = height
	c.radial_segments = segs
	c.cap_top = caps
	c.cap_bottom = caps
	return c


static func sphere(r: float, segs := 16) -> SphereMesh:
	var s := SphereMesh.new()
	s.radius = r
	s.height = r * 2.0
	s.radial_segments = segs
	s.rings = segs / 2
	return s


static func capsule(r: float, h: float) -> CapsuleMesh:
	var c := CapsuleMesh.new()
	c.radius = r
	c.height = h
	return c


## A jagged sea stack. Returns [mesh, highest point].
static func rock(rng: RandomNumberGenerator, radius: float, height: float) -> Array:
	var arrays := sphere(1.0, 28).get_mesh_arrays()
	var verts: PackedVector3Array = arrays[Mesh.ARRAY_VERTEX]
	var idx: PackedInt32Array = arrays[Mesh.ARRAY_INDEX]
	var n := FastNoiseLite.new()
	n.seed = rng.randi()
	n.frequency = 1.1
	n.fractal_octaves = 4
	var lean := Vector2(rng.randf_range(-0.3, 0.3), rng.randf_range(-0.3, 0.3))
	var top := Vector3.ZERO
	for i in verts.size():
		var v := verts[i]
		v *= 1.0 + n.get_noise_3dv(v * 1.3) * 0.55
		var up := maxf(v.y, 0.0)
		var taper := 1.0 - 0.55 * up
		v = Vector3(v.x * radius * taper + lean.x * up * radius, v.y * height, v.z * radius * taper + lean.y * up * radius)
		verts[i] = v
		if v.y > top.y:
			top = v
	# Smooth normals, welded across the sphere's UV seam.
	var acc := {}
	for t in range(0, idx.size(), 3):
		var a := verts[idx[t]]
		var fn := (verts[idx[t + 2]] - a).cross(verts[idx[t + 1]] - a)
		for k in 3:
			var key := Vector3i((verts[idx[t + k]] * 1000.0).round())
			acc[key] = acc.get(key, Vector3.ZERO) + fn
	var normals := PackedVector3Array()
	normals.resize(verts.size())
	for i in verts.size():
		normals[i] = (acc[Vector3i((verts[i] * 1000.0).round())] as Vector3).normalized()
	arrays[Mesh.ARRAY_VERTEX] = verts
	arrays[Mesh.ARRAY_NORMAL] = normals
	arrays[Mesh.ARRAY_TANGENT] = null
	var m := ArrayMesh.new()
	m.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, arrays)
	return [m, top]


## A clinker-built fishing boat hull, bow towards -Z, painted pale above the waterline.
static func hull(length: float, width: float, depth: float, freeboard: float) -> ArrayMesh:
	var st := SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	var rings: Array = []
	var n := 16
	for i in n + 1:
		var s := float(i) / n
		var z := lerpf(length * 0.5, -length * 0.5, s)
		var w: float
		if s > 0.55:
			w = width * 0.5 * sqrt(maxf(0.0, 1.0 - pow((s - 0.55) / 0.45, 2.0)))
		else:
			w = width * 0.5 * (0.8 + 0.2 * sin(s / 0.55 * PI * 0.5))
		var sheer := freeboard + pow(absf(s - 0.45), 2.0) * 1.6
		var keel := -depth * (1.0 - pow(absf(s * 2.0 - 1.0), 6.0) * 0.4)
		rings.append([Vector3(-w, sheer, z), Vector3(-w * 0.9, keel * 0.35, z), Vector3(0, keel, z),
				Vector3(w * 0.9, keel * 0.35, z), Vector3(w, sheer, z)])
	var paint := Color(0.42, 0.4, 0.36)
	var tar := Color(0.05, 0.04, 0.035)
	var cols := [paint, tar, tar, tar, paint]
	var quad := func(a: Vector3, b: Vector3, c: Vector3, d: Vector3, ca: Color, cb: Color, cc: Color, cd: Color):
		for p in [[a, ca], [b, cb], [c, cc], [a, ca], [c, cc], [d, cd]]:
			st.set_color(p[1])
			st.add_vertex(p[0])
	for i in n:
		var r0: Array = rings[i]
		var r1: Array = rings[i + 1]
		for j in 4:
			quad.call(r0[j], r0[j + 1], r1[j + 1], r1[j], cols[j], cols[j + 1], cols[j + 1], cols[j])
		var deck := Color(0.16, 0.12, 0.08)
		quad.call(r0[0], r1[0], r1[4], r0[4], deck, deck, deck, deck)
	var st_r: Array = rings[0]
	for tri in [[2, 1, 0], [2, 0, 4], [2, 4, 3]]:
		for k in tri:
			st.set_color(tar)
			st.add_vertex(st_r[k])
	st.index()
	st.generate_normals()
	return st.commit()


## A thin, too-tall figure. Returns the root node; "face" child holds the eyes.
static func figure(body_mat: Material, eye_mat: Material, scale := 1.0) -> Node3D:
	var root := Node3D.new()
	var body := Node3D.new()
	body.rotation.x = -0.12
	root.add_child(body)
	body.add_child(mesh(capsule(0.17, 0.95), body_mat, Vector3(0, 1.45, 0)))
	body.add_child(mesh(capsule(0.2, 0.5), body_mat, Vector3(0, 1.85, 0.02)))
	for side in [-1.0, 1.0]:
		var leg := mesh(capsule(0.075, 1.15), body_mat, Vector3(0.1 * side, 0.58, 0))
		root.add_child(leg)
		var arm := mesh(capsule(0.055, 1.25), body_mat, Vector3(0.27 * side, 1.38, 0.05))
		arm.rotation.z = 0.08 * side
		arm.name = "ArmL" if side < 0.0 else "ArmR"
		body.add_child(arm)
	var head := Node3D.new()
	head.name = "Head"
	head.position = Vector3(0, 2.2, -0.06)
	head.rotation = Vector3(0.35, 0, 0.25)
	body.add_child(head)
	var skull := mesh(sphere(0.13, 16), body_mat)
	skull.scale = Vector3(0.9, 1.25, 1.0)
	head.add_child(skull)
	for side in [-1.0, 1.0]:
		head.add_child(mesh(sphere(0.018, 8), eye_mat, Vector3(0.045 * side, 0.02, -0.115), false))
	root.scale = Vector3.ONE * scale
	return root
