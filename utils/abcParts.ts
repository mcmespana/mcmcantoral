/**
 * Las partituras ABC de una canción (`{start_of_abc: Violín · Intro}`, `05`
 * §5) vistas por instrumento: **cada uno ve desplegadas las suyas** (las de
 * lo que toca y las de «Partituras abiertas») y las de los demás, plegadas en
 * su etiqueta con dos botones: desplegar y la lupa. Lo que cada uno despliega
 * o pliega a mano se guarda en el aparato, por canción y partitura
 * (`hooks/useAbcFoldChoices.ts`), y la hoja ya sale así. La lupa y tocar el
 * pentagrama abren lo mismo: la partitura **en grande**, con ▶ Escuchar y
 * transportar (`AbcViewer`; usuario, 12/12/2026).
 *
 * Los botones de una plegada que **es tuya** (de serie sale abierta: tu
 * instrumento, o sin instrumento dicho) son los grandes y de color
 * («Desplegar»): si la plegaste, la vas a querer abrir. Los de una que no es
 * tuya son dos redondos discretos, y la lupa va un poco más marcada: con la
 * de otro instrumento, lo normal es echarle un vistazo en grande y ya
 * (usuario, 12/12/2026). Las dos filas miden lo mismo: nada salta.
 *
 * La hoja (zona espejo, `utils/songSheetAbc.ts`) pinta todas igual; esto es
 * de MCM Cantoral: el HTML preparado (`prepareAbcHtml`) y `abcFoldScript`
 * encima, como los apuntes. Lógica PURA salvo los scripts
 * (`__tests__/abcParts.test.ts`, `__tests__/abcFold.dom.test.ts`).
 */
import type { Instrumento } from '@/services/live/protocol';
import { readLeadText } from '@/utils/songLeads';
import { ABC_CHORDS_JS } from '@/utils/songSheetAbc';

export interface AbcBlock {
  /** «Violín · Intro» (puede ir vacía). */
  label: string;
  /** El ABC tal cual. */
  abc: string;
  /** El instrumento que se reconoce en la etiqueta. */
  inst: Instrumento | null;
}

const START = /^\s*\{\s*(?:start_of_abc|soa)\b\s*(?::\s*(.*?))?\s*\}\s*$/i;
const END = /^\s*\{\s*(?:end_of_abc|eoa)\s*\}\s*$/i;
const VOZ = /\b(voz|voces|canto|soprano|contralto|tenor)\b/;

/** «Violín · Intro» → cuerda; «Piano» → teclado; «Voz» → voz. */
export function abcInstrument(label: string): Instrumento | null {
  const r = readLeadText(label);
  if (r.inst.length) return r.inst[0];
  const plain = label.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  return VOZ.test(plain) ? 'voz' : null;
}

/** Los bloques ABC de un `.cho`, en orden (el mismo que en la hoja). */
export function abcBlocks(content: string | null | undefined): AbcBlock[] {
  const out: AbcBlock[] = [];
  let open: { label: string; body: string[] } | null = null;
  for (const line of (content ?? '').split(/\r?\n/)) {
    if (!open) {
      const m = START.exec(line);
      if (m) open = { label: (m[1] ?? '').trim(), body: [] };
      continue;
    }
    if (END.test(line)) {
      out.push({
        label: open.label,
        abc: open.body.join('\n'),
        inst: abcInstrument(open.label),
      });
      open = null;
      continue;
    }
    open.body.push(line);
  }
  return out;
}

/**
 * Con qué se recuerda cada partitura de una canción: su etiqueta en
 * minúsculas («violín · intro»; la segunda igual, «violín · intro#1») y, sin
 * etiqueta, su posición. No la música: corregir una nota no olvida lo
 * elegido.
 */
export function abcScoreKeys(blocks: readonly AbcBlock[]): string[] {
  const seen = new Map<string, number>();
  return blocks.map((b, i) => {
    const name = b.label.trim().toLowerCase();
    if (!name) return `#${i}`;
    const n = seen.get(name) ?? 0;
    seen.set(name, n + 1);
    return n ? `${name}#${n}` : name;
  });
}

/**
 * Cuáles van plegadas (por su posición) para quien toca `mine`: las de un
 * instrumento reconocido que no es suyo. Sin instrumento dicho, las de
 * todos los instrumentos (si no tocas la trompeta, su partitura no te
 * ocupa media página; usuario, 10/12/2026) menos las de voz. Las que no
 * dicen de quién son, nunca. Lo elegido a mano en esta canción (`choices`,
 * por `abcScoreKeys`: `true` plegada) manda sobre todo eso.
 */
