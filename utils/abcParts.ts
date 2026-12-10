/**
 * Las partituras ABC de una canción (`{start_of_abc: Violín · Intro}`, `05`
 * §5) vistas por instrumento: **cada uno ve desplegada la suya** y las de
 * los demás, plegadas en una línea («🎻 Violín · Intro ▸»), que se abre con
 * un toque. Tocar el pentagrama lo abre **en grande** (`AbcViewer`).
 *
 * La hoja (zona espejo, `utils/songSheetAbc.ts`) pinta todas igual; esto es
 * de MCM Cantoral y va encima con `abcFoldScript`, como los apuntes.
 * Lógica PURA salvo el script (`__tests__/abcParts.test.ts`).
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
 * Cuáles van plegadas (por su posición) para quien toca `mine`: las de un
 * instrumento reconocido que no es suyo. Sin instrumento dicho, las de
 * todos los instrumentos (si no tocas la trompeta, su partitura no te
 * ocupa media página; usuario, 10/12/2026) menos las de voz. Las que no
 * dicen de quién son, nunca.
 */
export function abcFolded(
  blocks: readonly AbcBlock[],
  mine: readonly Instrumento[],
): number[] {
  return blocks
    .map((b, i) =>
      b.inst && (mine.length ? !mine.includes(b.inst) : b.inst !== 'voz')
        ? i
        : -1,
    )
    .filter((i) => i >= 0);
}

/** Los instrumentos con partitura en la canción (para la consola). */
export function abcInstruments(
  content: string | null | undefined,
): Instrumento[] {
  const set = new Set<Instrumento>();
  for (const b of abcBlocks(content)) if (b.inst) set.add(b.inst);
  return [...set];
}

/**
 * JS para la hoja: pliega las partituras `folded` (por posición) y deja que
 * un toque en la etiqueta las abra o cierre; un toque en el pentagrama manda
 * `{type:'abc-open', index, tr}` para verlo en grande. Lo que la persona
 * abre o cierra a mano se respeta al volver a pintar (transportar, etc.),
 * recordado por partitura (etiqueta + música), no por posición: si se mete
 * otra delante, la elección sigue en la suya.
 */
