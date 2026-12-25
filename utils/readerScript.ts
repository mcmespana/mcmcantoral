/**
 * «Solo la letra», dentro de la hoja: el mismo JS en iOS, Android y web (el
 * iframe). Escrito en ES5 dentro de un string, como `songSheetLayout.ts`.
 *
 * - **Desplazamiento automático**: tiempo real (px/segundo) y no por
 *   fotograma, igual a 60 que a 120 Hz, con rampa suave y acumulando lo que
 *   no llega a un píxel. Se para solo al llegar al final (`scroll-end`) o
 *   cuando se toca la hoja (`user-paused`).
 * - **¿Hay algo que desplazar?** (`sheet-scroll`, `can`): lo mira al
 *   maquetar, al girar y al cambiar a páginas. Sin nada, no hay ▶.
 * - **Se ha tocado** (`sheet-touch`, como mucho cada 400 ms): la píldora,
 *   que se esconde sola, vuelve.
 * - **El cursor** (web) se esconde con ella: proyectando se veía encima de
 *   la letra.
 *
 * `window.__READER__.set(on, pxPerSec)` lo enciende, lo apaga y le dice la
 * velocidad; fuera de «Solo la letra» no hace ni manda nada.
 */

/** A los cuántos ms sin tocar nada se esconden la píldora y el cursor. */
export const IMMERSIVE_HIDE_MS = 3500;
/** Lo que puede sobrar por abajo sin que cuente como «hay que desplazar». */
const SCROLL_SLACK = 24;

export const READER_JS = `(function(){
  if (window.__READER__) return;
  var on = false, target = 0, current = 0, acc = 0, lastT = 0, raf = null;
  var RAMP = 600, can = null, lastTouch = 0, cursorT = null, mx = -1, my = -1;
  var native = !!(window.ReactNativeWebView && window.ReactNativeWebView.postMessage);
  function post(m) {
    try {
      var s = JSON.stringify(m);
      if (native) window.ReactNativeWebView.postMessage(s);
      else if (window.parent && window.parent !== window) window.parent.postMessage(s, '*');
    } catch (e) {}
  }
  function scrollH() {
    return Math.max(document.documentElement.scrollHeight || 0, document.body ? document.body.scrollHeight : 0);
  }
  function check() {
    if (!on) return;
    var now = !document.body.classList.contains('paged') &&
      scrollH() + (window.__SONG_VIEW_INSET__ || 0) > window.innerHeight + ${SCROLL_SLACK};
    if (now === can) return;
    can = now;
    post({ type: 'sheet-scroll', can: now });
  }
  function step(t) {
    if (!lastT) lastT = t;
    var dt = Math.min((t - lastT) / 1000, 0.05);
    lastT = t;
    if (current < target) current = Math.min(target, current + RAMP * dt);
    else if (current > target) current = Math.max(target, current - RAMP * dt);
    if (current <= 0 && target <= 0) { raf = null; lastT = 0; return; }
    acc += current * dt;
    var px = Math.floor(acc);
    if (px > 0) { window.scrollBy(0, px); acc -= px; }
    if (window.scrollY + window.innerHeight >= scrollH() - 1) {
      target = 0; current = 0; raf = null; lastT = 0;
      post({ type: 'scroll-end' });
      return;
    }
    raf = requestAnimationFrame(step);
  }
  function pause() {
    if (target <= 0) return;
    target = 0; current = 0;
    post({ type: 'user-paused' });
  }
  function cursor(show) {
    if (native) return;
    clearTimeout(cursorT);
    document.documentElement.style.cursor = show ? '' : 'none';
    if (show && on) cursorT = setTimeout(function () { cursor(false); }, ${IMMERSIVE_HIDE_MS});
  }
  function touched() {
    if (!on) return;
    cursor(true);
    var now = Date.now();
    if (now - lastTouch < 400) return;
    lastTouch = now;
    post({ type: 'sheet-touch' });
  }
  function moved(e) {
    // Al desplazarse la hoja, el navegador manda un mousemove con el ratón
    // quieto: ese no cuenta (la píldora no se escondería nunca).
    if (e.screenX === mx && e.screenY === my) return;
    var first = mx < 0;
    mx = e.screenX; my = e.screenY;
    if (!first) touched();
  }
  var opt = { passive: true, capture: true };
  ['touchstart', 'mousedown', 'wheel', 'keydown'].forEach(function (n) {
    window.addEventListener(n, function () {
      // En la web las teclas son atajos de la pantalla (espacio, ↑ ↓): si
      // además pararan la hoja, el espacio la pararía y la volvería a poner.
      if (n !== 'keydown' || native) pause();
      touched();
    }, opt);
  });
  window.addEventListener('mousemove', moved, opt);
  window.addEventListener('resize', check);
  if (window.ResizeObserver) new ResizeObserver(check).observe(document.body);
  if (window.MutationObserver) new MutationObserver(check).observe(document.body, { attributes: true, attributeFilter: ['class'] });
  window.__READER__ = {
    set: function (isOn, v) {
      var was = on;
      on = !!isOn;
      target = on ? +v || 0 : 0;
      if (!on) { current = 0; can = null; cursor(true); return; }
      if (!was) cursor(true);
      check();
      if (target > 0 && !raf) { lastT = 0; raf = requestAnimationFrame(step); }
    }
  };
})();`;

/** JS que enciende o apaga el lector de la hoja y le da la velocidad. */
export function readerScript(speed: number | null): string {
  return `${READER_JS}window.__READER__.set(${speed !== null},${speed ?? 0});true;`;
}