export function abcFolded(
  blocks: readonly AbcBlock[],
  mine: readonly Instrumento[],
  choices?: Readonly<Record<string, boolean>>,
): number[] {
  const keys = choices ? abcScoreKeys(blocks) : [];
  return blocks
    .map((b, i) => {
      const chosen = choices?.[keys[i]];
      const fold =
        chosen ??
        (!!b.inst && (mine.length ? !mine.includes(b.inst) : b.inst !== 'voz'));
      return fold ? i : -1;
    })
    .filter((i) => i >= 0);
}

/**
 * Las que son «tuyas» (por posición): las que de serie salen abiertas para
 * quien toca `mine` (`abcFolded` sin nada elegido a mano). Plegadas, llevan
 * los botones grandes; las demás, los discretos.
 */
export function abcOwnScores(
  blocks: readonly AbcBlock[],
  mine: readonly Instrumento[],
): number[] {
  const folded = abcFolded(blocks, mine);
  return blocks.map((_, i) => i).filter((i) => !folded.includes(i));
}

/** Los instrumentos con partitura en la canción (para la consola). */
export function abcInstruments(
  content: string | null | undefined,
): Instrumento[] {
  const set = new Set<Instrumento>();
  for (const b of abcBlocks(content)) if (b.inst) set.add(b.inst);
  return [...set];
}

/** Chevron y lupa de los botones (trazo, `currentColor`). */
const ICON_CHEVRON =
  '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9.5l6 6 6-6" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const ICON_LUPA =
  '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5" fill="none" stroke="currentColor" stroke-width="2.2"/><path d="M15.5 15.5l5 5" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>';

/**
 * CSS de las etiquetas con botones. La fila de la etiqueta tiene ya el alto
 * de los botones (`min-height`): la hoja no crece cuando aparecen. Los
 * botones miden 2,64 veces la letra de la etiqueta (unos 30 pt) y su zona de
 * toque llega a ~44 pt con un `::before` que no ocupa sitio.
 */
export const ABC_FOLD_CSS = [
  '.abc .abc-lbl{display:flex;align-items:center;flex-wrap:wrap;column-gap:.8em;row-gap:.3em;min-height:2.64em;cursor:pointer}',
  '.abc .abc-lbl::after,.abc.abc-folded .abc-lbl::after{content:none}',
  '.abc .abc-tools{display:inline-flex;align-items:center;gap:.8em;margin-left:auto}',
  '.abc .abc-btn{position:relative;display:inline-flex;align-items:center;justify-content:center;gap:.35em;box-sizing:border-box;height:2.2em;min-width:2.4em;margin:0;padding:0 .85em;border-radius:1.1em;border:1.5px solid currentColor;background:transparent;color:var(--sh-chord);font:inherit;font-size:1.2em;font-weight:700;letter-spacing:0;text-transform:none;line-height:1;cursor:pointer;-webkit-appearance:none;appearance:none;-webkit-tap-highlight-color:transparent}',
  '.abc .abc-btn::before{content:"";position:absolute;top:-8px;bottom:-8px;left:-4px;right:-4px}',
  '.abc .abc-btn:active{opacity:.55}',
  '.abc .abc-btn svg{display:block;width:1.15em;height:1.15em;flex:none}',
  '.abc .abc-peek{padding:0;color:var(--sh-label)}',
  '.abc:not(.abc-folded) .abc-peek{display:none}',
  '.abc:not(.abc-folded) .abc-tg{color:var(--sh-muted);border-color:transparent;padding:0 .4em}',
  '.abc:not(.abc-folded) .abc-tg svg{transform:rotate(180deg)}',
  '.abc .abc-tg-t::before{content:"Plegar"}',
  '.abc.abc-folded .abc-tg-t::before{content:"Desplegar"}',
  // Plegada y no tuya (sin `abc-own`): dos redondos sin borde, con un fondo
  // suave del color del texto; la lupa, en el color de los acordes. Mismo
  // alto que los grandes.
  '.abc.abc-folded:not(.abc-own) .abc-btn{width:2.2em;min-width:2.2em;padding:0;border-color:transparent;color:var(--sh-label)}',
  '.abc.abc-folded:not(.abc-own) .abc-btn::after{content:"";position:absolute;top:0;right:0;bottom:0;left:0;border-radius:inherit;background:currentColor;opacity:.1;pointer-events:none}',
  '.abc.abc-folded:not(.abc-own) .abc-peek{color:var(--sh-chord)}',
  '.abc.abc-folded:not(.abc-own) .abc-peek::after{opacity:.16}',
  '.abc.abc-folded:not(.abc-own) .abc-tg-t{display:none}',
  // Transportada en este aparato (`data-sh`): lo dice junto a la etiqueta.
  '.abc .abc-sh{font-size:.9em;font-weight:700;letter-spacing:0;text-transform:none;color:var(--sh-chord)}',
  '.abc .abc-box{cursor:zoom-in}',
  // Plegada, aunque abcjs le ponga estilo en línea a la caja.
  '.abc.abc-folded>.abc-box{display:none!important}',
].join('');

