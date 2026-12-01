import { useCallback, useEffect, useState } from 'react';

/**
 * Layar penuh milik presentasi. Dulu state, pendengar `fullscreenchange`, dan tiga `try/catch`
 * kosong tersebar di `App.tsx`; sekarang penolakan peramban punya satu tempat untuk dikatakan.
 */
export function useFullscreen() {
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [blocked, setBlocked] = useState(false);

  useEffect(() => {
    const handler = () => setIsFullscreen(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', handler);
    return () => document.removeEventListener('fullscreenchange', handler);
  }, []);

  /**
   * Permintaan layar penuh ditunggu hasilnya: tanpa itu, penolakan peramban berakhir di konsol
   * sementara guru melihat presentasi yang tidak memenuhi layar tanpa penjelasan.
   */
  const requestFullscreen = useCallback(() => {
    const request = document.documentElement.requestFullscreen?.();
    if (!request) {
      setBlocked(true);
      return;
    }
    request.then(
      () => {
        setIsFullscreen(true);
        setBlocked(false);
      },
      () => setBlocked(true),
    );
  }, []);

  const toggleFullscreen = useCallback(async () => {
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
        setIsFullscreen(false);
      } else {
        await document.documentElement.requestFullscreen();
        setIsFullscreen(true);
        setBlocked(false);
      }
    } catch {
      setIsFullscreen(false);
      setBlocked(true);
    }
  }, []);

  const exitFullscreen = useCallback(() => {
    if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => {});
    }
    setIsFullscreen(false);
  }, []);

  const resetFullscreenState = useCallback(() => setBlocked(false), []);

  return {
    isFullscreen,
    fullscreenBlocked: blocked,
    requestFullscreen,
    toggleFullscreen,
    exitFullscreen,
    resetFullscreenState,
  };
}
