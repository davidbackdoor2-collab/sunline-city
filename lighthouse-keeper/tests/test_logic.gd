extends SceneTree
# Headless self-check: godot --headless --path . -s tests/test_logic.gd  (exits 1 on failure)

var fails := 0


func check(ok: bool, what: String) -> void:
	print(("ok   " if ok else "FAIL ") + what)
	if not ok:
		fails += 1


func _initialize() -> void:
	var main = load("res://main.tscn").instantiate()
	root.add_child(main)
	await process_frame
	check(main.land_h(0, 0) > 4.0, "lighthouse stands on land")
	check(main.land_h(main.BUOY.x, main.BUOY.z) < -2.0, "buoy is in open water")
	for d in main.DOCKS:
		check(main.land_h(d.x, d.z) < -1.5, "dock %s is in water" % d)
	check(main.rocks.size() > 30, "the Teeth were placed (%d)" % main.rocks.size())

	# The story moves on when the keeper turns the lamp, and a boat comes in.
	main.state = "play"
	main._start_chapter(main.LAMP_CH)
	main.aim_time = 2.5
	main._update_story(0.1)
	check(main.chapter == main.HORN and main.chapter_ships.size() == 1, "turning the lamp starts the story")
	main.chapter_ships[0].wreck()
	main._update_story(0.1)
	main._update_story(0.1)
	check(main.chapter == main.BELL and main.checkpoint == main.BELL, "a lost boat does not end the game; the story goes on")
	main._start_chapter(main.GUIDE)
	check(main.checkpoint == main.HORN, "a restart from the guide chapter respawns its boat")
	for s0 in main.ships:
		s0.queue_free()
	main.ships.clear()
	main.lost = 0

	# The bell: walking to the stair door brings the knocking, then the door chapter.
	main._start_chapter(main.BELL)
	main.player.position = Vector3(0, 28, 3.3)
	for i in 160:
		main._update_story(0.1)
	check(main.chapter == main.DOOR, "going to the stair door after the bell leads on to the door chapter")
	# Winding the clockwork: the lamp dies, and the stalker comes while you wind.
	main._start_chapter(main.WIND)
	for i in 60:
		main._update_story(0.1)
	check(main.lamp_power < 0.1 and main.beam_spot() == null, "the lamp runs down")
	main.wind = 0.5
	main._update_story(0.1)
	check(main.story_flag, "winding halfway brings the stalker up the stairs")
	main.stalker.vanish()
	main.wind = 1.0
	for i in 50:
		main._update_story(0.1)
	check(main.lamp_power == 1.0 and main.chapter == main.SEA_CH, "a wound lamp burns again and the story moves on")

	# The ghost boat ignores the light, and is revealed when the beam holds on it.
	main._start_chapter(main.GHOST)
	var g = main.ghost
	g.position = Vector3(0, 0, -200)
	main.lamp_dir = (Vector3(0, 0, -200) - main.LAMP).normalized()
	var h0: float = g.heading
	var kids: int = g.get_child_count()
	for i in 25:
		main._update_story(0.1)
		g.tick(0.1, 0.0, 1.0, main.beam_spot())
	check(absf(g.heading - h0) < 0.001, "the ghost boat does not follow the light")
	check(main.story_mark > 0.0 and g.get_child_count() == kids + 4, "holding the beam on it reveals the drowned crew")
	main.stalker_enabled = false

	# A boat that sees the beam turns towards it.
	main.spawn_timer = 999.0
	var s = main.Ship.new()
	s.wrecked.connect(main._on_wrecked)
	main.add_child(s)
	s.position = Vector3(0, 0, -400)
	s.heading = 0.0
	var spot := Vector3(60, 0, -380)
	for i in 120:
		s.tick(1.0 / 30.0, 0.0, 1.0, spot)
	check(s.heading < -0.5, "boat steers towards the light (heading %.2f)" % s.heading)

	# A boat sailing onto a rock is wrecked.
	var rk: Dictionary = main.rocks[0]
	s.position = Vector3(rk.x, 0, rk.z + rk.r + 12.0)
	s.heading = 0.0  # due north, straight at the rock
	main.lamp_dir = Vector3.UP  # no beam to follow
	main.ships.append(s)
	for i in 200:
		main._update_ships(1.0 / 30.0)
	check(s.state == main.Ship.WRECKED and main.lost == 1, "boat wrecks on the Teeth")

	# The stalker is hidden behind the watch room, seen in the open.
	var st = main.stalker
	main.player.position = Vector3(0, 28, -3.6)
	main.player.yaw = PI  # facing south, towards the door
	main.player.pitch = 0.0
	st.appear(0.0)
	st.angle = 0.0
	st._place()
	await process_frame
	check(not st.is_seen(), "stalker at the door is hidden behind the watch room")
	st.angle = PI + 0.9
	st._place()
	var cam: Camera3D = main.player.camera
	main.player.rotation.y = 0.0
	cam.look_at(st.global_position + Vector3(0, 2.0, 0))
	check(st.is_seen(), "stalker in the open is seen")
	quit(1 if fails else 0)
