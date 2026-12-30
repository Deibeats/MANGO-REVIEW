'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  Ban,
  Check,
  CheckCircle2,
  Clock,
  Cloud,
  Copy,
  Download,
  ExternalLink,
  FileImage,
  FileText,
  Film,
  Folder,
  FolderPlus,
  HardDrive,
  Layers,
  Link2,
  Loader2,
  Lock,
  LogOut,
  MapPin,
  Menu,
  MessageSquare,
  Pencil,
  Plus,
  RotateCcw,
  Settings,
  Shield,
  Trash2,
  Unlock,
  Upload,
  X,
} from 'lucide-react';
import type { Asset, AssetStatus, Client, Project } from '@/lib/types';
import { smartUploadReviewFile, type UploadProgressInfo } from '@/lib/upload-client';
import { CLIENT_CATALOGS } from '@/lib/catalogs/registry';
import { buildPublicShareUrl, isVercelPreviewHost } from '@/lib/public-url';
import MangoSplash from './MangoSplash';

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

const CLIENT_COLORS = ['#E30613', '#3B82F6', '#84CC16', '#8B5CF6', '#F96302', '#EC4899', '#06B6D4', '#F59E0B'];

function resolveClientColor(clientName?: string | null, storedColor?: string | null): string {
  const norm = (clientName || '').toLowerCase();
  if (norm.includes('red ambiental')) return '#84CC16';
  if (norm.includes('calidra')) return '#E30613';
  if (norm.includes('home depot')) return '#F96302';
  if (norm.includes('zinc')) return '#3B82F6';
  if (norm.includes('celestica')) return '#8B5CF6';
  return storedColor || '#FF6F57';
}

function getClientMonogram(name?: string | null): string {
  const words = (name || 'M').trim().split(/\s+/).filter(Boolean);
  if (words.length >= 2) return `${words[0][0]}${words[1][0]}`.toUpperCase();
  return (words[0] || 'M').slice(0, 2).toUpperCase();
}

function getClientLogoUrl(name?: string | null): string | null {
  const norm = (name || '').toLowerCase();
  if (norm.includes('zinc')) return '/catalogo/zinc-nacional/brand/zinc-nacional-white.png';
  if (norm.includes('calidra')) return '/brand/calidra-white.png';
  if (norm.includes('red ambiental')) return '/brand/red-ambiental-white.png';
  return null;
}

function StatusBadge({ status }: { status: AssetStatus }) {
  if (status === 'approved') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 px-3 py-1 text-xs font-semibold text-emerald-300 border border-emerald-500/30">
        <CheckCircle2 className="w-3.5 h-3.5" /> Aprobado
      </span>
    );
  }
  if (status === 'changes_requested') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-500/15 px-3 py-1 text-xs font-semibold text-rose-300 border border-rose-500/30">
        <AlertCircle className="w-3.5 h-3.5" /> Requiere cambios
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-sky-500/15 px-3 py-1 text-xs font-semibold text-sky-300 border border-sky-500/30">
      <Clock className="w-3.5 h-3.5" /> En revisión
    </span>
  );
}

function MediaIcon({ type }: { type: Asset['media_type'] }) {
  if (type === 'video') return <Film className="w-5 h-5 text-amber-400" />;
  if (type === 'pdf') return <FileText className="w-5 h-5 text-rose-400" />;
  return <FileImage className="w-5 h-5 text-sky-400" />;
}

