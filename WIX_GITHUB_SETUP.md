# GitHub Pages + Wix + 네이버지도 검색 연동 가이드

이 프로젝트는 다음 구조로 동작해요.

- **화면(프론트엔드)**: GitHub Pages (`dist/index.html`) — 코드를 GitHub에서 수정해 `main`에 푸시하면 자동 빌드·배포돼요.
- **서버 저장소 + 네이버 검색 중계**: 기존에 가진 **Wix 홈페이지** (Velo `backend/http-functions.js` + Wix CMS + Secrets Manager).

---

## 1단계. 네이버 개발자센터에서 검색 API 키 발급

1. [네이버 개발자센터](https://developers.naver.com/apps/#/register)에서 애플리케이션을 등록해요.
2. **사용 API**에서 **검색**을 선택해요. (지역 검색 `local.json` 포함, 하루 25,000회 무료)
3. 발급된 **Client ID**와 **Client Secret**을 메모해 둬요.

---

## 2단계. Wix 홈페이지를 서버로 연결

1. Wix 에디터 상단에서 **개발자 모드(Dev Mode / Velo)**를 켜요.
2. **CMS(데이터베이스)**에서 컬렉션을 하나 만들어요.
   - 컬렉션 이름(ID): `UniqnoteTourState` (대소문자 정확히)
   - 필드 추가: `title`(텍스트), `payload`(텍스트), `updatedAt`(텍스트)
3. **Wix 대시보드 → 개발자 도구 → 비밀 관리자(Secrets Manager)**에 아래 두 항목을 추가해요.
   - `NAVER_CLIENT_ID`: 1단계에서 받은 Client ID
   - `NAVER_CLIENT_SECRET`: 1단계에서 받은 Client Secret
4. 에디터 왼쪽 **코드 파일 → Backend**에 `http-functions.js` 파일을 만들고, 이 폴더의 `wix-backend/http-functions.js` 내용을 그대로 붙여 넣어요.
5. 사이트를 **게시(Publish)**해요.
6. 브라우저에서 아래 주소로 접속해 `{ "ok": true, ... }`가 보이면 성공이에요!
   - `https://내도메인.com/_functions/health`
   - (무료 wixsite 주소라면 `https://아이디.wixsite.com/사이트명/_functions/health`)

> 현재는 테스트용으로 로그인 없이 누구나 기록을 추가/수정할 수 있게 열려 있어요. 나중에 혼자만 수정하게 바꾸고 싶으면 `wix-backend/http-functions.js` 안의 `SYNC_ADMIN_TOKEN` 주석을 풀고 Wix 비밀 관리자에 비밀번호 토큰을 등록하면 돼요.

---

## 3단계. GitHub Pages로 배포

1. GitHub에서 새 저장소(Repository)를 만들고, 이 `Uniqnote_Tour` 폴더 전체(숨김 폴더 `.github/` 포함)를 올려요.
2. `sync-config.json`의 `apiBase`에 2단계에서 확인한 Wix 주소를 넣어요.
   ```json
   {
     "apiBase": "https://내도메인.com/_functions",
     "naverDisplay": 5,
     "autoSync": true
   }
   ```
3. 저장소의 **Settings → Pages → Build and deployment → Source**를 **GitHub Actions**로 바꿔요.
4. `main` 브랜치에 push되면 `.github/workflows/deploy-pages.yml`이 자동으로 빌드·검사를 마치고 Pages 주소를 만들어 줘요.

---

## 4단계. 사용 확인

- 앱 안 **기록 관리 → 서버 연동 · 네이버 검색**에서 `apiBase`를 확인하거나 **연결 확인 / 서버에서 불러오기 / 지금 서버로 올리기**를 눌러 바로 테스트할 수 있어요.
- 기존 브라우저에 이미 저장된 도장·식당이 있다면, 처음 한 번 **지금 서버로 올리기**를 눌러 주세요. 그 뒤부터는 링크를 가진 다른 사람도 저장된 기록을 함께 보고 수정할 수 있어요.
- **식당 → ＋ 식당 추가** 상단의 **네이버지도 직접 검색**에 상호나 지역을 입력해 결과를 누르면 이름·주소·시군구·지도 핀 좌표·네이버지도 링크가 자동으로 채워져요.
