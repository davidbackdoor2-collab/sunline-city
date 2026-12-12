extends SceneTree
## Headless check of the cook-and-serve loop. Run:
##   godot --headless --path . --script res://tests/test_shift.gd
## Exits 1 on any failure.

var fails := 0


func check(ok: bool, what: String) -> void:
	if ok:
		print("ok   ", what)
	else:
		fails += 1
		printerr("FAIL ", what)


func _initialize() -> void:
	root.add_child(load("res://main.tscn").instantiate())
	_run.call_deferred()  # _ready runs once the tree starts


func _run() -> void:
	var m = root.get_child(root.get_child_count() - 1)
	var g0: Node = m.grill_bodies[0]

	check(m.order_matches(["patty", "bun"], ["bun", "patty"]), "stacking order does not matter")
	check(not m.order_matches(["bun", "patty"], ["bun", "patty", "cheese"]), "missing cheese is wrong")

	m.interact("raw")
	check(m.held == "raw", "take raw patty")
	m.interact("grill", g0)
	check(m.held == "" and m.grill[0] == 0.0, "patty goes on grill")
	m.tick(m.COOK_AT + 0.5)
	m.interact("grill", g0)
	check(m.held == "cooked", "patty cooks")
	m.interact("plate")
	m.interact("bun")
	m.interact("plate")
	check(m.plate == ["patty", "bun"], "build burger on plate")
	m.interact("plate")
	check(m.held == "plate", "pick up plate")

	var c: Dictionary = m.spawn_customer(["bun", "patty"])
	c.state = "wait"
	m.interact("customer", c.body)
	check(m.cash >= 7.0 and m.served == 1 and m.held == "" and m.plate.is_empty(), "serving pays and clears plate")
	check(c.state == "leave", "served customer leaves")

	m.interact("raw")
	m.interact("grill", g0)
	m.tick(m.BURN_AT + 1.0)
	m.interact("grill", g0)
	check(m.held == "burnt", "patty burns if left")
	m.interact("plate")
	check(m.plate.is_empty() and m.held == "burnt", "burnt patty refused on plate")
	m.interact("trash")
	check(m.held == "", "trash empties hands")

	var cash0: float = m.cash
	m.time_left = 0.1
	m.tick(0.2)
	check(m.over and m.passed == (cash0 >= m.goal), "shift ends at closing time")
	m.next_shift()
	check(not m.over and m.day == 1 and m.cash == 0.0, "failed day retries")

	quit(1 if fails else 0)