/**
 * JS que va en la cabecera de la hoja: `__abcDecorate(el, etiqueta)` pone
 * los botones en la etiqueta y la hoja (`ABC_DRAW_JS`) lo llama al pintarla,
 * así salen ya en el primer pintado. `__abcAria(el)`: lo que dicen los
 * botones según esté plegada o no.
 */
export const ABC_DECORATE_JS = `window.__abcAria=window.__abcAria||function(el){var f=el.classList.contains('abc-folded'),n=el.getAttribute('data-label')||'',d=n?' de '+n:'';var tg=el.querySelector('.abc-tg');if(tg){tg.setAttribute('aria-expanded',String(!f));tg.setAttribute('aria-label',(f?'Desplegar':'Plegar')+' la partitura'+d);}var pk=el.querySelector('.abc-peek');if(pk)pk.setAttribute('aria-label','Ver en grande y escuchar la partitura'+d);};window.__abcDecorate=window.__abcDecorate||function(el,lbl){if(!lbl||lbl.querySelector('.abc-tools'))return;var t=document.createElement('span');t.className='abc-tools';t.innerHTML='<button type="button" class="abc-btn abc-tg">${ICON_CHEVRON}<span class="abc-tg-t"></span></button><button type="button" class="abc-btn abc-peek">${ICON_LUPA}</button>';var sh=parseInt(el.getAttribute('data-sh')||'0',10)||0;if(sh){var b=document.createElement('span');b.className='abc-sh';b.textContent='Tono '+(sh>0?'+':'\u2212')+Math.abs(sh);b.setAttribute('aria-label','Transportada '+sh+' en este móvil');lbl.appendChild(b);}lbl.appendChild(t);window.__abcAria(el);};`;

/**
 * La hoja de una canción con partituras, ya como la va a ver esta persona:
 * las `folded` (por posición) plegadas en el HTML (no se ven abrirse y
 * cerrarse al cargar; usuario, 10/12/2026) y, en la cabecera, el CSS y el JS
 * de los botones (salen en el primer pintado y la hoja no crece después).
 * Sin partituras, el HTML tal cual.
 */
export function prepareAbcHtml(
  html: string,
  folded: readonly number[],
  /** Las tuyas (`abcOwnScores`): plegadas, con los botones grandes. */
  own: readonly number[] = [],
  /**
   * Semitonos de más para cada partitura (por posición), cambiados en este
   * aparato desde la partitura en grande (`hooks/useAbcShifts.ts`): van
   * sumados en su `data-tr` y la etiqueta lo dice (`data-sh`).
   */
  shifts: readonly number[] = [],
): string {
  const MARK = '<div class="abc" data-abc=';
  if (!html.includes(MARK)) return html;
  let i = -1;
  const marked = html.replace(
    ABC_TAG,
    (_m, abc: string, label: string, tr?: string) => {
      i++;
      const cls = [
        'abc',
        folded.includes(i) && 'abc-folded',
        own.includes(i) && 'abc-own',
      ].filter(Boolean);
      const sh = wrap12(shifts[i] ?? 0);
      const total = sh ? wrap12((Number(tr) || 0) + sh) : Number(tr) || 0;
      const trAttr = total ? ` data-tr="${total}"` : '';
      const shAttr = sh ? ` data-sh="${sh}"` : '';
      return `<div class="${cls.join(' ')}" data-abc="${abc}"${label}${trAttr}${shAttr}>`;
    },
  );
  const head = `<style id="abc-fold-style">${ABC_FOLD_CSS}</style><script>${ABC_DECORATE_JS}</script>`;
  return marked.includes('</head>')
    ? marked.replace('</head>', `${head}</head>`)
    : head + marked;
}

