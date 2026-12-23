# 식당 검색 자료

2026년 12월 23일 빌드에서 사용하는 고정 자료입니다. 원자료의 작성 시점은 서로 다릅니다. 개업과 폐업, 가격이나 메뉴의 변경은 자동으로 반영되지 않습니다.

* [한국관광공사 국문 관광정보 서비스](https://www.data.go.kr/data/15101578/openapi.do)에서 제공하는 식당의 콘텐츠 ID, 상호, 주소, 좌표, 음식 분류, 대표 메뉴와 사진 경로를 사용했습니다. [식당 목록과 대표 메뉴 사본](https://github.com/ingmaster83-code/wooamenu/tree/main/data) 및 [관광지 정보 사본](https://github.com/Jkim1647/SSAFY-16th-Semester-1-Comprehensive-Project/blob/HEAD/projects/06-enjoytrip-ev-db/src/main/resources/data/attractions-ssafy.csv.gz)에서 필요한 항목을 추렸습니다.
* 기본 식당 목록의 대표 사진은 콘텐츠 ID와 정규화한 상호가 일치하고 두 좌표 사이 거리가 220m 이내일 때 연결했습니다. [진주회관](https://english.visitkorea.or.kr/svc/contents/contentsView.do?menuSn=352&vcontsId=91314)은 관광공사 영문 소개에서 같은 주소의 대표 사진을 확인했습니다. 한국관광공사가 제공하는 사진 주소에서 원래 비율로 표시하며 이미지 파일은 배포본에 포함하지 않습니다. 사진의 권리와 공공누리 이용 조건은 각 원자료를 따릅니다.
* `python3 data/pack-food-photos.py attractions-ssafy.csv.gz`로 기본 목록에 없는 관광공사 음식점의 사진 색인 `food-photos.json`을 갱신합니다. 이 색인만으로는 새 식당을 등록하지 않습니다. 검색 결과와 저장한 식당은 정규화한 상호와 도로명·건물 번호가 같고 좌표 차이가 100m 이내인 사진 한 건만 표시합니다. 도로명 주소를 비교할 수 없을 때는 20m 이내로 제한합니다. 서로 다른 사진이 겹치면 자동 선택하지 않습니다. 검색 목록에는 작은 사진을 쓰고 선택 후에는 큰 사진을 요청합니다. 사진 주소는 여권에 저장하지 않습니다.
* [부산광역시 맛집 정보](https://www.data.go.kr/data/15084242/fileData.do)의 상호, 주소, 좌표와 메뉴를 함께 수록했습니다. 같은 상호와 주소 또는 같은 상호와 좌표가 반복되면 사진과 메뉴가 있는 항목을 우선했습니다.
* [서울관광재단 식당 운영 정보](https://www.data.go.kr/data/15098046/fileData.do)의 메뉴는 별도 압축 파일로 보관합니다. 지도 검색 결과에서 서울 자치구와 정규화한 상호가 일치하는 단일 항목에만 보충합니다. 이 자료로 새 핀 위치를 추정하지 않습니다.
* 지점명과 메뉴 선택지는 서울관광재단의 식당 운영 정보와 [다국어 메뉴 정보](https://www.data.go.kr/data/15097003/fileData.do)의 한국어판을 식당 ID로 대조했습니다. 2023년 1월 자료에서 자치구와 상호가 같은 여러 식당은 제외했습니다. 대표 메뉴가 없는 경우 메뉴판의 항목을 최대 5개까지 선택지로만 보여 줍니다. `python3 data/pack-seoul-options.py 운영정보.csv 다국어메뉴정보.zip`으로 `seoul-options.json.gz`를 다시 만들 수 있습니다.
* `seoul-12767`은 소상공인시장진흥공단의 상가 위치와 서울관광재단의 식당·메뉴 자료를 [압구정본점 정보](https://www.emmaru.com/matzip/matzip.do?code=M150425055822273922H&f=1&s=0&t=0) 및 [지점 메뉴](https://www.diningcode.com/profile.php?rid=yyVTkXYLDSQa)와 대조한 항목입니다.
* [카카오맵 장소 검색](https://apis.map.kakao.com/web/documentation/#services_Places_keywordSearch)은 식당과 카페를 실시간으로 표시합니다. 장소 ID가 포함된 상세 링크를 저장합니다. 상호·주소·전화번호·좌표·업종 응답은 화면을 닫을 때 폐기합니다. 여권의 식당 정보는 수록 자료, 별도의 지도 검색 결과, 사용자가 입력한 내용으로 채웁니다. [장소 정보 저장 범위](https://devtalk.kakao.com/t/local-api/149619)
* 지도 검색을 직접 실행하면 [Photon](https://photon.komoot.io/)을 통해 [© OpenStreetMap contributors · ODbL](https://www.openstreetmap.org/copyright)의 위치 정보를 조회합니다. 입력 중에는 기기에서 수록 자료만 검색합니다.

`food-stops.json`의 행은 출처 코드, 식당 이름, 주소, 위도, 경도, 분류, 대표 메뉴, 한국관광공사 사진의 상대 경로 순서입니다. 한국관광공사 항목은 숫자 문자열이고 부산광역시 항목은 `busan`입니다. `seoul-menus.json.gz`는 자치구와 상호를 합친 키별 메뉴입니다. 대표 메뉴와 방문할 때 주문한 메뉴는 따로 보관합니다.

* [소상공인시장진흥공단 상가(상권)정보](https://www.data.go.kr/data/15083033/fileData.do)의 2026년 9월 음식 업종 815,570곳을 256개 지역으로 나눴습니다. 선택한 식당과 대조할 때 브라우저가 필요한 구역만 읽습니다. 원본의 상호, 지점명, 도로명 주소, 좌표, 업종을 사용하며 업종을 대표 메뉴로 쓰지 않습니다. 위치가 맞더라도 지점을 하나로 특정할 수 없다면 자동으로 채우지 않습니다.
* 데이터 갱신 시 `data/pack-directory.py`의 기준월을 바꾸고 `python3 data/pack-directory.py 원본.zip`을 실행하세요. `data/restaurant-directory.json`과 `dist/shops/기준월/`을 함께 배포합니다.
