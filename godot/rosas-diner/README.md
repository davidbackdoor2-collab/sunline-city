# Rosa's Diner (Godot 4.7)

A first-person short-order cook simulator set in Sunline City. Make the diner's rent before closing time.

**Run:** open this folder in Godot 4.7 and press F5, or `godot --path godot/rosas-diner`.

**Play:** take a raw patty from the fridge, grill it (5 s cooks it, 12 s burns it), then build each customer's order on the plate at the Pass: bun, patty, cheese, lettuce, in any order. Pick up the plate and serve the customer. Faster service earns bigger tips; customers who wait too long walk out. Each day pays more rent and brings more customers with bigger orders.

WASD move · Mouse look · E or click to use · Esc frees the mouse · Enter starts the next day

**Test:** `godot --headless --path godot/rosas-diner --script res://tests/test_shift.gd` exits 1 if the cook-and-serve rules break.
