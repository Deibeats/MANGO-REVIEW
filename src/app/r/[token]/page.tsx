'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { Lock } from 'lucide-react';
import ReviewWorkspace from '@/components/ReviewWorkspace';
import MangoSplash from '@/components/MangoSplash';
import type { Asset } from '@/lib/types';

export default function ReviewAssetPage() {
  const params = useParams<{ token: string }>();
  const token = params.token;

  const [loading, setLoading] = useState(true);
  const [locked, setLocked] = useState(false);
  const [asset, setAsset] = useState<Asset | null>(null);
  const [isStudio, setIsStudio] = useState(false);
  const [error, setError] = useState('');
  const [password, setPassword] = useState('');
  const [pwdError, setPwdError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/review/${encodeURIComponent(token)}`);
      if (!res.ok) {
        setError('Este enlace de revisión no existe o fue eliminado.');
        return;
      }
      const data = await res.json();
      setLocked(Boolean(data.locked));
      setAsset(data.asset);
      setIsStudio(Boolean(data.isStudio));
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    load();
  }, [load]);

  const handleUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwdError('');
    const res = await fetch(`/api/review/${encodeURIComponent(token)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password }),
    });
    if (!res.ok) {
      setPwdError('Contraseña incorrecta');
      return;
    }
    await load();
  };

  if (loading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-4 mango-brand-bg text-zinc-300 text-sm">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/brand/emblem-7.svg" alt="MANGOAMARGO" className="w-10 h-10 animate-pulse" />
        <span>Cargando revisión...</span>
      </div>
    );
  }

  if (error || !asset) {
    return (
      <div className="min-h-screen flex items-center justify-center mango-brand-bg text-zinc-200 p-6">
        <div className="text-center max-w-sm">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/brand/wordmark-2.svg" alt="MANGOAMARGO" className="h-6 mx-auto mb-5 opacity-85" />
          <h1 className="text-lg font-bold mb-2">Enlace no disponible</h1>
          <p className="text-sm text-zinc-400">{error}</p>
        </div>
      </div>
    );
  }

  if (locked) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6 mango-brand-bg">
        <form
          onSubmit={handleUnlock}
          className="w-full max-w-md rounded-2xl bg-[#1B1F3B] border border-white/15 p-8 space-y-5 shadow-2xl"
        >
          <div className="flex items-center justify-between">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/brand/wordmark-2.svg" alt="MANGOAMARGO" className="h-5" />
            <div className="w-10 h-10 rounded-xl bg-[#2A2F56] border border-[#FF6F57]/35 flex items-center justify-center">
              <Lock className="w-5 h-5 text-[#FF6F57]" />
            </div>
          </div>
          <div>
            <p className="text-xs text-[#FFC557] font-semibold uppercase tracking-wide">
              {asset.client_name} · {asset.project_name}
            </p>
            <h1 className="text-xl font-bold text-white mt-0.5">{asset.title}</h1>
            <p className="text-sm text-zinc-300 mt-1">
              Material protegido con contraseña confidencial (NDA).
            </p>
          </div>
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Ingresa la contraseña"
            autoFocus
            className="w-full rounded-xl bg-[#111428] border border-white/15 px-4 py-3 text-base text-white focus:outline-none focus:border-[#FF6F57]"
          />
          {pwdError && <p className="text-sm text-[#FF6F57]">{pwdError}</p>}
          <button
            type="submit"
            className="w-full rounded-xl bg-[#FF6F57] hover:bg-[#ff826d] text-white font-semibold py-3 text-base transition cursor-pointer shadow-lg shadow-[#FF6F57]/20"
          >
            Desbloquear revisión
          </button>
        </form>
      </div>
    );
  }

  return (
    <>
      <MangoSplash
        clientName={asset.client_name}
        subtitle={asset.project_name ? `${asset.project_name} · Revisión` : 'Revisión Audiovisual'}
      />
      <ReviewWorkspace initialAsset={asset} isStudio={isStudio} shareToken={token} />
    </>
  );
}
