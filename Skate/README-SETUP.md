# Skate Rush — Setup Guide

## 1. Folder structure

```
skate-rush/
  public/
    kenney/          ← PUT ALL YOUR .glb FILES HERE
      character-skate-boy.glb
      character-skate-girl.glb
      skateboard.glb
      obstacle-box.glb
      obstacle-end.glb
      obstacle-middle.glb
      pallet.glb
      steps.glb
      rail-low.glb
      rail-high.glb
      rail-curve.glb
      rail-slope.glb
      structure-platform.glb
      structure-wood.glb
      half-pipe.glb
      bowl-side.glb
      bowl-corner-inner.glb   ← not used yet, safe to include
      bowl-corner-outer.glb   ← not used yet, safe to include
      floor-concrete.glb      ← not used yet, safe to include
      floor-wood.glb          ← not used yet, safe to include
  src/
    main.js
    Skater.js
    TrackGenerator.js
    ParticleSystem.js
  index.html
  package.json
  vite.config.js
```

## 2. How each file is used

| File | Role |
|------|------|
| `character-skate-boy.glb` | Player character (tried first) |
| `character-skate-girl.glb` | Fallback character if boy not found |
| `skateboard.glb` | Board — auto-attached under character feet |
| `obstacle-box.glb` | **JUMP** obstacle (solid box/ledge) |
| `obstacle-end.glb` | **JUMP** obstacle (end cap barrier) |
| `obstacle-middle.glb` | **JUMP** obstacle (middle barrier section) |
| `pallet.glb` | **JUMP** obstacle (low pallet, easy) |
| `steps.glb` | **JUMP** obstacle (stair set, tall) |
| `rail-low.glb` | **SLIDE** obstacle (low grind rail — duck under) |
| `rail-high.glb` | **SLIDE** obstacle (high rail — duck under) |
| `rail-curve.glb` | **SLIDE** obstacle (curved rail) |
| `rail-slope.glb` | **SLIDE** obstacle (sloped rail) |
| `structure-platform.glb` | Background scenery (sides of track) |
| `structure-wood.glb` | Background scenery |
| `half-pipe.glb` | Background scenery |
| `bowl-side.glb` | Background scenery |

## 3. Run

```bash
npm install
npm run dev
```

## 4. Controls

| Key | Action |
|-----|--------|
| ← / → or A/D | Change lane |
| Space / ↑ / W | Jump (Ollie) |
| ↓ / S | Slide (crouch) |
| Q (in air) | Kickflip |
| E (in air) | Heelflip |
| Swipe | Mobile — left/right/up/down |

## 5. If a GLB fails to load

The game falls back to a procedural placeholder mesh automatically —
no crash, no error screen. Every obstacle has a colored box fallback.
The character falls back to a fully animated procedural voxel skater.
