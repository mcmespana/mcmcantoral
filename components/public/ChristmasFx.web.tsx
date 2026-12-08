/**
 * Nieve y guirnalda de luces de la letra para el público (web). Todo en CSS
 * (transform y opacity, en la GPU): ni un render de React por fotograma, así
 * que va fluido hasta en un móvil viejo con cien personas mirando.
 *
 * - **Nieve** en tres planos (lejos: pequeña, lenta y borrosa; cerca: grande
 *   y nítida), con deriva y vaivén.
 * - **Guirnalda** arriba: un cable que hace ondas y bombillas de colores que
 *   parpadean cada una a su ritmo.
 *
 * Nunca tapa nada que se toque (`pointer-events: none`) y, con «reducir
 * movimiento» del sistema, la nieve no cae y las bombillas se quedan
 * encendidas quietas. Se enciende y apaga con un fundido (`on`).
 *
 * La decisión de si se ve es de `usePublicChristmasFx` (configuración
 * remota `publicFx` + el ❄ de quien mira).
 */
import React, { useEffect, useMemo } from 'react';
import { useWindowDimensions } from 'react-native';
import {
  PUBLIC_WIDE_MIN,
  PublicFx,
  PublicPalette,
} from '@/constants/publicScreen';
import { garland, snowflakes } from '@/utils/publicFx';

const STYLE_ID = 'letra-fx-style';

const CSS = `
.lfx{position:fixed;inset:0;pointer-events:none;overflow:hidden;z-index:5;opacity:0;transition:opacity ${PublicFx.fadeMs}ms ease}
.lfx.on{opacity:1}
.lfx-f{position:absolute;top:0;will-change:transform;animation:lfx-fall linear infinite}
.lfx-f>i{display:block;border-radius:50%;background:${PublicPalette.snow};box-shadow:0 0 6px rgba(255,255,255,.35);animation:lfx-sway ease-in-out infinite alternate}
@keyframes lfx-fall{from{transform:translate3d(0,-12vh,0)}to{transform:translate3d(var(--drift),112vh,0)}}
@keyframes lfx-sway{from{transform:translateX(calc(var(--sway) * -1))}to{transform:translateX(var(--sway))}}
.lfx-g{position:absolute;left:0;right:0;top:0;height:${PublicFx.garlandHeight}px}
.lfx-g::before{content:"";position:absolute;left:0;right:0;top:0;height:calc(100% + 18px);background:linear-gradient(${PublicPalette.scrim} 62%,transparent)}
.lfx-g svg{position:absolute;left:0;top:0;width:100%;height:100%;overflow:visible}
.lfx-b{position:absolute;width:9px;height:14px;margin-left:-4.5px;border-radius:50% 50% 50% 50%/60% 60% 40% 40%;animation:lfx-twinkle ease-in-out infinite alternate}
.lfx-b::before{content:"";position:absolute;left:2px;top:-4px;width:5px;height:5px;border-radius:1px;background:${PublicPalette.wire}}
@keyframes lfx-twinkle{0%{opacity:.35;filter:saturate(.7)}60%{opacity:1}100%{opacity:1;filter:saturate(1.2) brightness(1.15)}}
@media (prefers-reduced-motion: reduce){.lfx-f{display:none}.lfx-b{animation:none;opacity:1}}
`;

function useInjectedStyle() {
  useEffect(() => {
    if (typeof document === 'undefined') return;
    if (document.getElementById(STYLE_ID)) return;
    const el = document.createElement('style');
    el.id = STYLE_ID;
    el.textContent = CSS;
    document.head.appendChild(el);
  }, []);
}

type Vars = React.CSSProperties & Record<`--${string}`, string>;

export default function ChristmasFx({ on }: { on: boolean }) {
  useInjectedStyle();
  const { width } = useWindowDimensions();
  const wide = width >= PUBLIC_WIDE_MIN;
  const flakes = useMemo(
    () => snowflakes(wide ? PublicFx.flakesWide : PublicFx.flakesPhone),
    [wide],
  );
  // Las bombillas se recalculan por tramos de 100 px, no en cada píxel.
  const bucket = Math.max(300, Math.round(width / 100) * 100);
  const { bulbs, waves } = useMemo(
    () => garland(bucket, PublicPalette.bulbs.length),
    [bucket],
  );
  const H = PublicFx.garlandHeight;
  const top = 6;
  const drop = H - 22;
  // El cable: ondas entre clavos, en un lienzo de 100 × H que se estira.
  const wire = useMemo(() => {
    const seg = 100 / waves;
    let d = `M0 ${top}`;
    for (let i = 0; i < waves; i++) {
      const x0 = i * seg;
      d += ` C${x0 + seg * 0.3} ${top + drop * 1.3},${x0 + seg * 0.7} ${top + drop * 1.3},${x0 + seg} ${top}`;
    }
    return d;
  }, [waves, drop]);

  return (
    <div className={on ? 'lfx on' : 'lfx'} aria-hidden="true">
      {flakes.map((f, i) => (
        <span
          key={i}
          className="lfx-f"
          style={
            {
              left: `${f.left}%`,
              animationDuration: `${f.fall}s`,
              animationDelay: `${f.delay}s`,
              animationPlayState: on ? 'running' : 'paused',
              '--drift': `${f.drift}px`,
              '--sway': `${f.sway}px`,
            } as Vars
          }
        >
          <i
            style={{
              width: f.size,
              height: f.size,
              opacity: f.opacity,
              filter: f.blur ? `blur(${f.blur}px)` : undefined,
              animationDuration: `${(f.fall / 4).toFixed(1)}s`,
              animationPlayState: on ? 'running' : 'paused',
            }}
          />
        </span>
      ))}
      <div className="lfx-g">
        <svg viewBox={`0 0 100 ${H}`} preserveAspectRatio="none">
          <path
            d={wire}
            fill="none"
            stroke={PublicPalette.wire}
            strokeWidth={1.5}
            vectorEffect="non-scaling-stroke"
          />
        </svg>
        {bulbs.map((b, i) => {
          const color = PublicPalette.bulbs[b.color];
          return (
            <span
              key={i}
              className="lfx-b"
              style={{
                left: `${b.x}%`,
                // Sobre el cable: la bombilla cuelga donde cae su onda.
                top: top + drop * b.sag + 3,
                background: color,
                boxShadow: `0 0 8px 2px ${color}, 0 0 18px 4px ${color}55`,
                animationDuration: `${b.twinkle}s`,
                animationDelay: `${b.delay}s`,
                animationPlayState: on ? 'running' : 'paused',
              }}
            />
          );
        })}
      </div>
    </div>
  );
}
