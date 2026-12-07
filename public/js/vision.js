// Reconocimiento de cartas en la foto de una mano, con la API de Claude (visión).
// La llave de la API se guarda SOLO en este navegador (localStorage), igual que el token de GitHub: nunca se publica.
import { SUITS, RANKS } from './logic.js';

const KEY = 'mpc_claude_key';
const MODEL = 'claude-opus-5-5';
const CODES = Object.keys(SUITS).flatMap((s) => RANKS.map((r) => r + s));

export const visionKey = () => {
  try {
    return localStorage.getItem(KEY) || '';
  } catch {
    return '';
  }
};
export function setVisionKey(k) {
  try {
    if (k) localStorage.setItem(KEY, k.trim());
    else localStorage.removeItem(KEY);
  } catch {}
}

const SCHEMA = {
  type: 'object',
  properties: {
    board: { type: 'array', items: { type: 'string', enum: CODES }, description: 'Cartas comunitarias en orden: flop (3), turn, river' },
    hands: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          cards: { type: 'array', items: { type: 'string', enum: CODES } },
          where: { type: 'string', description: 'Ubicación de la mano en la foto, en español (p. ej. "abajo a la izquierda")' },
        },
        required: ['cards', 'where'],
        additionalProperties: false,
      },
    },
    doubtful: { type: 'array', items: { type: 'string', enum: CODES }, description: 'Cartas que no se ven con claridad' },
  },
  required: ['board', 'hands', 'doubtful'],
  additionalProperties: false,
};

const PROMPT = `Esta es una foto de una mano de Texas Hold'em al momento del all in / showdown, tomada en la mesa.
Identifica:
1. Las cartas comunitarias (board) que estén boca arriba en el centro de la mesa, en el orden en que salieron: primero las 3 del flop, luego turn y river (normalmente de izquierda a derecha). Si no hay board, devuelve una lista vacía.
2. Las cartas propias de cada jugador que estén boca arriba: cada jugador tiene 2 cartas, que suelen estar juntas y separadas del board, cerca del borde de la mesa o en la mano del jugador. Indica para cada par dónde está en la foto.
No inventes cartas que no se ven; ignora cartas boca abajo, fichas y el mazo.
Códigos: rango (A K Q J T 9 8 7 6 5 4 3 2; el 10 es T) + palo (s = picas ♠, h = corazones ♥, d = diamantes ♦, c = tréboles ♣). Ej: "Ah", "Td", "5c".
Fíjate bien en el palo de cada carta (el símbolo de las esquinas). Si alguna no se ve con claridad, da tu mejor estimación e inclúyela también en "doubtful".`;

async function toBase64(src) {
  if (src.startsWith('data:')) return { media: src.slice(5, src.indexOf(';')), data: src.slice(src.indexOf(',') + 1) };
  const blob = await (await fetch(src)).blob();
  const dataUrl = await new Promise((ok, ko) => {
    const r = new FileReader();
    r.onload = () => ok(r.result);
    r.onerror = ko;
    r.readAsDataURL(blob);
  });
  return toBase64(dataUrl);
}

// Devuelve { board: [...], hands: [{cards, where}], doubtful: [...] }
export async function recognizeCards(src) {
  const key = visionKey();
  if (!key) throw new Error('Falta la llave de la API de Claude (Ajustes → Reconocimiento de cartas).');
  const img = await toBase64(src);
  const r = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-api-key': key,
      'anthropic-version': '2026-10-21',
      'anthropic-beta': 'server-side-fallback-2026-07-01',
      'anthropic-dangerous-direct-browser-access': 'true',
    },
    body: JSON.stringify({
      model: MODEL,
      max_tokens: 16000,
      fallbacks: 'default',
      output_config: { effort: 'medium', format: { type: 'json_schema', schema: SCHEMA } },
      messages: [
        {
          role: 'user',
          content: [
            { type: 'image', source: { type: 'base64', media_type: img.media || 'image/jpeg', data: img.data } },
            { type: 'text', text: PROMPT },
          ],
        },
      ],
    }),
  });
  const res = await r.json().catch(() => ({}));
  if (!r.ok) {
    const msg = (res.error && res.error.message) || `error ${r.status}`;
    if (r.status === 401) throw new Error('La llave de la API de Claude no es válida.');
    if (r.status === 429) throw new Error('Demasiadas consultas seguidas; intenta en un momento.');
    throw new Error(msg);
  }
  if (res.stop_reason === 'refusal') throw new Error('Claude no pudo analizar esta foto.');
  const text = (res.content || []).filter((b) => b.type === 'text').map((b) => b.text).join('');
  let out;
  try {
    out = JSON.parse(text);
  } catch {
    throw new Error('La respuesta no se pudo leer; intenta de nuevo.');
  }
  return cleanResult(out);
}

// Valida y ordena lo reconocido: sin cartas repetidas, board de máx. 5, manos de 2 cartas
export function cleanResult(out) {
  const seen = new Set();
  const take = (arr, max) => (Array.isArray(arr) ? arr : []).filter((c) => CODES.includes(c) && !seen.has(c) && seen.add(c)).slice(0, max);
  const board = take(out.board, 5);
  const hands = (Array.isArray(out.hands) ? out.hands : []).map((h) => ({ cards: take(h.cards, 2), where: String(h.where || '') })).filter((h) => h.cards.length);
  const doubtful = (Array.isArray(out.doubtful) ? out.doubtful : []).filter((c) => CODES.includes(c));
  return { board, hands, doubtful };
}
