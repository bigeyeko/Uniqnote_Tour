#!/usr/bin/env python3
"""Build travel map backgrounds from elevation samples and open hydrography.

Requirements: Python 3.10+, NumPy, Pillow (WebP) and curl. Example:
python3 data/make-relief.py --cache /tmp/tour-relief --fetch
Then extract gis_osm_water_a_free_1.shp to /tmp/tour-relief from
https://download.geofabrik.de/asia/south-korea/south-korea-latest-free.shp.zip
(release used here: 261222) and run
python3 data/make-relief.py --cache /tmp/tour-relief
The app never requests any elevation service. Only rendered WebPs go to Pages.
Source: https://registry.opendata.aws/terrain-tiles/
Credits: https://github.com/tilezen/joerd/blob/master/docs/attribution.md
Global ETOPO1 terrain data: U.S. National Oceanic and Atmospheric Administration.
GMTED2010 and SRTM terrain data courtesy of the U.S. Geological Survey.
Hydrography via Geofabrik and local-atlas.json.gz © OpenStreetMap contributors, ODbL 1.0
https://www.openstreetmap.org/copyright
"""
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
import argparse
import gzip
import json
import math
import re
import subprocess
import struct

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parent
OUTPUT = ROOT.parent / 'dist' / 'relief'
# XYZ: zoom, left, top, right-exclusive, bottom-exclusive.
AREAS = {'korea': (9,430,193,446,208), 'seoul': (13,6978,3165,6994,3179)}
SRC = 'https://elevation-tiles-prod.s3.amazonaws.com/terrarium'
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('--cache', required=True, type=Path)
parser.add_argument('--fetch', action='store_true', help='download public elevation tiles into the cache only')
parser.add_argument('--area', choices=AREAS.keys())
args = parser.parse_args()


def get_tile(t):
    z,x,y = t
    p = args.cache / f'{z}-{x}-{y}.png'
    if not p.exists():
        tmp = p.with_suffix('.part')
        hdr = p.with_suffix('.headers')
        subprocess.run(['curl', '-fsSL', '--max-time', '25', '--retry', '3',
                        '-o', str(tmp), '-D', str(hdr), f'{SRC}/{z}/{x}/{y}.png'], check=True)
        with Image.open(tmp) as im:
            assert im.size == (256,256) and im.format == 'PNG'
            im.verify()
        tmp.replace(p)
    return p


def fetch_tiles(z, x0, y0, x1, y1):
    tiles = [(z,x,y) for y in range(y0,y1) for x in range(x0,x1)]
    print('Fetching XYZ', z, len(tiles), flush=True)
    with ThreadPoolExecutor(max_workers=6) as workers:
        for i,p in enumerate(workers.map(get_tile, tiles)):
            if (i+1)%48 == 0:
                print('Received', i+1, flush=True)
    print('Sources', sorted(set(s for p in args.cache.glob(f'{z}-*.headers')
          for s in re.findall(r'\b([a-z0-9]+)/[\w.-]+\.tif', p.read_text().lower()))), flush=True)


def bounds(z,x0,y0,x1,y1):
    lon = lambda i: 360 * i / (1<<z) - 180
    lat = lambda j: math.degrees(math.atan(math.sinh(math.pi*(1-2*j/(1<<z)))))
    return [[lat(y1),lon(x0)],[lat(y0),lon(x1)]]


def surface(z,x0,y0,x1,y1):
    dem = np.empty(((y1-y0)*256, (x1-x0)*256), dtype=np.float32)
    for y in range(y0,y1):
        for x in range(x0,x1):
            with Image.open(args.cache / f'{z}-{x}-{y}.png') as tile:
                r,g,b = np.array(tile.convert('RGB'), dtype=np.float32).transpose(2,0,1)
            i,j = (y-y0)*256, (x-x0)*256
            dem[i:i+256,j:j+256] = (r-128)*256 + g + b/256
    return dem


