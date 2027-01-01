# Horse Champions: Ride to Glory

A playable browser-based horse-racing game with procedural 3D horses, tracks, menus, training, challenges, progression, audio, and persistent saves.

## Run

No build step is required. Serve this directory with any static HTTP server, for example:

```sh
python3 -m http.server 4173 --bind 0.0.0.0
```

Then open the served URL in a modern browser with WebGL enabled. Three.js is vendored locally, so the game does not need a CDN or network connection after the files are loaded.

## Controls

- **W / Up arrow** — gallop
- **S / Down arrow** — brake
- **A / D or Left / Right arrows** — steer
- **Shift** — sprint (uses stamina)
- **Space** — jump
- **P / Escape** — pause or resume

Touch controls appear on touch devices.

## Included

- Horse selection, stable purchases, upgrades, equipment, and cosmetic coat skins
- Championship, training, challenge, weekly, and rotating limited-time races
- Checkpoint gates, obstacles, jump streaks, standings, and multiple camera modes
- Keyboard and touch racing, responsive HUD, procedural audio, and LocalStorage saves

Saves use the `horseChampions.save.v2` LocalStorage key.
