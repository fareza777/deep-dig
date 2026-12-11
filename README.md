# DEEP DIG — Blocky Mining & Trading

An instant-play 3D mining game for the browser. Click **PLAY** and you are on the plot,
digging for ore. No splash screen, no tutorial, no install.

![Start screen](screenshots/start.png)

![Gameplay](screenshots/gameplay.png)

## What you do

- Dig straight down through a 16×16 destructible block plot (5 depth layers).
- Go down on the rope (SHIFT to slide, SPACE to climb). It is free and has 3 anchors. The jet
  only lifts you up and burns fuel, so use the rope to get down and the jet to clear a step.
  Watch the oxygen and the heat.
- Deposit loot in the big open **Home Warehouse** (live stock bins and a storage board you can
  read from the plot), sell it at the **Trading Counter**, then buy better gear at the
  **Upgrade Bench** and dig deeper.

## Features

- **Blocky, Roblox-style look** — chunky low-poly world, crisp block grid, glowing ore veins,
  soft bloom, animated props and a clean custom HUD.
- **A different wall on every layer** — topsoil, clay, limestone, basalt and thermal rock each
  have their own texture, corner shadows (ambient occlusion) and a block border. The fog colour,
  fog distance and light level follow your depth, so the tunnel closes in as you go down.
  Fresh tunnels also get mineral veins in the layer colour, and the vignette darkens with depth.
- **Item icons and floating pickups** — every material has its own SVG icon (rock, ore, gem,
  geode, fossil, crystal). Break a block and a chip pops up at the spot with the icon, name
  and value, then floats for about two seconds before it fades. The backpack panel (I) lists
  everything with the same icons. Ore that faces an open cave sparkles, so you can spot it
  from down the tunnel.
- **Rope down, jet up** — the first block you open under your feet anchors a rope. You descend
  slowly on it, slide with SHIFT, climb with SPACE, all without fuel. The jet is a short lift
  that burns fuel and refills when you stand on solid ground. Three rope anchors at a time.
- **Tools you buy and swap** — the bench sells four tools: steel shovel, iron pickaxe, power
  drill and thermal jack. Each one trades off: the shovel is quick on soil, the drill and jack
  break wider pockets but slow your walk and add heat while they run. The equipped tool is
  shown in the top bar and can be changed any time at the bench or with the tool button.
- **A real dig animation** — every swing has a wind-up, a strike and a recover. The miner leans
  into the hit, the body twists, the tool flashes at the impact point, chips fly and the dig
  bar pulses on each strike. The block itself cracks in three stages before it breaks.
- **Caves, caches and gas** — cave pockets pull you sideways off the main shaft. Supply caches
  pay cash on the spot; green gas pockets hiss and cost oxygen (and sometimes drop sulfur).
  Every side cave holds fresh air and a loose ore sample, once per cave.
- **Mine dressing** — every five blocks down a narrow shaft you get a timber support frame with
  a small lamp. A mine cart, rails, a headframe with a pulley and a swinging bucket sit at the
  shaft mouth, and dug rock leaves pebbles on the floor.
- **A busy surface** — the plot sits in a fenced field with grass tufts, flowers, bushes and
  trees. A windmill turns, a water tower stands on the rise, birds circle overhead, a conveyor
  carries ore, a flag waves, the warehouse chimney smokes and a wall clock keeps time inside.
- **Contracts in a chain** — the counter offers an ordered run of deliveries that walks from
  copper down to diamond. Each one has its own reward, and the full line pays a $1,200 bonus.
- **Depth licences** — passing 5, 10, 17, 26 and 34 m pays a licence bonus once, so a new
  depth record always pays out.
- **Emergency oxygen** — buy up to three canisters at the bench. One burns automatically when
  your oxygen drops under 6%, so a long run has a safety net.
- **Quick sell** — sell one ore type from its own row, or sell everything at once.
- **Run summary** — after a run back to the surface you get a card with depth, best ore, earnings
  and blocks mined.
- **Five layers** — Topsoil → Clay → Limestone → Deep Basalt → Thermal Layer, each harder
  and richer than the last, announced with a layer banner.
- **15 materials** — from topsoil and clay up to copper, iron, silver, gold, amethyst, ruby,
  diamond, geodes and fossils.
- **Survival pressure** — oxygen drains faster with depth, heat rises near the thermal layer.
  Clear HUD warnings, and a fair 25% bag penalty if you are auto-returned to the surface.
- **Storage, selling and demand** — a limited warehouse, one-click deposit and sell, plus a
  rotating bonus demand for rare ore.
- **Six upgrade lines, four tools and canisters** — pick power, backpack, oxygen tank, heat
  protection, jetpack fuel, warehouse storage; plus the tool rack and safety gear at the bench.
- **Persistent progress** — terrain edits, backpack, storage, cash and upgrades auto-save to
  `localStorage` and to CrazyGames cloud data when the SDK is available.
