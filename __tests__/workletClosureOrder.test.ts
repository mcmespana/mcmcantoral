/**
 * @jest-environment node
 *
 * Un worklet guarda lo que usa de fuera (su `__closure`) en el momento en que
 * se CREA, no cuando se ejecuta: el plugin de Worklets lo convierte en una
 * fábrica que se llama allí mismo con esos valores. Si usa una variable que se
 * declara DESPUÉS en la misma función, el worklet se queda con `undefined`
 * para siempre (Hermes no tiene zona muerta temporal: `const` vale `undefined`
 * hasta su línea).
 *
 * Pasó de verdad (10/12/2026): `animateAndSet` declaraba `done` (el aviso de
 * fin del deslizamiento, que hace `scheduleOnRN(swapAfterSlide)`) antes que
 * `swapAfterSlide`. Al pasar de canción deslizando, el hilo de la interfaz
 * llamaba a `scheduleOnRN(undefined)` y el módulo nativo leía `undefined` como
 * un objeto: la app se cerraba entera (EXC_BAD_ACCESS en Hermes, iPad 6,
 * Sentry MCMAPP-3M y MCMAPP-3N). En JS normal ese orden no rompe nada, así
 * que ni TypeScript ni ESLint lo ven: este test pasa cada fichero con
 * worklets por la configuración de Babel de la app y mira el orden.
 */
import fs from 'fs';
import os from 'os';
import path from 'path';
import { parse } from '@babel/parser';
import traverse, { type NodePath } from '@babel/traverse';
import { transformFileSync } from '@babel/core';
import type { CallExpression } from '@babel/types';

const ROOT = path.join(__dirname, '..');
const DIRS = ['app', 'components', 'contexts', 'hooks', 'screens', 'utils'];
/** Lo que delata que un fichero puede tener worklets (explícitos o no). */
const MAYBE_WORKLET =
  /'worklet'|useAnimated\w+|useDerivedValue|useFrameCallback|Gesture\.\w+\(|scheduleOn(RN|UI)|runOn(JS|UI)|with(Timing|Spring|Decay|Sequence|Delay|Repeat)\(/;

function sourceFiles(dir: string): string[] {
  const out: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...sourceFiles(full));
    else if (/\.(ts|tsx)$/.test(entry.name) && !/\.d\.ts$/.test(entry.name))
      out.push(full);
  }
  return out;
}

/** La llamada que crea un worklet: `function xFactory(...) {…}([init, …])`. */
function isWorkletFactory(p: NodePath<CallExpression>): boolean {
  const { callee, arguments: args } = p.node;
  if (callee.type !== 'FunctionExpression') return false;
  if (!callee.id?.name.endsWith('Factory')) return false;
  const first = args[0];
  return (
    first?.type === 'ArrayExpression' &&
    first.elements[0]?.type === 'Identifier' &&
    /^_worklet_\d+_init_data$/.test(first.elements[0].name)
  );
}

/** Capturas de worklets que usan algo declarado más abajo en su función. */
export function lateCaptures(code: string): string[] {
  const ast = parse(code, { sourceType: 'module' });
  const found: string[] = [];
  traverse(ast, {
    CallExpression(p) {
      if (!isWorkletFactory(p)) return;
      const arr = p.node.arguments[0];
      if (arr.type !== 'ArrayExpression') return;
      const fn = p.scope.getFunctionParent();
      for (const el of arr.elements.slice(1)) {
        if (el?.type !== 'Identifier') continue;
        const binding = p.scope.getBinding(el.name);
        if (!binding) continue;
        if (!['var', 'let', 'const'].includes(binding.kind)) continue;
        if (binding.scope.getFunctionParent() !== fn) continue;
        const declaredAt = binding.identifier.start ?? 0;
        if (declaredAt > (p.node.start ?? 0)) found.push(el.name);
      }
    },
  });
  return found;
}

function compile(file: string): string {
  const out = transformFileSync(file, {
    cwd: ROOT,
    filename: file,
    // Como Metro al hacer el paquete de iOS (el plugin de Worklets va dentro
    // de `babel-preset-expo`).
    caller: {
      name: 'metro',
      bundler: 'metro',
      platform: 'ios',
      isDev: false,
    } as never,
    envName: 'production',
    babelrc: false,
    configFile: path.join(ROOT, 'babel.config.js'),
  });
  return out?.code ?? '';
}

describe('worklets: lo que capturan ya existe cuando se crean', () => {
  it('detecta el caso que cerraba la app (control del test)', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'worklet-order-'));
    const tmp = path.join(dir, 'probe.tsx');
    fs.writeFileSync(
      tmp,
      [
        "import { scheduleOnRN } from 'react-native-worklets';",
        'export function f(set: (v: unknown) => void) {',
        '  const done = (finished?: boolean) => {',
        "    'worklet';",
        '    if (finished) scheduleOnRN(later);',
        '  };',
        '  const later = () => set(0);',
        '  return done;',
        '}',
      ].join('\n'),
    );
    try {
      expect(lateCaptures(compile(tmp))).toEqual(['later']);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('ningún worklet de la app usa algo que se declara después', () => {
    const files = DIRS.flatMap((d) => sourceFiles(path.join(ROOT, d))).filter(
      (f) => MAYBE_WORKLET.test(fs.readFileSync(f, 'utf8')),
    );
    // Si el filtro se quedara sin ficheros, el test no miraría nada.
    expect(files.length).toBeGreaterThan(10);
    const problems = files.flatMap((f) =>
      lateCaptures(compile(f)).map(
        (name) => `${path.relative(ROOT, f)}: «${name}»`,
      ),
    );
    expect(problems).toEqual([]);
  });
});
