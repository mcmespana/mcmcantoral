/**
 * Seguir por sección (`04-directo.md` §10.1). Quien dirige elige en la lista
 * de secciones de la canción la que viene («Estribillo», «Estrofa 2»,
 * «Puente»…) aunque no toque por orden; a quien sigue se le resalta y se le
 * lleva hasta ella. Los índices son los de `buildSheet`, que la hoja marca en
 * cada `<section data-i>` (zona espejo, `utils/songSheet.ts`).
 */
import { buildSheet, type SheetSection } from '@/utils/songSheet';
import { parseChordPro } from '@/utils/songDocument';

export interface LiveSectionCue {
  index: number;
  label: string;
}

function baseLabel(s: SheetSection): string | null {
  if (s.label) return s.label;
  switch (s.kind) {
    case 'verse':
      return s.number ? `Estrofa ${s.number}` : 'Estrofa';
    case 'chorus':
      return 'Estribillo';
    case 'bridge':
      return 'Puente';
    case 'instrumental':
      return 'Instrumental';
    default:
      return null;
  }
}

/** Las secciones de una canción para el «Ahora hacemos…» del maestro. */
export function sectionsForCue(content: string | undefined): LiveSectionCue[] {
  if (!content) return [];
  try {
    const { song } = parseChordPro(content);
    if (!song) return [];
    const model = buildSheet(song, { notation: 'EN' });
    const seen = new Map<string, number>();
    const out: LiveSectionCue[] = [];
    model.sections.forEach((s, index) => {
      const label = baseLabel(s);
      if (!label) return;
      const n = (seen.get(label) ?? 0) + 1;
      seen.set(label, n);
      out.push({ index, label: n > 1 ? `${label} · ${n}` : label });
    });
    return out;
  } catch {
    return [];
  }
}

/** Lo que dura el resalte de «vamos por aquí» (usuario, 10/12/2026: ≤ 1 min). */
export const LIVE_NOW_MS = 60_000;

/**
 * JS que resalta la sección `index` y, si ha cambiado, la lleva a la vista:
 * con scroll, centrada (salvo que la persona esté desplazando a mano); con
 * la hoja en páginas, pasa a la página donde empieza (si `autoPage`, el
 * «Pasar página solo» de quien sigue). `index < 0` quita el resalte.
 *
 * Cuando cambia la sección marcada, **parpadea dos veces** (en quien sigue y
 * en quien dirige, como confirmación de que ha salido). Volver a pintar la
 * misma (tras recargar o intercambiar la hoja) no parpadea ni mueve nada. El
 * resalte es un anillo POR DENTRO (por fuera lo cortaban las columnas) y se
 * apaga solo a los `LIVE_NOW_MS`.
 *
 * `ring = false` (la marca de pasar página): solo el parpadeo, sin anillo
 * (usuario, 11/12/2026). Pasar de una marca con anillo a una sin él (o al
 * revés) en la misma sección cuenta como cambio: parpadea.
 */
export function liveSectionScript(
  index: number,
  autoPage = true,
  ring = true,
): string {
  return `(function(){var n=${Math.trunc(index)};var MS=${LIVE_NOW_MS};var R=${ring ? 'true' : 'false'};var d=document;window.__liveAutoPage=${autoPage ? 'true' : 'false'};if(!d.getElementById('live-now-style')){var st=d.createElement('style');st.id='live-now-style';st.textContent='section.sec.live-now{box-shadow:inset 0 0 0 3px var(--sh-chord);border-radius:8px;transition:box-shadow .6s}section.sec.live-blink{position:relative}section.sec.live-blink::before{content:"";position:absolute;inset:0;border-radius:8px;background:var(--sh-chord);opacity:0;pointer-events:none;animation:live-blink 1.1s ease-in-out}@keyframes live-blink{0%,50%,100%{opacity:0}25%,75%{opacity:.28}}';d.head.appendChild(st);var mark=function(){window.__liveTouch=Date.now();};d.addEventListener('touchstart',mark,{passive:true});d.addEventListener('wheel',mark,{passive:true});}var changed=window.__liveNowIdx!==n||window.__liveNowRing!==R;window.__liveNowIdx=n;window.__liveNowRing=R;if(changed)window.__liveNowAt=Date.now();var fresh=Date.now()-(window.__liveNowAt||0)<MS;var els=d.querySelectorAll('section.sec[data-i]');var best=null;for(var k=0;k<els.length;k++){var e=els[k];e.classList.remove('live-now');var i=+e.getAttribute('data-i');var c=+(e.getAttribute('data-n')||1);if(n>=i&&n<i+c)best=e;}if(window.__liveNowTimer){clearTimeout(window.__liveNowTimer);window.__liveNowTimer=null;}if(best&&fresh&&R){best.classList.add('live-now');window.__liveNowTimer=setTimeout(function(){best.classList.remove('live-now');},MS-(Date.now()-window.__liveNowAt));}if(best&&changed){best.classList.remove('live-blink');void best.offsetWidth;best.classList.add('live-blink');setTimeout(function(){best.classList.remove('live-blink');},1200);var L=window.__SONG_LAYOUT__;var paged=d.body.classList.contains('paged');if(paged){if(window.__liveAutoPage&&L&&L.reveal)L.reveal(best);}else if(!window.__liveTouch||Date.now()-window.__liveTouch>4000)best.scrollIntoView({block:'center',behavior:'smooth'});}true;})();`;
}

