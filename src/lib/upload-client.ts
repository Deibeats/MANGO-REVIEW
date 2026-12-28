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
