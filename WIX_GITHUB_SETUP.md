# UNIQNOTE World Tour 배포

## 1. GitHub Pages에 브라우저 저장 버전 배포

현재 [GitHub Pages](https://bigeyeko.github.io/Uniqnote_Tour/)용 설정은 `sharedPassport: false`와 `naverSearch: false`입니다. `apiBase`에 Wix 주소가 있어도 꺼진 기능은 서버를 호출하지 않습니다. 새 Wix HTTP 함수는 아직 게시되지 않았으며 [기존 Wix 여권](https://www.onyourear.com/uniqnote-passport)은 별도로 유지합니다.

프로젝트 루트에서 Node.js 22 이상으로 실행합니다.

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

수정본을 커밋하고 `main`에 push합니다. [배포 기록](https://github.com/bigeyeko/Uniqnote_Tour/actions)에서 빌드와 배포가 모두 성공한 뒤 [식당 화면](https://bigeyeko.github.io/Uniqnote_Tour/#food)을 엽니다.

- **지도 검색 → 핀 꽂기**를 확인합니다. [Photon](https://github.com/komoot/photon)에서 [OpenStreetMap](https://www.openstreetmap.org/copyright) 장소를 검색하며 외부 계정이나 링크가 필요 없습니다. 소규모 검색용 공개 서버를 사용하므로 빈번한 대량 조회에는 별도 서버를 준비합니다.
- 결과가 없으면 **지도에 직접 찍기**로 위치를 지정합니다. **직접 추가**에서 네이버지도·카카오맵·구글 지도의 공유 내용을 선택적으로 붙여 넣을 수도 있습니다.
- 음식 종류와 대표 메뉴는 식당에, 먹은 메뉴는 각 방문에 저장합니다. 새 목록을 만들고 식당 한 곳을 여러 목록에 넣은 뒤 같은 브라우저에서 새로고침해 확인합니다.

여기까지가 현재 배포 범위입니다. 아래 항목은 서버 기능을 사용하려는 경우에만 진행합니다.

## 2. 추후 Wix 연동 전 기존 여권 보존

1. 현재 Wix 여권에서 **기록 관리 → 기록 백업 · JSON**으로 사본을 보관합니다. 백업은 공개 저장소에 넣지 않습니다.
2. Wix에서 기존 **UniqnoteSharedPass** 컬렉션을 유지합니다. 읽기, 추가, 변경, 삭제 권한은 모두 관리자입니다. 기존 필드는 title과 payload가 텍스트, versionNumber가 숫자입니다.
3. 기존 6,789개 장소는 배열 순서를 유지합니다. 서도는 p6789, 동도는 p6790입니다. 기존 장소 ID, 도장, 전리품 ID와 기기 저장 키 `uniqnote-island-passport-v1:uniqnote-korea-1`은 그대로 사용합니다.

## 3. Wix 공동 여권 활성화 (선택)

1. 귓속가득 사이트의 Wix 에디터에서 개발자 모드 → Backend를 엽니다. 기존 웹 모듈과 HTTP 함수 파일을 먼저 복사해 둡니다.
2. 기존 `backend/uniqnotePass.web.js`의 내용을 [생성된 웹 모듈](wix-backend/uniqnotePass.web.js)로 갱신합니다. 원본은 `wix-backend/passport-body.txt`, `food-links.inc.js`의 지도 URL 검증 함수, `shared-validation.inc.js`입니다.
3. [HTTP 함수](wix-backend/http-functions.js)를 `backend/http-functions.js`에 병합합니다. 다른 기능의 import나 엔드포인트는 유지합니다. 이미 같은 이름의 health 함수가 있다면 기존 이름을 덮어쓰지 않도록 두 곳을 함께 조정하세요.
4. 백엔드를 게시하고 [연결 상태](https://www.onyourear.com/_functions/health)에서 `protocol` 값이 `uq-pass-1`인지 확인합니다. `tourState`는 기존 압축된 버전 기록을 읽으며 `naverLocal`은 서버에서만 키를 사용합니다. 네이버 키 없이도 공동 저장과 지도 검색은 독립적으로 작동합니다.
5. 기존 Wix의 #html1과 페이지 코드는 이 단계까지 유지합니다. 예전 iframe에는 식당을 제외한 여권이 보이고, 예전 화면에서 수정해도 식당과 식당 도장이 보존됩니다.
6. GitHub Pages 출처에서 `tourState`를 읽을 수 있고 기존 기록과 식당·저장 목록이 보존되는지 별도 테스트 데이터로 검증합니다. 성공한 뒤 `sync-config.json`에서 `sharedPassport`만 `true`로 변경하고 1절의 검사와 배포를 반복합니다. `naverSearch`는 계속 `false`로 둡니다.
7. Wix의 숨김 페이지 **Uniqnote Passport**에서 HTML 요소 #html1에 표시할 주소를 **웹사이트 주소** 방식으로 `https://bigeyeko.github.io/Uniqnote_Tour/`로 설정합니다. 기존 엔트리 주소와 프로필 음표 버튼은 유지합니다. 새 화면은 HTTP를 직접 호출하므로 예전 메시지 중계 코드는 페이지에서 제거할 수 있습니다.
8. Wix 게시 후 로그아웃한 두 브라우저에서 한쪽의 찜 변경이 다른 쪽에 나타나는지 확인하고 찜을 원래대로 되돌립니다. 식당 검색, 선택 저장, 새로고침을 확인합니다. 키는 화면과 개발자 도구의 요청 주소에 포함되지 않습니다.

## 4. 네이버 검색 별도 활성화 (선택)

1. [네이버 클라우드의 NAVER API HUB](https://console.ncloud.com/naver-api-hub/subscription?platform=common)에 로그인합니다. [2026년 7월 31일부터 신규 신청이 이곳으로 옮겨졌습니다.](https://developers.naver.com/notice/article/32530)
2. **Subscription → 서비스 이용 신청**에서 현재 요금과 동의 항목을 확인합니다. [Application 등록](https://guide.ncloud-docs.com/docs/apihub-application)에서 **NAVER 검색 → 지역**만 선택하고 이름을 `UNIQNOTE-World-Tour`로 지정합니다. 공개 검색이므로 콘솔의 이용 한도와 알림도 확인합니다.
3. Application의 인증 정보에서 발급된 두 값을 귓속가득 사이트의 **비밀 관리자**에 등록합니다. Client ID는 `NAVER_CLIENT_ID`, Client Secret은 `NAVER_CLIENT_SECRET`으로 저장합니다. 비밀값은 코드, 채팅, GitHub 설정 파일 어디에도 넣지 않습니다. Wix가 [지역 검색 API](https://api.ncloud-docs.com/docs/naver-api-hub-search-local)를 호출할 때 두 값을 각각 `X-NCP-APIGW-API-KEY-ID`, `X-NCP-APIGW-API-KEY` 헤더에 넣습니다.
4. 게시한 `naverLocal`의 실제 응답과 표시를 검증한 뒤 `sync-config.json`의 `naverSearch`만 `true`로 바꾸고 1절을 반복합니다. [NAVER API HUB 검색 특약](https://www.ncloud.com/support/notice/all/2243)에 따라 네이버 결과는 확인용으로만 표시합니다. 핀 저장에는 계속 Photon 검색을 사용합니다.

## 기기 기록과 공동 여권

공동 여권을 활성화하면 주소를 아는 누구나 읽고 수정할 수 있습니다. **기록 관리 → 공동 여권 설정**에서 **이 기기 여권 열기**로 돌아갈 수 있습니다. 브라우저 기록은 자동으로 업로드되지 않습니다. 주소나 기기를 바꾸려면 원래 브라우저에서 JSON을 백업하고 원하는 여권에 불러옵니다.

서로 다른 변경은 병합하고 같은 필드의 충돌은 편집본을 보관합니다. 서버는 최근 60개 버전을 유지합니다. 개인 방문 정보와 개인 로고는 공개 저장소나 배포 파일에 넣지 않습니다.