- **Desktop and mobile** — WASD + mouse (pointer lock) or a virtual joystick, look drag,
  DIG, JUMP, ROPE and USE buttons.

## Controls

| Action | Desktop | Mobile |
| --- | --- | --- |
| Move | `W A S D` | virtual joystick |
| Look | mouse (click to lock) | drag anywhere |
| Dig | hold left mouse (hold longer = blast) | hold `DIG` (hold longer = blast) |
| Jump / jet lift / climb rope | `Space` | hold `JUMP` |
| Slide down rope | `Shift` | hold `ROPE` |
| Backpack | `I` or `B`, or the bag button | bag button |
| Tools and upgrades | the tool button in the top bar, or the bench | the tool button |
| Use / deposit / trade / upgrades | `E` | `USE` |
| Mute | `M` or the SOUND button | SFX button |

Jet fuel recharges on the ground. Aim down to dig under your feet, or forward to tunnel
into a wall. Keep the dig button held: the swing charges, and a charged swing breaks extra
blocks around the target when the tool supports it (pickaxe 1, drill 3, jack 4; the shovel
cannot blast). The blast cuts along your aim first, so you can drive a tunnel forward or
down instead of only widening a pocket. Inside the warehouse the walls turn see-through so
the camera can show the bins, counter and bench.

## Tech

- [Three.js](https://threejs.org/) (`0.187`) with Vite.
- Chunked voxel meshing (4×4 columns, only visible faces, per-block colour, a six-tile
  canvas texture atlas and vertex ambient occlusion), so digging rebuilds just a few small meshes.
- All sound is synthesized with the Web Audio API — digging, rock cracks, ore pings,
  footsteps, landings, rope creak/slide, climbing, layer whooshes, oxygen hiss, heat rumble,
  storage thud, coins and wind. **No music.**
- Total first load is about **190 KB gzipped** (JS + CSS + HTML); the only external request
  is the CrazyGames SDK script.
- Props are either instanced (grass, flowers) or plain meshes in one group, so the extra
  scenery adds only a few draw calls. Desktop also runs one 1024 px sun shadow map over the
  plot, which keeps every prop on the ground; touch devices skip it.

## Run locally

```bash
npm install
npm run dev       # http://127.0.0.1:5173
npm run build     # production build in dist/
npm run preview   # serve the built game at http://127.0.0.1:4173
npm run package   # builds deep-dig-web.zip from dist/
```

## Publish

### CrazyGames / Poki / itch.io

`npm run package` creates `deep-dig-web.zip`. Upload the **contents of the zip**, with
`index.html` at the root of the archive. The build is relative-path based and works from
a subdirectory.

The game calls the CrazyGames SDK v3 when it is present:

- `gameplayStart()` / `gameplayStop()` on play and on every panel break
- `happytime()` on rare finds and sales
- `ad.requestAd('midgame')` on a return to the surface (throttled to once per 4 minutes)
- `ad.requestAd('rewarded')` for the +50% sale bonus button
- `data.getItem` / `data.setItem` for the cloud save

On localhost or any portal without the SDK, every call is skipped or resolves with a clean
fallback, so the game is fully playable. Ads never block the first session.

### GitHub Pages

After `npm run build`, publish the `dist/` folder with any static host. `vite.config.js`
already uses `base: './'`, so no path changes are needed.

## Project layout

```
index.html            HUD, start screen, modals, SDK script
src/main.js           game loop, input, economy, survival, camera
src/terrain.js        voxel data, ore generation, chunk meshing, digging
src/player.js         blocky miner model, movement, collisions, jet, rope pose
src/world.js          sky, ground, warehouse, bins, counter, bench, timber frames, depth mood,
                      windmill, water tower, conveyor, birds, fence, pebbles
src/rope.js           rappel ropes, anchor props, climb/slide attach logic
src/icons.js          inline SVG item icons for every material
src/pickups.js        floating +1 icon chips
src/particles.js      pooled instanced debris, dust, sparks and embers
src/audio.js          synthesized SFX and ambience
src/ui.js             HUD, prompts, toasts, panels, touch controls
src/util.js           clamp/damp tween helpers
src/crazygames.js     guarded SDK v3 wrapper
src/save.js           localStorage save helpers
src/data.js           blocks, layers, ore tables, upgrades
```

## Content rules

- **No faces** — the miner has a plain head under a full helmet with a dark visor. No eyes,
  mouth or detailed face is drawn anywhere.
- **No music** — only tactile sound effects and an outdoor wind bed.
- **No gambling, gacha, magic or occult themes** — mining, trading and upgrading only.

## Notes

- Saved progress lives in your browser. Use **RESET PROGRESS** on the start screen to start
  a fresh plot.
- The world seed is fixed, so a fresh plot has the same ore layout. Your dug terrain is saved
  by block index.
- Best on a desktop browser with WebGL 2. Mobile is supported with touch controls.
