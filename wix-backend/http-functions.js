// Wix Editor → 개발 모드(Velo) → Backend → http-functions.js 에 그대로 붙여 넣으세요.
//
// 사전 준비:
// 1. Wix CMS 컬렉션 생성: 이름 `UniqnoteTourState`
//    - 필드: title (Text), payload (Text 또는 Object/JSON), updatedAt (Text)
//    - 권한: 사이트 콘텐츠 / 커스텀 (아래 코드에서 suppressAuth: true 로 테스트용 개방)
// 2. Wix 대시보드 → 개발자 도구 → 비밀 관리자(Secrets Manager)에 추가:
//    - NAVER_CLIENT_ID
//    - NAVER_CLIENT_SECRET
//    - (선택) 나중에 쓰기 제한을 걸고 싶으면 SYNC_ADMIN_TOKEN 추가
//
// 연동 주소 형식:
//   https://내도메인.com/_functions
//   (무료 wixsite 주소라면 https://아이디.wixsite.com/사이트명/_functions)

import { ok, badRequest, serverError, forbidden, response } from 'wix-http-functions';
import wixData from 'wix-data';
import { fetch } from 'wix-fetch';
import { getSecret } from 'wix-secrets-backend';

const COLLECTION = 'UniqnoteTourState';
const DOC_ID = 'main';
const MAX_PAYLOAD_BYTES = 450 * 1024; // Wix CMS 항목 크기 여유를 둔 안전 상한

function corsHeaders(request) {
  const origin = request?.headers?.origin || '*';
  return {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, X-Uniqnote-Token',
    'Access-Control-Max-Age': '86400',
    'Content-Type': 'application/json; charset=utf-8'
  };
}

function preflight(request) {
  return response({
    status: 204,
    headers: corsHeaders(request)
  });
}

export function options_tourState(request) {
  return preflight(request);
}

export function options_naverLocal(request) {
  return preflight(request);
}

export function options_health(request) {
  return preflight(request);
}

export function get_health(request) {
  return ok({
    headers: corsHeaders(request),
    body: {
      ok: true,
      service: 'uniqnote-tour-wix-backend',
      timestamp: new Date().toISOString()
    }
  });
}

export async function get_tourState(request) {
  try {
    const item = await wixData.get(COLLECTION, DOC_ID, { suppressAuth: true });
    if (!item || !item.payload) {
      return ok({
        headers: corsHeaders(request),
        body: { ok: true, empty: true, state: null, updatedAt: '' }
      });
    }
    const state = typeof item.payload === 'string' ? JSON.parse(item.payload) : item.payload;
    return ok({
      headers: corsHeaders(request),
      body: {
        ok: true,
        empty: false,
        state,
        updatedAt: item.updatedAt || state?.updatedAt || ''
      }
    });
  } catch (err) {
    // 아직 첫 저장 전이라 문서가 없는 경우
    if (String(err?.message || '').toLowerCase().includes('not found')) {
      return ok({
        headers: corsHeaders(request),
        body: { ok: true, empty: true, state: null, updatedAt: '' }
      });
    }
    return serverError({
      headers: corsHeaders(request),
      body: { ok: false, error: '서버에서 기록을 읽지 못했어요.', detail: String(err?.message || err) }
    });
  }
}

