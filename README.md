# Hydro Turbine Thread-Winding Challenge

A single-screen 2D HTML5 Canvas and vanilla JavaScript skill game set inside a hydroelectric turbine pit. Players guide a glowing thread from a supply spool around an eight-point bobbin while managing thread tension, finite spool length, countdown timers, drifting industrial mist, and turbine torque events across a ten-level campaign.

---

## Project Overview

Hydro Turbine Thread-Winding Challenge is built with zero external game engines, frameworks, or binary asset files. All machinery, water physics, lighting, particles, thread curves, and industrial fog are rendered procedurally using the HTML5 Canvas 2D API, paired with a responsive DOM Heads-Up Display (HUD) and procedural sound synthesis through the browser Web Audio API.

---

## Game Objective

Complete each level's ordered seam pattern by winding thread cleanly through the required sequence of numbered interaction markers (`01`–`08`) around the central bobbin before either:

- The **Cycle Timer** reaches `00:00` (`TIME EXPIRED`), or
- The **Spool Thread** runs out (`SPOOL EMPTY`).

Completing all 10 configured levels sequentially completes the campaign (`ALL_LEVELS_COMPLETED`).

---

## Key Features

- **Procedural Hydroelectric Pit Environment:** Layered abyssal walls, bolted spiral scroll-case turbine housing, steady clockwise 7-blade runner rotation (`0.45 rad/s`), supply spool, steel bobbin assembly, illuminated water sump, floating motes, and rising bubbles.
- **Clockwise & Counterclockwise Winding:** Guided circumference interaction with circular arc tracking, 2-step fast-drag interpolation, release-and-re-grab direction reversals, and repeated-node circuits.
- **Strict Winding Validation:** Rejects out-of-bounds movement, non-adjacent jumps, mid-drag reverse direction attempts, and out-of-order seam positions without wasting spool thread.
- **Dynamic Thread Physics & Tension HUD:** Computes real-time tension (`LOW` / `NORMAL` / `HIGH`) from radial orbit deviation, drag stretch, and temporary invalid-pull strain, visually driving thread sag, color glow, and vibration during turbine backspin.
- **Turbine Torque Surges & Backspin:** Timed reverse-torque surges temporarily slow or reverse the turbine runner (`SURGE` / `BACKSPIN` indicator) and smoothly recover back to baseline rotation.
- **Drifting Industrial Fog:** Multi-layer mist drifts smoothly across the chamber (`CLEAR` / `MISTY` / `DENSE`), subtly veiling distant bobbin target markers while keeping the active interaction area and HUD legible.
- **Additive Cumulative Scoring & Anti-Farming Protection:** Awards per-position points (`+100`), normal-tension bonuses (`+25`), and completion/efficiency/time bonuses (`+500` / `+200` / `+150`) with per-level deduplication keys and `scoreAtLevelStart` rollback on retry.
- **Complete Lifecycle & Modal Overlays:** Pause/Resume (`ESC` or `Resume`), Level Failure (`TIME EXPIRED` / `SPOOL EMPTY`) with `Retry Level`, full `Restart Campaign`, and Campaign Victory overlay with `Play Again`.
- **Procedural Web Audio SFX:** Eight synthesized audio cues (`windingStart`, `acceptedPoint`, `invalidMovement`, `torqueSurge`, `objectiveCompletion`, `failure`, `levelTransition`, and `victory`) controlled by an accessible mute toggle (`SOUND OFF` / `SOUND ON`).

---

## How to Play

1. Locate the active next target highlighted on the bobbin circumference and track the required sequence shown in the **OBJECTIVE** panel (`SEAM 01 → ...`).
2. Press down on the starting bobbin marker (`01`) and drag smoothly along the bobbin ring in the required clockwise or counterclockwise direction.
3. For multi-route levels that reverse direction mid-pattern, lift the pointer (`mouseup` / finger lift) at the pivot marker, press down again on the pivot, and drag in the opposite direction.
4. Keep drags close to the circular bobbin orbit to maintain `NORMAL` tension (`30%–70%`) and earn bonus points, avoiding wild pulls or wrong markers that trigger tension strain and `-30` score penalties.
5. Finish every step in the pattern before the timer hits `00:00` or remaining spool thread hits `0 m`.

---

## Controls

### Desktop (Mouse & Keyboard)
| Input | Action |
|---|---|
| `Mouse Move` | Aim custom reticle and inspect bobbin interaction points |
| `Left Click + Drag` | Anchor on a valid bobbin point and wind around the orbit |
| `Release Left Click` | Lock completed segments and end current drag (required before reversing direction) |
| `ESC` | Pause or resume gameplay (`PLAYING` ↔ `PAUSED`) |
| `SOUND OFF / ON` button | Toggle synthesized Web Audio sound effects |

### Mobile & Tablet (Touch via Pointer Events)
| Input | Action |
|---|---|
| `Touch Down` | Anchor on a valid starting or current bobbin marker |
| `Touch Drag` | Wind smoothly around the bobbin (`touch-action: none` prevents page scroll/zoom) |
| `Touch Lift` | End active drag cleanly |
| `Modal Buttons` | Tap `Resume`, `Retry Level`, `Restart Campaign`, or `Play Again` |

---

## Ten-Level Campaign Overview

