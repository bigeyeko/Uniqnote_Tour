import { fetch } from 'wix-fetch';
import { secrets } from 'wix-secrets-backend.v2';
import { elevate } from 'wix-auth';

export function options_naverLocal(request) {
  return preflight(request, 'GET, OPTIONS');
}

function textField(value) {
  return typeof value === 'string' ? value.replace(/<[^>]*>/g, '')
    .replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&').trim() : '';
}

function sourceLink(value, fallback) {
  if (typeof value !== 'string' || !/^https?:\/\//i.test(value)) return fallback;
  try {
    const url = new URL(value);
    if (!url.username && !url.password && (url.protocol === 'https:' || url.protocol === 'http:')) return value;
  } catch {
    // Invalid and missing source links fall back to a Naver Map search.
  }
  return fallback;
}

function place(item) {
  const name = textField(item.title);
  const address = textField(item.address);
  const roadAddress = textField(item.roadAddress);
  const query = [roadAddress || address, name].filter(Boolean).join(' ');
  const mapUrl = 'https://map.naver.com/p/search/' + encodeURIComponent(query);
  // Naver Local uses WGS84. Handle both decimal and 10^7-scaled coordinate pairs.
  const x = Number(item.mapx), y = Number(item.mapy);
  const scale = x > 180 && y > 90 ? 1e7 : 1;
  const lon = x / scale, lat = y / scale;
  const inKorea = lat >= 31 && lat <= 40 && lon >= 123 && lon <= 133;
  return {
    name, address, roadAddress, category: textField(item.category),
    mapUrl, link: sourceLink(item.link, mapUrl),
    lat: inKorea ? lat : null, lon: inKorea ? lon : null
  };
}

async function naverKey(name) {
  const result = await elevate(secrets.getSecretValue)(name);
  const value = typeof result === 'string' ? result : result?.value;
  if (typeof value !== 'string' || !value.trim()) throw new Error('Missing configuration');
  return value.trim();
}

export async function get_naverLocal(request) {
  if (denied(request)) return forbiddenOrigin(request);
  const params = request.query || {};
  const q = typeof params.query === 'string' ? params.query.trim() : '';
  if (!q || q.length > 180) return failure(request, 400, 'query', '검색어를 180자 이내로 입력해 주세요.');
  const n = Number(params.display);
  const display = Number.isInteger(n) ? Math.max(1, Math.min(n, 5)) : 5;
  const sort = params.sort === 'comment' ? 'comment' : 'random';
  let id, secret;
  try {
    [id, secret] = await Promise.all([naverKey('NAVER_CLIENT_ID'), naverKey('NAVER_CLIENT_SECRET')]);
  } catch {
    return failure(request, 503, 'unconfigured', '네이버 검색이 아직 연결되지 않았어요.');
  }
  try {
    const url = 'https://naverapihub.apigw.ntruss.com/search/v1/local?query=' + encodeURIComponent(q) +
      '&display=' + display + '&start=1&sort=' + sort + '&format=json';
    const res = await fetch(url, {
      method: 'get',
      headers: { 'X-NCP-APIGW-API-KEY-ID': id, 'X-NCP-APIGW-API-KEY': secret, 'Cache-Control': 'no-cache, no-store' }
    });
    if (res.status === 429) return failure(request, 429, 'limit', '네이버 검색 한도에 도달했어요.');
    if (!res.ok) throw new Error('Search failed');
    const data = await res.json();
    if (!Array.isArray(data.items)) throw new Error('Invalid results');
    // Display this response in the order returned. Never persist Local results in the passport.
    const items = data.items.map(place);
    const total = Number.isSafeInteger(data.total) ? data.total : items.length;
    return json(request, 200, { ok: true, items, total });
  } catch {
    return failure(request, 502, 'search', '네이버 검색 결과를 불러오지 못했어요.');
  }
}
