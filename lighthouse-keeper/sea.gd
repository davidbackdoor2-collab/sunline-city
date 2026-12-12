## Wave height and slope. Must match wave() in shaders/ocean.gdshader.

const WAVES: Array[Vector4] = [  # dir x, dir z, wavelength, amplitude
	Vector4(0.96, 0.29, 62.0, 0.9),
	Vector4(0.71, -0.70, 33.0, 0.5),
	Vector4(-0.20, 0.98, 18.0, 0.25),
	Vector4(0.67, 0.74, 9.5, 0.1),
]


## Returns (height, d/dx, d/dz).
static func sample(x: float, z: float, t: float, storm: float) -> Vector3:
	var r := Vector3.ZERO
	for w in WAVES:
		var k := TAU / w.z
		var ph := k * (w.x * x + w.y * z) - sqrt(9.8 * k) * t
		r.x += w.w * sin(ph)
		var c := w.w * k * cos(ph)
		r.y += c * w.x
		r.z += c * w.y
	return r * storm
