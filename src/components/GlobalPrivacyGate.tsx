'use client';

import React, { useEffect, useState } from 'react';
import { Check, Lock } from 'lucide-react';

const GLOBAL_PRIVACY_KEY = 'mango_app_privacy_accepted_v1';
const LEGACY_STORYBOARD_KEY = 'mango_privacy_accepted_zinc-nacional-75_v1';

export default function GlobalPrivacyGate() {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    try {
      const accepted = window.localStorage.getItem(GLOBAL_PRIVACY_KEY);
      if (accepted) return;
      // Show smoothly right after the 2s MangoSplash finishes fading out
      const t = window.setTimeout(() => setOpen(true), 2050);
      return () => window.clearTimeout(t);
    } catch {
      return;
    }
  }, []);

  const handleAccept = () => {
    setOpen(false);
    try {
      const stamp = new Date().toISOString();
      window.localStorage.setItem(GLOBAL_PRIVACY_KEY, stamp);
      window.localStorage.setItem(LEGACY_STORYBOARD_KEY, stamp);
    } catch {
      // ignore storage errors
    }
  };

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Aviso de uso privado"
      className="fixed inset-0 z-[110] flex items-center justify-center bg-[#04050A]/88 p-4 backdrop-blur-lg print:hidden"
    >
      <div className="w-full max-w-md overflow-hidden rounded-3xl border border-white/15 bg-[#10131D] p-5 shadow-2xl sm:p-7">
        <div className="flex items-center justify-center px-1">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/brand/wordmark-2.svg"
            alt="MANGOAMARGO"
            className="h-5 w-auto object-contain opacity-95 sm:h-6"
          />
        </div>

        <div className="mt-5 flex justify-center">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#FFC557]/35 bg-[#FFC557]/12 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-[#FFE09A]">
            <Lock className="h-3.5 w-3.5 text-[#FFC557]" />
            <span>App de Uso Privado</span>
          </span>
        </div>

        <h2 className="mt-4 text-center text-lg font-bold text-white">
          Contenido estrictamente confidencial
        </h2>

        <p className="mt-2.5 text-center text-xs leading-relaxed text-zinc-300 sm:text-[13px]">
          Esta plataforma y todo el material audiovisual, fotográfico y documental expuesto aquí son
          de carácter estrictamente privado, propiedad de <strong className="text-white">MANGOAMARGO</strong> y
          sus clientes correspondientes. Su acceso es exclusivo para revisión interna y queda
          prohibida su difusión o uso no autorizado.
        </p>

        <button
          type="button"
          onClick={handleAccept}
          className="mt-6 flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#FF6F57] to-[#FFC557] px-5 py-3 text-sm font-bold text-[#111428] shadow-lg transition hover:brightness-105 active:scale-[0.98] cursor-pointer"
        >
          <Check className="h-4 w-4" />
          <span>Acepto</span>
        </button>

        <p className="mt-3 text-center text-[10.5px] text-zinc-500">
          Este aviso se muestra una sola vez en este dispositivo.
        </p>
      </div>
    </div>
  );
}
