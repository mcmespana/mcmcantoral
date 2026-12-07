/**
 * La letra sola, para «Copiar letra»: sin acordes, sin directivas y sin
 * partituras ABC (X:1, K:G y las notas no son letra); el estribillo, en
 * mayúsculas. Lógica PURA (`__tests__/plainLyrics.test.ts`).
 */
export function plainLyrics(chordPro: string): string {
  const text = chordPro
    .replace(
      /^\{\s*(?:start_of_abc|soa)\b[^}]*\}[\s\S]*?^\{\s*(?:end_of_abc|eoa)\s*\}\s*$/gim,
      '',
    )
    .replace(/\{soc\}/gi, '{start_of_chorus}')
    .replace(/\{eoc\}/gi, '{end_of_chorus}')
    .replace(
      /\{start_of_chorus\}([\s\S]*?)\{end_of_chorus\}/gi,
      (_match, inner) =>
        `{start_of_chorus}` + String(inner).toUpperCase() + `{end_of_chorus}`,
    )
    .replace(/\[[^\]]+\]/g, '')
    .replace(/\{[^}]+\}\n?/g, '')
    .replace(/[ \t]+/g, ' ')
    .replace(/ *\n */g, '\n');
  return text
    .split('\n')
    .map((line) => line.trim())
    .join('\n')
    .replace(/\n{2,}/g, '\n\n')
    .trim();
}
