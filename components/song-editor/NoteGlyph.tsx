/**
 * Una figura musical dibujada (redonda … semicorchea, con puntillo).
 *
 * No va con texto: los caracteres de figuras de Unicode (𝅝 𝅗𝅥 𝅘𝅥𝅯, del plano
 * U+1D100) no están en la letra del sistema de iOS ni de muchos Android y
 * salían como «???» en el teclado de la partitura (usuario, 7/12/2026).
 */
import React from 'react';
import Svg, { Circle, Ellipse, G, Line, Path } from 'react-native-svg';

export type NoteFigure = 1 | 2 | 4 | 8 | 16;

interface Props {
  /** 1 redonda, 2 blanca, 4 negra, 8 corchea, 16 semicorchea. */
  figure: NoteFigure;
  dotted?: boolean;
  color: string;
  /** Alto en pt (el ancho sale solo). */
  size?: number;
}

/** La figura de una duración en redondas (1/8 → corchea; 3/8 → negra con puntillo). */
export function figureFor(v: number): { figure: NoteFigure; dotted: boolean } {
  const plain: Record<string, NoteFigure> = {
    '1': 1,
    '0.5': 2,
    '0.25': 4,
    '0.125': 8,
    '0.0625': 16,
  };
  const exact = plain[String(v)];
  if (exact) return { figure: exact, dotted: false };
  // Con puntillo: v = 1,5 × la figura.
  const base = plain[String(v / 1.5)];
  return base ? { figure: base, dotted: true } : { figure: 4, dotted: false };
}

export default function NoteGlyph({
  figure,
  dotted = false,
  color,
  size = 28,
}: Props) {
  // Lienzo de 24 × 32: cabeza abajo, plica a la derecha hacia arriba.
  const w = dotted ? 28 : 22;
  const hollow = figure <= 2;
  const flags = figure === 8 ? 1 : figure === 16 ? 2 : 0;
  return (
    <Svg
      width={(size * w) / 32}
      height={size}
      viewBox={`0 0 ${w} 32`}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <G>
        <Ellipse
          cx={9}
          cy={25}
          rx={figure === 1 ? 7.2 : 6.2}
          ry={4.4}
          transform={figure === 1 ? undefined : 'rotate(-22 9 25)'}
          fill={hollow ? 'none' : color}
          stroke={color}
          strokeWidth={hollow ? 2.2 : 0}
        />
        {figure === 1 ? null : (
          <Line
            x1={14.6}
            y1={23.6}
            x2={14.6}
            y2={3}
            stroke={color}
            strokeWidth={1.8}
            strokeLinecap="round"
          />
        )}
        {Array.from({ length: flags }, (_, i) => (
          <Path
            key={i}
            d={`M14.6 ${3 + i * 6} c1 4 7 5 5.6 12`}
            stroke={color}
            strokeWidth={2}
            fill="none"
            strokeLinecap="round"
          />
        ))}
        {dotted ? <Circle cx={22} cy={26} r={2} fill={color} /> : null}
      </G>
    </Svg>
  );
}
