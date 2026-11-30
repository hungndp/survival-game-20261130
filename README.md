# Emberfall Vale — Survive 7 Days: 3 biomes, day-night cold, wolves + wisps, gather-craft-build (12 recipes), 12 feats

[![make.fun](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/hungndp/survival-game-20261130/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/hungndp/survival-game-20261130/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200)

An original 2D canvas survival game, built for the make.fun best-survival-game bounty. No libraries, no network requests — plain static files under `game/`, playable in desktop Chrome.

**The game:** you are the keeper of the last ember in a wild vale. Gather wood, stone, fiber and berries by day; craft a campfire, torch, stone axe, shelter, walls and spike traps; cook meals at the fire. At night the cold bites and dusk wolves hunt — wisps drift in from Night 3. Survive to the dawn of **Day 7** and earn all **12 feats**.

## What's inside

- **3 biomes** — meadow, pinewood, ember flats — plus a reed pond, each with its own resources
- **Day/night rhythm** — a 150-second day with dawn, dusk and a dangerous night; darkness, firelight and torchlight are real light, and the cold drains warmth unless you stand by fire or shelter
- **Weather** — rain moves in on some days and makes the night colder
- **Threat AI with states** — wolves wander, chase, attack and flee; they keep away from lit campfires and are wounded by spike traps; walls block them; wisps hunt only at night; hares flee and can be hunted for meat
- **Gather → craft → answer danger** — 12 recipes (campfire, torch, stone axe, shelter, wooden wall, stone wall, spike trap, cooked meal, bandage, berry jam, dried meat, wooden spear); meals need a lit campfire; sleeping in a shelter skips the night at a hunger cost
- **Vitals that trade off** — health, hunger, stamina and warmth; sprinting spends stamina, starving and freezing both hurt
- **Feel & polish** — click-to-gather with hit feedback and floating pickups, swing arcs, bite flashes, a day dial, a live vale minimap (structures, wolves, you), toasts and feat banners
- **12 feats** — First Wood, First Fire, First Shelter, Night One, Wolf Repelled, Hunter, Trail Feast, Builder, Three Dawns, Five Dawns, Well Stocked, Vale Survivor

## How to play

| Input | Does |
|---|---|
| WASD / arrows | Move (hold Shift to sprint) |
| Click | Gather a tree, rock, bush or grass tuft — or strike a wolf, wisp or hare |
| C (or 1–8 in the panel) | Open the Craft & Build panel |
| E | Sleep beside your shelter at night (skips to dawn) |
| 4 / 5 / 6 | Eat a berry / cooked meal / use a bandage |
| Space | Swing at what you face |
| H | Help |
| R | Play again after the end screen |

## Run it

```sh
# serve game/ with any static server, then open http://localhost:8080
node --version   # 22.18+
python3 -m http.server 8080 --directory game
```

## Files

| File | One job |
|---|---|
| `game/index.html` | The page: canvas + module entry |
| `game/src/config.js` | Every tuning number and recipe |
| `game/src/random.js` | Seeded RNG and small math helpers |
| `game/src/world.js` | World generation: biomes, nodes, structures, threats |
| `game/src/entities.js` | Player movement/gathering/combat and creature AI |
| `game/src/crafting.js` | Recipes, eating, sleeping, the feat ledger |
| `game/src/input.js` | Keyboard + mouse, one object the loop reads |
| `game/src/audio.js` | Synthesized WebAudio effects, no audio files |
| `game/src/render.js` | All drawing: world, light, weather, HUD, panels |
| `game/src/main.js` | Orchestration: clock, vitals, camera, main loop |
| `main.ts` | The hand-in program: copies `game/` + `screenshots/` to `/output`, writes `dossier.json` |
| `vendor/makefun-game.ts` | The kit's dossier library, unchanged |

## Hand in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

`main.ts` runs twice in the grader and must write identical bytes; it does — it only copies files and writes the dossier the library computes.

## License

MIT — see [LICENSE](LICENSE).
