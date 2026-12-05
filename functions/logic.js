/**
 * Lógica pura de `claimCantoralAdmin` y `expireCantoralAdmins` (sin
 * Firebase): huella del código, caducidad, el código del evento y el límite
 * de intentos por `uid`. La prueban `__tests__/claimCantoralAdmin.test.ts`.
 *
 * Cada código tiene dos nodos con la misma `<id>` (los escribe MCM Panel;
 * reglas de `mcmapp`, SEGURIDAD.md §3.1.ter):
 *   - `/_config/cantoral/adminCodeHashes/<id>`: SOLO la huella SHA-256 (hex)
 *     del código, que nadie puede leer. (Se acepta también lo de antes:
 *     `{ hash, expiresAt? }`.)
 *   - `/_config/cantoral/adminCodes/<id>`: `{ label?, expiresAt?, createdAt?,
 *     createdBy? }`. Con `expiresAt` (ms), el código deja de valer ese
 *     momento, y quienes entraron con él dejan de ser administradores (lo
 *     hace `expireCantoralAdmins`). Sin ficha o sin fecha, no caduca.
 *
 * El código para dirigir el evento (`songs/cantoralConfig/data/event`) también
 * vale (usuario, 05/12/2026): hasta el día siguiente al del evento.
 */
'use strict';
const crypto = require('crypto');

/** Intentos por `uid` y ventana (`06-administracion.md` §2: 5 por hora). */
const MAX_ATTEMPTS = 5;
const WINDOW_MS = 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;
const HEX64 = /^[0-9a-f]{64}$/;
/** El `code` de quien entró con el código del evento. */
const EVENT_CODE = 'evento';

/** El código como se compara: sin espacios a los lados ni mayúsculas. */
function normalizeCode(code) {
  return String(code ?? '')
    .trim()
    .toLowerCase();
}

/** Huella SHA-256 (hex) de un código: es lo único que se guarda. */
function hashCode(code) {
  return crypto.createHash('sha256').update(normalizeCode(code)).digest('hex');
}

/**
 * Los códigos que valen AHORA: `[{ id, hash, expiresAt }]` (`expiresAt` null
 * = no caduca). `rawHashes` = `adminCodeHashes` (lista u objeto
 * `{ id: huella | { hash, expiresAt? } }`); `rawMeta` = `adminCodes`
 * (`{ id: { expiresAt?, ... } }`), cuya fecha manda sobre la de la huella.
 */
function readCodes(rawHashes, rawMeta, now = Date.now()) {
  const entries = Array.isArray(rawHashes)
    ? rawHashes.map((v, i) => [String(i), v])
    : rawHashes && typeof rawHashes === 'object'
      ? Object.entries(rawHashes)
      : [];
  const meta = rawMeta && typeof rawMeta === 'object' ? rawMeta : {};
  const out = [];
  for (const [id, v] of entries) {
    const hash = typeof v === 'string' ? v : v && v.hash;
    if (typeof hash !== 'string' || !HEX64.test(hash)) continue;
    const m = meta[id];
    const exp =
      m && typeof m === 'object' && m.expiresAt !== undefined
        ? m.expiresAt
        : v && typeof v === 'object'
          ? v.expiresAt
          : undefined;
    const expiresAt = typeof exp === 'number' && exp > 0 ? exp : null;
    if (expiresAt !== null && expiresAt <= now) continue;
    out.push({ id, hash, expiresAt });
  }
  return out;
}

/** Solo las huellas de los que valen (lo de antes). */
function readHashes(rawHashes, rawMeta, now = Date.now()) {
  return readCodes(rawHashes, rawMeta, now).map((c) => c.hash);
}

/** El código que casa (tiempo constante por huella), o null. */
function matchCode(code, codes) {
  if (!normalizeCode(code)) return null;
  const mine = Buffer.from(hashCode(code), 'hex');
  let found = null;
  for (const c of codes) {
    const other = Buffer.from(c.hash, 'hex');
    if (other.length === mine.length && crypto.timingSafeEqual(mine, other)) {
      found = found || c;
    }
  }
  return found;
}

