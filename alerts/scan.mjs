// Vigilante de señales de Mesa de trading.
// Lo ejecuta GitHub Actions cada 15 minutos (.github/workflows/senales.yml).
// Usa el mismo motor que la app (engine.js) y, si encuentra una señal CONFIRMADA
// en la última vela cerrada, envía un aviso al celular por ntfy y/o Telegram.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
await import(join(here, '..', 'engine.js'));
const E = globalThis.Engine;

// Configuración no secreta en alerts/config.json; las variables del repositorio la sustituyen si existen.
let CFG = {}; try { CFG = JSON.parse(readFileSync(join(here, 'config.json'), 'utf8')); } catch {}
const env = (k, d = '') => (process.env[k] || d).trim();
const list = v => (Array.isArray(v) ? v.join(',') : String(v || ''));
const WATCHLIST = env('WATCHLIST', list(CFG.watchlist) || 'BTCUSDT,ETHUSDT,SOLUSDT').split(/[\s,;]+/).filter(Boolean);
const INTERVALS = env('INTERVALS', list(CFG.intervals) || '1h').split(/[\s,;]+/).filter(i => E.IVS[i]);
const TD_KEY = env('TWELVE_DATA_KEY');
const NTFY_TOPIC = env('NTFY_TOPIC');
const NTFY_SERVER = env('NTFY_SERVER', 'https://ntfy.sh').replace(/\/$/, '');
const TG_TOKEN = env('TELEGRAM_TOKEN');
const TG_CHAT = env('TELEGRAM_CHAT_ID');
const APP_URL = env('APP_URL', CFG.app_url || '');
const MIN_TRADES = +env('MIN_TRADES', String(CFG.min_trades || 8)) || 8;
const HAS_CHANNEL = !!(NTFY_TOPIC || (TG_TOKEN && TG_CHAT));
const TEST = /^(1|true|si|sí|yes)$/i.test(env('PRUEBA'));
const STATE = join(here, 'state.json');

const log = (...a) => console.log(...a);
const sleep = ms => new Promise(r => setTimeout(r, ms));
const short = s => s.split(':').pop();

async function getJSON(url) {
  const r = await fetch(url, { headers: { 'user-agent': 'mesa-trading-alerts' } });
  let j = null; try { j = await r.json(); } catch {}
  if (!r.ok && !j) throw new Error(`HTTP ${r.status}`);
  return { ok: r.ok, status: r.status, j };
}

let lastTD = 0;
async function fetchBars(m, iv) {
  if (m.src === 'bin') {
    const q = `/api/v3/klines?symbol=${encodeURIComponent(m.s)}&interval=${E.IVS[iv].b}&limit=1000`;
    for (const host of ['https://data-api.binance.vision', 'https://api.binance.com', 'https://api.binance.us']) {
      try { const { j } = await getJSON(host + q); if (Array.isArray(j) && j.length) return E.closedOnly(E.parseBinance(j), iv); } catch {}
    }
    if (TD_KEY) return fetchBars({ src: 'td', s: m.s.replace(/USDT$/, '/USD') }, iv);
    throw new Error(`Binance no responde para ${m.s}`);
  }
  if (m.src === 'td') {
    if (!TD_KEY) throw new Error('falta TWELVE_DATA_KEY (necesaria para acciones, ETF, divisas y oro)');
    const wait = 8000 - (Date.now() - lastTD); if (wait > 0) await sleep(wait); // límite gratuito: 8 por minuto
    lastTD = Date.now();
    const { j } = await getJSON(`https://api.twelvedata.com/time_series?symbol=${encodeURIComponent(m.s)}&interval=${E.IVS[iv].t}&outputsize=1000&timezone=UTC&apikey=${encodeURIComponent(TD_KEY)}`);
    if (!j || j.status === 'error' || !Array.isArray(j.values)) throw new Error('Twelve Data: ' + (j && j.message ? j.message : 'sin datos'));
    return E.closedOnly(E.parseTD(j), iv);
  }
  throw new Error('sin datos gratuitos para este símbolo (futuros de CME o petróleo)');
}

