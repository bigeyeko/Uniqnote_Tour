# Offline build tool. Run with Python, osmium and shapely from a directory
# containing south-korea.osm.pbf from Geofabrik. The derived map data is
# © OpenStreetMap contributors and is available under the ODbL 1.0.
import gzip,json,time,zlib,re
from pathlib import Path
import osmium
from shapely import LineString,Polygon
from shapely.ops import linemerge
from collections import defaultdict
R=Path('.')
streets=defaultdict(list)
zones=defaultdict(list)
names=[]; started=time.time()
class Draw(osmium.SimpleHandler):
 def node(self,n):
  p=n.tags.get('place')
  peak=n.tags.get('natural')=='peak'
  if p not in ('city','town','suburb','quarter','village') and not peak:return
  label=n.tags.get('name:ko') or n.tags.get('name')
  if not label or len(label)>13 or not re.search('[가-힣]',label) or not n.location.valid():return
  if p=='village' and not label.endswith(('면','읍','리','동','시')):return
  names.append([round(n.location.lon,4),round(n.location.lat,4),label,4 if peak else ('city','town','suburb','quarter','peak','village').index(p)])
 def way(self,w):
  hw=w.tags.get('highway');na=w.tags.get('natural');wa=w.tags.get('waterway');land=w.tags.get('landuse')
  if hw in ('motorway','trunk'):k=5
  elif hw in ('primary','secondary'):k=4
  elif hw in ('tertiary',):k=3
  elif na=='water' and w.is_closed():k=2
  elif wa=='river':k=1
  elif (na=='wood' or land=='forest' or w.tags.get('leisure')=='park') and w.is_closed():k=0
  elif na=='coastline':k=8
  else:return
  try:
   coords=[(n.lon,n.lat) for n in w.nodes if n.location.valid()]
   if len(coords)<2:return
   if k==0 or k==2:
    poly=Polygon(coords)
    if poly.area>(0.000057 if k==0 else 0.000009):zones[k].append(poly.simplify(.00044 if k==0 else .00025,preserve_topology=False))
   else:streets[k].append(LineString(coords))
  except:pass
h=Draw()
h.apply_file(str(R/'south-korea.osm.pbf'),locations=True,idx='flex_mem')
def project(coords):
 return [int(round((c-d)*5000)) for pair in coords for c,d in zip(pair,(123,31))]
def encode(coords):
 a=project(coords);return [a[n]-(a[n-2] if n>=2 else 0) for n in range(len(a))]
# Polygonize the coastline with the artificial limiting frame outside the South Korean view.
coasts=linemerge(streets[8]);openparts=[];closed=[]
for l in coasts.geoms:
 if l.is_ring:closed.append(Polygon(l))
 elif l.length>1:openparts.append(l)
openparts.sort(key=lambda x:-x.length)
print('coasts',len(closed),[(l.length,tuple(l.coords[0]),tuple(l.coords[-1])) for l in openparts[:12]],flush=True)
main=[]
for l in openparts:
 if l.length>15:
  a,b=l.coords[0],l.coords[-1]
  poly=Polygon(list(l.coords)+[(b[0],40.9),(a[0],40.9),a])
  print('main',poly.area,poly.bounds)
  main.append(poly)
def encodeAreas(polys,tolerance,minArea):
 out=[]
 for p in polys:
  if p.area<minArea:continue
  polysimp=p.simplify(tolerance,preserve_topology=False)
  for part in ([polysimp] if polysimp.geom_type=='Polygon' else polysimp.geoms):
   if part.is_empty or part.area<minArea:continue
   out.append(encode(part.exterior.coords))
 return out
def encodeLines(lines,tol):
 merged=linemerge(lines)
 return [encode(x.simplify(tol).coords) for x in merged.geoms if x.length>.0004]
data=[encodeAreas(main+closed,.00028,.0000005),encodeAreas(zones[0],.00072,.00013),encodeAreas(zones[2],.00031,.000018)]
for k in [1,3,4,5]:
 data.append(encodeLines(streets[k],.00036 if k==1 else .00042))
data.append(sorted(names,key=lambda x:x[-1]))
for n,v in enumerate(data):
 t=json.dumps(v,separators=(',',':'),ensure_ascii=False).encode();print(n,len(v),len(t),len(zlib.compress(t,9)),flush=True)
Path('local-atlas.json.gz').write_bytes(gzip.compress(json.dumps(data,separators=(',',':'),ensure_ascii=False).encode(),compresslevel=9,mtime=0))