| Level | Label | Difficulty | Objective Title | Pattern Positions | Timer | Spool (Start / Capacity) |
|---|---|---|---|---|---|---|
| 1 | `LEVEL 01` | `BEGINNER` | `BEGINNER SEAM PATTERN` | `8` (`7` arcs) | `120 s` | `168 / 200 m` |
| 2 | `LEVEL 02` | `BEGINNER` | `INTERMEDIATE SEAM PATTERN` | `8` (`7` arcs) | `105 s` | `160 / 160 m` |
| 3 | `LEVEL 03` | `EASY` | `ADVANCED SEAM PATTERN` | `12` (`11` arcs) | `90 s` | `120 / 120 m` |
| 4 | `LEVEL 04` | `EASY` | `EASY EXTENDED CIRCUIT` | `13` (`12` arcs) | `85 s` | `87 / 105 m` |
| 5 | `LEVEL 05` | `INTERMEDIATE` | `INTERMEDIATE REVERSE CIRCUIT` | `14` (`13` arcs) | `80 s` | `93 / 115 m` |
| 6 | `LEVEL 06` | `INTERMEDIATE` | `INTERMEDIATE RETURN ROUTE` | `15` (`14` arcs) | `75 s` | `98 / 120 m` |
| 7 | `LEVEL 07` | `HARD` | `HARD CIRCUIT REVERSAL` | `16` (`15` arcs) | `70 s` | `103 / 125 m` |
| 8 | `LEVEL 08` | `HARD` | `HARD MULTI-RUN CIRCUIT` | `17` (`16` arcs) | `65 s` | `108 / 130 m` |
| 9 | `LEVEL 09` | `ADVANCED` | `ADVANCED DOUBLE ROUTE` | `18` (`17` arcs) | `60 s` | `113 / 135 m` |
| 10 | `LEVEL 10` | `ADVANCED` | `ADVANCED THREE-RUN CIRCUIT` | `20` (`19` arcs) | `55 s` | `124 / 150 m` |

---

## Technologies Used

- **HTML5 (`index.html`):** Semantic single-screen game shell, accessible HUD progressbars/readouts, and modal overlay container.
- **CSS3 (`style.css`):** Responsive grid/flexbox HUD layout, backdrop blur overlays, mobile media queries, and Canvas touch isolation (`touch-action: none`).
- **Vanilla JavaScript (`game.js`):** Modular ES6+ game loop (`requestAnimationFrame` with clamped delta time), procedural 2D Canvas rendering (`1280×720` logical coordinate space), unified Pointer Events with legacy mouse fallback, state/lifecycle management, and Web Audio API oscillator synthesis.

---

## Project Structure

```text
2D Game/
├── assets/
│   └── README.md    # Placeholder note for assets directory (visuals & audio are procedural)
├── index.html       # Canvas mount, HUD panels, control bar, and modal dialog overlay
├── style.css        # Industrial theme, responsive HUD layout, and modal styles
├── game.js          # Core engine, 10-level campaign, physics, rendering, audio, and lifecycle logic
└── README.md        # Project documentation
```

---

## How to Run Locally

No build step or Node dependencies are required to run the game:

1. Clone or download the repository:
   ```bash
   git clone https://github.com/sowbarnika25bscaids-maker/2Dgame.git
   cd 2Dgame
   ```
2. Open `index.html` directly in a modern Chromium/Firefox/Edge browser, **or** serve the directory with any local static server (for example `npx serve .` or VS Code Live Server).

---

## Mobile and Desktop Support

- Unified `PointerEvent` handling (`pointerdown`, `pointermove`, `pointerup`, `pointercancel`, `lostpointercapture`, `pointerleave`) supports desktop mouse, touchscreens, and stylus pointers without double-firing browser compatibility mouse events, with automatic fallback to `mouse*` events if `PointerEvent` is unavailable.
- Active pointer capture and `activePointerId` tracking prevent multi-touch interference and safely cancel drags on pointer loss or window blur.
- `#gameCanvas` sets `touch-action: none` to block accidental page scrolling or pinch-zoom during winding drags.
- Responsive HUD and modal styling adapt across tested mobile (`360×640`, `390×844`), tablet (`768×1024`), and desktop (`1280×720`, `1440×800`) viewports without horizontal overflow or bobbin obstruction.

---

## Testing and Verification

The repository does not bundle an automated test package (`package.json` is not included). Verification performed during development includes:

- **Syntax & Patch Checks:** `node --check game.js` and `git diff --check`.
- **Headless Chrome / Playwright Verification (external runner):**
  - Full 10-level campaign progression (`level-01` → `level-10` → `ALL_LEVELS_COMPLETED`) using Canvas pointer/mouse interactions.
  - Pause/Resume (`Escape` & `Resume`), 12-system simulation freeze, Level Failure (`TIME EXPIRED` & `SPOOL EMPTY`), `Retry Level` score rollback & scoped deduplication cleanup, `Restart Campaign`, and `Play Again` flows.
  - Native mobile touch winding (`hasTouch: true`, `Input.dispatchTouchEvent` at `360×640`), pointer cancellation recovery, multi-touch isolation, and responsive viewport layout checks with zero console/page errors.
  - *Note:* Headless browser checks verified Web Audio event-queue emission and mute state transitions rather than physical speaker output.

---

## Future Improvements

- Optional keyboard-driven winding controls and `prefers-reduced-motion` toggle for reduced fog/particle animation.
- Expanding visual/audio customization under `assets/` if pre-rendered sprites or recorded sound packs are desired alongside the procedural renderer.
- Live manual audio smoke check on physical desktop and mobile hardware.
