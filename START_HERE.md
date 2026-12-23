# UNIQNOTE World Tour · Codex에서 이어서 만들기

버전 4.3.1　·　2026년 12월 23일

## 현재 프로젝트

[GitHub Pages](https://bigeyeko.github.io/Uniqnote_Tour/)에서 Wix 공동 여권을 기본으로 열어요. 로그인 없이 같은 여권에 기록합니다. 다른 사람의 변경은 지도에서 약 15초마다 확인하고, 입력 중인 창은 편집을 마칠 때까지 유지해요. 예전 기기 기록은 자동으로 올리지 않아요. [공동 저장 안내](WIX_GITHUB_SETUP.md)를 참고하세요.

지도를 확대하면 주요 도시, 시·군·구 경계와 섬이 차례로 나타납니다. 시·도는 금빛 마름모, 시·군·구는 작은 점으로 표시합니다. 카메라(명소)와 깃발(가볼 만한 곳)에 마우스를 올리거나 한 번 터치하면 이름이 보입니다. 두 지도에서 겹친 지도 버튼을 누르면 지역명, 맛집, 도장, 찜, 직접 추가한 곳, 명소와 전시·체험마을을 따로 켤 수 있습니다. 설정은 브라우저에만 저장합니다. 불러온 투어 일정은 도장으로 표시하고 공연장명은 메모에 둡니다. 나침반을 누르면 처음 배율로 돌아갑니다.

여행 도감에서 공연과 식당 도장을 따로 볼 수 있습니다. 해군 일정이 있으면 날짜순으로 펼쳐 보는 탭도 나타납니다. 식당과 해군 일정은 공연 횟수나 전리품에 영향을 주지 않습니다.

상호, 지역, 대표 메뉴를 두 글자 이상 입력하면 수록된 식당을 바로 찾습니다. [식당 자료](data/food-sources.md)에 있는 음식 분류와 대표 메뉴, 사진을 표시합니다. 분류가 없으면 상호와 메뉴로 추정합니다.

## 식당 기록

1. [식당](https://bigeyeko.github.io/Uniqnote_Tour/#food)에서 지역이나 상호를 입력하고 **카카오맵 검색**을 누르세요. 원하는 지점을 선택하면 해당 장소의 실시간 정보가 나타납니다. 별도 식당 자료로 확인한 정보가 자동 입력됩니다. 저장 전에 이름과 위치를 확인하세요.
2. [Photon](https://github.com/komoot/photon)은 [OpenStreetMap](https://www.openstreetmap.org/copyright) 자료를 검색해요. 문을 연 지 얼마 안 된 식당은 빠질 수 있어요. 결과가 없으면 **지도에 직접 찍기**를 눌러 위치를 찍고 **식당만 저장**을 선택하세요. **직접 추가 → 지도 공유 내용 붙여넣기**에서는 네이버지도·카카오맵·구글 지도 링크도 받아요.
3. **식당 정보 수정**에서 음식 종류와 대표 메뉴를 적어요. **도장 찍기**에서 **우리가 먹은 메뉴**를 적으면 다시 방문했을 때의 주문과 구분할 수 있어요.
4. **＋ 새 목록**을 눌러 ‘가고 싶은 곳’처럼 이름을 정하세요. 식당에서 **목록에 담기**를 누르면 여러 목록을 선택할 수 있어요. 목록을 선택한 상태로 핀을 꽂으면 그 목록에 들어가요. **목록 편집**에서 이름이나 담긴 식당을 바꿀 수 있어요.

## 여행 음악

지도 오른쪽 위 음표를 누르면 [Boy Meets Girl (feat. Jenyer)](https://www.youtube.com/watch?v=ZM57AFIo_tU)과 [고요한 아침과 늦은 밤 사이](https://www.youtube.com/watch?v=f5q5n4FvgmA) 9곡이 차례로 재생돼요. 브라우저에서 자동 시작을 막으면 플레이어의 재생 버튼을 누르세요.
**음악 선택**에서 공개 또는 일부 공개 YouTube Music·YouTube 재생목록이나 곡 링크를 붙여 넣을 수 있어요. 외부 재생이 허용된 영상만 재생돼요. 이 브라우저에 영상 또는 목록 ID만 저장해요.
**−**로 YouTube 플레이어를 200×200으로 줄이고 **＋**로 다시 펼쳐요. **한 줄로 듣기 · 새 탭**를 누르면 YouTube에서 직접 열고 지도에는 한 줄만 남아요. 새 탭의 재생은 그 탭에서 조절해요. 기기에서 고른 음악 파일은 이 탭에서만 재생되며 접으면 한 줄로 표시돼요. 피아노 무대에서는 지도 안의 음악을 잠시 멈춰요.

## 화면과 서체

메뉴, 도구 모음, 입력창의 색은 마지막에 적용하는 `game-theme.css`에서 관리합니다. 지도와 지형, 도장에 쓰는 색과 분리해 뒀습니다.

월드맵의 17개 시·도와 현재 지역 제목은 본명조 SemiBold로 표시합니다. 확대할 때 나타나는 시·군·구, 섬과 상세 지도의 작은 지명은 본고딕 Bold로 표시합니다.

시작 화면과 지도의 UNIQNOTE 로고는 모두 Futura Medium을 사용해요. 시작 화면의 자간은 0.16em이고, 지도 왼쪽 위 로고는 자간 0.144em을 유지하면서 첫 시안보다 8% 키웠어요. 둘 다 완성된 로고 이미지로 사용해요. 본명조와 본고딕은 웹용으로 한글과 기호를 추리고 이름을 변경했어요. 넥슨 Lv.2 고딕은 원본 파일 그대로 사용해요. 서체 사용 안내는 `fonts/OFL.txt`와 `fonts/NEXON.txt`에 있고 빌드한 HTML에도 포함돼요.

## 카카오맵 장소 검색

카카오디벨로퍼스의 유니크노트 앱에서 JavaScript SDK 도메인으로 `https://bigeyeko.github.io`를 등록했습니다. Wix의 페이지에도 같은 GitHub Pages 주소를 삽입합니다. `sync-config.json`의 `kakaoJsKey`는 해당 웹 도메인으로 제한한 브라우저용 JavaScript 키입니다. REST API 키와 어드민 키는 여기에 넣지 마세요.

검색을 누르면 브라우저에서 카카오맵 SDK를 불러옵니다. 카카오맵에서 받은 정보 중 장소 ID가 들어간 링크만 여권에 남깁니다. 자동 입력할 때는 상호와 위치로 대조한 식당 자료 또는 사용자가 직접 입력한 검색어를 사용합니다. 다른 도메인과 로컬 파일에서는 수록 자료와 Photon 검색을 사용합니다.

## 개발과 확인

Node.js 24에서 검증했어요. 추가 패키지를 설치할 필요가 없어요. 프로젝트 루트에서 실행해요.

```sh
node build.mjs
node verify-food.mjs
node verify_national_runtime.js
node verify-search.mjs
node verify-dining.mjs
node verify-kakao.mjs
node verify-meal.mjs
node verify-zoom.mjs
node verify-lists.mjs
node verify-music-source.mjs
node verify-music.mjs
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
| 명소 자료, 지도, 도감 | `guide.inc.js`, `map-controls.inc.js`, `map-detail-runtime.inc.js`, `game-album.inc.js` |
| 그림과 사진 | `art/`, `gallery/`, `gallery/credits.json` |
| 장소와 기념품 | `data/places.json`, `game-loot-expanded.json` |
| 주소와 지도 경계 | `national-admin-boundaries-integrated.geojson`, `data/*.geojson` |

기존 방문 정보는 장소 ID, 전리품은 기념품 ID에 연결돼요. `data/ids-v4.1.1.json`은 이전 버전의 ID 보존을 검사하는 기준 파일이에요. 출처와 수록 범위는 `README.md`와 게임의 **기록 관리 → 자료와 수록 범위**에서 볼 수 있어요.

## 상세 지도와 식당 기록

지도에서 **명소** 스위치로 관광지와 체험마을을 켜고 끕니다. 방문한 곳과 찜한 곳, 직접 추가한 핀은 남습니다. 지도 설정에서 지역 이름, 지형 음영, 거리 지도를 선택합니다. 명소와 지형 표시 설정은 브라우저에만 저장됩니다.

식당 검색 결과에서 지점을 선택하면 수록 자료로 확인한 상호, 음식 종류, 대표 메뉴, 주소, 행정구역과 지도 핀이 입력됩니다. 대표 메뉴가 없고 메뉴판만 있으면 원하는 메뉴를 눌러 입력할 수 있어요. 내용을 확인한 뒤 저장 버튼을 누르면 여권에 반영됩니다. 저장된 식당의 기존 방문에서 **수정 → 방문 도장 → 식당 → 기억 저장**을 누르면 이전 메모를 유지하면서 도장을 바꿀 수 있습니다.

Pages에 배포할 때는 `dist/index.html`과 같은 폴더에 있는 지형 그림 `relief/`와 [전국 식당 자료](data/food-sources.md) `shops/`도 포함하세요. GitHub Actions는 전체 폴더를 올립니다. HTML 한 파일만 따로 옮긴 경우 기본 벡터 지도와 내장 식당 자료는 계속 사용할 수 있습니다.
