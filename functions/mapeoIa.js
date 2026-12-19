/**
 * La revisión del mapeo de direcciones con IA
 * (`docs/planes/fork-cantoral/14-mapeo-de-direcciones.md` §4): el prompt,
 * el esquema de la respuesta y la validación, sin red, para poder probarlo
 * (`__tests__/revisarMapeoIa.test.ts`).
 *
 * La IA solo **sugiere**: nada de lo que conteste toca el mapeo. Cada
 * hallazgo lleva canales que existen y, si propone un arreglo de un toque,
 * un campo de los que la app sabe editar. Lo que no cuadra se tira.
 */
'use strict';
const crypto = require('crypto');

const MODEL = 'claude-opus-5-5';
const MAX_TEXTO = 60_000;
const MAX_ITEMS = 40;
const MAX_TXT = 400;
const MAX_VALOR = 80;
const NIVELES = ['error', 'aviso', 'duda', 'mejora'];
/** Ideas de mejora como mucho (lo importante son los errores). */
const MAX_MEJORAS = 8;
const CAMPOS = ['n', 'origen', 'destino', 'manguera', 'mesa', 'medio', 'dca'];
/** Revisiones por persona y hora (cada una cuesta). */
const MAX_POR_HORA = 20;
const ID_RE = /^[A-Za-z0-9_-]{1,64}$/;

const SYSTEM = `Eres técnico de sonido en directo y revisas el «mapeo de direcciones» de un evento: la tabla que dice, canal a canal, qué fuente va a qué canal de la caja de escenario (manguera / stagebox / QU-PAC), por qué entrada (IPxx) llega a la mesa, en qué fader y banco, a qué DCA va y adónde salen las mezclas (MTX, Mix, Aux).

En la columna de la mesa, «#N» es la toma física de la mesa (el conector donde se enchufa) e «IPN» el canal digital (input processing) al que se patchea: «#12 - IP29» se enchufa en la toma 12 y suena en el IP29. No es un error ni una errata: no propongas cambiar «#» por «IP». Sin «#», la toma es la del patch de fábrica (IP12 → toma 12); lo que llega por QU-PAC no ocupa tomas de la mesa. Dos fuentes en la misma toma física también chocan.

Busca solo errores e incoherencias reales que harían que algo no suene o suene donde no toca el día del evento:
- dos fuentes en la misma entrada de mesa o en el mismo canal de caja; huecos o saltos raros en la numeración;
- un nombre que no casa con su entrada (p. ej. «Violín 2» que llega por el canal del violín 1);
- un canal sin entrada de mesa, sin DCA cuando sus vecinos sí lo llevan, o con DCA ilegible;
- salidas que dicen una cosa en el nombre y otra en el destino (p. ej. «MTX 2» que va a MTX1);
- dudas apuntadas en el propio documento («¿B2?», «??», «revisar»).

Además, aunque no haya nada mal, puedes proponer **ideas para mejorar** el mapeo (nivel «mejora»), si de verdad ayudan el día del evento: agrupar en un DCA lo que va junto, ordenar los faders para que lo parecido quede seguido, nombres más claros o iguales para lo mismo, apuntar el micro que falta, dejar huecos de reserva, cosas así. Como mucho 8, las que más se noten. Si se puede hacer cambiando un único campo de un único canal, ponlo en «fix».

Reglas:
- No repitas lo que la app ya ha detectado (viene al final, en «Ya detectado por la app»). Si no encuentras nada nuevo, devuelve items vacío: es una respuesta buena.
- Cada hallazgo, en una frase corta en español de España, de tú, que se entienda en el escenario con prisa: qué pasa y qué harías. Sin introducciones ni relleno.
- «canales» son los identificadores que aparecen antes de los dos puntos en cada línea (p. ej. «s1c4»). Usa solo identificadores que existan.
- Propón «fix» solo si estás razonablemente seguro del valor correcto y es un único campo de un único canal; si no, fix = null.
- nivel: «error» si algo no va a funcionar, «aviso» si probablemente está mal, «duda» si hay que preguntarlo, «mejora» si no está mal pero se puede hacer mejor.
- «resumen»: una frase sobre cómo está el mapeo en general.`;

const SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['resumen', 'items'],
  properties: {
    resumen: { type: 'string' },
    items: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['nivel', 'txt', 'canales', 'fix'],
        properties: {
          nivel: { type: 'string', enum: NIVELES },
          txt: { type: 'string' },
          canales: { type: 'array', items: { type: 'string' } },
          fix: {
            anyOf: [
              { type: 'null' },
              {
                type: 'object',
                additionalProperties: false,
                required: ['c', 'campo', 'valor'],
                properties: {
                  c: { type: 'string' },
                  campo: { type: 'string', enum: CAMPOS },
                  valor: { type: 'string' },
                },
              },
            ],
          },
        },
      },
    },
  },
};

