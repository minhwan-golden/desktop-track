# Desktop Track

A small always-on-top toy car for the Windows desktop. A blue plastic track loops over the work area: it leaves the roof of a cream tower, hooks right, sweeps down the left side of the screen, runs back just above the taskbar, and spirals up the tower. The window is transparent and click-through except on the car, so the desktop stays usable.

![Track and car](docs/screenshots/track.png)

![Car driving the loop](docs/screenshots/car_driving.gif)

## 실행

```bash
npm install
npm start
```

기본 모니터의 작업 영역(작업 표시줄 위)에 트랙이 붙습니다. 자동차 위만 마우스가 닿고, 나머지 화면은 클릭이 그대로 통과합니다.

- 차를 짧게 클릭하면 다음 모델로 바뀝니다 (박스 밴, 토이 픽업, 포뮬러, 아이스크림 트럭, 시티카).
- 끌어다 트랙에서 약 40px 안에 놓으면 그 지점부터 다시 달리고, 더 멀리 놓으면 그 자리에 주차됩니다.
- 트레이 메뉴: Reset car, Change car, Quit.
- 개발 모드(`npm start`)에서는 Ctrl+Shift+Q 로도 종료됩니다.

Windows에서 포터블 exe 만들기:

```bash
npm install
npm run build
```

결과: `dist/DesktopTrack-<version>-portable.exe`

## Run in development

```bash
npm install
npm start
```

Quit from the tray icon. An unpackaged run also quits with Ctrl+Shift+Q.

`npm test` checks the loop (taskbar hug, four swings, closed path) plus drag, snap, and click handling.

## Controls

- Drag the car. Releasing within about 40px of the track eases it onto the nearest point (about a quarter of a second) and it keeps driving. Drop it farther away and it stays parked until you drag it back or choose **Reset car**.
- The car turns with the track instead of snapping, speeds up downhill, and slows uphill without stopping. Where the spiral passes behind the tower the car is drawn behind it, a little smaller and dimmer, then returns to full size in front.
- A short click (movement under 5px and under about 350ms) cycles the car. A longer press that does not move does nothing.
- Models, in order: box van, toy pickup, formula, ice cream truck, city car. They are pre-rendered sprites. Nothing is downloaded when the app runs.
- The car speeds up a little on downhill stretches and slows a little going up.
- Tray menu: **Reset car**, **Change car**, **Quit**.

## Car sprites

v0.2.1 uses the designer's pre-rendered direction sprites and the stacked tower (`assets/building/`). The road's blue top is 24px wide (`#2F7BD6`), with a `#1F57A0` side wall, `#F6EEDC` lips, and a 1px `#1B2A4A` outline.

| | |
| --- | --- |
| Path | `assets/cars/<carId>/<carId>_d00.png` … `_d31.png` |
| Cars | `box_van`, `toy_pickup`, `formula`, `icecream_truck`, `city_car` |
| File | 256×256 transparent PNG (rendered at 512 then Lanczos) |
| On screen | 128×128, car body about 64px long. No runtime rotation or flip. |
| Pivot | wheel ground-contact center at pixel **(128, 128)** in every frame |
| Order | `d00` nose to screen +x. Index increases clockwise, same as `atan2` (`d08` down, `d16` left, `d24` up). |
| Frame | `i = ((Math.round(angle / (2π/32)) % 32) + 32) % 32`, with a small hysteresis so a curve does not flicker on a boundary |

The Blender pipeline follows `tools/render/scripts/dt_common.py` (1 BU = 16 display px = 32 file px = 64 render px, orthographic camera X rotation 65°, car ids above). Re-render with:

```bash
npm run render:sprites
python3 tools/render/scripts/post.py cars
```

`npm run render:sprites` runs `blender -b -P tools/render/render_sprites.py`, which calls `tools/render/scripts/render_cars.py`. Models live in `tools/render/models/cars/<carId>.blend`. Copy the post-processed PNGs into `assets/cars/`.

![Box van, toy pickup, formula, ice cream truck, and city car](docs/screenshots/car_models.png)

## Build a portable Windows exe

On Windows:

```bash
npm install
npm run build
```

electron-builder writes `dist/DesktopTrack-<version>-portable.exe`. Signing is disabled (`signAndEditExecutable: false`) so the build does not need a certificate.

[`.github/workflows/windows.yml`](.github/workflows/windows.yml) runs on every push to `main` and on tags such as `v0.1.0`. It runs the tests, builds the portable exe, uploads it as an Actions artifact, and, for a tag, publishes that exe on the GitHub Releases page.

## Window behavior

- The window uses `screen.getPrimaryDisplay().workArea`, so its bottom edge is the top of the taskbar.
- Frameless, transparent, always on top, `skipTaskbar`, not shown as an app you alt-tab through (`focusable: false`).
- Click-through uses `setIgnoreMouseEvents(true, { forward: true })`. The main process watches the cursor, and the window accepts clicks only while the pointer is over the car (or while the car is being dragged).
- One instance. A second launch exits.
- When the work area changes (taskbar resize, resolution, monitor change), the window is moved and the track is rebuilt. A car that is driving keeps its place along the loop.

## Layout

| Path | Role |
| --- | --- |
| `src/main.js` | Electron window, tray, click-through, display changes |
| `src/preload.js` | Small bridge to the renderer |
| `src/renderer/track.js` | Closed loop, arc-length sampling, pillar and road |
| `src/renderer/sim.js` | Speed, snap, click versus drag |
| `src/renderer/cars.js` | The five cars |
| `src/renderer/app.js` | Animation and pointer handling |
| `src/future/window-edges.js` | Unused seam for a later track along window top edges |

The simulator only needs `pointAt`, `nearest`, and `length`. A future track built from the top edges of open windows can replace `createLoopTrack()` without rewriting the car.

## Screenshots from Linux

`npm run capture` loads the renderer in headless Chrome and writes `docs/screenshots/`. That is a picture of the page, not a Windows desktop. The dark strip under the track in those images is drawn afterward so the taskbar relationship is visible. The real app does not draw a taskbar. The window simply ends where the taskbar begins.

## Limitations

- Primary monitor only.
- Auto-hide taskbar: Windows expands the work area to the full screen, so the track sits on the bottom edge of the screen and the taskbar can cover it while it is visible.
- A taskbar docked on the left, right, or top is not a special case. The straight run always follows the bottom of the work area, which matches a taskbar along the bottom.
- Click-through, the always-on-top level, and taskbar alignment use the usual Electron APIs. They were checked with a Linux smoke launch, not on a physical Windows desktop.
- The car does not drive along other windows' title bars yet.
