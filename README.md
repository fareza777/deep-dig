# DEEP DIG — Blocky Mining & Trading

An instant-play 3D mining game for the browser. Click **PLAY** and you are on the plot,
digging for ore. No splash screen, no tutorial, no install.

![Start screen](screenshots/start.png)

![Gameplay](screenshots/gameplay.png)

## What you do

- Dig straight down through a 16×16 destructible block plot (5 depth layers).
- Haul ore back to the surface with your jet boost before oxygen runs out or heat overloads.
- Deposit loot in the **Home Warehouse**, sell it at the **Trading Counter**, then buy
  better gear at the **Upgrade Bench** and dig deeper.

## Features

- **Blocky, Roblox-style look** — chunky low-poly world, crisp block grid, glowing ore veins,
  dirt particles, and a clean custom HUD.
- **Five layers** — Topsoil → Clay → Limestone → Deep Basalt → Thermal Layer, each harder
  and richer than the last.
- **15 materials** — from topsoil and clay up to copper, iron, silver, gold, amethyst, ruby,
  diamond, geodes and fossils.
- **Survival pressure** — oxygen drains faster with depth, heat rises near the thermal layer.
  Clear HUD warnings, and a fair 25% bag penalty if you are auto-returned to the surface.
- **Storage, selling and demand** — a limited warehouse, one-click deposit and sell, plus a
  rotating bonus demand for rare ore.
- **Six upgrade lines** — shovel/drill power, backpack, oxygen tank, heat protection,
  rope/jet boost, warehouse storage.
- **Persistent progress** — terrain edits, backpack, storage, cash and upgrades auto-save to
  `localStorage` and to CrazyGames cloud data when the SDK is available.
- **Desktop and mobile** — WASD + mouse (pointer lock) or a virtual joystick, look drag,
  DIG, JUMP and USE buttons.

## Controls

| Action | Desktop | Mobile |
| --- | --- | --- |
| Move | `W A S D` | virtual joystick |
| Look | mouse (click to lock) | drag anywhere |
| Dig | hold left mouse | hold `DIG` |
| Jump / jet boost | `Space` (hold in air) | hold `JUMP` |
| Use / deposit / trade / upgrades | `E` | `USE` |
| Mute | `M` or the SOUND button | SFX button |

Jet fuel recharges on the ground. Aim down to dig under your feet, or forward to tunnel
into a wall.

## Tech

- [Three.js](https://threejs.org/) (`0.187`) with Vite.
- Chunked voxel meshing (4×4 columns, only visible faces, per-block colour plus a light
  block texture), so digging rebuilds just a few small meshes.
- All sound is synthesized with the Web Audio API — digging, rock cracks, ore pings,
  footsteps, oxygen hiss, heat rumble, storage thud, coins and wind. **No music.**
- Total first load is about **160 KB gzipped** (JS + CSS + HTML); the only external request
  is the CrazyGames SDK script.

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
src/player.js         blocky miner model, movement, collisions, jet boost
src/world.js          sky, ground, warehouse, counter, bench, scenery
src/particles.js      pooled instanced dig particles
src/audio.js          synthesized SFX and ambience
src/ui.js             HUD, prompts, toasts, panels, touch controls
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
