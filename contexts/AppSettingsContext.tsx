import { logger } from '@/utils/logger';
import React, {
  createContext,
  useContext,
  useEffect,
  useState,
  useCallback,
  useMemo,
  ReactNode,
} from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Appearance, Platform } from 'react-native';

export type ThemeScheme = 'light' | 'dark' | 'system';

interface AppSettings {
  fontScale: number;
  theme: ThemeScheme;
  /**
   * Nombre con el que te ven en el coro y en los directos («¿Cómo te llamas
   * en el coro?»). Opcional y solo en este dispositivo: MCM Cantoral no tiene
   * usuarios ni perfiles.
   */
  choirName: string;
  /**
   * Quién eres en el área técnica («Soy…»): marca tu equipo y las iniciales de
   * lo que marcas. Vacío: se usa `choirName`. Solo en este dispositivo.
   */
  techMe: string;
  /** Nombres de personas del equipo técnico que se recuerdan (autocompletar). */
  techPeople: string[];
}

interface AppSettingsContextType {
  settings: AppSettings;
  setSettings: (values: Partial<AppSettings>) => void;
  loading: boolean;
}

const defaultSettings: AppSettings = {
  fontScale: 1,
  // Dirección A, «Escenario»: oscuro primero (`03` §6). Claro y «Sistema»
  // siguen a un toque en Ajustes.
  theme: 'dark',
  choirName: '',
  techMe: '',
  techPeople: [],
};

const STORAGE_KEY = '@app_settings';

const AppSettingsContext = createContext<AppSettingsContextType | undefined>(
  undefined,
);

export const AppSettingsProvider = ({ children }: { children: ReactNode }) => {
  const [settings, setSettingsState] = useState<AppSettings>(defaultSettings);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      try {
        const data = await AsyncStorage.getItem(STORAGE_KEY);
        if (data) {
          setSettingsState((prev) => ({ ...prev, ...JSON.parse(data) }));
        }
      } catch (e) {
        logger.error('Failed loading app settings', e);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  useEffect(() => {
    if (loading) return;
    AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(settings)).catch((e) => {
      logger.error('Failed saving app settings', e);
    });
  }, [settings, loading]);

  // Alinea la apariencia NATIVA con el tema elegido en la app.
  //
  // Sin esto, todo lo que pinta el sistema (tab bar nativa de iOS, materiales
  // glass, fondo por defecto de los WebView, teclado, menús contextuales) sigue
  // al modo del SISTEMA OPERATIVO y no al selector de la app: con la app en
  // Oscuro y el móvil en Claro se veía la franja del notch y la barra de
  // pestañas en claro sobre contenido oscuro — y no cambiaban nunca.
  //
  // `'unspecified'` devuelve el control al sistema (opción «Sistema»).
  useEffect(() => {
    if (Platform.OS === 'web') return;
    if (loading) return; // aún no se sabe el tema guardado
    Appearance.setColorScheme(
      settings.theme === 'system' ? 'unspecified' : settings.theme,
    );
  }, [settings.theme, loading]);

  const update = useCallback((values: Partial<AppSettings>) => {
    setSettingsState((prev) => ({ ...prev, ...values }));
  }, []);

  const value = useMemo(
    () => ({ settings, setSettings: update, loading }),
    [settings, update, loading],
  );

  return (
    <AppSettingsContext.Provider value={value}>
      {children}
    </AppSettingsContext.Provider>
  );
};

export const useAppSettings = () => {
  const ctx = useContext(AppSettingsContext);
  if (!ctx) {
    // During SSG/SSR (production web builds), components may render outside
    // of providers.  Return safe defaults so the static shell can be generated
    // without crashing.  At runtime the provider is always present.
    return {
      settings: defaultSettings,
      setSettings: () => {},
      loading: true,
    } as AppSettingsContextType;
  }
  return ctx;
};
