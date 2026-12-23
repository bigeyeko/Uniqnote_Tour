"""Build the public restaurant tiles using only Python's standard library.

Source: 소상공인시장진흥공단_상가(상권)정보_20260930, 이용허락범위 제한 없음
https://www.data.go.kr/data/15083033/fileData.do

Run python3 data/pack-directory.py /path/to/official.zip from the project.
The input can also be a UTF-8 TSV of the seven columns listed in TSV below.
Only the business name, branch, street address, coordinates and cuisine go
into the map. Industry classifications are not evidence of a specific menu.
"""

import argparse
import csv
import gzip
import io
import json
import math
import re
import zipfile
from operator import itemgetter
from pathlib import Path


VERSION = "202609"
DATA = Path(__file__).resolve().parent
TILE_DIR = DATA.parent / "dist" / "shops" / VERSION
MANIFEST = DATA / "restaurant-directory.json"
TSV = ("name", "branch", "address", "lat", "lon", "category", "type")
CSV = ("상호명", "지점명", "도로명주소", "위도", "경도", "상권업종중분류명", "상권업종소분류명")
GWANGJU = {"광산구", "동구", "서구", "남구", "북구"}
MOBILE = re.compile(r"01[016789][-. ]?\d{3,4}[-. ]?\d{4}")

# Use the broader industry where it already describes a cuisine. Split
# catch-all categories such as 기타 간이 and 비알코올 with their finer codes.
CUISINE = {
    "서양식": "양식", "동남아시아": "동남아식", "기타 외국": "세계요리",
    "기타 간이": "간편식", "구내식당·뷔페": "구내식당", "비알코올": "카페",
}
SUBTYPE = {
    "빵/도넛": "베이커리", "카페": "카페", "아이스크림/빙수": "디저트",
    "떡/한과": "떡·한과", "버거": "버거", "피자": "피자", "치킨": "치킨",
    "김밥/만두/분식": "분식", "토스트/샌드위치/샐러드": "샌드위치·샐러드",
    "횟집": "횟집", "뷔페": "뷔페", "베트남식 전문": "베트남식",
}


def read_source(path):
    if path.suffix.lower() == ".tsv":
        with path.open(encoding="utf-8-sig") as src:
            if tuple(next(src).strip().split("\t")) != TSV:
                raise ValueError("Unexpected TSV header")
            for line in src:
                yield line.rstrip("\r\n").split("\t")
        return
    # Stream the source archive. No raw CSVs or contact details are copied.
    with zipfile.ZipFile(path) as archive:
        names = sorted(n for n in archive.namelist() if n.lower().endswith(".csv"))
        if not names or any(not n.endswith(VERSION + ".csv") for n in names):
            raise ValueError("Expected the official " + VERSION + " CSV archive")
        for name in names:
            with archive.open(name) as stream:
                reader = csv.reader(io.TextIOWrapper(stream, encoding="utf-8-sig", newline=""))
                header = next(reader)
                fields = itemgetter(*(header.index(key) for key in CSV))
                sector = header.index("상권업종대분류명")
                for row in reader:
                    if row and row[sector] == "음식":
                        yield fields(row)


def restaurants(source):
    for name, branch, address, lat, lon, group, detail in source:
        name, branch, address = (" ".join(v.split()) for v in (name, branch, address))
        if not name or not address or MOBILE.search(name + branch + address):
            continue
        try:
            lat, lon = round(float(lat), 6), round(float(lon), 6)
        except ValueError:
            continue
        if not (32 < lat < 40 and 124 < lon < 132):
            continue
        if address.startswith("전남광주통합특별시 "):
            _, district, street = address.split(" ", 2)
            province = "광주광역시" if district in GWANGJU else "전라남도"
            address = " ".join((province, district, street))
        cuisine = SUBTYPE.get(detail, CUISINE.get(group, group))
        yield (name, branch, address, lat, lon, cuisine)


def partition(rows, depth=8):
    """Median split on the longer physical axis, then emit tight leaf bounds."""
    latitudes, longitudes = itemgetter(3), itemgetter(4)
    south, north = min(map(latitudes, rows)), max(map(latitudes, rows))
    west, east = min(map(longitudes, rows)), max(map(longitudes, rows))
    if not depth or len(rows) == 1:
        # Deterministic tie-breaking includes shops sharing the same building.
        rows.sort(key=itemgetter(3, 4, 0, 1, 2, 5))
        yield (west, south, east, north), rows
        return
    width = (east - west) * math.cos(math.radians((south + north) / 2))
    rows.sort(key=longitudes if width > north - south else latitudes)
    middle = len(rows) // 2
    yield from partition(rows[:middle], depth - 1)
    yield from partition(rows[middle:], depth - 1)


def encode(value):
    return json.dumps(value, ensure_ascii=False, separators=(",", ":")).encode("utf-8")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("input", type=Path)
    args = parser.parse_args()
    rows = list(restaurants(read_source(args.input)))
    if not rows:
        raise ValueError("No usable businesses in source file")
    # Fix the initial order so TSV and archive rebuilds produce identical tiles.
    rows.sort()
    TILE_DIR.mkdir(parents=True, exist_ok=True)
    tiles = []
    for index, (bounds, places) in enumerate(partition(rows)):
        with (TILE_DIR / (str(index) + ".bin")).open("wb") as raw:
            with gzip.GzipFile(filename="", mode="wb", fileobj=raw, mtime=0,
                               compresslevel=6) as output:
                output.write(encode(places))
        tiles.append([*bounds, index, len(places)])
    MANIFEST.write_bytes(encode(dict(version=VERSION, count=len(rows), tiles=tiles)) + b"\n")
    print(f"Packed {len(rows):,} food businesses into {len(tiles)} tiles")


if __name__ == "__main__":
    main()