/** ¿El código coincide con alguna huella? */
function codeMatches(code, hashes) {
  return !!matchCode(
    code,
    hashes.map((hash) => ({ hash })),
  );
}

/**
 * La huella de la app (`services/live/protocol.ts` → `contentHash`, FNV-1a
 * de 32 bits en base 36): con ella guarda el panel el código del evento.
 */
function contentHash(text) {
  let h = 0x811c9dc5;
  const s = text ?? '';
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(36);
}

/**
 * Hasta cuándo vale el código del evento: el final del día SIGUIENTE al del
 * evento (UTC; da margen para retocar después). Sin fecha, 24 h.
 */
function eventGrantExpiry(date, now) {
  if (typeof date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(date)) {
    const start = Date.parse(`${date}T00:00:00Z`);
    if (!Number.isNaN(start)) return start + 2 * DAY_MS;
  }
  return now + DAY_MS;
}

/**
 * ¿Es el código para dirigir el evento? (4 cifras; la misma fórmula que
 * `services/live/eventLead.ts`.) Devuelve hasta cuándo vale, o null.
 */
function eventLeadMatch(code, event, now = Date.now()) {
  if (!event || typeof event !== 'object') return null;
  const { liveKey, leadPinHash, date } = event;
  if (typeof liveKey !== 'string' || !liveKey) return null;
  if (typeof leadPinHash !== 'string' || !leadPinHash) return null;
  const pin = String(code ?? '').trim();
  if (!/^\d{4}$/.test(pin)) return null;
  if (contentHash(`evento:${liveKey}:${pin}`) !== leadPinHash) return null;
  const expiresAt = eventGrantExpiry(date, now);
  return expiresAt > now ? { expiresAt } : null;
}

/**
 * A quién se le acaba (`expireCantoralAdmins`):
 *   - a quien entró con un código que ha caducado o ya no está (se mira el
 *     código, no la fecha apuntada al entrar: si el panel alarga la fecha,
 *     siguen dentro);
 *   - a quien entró con el del evento, pasado su día (`expiresAt`).
 * Los concedidos sin `code` (antes de la caducidad, o a mano) no se tocan.
 */
function expiredGrants(admins, rawHashes, rawMeta, now = Date.now()) {
  const valid = new Set(readCodes(rawHashes, rawMeta, now).map((c) => c.id));
  const out = [];
  if (!admins || typeof admins !== 'object') return out;
  for (const [uid, g] of Object.entries(admins)) {
    if (!g || typeof g !== 'object' || typeof g.code !== 'string') continue;
    const over =
      g.code === EVENT_CODE
        ? typeof g.expiresAt === 'number' && g.expiresAt <= now
        : !valid.has(g.code);
    if (over) out.push(uid);
  }
  return out;
}

/**
 * Cuenta un intento. `prev` = `{ count, since }` guardado (o nada). Devuelve
 * si se deja intentar y lo que hay que guardar.
 */
function countAttempt(prev, now, max = MAX_ATTEMPTS, windowMs = WINDOW_MS) {
  const fresh =
    !prev ||
    typeof prev.since !== 'number' ||
    typeof prev.count !== 'number' ||
    now - prev.since >= windowMs;
  const base = fresh ? { count: 0, since: now } : prev;
  if (base.count >= max) return { allowed: false, next: base };
  return { allowed: true, next: { count: base.count + 1, since: base.since } };
}

module.exports = {
  MAX_ATTEMPTS,
  WINDOW_MS,
  EVENT_CODE,
  normalizeCode,
  hashCode,
  readCodes,
  readHashes,
  matchCode,
  codeMatches,
  contentHash,
  eventGrantExpiry,
  eventLeadMatch,
  expiredGrants,
  countAttempt,
};
