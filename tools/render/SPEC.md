# desktop-track N2 토이 시티 — 3D 프리렌더 스펙 (노을 → 별빛)
기준: 디렉션 v2 (`/cursor/stores/store-0c507e96-.../directions/desktop-track-direction-v2.md`).
Blender 4.2.5 LTS (portable, `/workspace/tools/blender`, headless `-b`), Cycles CPU, view transform Standard.

## 파이프라인 (그대로 다시 돌리기)
```
cd /workspace/desktop-track-art/n2_3d/scripts
B=/workspace/tools/blender
$B -b -P build_cars.py            # models/cars/<carId>.blend (+.glb)
$B -b -P build_building.py        # models/building.blend   (DT_FLOORS=12 기본)
$B -b -P build_track.py           # models/track_sample.blend
$B -b -P render_cars.py [-- carId ...]  # renders/raw/<carId>/beauty_dNN.png, shadow_dNN.png (512²)
$B -b -P render_static.py -- building ; $B -b -P render_static.py -- track
python3 post.py cars              # → renders/cars/<carId>/<carId>_dNN.png (256²)
python3 post.py single renders/raw/building/beauty.png - renders/building/building_full.png
python3 post.py single renders/raw/track/beauty.png renders/raw/track/shadow.png renders/track/track_sample.png
python3 post_building.py          # roof / floor tile / base 조각 + building_spec.json
$B -b -P verify_blend.py && python3 verify.py && python3 preview.py
```
기존 렌더 파이프라인은 없었어요(레포 v0.1.1·브랜치 전부, /workspace 검색). 아래 규칙이 새 기준이에요.

## 규칙
| 항목 | 값 |
|---|---|
| 단위 | 1 BU = 표시 16px = 파일 32px = 렌더 64px |
| 카메라 | `DT_Camera`, ORTHO, rotation X=65° Z=0 (고도 25°, 방위 0°), +Y 방향 바라봄. 차는 ortho_scale 8 / 512² |
| 키 라이트 | `DT_KeyLight` Sun, 화면 기준 왼쪽 위 45°·고도 50°(시청자 쪽) = 월드 고도 47.4°, 세기 2.6, angle 3°; 월드 흰색 0.55 필(림 라이트 없음) |
| 그림자 | `DT_ShadowSun`(고도 77°, angle 12°) + `DT_ShadowCatcher` 별도 패스 → 후처리에서 #1B2A4A 최대 18%, 오른쪽 1px 시프트 |
| 재질 | `DT_<key>` Principled: Roughness 0.40, Specular IOR Level 0.45, Metallic 0, Coat 0.20 (유리 `DT_glass` 0.15), 발광 0 |
| 색 | base #2F7BD6, side #1F57A0(베이스 어두운 톤), yellow #F5B82E, red #E8453C, cream #F6EEDC, navy #1B2A4A, tire #2A2A2E, glass #8FB4D6 |
| 외곽선 | 512 렌더에서 알파 원형 팽창 4px(#1B2A4A, 모델 뒤) → Lanczos 256 = 파일 2px / 표시 1px |
| 축소 | premultiplied Lanczos 512→256, 그림자 영역 알파 ≤ 0.18 캡 |

## 차 (carId: box_van, toy_pickup, formula, icecream_truck, city_car)
- blend: `models/cars/<carId>.blend`, 컬렉션 `CAR_<carId>`, 루트 Empty `<carId>` = 원점 = 4바퀴 접지 중심 (0,0,0). 코 +X, 위 +Z. 앞/뒤 차축 대칭.
- 길이 약 3.2~3.9 BU(표시 51~62px), 폭 1.5 BU, 바퀴 반지름 0.36~0.42.
- 렌더: d00..d31, rot_z = −i×11.25° (d00 코 오른쪽, d08 아래, d16 왼쪽, d24 위 = 캔버스 atan2 방향).
- 파일: `renders/cars/<carId>/<carId>_dNN.png` 256×256 RGBA, 피벗 (128,128). 레포에는 `assets/cars/<carId>/`로 복사.
- 차 내용물 bbox(32방향 합) 대략 x 55..200, y 41..160 → 128×128 표시 캔버스 안에 여유 있음.
- 로더: `i = ((Math.round(state.angle / (Math.PI*2/32)) % 32) + 32) % 32`, drawImage(img, x−64, y−64, 128, 128). 회전·반전 없음.

## 트랙(레일) — 런타임 스트로크용 색/단면
- 단면(BU): 전체 폭 1.9(표시 ~30px), 옆벽 #1F57A0 높이 0.45, 주행면 #2F7BD6 두께 0.08(윗면 z 0.53 = 차 접지 높이), 턱 #F6EEDC 폭 0.18·높이 0.18 양쪽.
- 25° 직교에서 보이는 비율: 윗면 폭 × sin25(0.42), 옆벽 높이 × cos25(0.91). 2D 스트로크로 흉내 낼 때: 아래쪽(+y)으로 오프셋한 #1F57A0 굵은 선 → #2F7BD6 선 → 양쪽 가장자리 #F6EEDC 가는 선 → #1B2A4A 1px 외곽선, 그림자는 오른쪽 아래 2px 오프셋 #1B2A4A 18%.
- 샘플: `renders/track/track_sample.png`(직선+90° 커브, 끝 단면 보임), `models/track_sample.blend`(`TRACK`/`track_sample`).
- 빌딩과 구분: 빌딩은 크림+연청 창(#8FB4D6) 위주, 트랙은 진한 토이 블루.

## 빌딩 기둥
- `models/building.blend` (`BUILDING`/`building`), 원점 = 바닥 중심. 타워 3.5×3.5 BU(표시 56px), 로비 3.9 BU, 층 2 BU × 12, 옥상 빨간 물탱크·네이비 안테나·노란 비컨.
- 이미지(파일 32px/BU): `building_full.png` 172×936, `building_roof.png`, `building_floor_tile.png`(높이 58px, 세로 반복), `building_base.png`.
- 쌓기: roof + floor_tile×N + base (N=11이면 full과 동일). base 이미지의 원점 픽셀 = `building_spec.json`의 `base_origin_px` → 작업표시줄 위 pillarX에 맞춰요. 표시는 파일의 1/2.
- 빌딩은 접지 그림자 없음(작업표시줄 위에 서 있음). 트랙이 빌딩에 지는 그림자는 런타임 스트로크로 처리 필요.
