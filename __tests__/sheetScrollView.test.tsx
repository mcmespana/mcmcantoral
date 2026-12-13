/**
 * La lista de una hoja nativa se registra en el ref que la hoja (TrueSheet,
 * `scrollableRef`) da a su contenido: así, bajar la lista estando arriba del
 * todo **baja la hoja**. Con un `ScrollView` a pelo eso no pasa, y nadie se
 * entera hasta que lo prueba en el móvil (usuario e Izan, 9/12/2026).
 */
import React, { createRef } from 'react';
import fs from 'fs';
import path from 'path';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { ScrollView, Text } from 'react-native';

import SheetScrollView, {
  SheetScrollContext,
  type ScrollViewNode,
} from '@/components/sheet/sheetScroll';

function render(node: React.ReactElement): ReactTestRenderer {
  let tree!: ReactTestRenderer;
  act(() => {
    tree = create(node);
  });
  return tree;
}

it('la primera lista vertical se registra en la hoja; las horizontales no', () => {
  const sheetRef =
    createRef<ScrollViewNode | null>() as React.RefObject<ScrollViewNode | null>;
  const outer = createRef<ScrollViewNode>();
  const tree = render(
    <SheetScrollContext.Provider value={sheetRef}>
      <SheetScrollView horizontal>
        <Text>chips</Text>
      </SheetScrollView>
      <SheetScrollView ref={outer}>
        <Text>lista</Text>
      </SheetScrollView>
    </SheetScrollContext.Provider>,
  );
  expect(outer.current).toBeTruthy();
  expect(sheetRef.current).toBe(outer.current);

  // Si la lista se va (la hoja cambia de vista), suelta el sitio.
  act(() => {
    tree.update(<SheetScrollContext.Provider value={sheetRef} />);
  });
  expect(sheetRef.current).toBeNull();
});

it('fuera de una hoja nativa es un ScrollView normal', () => {
  const ref = createRef<ScrollViewNode>();
  const tree = render(
    <SheetScrollView ref={ref}>
      <Text>x</Text>
    </SheetScrollView>,
  );
  expect(tree.root.findAllByType(ScrollView)).toHaveLength(1);
  expect(ref.current).toBeTruthy();
});

it('ninguna hoja usa un ScrollView a pelo', () => {
  const root = path.join(__dirname, '..', 'components');
  const files: string[] = [];
  const walk = (dir: string) => {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const p = path.join(dir, e.name);
      if (e.isDirectory()) walk(p);
      else if (/\.tsx$/.test(e.name)) files.push(p);
    }
  };
  walk(root);
  const offenders = files.filter((f) => {
    const src = fs.readFileSync(f, 'utf8');
    const isSheet =
      /from '@\/components\/BottomSheet'/.test(src) ||
      /from '@\/components\/ContextMenuSheet'/.test(src);
    return isSheet && /<ScrollView\b/.test(src);
  });
  expect(offenders.map((f) => path.relative(root, f))).toEqual([]);
});

it('cerrar una hoja nativa NO suelta el registro de su lista (la segunda apertura sigue teniendo scrollableRef)', () => {
  // TrueSheet deja el contenido montado: la lista solo se registra al
  // montarse. Si al cerrar se pusiera `scrollRef.current = null`, editar una
  // caja por segunda vez dejaba la hoja sin alto ni teclado (13/12/2026).
  const src = fs.readFileSync(
    path.join(__dirname, '..', 'components', 'sheet', 'TrueSheetHost.tsx'),
    'utf8',
  );
  const code = src
    .split('\n')
    .filter((l) => !l.trim().startsWith('//'))
    .join('\n');
  expect(code).not.toMatch(/scrollRef\.current\s*=\s*null/);
});
