/**
 * Reporte de canciones con error de sintaxis (cola `songs/fallitos`): si una
 * canción no se puede parsear, se avisa a quien mantiene el cantoral en el
 * Buzón del editor. Una vez por canción + línea mientras la app esté abierta,
 * para no inundarlo cada vez que se abre.
 */
import { useEffect } from 'react';
import { Platform } from 'react-native';
import type { SongParseError } from '@/hooks/useSongProcessor';
import { sendSongReport } from '@/services/songReports';
import { logger } from '@/utils/logger';

const reported = new Set<string>();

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
  useEffect(() => {
    if (!songError || !filename) return;
    const reportKey = `${filename}::${songError.line ?? '?'}::${songError.column ?? '?'}`;
    if (reported.has(reportKey)) return;
    reported.add(reportKey);
    (async () => {
      try {
        await sendSongReport(
          'fallitos',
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
        logger.error('Error reportando canción con fallo:', err);
      }
    })();
  }, [songError, filename, category, title, author]);
}
