## Every sound in the game, synthesised at start-up so the project needs no audio files.

const RATE := 22050
static var _cache := {}
static var _rng := RandomNumberGenerator.new()


static func get_sound(sound_name: String) -> AudioStreamWAV:
	if not _cache.has(sound_name):
		_rng.seed = hash(sound_name)
		var gen := {
			"wind": _wind, "rain": _rain, "surf": _surf, "thunder": _thunder, "horn": _horn,
			"crash": _crash, "wail": _wail, "bell": _bell, "heartbeat": _heartbeat,
			"whisper": _whisper, "creak": _creak, "step": _step, "scare": _scare, "hiss": _hiss, "knock": _knock,
		}
		_cache[sound_name] = (gen[sound_name] as Callable).call()
	return _cache[sound_name]


static func _wav(s: PackedFloat32Array, loop := false) -> AudioStreamWAV:
	if loop:  # cross-fade the tail into the head so the loop has no click
		var f := RATE / 4
		var n := s.size()
		for i in f:
			var k := float(i) / f
			s[i] = s[i] * k + s[n - f + i] * (1.0 - k)
		s.resize(n - f)
	var b := PackedByteArray()
	b.resize(s.size() * 2)
	for i in s.size():
		b.encode_s16(i * 2, int(clampf(s[i], -1.0, 1.0) * 32767.0))
	var w := AudioStreamWAV.new()
	w.format = AudioStreamWAV.FORMAT_16_BITS
	w.mix_rate = RATE
	w.data = b
	if loop:
		w.loop_mode = AudioStreamWAV.LOOP_FORWARD
		w.loop_end = s.size()
	return w


static func _buf(seconds: float) -> PackedFloat32Array:
	var s := PackedFloat32Array()
	s.resize(int(seconds * RATE))
	return s


static func _a(fc: float) -> float:  # one-pole low-pass coefficient
	return 1.0 - exp(-TAU * fc / RATE)


static func _n() -> float:
	return _rng.randf() * 2.0 - 1.0


static func _wind() -> AudioStreamWAV:
	var s := _buf(9.0)
	var lp1 := 0.0
	var lp2 := 0.0
	var ph := 0.0
	for i in s.size():
		var t := float(i) / RATE
		var gust := 0.5 + 0.3 * sin(TAU * t / 9.0) + 0.2 * sin(TAU * t * 3.0 / 9.0 + 1.0)
		lp1 += _a(250.0 + 700.0 * gust) * (_n() - lp1)
		lp2 += _a(180.0 + 400.0 * gust) * (lp1 - lp2)
		ph += TAU * (380.0 + 90.0 * gust) / RATE
		s[i] = lp2 * (1.2 + 1.8 * gust) + sin(ph) * 0.03 * gust * gust
	return _wav(s, true)


static func _rain() -> AudioStreamWAV:
	var s := _buf(4.0)
	var lp := 0.0
	var drop := 0.0
	for i in s.size():
		var x := _n()
		lp += _a(1500.0) * (x - lp)
		if _rng.randf() < 0.004:
			drop = _rng.randf_range(0.2, 0.6)
		drop *= 0.93
		s[i] = (x - lp) * 0.22 + _n() * drop * 0.3
	return _wav(s, true)


static func _surf() -> AudioStreamWAV:
	var s := _buf(10.0)
	var lp := 0.0
	var lp2 := 0.0
	for i in s.size():
		var t := float(i) / RATE
		var env := pow(0.5 + 0.5 * sin(TAU * t / 5.0 - PI * 0.5), 3.0)
		lp += _a(300.0 + 900.0 * env) * (_n() - lp)
		lp2 += _a(90.0) * (_n() - lp2)
		s[i] = lp * (0.25 + env * 1.4) + lp2 * 1.5
	return _wav(s, true)


static func _thunder() -> AudioStreamWAV:
	var s := _buf(7.0)
	var lp := 0.0
	var lp2 := 0.0
	var swell := 1.0
	for i in s.size():
		var t := float(i) / RATE
		if _rng.randf() < 0.0004:
			swell = _rng.randf_range(0.6, 1.4)
		lp += _a(140.0 + 900.0 * exp(-t * 6.0)) * (_n() - lp)
		lp2 += _a(60.0) * (lp - lp2)
		var env := exp(-t * 0.55) * (1.0 - exp(-t * 30.0)) * swell
		s[i] = (lp * 2.5 + lp2 * 6.0) * env + _n() * exp(-t * 14.0) * 0.4
	return _wav(s)


static func _horn() -> AudioStreamWAV:
	var s := _buf(4.0)
	var ph := 0.0
	var lp := 0.0
	for i in s.size():
		var t := float(i) / RATE
		ph += TAU * (78.0 + sin(t * 5.0) * 0.6) / RATE
		var x := 0.0
		for k in range(1, 8):
			x += sin(ph * k) / k
		lp += _a(500.0) * (x - lp)
		s[i] = lp * 0.55 * smoothstep(0.0, 0.35, t) * (1.0 - smoothstep(3.0, 4.0, t))
	return _wav(s)


