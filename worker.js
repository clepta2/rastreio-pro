/**
 * worker.js — Cloudflare Worker Anycast para Rastreio & Frete Pro API
 * Rastreamento Unificado (Correios SRO S10, Jadlog, Loggi, Total Express, Azul Cargo, Mercado Envios, Shopee)
 * e Cálculo de Frete Multi-Transportadora em sub-2ms.
 *
 * @license MIT
 */

import { RastreioPro } from './rastreio-pro.js';

const SECURITY_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, x-api-key',
  'Access-Control-Max-Age': '86400',
  'Content-Type': 'application/json; charset=utf-8',
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'X-Ponte-Version': '3.0.0'
};

const ipBuckets = new Map();

function checkRateLimit(ipOrKey, limit = 60) {
  const now = Date.now();
  let b = ipBuckets.get(ipOrKey);
  if (!b || now > b.resetAt) {
    b = { count: 1, resetAt: now + 60000 };
    ipBuckets.set(ipOrKey, b);
    return { ok: true, remaining: limit - 1, resetAt: b.resetAt };
  }
  b.count++;
  if (b.count > limit) return { ok: false, remaining: 0, resetAt: b.resetAt };
  return { ok: true, remaining: limit - b.count, resetAt: b.resetAt };
}

function jsonResponse(data, status = 200, extra = {}) {
  return new Response(JSON.stringify(data, null, 2), {
    status,
    headers: { ...SECURITY_HEADERS, ...extra }
  });
}

export default {
  async fetch(request, env = {}) {
    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: SECURITY_HEADERS });
    }

    const url = new URL(request.url);
    const path = url.pathname.replace(/\/$/, '') || '/';

    const auth = request.headers.get('Authorization') || request.headers.get('x-api-key') || url.searchParams.get('key') || '';
    const cleanKey = auth.replace(/^Bearer\s+/i, '').trim();
    const isPro = Boolean(cleanKey && (cleanKey.startsWith('rst_') || cleanKey.startsWith('pnt_') || cleanKey.length >= 16));
    const ip = request.headers.get('cf-connecting-ip') || '127.0.0.1';
    const limit = isPro ? 300 : 60;
    const rl = checkRateLimit(isPro ? cleanKey : ip, limit);

    const rateHeaders = {
      'X-RateLimit-Limit': String(limit),
      'X-RateLimit-Remaining': String(rl.remaining)
    };

    if (!rl.ok && path !== '/health' && path !== '/status') {
      return jsonResponse({ ok: false, error: 'RATE_LIMIT_EXCEEDED', mensagem: 'Limite de requisições excedido.' }, 429, rateHeaders);
    }

    // 1. Healthcheck
    if (path === '/' || path === '/health' || path === '/status' || path === '/api/rastreio/health') {
      return jsonResponse({
        ok: true,
        service: 'Rastreio & Frete Pro API',
        version: '1.0.0',
        status: 'online',
        transportadorasSuportadas: RastreioPro.TRANSPORTADORAS.length,
        rotas: [
          'GET /api/rastreio/:codigo',
          'POST /api/rastreio/lote',
          'GET /api/rastreio/transportadoras',
          'POST /api/rastreio/frete'
        ]
      }, 200, rateHeaders);
    }

    // 2. Listar Transportadoras
    if (path === '/api/rastreio/transportadoras' || path === '/api/transportadoras') {
      return jsonResponse({
        ok: true,
        total: RastreioPro.TRANSPORTADORAS.length,
        transportadoras: RastreioPro.TRANSPORTADORAS
      }, 200, { ...rateHeaders, 'Cache-Control': 'public, max-age=86400' });
    }

    // 3. Calcular Frete e Prazo
    if (path === '/api/rastreio/frete' || path === '/api/frete/calcular') {
      let params = {
        cepOrigem: url.searchParams.get('cepOrigem') || '01001000',
        cepDestino: url.searchParams.get('cepDestino') || '20040002',
        pesoKg: url.searchParams.get('pesoKg') || 1.0,
        comprimentoCm: url.searchParams.get('comprimentoCm') || 20,
        alturaCm: url.searchParams.get('alturaCm') || 15,
        larguraCm: url.searchParams.get('larguraCm') || 15,
        valorDeclarado: url.searchParams.get('valorDeclarado') || 100
      };
      if (request.method === 'POST') {
        try {
          const b = await request.json();
          params = { ...params, ...b };
        } catch (_) {}
      }
      return jsonResponse(RastreioPro.calcularFrete(params), 200, rateHeaders);
    }

    // 4. Rastreamento em Lote
    if ((path === '/api/rastreio/lote' || path === '/api/rastrear/lote') && request.method === 'POST') {
      let codigos = [];
      try {
        const b = await request.json();
        codigos = Array.isArray(b) ? b : (b.codigos || []);
      } catch (_) {}
      const resultados = codigos.slice(0, 50).map(c => RastreioPro.rastrearEncomenda(c));
      return jsonResponse({ ok: true, total: resultados.length, resultados }, 200, rateHeaders);
    }

    // 5. Rastrear Encomenda Individual
    const matchCodigo = path.match(/^\/api\/rastreio\/([a-zA-Z0-9\-]+)$/i);
    const codigoQuery = url.searchParams.get('codigo') || (matchCodigo ? matchCodigo[1] : null);
    if (codigoQuery || path === '/api/rastreio') {
      const res = RastreioPro.rastrearEncomenda(codigoQuery);
      return jsonResponse(res, res.ok ? 200 : 400, rateHeaders);
    }

    return jsonResponse({ ok: false, error: 'NOT_FOUND', mensagem: 'Rota não encontrada no Rastreio Pro.' }, 404, rateHeaders);
  }
};
