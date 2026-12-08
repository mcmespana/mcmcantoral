/**
 * Web (y tests): no hay hoja nativa; `BottomSheet` usa la suya de siempre.
 * Las de iOS y Android están en `NativeSheet.ios.tsx` / `.android.tsx`.
 */
import type { BottomSheetProps } from '@/components/BottomSheet';

export function nativeSheetsAvailable(): boolean {
  return false;
}

export default function NativeSheet(_props: BottomSheetProps): null {
  return null;
}
