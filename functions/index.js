/**
 * Cloud Functions de MCM Cantoral (codebase `cantoral`: desplegarlas no toca
 * las funciones de MCM App). `docs/planes/fork-cantoral/06-administracion.md`.
 *
 * claimCantoralAdmin({ code }) — «Soy administrador» (y el código del evento):
 *   1. Exige sesión (la anónima que abre la app sola).
 *   2. Cuenta el intento en `/_config/cantoral/adminAttempts/<uid>` (5/hora).
 *   3. Compara el código con las huellas de `/_config/cantoral/adminCodeHashes`
 *      cuya ficha (`/_config/cantoral/adminCodes`) no ha caducado (las huellas
 *      no las lee nadie: lo dicen las reglas, que son de `mcmapp`) y, si no,
 *      con el código para dirigir el evento.
 *   4. Si coincide, `users/<uid>/isAdmin = true` (lo que ya mira el NAS) y
 *      apunta con qué código entró y hasta cuándo vale.
 *
 * expireCantoralAdmins — cada hora: quita la marca a quien entró con un
 * código que ha caducado o se ha borrado (o con el del evento, pasado su día).
 */
'use strict';
const { onCall, HttpsError } = require('firebase-functions/v2/https');
const { onSchedule } = require('firebase-functions/v2/scheduler');
const { initializeApp } = require('firebase-admin/app');
const { getDatabase } = require('firebase-admin/database');
const {
  EVENT_CODE,
  countAttempt,
  eventLeadMatch,
  expiredGrants,
  matchCode,
  readCodes,
} = require('./logic');

initializeApp();

const REGION = 'europe-west1';

exports.claimCantoralAdmin = onCall(
  { region: REGION, maxInstances: 5 },
  async (request) => {
    const uid = request.auth && request.auth.uid;
    if (!uid) {
      throw new HttpsError(
        'unauthenticated',
        'Hace falta la sesión de la app.',
      );
    }
    const code = request.data && request.data.code;
    if (typeof code !== 'string' || code.length > 128) {
      throw new HttpsError('invalid-argument', 'Código no válido.');
    }

    const db = getDatabase();
    const now = Date.now();
    let allowed = false;
    await db
      .ref(`_config/cantoral/adminAttempts/${uid}`)
      .transaction((prev) => {
        const r = countAttempt(prev, now);
        allowed = r.allowed;
        return r.next;
      });
    if (!allowed) {
      throw new HttpsError('resource-exhausted', 'Demasiados intentos.');
    }

    const [hashes, meta] = await Promise.all([
      db.ref('_config/cantoral/adminCodeHashes').get(),
      db.ref('_config/cantoral/adminCodes').get(),
    ]);
    let grant = null;
    const hit = matchCode(code, readCodes(hashes.val(), meta.val(), now));
    if (hit) {
      grant = { code: hit.id, expiresAt: hit.expiresAt };
    } else {
      const ev = await db.ref('songs/cantoralConfig/data/event').get();
      const evHit = eventLeadMatch(code, ev.val(), now);
      if (evHit) grant = { code: EVENT_CODE, expiresAt: evHit.expiresAt };
    }
    if (!grant) return { ok: false, reason: 'bad-code' };

    await db.ref().update({
      [`users/${uid}/isAdmin`]: true,
      [`_config/cantoral/admins/${uid}`]: {
        at: now,
        code: grant.code,
        ...(grant.expiresAt ? { expiresAt: grant.expiresAt } : {}),
      },
      [`_config/cantoral/adminAttempts/${uid}`]: null,
    });
    return { ok: true, expiresAt: grant.expiresAt || null };
  },
);

exports.expireCantoralAdmins = onSchedule(
  { region: REGION, schedule: 'every 60 minutes', timeZone: 'Europe/Madrid' },
  async () => {
    const db = getDatabase();
    const [admins, hashes, meta] = await Promise.all([
      db.ref('_config/cantoral/admins').get(),
      db.ref('_config/cantoral/adminCodeHashes').get(),
      db.ref('_config/cantoral/adminCodes').get(),
    ]);
    const gone = expiredGrants(
      admins.val(),
      hashes.val(),
      meta.val(),
      Date.now(),
    );
    if (!gone.length) return;
    const patch = {};
    for (const uid of gone) {
      patch[`users/${uid}/isAdmin`] = null;
      patch[`_config/cantoral/admins/${uid}`] = null;
    }
    await db.ref().update(patch);
  },
);
