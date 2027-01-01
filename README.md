# LRT-2 Simulator — Purple Line (Megatren)

A **zero-bundler, native ES-module Three.js** 3D web train simulator of the Philippines **Manila LRT Line 2 (Purple Line / Megatren)**, spanning all **13 operational stations** from **PL01 Recto** to **PL13 Antipolo** (`17.6 km` total route length) aboard the **LRTA 2000 class** 4-car heavy-rail EMU.

> [!TIP]
> ### Play Online (GitHub Pages)
> **[▶ Launch LRT-2 Simulator on GitHub Pages](https://bulaong-ruznielm.github.io/lrt-2-simulator/)**

> [!IMPORTANT]
> ## Credits & Attribution — LRT-1 Simulator Open Beta (Biyernes Games)
>
> **Assets, code patterns, and architectural techniques used in this repository were explicitly taken from and learned from the *LRT-1 Simulator Open Beta* web game by Biyernes Games (Samuel Nash Poblete)** (`Bulaong-RuznielM/lrt-1-open-beta`).
>
> Specifically:
>
> - **Assets taken from LRT-1 Open Beta:**
>   - **Vendored Three.js engine & addons** (`vendor/three/`, MIT License — see `vendor/three/LICENSE`).
>   - **Passenger avatar assets** (`people/people.bin`, `people/people.json`, and character `.webp` textures) originally sourced from **Microsoft Rocketbox** (MIT License — see `people/LICENSE.txt`).
> - **Code, shaders & architecture learned and adapted from LRT-1 Open Beta:**
>   - Zero-bundler native ES-module + `<script type="importmap">` setup.
>   - **Dual-scene cab/world rendering** with `windowArea()` scissor-rect culling so the outside world only rasterizes inside the cab windscreen.
>   - **Origin-rebased corridor geometry sweeping** (`util.js`) to eliminate Float32 jitter across multi-kilometer Manila rail corridors.
>   - **Packed HDR Dual Kawase bloom & ACES Filmic tone-mapping pipeline** (`bloom.js`), adapted with **purple & mango hue preservation** for LRT-2's livery.
>   - **Procedural PBR material & canvas ad-wrap synthesis** (`materials.js`, `wraps.js`) and the **3D orbiting livery showroom** (`showroom.js`).
>   - **Longitudinal train physics** (`physics.js`) with passenger-load mass coupling and damped harmonic spring suspension (`ride.js`).
>   - **Developer `?test` debug handle pattern** for automated Playwright WebGL verification.
>
> All credit for the original LRT-1 Open Beta game, its engineering breakthroughs, and its base architecture belongs to **Biyernes Games (Samuel Nash Poblete)**.
>
> *Fan project disclaimer: This simulator is an independent fan project and is **not** affiliated with, endorsed by, or connected with Biyernes Games, the Light Rail Transit Authority (LRTA), the Department of Transportation (DOTr), or Light Rail Manila Corporation (LRMC).*

---

## Key Features & LRT-2 Upgrades

- **Full 17.6 km R-6 Corridor (`PL01 Recto` → `PL13 Antipolo`):** Equirectangular projection anchored near Cubao/Aurora Blvd, cubic B-spline alignment, up to **5% grades** diving into Katipunan and climbing toward Antipolo (`45 m ASL` peak), Anonas pocket track, mainline crossovers, and the **24-train Santolan Depot & OCC** complex.
- **LRTA 2000 Class Heavy-Rail EMU (`Mc1–M1–M2–Mc2`):**
  - Accurate `93.2 m` length (`4 × 23.3 m`), `3.20 m` wide × `4.10 m` high heavy-rail profile, `1.10 m` floor/platform height, and **5 double-leaf pocket doors per side per car** (20 per side).
  - Korail-family rounded front cab with Shibata close-contact coupler, **amber dot-matrix LED destination display**, **8 bolsterless bogies** (`2.3 m` wheelbase, `850 mm` wheels), **8 roof-mounted Carrier 72FB-400X HVAC pods**, and **2 IK single-arm pantographs** mounted strictly on intermediate cars `M1` & `M2`.
  - Classic brushed stainless-steel, mango-yellow, and **ube-purple geometric ethnic band** livery, plus 4 additional procedural wraps previewable in the **3D Wrap Showroom**.
- **Working Saloon PIDS:** Live **overhead LED station-progress route map** and **ceiling PARDS/TUBE LCD screens** displaying next stop, direction, clock, and active door side.
- **Interactive 3D Cab & Siemens TBS100 ATC (3 Driving Modes):**
  - Dual `768×576` canvas displays: **Siemens TBS100 ATP/ATO DMI** (speedometer, limit/target curves, distance bar, switch status) and **TMS Consist Monitor** (`1,500 V DC` line voltage sag, `TOSHIBA`/`WOOJIN` badge, per-car passenger load out of `1,628`).
  - **Manual (Advisory)** — full player freedom with warnings only.
  - **Manual (ATP Protected)** — enforces Siemens TBS100 overspeed/red-signal braking curves.
  - **ATO GoA 2 (Authentic Semi-Automatic Train Operation)** — automated acceleration, cruising (up to `80 km/h`), grade compensation, and precision platform stopping (verified within `0.03 m` error in QA).
- **13 Stations Across 4 Procedural Archetypes:**
  - **2003–2004 Classic Elevated (`PL01–PL09`):** Curved vaulted canopies, side platforms, concourse below, precast segmental box-girder viaduct.
  - **Katipunan Underground (`PL10`):** Cut-and-cover concrete box with seamless `tunnel.js` daylight ↔ subterranean lighting, fog, rain-cut, headlight cone boost, and concrete reverb transitions.
  - **Santolan Central Island Platform (`PL11`):** Split tracks around a central island deck with **left-hand door logic** in both directions and depot junction gantries.
  - **2021 East Extension (`PL12 Marikina–Pasig`, `PL13 Antipolo`):** AASHTO girder viaduct, high-clearance cantilevered steel-and-glass roofs, and pedestrian mall footbridges.
- **R-6 Cityscape & Hero Landmarks:** Recto–Doroteo Jose walkway, NLEX Connector & Skyway Stage 3 overpasses, San Juan River, Smart Araneta Coliseum dome + perpendicular MRT-3 EDSA viaduct, Marikina River crossing, and Sierra Madre mountain ridge backdrop.
- **Dual IGBT-VVVF Audio & Bilingual PA:** Procedural Web Audio synthesis comparing the **Toshiba (2003)** stepped harmonic whine vs. the **Woojin (2021+)** high-frequency carrier whine, **viaduct ↔ Katipunan concrete tunnel `ConvolverNode` reverb morphing**, rolling roar, dual-tone horn, door chimes, and **English/Filipino LRT-2 PA announcements**.
- **Weather & Living World:** Time-of-day presets (`Day`, `Sunset`, `Night`, `Sunrise`), tunnel-blocked 3D rain streaks, scheduled opposing AI 2000-class fleet, and 338 instanced platform commuters.

---

## Quick Start (Run Locally)

Because this project uses native ES modules and loads local JSON/binary assets, serve it from any static HTTP server (no build step or `npm install` needed):

```bash
# Option 1: Python 3
python3 -m http.server 8000

# Option 2: Node.js
npx serve .
```

Then open **`http://localhost:8000`** in a modern WebGL2-capable browser (Chrome, Edge, Firefox, or Safari).

---

## Controls

| Key / Input | Action |
| :--- | :--- |
| **`W` / `S`** | Master controller: more power / more brake (`EB`, `B7–B1`, `N`, `P1–P4`) |
| **`B`** | Engage **Siemens TBS100 ATO Start** (GoA 2 auto drive & precision stop) |
| **`M`** | Cycle driving mode: `ATO GoA 2` → `ATP Protected` → `Manual Advisory` |
| **`A` / `D`** | Open / close **Left / Right** passenger doors *(Santolan Island opens LEFT!)* |
| **`Space`** | Emergency brake (`EB`) |
| **`K` / `P` / `L`** | Cab power key / Raise or lower pantographs (`M1` & `M2`) / Headlights |
| **`O` / `H`** | Windscreen wiper (off / slow / fast) / Dual-tone air horn |
| **`Q` / `E`** | Toggle next switch ahead (incl. Anonas pocket & Santolan Depot leads) |
| **`V` / `C`** | Cycle views (`cab`, `outside`, `saloon` PIDS, `trackside`, `free`) / Free Camera |
| **`T` / `X`** | Cycle time of day / Save PNG screenshot |
| **Mouse Drag / Scroll** | Orbit camera, zoom in outside/showroom view, or click 3D cab controls |

---

## Design Guide & Documentation

The full **13-page research & engineering blueprint** created prior to Phase 2 implementation is included in this repository:

- **[docs/LRT2_Simulator_Design_Guide.pdf](docs/LRT2_Simulator_Design_Guide.pdf)** — covers LRT-1 architectural findings, exact 13-station chainage & route schematic, LRTA 2000-class vs. 13000-class comparison, Siemens TBS100 cab console map, Katipunan underground transition spec, dual VVVF audio design, and the 6-milestone build roadmap.

---

## Repository Structure

```text
lrt-2-simulator/
├── index.html                          # Import map (vendored Three.js), menu, showroom & HUD
├── README.md                           # Project overview & Biyernes Games attribution
├── docs/
│   └── LRT2_Simulator_Design_Guide.pdf # 13-page research & Phase 2 architecture guide
├── data/
│   └── stations-lrt2.json              # 13 LRT-2 stations, GPS waypoints, depot & rivers
├── people/                             # Microsoft Rocketbox avatars (from LRT-1 Open Beta, MIT)
├── vendor/three/                       # Vendored Three.js module & addons (MIT)
├── tests/
│   └── verify_lrt2.py                  # Playwright headless WebGL automated QA suite
└── src/
    ├── style.css                       # Purple Line & Mango Gold responsive UI stylesheet
    ├── core/                           # main.js, settings.js, util.js, tunnel.js, weather.js
    ├── track/                          # track.js, viaducts.js, switches.js, route.js, santolanDepot.js
    ├── train/                          # train2000.js, nose2000.js, gear2000.js, inside2000.js, pids.js, wraps.js
    ├── cab/                            # cab2000.js, screens.js, tbs100.js, physics.js, ride.js
    ├── world/                          # stations.js, city.js, landmarks.js
    ├── render/                         # bloom.js, materials.js, rain.js, showroom.js
    └── living/                         # traffic.js, crowd.js, audio.js, pa.js
```

---

## Automated Verification

With Python 3 and Playwright installed:

```bash
python3 tests/verify_lrt2.py
```

The suite serves the app locally, launches headless Chromium with SwiftShader WebGL2 using `?test` (`window.LRT2`), and asserts:
- Zero console, page, or WebGL shader errors across all views.
- Exact 13-station metadata (`PL01 Recto` → `PL13 Antipolo`), Katipunan `underground`, and Santolan `island` (`LEFT` doors in both directions).
- Siemens TBS100 **ATP Protected** overspeed emergency braking enforcement.
- Siemens TBS100 **ATO GoA 2** automated run (`Cubao → Anonas → Katipunan Underground`) with precision stops and `inTunnel === 1.0`.

---

## Third-Party Licenses & Credits

- **LRT-1 Simulator Open Beta** — **Biyernes Games (Samuel Nash Poblete)** (`Bulaong-RuznielM/lrt-1-open-beta`): source of inspiration, copied base assets (`vendor/three/`, `people/`), and adapted architecture/rendering/simulation code patterns.
- **Three.js** — MIT License (`vendor/three/LICENSE`).
- **Microsoft Rocketbox Avatar Library** — MIT License (`people/LICENSE.txt`).
- **LRT Line 2 / LRTA 2000 Class Reference Data** — Light Rail Transit Authority (LRTA), JICA Preparatory Study, Hyundai Rotem / Toshiba / Woojin public specifications, and public transit documentation.
