# Saltmoor Light

A first-person horror game for Godot 4.5+. It is the night of the 14th of November, 1893. You keep the light on Saltmoor Head, and the fishing boats are coming home blind through a storm, straight at the rocks the locals call the Teeth.

**Play:** open this folder in Godot 4.5 or later (Import, pick `project.godot`), then press F5. It needs the Forward+ renderer (Vulkan, Direct3D 12 or Metal) for the volumetric fog.

Tom Ashe kept the light for thirty-one years, until three nights ago he stopped answering the bell. You have been sent up to finish his watch. Something else is finishing it too.

The game is one continuous night told in chapters. Your current objective is shown at the top of the screen and the keeper's thoughts appear as subtitles. There are no scores or counters. Boats you lose stay lost and change how the night ends, but the story goes on.

- Hold the **left mouse button** and the heavy lamp turns slowly to where you look. A boat that sees the beam on the water steers for it.
- **WASD** walks the gallery, the mouse looks, **Esc** frees the mouse.
- When you hear the stair door, find what came through it and hold it in your gaze. It only moves while you are not looking. If it reaches you, you start again from the beginning of that chapter.

Everything is made in code: the sea, rocks, coast, village, boats and figures are procedural meshes and shaders, and every sound is synthesised when the game starts. There are no asset files.

| File | What it does |
|---|---|
| `main.gd` | Builds the world and runs the story: chapters, lamp, boats, lightning, dread, endings |
| `ship.gd` | A boat: sails on, follows the beam, wrecks or docks |
| `stalker.gd` | The thing on the stairs |
| `player.gd` | First-person keeper on the gallery |
| `build.gd` | Procedural meshes (rocks, hulls, figures) and materials |
| `sfx.gd` | Synthesised wind, rain, surf, thunder, horns, bells and worse |
| `sea.gd` | Wave heights, shared with `shaders/ocean.gdshader` so boats ride the waves |
| `shaders/` | Sea, sky, rock, tower paint, lamp beam, post effects |

`tests/test_logic.gd` checks the rules headlessly: `godot --headless --path . -s tests/test_logic.gd`
