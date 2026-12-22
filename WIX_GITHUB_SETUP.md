# UNIQNOTE World Tour 공동 저장

[투어](https://bigeyeko.github.io/Uniqnote_Tour/)와 [식당](https://bigeyeko.github.io/Uniqnote_Tour/#food)은 같은 Wix 여권을 읽고 편집합니다. 링크를 아는 누구나 로그인 없이 수정할 수 있습니다. 방문 기록, 도장 종류, 찜, 직접 추가한 장소, 식당과 목록을 공유합니다. 직접 고른 도장 이미지와 재생목록은 각 기기에만 남습니다.

## 기록 관리

- 서버 저장 상태는 **기록 관리 → 공동 여권 설정**에 표시됩니다. 필요하면 **지금 저장**이나 **새로고침**을 누를 수 있습니다.
- 일반적인 수정은 마지막 입력 후 약 0.55초 뒤에 전송합니다. 열린 지도는 15초마다, 다시 화면을 열 때도 변경을 확인합니다. 입력 중인 양식은 덮어쓰지 않습니다.
- 이전 개인 기록은 **이 기기 여권 열기**에서 확인합니다. 공유할 기록만 확인한 후 JSON으로 백업하고 공동 여권에서 불러와 합칠 수 있습니다. 파일로 연 HTML과 내보낸 사본에서는 공동 저장이 꺼집니다.
- 서로 다른 변경을 합치고 같은 항목의 충돌은 자동 덮어쓰기를 중단합니다. 설정에서 미전송 편집본을 백업한 뒤 서버 기록을 확인하세요. 비행기 모드나 탭 종료 전에 서버 저장 여부를 확인하세요.

## 게시

1. `node build.mjs`와 [자동 검사](.github/workflows/deploy-pages.yml)를 실행합니다. `main` 브랜치에 올리면 [GitHub Actions](https://github.com/bigeyeko/Uniqnote_Tour/actions)가 화면을 게시합니다.
2. [설정](sync-config.json)의 `apiBase`는 `https://www.onyourear.com/_functions`입니다. `sharedPassport`와 `autoSync`는 기본으로 켜져 있습니다. 검색에는 Photon을 사용합니다. Naver용 선택 파일은 게시하지 않습니다.
3. Wix 서버를 수정할 때만 [여권 모듈](wix-backend/uniqnotePass.web.js)과 [HTTP 함수](wix-backend/http-functions.js)를 Wix 에디터의 같은 이름의 백엔드 파일에 반영하고 게시합니다. 여권 모듈은 빌드 시 `passport-body.txt`와 검증 코드에서 생성됩니다. 기존 파일의 다른 기능은 유지합니다.
4. [연결 확인](https://www.onyourear.com/_functions/health)에서 `uq-pass-1`을 확인합니다. GitHub 주소에서 `tourState`의 읽기와 저장, 다른 브라우저의 자동 반영을 확인합니다.

## 데이터 호환성

기존 관리자 전용 컬렉션 `UniqnoteSharedPass`를 사용합니다. 읽기, 추가, 변경, 삭제 권한은 관리자만 유지합니다. 허용된 요청은 백엔드가 검증한 후 새 버전을 추가합니다. 최근 60개 버전을 보관합니다. 기존 6,791개 장소의 순서와 ID, 기기 저장 키 `uniqnote-island-passport-v1:uniqnote-korea-1`을 유지합니다. 기존 Wix 화면이 식당을 인식하지 못해도 그 화면의 저장 요청으로 식당 정보와 목록을 지우지 않습니다. 개인 백업과 운영 기록은 공개 저장소에 넣지 않습니다.
