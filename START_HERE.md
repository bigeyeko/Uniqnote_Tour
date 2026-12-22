# UNIQNOTE World Tour · Codex에서 이어서 만들기

버전 4.2.0　·　2026년 12월 22일

## 현재 프로젝트

[GitHub Pages](https://bigeyeko.github.io/Uniqnote_Tour/)의 여권과 식당 목록은 해당 주소를 연 브라우저에 저장돼요. `sync-config.json`의 `sharedPassport`와 `naverSearch`는 모두 `false`예요. 새 Wix HTTP 함수는 아직 게시되지 않았어요. 추후 [배포 절차](WIX_GITHUB_SETUP.md)에 따라 각 기능을 검증한 뒤 개별적으로 켤 수 있어요. 백업 JSON은 Git 밖에 보관하세요.

## 식당 기록

1. [식당](https://bigeyeko.github.io/Uniqnote_Tour/#food)에서 지역이나 상호를 입력하고 **지도 검색**을 누르세요. 주소를 확인한 뒤 **핀 꽂기**를 누르면 상세 지도에 표시돼요. 외부 계정과 지도 링크는 필요 없어요.
2. [Photon](https://github.com/komoot/photon)은 [OpenStreetMap](https://www.openstreetmap.org/copyright) 자료를 검색해요. 문을 연 지 얼마 안 된 식당은 빠질 수 있어요. 결과가 없으면 **지도에 직접 찍기**를 눌러 위치를 찍고 **식당만 저장**을 선택하세요. **직접 추가 → 지도 공유 내용 붙여넣기**에서는 네이버지도·카카오맵·구글 지도 링크도 받아요.
3. **식당 정보 수정**에서 음식 종류와 대표 메뉴를 적어요. **도장 찍기**에서 **우리가 먹은 메뉴**를 적으면 다시 방문했을 때의 주문과 구분할 수 있어요.
4. **＋ 새 목록**을 눌러 ‘가고 싶은 곳’처럼 이름을 정하세요. 식당에서 **목록에 담기**를 누르면 여러 목록을 선택할 수 있어요. 목록을 선택한 상태로 핀을 꽂으면 그 목록에 들어가요. **목록 편집**에서 이름이나 담긴 식당을 바꿀 수 있어요.

## 개발과 확인

Node.js 24에서 검증했어요. 추가 패키지를 설치할 필요가 없어요. 프로젝트 루트에서 실행해요.

```sh
node build.mjs
node verify-food.mjs
node verify_national_runtime.js
node verify-search.mjs
node verify-lists.mjs
node verify-sync.mjs
node verify-passport.mjs
node wix-backend/verify-wix.mjs
```

`dist/index.html`은 빌드할 때마다 다시 만들어져요. 수정은 아래 원본 파일에서 해요. 웹 환경에서 확인하려면 Python 3이 있는 Mac에서 다음 명령을 실행하고 [로컬 미리보기](http://127.0.0.1:8080/#food)를 열어요. 터미널에서 Control+C로 종료해요.

```sh
python3 -m http.server 8080 --bind 127.0.0.1 --directory dist
```

| 수정할 부분 | 파일 |
| --- | --- |
| 구조와 빌드 | `template.html`, `build.mjs` |
| 저장, 지도, 도장, 백업 | `app-game.js` |
| 월드맵과 공연 | `journey.inc.js`, `game-journey.css`, `game-stage.js`, `game-concert.css` |
| 식당 입력, 검색, 핀 | `food.inc.js`, `food-search.inc.js`, `game-food.css` |
| 식당 저장 목록 | `food-lists.inc.js`, `game-food-lists.css` |
| 공유 내용과 목록 파일 읽기 | `food-links.inc.js`, `food-batch.inc.js` |
| 명소 자료, 지도, 도감 | `guide.inc.js`, `map-detail-runtime.inc.js`, `game-album.inc.js` |
| 그림과 사진 | `art/`, `gallery/`, `gallery/credits.json` |
| 장소와 기념품 | `data/places.json`, `game-loot-expanded.json` |
| 주소와 지도 경계 | `national-admin-boundaries-integrated.geojson`, `data/*.geojson` |

기존 방문 정보는 장소 ID, 전리품은 기념품 ID에 연결돼요. `data/ids-v4.1.1.json`은 이전 버전의 ID 보존을 검사하는 기준 파일이에요. 출처와 수록 범위는 `README.md`와 게임의 **기록 관리 → 자료와 수록 범위**에서 볼 수 있어요.
