"""Make a photo-only lookup from the public TourAPI attractions CSV.

Usage: python3 data/pack-food-photos.py attractions-ssafy.csv.gz
This does not create new business listings or download any images.
"""
import csv
import gzip
import json
import re
import sys
from pathlib import Path

DATA = Path(__file__).resolve().parent
RESOURCE = re.compile(
    r'https?://tong\.visitkorea\.or\.kr/cms/resource/(\d{2}/\d+_image[0-9_]+\.(?:jpe?g|png|gif|bmp))', re.I)
stops = {s[0]: s for s in json.loads((DATA / 'food-stops.json').read_text(encoding='utf-8'))}
photos = []
with gzip.open(sys.argv[1], 'rt', encoding='utf-8-sig') as stream:
    for row in csv.DictReader(stream):
        if row['contentTypeId'] != '39':
            continue
        thumb = row['firstImage2']
        if thumb and thumb.replace('_image3_', '_image2_') != row['firstImage']:
            raise ValueError('Unexpected TourAPI image pair for ' + row['contentId'])
        if row['contentId'] in stops:
            continue
        name, address = row['title'].strip(), row['addr1'].strip()
        photo = RESOURCE.fullmatch(row['firstImage2']) or RESOURCE.fullmatch(row['firstImage'])
        if not photo or not name or not address or not row['lat'] or not row['lng']:
            continue
        lat, lon = round(float(row['lat']), 6), round(float(row['lng']), 6)
        if 32 < lat < 40 and 124 < lon < 132:
            photos.append((name, address, lat, lon, photo[1]))
rows = (json.dumps(r, ensure_ascii=False, separators=(',', ':')) for r in sorted(set(photos)))
(DATA / 'food-photos.json').write_text('[\n' + ',\n'.join(rows) + '\n]\n', encoding='utf-8')
print(len(photos), 'supplemental photo records')