export default function StudioDashboard({ initialAuthenticated }: { initialAuthenticated: boolean }) {
  const [authenticated, setAuthenticated] = useState(initialAuthenticated);
  const [loginPassword, setLoginPassword] = useState('');
  const [loginError, setLoginError] = useState('');
  const [loggingIn, setLoggingIn] = useState(false);

  const [clients, setClients] = useState<Client[]>([]);
  const [activeSection, setActiveSection] = useState<'projects' | 'catalogs' | 'storyboards'>('projects');
  const [selectedClientId, setSelectedClientId] = useState<string | null>(null);
  const [projects, setProjects] = useState<Project[]>([]);
  const [selectedProject, setSelectedProject] = useState<Project | null>(null);
  const [assets, setAssets] = useState<Asset[]>([]);
  const [loading, setLoading] = useState(false);
  const [zincSbStats, setZincSbStats] = useState<{
    approved: number;
    changes: number;
    comments: number;
    globalStatus: string;
  } | null>(null);
  const [zincVetoedShots, setZincVetoedShots] = useState<
    Array<{ shotKey: string; shotId: string; sectionId: string; by?: string }>
  >([]);
  const [vetoedDrawerOpen, setVetoedDrawerOpen] = useState(false);

  const [storageStatus, setStorageStatus] = useState<{
    db_driver?: string;
    media_driver: string;
    attachments_driver: string;
    r2_configured?: boolean;
    gdrive_configured: boolean;
  } | null>(null);

  const [toast, setToast] = useState<string | null>(null);
  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => setToast((cur) => (cur === msg ? null : cur)), 3400);
  }, []);

  // Modals state
  const [showClientModal, setShowClientModal] = useState(false);
  const [newClientName, setNewClientName] = useState('');
  const [newClientColor, setNewClientColor] = useState(CLIENT_COLORS[0]);
  const [newClientNotes, setNewClientNotes] = useState('');

  const [showProjectModal, setShowProjectModal] = useState(false);
  const [newProjClientId, setNewProjClientId] = useState('');
  const [newProjName, setNewProjName] = useState('');
  const [newProjDesc, setNewProjDesc] = useState('');
  const [newProjPwd, setNewProjPwd] = useState('');
  const [newProjAllowDl, setNewProjAllowDl] = useState(true);
  const [projectFormError, setProjectFormError] = useState('');
  const [dbErrorBanner, setDbErrorBanner] = useState<string | null>(null);

  const [uploadingAsset, setUploadingAsset] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<
    (UploadProgressInfo & { fileIndex: number; totalFiles: number }) | null
  >(null);
  const [dragOver, setDragOver] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [versionModalAsset, setVersionModalAsset] = useState<Asset | null>(null);
  const [versionFile, setVersionFile] = useState<File | null>(null);
  const [versionNotes, setVersionNotes] = useState('');
  const [uploadingVersion, setUploadingVersion] = useState(false);
  const [versionProgress, setVersionProgress] = useState<UploadProgressInfo | null>(null);

  const [settingsAsset, setSettingsAsset] = useState<Asset | null>(null);
  const [assetPwdInput, setAssetPwdInput] = useState('');
  const [assetRemovePwd, setAssetRemovePwd] = useState(false);
  const [assetAllowDl, setAssetAllowDl] = useState(true);
  const [assetTitleInput, setAssetTitleInput] = useState('');

  const [showCloudModal, setShowCloudModal] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const loadClients = useCallback(async () => {
    const res = await fetch('/api/clients');
    if (res.status === 401) {
      setAuthenticated(false);
      return;
    }
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setDbErrorBanner(data.error || 'No se pudo conectar a la base de datos.');
      setClients([]);
      return;
    }
    setDbErrorBanner(null);
    setClients(data.clients || []);
  }, []);

  const loadProjects = useCallback(async (clientId?: string | null) => {
    setLoading(true);
    try {
      const url = clientId ? `/api/projects?clientId=${encodeURIComponent(clientId)}` : '/api/projects';
      const res = await fetch(url);
      if (res.ok) {
        const data = await res.json();
        setProjects(data.projects || []);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  const loadProjectDetail = useCallback(async (projectId: string) => {
    setLoading(true);
    try {
      const res = await fetch(`/api/projects/${encodeURIComponent(projectId)}`);
      if (res.ok) {
        const data = await res.json();
        setSelectedProject(data.project);
        setAssets(data.assets || []);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!authenticated) return;
    loadClients();
    loadProjects(selectedClientId);
    fetch('/api/status')
      .then((r) => r.json())
      .then(setStorageStatus)
      .catch(() => {});
    fetch('/api/storyboards/zinc-nacional-75/state', { cache: 'no-store' })
      .then((r) => r.json())
      .then(
        (data: {
          shots?: Record<string, { approvalStatus?: string }>;
          comments?: Record<string, unknown[]>;
        }) => {
          const shotsMap = data.shots || {};
          const commentsMap = data.comments || {};
          let approved = 0;
          let changes = 0;
          let comments = 0;
          Object.entries(shotsMap).forEach(([k, v]) => {
            if (k === '__GLOBAL__') return;
            if (v?.approvalStatus === 'approved') approved++;
            if (v?.approvalStatus === 'changes') changes++;
          });
          Object.values(commentsMap).forEach((arr) => {
            if (Array.isArray(arr)) comments += arr.length;
          });
          setZincSbStats({
            approved,
            changes,
            comments,
            globalStatus: shotsMap['__GLOBAL__']?.approvalStatus || 'pending',
          });
        }
      )
      .catch(() => {});
    fetch('/api/catalogs/zinc-nacional/overrides', { cache: 'no-store' })
      .then((r) => r.json())
      .then(
        (data: {
          shotMeta?: Record<string, { doNotUse?: boolean; doNotUseBy?: string }>;
        }) => {
          const list: Array<{ shotKey: string; shotId: string; sectionId: string; by?: string }> =
            [];
          for (const [shotKey, meta] of Object.entries(data.shotMeta || {})) {
            if (meta?.doNotUse) {
              const [sectionId, shotId] = shotKey.split(':');
              list.push({
                shotKey,
                shotId: shotId || shotKey,
                sectionId: sectionId || '',
                by: meta.doNotUseBy,
              });
            }
          }
          setZincVetoedShots(list);
        }
      )
      .catch(() => {});
  }, [authenticated, selectedClientId, loadClients, loadProjects]);

  const handleRestoreVetoedShot = async (shotKey: string, shotId: string) => {
    const res = await fetch('/api/catalogs/zinc-nacional/overrides', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ shotKey, shotMeta: { doNotUse: false } }),
    });
    if (res.ok) {
      setZincVetoedShots((prev) => prev.filter((x) => x.shotKey !== shotKey));
      showToast(`Toma #${shotId} restaurada al catálogo de Zinc Nacional`);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoggingIn(true);
    setLoginError('');
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: loginPassword }),
      });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        setLoginError(d.error || 'Contraseña incorrecta');
      } else {
        setAuthenticated(true);
        setLoginPassword('');
      }
    } finally {
      setLoggingIn(false);
    }
  };

  const handleResetZincStoryboard = async () => {
    if (
      !confirm(
        '¿Reiniciar aprobaciones, opciones de foto, comentarios e historial de pruebas del Storyboard 75 Años? (Tus notas para el editor se conservarán).'
      )
    ) {
      return;
    }
    const res = await fetch('/api/storyboards/zinc-nacional-75/state?reset=reviews', {
      method: 'DELETE',
    });
    if (res.ok) {
      setZincSbStats({ approved: 0, changes: 0, comments: 0, globalStatus: 'pending' });
      showToast('Pruebas reiniciadas: storyboard listo en ceros para enviar al cliente');
    } else {
      showToast('No se pudo reiniciar el storyboard');
    }
  };

  const handleLogout = async () => {
    await fetch('/api/auth/login', { method: 'DELETE' });
    setAuthenticated(false);
    setSelectedProject(null);
  };

  const handleCreateClient = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newClientName.trim()) return;
    const res = await fetch('/api/clients', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: newClientName,
        color: newClientColor,
        notes: newClientNotes,
      }),
    });
    if (res.ok) {
      const { client } = await res.json();
      setNewClientName('');
      setNewClientNotes('');
      setShowClientModal(false);
      await loadClients();
      setSelectedClientId(client.id);
      setSelectedProject(null);
      showToast(`Cliente "${client.name}" creado`);
    }
  };

  const openProjectModal = () => {
    setProjectFormError('');
    setNewProjClientId(selectedClientId || clients[0]?.id || '');
    setShowProjectModal(true);
  };

  const handleCreateProject = async (e: React.FormEvent) => {
    e.preventDefault();
    setProjectFormError('');
    const targetClientId = newProjClientId || selectedClientId || clients[0]?.id;
    if (!targetClientId) {
      setProjectFormError('Debes seleccionar un cliente (o crear uno primero).');
      return;
    }
    if (!newProjName.trim()) {
      setProjectFormError('El nombre del proyecto es obligatorio.');
      return;
    }
    if (!newProjDesc.trim()) {
      setProjectFormError('La descripción del proyecto es obligatoria.');
      return;
    }
    const res = await fetch('/api/projects', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        client_id: targetClientId,
        name: newProjName.trim(),
        description: newProjDesc.trim(),
        password: newProjPwd || undefined,
        allow_download: newProjAllowDl,
      }),
    });
    if (res.ok) {
      const { project } = await res.json();
      setNewProjName('');
      setNewProjDesc('');
      setNewProjPwd('');
      setNewProjAllowDl(true);
      setProjectFormError('');
      setShowProjectModal(false);
      await loadClients();
      await loadProjects(selectedClientId);
      await loadProjectDetail(project.id);
      showToast(`Proyecto "${project.name}" creado`);
    } else {
      const d = await res.json().catch(() => ({}));
      setProjectFormError(d.error || 'No se pudo crear el proyecto.');
    }
  };

  const handleUploadFiles = async (files: File[]) => {
    if (!selectedProject || files.length === 0) return;

    setUploadingAsset(true);
    try {
      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        const fd = new FormData();
        fd.append('file', file);
        fd.append('project_id', selectedProject.id);
        fd.append('title', file.name.replace(/\.[^.]+$/, ''));
        fd.append('allow_download', String(selectedProject.allow_download));

        setUploadProgress({
          percent: 0,
          loaded: 0,
          total: file.size,
          filename: file.name,
          fileIndex: i + 1,
          totalFiles: files.length,
        });

        const res = await smartUploadReviewFile<{ error?: string }>({
          file,
          kind: 'media',
          subdir: selectedProject.id,
          registerUrl: '/api/assets',
          registerJsonBody: {
            project_id: selectedProject.id,
            title: file.name.replace(/\.[^.]+$/, ''),
            allow_download: selectedProject.allow_download,
          },
          fallbackFormData: fd,
          onProgress: (info) => {
            setUploadProgress({
              ...info,
              fileIndex: i + 1,
              totalFiles: files.length,
            });
          },
        });

        if (!res.ok) {
          showToast(res.data?.error || `Error subiendo ${file.name}`);
        }
      }
      await loadProjectDetail(selectedProject.id);
      await loadProjects(selectedClientId);
      showToast(
        files.length === 1
          ? `Archivo "${files[0].name}" listo para revisión`
          : `${files.length} archivos subidos`
      );
    } catch {
      showToast('Error de conexión al subir el archivo');
    } finally {
      setUploadingAsset(false);
      setUploadProgress(null);
    }
  };

  const handleUploadNewVersion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!versionModalAsset || !versionFile) return;
    setUploadingVersion(true);
    setVersionProgress({ percent: 0, loaded: 0, total: versionFile.size, filename: versionFile.name });
    try {
      const fd = new FormData();
      fd.append('file', versionFile);
      fd.append('notes', versionNotes);

      const res = await smartUploadReviewFile<{ version?: { label: string }; error?: string }>({
        file: versionFile,
        kind: 'media',
        subdir: versionModalAsset.project_id,
        registerUrl: `/api/assets/${encodeURIComponent(versionModalAsset.id)}/versions`,
        registerJsonBody: {
          notes: versionNotes,
        },
        fallbackFormData: fd,
        onProgress: setVersionProgress,
      });

      if (res.ok && res.data.version) {
        setVersionModalAsset(null);
        setVersionFile(null);
        setVersionNotes('');
        if (selectedProject) await loadProjectDetail(selectedProject.id);
        showToast(`Subida ${res.data.version.label} para "${versionModalAsset.title}"`);
      } else {
        showToast(res.data?.error || 'Error subiendo nueva versión');
      }
    } finally {
      setUploadingVersion(false);
      setVersionProgress(null);
    }
  };

  const handleSaveAssetSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!settingsAsset) return;
    const payload: Record<string, unknown> = {
      title: assetTitleInput,
      allow_download: assetAllowDl,
    };
    if (assetRemovePwd) {
      payload.password = null;
    } else if (assetPwdInput.trim()) {
      payload.password = assetPwdInput.trim();
    }
    const res = await fetch(`/api/assets/${encodeURIComponent(settingsAsset.id)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (res.ok) {
      setSettingsAsset(null);
      if (selectedProject) await loadProjectDetail(selectedProject.id);
      showToast('Ajustes de archivo y NDA guardados');
    }
  };

  const handleDeleteAsset = async (asset: Asset) => {
    if (!confirm(`¿Eliminar "${asset.title}" y todas sus versiones y comentarios?`)) return;
    const res = await fetch(`/api/assets/${encodeURIComponent(asset.id)}`, { method: 'DELETE' });
    if (res.ok && selectedProject) {
      await loadProjectDetail(selectedProject.id);
      showToast('Archivo eliminado');
    }
  };

  const handleDeleteProject = async (project: Project) => {
    if (!confirm(`¿Eliminar el proyecto "${project.name}" y todos sus archivos?`)) return;
    const res = await fetch(`/api/projects/${encodeURIComponent(project.id)}`, { method: 'DELETE' });
    if (res.ok) {
      if (selectedProject?.id === project.id) setSelectedProject(null);
      await loadClients();
      await loadProjects(selectedClientId);
      showToast('Proyecto eliminado');
    }
  };

  // Inline click-to-edit Project Title (same intuitive flow as Catalog section titles!)
  const [editingProjectId, setEditingProjectId] = useState<string | null>(null);
  const [editingProjectTitle, setEditingProjectTitle] = useState('');
  const [savingProjectTitle, setSavingProjectTitle] = useState(false);

  const startEditingProjectTitle = (project: Project) => {
    setEditingProjectId(project.id);
    setEditingProjectTitle(project.name);
  };

  const cancelEditingProjectTitle = () => {
    setEditingProjectId(null);
    setEditingProjectTitle('');
  };

  const saveProjectTitle = async (project: Project) => {
    const clean = editingProjectTitle.trim();
    if (!clean) {
      cancelEditingProjectTitle();
      return;
    }
    if (clean === project.name) {
      cancelEditingProjectTitle();
      return;
    }
    setSavingProjectTitle(true);
    try {
      const res = await fetch(`/api/projects/${encodeURIComponent(project.id)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: clean }),
      });
      if (res.ok) {
        setProjects((prev) =>
          prev.map((p) => (p.id === project.id ? { ...p, name: clean } : p))
        );
        setSelectedProject((prev) =>
          prev && prev.id === project.id ? { ...prev, name: clean } : prev
        );
        showToast('Título del proyecto guardado ✓');
      } else {
        showToast('No se pudo guardar el título');
      }
    } finally {
      setSavingProjectTitle(false);
      cancelEditingProjectTitle();
    }
  };

  const copyLink = async (relativePath: string, label: string) => {
    const full = buildPublicShareUrl(relativePath);
    await navigator.clipboard.writeText(full);
    showToast(`${label} copiado (enlace público sin login de Vercel; solo abre este material)`);
  };

  const [isPreviewOrigin, setIsPreviewOrigin] = useState(false);
  useEffect(() => {
    if (typeof window !== 'undefined') {
      setIsPreviewOrigin(isVercelPreviewHost(window.location.hostname));
    }
  }, []);

  if (!authenticated) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6 mango-brand-bg">
        <MangoSplash studioOnly />
        <div className="w-full max-w-md rounded-2xl bg-[#1B1F3B] border border-white/15 p-8 shadow-2xl">
          <div className="mb-7 space-y-2.5">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/brand/wordmark-2.svg" alt="MANGOAMARGO" className="h-6 w-auto" />
            <p className="text-sm text-[#FFC557] font-semibold">Mango Admin</p>
          </div>

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-zinc-200 mb-1.5">
                Contraseña del equipo
              </label>
              <input
                type="password"
                value={loginPassword}
                onChange={(e) => setLoginPassword(e.target.value)}
                placeholder="Ingresa la contraseña del estudio"
                autoFocus
                className="w-full rounded-xl bg-[#111428] border border-white/15 px-4 py-3 text-base text-white placeholder-zinc-500 focus:outline-none focus:border-[#FF6F57]"
              />
            </div>
            {loginError && (
              <p className="text-sm text-[#FF6F57] bg-[#FF6F57]/10 border border-[#FF6F57]/30 rounded-lg px-3 py-2">
                {loginError}
              </p>
            )}
            <button
              type="submit"
              disabled={loggingIn}
              className="w-full rounded-xl bg-[#FF6F57] hover:bg-[#ff826d] text-white font-semibold py-3 text-base transition cursor-pointer shadow-lg shadow-[#FF6F57]/25 disabled:opacity-60"
            >
              {loggingIn ? 'Entrando...' : 'Entrar al Estudio'}
            </button>
          </form>

          <div className="mt-6 pt-5 border-t border-white/10 text-xs text-zinc-300 space-y-1.5">
            <p>
              Contraseña local inicial: <code className="text-[#FFC557] bg-[#2A2F56] px-2 py-0.5 rounded">mango2026</code>
            </p>
            <p className="text-zinc-400">
              Tus clientes nunca ven esta pantalla ni a otros clientes: entran directo a su archivo con el enlace compartido.
            </p>
          </div>
        </div>
      </div>
    );
  }

  const activeClient = clients.find((c) => c.id === selectedClientId) || null;

  const sidebarContent = (
    <>
      <div className="p-5 border-b border-white/10 flex items-center justify-between gap-2">
        <div className="min-w-0 space-y-1">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/brand/wordmark-2.svg" alt="MANGOAMARGO" className="h-5 w-auto" />
          <div className="text-[11px] uppercase tracking-wider text-[#FFC557] font-semibold">
            Mango Admin
          </div>
        </div>
        <div className="flex items-center gap-1">
          <button
            onClick={handleLogout}
            title="Cerrar sesión"
            className="p-2 rounded-lg text-zinc-400 hover:text-white hover:bg-white/10 cursor-pointer shrink-0"
          >
            <LogOut className="w-4 h-4" />
          </button>
          <button
            onClick={() => setMobileMenuOpen(false)}
            title="Cerrar menú"
            className="md:hidden p-2 rounded-lg text-zinc-400 hover:text-white hover:bg-white/10 cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      </div>

      <div className="p-3.5 flex-1 overflow-y-auto">
        <div className="space-y-1.5 mb-5">
          <button
            onClick={() => {
              setActiveSection('projects');
              setSelectedClientId(null);
              setSelectedProject(null);
              setMobileMenuOpen(false);
            }}
            className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm transition cursor-pointer ${
              activeSection === 'projects' && selectedClientId === null
                ? 'bg-[#FF6F57]/20 text-[#FFC557] font-semibold border border-[#FF6F57]/40'
                : 'text-zinc-300 hover:bg-white/5'
            }`}
          >
            <span className="flex items-center gap-2.5">
              <Layers className="w-4 h-4 text-[#FF6F57]" /> Centro de Proyectos
            </span>
          </button>

          <button
            onClick={() => {
              setActiveSection('catalogs');
              setSelectedClientId(null);
              setSelectedProject(null);
              setMobileMenuOpen(false);
            }}
            className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm transition cursor-pointer ${
              activeSection === 'catalogs'
                ? 'bg-[#FF6F57]/20 text-[#FFC557] font-semibold border border-[#FF6F57]/40'
                : 'text-zinc-300 hover:bg-white/5'
            }`}
          >
            <span className="flex items-center gap-2.5">
              <MapPin className="w-4 h-4 text-[#FFC557]" /> Catálogos de locaciones
            </span>
            <span className="text-xs px-2 py-0.5 rounded-full bg-white/10 text-zinc-200 font-semibold">
              {CLIENT_CATALOGS.length}
            </span>
          </button>

          <button
            onClick={() => {
              setActiveSection('storyboards');
              setSelectedClientId(null);
              setSelectedProject(null);
              setMobileMenuOpen(false);
            }}
            className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm transition cursor-pointer ${
              activeSection === 'storyboards'
                ? 'bg-[#FF6F57]/20 text-[#FFC557] font-semibold border border-[#FF6F57]/40'
                : 'text-zinc-300 hover:bg-white/5'
            }`}
          >
            <span className="flex items-center gap-2.5">
              <Film className="w-4 h-4 text-sky-400" /> Storyboards y escaletas
            </span>
            <span className="text-xs px-2 py-0.5 rounded-full bg-white/10 text-zinc-200 font-semibold">
              1
            </span>
          </button>
        </div>

        <div className="flex items-center justify-between px-3 mb-2">
          <span className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
            Clientes
          </span>
          <button
            onClick={() => {
              setMobileMenuOpen(false);
              setShowClientModal(true);
            }}
            className="text-zinc-400 hover:text-amber-400 p-1 rounded hover:bg-white/5 cursor-pointer"
            title="Nuevo cliente"
          >
            <Plus className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-1">
          {clients.map((client) => {
            const active = selectedClientId === client.id;
            const brandColor = resolveClientColor(client.name, client.color);
            return (
              <button
                key={client.id}
                onClick={() => {
                  setActiveSection('projects');
                  setSelectedClientId(client.id);
                  setSelectedProject(null);
                  setMobileMenuOpen(false);
                }}
                className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm transition cursor-pointer ${
                  active
                    ? 'bg-white/10 text-white font-semibold'
                    : 'text-zinc-400 hover:text-zinc-200 hover:bg-white/5'
                }`}
              >
                <span className="flex items-center gap-2.5 truncate">
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: brandColor }}
                  />
                  <span className="truncate">{client.name}</span>
                </span>
                <span className="text-xs text-zinc-500 font-medium">
                  {(client.project_count ?? 0) +
                    (client.name.toLowerCase().includes('zinc') ? 1 : 0)}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Admin Profile + Storage Status Footer */}
      <div className="p-3.5 border-t border-white/10 space-y-2.5">
        <div className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#141830] px-3 py-2.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#FF6F57]/20 border border-[#FF6F57]/40 text-xs font-extrabold text-[#FFC557]">
              DB
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="text-xs font-bold text-white truncate">David</span>
                <span className="rounded bg-[#FFC557]/18 border border-[#FFC557]/40 px-1.5 py-[1px] text-[9px] font-extrabold uppercase tracking-wider text-[#FFC557]">
                  Admin
                </span>
              </div>
              <div className="text-[10px] text-zinc-400 truncate">david.blanco@mangoamargo.mx</div>
            </div>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            title="Cerrar sesión"
            className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-white/10 cursor-pointer shrink-0"
          >
            <LogOut className="w-3.5 h-3.5" />
          </button>
        </div>

        <button
          onClick={() => {
            setMobileMenuOpen(false);
            setShowCloudModal(true);
          }}
          className="w-full text-left rounded-xl bg-[#151822] hover:bg-[#1A1E2B] border border-white/10 px-3 py-2.5 transition cursor-pointer"
        >
          <div className="flex items-center justify-between text-[11px] font-semibold text-zinc-200 mb-0.5">
            <span className="flex items-center gap-1.5">
              {storageStatus?.attachments_driver === 'gdrive' || storageStatus?.media_driver === 'r2' ? (
                <Cloud className="w-3.5 h-3.5 text-emerald-400" />
              ) : (
                <HardDrive className="w-3.5 h-3.5 text-amber-400" />
              )}
              Almacenamiento
            </span>
            <span className="text-[10px] px-1.5 py-0.5 rounded bg-white/10 text-zinc-300">
              Config
            </span>
          </div>
          <div className="text-[11px] text-zinc-400">
            DB:{' '}
            <span className={storageStatus?.db_driver === 'postgres' ? 'text-emerald-400' : 'text-zinc-200'}>
              {storageStatus?.db_driver === 'postgres' ? 'Supabase' : 'Local'}
            </span>{' '}
            · Media:{' '}
            <span className={storageStatus?.media_driver === 'r2' ? 'text-emerald-400' : 'text-zinc-200'}>
              {storageStatus?.media_driver === 'r2' ? 'Cloudflare R2' : 'Local'}
            </span>
          </div>
        </button>
      </div>
    </>
  );

  return (
    <div className="min-h-screen flex flex-col md:flex-row bg-[#111428] text-white">
      <MangoSplash studioOnly />
      {/* MOBILE TOP BAR */}
      <header className="md:hidden sticky top-0 z-30 flex items-center justify-between gap-3 px-4 py-3 border-b border-white/10 bg-[#1B1F3B]">
        <button
          onClick={() => setMobileMenuOpen(true)}
          className="inline-flex items-center gap-2 px-3 py-2 rounded-xl bg-[#2A2F56] text-sm font-medium text-white cursor-pointer"
        >
          <Menu className="w-4 h-4 text-[#FF6F57]" />
          <span>Clientes</span>
        </button>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/brand/wordmark-2.svg" alt="MANGOAMARGO" className="h-4 w-auto" />
        <button
          onClick={handleLogout}
          title="Cerrar sesión"
          className="p-2 rounded-xl bg-white/5 text-zinc-300 cursor-pointer"
        >
          <LogOut className="w-4 h-4" />
        </button>
      </header>

      {/* MOBILE DRAWER SIDEBAR */}
      {mobileMenuOpen && (
        <div
          onClick={() => setMobileMenuOpen(false)}
          className="md:hidden fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex"
        >
          <aside
            onClick={(e) => e.stopPropagation()}
            className="w-72 max-w-[85vw] h-full bg-[#1B1F3B] border-r border-white/15 flex flex-col shadow-2xl"
          >
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* DESKTOP LEFT SIDEBAR */}
      <aside className="hidden md:flex w-72 shrink-0 border-r border-white/10 bg-[#1B1F3B] flex-col">
        {sidebarContent}
      </aside>

      {/* MAIN AREA */}
      <main className="flex-1 flex flex-col min-w-0">
        {isPreviewOrigin && (
          <div className="mx-4 sm:mx-8 mt-4 sm:mt-6 rounded-xl bg-amber-500/15 border border-amber-400/40 px-4 py-3 text-sm text-amber-100 flex flex-wrap items-center justify-between gap-3">
            <span className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-amber-300 shrink-0" />
              <span>
                Estás viendo una URL temporal de despliegue de Vercel. Los botones <strong>Copiar enlace</strong> ya usan automáticamente <code className="text-amber-300">app.mangoamargo.mx</code> para que tus clientes nunca vean bloqueo SSO.
              </span>
            </span>
            <a
              href="https://app.mangoamargo.mx/studio"
              className="px-3 py-1.5 rounded-lg bg-amber-400 text-[#111428] hover:bg-amber-300 text-xs font-bold shrink-0"
            >
              Ir al dominio oficial
            </a>
          </div>
        )}
        {dbErrorBanner && (
          <div className="mx-4 sm:mx-8 mt-4 sm:mt-6 rounded-xl bg-rose-500/15 border border-rose-500/40 px-4 py-3 text-sm text-rose-200 flex flex-wrap items-center justify-between gap-3">
            <span className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
              <span>
                <strong>Error de base de datos:</strong> {dbErrorBanner}
              </span>
            </span>
            <button
              type="button"
              onClick={() => loadClients()}
              className="px-3 py-1 rounded-lg bg-rose-500/25 hover:bg-rose-500/35 text-xs font-semibold cursor-pointer shrink-0"
            >
              Reintentar
            </button>
          </div>
        )}
        {activeSection === 'catalogs' ? (
          /* PRIVATE CLIENT LOCATION CATALOGS HUB */
          <div key="sec-catalogs" className="animate-mango-tab flex-1 p-4 sm:p-8 max-w-6xl w-full mx-auto">
            <div className="flex flex-wrap items-center justify-between gap-4 mb-8">
              <div>
                <div className="inline-flex items-center gap-2 text-xs uppercase tracking-wider font-semibold text-[#FFC557] mb-1">
                  <Lock className="w-3.5 h-3.5 text-[#FF6F57]" /> Vista privada de agencia
                </div>
                <h1 className="text-2xl font-bold tracking-tight text-white">
                  Catálogos de Locaciones por Cliente
                </h1>
                <p className="text-sm text-zinc-400 mt-1">
                  Solo tú ves todos tus clientes aquí. Cada enlace compartido abre únicamente el catálogo de ese cliente, sin mostrar a ningún otro.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {CLIENT_CATALOGS.map((cat) => (
                <div
                  key={cat.slug}
                  className="mango-card group overflow-hidden rounded-2xl border border-white/10 bg-[#1B1F3B] hover:border-[#FF6F57]/50 flex flex-col"
                >
                  <div className="relative aspect-video w-full bg-[#0A0A0D] overflow-hidden">
                    {cat.coverImage && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={cat.coverImage}
                        alt={cat.title}
                        className="w-full h-full object-cover group-hover:scale-[1.03] transition duration-500"
                      />
                    )}
                    <div className="absolute inset-0 bg-gradient-to-t from-[#1B1F3B] via-black/25 to-transparent" />
                    <span
                      className="absolute top-3 left-3 inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold text-white bg-black/70 backdrop-blur-md border border-white/15"
                    >
                      <span
                        className="w-2 h-2 rounded-full"
                        style={{ backgroundColor: cat.accentColor }}
                      />
                      {cat.clientName}
                    </span>
                    <span className="absolute top-3 right-3 rounded-full bg-black/70 backdrop-blur-md border border-white/15 px-2.5 py-1 text-[11px] font-mono text-[#FFC557]">
                      {cat.locationCount} locaciones · {cat.shotCount} tomas HD
                    </span>
                  </div>

                  <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                    <div>
                      <h2 className="text-lg font-bold text-white">{cat.title}</h2>
                      <p className="text-xs text-zinc-400 mt-1.5 leading-relaxed">{cat.subtitle}</p>
                      <div className="mt-3 flex flex-wrap gap-2 text-[11px] text-zinc-300">
                        <span className="rounded-lg bg-white/5 border border-white/10 px-2.5 py-1">
                          {cat.tiersLabel}
                        </span>
                        <span className="rounded-lg bg-white/5 border border-white/10 px-2.5 py-1">
                          {cat.updatedLabel}
                        </span>
                        {cat.slug === 'zinc-nacional' && zincVetoedShots.length > 0 && (
                          <button
                            type="button"
                            onClick={() => setVetoedDrawerOpen((v) => !v)}
                            className="inline-flex items-center gap-1 rounded-lg bg-rose-500/15 border border-rose-400/40 px-2.5 py-1 text-rose-200 font-semibold hover:bg-rose-500/25 transition cursor-pointer"
                            title="Ver y restaurar tomas marcadas como 'Quitar del catálogo'"
                          >
                            <Ban className="w-3 h-3" />
                            <span>
                              {zincVetoedShots.length} quitada{zincVetoedShots.length === 1 ? '' : 's'} del catálogo
                            </span>
                          </button>
                        )}
                      </div>
                      {cat.slug === 'zinc-nacional' && vetoedDrawerOpen && zincVetoedShots.length > 0 && (
                        <div className="mt-3 rounded-xl border border-rose-400/30 bg-rose-950/30 p-3 space-y-2">
                          <div className="flex items-center justify-between text-[11px] font-semibold text-rose-200">
                            <span>Imágenes quitadas por cliente / revisión (ocultas en catálogo)</span>
                            <button
                              type="button"
                              onClick={() => setVetoedDrawerOpen(false)}
                              className="text-zinc-400 hover:text-white cursor-pointer"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                          <div className="flex flex-wrap gap-1.5">
                            {zincVetoedShots.map((item) => (
                              <span
                                key={item.shotKey}
                                className="inline-flex items-center gap-1.5 rounded-lg border border-rose-400/35 bg-black/40 px-2 py-1 text-[11px] text-rose-100"
                              >
                                <span className="font-mono font-bold text-[#FFC557]">
                                  #{item.shotId}
                                </span>
                                {item.by && <span className="text-zinc-400">({item.by})</span>}
                                <button
                                  type="button"
                                  onClick={() => handleRestoreVetoedShot(item.shotKey, item.shotId)}
                                  className="inline-flex items-center gap-0.5 rounded bg-emerald-500/25 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-200 hover:bg-emerald-500/40 cursor-pointer"
                                  title="Restaurar al catálogo"
                                >
                                  <RotateCcw className="w-2.5 h-2.5" />
                                  Restaurar
                                </button>
                              </span>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-white/10">
                      <a
                        href={cat.path}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-[#FF6F57] hover:bg-[#ff826d] text-white font-semibold px-4 py-2.5 text-xs transition"
                      >
                        <ExternalLink className="w-3.5 h-3.5" /> Abrir catálogo
                      </a>
                      <button
                        type="button"
                        onClick={async () => {
                          const fullUrl = buildPublicShareUrl(cat.path);
                          await navigator.clipboard.writeText(fullUrl);
                          showToast(`Enlace público exclusivo de ${cat.clientName} copiado`);
                        }}
                        className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-white/8 hover:bg-white/15 border border-white/10 text-zinc-100 font-medium px-4 py-2.5 text-xs transition cursor-pointer"
                      >
                        <Copy className="w-3.5 h-3.5 text-[#FFC557]" /> Copiar enlace cliente
                      </button>
                    </div>
                  </div>
                </div>
              ))}

              {/* Placeholder card for upcoming client catalogs */}
              <div className="rounded-2xl border border-dashed border-white/15 bg-[#14172E]/60 p-6 flex flex-col items-center justify-center text-center min-h-[260px]">
                <MapPin className="w-9 h-9 text-zinc-600 mb-3" />
                <h3 className="text-sm font-semibold text-zinc-200">
                  ¿Sumamos otro cliente? (Celestica, Home Depot, ESAB…)
                </h3>
                <p className="text-xs text-zinc-400 mt-1.5 max-w-xs leading-relaxed">
                  Cada nuevo catálogo se monta en su propia ruta privada <code className="text-[#FFC557]">/catalogo/cliente</code> visible aquí en tu panel Studio y aislada para cada cliente.
                </p>
              </div>
            </div>
          </div>
        ) : activeSection === 'storyboards' ? (
          /* PRIVATE STORYBOARDS & ESCALETAS HUB */
          <div key="sec-storyboards" className="animate-mango-tab flex-1 p-4 sm:p-8 max-w-6xl w-full mx-auto">
            <div className="flex flex-wrap items-center justify-between gap-4 mb-8">
              <div>
                <div className="inline-flex items-center gap-2 text-xs uppercase tracking-wider font-semibold text-[#FFC557] mb-1">
                  <Lock className="w-3.5 h-3.5 text-[#FF6F57]" /> Vista privada de agencia
                </div>
                <h1 className="text-2xl font-bold tracking-tight text-white">
                  Storyboards y Escaletas por Cliente
                </h1>
                <p className="text-sm text-zinc-400 mt-1">
                  Acceso directo a tratamientos visuales, escaletas, planes de rodaje y estado de aprobación del cliente en vivo.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="mango-card group overflow-hidden rounded-2xl border border-white/10 bg-[#1B1F3B] hover:border-[#FF6F57]/50 flex flex-col">
                <div className="relative aspect-video w-full bg-[#0A0A0D] overflow-hidden">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src="/storyboard/zinc-nacional-75/sb_06_packshot_75anos.jpg"
                    alt="75 Años Zinc Nacional — Storyboard"
                    className="w-full h-full object-cover group-hover:scale-[1.03] transition duration-500"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#1B1F3B] via-black/25 to-transparent" />
                  <span className="absolute top-3 left-3 inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold text-white bg-black/70 backdrop-blur-md border border-white/15">
                    <span className="w-2 h-2 rounded-full bg-[#3B82F6]" />
                    Zinc Nacional
                  </span>
                  <span className="absolute top-3 right-3 rounded-full bg-black/70 backdrop-blur-md border border-white/15 px-2.5 py-1 text-[11px] font-mono text-[#FFC557]">
                    6 Escenas · 26 Tomas · 2:00 min
                  </span>
                </div>

                <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                  <div>
                    <h2 className="text-lg font-bold text-white">
                      75 Años Zinc Nacional — Escaleta y Storyboard Visual
                    </h2>
                    <p className="text-xs text-zinc-400 mt-1.5 leading-relaxed">
                      Propuesta B v1.2 Aprobada · 65% VO / 35% Equipo · Plan 4+1 días · Guía de rodaje y 4 PDFs horizontales independientes.
                    </p>
                    <div className="mt-3 flex flex-wrap gap-2 text-[11px]">
                      <span className="rounded-lg bg-emerald-500/15 border border-emerald-400/30 px-2.5 py-1 text-emerald-200 font-medium">
                        ✓ {zincSbStats?.approved ?? 0} / 26 tomas aprobadas
                      </span>
                      {(zincSbStats?.changes ?? 0) > 0 && (
                        <span className="rounded-lg bg-[#FFC557]/15 border border-[#FFC557]/35 px-2.5 py-1 text-[#FFE09A] font-medium">
                          ✎ {zincSbStats?.changes} con ajuste
                        </span>
                      )}
                      <span className="rounded-lg bg-sky-500/15 border border-sky-400/30 px-2.5 py-1 text-sky-200 font-medium">
                        💬 {zincSbStats?.comments ?? 0} comentarios
                      </span>
                      {zincVetoedShots.length > 0 && (
                        <button
                          type="button"
                          onClick={() => setVetoedDrawerOpen((v) => !v)}
                          className="inline-flex items-center gap-1 rounded-lg bg-rose-500/15 border border-rose-400/40 px-2.5 py-1 text-rose-200 font-semibold hover:bg-rose-500/25 transition cursor-pointer"
                        >
                          <Ban className="w-3 h-3" />
                          <span>{zincVetoedShots.length} vetadas del catálogo</span>
                        </button>
                      )}
                    </div>
                    {vetoedDrawerOpen && zincVetoedShots.length > 0 && (
                      <div className="mt-3 rounded-xl border border-rose-400/30 bg-rose-950/30 p-3 space-y-2">
                        <div className="flex items-center justify-between text-[11px] font-semibold text-rose-200">
                          <span>Quitadas del catálogo (clic en Restaurar para devolverlas)</span>
                          <button
                            type="button"
                            onClick={() => setVetoedDrawerOpen(false)}
                            className="text-zinc-400 hover:text-white cursor-pointer"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {zincVetoedShots.map((item) => (
                            <span
                              key={item.shotKey}
                              className="inline-flex items-center gap-1.5 rounded-lg border border-rose-400/35 bg-black/40 px-2 py-1 text-[11px] text-rose-100"
                            >
                              <span className="font-mono font-bold text-[#FFC557]">
                                #{item.shotId}
                              </span>
                              {item.by && <span className="text-zinc-400">({item.by})</span>}
                              <button
                                type="button"
                                onClick={() => handleRestoreVetoedShot(item.shotKey, item.shotId)}
                                className="inline-flex items-center gap-0.5 rounded bg-emerald-500/25 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-200 hover:bg-emerald-500/40 cursor-pointer"
                              >
                                <RotateCcw className="w-2.5 h-2.5" />
                                Restaurar
                              </button>
                            </span>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-white/10">
                    <a
                      href="/storyboard/zinc-nacional-75"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-[#FF6F57] hover:bg-[#ff826d] text-white font-semibold px-4 py-2.5 text-xs transition"
                    >
                      <ExternalLink className="w-3.5 h-3.5" /> Abrir storyboard
                    </a>
                    <button
                      type="button"
                      onClick={() =>
                        copyLink('/storyboard/zinc-nacional-75', 'Enlace del Storyboard 75 Años')
                      }
                      className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-white/8 hover:bg-white/15 border border-white/10 text-zinc-100 font-medium px-4 py-2.5 text-xs transition cursor-pointer"
                    >
                      <Copy className="w-3.5 h-3.5 text-[#FFC557]" /> Copiar enlace cliente
                    </button>
                    <button
                      type="button"
                      onClick={handleResetZincStoryboard}
                      className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-white/5 hover:bg-rose-500/20 border border-white/10 hover:border-rose-400/40 text-zinc-300 hover:text-rose-200 font-medium px-3 py-2.5 text-xs transition cursor-pointer"
                      title="Dejar en ceros aprobaciones, comentarios e historial de prueba antes de enviar al cliente"
                    >
                      <Trash2 className="w-3.5 h-3.5" /> Reiniciar pruebas
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        ) : !selectedProject ? (
          /* PROJECTS OVERVIEW */
          <div key={`sec-projects-${selectedClientId || 'all'}`} className="animate-mango-tab flex-1 p-4 sm:p-8 max-w-6xl w-full mx-auto">
            <div className="flex flex-wrap items-center justify-between gap-4 mb-8">
              <div>
                <div className="flex items-center gap-2.5">
                  {activeClient && (
                    <span
                      className="w-3.5 h-3.5 rounded-full"
                      style={{ backgroundColor: activeClient.color }}
                    />
                  )}
                  <h1 className="text-2xl font-bold tracking-tight text-white">
                    {activeClient ? activeClient.name : 'Centro de Proyectos'}
                  </h1>
                </div>
                <p className="text-sm text-zinc-400 mt-1">
                  {activeClient?.notes ||
                    'Este panel es exclusivo para el equipo MANGOAMARGO. Cada enlace que compartas abre únicamente el material seleccionado.'}
                </p>
              </div>
              <button
                onClick={openProjectModal}
                className="inline-flex items-center gap-2 rounded-xl bg-[#FF6F57] hover:bg-[#ff826d] text-white font-semibold px-5 py-2.5 text-sm shadow-lg shadow-[#FF6F57]/20 transition cursor-pointer"
              >
                <FolderPlus className="w-4 h-4" /> Nuevo Proyecto
              </button>
            </div>

            {/* Standalone Client Catalog Card ABOVE Projects (only when viewing a client that has a catalog) */}
            {(() => {
              const clientCatalog = activeClient
                ? CLIENT_CATALOGS.find(
                    (c) =>
                      c.clientName.toLowerCase() === activeClient.name.toLowerCase() ||
                      activeClient.name.toLowerCase().includes(c.clientName.toLowerCase()) ||
                      c.clientName.toLowerCase().includes(activeClient.name.toLowerCase())
                  )
                : null;
              if (!clientCatalog) return null;
              return (
                <div className="mb-8">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400 mb-2.5 flex items-center gap-2">
                    <MapPin className="w-3.5 h-3.5 text-[#FFC557]" />
                    <span>Catálogo de Locaciones</span>
                  </div>
                  <div className="rounded-2xl bg-[#131620] border border-white/10 hover:border-white/25 p-5 transition flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2 mb-1.5">
                        <span className="inline-flex items-center gap-1.5 text-xs font-medium px-2.5 py-0.5 rounded-full bg-white/8 text-zinc-200">
                          <span
                            className="w-2 h-2 rounded-full"
                            style={{ backgroundColor: clientCatalog.accentColor }}
                          />
                          {clientCatalog.clientName}
                        </span>
                        <span className="rounded-full bg-white/8 px-2.5 py-0.5 text-[11px] font-medium text-zinc-300">
                          Scouting Digital · {clientCatalog.locationCount} locaciones ·{' '}
                          {clientCatalog.shotCount} stills y fotos
                        </span>
                      </div>
                      <h3 className="text-base font-bold text-white">{clientCatalog.title}</h3>
                      <p className="text-xs text-zinc-400 mt-1">{clientCatalog.subtitle}</p>
                    </div>
                    <div className="flex shrink-0 flex-wrap items-center gap-2">
                      <a
                        href={clientCatalog.path}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-white/10 hover:bg-white/15 text-white font-semibold px-4 py-2.5 text-xs transition"
                      >
                        <ExternalLink className="w-3.5 h-3.5 text-[#FFC557]" /> Abrir Catálogo
                      </a>
                      <button
                        type="button"
                        onClick={() =>
                          copyLink(clientCatalog.path, `Enlace del Catálogo ${clientCatalog.clientName}`)
                        }
                        className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-white/8 hover:bg-white/15 border border-white/10 text-zinc-100 font-medium px-3.5 py-2.5 text-xs transition cursor-pointer"
                      >
                        <Copy className="w-3.5 h-3.5 text-[#FFC557]" /> Copiar enlace
                      </button>
                    </div>
                  </div>
                </div>
              );
            })()}

            {(() => {
              const showZincStoryboardProject =
                !activeClient || activeClient.name.toLowerCase().includes('zinc');
              const hasAnyProject = projects.length > 0 || showZincStoryboardProject;

              if (loading) {
                return <div className="text-sm text-zinc-500 py-12 text-center">Cargando proyectos...</div>;
              }
              if (!hasAnyProject) {
                return (
                  <div className="rounded-2xl border border-dashed border-white/15 bg-[#11131B] p-12 text-center">
                    <Folder className="w-11 h-11 text-zinc-600 mx-auto mb-3" />
                    <h3 className="text-base font-semibold text-zinc-200 mb-1">
                      Sin proyectos todavía {activeClient ? `en ${activeClient.name}` : ''}
                    </h3>
                    <p className="text-sm text-zinc-500 mb-5 max-w-md mx-auto">
                      Crea un proyecto para subir videos (MP4/MOV), imágenes o PDFs y enviar el enlace de revisión a tu cliente.
                    </p>
                    <button
                      onClick={openProjectModal}
                      className="inline-flex items-center gap-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-black font-semibold px-5 py-2.5 text-sm transition cursor-pointer"
                    >
                      <Plus className="w-4 h-4" /> Crear primer proyecto
                    </button>
                  </div>
                );
              }
              return (
                <div>
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400 mb-3 flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-2">
                      <Folder className="w-3.5 h-3.5 text-[#FF6F57]" />
                      <span>Proyectos ({projects.length + (showZincStoryboardProject ? 1 : 0)})</span>
                    </span>
                    <span className="hidden sm:inline text-[11px] font-normal normal-case text-zinc-500">
                      Clic en el título para renombrar · Pasa el cursor para detalles
                    </span>
                  </div>

                  {/* Refined Aligned Projects Table (real client logos, crisp left accent bar, exact column alignment!) */}
                  <div className="rounded-2xl border border-white/12 bg-[#111524] shadow-[0_18px_50px_rgba(0,0,0,0.45)] overflow-visible">
                    {/* Elevated Table Header (md+) */}
                    <div className="hidden md:grid md:grid-cols-[minmax(0,1fr)_148px_210px_256px] items-center gap-4 border-b border-white/10 bg-[#181D33] px-5 py-3 text-[10.5px] font-bold uppercase tracking-[0.14em] text-zinc-400 rounded-t-2xl">
                      <span>Proyecto y cliente</span>
                      <span>Aplicación</span>
                      <span>Estado / revisiones</span>
                      <span className="text-right pr-1">Acciones</span>
                    </div>

                    <div className="divide-y divide-white/[0.07]">
                      {showZincStoryboardProject && (() => {
                        const zincColor = resolveClientColor('Zinc Nacional', '#3B82F6');
                        const zincLogo = getClientLogoUrl('Zinc Nacional');
                        return (
                          <div
                            style={{ borderLeft: `3px solid ${zincColor}` }}
                            className="group relative grid grid-cols-1 md:grid-cols-[minmax(0,1fr)_148px_210px_256px] items-center gap-3 md:gap-4 px-4 sm:px-5 py-4 min-h-[78px] bg-[#111524] hover:bg-[#171C30] transition"
                          >
                            {/* Proyecto */}
                            <div className="min-w-0 flex items-center gap-3.5">
                              <div className="flex h-10 w-16 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-black/30 px-2">
                                {zincLogo ? (
                                  /* eslint-disable-next-line @next/next/no-img-element */
                                  <img
                                    src={zincLogo}
                                    alt="Zinc Nacional"
                                    className="max-h-5 max-w-full object-contain opacity-90"
                                  />
                                ) : (
                                  <span style={{ color: zincColor }} className="text-xs font-extrabold">
                                    ZN
                                  </span>
                                )}
                              </div>
                              <div className="min-w-0 flex-1">
                                <div className="flex items-center gap-2 min-w-0">
                                  <span className="text-[14.5px] font-bold text-white group-hover:text-[#FFE09A] transition truncate">
                                    75 Años Zinc Nacional — Escaleta y Storyboard Visual
                                  </span>
                                </div>
                                <div className="flex items-center gap-2 mt-0.5 text-xs text-zinc-400 min-w-0">
                                  <span style={{ color: zincColor }} className="font-semibold shrink-0">
                                    Zinc Nacional
                                  </span>
                                  <span className="text-zinc-600">·</span>
                                  <span className="truncate">
                                    Propuesta B v1.2 · 6 Escenas · 26 Tomas
                                  </span>
                                </div>
                              </div>
                            </div>

                            {/* Aplicación */}
                            <div className="flex items-center">
                              <span className="inline-flex w-[132px] items-center justify-center gap-1.5 rounded-xl bg-[#FFC557]/12 border border-[#FFC557]/35 px-3 py-1.5 text-[11px] font-bold text-[#FFE09A]">
                                <Layers className="w-3.5 h-3.5 text-[#FFC557]" />
                                Storyboard
                              </span>
                            </div>

                            {/* Estado / Revisiones (uniform single horizontal row) */}
                            <div className="flex items-center gap-1.5 text-[11px] whitespace-nowrap">
                              <span className="rounded-lg bg-emerald-500/15 border border-emerald-400/30 px-2 py-1 text-emerald-200 font-semibold">
                                ✓ {zincSbStats?.approved ?? 0}/26
                              </span>
                              {(zincSbStats?.changes ?? 0) > 0 && (
                                <span className="rounded-lg bg-[#FFC557]/15 border border-[#FFC557]/35 px-2 py-1 text-[#FFE09A] font-semibold">
                                  ✎ {zincSbStats?.changes}
                                </span>
                              )}
                              <span className="rounded-lg bg-sky-500/15 border border-sky-400/30 px-2 py-1 text-sky-200 font-semibold">
                                💬 {zincSbStats?.comments ?? 0}
                              </span>
                            </div>

                            {/* Acciones (uniform grid columns — every button aligned vertically!) */}
                            <div className="flex items-center justify-end gap-1.5 shrink-0">
                              <a
                                href="/storyboard/zinc-nacional-75"
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex w-[132px] items-center justify-center gap-1.5 rounded-xl bg-[#FF6F57] hover:bg-[#ff826d] text-white font-semibold px-3 py-2 text-xs shadow-sm transition whitespace-nowrap"
                              >
                                <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                                <span>Abrir</span>
                              </a>
                              <button
                                type="button"
                                onClick={() =>
                                  copyLink('/storyboard/zinc-nacional-75', 'Enlace del Storyboard 75 Años')
                                }
                                title="Copiar enlace cliente"
                                className="flex h-8 w-8 items-center justify-center rounded-xl bg-white/[0.06] hover:bg-white/15 border border-white/10 text-zinc-200 hover:text-[#FFC557] transition cursor-pointer shrink-0"
                              >
                                <Link2 className="w-3.5 h-3.5" />
                              </button>
                              <span className="hidden md:block h-8 w-8 shrink-0" aria-hidden="true" />
                              <button
                                type="button"
                                onClick={handleResetZincStoryboard}
                                className="flex h-8 w-8 items-center justify-center rounded-xl bg-white/[0.04] hover:bg-rose-500/20 border border-white/10 hover:border-rose-400/40 text-zinc-400 hover:text-rose-200 transition cursor-pointer shrink-0"
                                title="Reiniciar pruebas (limpia aprobaciones y comentarios; conserva notas de editor)"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>

                            {/* Hover Detail Tooltip */}
                            <div
                              style={{ borderTopColor: zincColor }}
                              className="pointer-events-none hidden lg:block absolute left-14 -top-2 -translate-y-full z-40 w-84 rounded-xl border border-white/15 border-t-2 bg-[#0C0F1E]/98 p-3.5 text-xs text-zinc-200 shadow-2xl backdrop-blur-xl opacity-0 scale-95 transition duration-150 group-hover:opacity-100 group-hover:scale-100"
                            >
                              <div className="font-bold text-white mb-1">
                                Zinc Nacional · Storyboard 75 Años
                              </div>
                              <p className="text-[11px] text-zinc-300 leading-relaxed">
                                Propuesta B v1.2 Aprobada · 65% VO / 35% Equipo · 6 Escenas, 26 Tomas, guía de rodaje y PDFs horizontales.
                              </p>
                            </div>
                          </div>
                        );
                      })()}

                      {projects.map((proj) => {
                        const rowColor = resolveClientColor(proj.client_name, proj.client_color);
                        const logoUrl = getClientLogoUrl(proj.client_name);
                        const isEditingThis = editingProjectId === proj.id;
                        const revCount = proj.asset_count ?? 0;
                        const isMultiAsset = revCount > 1;
                        const titlesList = proj.asset_titles || [];
                        return (
                          <div
                            key={proj.id}
                            onClick={() => {
                              if (!isEditingThis) loadProjectDetail(proj.id);
                            }}
                            style={{ borderLeft: `3px solid ${rowColor}` }}
                            className="group relative grid grid-cols-1 md:grid-cols-[minmax(0,1fr)_148px_210px_256px] items-center gap-3 md:gap-4 px-4 sm:px-5 py-4 min-h-[78px] bg-[#111524] hover:bg-[#171C30] transition cursor-pointer"
                          >
                            {/* Proyecto (real white client logo + inline click-to-edit Title!) */}
                            <div className="min-w-0 flex items-center gap-3.5">
                              <div className="flex h-10 w-16 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-black/30 px-2">
                                {logoUrl ? (
                                  /* eslint-disable-next-line @next/next/no-img-element */
                                  <img
                                    src={logoUrl}
                                    alt={proj.client_name || ''}
                                    className="max-h-5 max-w-full object-contain opacity-90"
                                  />
                                ) : (
                                  <span style={{ color: rowColor }} className="text-xs font-extrabold">
                                    {getClientMonogram(proj.client_name)}
                                  </span>
                                )}
                              </div>

                              <div className="min-w-0 flex-1">
                                {isEditingThis ? (
                                  <form
                                    onClick={(e) => e.stopPropagation()}
                                    onSubmit={(e) => {
                                      e.preventDefault();
                                      void saveProjectTitle(proj);
                                    }}
                                    className="flex flex-wrap items-center gap-1.5"
                                  >
                                    <input
                                      type="text"
                                      autoFocus
                                      value={editingProjectTitle}
                                      onChange={(e) => setEditingProjectTitle(e.target.value)}
                                      onKeyDown={(e) => {
                                        if (e.key === 'Escape') cancelEditingProjectTitle();
                                      }}
                                      className="min-w-[180px] flex-1 rounded-lg border border-[#FFC557]/70 bg-[#0B0E1B] px-2.5 py-1 text-sm font-semibold text-white focus:outline-none focus:ring-2 focus:ring-[#FFC557]/40"
                                    />
                                    <button
                                      type="submit"
                                      disabled={savingProjectTitle}
                                      className="inline-flex items-center gap-1 rounded-lg bg-[#FFC557] hover:bg-[#ffd175] px-2.5 py-1 text-xs font-bold text-[#111428] transition cursor-pointer disabled:opacity-50"
                                    >
                                      <Check className="w-3.5 h-3.5" />
                                      <span>Guardar</span>
                                    </button>
                                    <button
                                      type="button"
                                      onClick={cancelEditingProjectTitle}
                                      title="Cancelar (Esc)"
                                      className="rounded-lg border border-white/15 bg-white/5 p-1 text-zinc-300 hover:text-white cursor-pointer"
                                    >
                                      <X className="w-3.5 h-3.5" />
                                    </button>
                                  </form>
                                ) : (
                                  <>
                                    <div className="flex items-center gap-2 min-w-0">
                                      <button
                                        type="button"
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          startEditingProjectTitle(proj);
                                        }}
                                        title="Clic para editar el título del proyecto"
                                        className="group/title inline-flex items-center gap-1.5 text-left text-[14.5px] font-bold text-white hover:text-[#FFE09A] transition cursor-text max-w-full min-w-0"
                                      >
                                        <span className="truncate">{proj.name}</span>
                                        <Pencil className="w-3 h-3 text-zinc-500 opacity-0 group-hover/title:opacity-100 group-hover:opacity-75 shrink-0 transition" />
                                      </button>
                                      {proj.has_password && (
                                        <span title="Protegido con contraseña NDA" className="text-amber-400 shrink-0">
                                          <Lock className="w-3.5 h-3.5" />
                                        </span>
                                      )}
                                    </div>
                                    <div className="flex items-center gap-2 mt-0.5 text-xs text-zinc-400 min-w-0">
                                      <span style={{ color: rowColor }} className="font-semibold shrink-0">
                                        {proj.client_name}
                                      </span>
                                      {proj.description && (
                                        <>
                                          <span className="text-zinc-600">·</span>
                                          <span className="truncate">{proj.description}</span>
                                        </>
                                      )}
                                    </div>
                                  </>
                                )}
                              </div>
                            </div>

                            {/* Aplicación */}
                            <div className="flex items-center">
                              <span className="inline-flex w-[132px] items-center justify-center gap-1.5 rounded-xl bg-[#FF6F57]/12 border border-[#FF6F57]/30 px-3 py-1.5 text-[11px] font-bold text-[#FFB8AB]">
                                <Film className="w-3.5 h-3.5 text-[#FF6F57]" />
                                Mango Review
                              </span>
                            </div>

                            {/* Estado / Revisiones (uniform single horizontal row) */}
                            <div className="flex items-center gap-1.5 text-[11px] whitespace-nowrap">
                              <span className="rounded-lg bg-white/[0.05] border border-white/10 px-2 py-1 font-medium text-zinc-200">
                                {revCount} {revCount === 1 ? 'revisión' : 'revisiones'}
                              </span>
                              <span className="inline-flex items-center gap-1 rounded-lg bg-amber-500/15 border border-amber-400/30 px-2 py-1 font-semibold text-amber-200">
                                <MessageSquare className="w-3 h-3" />
                                {proj.open_comments_count ?? 0}
                              </span>
                            </div>

                            {/* Acciones (exact vertical alignment with Storyboard row!) */}
                            <div
                              onClick={(e) => e.stopPropagation()}
                              className="flex items-center justify-end gap-1.5 shrink-0"
                            >
                              {isMultiAsset ? (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => loadProjectDetail(proj.id)}
                                    className="inline-flex w-[132px] items-center justify-center gap-1.5 rounded-xl bg-[#FF6F57] hover:bg-[#ff826d] text-white font-semibold px-3 py-2 text-xs shadow-sm transition cursor-pointer whitespace-nowrap"
                                  >
                                    <Folder className="w-3.5 h-3.5 shrink-0" />
                                    <span>Abrir proyecto</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      copyLink(`/p/${proj.share_token}`, 'Enlace del proyecto completo')
                                    }
                                    title="Copiar enlace del proyecto completo"
                                    className="flex h-8 w-8 items-center justify-center rounded-xl bg-white/[0.06] hover:bg-white/15 border border-white/10 text-zinc-200 hover:text-[#FFC557] transition cursor-pointer shrink-0"
                                  >
                                    <Link2 className="w-3.5 h-3.5" />
                                  </button>
                                  <span className="hidden md:block h-8 w-8 shrink-0" aria-hidden="true" />
                                </>
                              ) : proj.latest_asset_token ? (
                                <>
                                  <Link
                                    href={`/review/${proj.latest_asset_token}`}
                                    title={
                                      proj.latest_asset_title
                                        ? `Abrir visor directo: ${proj.latest_asset_title}`
                                        : 'Abrir visor directamente'
                                    }
                                    className="inline-flex w-[132px] items-center justify-center gap-1.5 rounded-xl bg-[#FF6F57] hover:bg-[#ff826d] text-white font-semibold px-3 py-2 text-xs shadow-sm transition whitespace-nowrap"
                                  >
                                    <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                                    <span>Abrir visor</span>
                                  </Link>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      copyLink(
                                        `/review/${proj.latest_asset_token}`,
                                        'Enlace para Cliente / Editor'
                                      )
                                    }
                                    title="Copiar enlace para Cliente / Editor"
                                    className="flex h-8 w-8 items-center justify-center rounded-xl bg-white/[0.06] hover:bg-white/15 border border-white/10 text-zinc-200 hover:text-[#FFC557] transition cursor-pointer shrink-0"
                                  >
                                    <Link2 className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => loadProjectDetail(proj.id)}
                                    title="Ver archivos y subir versiones"
                                    className="flex h-8 w-8 items-center justify-center rounded-xl bg-white/[0.05] hover:bg-white/12 border border-white/10 text-zinc-300 hover:text-white transition cursor-pointer shrink-0"
                                  >
                                    <Folder className="w-3.5 h-3.5" />
                                  </button>
                                </>
                              ) : (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => loadProjectDetail(proj.id)}
                                    className="inline-flex w-[132px] items-center justify-center gap-1.5 rounded-xl bg-white/10 hover:bg-white/18 border border-white/15 text-zinc-100 font-semibold px-3 py-2 text-xs transition cursor-pointer whitespace-nowrap"
                                  >
                                    <Upload className="w-3.5 h-3.5 text-[#FFC557] shrink-0" />
                                    <span>Subir video</span>
                                  </button>
                                  <span className="hidden md:block h-8 w-8 shrink-0" aria-hidden="true" />
                                  <span className="hidden md:block h-8 w-8 shrink-0" aria-hidden="true" />
                                </>
                              )}
                              <button
                                type="button"
                                onClick={() => handleDeleteProject(proj)}
                                title="Eliminar proyecto"
                                className="flex h-8 w-8 items-center justify-center rounded-xl bg-white/[0.04] hover:bg-rose-500/20 border border-white/10 hover:border-rose-400/40 text-zinc-400 hover:text-rose-300 transition cursor-pointer shrink-0"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>

                            {/* Hover Detail Tooltip listing ALL revisions accurately! */}
                            {!isEditingThis && (
                              <div
                                style={{ borderTopColor: rowColor }}
                                className="pointer-events-none hidden lg:block absolute left-14 -top-2 -translate-y-full z-40 w-84 rounded-xl border border-white/15 border-t-2 bg-[#0C0F1E]/98 p-3.5 text-xs text-zinc-200 shadow-2xl backdrop-blur-xl opacity-0 scale-95 transition duration-150 group-hover:opacity-100 group-hover:scale-100"
                              >
                                <div className="flex items-center justify-between gap-2 mb-1.5">
                                  <span className="font-bold text-white truncate">{proj.name}</span>
                                  <span
                                    style={{ color: rowColor }}
                                    className="text-[10.5px] font-bold shrink-0"
                                  >
                                    {proj.client_name}
                                  </span>
                                </div>
                                <div className="space-y-1 pt-1.5 border-t border-white/10 text-[11px]">
                                  <div className="flex items-center justify-between text-zinc-400 mb-1">
                                    <span className="font-semibold text-zinc-200">
                                      {revCount} {revCount === 1 ? 'revisión' : 'revisiones'} dentro
                                    </span>
                                    <span className="font-mono text-amber-300">
                                      {proj.open_comments_count ?? 0} abiertas
                                    </span>
                                  </div>
                                  {titlesList.slice(0, 5).map((t, i) => (
                                    <div key={i} className="truncate text-zinc-300">
                                      • {t}
                                    </div>
                                  ))}
                                  {titlesList.length > 5 && (
                                    <div className="text-zinc-500 italic">
                                      + {titlesList.length - 5} más…
                                    </div>
                                  )}
                                  {titlesList.length === 0 && (
                                    <div className="text-zinc-500 italic">Sin archivos cargados aún.</div>
                                  )}
                                </div>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              );
            })()}
          </div>
        ) : (
          /* SELECTED PROJECT DETAIL */
          <div key={`proj-${selectedProject.id}`} className="animate-mango-tab flex-1 p-4 sm:p-8 max-w-6xl w-full mx-auto">
            <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
              <div>
                <div className="flex items-center gap-2 text-sm text-zinc-400 mb-1">
                  <button
                    onClick={() => setSelectedProject(null)}
                    className="hover:text-amber-400 transition cursor-pointer"
                  >
                    ← Volver a proyectos
                  </button>
                  <span>/</span>
                  <span className="flex items-center gap-1.5 text-zinc-300">
                    <span
                      className="w-2.5 h-2.5 rounded-full"
                      style={{
                        backgroundColor: resolveClientColor(
                          selectedProject.client_name,
                          selectedProject.client_color
                        ),
                      }}
                    />
                    {selectedProject.client_name}
                  </span>
                </div>
                {editingProjectId === selectedProject.id ? (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      void saveProjectTitle(selectedProject);
                    }}
                    className="flex flex-wrap items-center gap-2 mt-1"
                  >
                    <input
                      type="text"
                      autoFocus
                      value={editingProjectTitle}
                      onChange={(e) => setEditingProjectTitle(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Escape') cancelEditingProjectTitle();
                      }}
                      className="min-w-[240px] rounded-xl border border-[#FFC557]/75 bg-[#0C0F1E] px-3 py-1.5 text-xl font-bold text-white focus:outline-none focus:ring-2 focus:ring-[#FFC557]/40"
                    />
                    <button
                      type="submit"
                      disabled={savingProjectTitle}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#FFC557] hover:bg-[#ffd175] px-3.5 py-2 text-xs font-bold text-[#111428] transition cursor-pointer disabled:opacity-50"
                    >
                      <Check className="w-4 h-4" />
                      <span>Guardar</span>
                    </button>
                    <button
                      type="button"
                      onClick={cancelEditingProjectTitle}
                      className="rounded-xl border border-white/15 bg-white/5 p-2 text-zinc-300 hover:text-white cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </form>
                ) : (
                  <h1 className="text-2xl font-bold tracking-tight text-white flex flex-wrap items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => startEditingProjectTitle(selectedProject)}
                      title="Clic para editar el título del proyecto"
                      className="group/h1 inline-flex items-center gap-2 text-left hover:text-[#FFE09A] transition cursor-text"
                    >
                      <span>{selectedProject.name}</span>
                      <Pencil className="w-4 h-4 text-zinc-500 opacity-60 group-hover/h1:opacity-100 group-hover/h1:text-[#FFC557] transition" />
                    </button>
                    {selectedProject.has_password && (
                      <span className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-0.5 rounded-full bg-amber-500/15 text-amber-300 border border-amber-500/30">
                        <Lock className="w-3 h-3" /> NDA
                      </span>
                    )}
                  </h1>
                )}
                {selectedProject.description && (
                  <p className="text-sm text-zinc-400 mt-1">{selectedProject.description}</p>
                )}
              </div>

              <div className="flex items-center gap-2.5">
                <button
                  onClick={() => copyLink(`/p/${selectedProject.share_token}`, 'Enlace de carpeta')}
                  className="inline-flex items-center gap-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 px-4 py-2.5 text-sm font-medium text-zinc-200 transition cursor-pointer"
                >
                  <Link2 className="w-4 h-4 text-amber-400" /> Copiar enlace de proyecto
                </button>
                <button
                  onClick={() => fileInputRef.current?.click()}
                  disabled={uploadingAsset}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#FF6F57] hover:bg-[#ff826d] text-white font-semibold px-4 py-2.5 text-sm shadow-lg shadow-[#FF6F57]/20 transition cursor-pointer disabled:opacity-60"
                >
                  {uploadingAsset ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Upload className="w-4 h-4" />
                  )}
                  {uploadingAsset ? 'Subiendo...' : 'Subir Video / Imagen / PDF'}
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  multiple
                  accept="video/*,image/*,.pdf"
                  className="hidden"
                  onChange={(e) => {
                    const picked = e.target.files ? Array.from(e.target.files) : [];
                    e.target.value = '';
                    if (picked.length > 0) handleUploadFiles(picked);
                  }}
                />
              </div>
            </div>

            {/* LIVE UPLOAD PROGRESS CARD (only while uploading) */}
            {uploadingAsset && uploadProgress && (
              <div className="mb-5 rounded-2xl border border-[#FF6F57]/50 bg-[#1B1F3B] p-5 shadow-xl shadow-[#FF6F57]/10">
                <div className="flex items-center justify-between gap-4 mb-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-11 h-11 rounded-xl bg-[#2A2F56] border border-[#FF6F57]/35 flex items-center justify-center p-2 shrink-0">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src="/brand/emblem-7.svg" alt="MANGOAMARGO" className="w-full h-full object-contain animate-pulse" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-white truncate">
                        Subiendo {uploadProgress.filename}
                        {uploadProgress.totalFiles > 1
                          ? ` (${uploadProgress.fileIndex} de ${uploadProgress.totalFiles})`
                          : ''}
                      </div>
                      <div className="text-xs text-zinc-300 mt-0.5">
                        {uploadProgress.percent >= 99
                          ? 'Procesando y preparando reproductor...'
                          : `${formatBytes(uploadProgress.loaded)} de ${formatBytes(uploadProgress.total)}`}
                      </div>
                    </div>
                  </div>
                  <div className="text-2xl font-bold font-mono text-[#FFC557] tabular-nums shrink-0">
                    {uploadProgress.percent}%
                  </div>
                </div>
                <div className="w-full h-2.5 rounded-full bg-white/10 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[#FF6F57] to-[#FFC557] transition-all duration-200"
                    style={{ width: `${Math.max(4, uploadProgress.percent)}%` }}
                  />
                </div>
              </div>
            )}

            {/* ASSETS LIST FIRST (your videos/deliverables front & center — upload zone sits cleanly below or only when empty) */}
            {assets.length === 0 ? (
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragOver(true);
                }}
                onDragLeave={() => setDragOver(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragOver(false);
                  const dropped = e.dataTransfer.files ? Array.from(e.dataTransfer.files) : [];
                  if (dropped.length) handleUploadFiles(dropped);
                }}
                onClick={() => fileInputRef.current?.click()}
                className={`rounded-2xl border-2 border-dashed p-10 text-center transition cursor-pointer ${
                  dragOver
                    ? 'border-[#FF6F57] bg-[#FF6F57]/15'
                    : 'border-white/15 hover:border-[#FF6F57]/50 bg-[#1B1F3B]/55'
                }`}
              >
                <Upload className="w-8 h-8 text-[#FF6F57] mx-auto mb-2.5" />
                <p className="text-base font-medium text-zinc-100">
                  Arrastra aquí tu primer video (MP4/MOV), imagen o PDF
                </p>
                <p className="text-xs text-zinc-400 mt-1">
                  Se creará automáticamente la V1 con su enlace privado para revisión
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {assets.map((asset) => {
                  const latest = asset.latest_version;
                  const versionCount = asset.versions?.length ?? 1;
                  return (
                    <div
                      key={asset.id}
                      className="rounded-2xl bg-[#131620] border border-white/10 hover:border-white/20 p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4 transition"
                    >
                      <div className="flex items-center gap-4 min-w-0 flex-1">
                        <div className="w-12 h-12 rounded-xl bg-[#0B0D12] border border-white/10 flex items-center justify-center shrink-0">
                          <MediaIcon type={asset.media_type} />
                        </div>
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <Link
                              href={`/review/${asset.share_token}`}
                              className="text-base font-semibold text-white hover:text-amber-300 transition truncate"
                            >
                              {asset.title}
                            </Link>
                            <span className="text-xs font-semibold px-2.5 py-0.5 rounded bg-amber-500/15 text-amber-300">
                              {latest?.label || 'V1'}
                              {versionCount > 1 ? ` (${versionCount} vers.)` : ''}
                            </span>
                            <StatusBadge status={asset.status} />
                            {asset.has_password && (
                              <span
                                title="Protegido con contraseña"
                                className="inline-flex items-center gap-1 text-xs px-2 py-0.5 rounded bg-white/5 text-amber-300"
                              >
                                <Lock className="w-3.5 h-3.5" />
                              </span>
                            )}
                            {!asset.allow_download && (
                              <span
                                title="Descarga bloqueada (NDA)"
                                className="inline-flex items-center gap-1 text-xs px-2 py-0.5 rounded bg-rose-500/10 text-rose-300"
                              >
                                <Shield className="w-3.5 h-3.5" /> Sin descarga
                              </span>
                            )}
                          </div>
                          <div className="flex flex-wrap items-center gap-3 text-xs text-zinc-400 mt-1.5">
                            <span className="uppercase font-medium">{asset.media_type}</span>
                            {latest && <span>{formatBytes(latest.file_size)}</span>}
                            <span className="flex items-center gap-1 text-zinc-300">
                              <MessageSquare className="w-3.5 h-3.5 text-amber-400" />
                              {asset.open_comments_count ?? 0} abiertos / {asset.total_comments_count ?? 0} total
                            </span>
                            {asset.status_updated_by && (
                              <span>
                                · Estado por <strong className="text-zinc-200">{asset.status_updated_by}</strong>
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <Link
                          href={`/review/${asset.share_token}`}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-[#FF6F57] hover:bg-[#ff826d] text-white font-semibold px-4 py-2.5 text-sm transition"
                        >
                          <ExternalLink className="w-4 h-4" /> Abrir visor
                        </Link>
                        <button
                          onClick={() => copyLink(`/review/${asset.share_token}`, 'Enlace para Cliente / Editor')}
                          title="Copiar enlace para Cliente y Editor"
                          className="p-2.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-zinc-200 hover:text-[#FFC557] transition cursor-pointer"
                        >
                          <Link2 className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => {
                            setVersionModalAsset(asset);
                            setVersionFile(null);
                            setVersionNotes('');
                            setVersionProgress(null);
                          }}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 px-3.5 py-2.5 text-sm text-zinc-200 transition cursor-pointer"
                        >
                          <Plus className="w-4 h-4" /> V{(asset.versions?.length ?? 1) + 1}
                        </button>
                        <button
                          onClick={() => {
                            setSettingsAsset(asset);
                            setAssetTitleInput(asset.title);
                            setAssetAllowDl(asset.allow_download);
                            setAssetPwdInput('');
                            setAssetRemovePwd(false);
                          }}
                          title="Ajustes NDA y seguridad"
                          className="p-2.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-zinc-300 transition cursor-pointer"
                        >
                          <Settings className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handleDeleteAsset(asset)}
                          title="Eliminar archivo"
                          className="p-2.5 rounded-xl bg-white/5 hover:bg-rose-500/20 border border-white/10 text-zinc-400 hover:text-rose-300 transition cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  );
                })}

                {/* Compact subtle drop strip BELOW existing files (never dominates the screen) */}
                {!uploadingAsset && (
                  <div
                    onDragOver={(e) => {
                      e.preventDefault();
                      setDragOver(true);
                    }}
                    onDragLeave={() => setDragOver(false)}
                    onDrop={(e) => {
                      e.preventDefault();
                      setDragOver(false);
                      const dropped = e.dataTransfer.files ? Array.from(e.dataTransfer.files) : [];
                      if (dropped.length) handleUploadFiles(dropped);
                    }}
                    onClick={() => fileInputRef.current?.click()}
                    className={`mt-2 rounded-xl border border-dashed px-4 py-3 flex items-center justify-center gap-2 text-xs transition cursor-pointer ${
                      dragOver
                        ? 'border-[#FF6F57] bg-[#FF6F57]/15 text-white'
                        : 'border-white/12 hover:border-[#FF6F57]/45 bg-white/[0.02] text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    <Upload className="w-3.5 h-3.5 text-[#FF6F57]" />
                    <span>Arrastra más archivos aquí o haz clic para añadir otra entrega</span>
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </main>

      {/* MODAL: NEW CLIENT */}
      {showClientModal && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={handleCreateClient}
            className="w-full max-w-md rounded-2xl bg-[#151822] border border-white/10 p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-white">Nuevo Cliente</h2>
              <button type="button" onClick={() => setShowClientModal(false)} className="text-zinc-400 hover:text-white cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div>
              <label className="block text-sm text-zinc-300 mb-1.5">Nombre del cliente</label>
              <input
                required
                value={newClientName}
                onChange={(e) => setNewClientName(e.target.value)}
                placeholder="Ej. ESAB de México"
                className="w-full rounded-xl bg-[#0B0D12] border border-white/10 px-4 py-2.5 text-sm text-white focus:outline-none focus:border-amber-500"
              />
            </div>
            <div>
              <label className="block text-sm text-zinc-300 mb-1.5">Color identificador</label>
              <div className="flex gap-2">
                {CLIENT_COLORS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setNewClientColor(c)}
                    className={`w-7 h-7 rounded-full cursor-pointer transition ${
                      newClientColor === c ? 'ring-2 ring-white ring-offset-2 ring-offset-[#151822]' : ''
                    }`}
                    style={{ backgroundColor: c }}
                  />
                ))}
              </div>
            </div>
            <div>
              <label className="block text-sm text-zinc-300 mb-1.5">Notas (opcional)</label>
              <input
                value={newClientNotes}
                onChange={(e) => setNewClientNotes(e.target.value)}
                placeholder="Ej. NDA estricto, contacto principal..."
                className="w-full rounded-xl bg-[#0B0D12] border border-white/10 px-4 py-2.5 text-sm text-white focus:outline-none focus:border-amber-500"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowClientModal(false)}
                className="px-4 py-2.5 rounded-xl text-sm text-zinc-400 hover:text-white cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-black font-semibold text-sm cursor-pointer"
              >
                Crear Cliente
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL: NEW PROJECT */}
      {showProjectModal && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={handleCreateProject}
            className="w-full max-w-md rounded-2xl bg-[#1B1F3B] border border-white/15 p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-white">Nuevo Proyecto</h2>
              <button type="button" onClick={() => setShowProjectModal(false)} className="text-zinc-400 hover:text-white cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div>
              <label className="block text-sm font-medium text-zinc-200 mb-1.5">
                Cliente <span className="text-[#FF6F57]">*</span>
              </label>
              {clients.length === 0 ? (
                <div className="rounded-xl bg-rose-500/10 border border-rose-500/30 p-3 text-xs text-rose-200 flex items-center justify-between gap-2">
                  <span>{dbErrorBanner || 'No hay clientes disponibles todavía.'}</span>
                  <button
                    type="button"
                    onClick={() => {
                      setShowProjectModal(false);
                      setShowClientModal(true);
                    }}
                    className="px-2.5 py-1.5 rounded-lg bg-[#FF6F57] text-white font-semibold shrink-0 cursor-pointer"
                  >
                    + Cliente
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-1.5 max-h-40 overflow-y-auto rounded-xl bg-[#111428] border border-white/15 p-2">
                  {clients.map((c) => {
                    const isSelected = (newProjClientId || selectedClientId || clients[0]?.id) === c.id;
                    return (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => setNewProjClientId(c.id)}
                        className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-sm transition cursor-pointer ${
                          isSelected
                            ? 'bg-[#FF6F57]/20 border border-[#FF6F57] text-white font-semibold'
                            : 'text-zinc-300 hover:bg-white/5 border border-transparent'
                        }`}
                      >
                        <span className="flex items-center gap-2.5 truncate">
                          <span
                            className="w-2.5 h-2.5 rounded-full shrink-0"
                            style={{ backgroundColor: c.color }}
                          />
                          <span className="truncate">{c.name}</span>
                        </span>
                        {isSelected && <Check className="w-4 h-4 text-[#FFC557] shrink-0" />}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
            <div>
              <label className="block text-sm font-medium text-zinc-200 mb-1.5">
                Nombre del proyecto <span className="text-[#FF6F57]">*</span>
              </label>
              <input
                required
                value={newProjName}
                onChange={(e) => setNewProjName(e.target.value)}
                placeholder="Ej. Video Inducción Seguridad 2026"
                className="w-full rounded-xl bg-[#111428] border border-white/15 px-4 py-2.5 text-sm text-white focus:outline-none focus:border-[#FF6F57]"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-zinc-200 mb-1.5">
                Descripción <span className="text-[#FF6F57]">*</span>
              </label>
              <textarea
                required
                rows={2}
                value={newProjDesc}
                onChange={(e) => setNewProjDesc(e.target.value)}
                placeholder="Notas de entrega o alcance..."
                className="w-full rounded-xl bg-[#111428] border border-white/15 px-4 py-2.5 text-sm text-white focus:outline-none focus:border-[#FF6F57]"
              />
            </div>
            <div className="rounded-xl bg-[#111428] border border-white/10 p-4 space-y-3">
              <div className="text-sm font-medium text-[#FFC557] flex items-center gap-1.5">
                <Shield className="w-4 h-4" /> Seguridad NDA (Opcional)
              </div>
              <div>
                <label className="block text-xs text-zinc-400 mb-1">
                  Contraseña del enlace de carpeta (opcional — vacío = acceso abierto)
                </label>
                <input
                  type="text"
                  value={newProjPwd}
                  onChange={(e) => setNewProjPwd(e.target.value)}
                  placeholder="Ej. celestica2026"
                  className="w-full rounded-lg bg-[#1B1F3B] border border-white/15 px-3.5 py-2 text-sm text-white focus:outline-none focus:border-[#FF6F57]"
                />
              </div>
              <label className="flex items-center justify-between text-sm text-zinc-200 cursor-pointer">
                <span>Permitir descarga al cliente</span>
                <input
                  type="checkbox"
                  checked={newProjAllowDl}
                  onChange={(e) => setNewProjAllowDl(e.target.checked)}
                  className="accent-[#FF6F57] w-4 h-4"
                />
              </label>
            </div>
            {projectFormError && (
              <p className="text-xs text-rose-300 bg-rose-500/15 border border-rose-500/30 rounded-lg px-3 py-2">
                {projectFormError}
              </p>
            )}
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowProjectModal(false)}
                className="px-4 py-2.5 rounded-xl text-sm text-zinc-400 hover:text-white cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={clients.length === 0 || !newProjName.trim() || !newProjDesc.trim()}
                className="px-5 py-2.5 rounded-xl bg-[#FF6F57] hover:bg-[#ff826d] text-white font-semibold text-sm cursor-pointer disabled:opacity-40"
              >
                Crear Proyecto
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL: NEW VERSION (V2, V3...) WITH LIVE PROGRESS */}
      {versionModalAsset && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={handleUploadNewVersion}
            className="w-full max-w-md rounded-2xl bg-[#151822] border border-white/10 p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-white">
                Subir V{(versionModalAsset.versions?.length ?? 1) + 1} — {versionModalAsset.title}
              </h2>
              <button
                type="button"
                disabled={uploadingVersion}
                onClick={() => setVersionModalAsset(null)}
                className="text-zinc-400 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-sm text-zinc-400">
              Se mantendrá el mismo enlace para tu cliente, con historial separado de comentarios por versión.
            </p>
            <div>
              <label className="block text-sm text-zinc-300 mb-1.5">Archivo nueva versión</label>
              <input
                type="file"
                required
                disabled={uploadingVersion}
                accept={
                  versionModalAsset.media_type === 'video'
                    ? 'video/*'
                    : versionModalAsset.media_type === 'pdf'
                      ? '.pdf'
                      : 'image/*'
                }
                onChange={(e) => setVersionFile(e.target.files?.[0] || null)}
                className="w-full text-sm text-zinc-300 file:mr-3 file:py-2 file:px-3.5 file:rounded-lg file:border-0 file:bg-amber-500 file:text-black file:font-semibold file:cursor-pointer"
              />
            </div>
            <div>
              <label className="block text-sm text-zinc-300 mb-1.5">Notas de cambios (opcional)</label>
              <textarea
                rows={2}
                disabled={uploadingVersion}
                value={versionNotes}
                onChange={(e) => setVersionNotes(e.target.value)}
                placeholder="Ej. Se ajustó locución del segundo 18 y se cambió el logo final"
                className="w-full rounded-xl bg-[#0B0D12] border border-white/10 px-4 py-2.5 text-sm text-white focus:outline-none focus:border-amber-500"
              />
            </div>

            {uploadingVersion && versionProgress && (
              <div className="rounded-xl bg-[#0B0D12] border border-amber-500/30 p-3.5 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-zinc-300 truncate flex items-center gap-2">
                    <Loader2 className="w-3.5 h-3.5 text-amber-400 animate-spin" />
                    {versionProgress.percent >= 99 ? 'Procesando versión...' : 'Subiendo archivo...'}
                  </span>
                  <span className="font-mono font-bold text-amber-400">{versionProgress.percent}%</span>
                </div>
                <div className="w-full h-2 rounded-full bg-white/10 overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-amber-500 to-orange-400 transition-all duration-200"
                    style={{ width: `${Math.max(4, versionProgress.percent)}%` }}
                  />
                </div>
              </div>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={uploadingVersion}
                onClick={() => setVersionModalAsset(null)}
                className="px-4 py-2.5 rounded-xl text-sm text-zinc-400 hover:text-white cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={uploadingVersion || !versionFile}
                className="px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-black font-semibold text-sm cursor-pointer disabled:opacity-50"
              >
                {uploadingVersion
                  ? `Subiendo ${versionProgress?.percent ?? 0}%...`
                  : `Subir V${(versionModalAsset.versions?.length ?? 1) + 1}`}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL: ASSET NDA & SETTINGS */}
      {settingsAsset && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveAssetSettings}
            className="w-full max-w-md rounded-2xl bg-[#151822] border border-white/10 p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-white flex items-center gap-2">
                <Shield className="w-5 h-5 text-amber-400" /> Ajustes y Seguridad NDA
              </h2>
              <button type="button" onClick={() => setSettingsAsset(null)} className="text-zinc-400 hover:text-white cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div>
              <label className="block text-sm text-zinc-300 mb-1.5">Título del archivo</label>
              <input
                required
                value={assetTitleInput}
                onChange={(e) => setAssetTitleInput(e.target.value)}
                className="w-full rounded-xl bg-[#0B0D12] border border-white/10 px-4 py-2.5 text-sm text-white focus:outline-none focus:border-amber-500"
              />
            </div>

            <div className="rounded-xl bg-[#0B0D12] border border-white/10 p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-zinc-200 flex items-center gap-1.5">
                  {settingsAsset.has_password ? (
                    <Lock className="w-4 h-4 text-amber-400" />
                  ) : (
                    <Unlock className="w-4 h-4 text-zinc-500" />
                  )}
                  Contraseña del enlace
                </span>
                <span className="text-xs text-zinc-400">
                  {settingsAsset.has_password ? 'Activa' : 'Sin contraseña'}
                </span>
              </div>
              <input
                type="text"
                value={assetPwdInput}
                onChange={(e) => {
                  setAssetPwdInput(e.target.value);
                  setAssetRemovePwd(false);
                }}
                placeholder={
                  settingsAsset.has_password
                    ? 'Escribir nueva contraseña para cambiarla'
                    : 'Asignar contraseña opcional (ej. celestica26)'
                }
                className="w-full rounded-lg bg-[#151822] border border-white/10 px-3.5 py-2 text-sm text-white focus:outline-none focus:border-amber-500"
              />
              {settingsAsset.has_password && (
                <label className="flex items-center gap-2 text-sm text-rose-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={assetRemovePwd}
                    onChange={(e) => setAssetRemovePwd(e.target.checked)}
                    className="accent-rose-500"
                  />
                  Quitar contraseña de este enlace
                </label>
              )}
            </div>

            <label className="flex items-center justify-between rounded-xl bg-[#0B0D12] border border-white/10 p-4 text-sm text-zinc-200 cursor-pointer">
              <span className="flex items-center gap-2">
                <Download className="w-4 h-4 text-zinc-400" />
                Permitir al cliente descargar este archivo
              </span>
              <input
                type="checkbox"
                checked={assetAllowDl}
                onChange={(e) => setAssetAllowDl(e.target.checked)}
                className="accent-amber-500 w-4 h-4"
              />
            </label>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setSettingsAsset(null)}
                className="px-4 py-2.5 rounded-xl text-sm text-zinc-400 hover:text-white cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-black font-semibold text-sm cursor-pointer"
              >
                Guardar cambios
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL: CLOUD & GOOGLE DRIVE SETUP */}
      {showCloudModal && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-lg rounded-2xl bg-[#151822] border border-white/10 p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-white flex items-center gap-2">
                <Cloud className="w-5 h-5 text-amber-400" /> Almacenamiento, Google Drive y Vercel
              </h2>
              <button onClick={() => setShowCloudModal(false)} className="text-zinc-400 hover:text-white cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3 text-sm text-zinc-300">
              <div className="rounded-xl bg-[#0B0D12] border border-white/10 p-4">
                <div className="font-semibold text-white mb-1">1. Modo actual: Local en tu PC</div>
                <p className="text-zinc-400 text-xs leading-relaxed">
                  Los videos, imágenes, PDFs y adjuntos se guardan en <code className="text-amber-300">.data/uploads/</code> con streaming instantáneo para probar sin gastar nada.
                </p>
              </div>
              <div className="rounded-xl bg-[#0B0D12] border border-white/10 p-4">
                <div className="font-semibold text-white mb-1 flex items-center justify-between">
                  <span>2. Adjuntos directo a tu Google Drive</span>
                  <span
                    className={`px-2 py-0.5 rounded-full text-xs ${
                      storageStatus?.gdrive_configured
                        ? 'bg-emerald-500/20 text-emerald-300'
                        : 'bg-amber-500/15 text-amber-300'
                    }`}
                  >
                    {storageStatus?.gdrive_configured ? 'Conectado' : 'Listo para activar'}
                  </span>
                </div>
                <p className="text-zinc-400 text-xs leading-relaxed">
                  Cada foto, logo, PDF o video que adjunte un cliente en un comentario puede subirse automáticamente a{' '}
                  <span className="text-zinc-200">MANGO REVIEW - Adjuntos / Cliente / Proyecto</span> activando{' '}
                  <code className="text-amber-300">ATTACHMENTS_STORAGE_DRIVER=gdrive</code>.
                </p>
              </div>
              <div className="rounded-xl bg-[#0B0D12] border border-white/10 p-4">
                <div className="font-semibold text-white mb-1">3. Privacidad entre clientes</div>
                <p className="text-zinc-400 text-xs leading-relaxed">
                  Tus clientes <strong>nunca</strong> tienen acceso a este panel ni ven a otros clientes. Solo pueden abrir el enlace específico (<code className="text-amber-300">/review/...</code> o <code className="text-amber-300">/p/...</code>) que les compartas.
                </p>
              </div>
            </div>

            <div className="flex justify-end">
              <button
                onClick={() => setShowCloudModal(false)}
                className="px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-black font-semibold text-sm cursor-pointer"
              >
                Entendido
              </button>
            </div>
          </div>
        </div>
      )}

      {/* TOAST */}
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 flex items-center gap-2 rounded-xl bg-zinc-900 border border-amber-500/40 px-4 py-3 text-sm font-medium text-white shadow-2xl">
          <Check className="w-4 h-4 text-amber-400" />
          {toast}
        </div>
      )}
    </div>
  );
}
