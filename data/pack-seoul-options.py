"""Build optional Seoul branch names and dish choices from two public files.

python3 data/pack-seoul-options.py operations.csv multilingual-menus.zip
Seoul Tourism Organization datasets 15098046 and 15097003 (2023-01-11).
Do not use the landmark coordinates in the operations file as shop pins.
"""
import argparse
import csv
import gzip
import io
import json
import re
import unicodedata
import zipfile
from pathlib import Path


def clean(s):
    return ' '.join(unicodedata.normalize('NFKC', s).split())


def token(s):
    return re.sub(r'[^가-힣a-z0-9]', '', clean(s).lower())


def build(operations, menus):
    unique = {}
    with open(operations, encoding='cp949', errors='replace', newline='') as f:
        for row in csv.DictReader(f):
            if row['식당상태'] != 'NORMAL':
                continue
            name, branch = clean(row['식당명']), clean(row['지점명'])
            area = row['지역명'].strip()
            if not (token(name) and area.endswith('구')) or '�' in name + branch:
                continue
            if token(branch) and not token(name).endswith(token(branch)):
                name += ' ' + branch
            key = area + '|' + token(name)
            # An administrative district by itself cannot distinguish twins.
            unique[key] = None if key in unique else (
                row['식당(ID)'], name if token(branch) else '', bool(row['대표메뉴명'].strip()))
    places = {v[0]: (key, v[1], v[2], []) for key, v in unique.items() if v}
    skip = re.compile(r'추가|변경|포장|공기밥|사리|음료|콜라|사이다|주류|소주|맥주|시가|메뉴판|문의|무한리필권|^기타$')
    with zipfile.ZipFile(menus) as archive:
        with archive.open(next(n for n in archive.namelist() if n.endswith('MENU_INFO_KOREAN.csv'))) as raw:
            for row in csv.DictReader(io.TextIOWrapper(raw, encoding='utf-8-sig', newline='')):
                store = places.get(row['식당(ID)'])
                if not store or store[2] or len(store[3]) >= 5:
                    continue
                dish = clean(row['메뉴명'])
                dish = re.sub(r'\s*\((?:대|중|소|[SML]|Large|Medium|Small)\)$', '', dish, flags=re.I)
                if not 2 <= len(dish) <= 32 or skip.search(dish) or not token(dish):
                    continue
                if dish not in store[3]:
                    store[3].append(dish)
    options = {k: [n, choices] for k, n, _, choices in places.values() if n or choices}
    encoded = json.dumps(options, ensure_ascii=False, sort_keys=True, separators=(',', ':')).encode()
    Path(__file__).with_name('seoul-options.json.gz').write_bytes(gzip.compress(encoded, mtime=0))
    print(len(options), 'restaurants,', sum(bool(c) for _, c in options.values()), 'with dish choices')


if __name__ == '__main__':
    args = argparse.ArgumentParser()
    args.add_argument('operations')
    args.add_argument('menus')
    files = args.parse_args()
    build(files.operations, files.menus)