/** El marcador de una partitura en la hoja (`renderSheetHtml`, zona espejo). */
const ABC_TAG =
  /<div class="abc" data-abc="([^"]*)"((?: data-label="[^"]*")?)(?: data-tr="(-?\d+)")?>/g;

/** Semitonos entre −6 y +5 (como `wrapSemis`). */
const wrap12 = (n: number) => ((((Math.trunc(n) + 6) % 12) + 12) % 12) - 6;

/**
 * JS para la hoja, encima (`overlayScript`): pliega las partituras `folded`
 * (por posición) y atiende sus botones.
 *  - «Desplegar» / «Plegar» (o la etiqueta): la abre o la cierra, manda
 *    `{type:'abc-fold', index, folded}` para guardarlo y la hoja le hace
 *    sitio con `reflow` (misma letra, mismas columnas, la recién abierta a
 *    la vista), no con una maquetación entera.
 *  - La lupa y el pentagrama abierto: `{type:'abc-open', index, tr}`, en
 *    grande (con ▶ Escuchar), sin tocar la hoja.
 * Lo que se abre o cierra a mano se respeta al volver a pintar (transportar,
 * etc.), recordado por partitura (etiqueta + música), no por posición. Si
 * la hoja no venía preparada (`prepareAbcHtml`), pone el CSS y los botones.
 * `own`: las tuyas (`abcOwnScores`), con los botones grandes.
 */
export function abcFoldScript(
  folded: readonly number[],
  own: readonly number[] = [],
): string {
  return `(function(){var F=${JSON.stringify(folded)},O=${JSON.stringify(own)};var d=document;if(!d.querySelector('.abc[data-abc]'))return true;
if(!d.getElementById('abc-fold-style')){var st=d.createElement('style');st.id='abc-fold-style';st.textContent=${JSON.stringify(ABC_FOLD_CSS)};d.head.appendChild(st);}
${ABC_DECORATE_JS}
window.__abcFold=F;window.__abcUser=window.__abcUser||{};
var key=window.__abcKey=window.__abcKey||function(el){return (el.getAttribute('data-label')||'')+'\\n'+(el.getAttribute('data-abc')||'');};
var L=window.__SONG_LAYOUT__;function fit(el){if(!L)return;if(L.reflow)L.reflow(el||null);else L.refit();}
var els=d.querySelectorAll('.abc[data-abc]'),grew=false;
for(var i=0;i<els.length;i++){var el=els[i],lb=el.firstElementChild;
if(lb&&lb.classList.contains('abc-lbl')&&!lb.querySelector('.abc-tools')){window.__abcDecorate(el,lb);grew=true;}
el.classList.toggle('abc-own',O.indexOf(i)>=0);var u=window.__abcUser[key(el)];var fold=u===undefined?F.indexOf(i)>=0:u;
if(el.classList.contains('abc-folded')!==fold){el.classList.toggle('abc-folded',fold);grew=true;}
window.__abcAria(el);}
if(grew)fit(null);
if(window.__abcFoldInstalled)return true;window.__abcFoldInstalled=true;
function idx(el){var all=d.querySelectorAll('.abc[data-abc]');for(var k=0;k<all.length;k++)if(all[k]===el)return k;return -1;}
function tr(el){return parseInt(el.getAttribute('data-tr')||'0',10)||0;}
function post(p){var m=JSON.stringify(p);try{if(window.ReactNativeWebView&&window.ReactNativeWebView.postMessage)window.ReactNativeWebView.postMessage(m);else if(window.parent&&window.parent!==window)window.parent.postMessage(m,'*');}catch(e){}}
window.addEventListener('click',function(e){var t=e.target;if(!t||!t.closest)return;var abc=t.closest('.abc[data-abc]');if(!abc)return;
if(t.closest('.abc-peek')){e.stopImmediatePropagation();post({type:'abc-open',index:idx(abc),tr:tr(abc)});return;}
if(t.closest('.abc-lbl')){e.stopImmediatePropagation();L=window.__SONG_LAYOUT__;if(L&&L.mark)L.mark();var f=!abc.classList.contains('abc-folded');abc.classList.toggle('abc-folded',f);window.__abcUser[window.__abcKey(abc)]=f;window.__abcAria(abc);post({type:'abc-fold',index:idx(abc),folded:f});fit(f?null:abc);return;}
if(t.closest('.abc-box')&&!abc.classList.contains('abc-folded')){e.stopImmediatePropagation();post({type:'abc-open',index:idx(abc),tr:tr(abc)});}},true);
true;})();`;
}