/** Tiempo entre los dos toques de un doble toque (ms). */
export const DOUBLE_TAP_MS = 300;
/** Lo que se puede mover el dedo entre los dos toques (px). */
export const DOUBLE_TAP_SLOP = 30;

/**
 * Quien dirige, en directo: **doble toque** en una sección de su hoja =
 * «estamos aquí» (manda `{type:'live-section-dbltap', index}`). Un toque
 * sigue siendo lo de siempre y el toque largo, un apunte.
 *
 * Con la hoja en páginas, un toque pasa página: aquí, solo mientras el doble
 * toque está activo y solo en el tercio del medio, ese toque espera
 * `DOUBLE_TAP_MS` por si llega el segundo (y entonces no pasa página). Se
 * hace sin tocar la hoja (zona espejo): se adelanta al toque en la fase de
 * captura y, si queda en uno, pasa la página con `__SONG_LAYOUT__.page` como
 * haría la hoja. En los tercios de los lados el toque pasa página al
 * momento, como siempre: tocar dos veces deprisa porque no se movía (un iPad
 * lento) marcaba la sección en vez de pasar, y parecía que la página no
 * pasaba de ninguna manera (usuario, 19/12/2026).
 *
 * Un doble toque en un arreglo suelto («| Solo: violín», `.cue`) marca la
 * sección que anuncia, no la línea del arreglo.
 *
 * `enabled = false` lo apaga (dejar de dirigir, otra canción…).
 */
export function liveCueTapScript(enabled: boolean): string {
  return `(function(){window.__liveCueTap=${enabled ? 'true' : 'false'};try{document.documentElement.style.touchAction=${enabled ? "'manipulation'" : "''"};}catch(e){}if(window.__liveCueTapInstalled)return true;window.__liveCueTapInstalled=true;var MS=${DOUBLE_TAP_MS},SLOP=${DOUBLE_TAP_SLOP};var last=null,pending=null;function post(p){var m=JSON.stringify(p);try{if(window.ReactNativeWebView&&window.ReactNativeWebView.postMessage)window.ReactNativeWebView.postMessage(m);else if(window.parent&&window.parent!==window)window.parent.postMessage(m,'*');}catch(e){}}function secOf(el){var s=el&&el.closest?el.closest('section.sec[data-i]'):null;while(s&&s.classList.contains('cue')&&s.nextElementSibling)s=s.nextElementSibling;return s;}window.addEventListener('click',function(e){if(!window.__liveCueTap)return;var t=e.target;if(t&&t.closest&&t.closest('summary, a, button, [data-ap], .abc-lbl, .abc-box'))return;if(window.__SONG_LONGPRESS_AT__&&Date.now()-window.__SONG_LONGPRESS_AT__<900)return;var now=Date.now();var paged=document.body.classList.contains('paged');var W=window.innerWidth;if(paged&&(e.clientX<W/3||e.clientX>W*2/3)){last=null;if(pending){clearTimeout(pending);pending=null;}return;}var sec=secOf(t);if(last&&now-last.t<MS&&Math.abs(e.clientX-last.x)<SLOP&&Math.abs(e.clientY-last.y)<SLOP){var s0=last.sec;last=null;if(pending){clearTimeout(pending);pending=null;}if(paged)e.stopImmediatePropagation();var s=sec||s0;if(s)post({type:'live-section-dbltap',index:+s.getAttribute('data-i')});return;}last={t:now,x:e.clientX,y:e.clientY,sec:sec};if(paged){e.stopImmediatePropagation();var dir=e.clientX<window.innerWidth/3?-1:1;pending=setTimeout(function(){pending=null;var L=window.__SONG_LAYOUT__;if(!(L&&L.page&&L.page(dir)))post({type:'sheet-nav',dir:dir});},MS);}},true);true;})();`;
}

/**
 * El doble toque en la sección `index`: la etiqueta para «Ahora hacemos…»
 * (la de la lista de secciones o, si no tiene, «Aquí») o `null` si es la
 * que ya estaba marcada (otro doble toque la quita).
 */
export function cueForTap(
  index: number,
  current: number | null | undefined,
  cues: readonly LiveSectionCue[],
): LiveSectionCue | null {
  if (current === index) return null;
  return cues.find((c) => c.index === index) ?? { index, label: 'Aquí' };
}

/**
 * El pedal de quien dirige, con «el pedal pasa de sección» (Ajustes →
 * Pedal): la sección siguiente (`dir = 1`) o la anterior (`-1`) a la marcada
 * para «estamos aquí». Sin ninguna marcada, «siguiente» marca la primera.
 * `null` en el borde (o sin secciones): entonces el pedal hace lo de siempre
 * (pasar página y, al final, de canción).
 */
export function stepCue(
  current: number | null | undefined,
  cues: readonly LiveSectionCue[],
  dir: 1 | -1,
): LiveSectionCue | null {
  if (!cues.length) return null;
  if (current == null || current < 0) return dir > 0 ? cues[0] : null;
  if (dir > 0) return cues.find((c) => c.index > current) ?? null;
  for (let i = cues.length - 1; i >= 0; i--) {
    if (cues[i].index < current) return cues[i];
  }
  return null;
}
