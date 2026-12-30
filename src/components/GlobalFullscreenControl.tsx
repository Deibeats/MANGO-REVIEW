'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import { Maximize2, X } from 'lucide-react';

function isClientAppRoute(pathname: string | null): boolean {
  if (!pathname) return false;
  return (
    pathname.startsWith('/catalogo') ||
    pathname.startsWith('/storyboard') ||
    pathname.startsWith('/p/')
  );
}

export default function GlobalFullscreenControl() {
  const pathname = usePathname();
  const enabled = isClientAppRoute(pathname);
  const [active, setActive] = useState(false);

  const enterFullscreen = useCallback(() => {
    setActive(true);
    try {
      if (document.documentElement.requestFullscreen && !document.fullscreenElement) {
        document.documentElement.requestFullscreen().catch(() => {});
      }
    } catch {
      // iOS Safari fallback: immersive app top bar still activates cleanly
    }
  }, []);

  const exitFullscreen = useCallback(() => {
    setActive(false);
    try {
      if (document.fullscreenElement && document.exitFullscreen) {
        document.exitFullscreen().catch(() => {});
      }
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    if (!active) {
      document.body.style.paddingTop = '';
      return;
    }
    document.body.style.paddingTop = '56px';
    const onFsChange = () => {
      if (!document.fullscreenElement) {
        setActive((cur) => (cur ? false : cur));
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') exitFullscreen();
    };
    document.addEventListener('fullscreenchange', onFsChange);
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.paddingTop = '';
      document.removeEventListener('fullscreenchange', onFsChange);
      window.removeEventListener('keydown', onKey);
    };
  }, [active, exitFullscreen]);

  // Reset if navigating away from client routes
  useEffect(() => {
    if (!enabled && active) {
      exitFullscreen();
    }
  }, [enabled, active, exitFullscreen]);

  if (!enabled) return null;

  if (active) {
    return (
      <div className="fixed top-0 inset-x-0 z-[105] flex items-center justify-between gap-3 border-b border-white/15 bg-[#101325]/95 backdrop-blur-xl px-4 py-2 shadow-2xl print:hidden">
        <div className="flex items-center gap-2.5 min-w-0">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/brand/emblem-7.svg" alt="MANGOAMARGO" className="w-5 h-5 shrink-0" />
          <span className="text-xs sm:text-sm font-semibold text-zinc-200 truncate">
            Pantalla completa
          </span>
        </div>
        <button
          type="button"
          onClick={exitFullscreen}
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#FF6F57] hover:bg-[#ff826d] active:scale-95 px-4 py-2 text-sm font-bold text-white shadow-lg shadow-[#FF6F57]/30 transition cursor-pointer shrink-0"
        >
          <X className="w-4 h-4 stroke-[2.5]" />
          <span>Cerrar</span>
        </button>
      </div>
    );
  }

  return (
    <button
      type="button"
      onClick={enterFullscreen}
      title="Ver en pantalla completa tipo app"
      className="fixed bottom-4 left-4 z-[60] inline-flex items-center gap-2 rounded-full border border-[#FFC557]/40 bg-[#101426]/92 hover:bg-[#19203B] hover:border-[#FFC557] px-3.5 py-2 text-xs font-semibold text-white shadow-[0_10px_30px_rgba(0,0,0,0.6)] backdrop-blur-md transition active:scale-95 cursor-pointer print:hidden"
    >
      <Maximize2 className="w-3.5 h-3.5 text-[#FFC557]" />
      <span>Pantalla completa</span>
    </button>
  );
}