/** Los acordes de las partituras en ES (vive en la hoja: lo usa también el PDF). */
export { ABC_CHORDS_JS };

/**
 * Para la hoja: los acordes de las partituras en `notation`, también cuando
 * la hoja las vuelve a pintar (transportar, girar): un `MutationObserver`.
 */
export function abcChordsScript(notation: 'EN' | 'ES'): string {
  return `(function(){if(!document.querySelector('.abc[data-abc]'))return true;window.__abcNotation=${JSON.stringify(notation)};if(!window.__abcChords){${ABC_CHORDS_JS}}var run=function(){window.__abcChords(document,window.__abcNotation);};run();if(!window.__abcChordsObs&&window.MutationObserver){var p=false;window.__abcChordsObs=new MutationObserver(function(){if(p)return;p=true;setTimeout(function(){p=false;run();},0);});window.__abcChordsObs.observe(document.body,{childList:true,subtree:true});}true;})();`;
}

/**
 * El sintetizador del visor: toca las notas que da abcjs (`setUpAudio`, con
 * su altura MIDI y su duración en redondas) con WebAudio, sin soundfont ni
 * red. Un sonido sencillo (triángulo con envolvente) para aprender el riff,
 * no para que suene bonito. `ABC_PLAY_JS` espera `window.__abcTune` (lo que
 * devuelve `renderAbc`) y `window.__abcTr` (semitonos).
 */
/**
 * Que la partitura suene **con el móvil en silencio**, como un vídeo o la
 * música y no como un aviso (usuario, 7/12/2026). WebAudio en un WebView de
 * iOS va por la categoría «ambiente», que el interruptor de silencio apaga.
 * - iOS 17+: `navigator.audioSession.type = 'playback'` (Audio Session API).
 * - Antes: un `<audio>` de silencio en bucle pasa la sesión de la página a
 *   «reproducción» y WebAudio va detrás (el truco de siempre en Safari).
 * Necesita el WebView con `mediaPlaybackRequiresUserAction={false}` para las
 * teclas, que no llegan como toque dentro de la página.
 */
export const ABC_PLAYBACK_SESSION_JS = `window.__abcPlayback=window.__abcPlayback||(function(){var keep=null;return function(){try{if(navigator.audioSession&&navigator.audioSession.type!=='playback')navigator.audioSession.type='playback';}catch(e){}try{if(!keep){var n=1600,b=new Uint8Array(44+n),v=new DataView(b.buffer),w=function(o,t){for(var i=0;i<t.length;i++)b[o+i]=t.charCodeAt(i);};w(0,'RIFF');v.setUint32(4,36+n,true);w(8,'WAVEfmt ');v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,1,true);v.setUint32(24,8000,true);v.setUint32(28,8000,true);v.setUint16(32,1,true);v.setUint16(34,8,true);w(36,'data');v.setUint32(40,n,true);for(var i=44;i<b.length;i++)b[i]=128;keep=new Audio(URL.createObjectURL(new Blob([b],{type:'audio/wav'})));keep.loop=true;keep.setAttribute('playsinline','');keep.setAttribute('x-webkit-airplay','deny');}if(keep.paused){var p=keep.play();if(p&&p.catch)p.catch(function(){});}}catch(e){}};})();`;

