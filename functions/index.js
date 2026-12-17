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
 *
 * revisarMapeo({ id, titulo, texto, canales, by }) — revisa un mapeo de
 * direcciones con Claude (`14-mapeo-de-direcciones.md` §4) y escribe la
 * respuesta en `tecnica/mapeos/datos/<id>/ia`, que ve todo el equipo. La app
 * ya ha puesto «pidiendo»; aquí queda «listo» (con los hallazgos) o «error».
 * 20 revisiones por hora y `uid`. La clave va en el secreto ANTHROPIC_API_KEY.
 */
'use strict';
const { onCall, HttpsError } = require('firebase-functions/v2/https');
const { onSchedule } = require('firebase-functions/v2/scheduler');
const { defineSecret } = require('firebase-functions/params');
const { logger } = require('firebase-functions');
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
const mapeoIa = require('./mapeoIa');

const ANTHROPIC_API_KEY = defineSecret('ANTHROPIC_API_KEY');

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

exports.revisarMapeo = onCall(
  {
    region: REGION,
    secrets: [ANTHROPIC_API_KEY],
    timeoutSeconds: 300,
    memory: '512MiB',
    maxInstances: 5,
  },
  async (request) => {
    const uid = request.auth && request.auth.uid;
    if (!uid) {
      throw new HttpsError(
        'unauthenticated',
        'Hace falta la sesión de la app.',
      );
    }
    let p;
    try {
      p = mapeoIa.leerPeticion(request.data);
    } catch (e) {
      throw new HttpsError('invalid-argument', String(e.message || e));
    }

    const db = getDatabase();
    const now = Date.now();
    let allowed = false;
    await db
      .ref(`_config/cantoral/mapeoIaAttempts/${uid}`)
      .transaction((prev) => {
        const r = countAttempt(prev, now, mapeoIa.MAX_POR_HORA, 60 * 60 * 1000);
        allowed = r.allowed;
        return r.next;
      });
    if (!allowed) {
      throw new HttpsError(
        'resource-exhausted',
        'Demasiadas revisiones seguidas.',
      );
    }
    const existe = await db.ref(`tecnica/mapeos/lista/${p.id}`).get();
    // Borrar deja la marca `borrado` en el índice: también cuenta como «no está».
    if (!existe.exists() || (existe.val() && existe.val().borrado)) {
      throw new HttpsError('failed-precondition', 'Ese mapeo no existe.');
    }

    const iaRef = db.ref(`tecnica/mapeos/datos/${p.id}/ia`);
    /** ¿Sigue siendo la petición de ahora? (otra más nueva gana). */
    const vigente = async () => {
      if (p.pedido === undefined) return true;
      const cur = (await iaRef.child('pedido').get()).val();
      return typeof cur !== 'number' || cur <= p.pedido;
    };
    const fallo = async (error) => {
      if (await vigente())
        await iaRef.update({ estado: 'error', error, at: Date.now() });
      return { ok: false, error };
    };

    let res;
    try {
      const Anthropic = require('@anthropic-ai/sdk');
      const client = new Anthropic({ apiKey: ANTHROPIC_API_KEY.value() });
      // Respaldo en el servidor: si el modelo declina, la API sigue con otro
      // (según el motivo) dentro de la misma llamada.
      res = await client.beta.messages.create({
        model: mapeoIa.MODEL,
        max_tokens: 16000,
        betas: ['server-side-fallback-2026-07-01'],
        fallbacks: 'default',
        output_config: {
          effort: 'high',
          format: { type: 'json_schema', schema: mapeoIa.SCHEMA },
        },
        system: mapeoIa.SYSTEM,
        messages: [{ role: 'user', content: mapeoIa.prompt(p) }],
      });
    } catch (e) {
      const Anthropic = require('@anthropic-ai/sdk');
      logger.error('revisarMapeo: llamada a Claude', e);
      if (e instanceof Anthropic.RateLimitError) {
        return fallo('La IA está saturada. Prueba otra vez en un minuto.');
      }
      if (e instanceof Anthropic.AuthenticationError) {
        return fallo('La clave de la IA del servidor no vale.');
      }
      return fallo('La IA no ha podido contestar. Prueba otra vez.');
    }

    if (res.stop_reason === 'refusal') {
      return fallo('La IA no ha querido revisar este mapeo.');
    }
    if (res.stop_reason === 'max_tokens') {
      return fallo('La respuesta de la IA se ha cortado. Prueba otra vez.');
    }
    let raw;
    try {
      raw = JSON.parse(mapeoIa.textoDe(res.content));
    } catch (e) {
      logger.error('revisarMapeo: respuesta sin JSON', e);
      return fallo('La IA ha contestado algo que no se entiende.');
    }
    const { items, resumen } = mapeoIa.validar(raw, p.canales);
    if (!(await vigente())) return { ok: true, n: items.length };
    await iaRef.update({
      estado: 'listo',
      at: Date.now(),
      items,
      resumen,
      error: null,
      ...(p.by && { by: p.by }),
    });
    return { ok: true, n: items.length };
  },
);
