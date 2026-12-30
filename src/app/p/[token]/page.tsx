'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  ExternalLink,
  FileImage,
  FileText,
  Film,
  Lock,
  MessageSquare,
} from 'lucide-react';
import type { Asset, Project } from '@/lib/types';
import MangoSplash from '@/components/MangoSplash';

export default function ProjectSharePage() {
  const params = useParams<{ token: string }>();
  const token = params.token;

  const [loading, setLoading] = useState(true);
  const [locked, setLocked] = useState(false);
  const [project, setProject] = useState<Project | null>(null);
  const [assets, setAssets] = useState<Asset[]>([]);
  const [error, setError] = useState('');
  const [password, setPassword] = useState('');
  const [pwdError, setPwdError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/project-share/${encodeURIComponent(token)}`);
      if (!res.ok) {
        setError('Este enlace de proyecto no existe o fue eliminado.');
        return;
      }
      const data = await res.json();
      setLocked(Boolean(data.locked));
      setProject(data.project);
      setAssets(data.assets || []);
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
    const res = await fetch(`/api/project-share/${encodeURIComponent(token)}`, {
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
      <div className="min-h-screen flex items-center justify-center mango-brand-bg text-zinc-300 text-sm">
        Cargando proyecto...
      </div>
    );
  }

  if (error || !project) {
    return (
      <div className="min-h-screen flex items-center justify-center mango-brand-bg text-zinc-200 p-6">
        <div className="text-center max-w-sm">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/brand/wordmark-2.svg" alt="MANGOAMARGO" className="h-6 mx-auto mb-5 opacity-80" />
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
            <p className="text-xs text-[#FFC557] font-semibold uppercase tracking-wide">{project.client_name}</p>
            <h1 className="text-xl font-bold text-white mt-0.5">{project.name}</h1>
            <p className="text-sm text-zinc-300 mt-1">
              Este proyecto está protegido con contraseña confidencial.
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
            Acceder al proyecto
          </button>
        </form>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#111428] text-white">
      <MangoSplash clientName={project.client_name} subtitle={project.name} />
      <header className="border-b border-white/10 bg-[#1B1F3B] px-6 py-4">
        <div className="max-w-5xl mx-auto flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="w-10 h-10 rounded-xl bg-[#2A2F56] border border-[#FF6F57]/30 flex items-center justify-center p-2">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/brand/emblem-7.svg" alt="MANGOAMARGO" className="w-full h-full object-contain" />
            </div>
            <div>
              <div className="text-xs text-[#FFC557] font-semibold uppercase tracking-wider">
                {project.client_name}
              </div>
              <h1 className="text-lg font-bold text-white">{project.name}</h1>
            </div>
          </div>
          <div className="flex items-center gap-4">
            <span className="text-sm text-zinc-300">{assets.length} archivo(s) para revisión</span>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/brand/wordmark-2.svg" alt="MANGOAMARGO" className="h-4 hidden sm:block opacity-90" />
          </div>
        </div>
      </header>

      <main className="max-w-5xl mx-auto p-6">
        {project.description && (
          <p className="text-base text-zinc-300 mb-6">{project.description}</p>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {assets.map((asset) => (
            <Link
              key={asset.id}
              href={`/review/${asset.share_token}`}
              className="group rounded-2xl bg-[#1B1F3B] hover:bg-[#24294D] border border-white/10 hover:border-[#FF6F57]/60 p-5 transition flex flex-col justify-between shadow-lg"
            >
              <div>
                <div className="flex items-center justify-between mb-4">
                  <div className="w-11 h-11 rounded-xl bg-[#2A2F56] border border-white/10 flex items-center justify-center">
                    {asset.media_type === 'video' ? (
                      <Film className="w-5 h-5 text-[#FF6F57]" />
                    ) : asset.media_type === 'pdf' ? (
                      <FileText className="w-5 h-5 text-[#FFC557]" />
                    ) : (
                      <FileImage className="w-5 h-5 text-sky-400" />
                    )}
                  </div>
                  <span className="text-xs font-bold px-2.5 py-1 rounded-lg bg-[#FF6F57]/20 text-[#FFC557]">
                    {asset.latest_version?.label || 'V1'}
                  </span>
                </div>
                <h2 className="text-base font-semibold text-white group-hover:text-[#FFC557] transition">
                  {asset.title}
                </h2>
              </div>

              <div className="mt-5 pt-3 border-t border-white/10 flex items-center justify-between text-xs">
                <span className="flex items-center gap-1.5 text-zinc-300">
                  <MessageSquare className="w-4 h-4 text-[#FF6F57]" /> {asset.open_comments_count ?? 0} abiertos
                </span>
                <span className="inline-flex items-center gap-1 font-medium">
                  {asset.status === 'approved' ? (
                    <span className="text-emerald-400 flex items-center gap-1">
                      <CheckCircle2 className="w-4 h-4" /> Aprobado
                    </span>
                  ) : asset.status === 'changes_requested' ? (
                    <span className="text-[#FF6F57] flex items-center gap-1">
                      <AlertCircle className="w-4 h-4" /> Cambios
                    </span>
                  ) : (
                    <span className="text-sky-300 flex items-center gap-1">
                      <Clock className="w-4 h-4" /> En revisión
                    </span>
                  )}
                  <ExternalLink className="w-3.5 h-3.5 text-zinc-400 ml-1" />
                </span>
              </div>
            </Link>
          ))}
        </div>
      </main>
    </div>
  );
}