export async function post_tourState(request) {
  try {
    // 나중에 관리자만 저장하게 바꾸려면 아래 주석을 해제하고 Secrets Manager에 SYNC_ADMIN_TOKEN을 등록하세요.
    /*
    const expectedToken = await getSecret('SYNC_ADMIN_TOKEN').catch(() => '');
    const sentToken = request?.headers?.['x-uniqnote-token'] || '';
    if (expectedToken && sentToken !== expectedToken) {
      return forbidden({
        headers: corsHeaders(request),
        body: { ok: false, error: '저장 권한 토큰이 맞지 않아요.' }
      });
    }
    */

    const raw = await request.body.text();
    if (!raw || raw.length > MAX_PAYLOAD_BYTES) {
      return badRequest({
        headers: corsHeaders(request),
        body: { ok: false, error: '저장할 데이터가 비어 있거나 너무 커요.' }
      });
    }

    const parsed = JSON.parse(raw);
    const incoming = parsed?.state || parsed;
    if (!incoming || incoming.schemaVersion !== 1 || !incoming.records || !Array.isArray(incoming.customIslands)) {
      return badRequest({
        headers: corsHeaders(request),
        body: { ok: false, error: '올바른 유니크노트 여권 데이터 형식이 아니에요.' }
      });
    }

    const now = new Date().toISOString();
    incoming.updatedAt = incoming.updatedAt || now;
    const payload = JSON.stringify(incoming);

    await wixData.save(
      COLLECTION,
      {
        _id: DOC_ID,
        title: 'UNIQNOTE World Tour Shared State',
        payload,
        updatedAt: incoming.updatedAt
      },
      { suppressAuth: true }
    );

    return ok({
      headers: corsHeaders(request),
      body: { ok: true, updatedAt: incoming.updatedAt, bytes: payload.length }
    });
  } catch (err) {
    return serverError({
      headers: corsHeaders(request),
      body: { ok: false, error: '서버에 저장하지 못했어요.', detail: String(err?.message || err) }
    });
  }
}

function stripTags(str) {
  return String(str || '').replace(/<[^>]*>/g, '').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").trim();
}

export async function get_naverLocal(request) {
  try {
    const q = String(request?.query?.query || '').trim();
    if (!q) {
      return badRequest({
        headers: corsHeaders(request),
        body: { ok: false, error: '검색어를 입력해 주세요.' }
      });
    }
    const display = Math.min(Math.max(Number(request?.query?.display || 5), 1), 5);
    const start = Math.min(Math.max(Number(request?.query?.start || 1), 1), 100);
    const sort = request?.query?.sort === 'comment' ? 'comment' : 'random';

    const clientId = await getSecret('NAVER_CLIENT_ID');
    const clientSecret = await getSecret('NAVER_CLIENT_SECRET');
    if (!clientId || !clientSecret) {
      return serverError({
        headers: corsHeaders(request),
        body: { ok: false, error: 'Wix 비밀 관리자에 NAVER_CLIENT_ID 또는 NAVER_CLIENT_SECRET이 없어요.' }
      });
    }

    const url = `https://openapi.naver.com/v1/search/local.json?query=${encodeURIComponent(q)}&display=${display}&start=${start}&sort=${sort}`;
    const res = await fetch(url, {
      method: 'get',
      headers: {
        'X-Naver-Client-Id': clientId,
        'X-Naver-Client-Secret': clientSecret
      }
    });

    if (!res.ok) {
      const text = await res.text().catch(() => '');
      return serverError({
        headers: corsHeaders(request),
        body: { ok: false, error: `네이버 검색 API 오류 (${res.status})`, detail: text.slice(0, 300) }
      });
    }

    const data = await res.json();
    const items = (data.items || []).map((item) => {
      const rawX = Number(item.mapx);
      const rawY = Number(item.mapy);
      // 네이버 지역 검색 API v1 응답의 WGS84 정수 좌표 (1e7 스케일)
      const lon = Number.isFinite(rawX) && rawX > 1e8 ? rawX / 1e7 : null;
      const lat = Number.isFinite(rawY) && rawY > 1e8 ? rawY / 1e7 : null;
      const inKorea = lat !== null && lon !== null && lat >= 31 && lat <= 40 && lon >= 123 && lon <= 133;
      const name = stripTags(item.title);
      const roadAddress = stripTags(item.roadAddress);
      const address = stripTags(item.address);
      const queryForMap = [roadAddress || address, name].filter(Boolean).join(' ');
      return {
        name,
        category: stripTags(item.category),
        address,
        roadAddress,
        link: typeof item.link === 'string' ? item.link : '',
        mapUrl: `https://map.naver.com/p/search/${encodeURIComponent(queryForMap || name)}`,
        lat: inKorea ? Number(lat.toFixed(6)) : null,
        lon: inKorea ? Number(lon.toFixed(6)) : null
      };
    });

    return ok({
      headers: corsHeaders(request),
      body: { ok: true, query: q, total: Number(data.total || items.length), items }
    });
  } catch (err) {
    return serverError({
      headers: corsHeaders(request),
      body: { ok: false, error: '네이버 검색을 불러오지 못했어요.', detail: String(err?.message || err) }
    });
  }
}