async function send(title, message, dir) {
  const sent = [];
  if (NTFY_TOPIC) {
    const r = await fetch(NTFY_SERVER + '/', { method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ topic: NTFY_TOPIC, title, message, priority: 5, tags: [dir > 0 ? 'chart_with_upwards_trend' : dir < 0 ? 'chart_with_downwards_trend' : 'bell'], ...(APP_URL ? { click: APP_URL + '#senales' } : {}) }) });
    if (!r.ok) throw new Error(`ntfy respondió ${r.status}`); sent.push('ntfy');
  }
  if (TG_TOKEN && TG_CHAT) {
    const r = await fetch(`https://api.telegram.org/bot${TG_TOKEN}/sendMessage`, { method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ chat_id: TG_CHAT, text: `${title}\n\n${message}${APP_URL ? `\n\n${APP_URL}#senales` : ''}`, disable_web_page_preview: true }) });
    if (!r.ok) throw new Error(`Telegram respondió ${r.status}`); sent.push('Telegram');
  }
  if (!sent.length) throw new Error('No hay canal de aviso: configura NTFY_TOPIC o TELEGRAM_TOKEN y TELEGRAM_CHAT_ID.');
  return sent;
}

let state = { sent: [] };
if (existsSync(STATE)) { try { state = JSON.parse(readFileSync(STATE, 'utf8')); } catch {} }
const seen = new Set(state.sent);

if (!HAS_CHANNEL) log('AVISO: falta el secreto NTFY_TOPIC (o TELEGRAM_TOKEN y TELEGRAM_CHAT_ID). Se analizará, pero no se enviarán avisos.');
if (TEST && HAS_CHANNEL) {
  const via = await send('Prueba de Mesa de trading', `Los avisos funcionan. Vigilando ${WATCHLIST.map(short).join(', ')} en ${INTERVALS.join(', ')}.`, 0);
  log('Aviso de prueba enviado por', via.join(' y '));
}

let found = 0, errors = 0;
for (const iv of INTERVALS) {
  for (const sym of WATCHLIST) {
    const m = E.mapSym(sym);
    try {
      const B = await fetchBars(m, iv);
      if (B.length < 260) { log(`${sym} ${iv}: solo ${B.length} velas, se omite`); continue; }
      let HB = null; if (E.IVS[iv].h) { try { HB = await fetchBars(m, E.IVS[iv].h); } catch {} }
      const A = E.analyzeCore(B, HB, iv, MIN_TRADES), v = A.verdict, last = B[A.L];
      log(`${sym} ${iv}: puntuación ${A.sc.s}, ${v.kind}${v.s ? ' (' + E.SETN[v.s.k] + ')' : ''}`);
      if (v.kind !== 'ok') continue;
      const key = `${sym}|${iv}|${last.t}`; if (seen.has(key)) continue;
      if (!HAS_CHANNEL) { log('  → señal confirmada, pero no hay canal configurado para avisar'); continue; }
      const s = v.s, R = s.risk, w = s.dir > 0 ? 'COMPRA' : 'VENTA';
      const when = new Date(last.t * 1000 + E.IVS[iv].s * 1000).toISOString().slice(0, 16).replace('T', ' ') + ' UTC';
      const title = `${w} confirmada: ${short(sym)} (${E.IVS[iv].n})`;
      const msg = [`${E.SETN[s.k]} · vela cerrada ${when}`,
        `Entrada ${E.fP(s.entry)} · Stop ${E.fP(s.stop)}`,
        `Objetivos: ${E.fP(s.entry + s.dir * R)} (1R) · ${E.fP(s.entry + s.dir * 2 * R)} (2R) · ${E.fP(s.entry + s.dir * 3 * R)} (3R)`,
        `Historial aquí: ${v.h.n} señales, ${E.fN(v.h.wr * 100, 0)} % de acierto, ${E.fN(v.h.exp)} R de media.`,
        'Calcula el tamaño en la pestaña Riesgo antes de entrar.'].join('\n');
      const via = await send(title, msg, s.dir);
      seen.add(key); found++; log(`  → aviso enviado por ${via.join(' y ')}`);
    } catch (e) { errors++; log(`${sym} ${iv}: ${e.message}`); }
  }
}
state.sent = [...seen].slice(-300);
writeFileSync(STATE, JSON.stringify(state, null, 1) + '\n');
log(`Listo: ${found} avisos nuevos, ${errors} símbolos con error.`);
if (errors && errors === WATCHLIST.length * INTERVALS.length) process.exit(1);
