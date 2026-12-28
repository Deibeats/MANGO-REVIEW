export interface UploadProgressInfo {
  percent: number;
  loaded: number;
  total: number;
  filename: string;
}

/**
 * Uploads FormData via XMLHttpRequest to provide smooth real-time upload percentage (0-100%).
 */
export function uploadFormDataWithProgress<T = unknown>(
  url: string,
  formData: FormData,
  filename: string,
  onProgress?: (info: UploadProgressInfo) => void
): Promise<{ ok: boolean; status: number; data: T }> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', url, true);

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && onProgress) {
        const percent = Math.min(99, Math.round((event.loaded / event.total) * 100));
        onProgress({
          percent,
          loaded: event.loaded,
          total: event.total,
          filename,
        });
      }
    };

    xhr.onload = () => {
      if (onProgress) {
        onProgress({ percent: 100, loaded: 1, total: 1, filename });
      }
      let parsed: unknown = {};
      try {
        parsed = JSON.parse(xhr.responseText || '{}');
      } catch {
        parsed = {};
      }
      resolve({
        ok: xhr.status >= 200 && xhr.status < 300,
        status: xhr.status,
        data: parsed as T,
      });
    };

    xhr.onerror = () => {
      reject(new Error('Error de red al subir el archivo'));
    };

    xhr.send(formData);
  });
}

/**
 * Uploads a raw File directly to a Cloudflare R2 Presigned PUT URL with live 0-100% progress.
 */
export function putFileToPresignedUrl(
  uploadUrl: string,
  file: File,
  onProgress?: (info: UploadProgressInfo) => void
): Promise<boolean> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('PUT', uploadUrl, true);
    xhr.setRequestHeader('Content-Type', file.type || 'application/octet-stream');

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && onProgress) {
        const percent = Math.min(99, Math.round((event.loaded / event.total) * 100));
        onProgress({
          percent,
          loaded: event.loaded,
          total: event.total,
          filename: file.name,
        });
      }
    };

    xhr.onload = () => {
      if (onProgress) {
        onProgress({ percent: 100, loaded: file.size, total: file.size, filename: file.name });
      }
      resolve(xhr.status >= 200 && xhr.status < 300);
    };

    xhr.onerror = () => reject(new Error('Error de red subiendo a Cloudflare R2 (verifica CORS del bucket)'));
    xhr.send(file);
  });
}

export interface DirectPresignResponse {
  direct: boolean;
  storageDriver?: 'r2';
  uploadUrl?: string;
  storageKey?: string;
  publicUrl?: string;
}

/**
 * Smart uploader: asks server if direct Cloudflare R2 presigned upload is active.
 * If active (Vercel production), uploads multi-GB files directly to R2 bypassing Vercel's 4.5MB limit.
 * Otherwise falls back seamlessly to local multipart upload.
 */
export async function smartUploadReviewFile<T = unknown>(input: {
  file: File;
  kind: 'media' | 'attachments';
  subdir: string;
  registerUrl: string;
  registerJsonBody: Record<string, unknown>;
  fallbackFormData: FormData;
  onProgress?: (info: UploadProgressInfo) => void;
}): Promise<{ ok: boolean; data: T }> {
  const presignRes = await fetch('/api/uploads/presign', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      kind: input.kind,
      filename: input.file.name,
      contentType: input.file.type || 'application/octet-stream',
      subdir: input.subdir,
    }),
  });

  if (presignRes.ok) {
    const presign = (await presignRes.json()) as DirectPresignResponse;
    if (presign.direct && presign.uploadUrl && presign.storageKey) {
      const putOk = await putFileToPresignedUrl(presign.uploadUrl, input.file, input.onProgress);
      if (!putOk) {
        return { ok: false, data: { error: 'Error subiendo el archivo a Cloudflare R2' } as T };
      }

      const regRes = await fetch(input.registerUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...input.registerJsonBody,
          original_filename: input.file.name,
          mime_type: input.file.type || 'application/octet-stream',
          file_size: input.file.size,
          storage_driver: 'r2',
          storage_key: presign.storageKey,
        }),
      });
      const regData = (await regRes.json().catch(() => ({}))) as T;
      return { ok: regRes.ok, data: regData };
    }
  }

  const localRes = await uploadFormDataWithProgress<T>(
    input.registerUrl,
    input.fallbackFormData,
    input.file.name,
    input.onProgress
  );
  return { ok: localRes.ok, data: localRes.data };
}
