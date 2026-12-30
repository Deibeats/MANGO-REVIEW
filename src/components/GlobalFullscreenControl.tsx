'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import { X } from 'lucide-react';

export const FULLSCREEN_EVENT = 'mango:enter-fullscreen';

export function triggerGlobalFullscreen() {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(FULLSCREEN_EVENT));
  }
}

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

  // Triggered cleanly from the icon-only button inside each app's sticky top bar
  useEffect(() => {
    if (!enabled) return;
    const onTrigger = () => enterFullscreen();
    window.addEventListener(FULLSCREEN_EVENT, onTrigger);
    return () => window.removeEventListener(FULLSCREEN_EVENT, onTrigger);
  }, [enabled, enterFullscreen]);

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

  if (!enabled || !active) return null;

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