export function abcFoldScript(folded: readonly number[]): string {
  return `(function(){var F=${JSON.stringify(folded)};var d=document;if(!d.querySelector('.abc[data-abc]'))return true;if(!d.getElementById('abc-fold-style')){var st=d.createElement('style');st.id='abc-fold-style';st.textContent='.abc .abc-lbl{cursor:pointer}.abc .abc-lbl::after{content:" \\\\25BE";opacity:.6}.abc.abc-folded .abc-lbl::after{content:" \\\\25B8"}.abc.abc-folded>.abc-box{display:none!important}.abc .abc-box{cursor:zoom-in}';d.head.appendChild(st);}window.__abcFold=F;window.__abcUser=window.__abcUser||{};var key=window.__abcKey=window.__abcKey||function(el){return (el.getAttribute('data-label')||'')+'\\n'+(el.getAttribute('data-abc')||'');};var els=d.querySelectorAll('.abc[data-abc]');for(var i=0;i<els.length;i++){var u=window.__abcUser[key(els[i])];var fold=u===undefined?F.indexOf(i)>=0:u;els[i].classList.toggle('abc-folded',fold);}if(window.__SONG_LAYOUT__)window.__SONG_LAYOUT__.refit();if(window.__abcFoldInstalled)return true;window.__abcFoldInstalled=true;function idx(el){var all=d.querySelectorAll('.abc[data-abc]');for(var k=0;k<all.length;k++)if(all[k]===el)return k;return -1;}function post(p){var m=JSON.stringify(p);try{if(window.ReactNativeWebView&&window.ReactNativeWebView.postMessage)window.ReactNativeWebView.postMessage(m);else if(window.parent&&window.parent!==window)window.parent.postMessage(m,'*');}catch(e){}}window.addEventListener('click',function(e){var t=e.target;if(!t||!t.closest)return;var abc=t.closest('.abc[data-abc]');if(!abc)return;var i=idx(abc);if(t.closest('.abc-lbl')){e.stopImmediatePropagation();if(window.__SONG_LAYOUT__&&window.__SONG_LAYOUT__.mark)window.__SONG_LAYOUT__.mark();var f=!abc.classList.contains('abc-folded');abc.classList.toggle('abc-folded',f);window.__abcUser[window.__abcKey(abc)]=f;if(window.__SONG_LAYOUT__)window.__SONG_LAYOUT__.refit();return;}if(t.closest('.abc-box')&&!abc.classList.contains('abc-folded')){e.stopImmediatePropagation();post({type:'abc-open',index:i,tr:parseInt(abc.getAttribute('data-tr')||'0',10)||0});}},true);true;})();`;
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

export const ABC_PLAY_JS = `(function(){var ctx=null,nodes=[],timer=null,speed=1;var play=document.getElementById('play'),sl=document.getElementById('slow'),spds=[].slice.call(document.querySelectorAll('[data-speed]'));${ABC_PLAYBACK_SESSION_JS}function ac(){var AC=window.AudioContext||window.webkitAudioContext;if(!AC)return null;window.__abcPlayback();ctx=ctx||new AC();if(ctx.resume)ctx.resume();return ctx;}function tone(c,f,on,dur,v){var o=c.createOscillator(),g=c.createGain();o.type='triangle';o.frequency.value=f;g.gain.setValueAtTime(0,on);g.gain.linearRampToValueAtTime(v,on+0.015);g.gain.setValueAtTime(v,on+dur*0.7);g.gain.linearRampToValueAtTime(0,on+dur);o.connect(g);g.connect(c.destination);o.start(on);o.stop(on+dur+0.02);return o;}window.__abcBeep=function(m){var c=ac();if(!c)return;tone(c,440*Math.pow(2,(m-69)/12),c.currentTime+0.01,0.35,0.3);};function stop(){nodes.forEach(function(n){try{n.stop();}catch(e){}});nodes=[];if(timer){clearTimeout(timer);timer=null;}if(play){play.textContent='\\u25B6 Escuchar';play.setAttribute('aria-pressed','false');}}function start(){var t=window.__abcTune;if(!t||!t.setUpAudio)return;var hasQ=/^Q:/m.test(window.__abcSrc||'');var a=t.setUpAudio(hasQ?{}:{qpm:120});var c=ac();if(!c)return;var whole=240/(a.tempo||120)/speed;var t0=c.currentTime+0.08,end=0;a.tracks.forEach(function(tr){tr.forEach(function(ev){if(ev.cmd!=='note'||ev.pitch==null)return;var f=440*Math.pow(2,(ev.pitch+(window.__abcTr||0)-69)/12);var on=t0+ev.start*whole,dur=Math.max(0.06,ev.duration*whole*0.92);var v=Math.min(1,(ev.volume||80)/127)*0.35;nodes.push(tone(c,f,on,dur,v));end=Math.max(end,on+dur);});});if(play){play.textContent='\\u25A0 Parar';play.setAttribute('aria-pressed','true');}timer=setTimeout(stop,(end-c.currentTime)*1000+150);}if(play)play.addEventListener('click',function(){if(nodes.length)stop();else start();});function setSpeed(v){speed=v;spds.forEach(function(x){var on=parseFloat(x.getAttribute('data-speed'))===v;x.setAttribute('aria-pressed',String(on));x.classList.toggle('on',on);});if(sl){sl.setAttribute('aria-pressed',String(v<1));sl.classList.toggle('on',v<1);}if(nodes.length){stop();start();}}spds.forEach(function(b){b.addEventListener('click',function(){setSpeed(parseFloat(b.getAttribute('data-speed'))||1);});});if(sl)sl.addEventListener('click',function(){setSpeed(speed<1?1:0.625);});})();`;

/** HTML de la partitura en grande: solo el pentagrama, a todo el ancho. */
export function abcViewerHtml(i: {
  abc: string;
  tr: number;
  notation?: 'EN' | 'ES';
  colors: { bg: string; text: string; chord: string; onChord?: string };
  abcjs: string;
}): string {
  const src = /^\s*X:/m.test(i.abc) ? i.abc : `X:1\n${i.abc}`;
  const tr = Math.trunc(i.tr);
  const c = i.colors;
  return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=4"><style>html,body{margin:0;background:${c.bg};color:${c.text};font-family:-apple-system,system-ui,sans-serif}#a{padding:12px 16px 32px}#a svg{display:block}#a path,#a text{fill:currentColor}#a .abcjs-chord{fill:${c.chord};font-weight:700}pre{white-space:pre-wrap;font:14px monospace;padding:16px}#bar{display:flex;flex-wrap:wrap;align-items:center;gap:10px;padding:12px 16px 0}.spd{display:flex;gap:6px}#bar .spd button{padding:0 12px;min-width:56px}#bar button{min-height:48px;padding:0 18px;border-radius:24px;border:1px solid ${c.chord};background:transparent;color:${c.text};font-size:16px;font-weight:600}#bar #play,#bar .on{background:${c.chord};color:${c.onChord ?? c.bg};border-color:${c.chord}}</style></head><body><div id="bar"><button id="play" aria-pressed="false">\u25B6 Escuchar</button><span class="spd" role="group" aria-label="Velocidad"><button data-speed="0.75" aria-pressed="false" aria-label="Velocidad 0,75: más lenta">0,75×</button><button data-speed="1" class="on" aria-pressed="true" aria-label="Velocidad normal">1×</button><button data-speed="1.25" aria-pressed="false" aria-label="Velocidad 1,25: más rápida">1,25×</button><button data-speed="1.5" aria-pressed="false" aria-label="Velocidad 1,5: mucho más rápida">1,5×</button></span></div><div id="a"><div id="s"></div></div><script>${i.abcjs}</script><script>${ABC_CHORDS_JS}(function(){var src=${JSON.stringify(src)};window.__abcSrc=src;window.__abcTr=${tr};var el=document.getElementById('s'),lastW=0;function draw(){var w=el.clientWidth||window.innerWidth-32;lastW=w;var r=window.ABCJS.renderAbc(el,src,{responsive:'resize',visualTranspose:${tr},add_classes:true,paddingleft:0,paddingright:0,wrap:{minSpacing:1.6,maxSpacing:2.6,preferredMeasuresPerLine:w<480?2:w<800?3:4},staffwidth:Math.max(220,Math.round(w/1.5))});window.__abcTune=r&&r[0];if(!el.querySelector('svg'))throw 0;window.__abcChords(el,${JSON.stringify(i.notation ?? 'EN')});}window.__abcSet=function(n){src=/^\\s*X:/m.test(n)?n:'X:1\\n'+n;window.__abcSrc=src;try{draw();}catch(e){}};try{draw();var t=null;window.addEventListener('resize',function(){clearTimeout(t);t=setTimeout(function(){if(Math.abs((el.clientWidth||0)-lastW)>40){try{draw();}catch(e){}}},200);});}catch(e){el.innerHTML='';document.getElementById('bar').style.display='none';var p=document.createElement('pre');p.textContent=src;el.appendChild(p);}})();</script><script>${ABC_PLAY_JS}</script></body></html>`;
}