export const ABC_PLAY_JS = `(function(){var ctx=null,nodes=[],timer=null,speed=1;var play=document.getElementById('play'),sl=document.getElementById('slow'),spds=[].slice.call(document.querySelectorAll('[data-speed]'));${ABC_PLAYBACK_SESSION_JS}function ac(){var AC=window.AudioContext||window.webkitAudioContext;if(!AC)return null;window.__abcPlayback();ctx=ctx||new AC();if(ctx.resume)ctx.resume();return ctx;}function tone(c,f,on,dur,v){var o=c.createOscillator(),g=c.createGain();o.type='triangle';o.frequency.value=f;g.gain.setValueAtTime(0,on);g.gain.linearRampToValueAtTime(v,on+0.015);g.gain.setValueAtTime(v,on+dur*0.7);g.gain.linearRampToValueAtTime(0,on+dur);o.connect(g);g.connect(c.destination);o.start(on);o.stop(on+dur+0.02);return o;}window.__abcBeep=function(m){var c=ac();if(!c)return;tone(c,440*Math.pow(2,(m-69)/12),c.currentTime+0.01,0.35,0.3);};function stop(){nodes.forEach(function(n){try{n.stop();}catch(e){}});nodes=[];if(timer){clearTimeout(timer);timer=null;}if(play){play.textContent='\\u25B6 Escuchar';play.setAttribute('aria-pressed','false');}}function start(){var t=window.__abcTune;if(!t||!t.setUpAudio)return;var hasQ=/^Q:/m.test(window.__abcSrc||'');var a=t.setUpAudio(hasQ?{}:{qpm:120});var c=ac();if(!c)return;var whole=240/(a.tempo||120)/speed;var t0=c.currentTime+0.08,end=0;a.tracks.forEach(function(tr){tr.forEach(function(ev){if(ev.cmd!=='note'||ev.pitch==null)return;var f=440*Math.pow(2,(ev.pitch+(window.__abcTr||0)-69)/12);var on=t0+ev.start*whole,dur=Math.max(0.06,ev.duration*whole*0.92);var v=Math.min(1,(ev.volume||80)/127)*0.35;nodes.push(tone(c,f,on,dur,v));end=Math.max(end,on+dur);});});if(play){play.textContent='\\u25A0 Parar';play.setAttribute('aria-pressed','true');}timer=setTimeout(stop,(end-c.currentTime)*1000+150);}window.__abcRestart=function(){if(nodes.length){stop();start();}};if(play)play.addEventListener('click',function(){if(nodes.length)stop();else start();});function setSpeed(v){speed=v;spds.forEach(function(x){var on=parseFloat(x.getAttribute('data-speed'))===v;x.setAttribute('aria-pressed',String(on));x.classList.toggle('on',on);});if(sl){sl.setAttribute('aria-pressed',String(v<1));sl.classList.toggle('on',v<1);}if(nodes.length){stop();start();}}spds.forEach(function(b){b.addEventListener('click',function(){setSpeed(parseFloat(b.getAttribute('data-speed'))||1);});});if(sl)sl.addEventListener('click',function(){setSpeed(speed<1?1:0.625);});})();`;

/**
 * Los botones de tono del visor (`abcViewerHtml` con `shift`): −½ y +½
 * mueven la partitura medio tono (se repinta por dentro, sin recargar, y si
 * está sonando sigue sonando en el tono nuevo) y el del medio la devuelve a
 * su tono. Cada cambio sale a la app como `{type:'abc-tr', shift}`.
 */
export const ABC_TONE_JS = `(function(){var dn=document.getElementById('tdn'),up=document.getElementById('tup'),tv=document.getElementById('tv');if(!tv)return;function w(n){return((((n+6)%12)+12)%12)-6;}function post(p){var m=JSON.stringify(p);try{if(window.ReactNativeWebView&&window.ReactNativeWebView.postMessage)window.ReactNativeWebView.postMessage(m);else if(window.parent&&window.parent!==window)window.parent.postMessage(m,'*');}catch(e){}}function show(){var s=window.__abcShift||0;tv.textContent=s>0?'+'+s:s<0?'\u2212'+(-s):'\u00B10';tv.classList.toggle('on',s!==0);tv.setAttribute('aria-pressed',String(s!==0));tv.setAttribute('aria-label',s?'Transportada '+s+' semitonos. Toca para volver a su tono':'En su tono');}function set(n){var s=w(n);if(s===(window.__abcShift||0))return;window.__abcShift=s;window.__abcTr=w((window.__abcBase||0)+s);show();if(window.__abcRedraw)window.__abcRedraw();if(window.__abcRestart)window.__abcRestart();post({type:'abc-tr',shift:s});}window.__abcSetShift=set;if(dn)dn.addEventListener('click',function(){set((window.__abcShift||0)-1);});if(up)up.addEventListener('click',function(){set((window.__abcShift||0)+1);});tv.addEventListener('click',function(){set(0);});show();})();`;

/**
 * HTML de la partitura en grande: solo el pentagrama, a todo el ancho, y
 * ▶ Escuchar con sus velocidades (`listen: false`: solo el pentagrama).
 * Con `shift` (los semitonos de más que ya lleva en este aparato), junto a
 * ▶ Escuchar van −½, el tono y +½ (`ABC_TONE_JS`): `tr` es entonces el
 * tono de la hoja SIN ese cambio.
 */
