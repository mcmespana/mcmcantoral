/**
 * Reporte de canciones con error de sintaxis (cola `songs/fallitos`): si una
 * canción no se puede parsear, se avisa a quien mantiene el cantoral dejando
 * el fallo en Firebase. Solo una vez por canción + línea, para no inundar la
 * cola en cada render.
 */
import { useEffect, useRef } from 'react';
import { Platform } from 'react-native';
import type { SongParseError } from '@/hooks/useSongProcessor';
import { pushWithRetry } from '@/services/firebaseWrites';
import { logger } from '@/utils/logger';

export function useReportFallito(
  songError: SongParseError | null,
  song: {
    filename?: string;
    category?: string;
    title?: string;
    author?: string;
  },
) {
  const { filename, category, title, author } = song;
  const reportedRef = useRef<string | null>(null);
  useEffect(() => {
    if (!songError || !filename) return;
    const reportKey = `${filename}::${songError.line ?? '?'}::${songError.column ?? '?'}`;
    if (reportedRef.current === reportKey) return;
    reportedRef.current = reportKey;
    (async () => {
      try {
        await pushWithRetry(
          'songs/fallitos',
          {
            filename,
            category: category ?? null,
            title: title ?? null,
            author: author ?? null,
            message: songError.message,
            line: songError.line,
            column: songError.column,
            lineText: songError.lineText,
            reportedAt: new Date().toISOString(),
            timestamp: Date.now(),
            platform: Platform.OS,
            status: 'syntax-error',
          },
          { sinPrisa: true },
        );
      } catch (err) {
        logger.error('Error reportando canción con fallo a Firebase:', err);
      }
    })();
  }, [songError, filename, category, title, author]);
}
