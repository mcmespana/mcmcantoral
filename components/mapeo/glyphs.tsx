/**
 * Los dibujos de los instrumentos que Material Icons no trae (guitarra,
 * bajo, violín, viento, batería): SVG de 24×24, rellenos como los de
 * Material para que convivan con el micro, el piano o el portátil.
 */
import React from 'react';
import Svg, { Circle, G, Path, Rect } from 'react-native-svg';

export type DibujoK = 'guitarra' | 'bajo' | 'violin' | 'viento' | 'bateria';

export function Dibujo({
  k,
  size,
  color,
}: {
  k: DibujoK;
  size: number;
  color: string;
}) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill={color}>
      {k === 'guitarra' ? (
        <G transform="rotate(45 12 12) translate(12 12) scale(1.1) translate(-12 -12)">
          <Path
            fillRule="evenodd"
            d="M8.83 14.2A3.6 3.6 0 1 1 15.17 14.2A4.8 4.8 0 1 1 8.83 14.2ZM10.5 16.4a1.5 1.5 0 1 0 3 0a1.5 1.5 0 1 0 -3 0Z"
          />
          <Rect x={11.15} y={3} width={1.7} height={7} />
          <Rect x={10.4} y={0.6} width={3.2} height={3.2} rx={0.9} />
        </G>
      ) : k === 'bajo' ? (
        <G transform="rotate(45 12 12) translate(12 12) scale(1.05) translate(-12 -12)">
          <Path
            fillRule="evenodd"
            d="M12 9.6c1.4 0 2 -1.6 3 -1.6c1.1 0 1.2 1.5 0.6 3c-0.5 1.3 1.9 2.4 1.9 5.6c0 3.6 -2.7 5.6 -5.5 5.6s-5.5 -2 -5.5 -5.6c0 -3.2 2.4 -4.3 1.9 -5.6c-0.6 -1.5 -0.5 -3 0.6 -3c1 0 1.6 1.6 3 1.6ZM10 14.2h4v1.3h-4ZM10 17.4h4v1.3h-4Z"
          />
          <Rect x={11.2} y={1.2} width={1.6} height={9} />
          <Rect x={10.5} y={-0.6} width={3} height={3} rx={0.9} />
        </G>
      ) : k === 'violin' ? (
        <>
          <G transform="rotate(-40 12 12)">
            <Path
              fillRule="evenodd"
              d="M12 7.2c1.9 0 3.4 0.9 3.4 2.6c0 1.2 -1.1 1.7 -1.1 2.6s1.6 1.5 1.6 3.6c0 2.3 -1.8 3.9 -3.9 3.9s-3.9 -1.6 -3.9 -3.9c0 -2.1 1.6 -2.7 1.6 -3.6s-1.1 -1.4 -1.1 -2.6c0 -1.7 1.5 -2.6 3.4 -2.6ZM10.2 13.4h0.9v3h-0.9ZM12.9 13.4h0.9v3h-0.9Z"
            />
            <Rect x={11.3} y={1.8} width={1.4} height={6} />
            <Circle cx={12} cy={1.6} r={1.3} />
          </G>
          <Path
            d="M4.6 20.4L20.4 5.2"
            stroke={color}
            strokeWidth={1.3}
            strokeLinecap="round"
            fill="none"
          />
        </>
      ) : k === 'viento' ? (
        <>
          <Path
            fillRule="evenodd"
            d="M2 10.6h1.3v-1.2h1v4.2h-1v-1.2H2ZM4.3 10.6h10.4l6.8 -4.4h1v11.6h-1l-6.8 -4.4H4.3Z"
          />
          {[6.7, 9.4, 12.1].map((x) => (
            <React.Fragment key={x}>
              <Rect x={x} y={6.3} width={1.6} height={4.3} rx={0.4} />
              <Rect x={x - 0.4} y={5.2} width={2.4} height={1.3} rx={0.5} />
            </React.Fragment>
          ))}
          <Path
            d="M6.5 13.4v2.3a1.3 1.3 0 0 0 1.3 1.3h5.6a1.3 1.3 0 0 0 1.3 -1.3v-2.3"
            fill="none"
            stroke={color}
            strokeWidth={1.4}
          />
        </>
      ) : (
        <>
          <Path
            fillRule="evenodd"
            d="M4 11.4c0 -1.7 3.6 -3 8 -3s8 1.3 8 3v6.2c0 1.7 -3.6 3 -8 3s-8 -1.3 -8 -3ZM5.9 11.4c0 0.9 2.7 1.6 6.1 1.6s6.1 -0.7 6.1 -1.6s-2.7 -1.6 -6.1 -1.6s-6.1 0.7 -6.1 1.6Z"
          />
          <Path
            d="M7.5 15.2v3.4M12 15.9v3.4M16.5 15.2v3.4"
            stroke={color}
            strokeOpacity={0.35}
            strokeWidth={1.2}
            fill="none"
          />
          <Path
            d="M4.5 2.8L11 10.2M19.5 2.8L13 10.2"
            stroke={color}
            strokeWidth={1.5}
            strokeLinecap="round"
            fill="none"
          />
          <Circle cx={4.4} cy={2.7} r={1.2} />
          <Circle cx={19.6} cy={2.7} r={1.2} />
        </>
      )}
    </Svg>
  );
}
