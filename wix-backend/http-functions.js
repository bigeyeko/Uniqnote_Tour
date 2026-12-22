// Wix Velo · Backend/http-functions.js
// Keep unrelated site endpoints when merging this file. Do not create another CMS collection.
import { response } from 'wix-http-functions';
import { fetch } from 'wix-fetch';
import { secrets } from 'wix-secrets-backend.v2';
import { elevate } from 'wix-auth';
import { Buffer } from 'buffer';
import { inflateSync } from 'zlib';
import { passport } from 'backend/uniqnotePass.web';

// CORS limits browser origins. The passport remains intentionally anonymous.
const origins = new Set([
  'https://bigeyeko.github.io',
  'https://www.onyourear.com',
  'https://onyourear.com'
]);
const maxRequestBytes = 500000; // Wix HTTP functions have a 512 KB request limit.
const maxStateBytes = 820000; // Match the shared passport's uncompressed limit.

function denied(request) {
  const origin = request.headers?.origin;
  return origin !== undefined && !origins.has(origin);
}

function headers(request) {
  const origin = request.headers?.origin;
  return {
    'Cache-Control': 'no-store',
    'Vary': 'Origin',
    'Content-Type': 'application/json; charset=utf-8',
    ...(origins.has(origin) ? { 'Access-Control-Allow-Origin': origin } : {})
  };
}

function json(request, status, body) {
  return response({ status, headers: headers(request), body });
}

function failure(request, status, key, error) {
  return json(request, status, { ok: false, key, error });
}

function forbiddenOrigin(request) {
  return failure(request, 403, 'origin', '허용되지 않은 주소예요.');
}

function preflight(request, methods) {
  if (denied(request)) return forbiddenOrigin(request);
  return response({
    status: 204,
    headers: {
      ...headers(request),
      'Access-Control-Allow-Methods': methods,
      'Access-Control-Allow-Headers': 'Content-Type',
      'Access-Control-Max-Age': '600'
    }
  });
}

export function options_health(request) {
  return preflight(request, 'GET, OPTIONS');
}

export function options_tourState(request) {
  return preflight(request, 'GET, POST, OPTIONS');
}

export function options_naverLocal(request) {
  return preflight(request, 'GET, OPTIONS');
}

export function get_health(request) {
  if (denied(request)) return forbiddenOrigin(request);
  return json(request, 200, { ok: true, service: 'uniqnote-tour-wix-backend', protocol: 'uq-pass-1' });
}

// Reuse the same version checks, validation, compression and revision history as #html1.
async function callPassport(request, command) {
  try {
    const result = await passport(command);
    if (['ok', 'saved', 'same', 'race'].includes(result.key)) {
      const ok = result.key !== 'race';
      return json(request, ok ? 200 : 409, { ...result, ok });
    }
    if (result.key === 'busy') return failure(request, 429, 'busy', '잠시 후 다시 저장해 주세요.');
    if (result.key === 'bulk') return failure(request, 409, 'bulk', '기록은 하나씩 지워 주세요.');
    if (result.key === 'size') return tooLarge(request);
    if (result.key === 'invalid') return invalid(request);
  } catch {
    // Never include CMS or other server errors in a public response.
  }
  return failure(request, 503, 'retry', '여권 서버에 연결하지 못했어요.');
}

function invalid(request) {
  return failure(request, 400, 'invalid', '여권의 버전이나 기록 형식을 확인해 주세요.');
}

function tooLarge(request) {
  return failure(request, 413, 'size', '여권의 저장 용량을 초과했어요.');
}

export async function get_tourState(request) {
  if (denied(request)) return forbiddenOrigin(request);
  const raw = request.query?.version ?? '-1';
  if (typeof raw !== 'string' || !/^(?:-1|0|[1-9]\d*)$/.test(raw) || !Number.isSafeInteger(Number(raw))) {
    return invalid(request);
  }
  return callPassport(request, { op: 'read', version: Number(raw), supportsFood: true });
}

export async function post_tourState(request) {
  if (denied(request)) return forbiddenOrigin(request);
  if (!/^application\/json\s*(?:;|$)/i.test(request.headers?.['content-type'] || '')) {
    return failure(request, 415, 'invalid', 'JSON 요청만 지원해요.');
  }
  let version, state;
  try {
    const raw = await request.body.text();
    if (Buffer.byteLength(raw, 'utf8') > maxRequestBytes) return tooLarge(request);
    const input = JSON.parse(raw);
    version = input.version;
    if (!Number.isSafeInteger(version) || version < 0) return invalid(request);
    state = input.state;
    // Large snapshots may use base64 of CompressionStream('deflate') over the state JSON.
    if (input.compressedState !== undefined) {
      const encoded = input.compressedState;
      if (state !== undefined || typeof encoded !== 'string' || !encoded) return invalid(request);
      const compressed = Buffer.from(encoded, 'base64');
      if (compressed.toString('base64') !== encoded) return invalid(request);
      const decoded = inflateSync(compressed, { maxOutputLength: maxStateBytes });
      state = JSON.parse(decoded.toString('utf8'));
    }
    if (!state || typeof state.owner !== 'string' || !Array.isArray(state.customIslands) ||
        !state.records || typeof state.records !== 'object' || Array.isArray(state.records)) return invalid(request);
  } catch (err) {
    return err?.code === 'ERR_BUFFER_TOO_LARGE' ? tooLarge(request) : invalid(request);
  }
  return callPassport(request, { op: 'write', version, state, supportsFood: true });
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