def water_shapes(view):
    """Read only the relevant polygon rings of Geofabrik's WGS84 shapefile."""
    (south,west),(north,east) = view
    with (args.cache/'gis_osm_water_a_free_1.shp').open('rb') as shp:
        header = shp.read(100)
        assert struct.unpack_from('<i',header,32)[0] == 5 # Polygon
        while record := shp.read(8):
            length = struct.unpack('>ii',record)[1] * 2
            data = shp.read(length)
            if length < 44:
                continue
            xlo,ylo,xhi,yhi,n,k = struct.unpack_from('<4dii',data,4)
            if xlo > east or xhi < west or ylo > north or yhi < south:
                continue
            starts = np.frombuffer(data,dtype='<i4',count=n,offset=44)
            xy = np.frombuffer(data,dtype='<f8',count=k*2,offset=44+n*4).reshape(-1,2)
            yield np.split(xy,starts[1:])


def masks(z,x0,y0,x1,y1):
    """Render water polygons, including interior islands such as Yeouido."""
    view = bounds(z,x0,y0,x1,y1)
    scale = 256*(1<<z)
    size = ((x1-x0)*256,(y1-y0)*256)
    land = Image.new('L',size)
    wet = Image.new('L',size)

    def project(c):
        u,v = c.T
        x = (u+180)*(scale/360)-x0*256
        y = (1-np.arcsinh(np.tan(np.deg2rad(v)))/np.pi)*(scale/2)-y0*256
        return np.column_stack((x,y))

    with gzip.open(ROOT/'local-atlas.json.gz','rt') as f:
        atlas = json.load(f)
    shore = ImageDraw.Draw(land)
    river = ImageDraw.Draw(wet)
    for layer in (0,3):
        for arr in atlas[layer]:
            c = np.array(arr).reshape(-1,2).cumsum(axis=0)/5000 + [123,31]
            xy = project(c)
            if (xy.max(0) < 0).any() or (xy.min(0) >= size).any():
                continue
            if layer == 0:
                shore.polygon(xy.ravel().tolist(),fill=255)
            else:
                # Keep thin upstream tributaries where no riverbank was traced.
                river.line(xy.ravel().tolist(),fill=145,width=2 if z>9 else 1)

    # Paint larger rings first, then cut out holes before drawing nested lakes.
    rings = []
    for parts in water_shapes(view):
        for points in parts:
            xy = project(points)
            x,y = xy.T
            area = (x[:-1]*np.diff(y)).sum() - (y[:-1]*np.diff(x)).sum()
            if abs(area) < 0.7:
                continue
            rings.append((area,xy))
    for area,xy in sorted(rings,key=lambda a:-abs(a[0])):
        river.polygon(xy.ravel().tolist(),fill=255 if area > 0 else 0)
    return (np.asarray(land.filter(ImageFilter.GaussianBlur(.6))),
            np.asarray(wet.filter(ImageFilter.GaussianBlur(.75 if z>9 else .55))))


def smooth(a,scale):
    """Low pass for the macro slope, preserving floating-point elevations."""
    if scale <= 1:
        return a
    im = Image.fromarray(a)
    small = im.resize((round(im.width/scale),round(im.height/scale)),Image.Resampling.BILINEAR)
    return np.asarray(small.resize(im.size,Image.Resampling.BICUBIC))

def ramp(x):
    t = np.clip(x,0,1)
    return t*t*(3-2*t)


def korea_opacity(x,y):
    """Blend towards the map water without straight lines over the peninsula."""
    # Northern fade follows the rising latitude of the east coast. The western
    # half starts further south, leaving more haze over the northwestern shore.
    north = 37.98 + .77*ramp((x-125.3)/3.4)
    fade_n = ramp((40.32-y)/(40.32-north))
    # Keep Baengnyeongdo, Marado, Ulleungdo and Dokdo fully opaque. Soften
    # the four corners more deeply where land continues outside our map.
    south = 33.02 + 1.62*ramp((x-127.25)/3.2)
    fade_s = ramp((y-32.04)/(south-32.04))
    fade_w = ramp((x-122.45)/(2.02+1.42*ramp((36.5-y)/2.7)))
    fade_e = ramp((133.49-x)/(1.5+1.65*ramp((36.95-y)/2.25)))
    return fade_n * fade_s * fade_w * fade_e



