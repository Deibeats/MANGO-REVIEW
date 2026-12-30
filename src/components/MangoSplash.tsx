'use client';

import React, { useEffect, useState } from 'react';

export interface MangoSplashProps {
  /** For MANGOAMARGO Studio (admin): shows ONLY the big MANGOAMARGO logo */
  studioOnly?: boolean;
  /** Client display name (used to auto-resolve known client logos or show styled text fallback) */
  clientName?: string | null;
  /** Explicit white/light logo URL for the client */
  clientLogoSrc?: string | null;
  /** Optional subtitle below the client brand (e.g. "Catálogo de Locaciones", "75 Años · Storyboard Visual") */
  subtitle?: string | null;
}

export function resolveClientBrandLogo(clientName?: string | null): string | null {
  if (!clientName) return null;
  const norm = clientName.toLowerCase();
  if (norm.includes('zinc')) return '/catalogo/zinc-nacional/brand/zinc-nacional-white.png';
  if (norm.includes('red ambiental')) return '/brand/red-ambiental-white.png';
  if (norm.includes('calidra')) return '/brand/calidra-white.png';
  return null;
}

export default function MangoSplash({
  studioOnly = false,
  clientName,
  clientLogoSrc,
  subtitle,
}: MangoSplashProps) {
  const [phase, setPhase] = useState<'visible' | 'fading' | 'gone'>('visible');

  useEffect(() => {
    const tFade = window.setTimeout(() => setPhase('fading'), 1400);
    const tGone = window.setTimeout(() => setPhase('gone'), 1820);
    return () => {
      window.clearTimeout(tFade);
      window.clearTimeout(tGone);
    };
  }, []);

  if (phase === 'gone') return null;

  const resolvedLogo = studioOnly ? null : clientLogoSrc || resolveClientBrandLogo(clientName);

  return (
    <div
      onClick={() => setPhase('gone')}
      className={`fixed inset-0 z-[120] flex cursor-pointer flex-col items-center justify-center bg-[#07080D] px-6 transition-opacity duration-400 print:hidden ${
        phase === 'fading' ? 'pointer-events-none opacity-0' : 'opacity-100'
      }`}
      style={{
        backgroundImage:
          'radial-gradient(circle at 50% 45%, rgba(255, 111, 87, 0.16), rgba(255, 197, 87, 0.05) 36%, transparent 62%)',
      }}
    >
      <div className="animate-mango-fade-up flex max-w-2xl flex-col items-center text-center">
        {!studioOnly && (
          <span className="text-xs font-semibold uppercase tracking-[0.42em] text-zinc-400 sm:text-sm">
            Powered by
          </span>
        )}

        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/brand/wordmark-2.svg"
          alt="MANGOAMARGO"
          className={
            studioOnly
              ? 'h-11 w-auto sm:h-16 md:h-[4.5rem]'
              : 'mt-4 h-10 w-auto sm:h-14 md:h-16'
          }
        />

        <div className="animate-mango-bar mt-6 h-[3px] w-56 rounded-full bg-gradient-to-r from-[#FF6F57] via-[#FFC557] to-[#FF6F57] sm:w-72 md:w-80" />

        {!studioOnly && (resolvedLogo || clientName || subtitle) && (
          <div className="mt-6 flex flex-col items-center gap-3">
            {resolvedLogo ? (
              /* eslint-disable-next-line @next/next/no-img-element */
              <img
                src={resolvedLogo}
                alt={clientName || 'Cliente'}
                className="h-8 w-auto opacity-95 sm:h-11 md:h-12"
              />
            ) : clientName ? (
              <span className="text-lg font-bold tracking-[0.14em] uppercase text-white sm:text-2xl">
                {clientName}
              </span>
            ) : null}

            {subtitle && (
              <span className="text-xs font-medium tracking-wide text-zinc-300 sm:text-sm">
                {subtitle}
              </span>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
