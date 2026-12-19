/** Lo que puede quedar por ver y aun así contar como final (fracción de la pantalla). */
export const EDGE_SLACK = 0.2;

/**
 * JS que pasa una página de la hoja (pedal, `04-directo.md` §8). Si la hoja
 * está maquetada en páginas (`__SONG_LAYOUT__`, pantalla completa «atril»),
 * usa la suya; si no, desplaza una pantalla. Ya en el borde, avisa a la app
 * con `{ type: edgeType, dir }` para que pase de canción. `dir` puede saltar
 * varias páginas (la maqueta lo recorta al borde): el badge vuelve a la
 * primera con `-(count - 1)`.
 *
 * Si lo que queda por ver en ese sentido es poco (≤ 20 % de la pantalla: la
 * canción cabe y solo sobra el margen de la cabecera o una línea), ya cuenta
 * como borde: se lleva hasta el final Y se avisa. Antes la primera pulsación
 * solo desplazaba ese poco y parecía que el pedal no hacía nada (19/12/2026).
 */
export function pedalPageScript(dir: number, edgeType: string): string {
  return `(function(){var d=${dir};var L=window.__SONG_LAYOUT__;if(L&&L.page&&L.page(d))return true;var el=document.scrollingElement||document.documentElement;var h=window.innerHeight;var max=el.scrollHeight-h;var y=window.scrollY;var left=d>0?max-y:y;if(left<=h*${EDGE_SLACK}){if(left>4)window.scrollTo({top:d>0?max:0,behavior:'smooth'});var m=JSON.stringify({type:${JSON.stringify(edgeType)},dir:d});if(window.ReactNativeWebView&&window.ReactNativeWebView.postMessage)window.ReactNativeWebView.postMessage(m);else if(window.parent&&window.parent!==window)window.parent.postMessage(m,'*');}else{window.scrollBy({top:d*h*0.85,behavior:'smooth'});}return true;})();`;
}

/**
 * Hoja (WebView) → pedal. En iPadOS, tras la primera flecha el foco del
 * teclado se iba de la vista oculta de `expo-key-event` a la hoja, y desde
 * ahí la hoja se quedaba las teclas: el ↓ desplazaba un poco, el atril
 * pasaba sus páginas pero no de canción, y Ajustes → Pedal dejaba de enterarse
 * (iPad 7 con un iRig BlueTurn, 19/12/2026). Con esto la hoja no las usa: se
 * las pasa a la app (`{ type: 'pedal-key' }` → `emitPedalKey`), que hace lo
 * de siempre (corta o larga, sección, pasar de canción).
 *
 * Va antes de cargar la página (`injectedJavaScriptBeforeContentLoaded`) y en
 * la fase de captura de `window`: llega antes que el `keydown` de la hoja.
 * Con modificadores (⌘↓) o escribiendo en un campo, la tecla sigue su camino.
 */
export const PEDAL_KEY_FORWARD_SCRIPT = `(function(){if(window.__PEDAL_FWD__)return;window.__PEDAL_FWD__=1;var K={ArrowRight:1,ArrowLeft:1,ArrowDown:1,ArrowUp:1,PageDown:1,PageUp:1,' ':1,Spacebar:1,Enter:1};function f(e,p){if(!K[e.key]||e.metaKey||e.ctrlKey||e.altKey)return;var t=e.target;if(t&&t.nodeType===1){if(t.isContentEditable||/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))return;if((e.key===' '||e.key==='Enter')&&t.closest&&t.closest('summary,button,a'))return;}var w=window.ReactNativeWebView;if(!w||!w.postMessage)return;e.preventDefault();e.stopImmediatePropagation();try{w.postMessage(JSON.stringify({type:'pedal-key',phase:p,code:e.code||e.key,repeat:!!e.repeat}));}catch(_){}}window.addEventListener('keydown',function(e){f(e,'press');},true);window.addEventListener('keyup',function(e){f(e,'release');},true);})();true;`;

/** Lo que dura el aviso del pedal en la hoja (ms). */
export const PEDAL_HINT_MS = 3500;

/**
 * Aviso grande en el centro de la hoja («Pulsa otra vez para pasar a la
 * siguiente canción»). Va DENTRO de la hoja y no como toast: la pantalla
 * completa es un modal nativo y los toasts de la app quedan debajo. Se
 * cuelga de `<html>` (no de `body`, que en el atril puede ir transformado) y
 * no recibe toques.
 */
export function pedalHintScript(text: string, ms = PEDAL_HINT_MS): string {
  return `(function(){try{var id='__pedal_hint__';var el=document.getElementById(id);if(!el){el=document.createElement('div');el.id=id;el.setAttribute('role','status');el.style.cssText='position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);z-index:2147483647;max-width:80vw;padding:14px 22px;border-radius:16px;background:rgba(20,24,40,.88);color:#fff;font:600 20px/1.3 -apple-system,system-ui,sans-serif;text-align:center;pointer-events:none;transition:opacity .2s;opacity:0';document.documentElement.appendChild(el);}el.textContent=${JSON.stringify(text)};el.style.opacity='1';clearTimeout(window.__PEDAL_HINT_T__);window.__PEDAL_HINT_T__=setTimeout(function(){el.style.opacity='0';},${ms});}catch(e){}return true;})();`;
}
