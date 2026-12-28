'use client';

import React, { useEffect, useRef, useState } from 'react';

interface PdfPageCanvasProps {
  url: string;
  pageNumber: number;
  zoom: number;
  onLoaded?: (totalPages: number) => void;
}

export default function PdfPageCanvas({ url, pageNumber, zoom, onLoaded }: PdfPageCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const pdfDocRef = useRef<any>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);

    async function loadPdf() {
      try {
        const pdfjs = await import('pdfjs-dist');
        pdfjs.GlobalWorkerOptions.workerSrc = '/pdf.worker.min.mjs';
        const loadingTask = pdfjs.getDocument(url);
        const doc = await loadingTask.promise;
        if (cancelled) {
          doc.destroy();
          return;
        }
        pdfDocRef.current = doc;
        onLoaded?.(doc.numPages);
        setLoading(false);
      } catch (err) {
        if (!cancelled) {
          console.error('PDF load error:', err);
          setError('No se pudo cargar el documento PDF.');
          setLoading(false);
        }
      }
    }

    loadPdf();
    return () => {
      cancelled = true;
      if (pdfDocRef.current) {
        pdfDocRef.current.destroy?.();
        pdfDocRef.current = null;
      }
    };
  }, [url, onLoaded]);

  useEffect(() => {
    let cancelled = false;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    let renderTask: any = null;

    async function renderPage() {
      const doc = pdfDocRef.current;
      const canvas = canvasRef.current;
      if (!doc || !canvas || loading) return;

      const safePage = Math.max(1, Math.min(pageNumber, doc.numPages));
      const page = await doc.getPage(safePage);
      if (cancelled) return;

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const baseViewport = page.getViewport({ scale: 1.25 * zoom });
      const hiResViewport = page.getViewport({ scale: 1.25 * zoom * dpr });

      canvas.width = Math.floor(hiResViewport.width);
      canvas.height = Math.floor(hiResViewport.height);
      canvas.style.width = `${Math.floor(baseViewport.width)}px`;
      canvas.style.height = `${Math.floor(baseViewport.height)}px`;

      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      renderTask = page.render({
        canvasContext: ctx,
        viewport: hiResViewport,
      });

      try {
        await renderTask.promise;
      } catch {
        // Ignore cancelled render task
      }
    }

    renderPage();
    return () => {
      cancelled = true;
      renderTask?.cancel?.();
    };
  }, [pageNumber, zoom, loading]);

  if (error) {
    return (
      <div className="p-10 text-center text-sm text-rose-300 bg-[#131620] rounded-xl border border-rose-500/20">
        {error}
      </div>
    );
  }

  return (
    <div className="relative flex items-center justify-center bg-white rounded shadow-2xl overflow-hidden">
      {loading && (
        <div className="absolute inset-0 bg-[#131620] flex items-center justify-center text-xs text-zinc-400 z-10 min-w-[400px] min-h-[520px]">
          Renderizando PDF...
        </div>
      )}
      <canvas ref={canvasRef} className="block max-w-full h-auto" />
    </div>
  );
}