export function abcViewerHtml(i: {
  abc: string;
  tr: number;
  notation?: 'EN' | 'ES';
  colors: { bg: string; text: string; chord: string; onChord?: string };
  abcjs: string;
  listen?: boolean;
  shift?: number;
}): string {
  const listen = i.listen !== false;
  const tone = typeof i.shift === 'number';
  const TONE = tone
    ? `<span class="ton" role="group" aria-label="Tono de la partitura"><button id="tdn" aria-label="Bajar medio tono">\u2212\u00BD</button><button id="tv" aria-pressed="false">\u00B10</button><button id="tup" aria-label="Subir medio tono">+\u00BD</button></span>`
    : '';
  const BAR = `<div id="bar"><button id="play" aria-pressed="false">\u25B6 Escuchar</button>${TONE}<span class="spd" role="group" aria-label="Velocidad"><button data-speed="0.75" aria-pressed="false" aria-label="Velocidad 0,75: más lenta">0,75×</button><button data-speed="1" class="on" aria-pressed="true" aria-label="Velocidad normal">1×</button><button data-speed="1.25" aria-pressed="false" aria-label="Velocidad 1,25: más rápida">1,25×</button><button data-speed="1.5" aria-pressed="false" aria-label="Velocidad 1,5: mucho más rápida">1,5×</button></span></div>`;
  const src = /^\s*X:/m.test(i.abc) ? i.abc : `X:1\n${i.abc}`;
  const tr = Math.trunc(i.tr);
  const sh = tone ? wrap12(i.shift ?? 0) : 0;
  const total = tone ? wrap12(tr + sh) : tr;
  const c = i.colors;
  return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=4"><style>html,body{margin:0;background:${c.bg};color:${c.text};font-family:-apple-system,system-ui,sans-serif}#a{padding:12px 16px 32px}#a svg{display:block}#a path,#a text{fill:currentColor}#a .abcjs-chord{fill:${c.chord};font-weight:700}pre{white-space:pre-wrap;font:14px monospace;padding:16px}#bar{display:flex;flex-wrap:wrap;align-items:center;gap:10px;padding:12px 16px 0}.spd,.ton{display:flex;gap:6px}#bar .spd button,#bar .ton button{padding:0 12px;min-width:56px}#bar button{min-height:48px;padding:0 18px;border-radius:24px;border:1px solid ${c.chord};background:transparent;color:${c.text};font-size:16px;font-weight:600}#bar #play,#bar .on{background:${c.chord};color:${c.onChord ?? c.bg};border-color:${c.chord}}</style></head><body>${listen ? BAR : ''}<div id="a"><div id="s"></div></div><script>${i.abcjs}</script><script>${ABC_CHORDS_JS}(function(){var src=${JSON.stringify(src)};window.__abcSrc=src;window.__abcBase=${tr};window.__abcShift=${sh};window.__abcTr=${total};var el=document.getElementById('s'),lastW=0;function draw(){var w=el.clientWidth||window.innerWidth-32;lastW=w;var r=window.ABCJS.renderAbc(el,src,{responsive:'resize',visualTranspose:window.__abcTr||0,add_classes:true,paddingleft:0,paddingright:0,wrap:{minSpacing:1.6,maxSpacing:2.6,preferredMeasuresPerLine:w<480?2:w<800?3:4},staffwidth:Math.max(220,Math.round(w/1.5))});window.__abcTune=r&&r[0];if(!el.querySelector('svg'))throw 0;window.__abcChords(el,${JSON.stringify(i.notation ?? 'EN')});}window.__abcRedraw=function(){try{draw();}catch(e){}};window.__abcSet=function(n){src=/^\\s*X:/m.test(n)?n:'X:1\\n'+n;window.__abcSrc=src;try{draw();}catch(e){}};try{draw();var t=null;window.addEventListener('resize',function(){clearTimeout(t);t=setTimeout(function(){if(Math.abs((el.clientWidth||0)-lastW)>40){try{draw();}catch(e){}}},200);});}catch(e){el.innerHTML='';var bar=document.getElementById('bar');if(bar)bar.style.display='none';var p=document.createElement('pre');p.textContent=src;el.appendChild(p);}})();</script>${listen ? `<script>${ABC_PLAY_JS}</script>` : ''}${listen && tone ? `<script>${ABC_TONE_JS}</script>` : ''}</body></html>`;
}