def render(name,z,x0,y0,x1,y1):
    xyz = (z,x0,y0,x1,y1)
    city = name == 'seoul'
    high = surface(*xyz)
    coast,hydro = masks(*xyz)
    h,w = high.shape
    lon = (x0*256+np.arange(w)+.5) * 360/(256<<z) - 180
    lat = np.rad2deg(np.arctan(np.sinh(np.pi*(1-2*(y0*256+np.arange(h)+.5)/(256<<z)))))
    meters = (40075016.69/(256<<z) * np.cos(np.deg2rad(lat))).astype('f')[:,None]
    # Multi-scale northwest illumination. Average out buildings in the city.
    terrain = smooth(np.maximum(0,high), 5 if city else 1)
    shade = np.zeros_like(high)
    for scale,weight in ([(1,.27),(13,.41),(37,.32)] if city else [(1,.44),(3,.37),(9,.19)]):
        dy,dx = np.gradient(smooth(terrain,scale))
        shade += weight * np.tanh((dx*.62+dy*.78)*6/meters)
    sea = smooth(np.minimum(0,high), 8)
    out = np.empty((h,w,4),dtype=np.uint8)

    levels = [0,32,80,160,320,620,1050,1450,2000]
    tints = np.asarray([(250,240,214),(246,238,212),(229,235,201),
                        (206,226,186),(181,214,174),(157,200,168),
                        (143,187,166),(155,191,177),(185,209,192)])
    fade_x = np.minimum(np.arange(w),np.arange(w)[::-1])/(w*.075)
    for j in range(0,h,256):
        rows = slice(j,j+256)
        y = lat[rows,None]
        land = coast[rows]/np.float32(255)
        # The atlas has an artificial northern edge. Keep the DEM coastline
        # outside the South Korean mainland, including neighbouring countries.
        local = ((y<37.84) & (y>33) & (lon>125.15) &
                 ((lon<129.83) | (y>36)) & ((lon<128.8) | (y>34.85)) &
                 ((lon>126.453) | (y<37.52))) | ((y>37.8) & (y<38.65) &
                 (lon>127.1) & (lon<129.5))
        shore = np.where(local,land,np.maximum((high[rows]>0),land*(y<37.84)))
        water = hydro[rows]/np.float32(255)*shore
        s = shade[rows]
        depth = np.maximum(0,-sea[rows])
        if city:
            yy = np.arange(j,j+len(y))
            fade_y = np.minimum(yy,h-1-yy)/(h*.075)
            alpha = ramp(np.minimum(fade_x,fade_y[:,None]))
        else:
            alpha = korea_opacity(lon,y)
            radial = ((lon-127.95)/5.5)**2 + ((y-36.65)/4.25)**2
            sea_mix = ramp((1-radial)/.87)
        out[rows,:,3] = np.rint(255*alpha)
        for i in range(3):
            ground = np.interp(terrain[rows],levels,tints[:,i])
            ground += s * [51,43,31][i]
            ocean = np.interp(depth,[0,30,90,400,2300,3800],
                             [[186,162,151,140,126,122],[229,219,211,201,186,181],
                              [222,224,222,222,215,212]][i])
            if not city:
                # Match the surrounding Leaflet water colour (#a3d5df).
                base = [163,213,223][i]
                ocean = base + (ocean-base)*sea_mix
            rgb = ocean+(ground-ocean)*shore
            rgb += ([128,201,215][i]-rgb)*water
            out[rows,:,i] = np.clip(rgb+.5,0,255)

    OUTPUT.mkdir(parents=True,exist_ok=True)
    fn = OUTPUT / (name+'.webp')
    Image.fromarray(out).save(fn,quality=87,method=5)
    print(fn.name, w,h,fn.stat().st_size, flush=True)


if __name__ == '__main__':
    args.cache.mkdir(parents=True,exist_ok=True)
    for name, area in AREAS.items():
        if args.area and name != args.area:
            continue
        print(name, bounds(*area), flush=True)
        if args.fetch:
            fetch_tiles(*area)
        else:
            render(name,*area)
