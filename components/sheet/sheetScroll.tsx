/**
 * La lista con scroll de una hoja nativa, para que el sistema la conozca:
 * con ella, bajar la lista estando arriba del todo **baja la hoja** (como en
 * cualquier hoja de iOS / Android), el teclado aparta el contenido y la hoja
 * se ajusta a lo que mide (TrueSheet, `scrollableRef`).
 *
 * Las hojas usan `SheetScrollView` en lugar de `ScrollView`. Solo la primera
 * lista vertical de la hoja se registra; las horizontales (chips, pestañas) y
 * las que están fuera de una hoja nativa (web, tests, pantallas) son un
 * `ScrollView` normal.
 */
import React, {
  createContext,
  useCallback,
  useContext,
  useRef,
  type Ref,
  type RefObject,
} from 'react';
import { ScrollView, type ScrollViewProps } from 'react-native';

/** La instancia de un `ScrollView` (lo que recibe su `ref`). */
export type ScrollViewNode = React.ComponentRef<typeof ScrollView>;

export const SheetScrollContext =
  createContext<RefObject<ScrollViewNode | null> | null>(null);

/** El ref que la hoja nativa da a su lista principal (o null fuera de ella). */
export function useSheetScrollRef(): RefObject<ScrollViewNode | null> | null {
  return useContext(SheetScrollContext);
}

function assignRef<T>(ref: Ref<T> | undefined, value: T | null) {
  if (typeof ref === 'function') ref(value);
  else if (ref) (ref as RefObject<T | null>).current = value;
}

export default function SheetScrollView({
  ref,
  ...props
}: ScrollViewProps & { ref?: Ref<ScrollViewNode> }) {
  const sheetRef = useSheetScrollRef();
  const mine = useRef<ScrollViewNode | null>(null);
  const horizontal = !!props.horizontal;
  const setRef = useCallback(
    (node: ScrollViewNode | null) => {
      assignRef(ref, node);
      if (!sheetRef || horizontal) return;
      if (node) {
        if (!sheetRef.current) sheetRef.current = node;
        mine.current = node;
      } else {
        // Si la lista se va (la hoja cambia de vista), suelta el sitio.
        if (sheetRef.current === mine.current) sheetRef.current = null;
        mine.current = null;
      }
    },
    [ref, sheetRef, horizontal],
  );
  return <ScrollView ref={setRef} {...props} />;
}
