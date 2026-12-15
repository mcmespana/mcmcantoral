/**
 * Las barras de abajo del mapeo (`14-mapeo-de-direcciones.md` §6): las
 * vistas, la prueba de línea y la selección de varios canales. Botones de
 * directo (56 pt): se usan con prisa y de pie.
 */
import type { BottomBarItem } from '@/components/ui/BottomBar';
import type { Estado } from '@/services/mapeo';
import { h } from '@/utils/haptics';

export type VistaMapeo =
  | 'todo'
  | 'mesa'
  | 'escenario'
  | 'revisar'
  | 'material'
  | 'notas'
  | 'prueba';

export function barraVistas(a: {
  vista: VistaMapeo;
  wide: boolean;
  revisarBadge?: string;
  iaPidiendo: boolean;
  go: (v: VistaMapeo) => void;
  onMas: () => void;
}): BottomBarItem[] {
  const vistaItem = (
    key: 'todo' | 'mesa' | 'escenario' | 'revisar',
    icon: BottomBarItem['icon'],
    label: string,
  ): BottomBarItem => ({
    key,
    icon,
    label,
    showLabel: a.wide && a.vista === key,
    live: true,
    active: a.vista === key,
    onPress: () => a.go(key),
  });
  return [
    vistaItem('todo', 'view-list', 'Todo'),
    vistaItem('mesa', 'tune', 'Mesa'),
    vistaItem('escenario', 'settings-input-component', 'Escenario'),
    {
      ...vistaItem('revisar', 'fact-check', 'Revisar'),
      badge: a.revisarBadge,
      liveDot: a.iaPidiendo,
    },
    {
      key: 'more',
      icon: 'more-horiz',
      label: 'Más: tabla, editar, seleccionar, prueba de línea, material…',
      live: true,
      pin: true,
      onPress: () => {
        h.menuOpen();
        a.onMas();
      },
    },
  ];
}

export function barraPrueba(a: {
  hayActual: boolean;
  saltados: number;
  wide: boolean;
  onSuena: () => void;
  onNoSuena: () => void;
  onSaltar: () => void;
  onRepetir: () => void;
  onSalir: () => void;
}): BottomBarItem[] {
  const salir = (showLabel: boolean): BottomBarItem => ({
    key: 'exit',
    icon: 'close',
    label: 'Salir de la prueba',
    showLabel,
    live: true,
    pin: !showLabel,
    onPress: a.onSalir,
  });
  if (!a.hayActual) {
    return [
      ...(a.saltados
        ? [
            {
              key: 'again',
              icon: 'replay' as const,
              label: 'Repetir saltados',
              showLabel: true,
              live: true,
              primary: true,
              onPress: () => {
                h.tap();
                a.onRepetir();
              },
            },
          ]
        : []),
      salir(true),
    ];
  }
  return [
    {
      key: 'ok',
      icon: 'check',
      label: 'Suena',
      primary: true,
      showLabel: true,
      live: true,
      grow: true,
      onPress: () => {
        h.success();
        a.onSuena();
      },
    },
    {
      key: 'falla',
      icon: 'report-problem',
      label: 'No suena',
      showLabel: true,
      live: true,
      onPress: () => {
        h.menuOpen();
        a.onNoSuena();
      },
    },
    {
      key: 'skip',
      icon: 'skip-next',
      label: 'Saltar',
      showLabel: a.wide,
      live: true,
      onPress: () => {
        h.tap();
        a.onSaltar();
      },
    },
    salir(false),
  ];
}

/** Con varios elegidos: marcarlos, cambiarles un dato o quitarlos. */
export function barraSeleccion(a: {
  n: number;
  wide: boolean;
  editando: boolean;
  onMarcar: (e: Estado) => void;
  onCambiar: () => void;
  onQuitar: () => void;
  onTodos: () => void;
  onCerrar: () => void;
}): BottomBarItem[] {
  const off = !a.n;
  const marcar = (
    e: Estado,
    icon: BottomBarItem['icon'],
    label: string,
    primary?: boolean,
  ): BottomBarItem => ({
    key: e,
    icon,
    label: `${label} (${a.n})`,
    showLabel: a.wide || !!primary,
    live: true,
    primary,
    disabled: off,
    onPress: () => {
      if (e === 'falla') h.error();
      else h.success();
      a.onMarcar(e);
    },
  });
  return [
    marcar('con', 'cable', 'Conectados', true),
    marcar('ok', 'check-circle', 'Probados'),
    marcar('pend', 'radio-button-unchecked', 'Por conectar'),
    marcar('falla', 'report-problem', 'Fallan'),
    {
      key: 'campo',
      icon: 'edit',
      label: `Cambiar un dato (${a.n})`,
      showLabel: a.wide,
      live: true,
      disabled: off,
      onPress: () => {
        h.menuOpen();
        a.onCambiar();
      },
    },
    ...(a.editando
      ? [
          {
            key: 'quitar',
            icon: 'delete-outline' as const,
            label: `Quitar las filas (${a.n})`,
            live: true,
            disabled: off,
            onPress: a.onQuitar,
          },
        ]
      : []),
    {
      key: 'todos',
      icon: 'select-all',
      label: 'Elegir todos los que se ven',
      live: true,
      onPress: () => {
        h.select();
        a.onTodos();
      },
    },
    {
      key: 'cerrar',
      icon: 'close',
      label: 'Dejar de seleccionar',
      live: true,
      pin: true,
      onPress: () => {
        h.tap();
        a.onCerrar();
      },
    },
  ];
}