static func _crash() -> AudioStreamWAV:
	var s := _buf(3.0)
	var gate := 0.0
	var lp := 0.0
	for i in s.size():
		var t := float(i) / RATE
		if _rng.randf() < 0.002 * exp(-t * 1.5):
			gate = _rng.randf_range(0.5, 1.0)
		gate *= 0.9993
		lp += _a(1800.0) * (_n() - lp)
		s[i] = lp * gate * 0.9 + sin(TAU * 48.0 * t) * exp(-t * 3.0) * 0.8 + _n() * exp(-t * 20.0) * 0.6
	return _wav(s)


static func _wail() -> AudioStreamWAV:  # far-off cries from the water
	var s := _buf(4.0)
	var phs := [0.0, 0.0, 0.0]
	var base := [560.0, 470.0, 640.0]
	var lp := 0.0
	for i in s.size():
		var t := float(i) / RATE
		var x := 0.0
		for v in 3:
			var f: float = base[v] * (1.0 - 0.45 * t / 4.0) + sin(t * (5.0 + v) + v) * 14.0
			phs[v] += TAU * f / RATE
			x += sin(phs[v]) + 0.3 * sin(phs[v] * 2.0)
		x *= smoothstep(0.0, 0.4 + 0.0, t) * (1.0 - smoothstep(2.0, 4.0, t))
		lp += _a(900.0) * (x + _n() * 0.2 - lp)
		s[i] = lp * 0.2
	return _wav(s)


static func _bell() -> AudioStreamWAV:
	var s := _buf(4.5)
	var parts := [[1.0, 1.0, 1.2], [2.0, 0.5, 1.8], [2.42, 0.4, 2.5], [3.0, 0.3, 3.0], [4.18, 0.2, 4.2]]
	for i in s.size():
		var t := float(i) / RATE
		var x := 0.0
		for p in parts:
			x += sin(TAU * 330.0 * p[0] * t) * p[1] * exp(-t * p[2])
		s[i] = x * 0.3 * (1.0 - exp(-t * 400.0))
	return _wav(s)


static func _heartbeat() -> AudioStreamWAV:
	var s := _buf(1.25)
	for i in s.size():
		var t := float(i) / RATE
		var x := 0.0
		for beat in [0.0, 0.3]:
			var u: float = t - beat
			if u >= 0.0:
				x += sin(TAU * 52.0 * u) * exp(-u * 16.0) * (1.0 if beat == 0.0 else 0.7)
		s[i] = x * 0.9
	return _wav(s, true)


static func _whisper() -> AudioStreamWAV:
	var s := _buf(7.0)
	var lp1 := 0.0
	var lp2 := 0.0
	var wob := 0.0
	for i in s.size():
		var t := float(i) / RATE
		var x := _n()
		lp1 += _a(3200.0) * (x - lp1)
		lp2 += _a(700.0) * (x - lp2)
		wob += _a(3.0) * (_n() - wob)
		var syl := pow(absf(sin(TAU * 3.7 * t + wob * 40.0)), 3.0)
		var phrase := 0.5 + 0.5 * sin(TAU * t / 7.0 * 2.0)
		s[i] = (lp1 - lp2) * syl * phrase * 1.4
	return _wav(s, true)


static func _creak() -> AudioStreamWAV:
	var s := _buf(2.0)
	var next := 0.0
	var pulses: Array = []
	for i in s.size():
		var t := float(i) / RATE
		if t >= next and t < 1.7:
			pulses.append(t)
			next = t + 1.0 / (25.0 + 50.0 * sin(t * 2.0) * sin(t * 2.0) + _rng.randf() * 10.0)
		var x := 0.0
		for p in pulses.slice(-6):
			var u: float = t - p
			x += sin(TAU * 520.0 * u) * exp(-u * 60.0) + sin(TAU * 1270.0 * u) * exp(-u * 120.0) * 0.4
		s[i] = x * 0.35
	return _wav(s)


static func _step() -> AudioStreamWAV:
	var s := _buf(0.3)
	var lp := 0.0
	for i in s.size():
		var t := float(i) / RATE
		lp += _a(1400.0) * (_n() - lp)
		s[i] = lp * exp(-t * 28.0) * 1.6 + sin(TAU * 85.0 * t) * exp(-t * 35.0) * 0.6
	return _wav(s)


static func _scare() -> AudioStreamWAV:
	var s := _buf(1.8)
	var fs := [311.0, 329.0, 466.0, 698.0, 1047.0]
	for i in s.size():
		var t := float(i) / RATE
		var x := _n() * 0.5
		for f in fs:
			x += fmod(t * f * (1.0 + t * 0.2), 1.0) * 2.0 - 1.0
		s[i] = clampf(x * 0.5, -1.0, 1.0) * smoothstep(0.0, 0.02, t) * (1.0 - smoothstep(1.0, 1.8, t))
	return _wav(s)


static func _hiss() -> AudioStreamWAV:
	var s := _buf(1.2)
	var lp := 0.0
	for i in s.size():
		var t := float(i) / RATE
		var x := _n()
		lp += _a(2500.0) * (x - lp)
		s[i] = (x - lp) * smoothstep(0.0, 0.15, t) * exp(-t * 3.0) * 0.9
	return _wav(s)


static func _knock() -> AudioStreamWAV:  # a fist on wood, from the other side
	var s := _buf(0.4)
	var lp := 0.0
	for i in s.size():
		var t := float(i) / RATE
		lp += _a(600.0) * (_n() - lp)
		s[i] = (lp * 2.0 + sin(TAU * 72.0 * t) * 0.9) * exp(-t * 22.0)
	return _wav(s)
