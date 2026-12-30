import React from 'react';
import { Lock } from 'lucide-react';

export default function PrivateAppGuard({
  appName,
  description,
}: {
  appName: string;
  description: string;
}) {
  return (
    <div className="min-h-screen flex items-center justify-center mango-brand-bg px-6 py-12 text-white">
      <div className="animate-mango-modal w-full max-w-md rounded-3xl border border-white/15 bg-[#15192E]/95 p-8 text-center shadow-2xl backdrop-blur-xl space-y-5">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/brand/wordmark-2.svg"
          alt="MANGOAMARGO"
          className="h-5 w-auto mx-auto opacity-95"
        />

        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-[#FFC557]/35 bg-[#FFC557]/10">
          <Lock className="h-5 w-5 text-[#FFC557]" />
        </div>

        <div className="space-y-1.5">
          <div className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#FFC557]">
            {appName}
          </div>
          <h1 className="text-xl font-bold text-white">Acceso exclusivo por proyecto</h1>
          <p className="text-xs leading-relaxed text-zinc-300">{description}</p>
        </div>

        <div className="rounded-xl border border-white/10 bg-black/25 px-4 py-3 text-[11px] text-zinc-400">
          Si necesitas el enlace directo de tu proyecto, solicítalo a{' '}
          <span className="text-zinc-200 font-medium">hola@mangoamargo.mx</span>
        </div>
      </div>
    </div>
  );
}