/** Lo que llega de la app, comprobado. Lanza un `Error` con el motivo. */
function leerPeticion(data) {
  const d = data && typeof data === 'object' ? data : {};
  if (typeof d.id !== 'string' || !ID_RE.test(d.id))
    throw new Error('id no válido');
  if (typeof d.texto !== 'string' || !d.texto.trim())
    throw new Error('falta el texto');
  if (d.texto.length > MAX_TEXTO)
    throw new Error('el mapeo es demasiado largo');
  const canales = Array.isArray(d.canales)
    ? d.canales.filter((c) => typeof c === 'string' && c.length <= 64)
    : [];
  if (!canales.length || canales.length > 2000)
    throw new Error('faltan los canales');
  return {
    id: d.id,
    titulo: typeof d.titulo === 'string' ? d.titulo.slice(0, 200) : '',
    texto: d.texto,
    canales,
    by: typeof d.by === 'string' ? d.by.slice(0, 8) : undefined,
    // Cuándo se pidió (`ia/pedido`): si alguien ha pedido otra revisión
    // después, esta respuesta ya no se escribe encima.
    pedido: Number.isFinite(d.pedido) ? d.pedido : undefined,
  };
}

function prompt(p) {
  return `Mapeo «${p.titulo || p.id}». Cada línea de canal es «id: campos [tipo]»; «—» separa bloques de 4 faders.\n\n${p.texto}`;
}

/** Id estable: el mismo hallazgo en otra revisión conserva lo que dijo el equipo. */
function hid(h) {
  const key = `${h.nivel}|${[...h.canales].sort().join(',')}|${h.txt.toLowerCase().replace(/\s+/g, ' ').trim()}`;
  return `ia-${crypto.createHash('sha1').update(key).digest('hex').slice(0, 10)}`;
}

const corta = (s, n) => {
  const t = String(s).replace(/\s+/g, ' ').trim();
  return t.length > n ? `${t.slice(0, n - 1)}…` : t;
};

/**
 * La respuesta de la IA, saneada: canales que existen, arreglos sobre un
 * campo editable de uno de esos canales, sin duplicados, como mucho 40.
 */
function validar(raw, canales) {
  const existe = new Set(canales);
  const out = [];
  const vistos = new Set();
  let mejoras = 0;
  const lista = raw && Array.isArray(raw.items) ? raw.items : [];
  for (const x of lista) {
    if (!x || typeof x !== 'object' || typeof x.txt !== 'string') continue;
    const txt = corta(x.txt, MAX_TXT);
    if (!txt) continue;
    const nivel = NIVELES.includes(x.nivel) ? x.nivel : 'aviso';
    if (nivel === 'mejora' && mejoras >= MAX_MEJORAS) continue;
    const cs = [
      ...new Set(
        (Array.isArray(x.canales) ? x.canales : []).filter((c) =>
          existe.has(c),
        ),
      ),
    ].slice(0, 12);
    let fix;
    const f = x.fix;
    if (
      f &&
      typeof f === 'object' &&
      existe.has(f.c) &&
      CAMPOS.includes(f.campo) &&
      typeof f.valor === 'string' &&
      f.valor.length <= MAX_VALOR
    ) {
      fix = { c: f.c, campo: f.campo, valor: f.valor.trim() };
      if (!cs.includes(f.c)) cs.unshift(f.c);
    }
    const h = { nivel, txt, canales: cs };
    const id = hid(h);
    if (vistos.has(id)) continue;
    vistos.add(id);
    if (nivel === 'mejora') mejoras += 1;
    out.push({ id, ...h, ...(fix && { fix }) });
    if (out.length >= MAX_ITEMS) break;
  }
  const resumen =
    raw && typeof raw.resumen === 'string' && raw.resumen.trim()
      ? corta(raw.resumen, 300)
      : out.length
        ? `${out.length} cosas que mirar.`
        : 'No he visto nada más que no cuadre.';
  return { items: out, resumen };
}

/** El texto JSON de la respuesta (los bloques de texto, juntos). */
function textoDe(content) {
  return (content || [])
    .filter((b) => b && b.type === 'text' && typeof b.text === 'string')
    .map((b) => b.text)
    .join('');
}

module.exports = {
  MODEL,
  MAX_TEXTO,
  MAX_ITEMS,
  MAX_MEJORAS,
  MAX_POR_HORA,
  NIVELES,
  CAMPOS,
  SYSTEM,
  SCHEMA,
  leerPeticion,
  prompt,
  hid,
  validar,
  textoDe,
};
