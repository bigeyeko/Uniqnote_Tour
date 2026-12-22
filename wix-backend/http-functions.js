// Wix Velo · Backend/http-functions.js
// Keep unrelated site endpoints when merging this file. Do not create another CMS collection.
import { response } from 'wix-http-functions';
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
