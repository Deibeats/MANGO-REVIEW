# MANGO REVIEW — Plataforma de Revisión Audiovisual (MANGOAMARGO)

Alternativa ligera y propia a Filestage diseñada a la medida de **MANGOAMARGO**. Soporta **Video (MP4/MOV/WebM)**, **Imágenes (JPG/PNG/WebP)** y **PDFs multipágina** con:

- **Organización por Cliente → Proyecto → Archivo → Versiones (V1, V2, V3...)**
- **Acceso para clientes sin cuenta:** solo escriben su nombre una vez y comentan directo.
- **Reproductor pro con timecode SMPTE**, avance cuadro a cuadro (`←` / `→`), marcadores en línea de tiempo, pines espaciales (`x, y`) y **dibujo vectorial encima del frame** (lápiz libre, flecha, rectángulo, círculo).
- **Resolución de comentarios con check (`✓`):** no se borran, se mueven a la pestaña **Resueltos** conservando historial completo y botón de reabrir.
- **Adjuntos de referencia dentro de comentarios:** clientes pueden subir fotos, videos o logos (guardado local en pruebas y conector listo para **Google Drive** por carpeta de cliente/proyecto).
- **Seguridad NDA (ej. Celestica):** contraseña opcional por enlace y bloqueo de descargas.
- **Botón de estado para el cliente:** En revisión / Requiere cambios / Aprobado.
- **Exportación a Adobe Premiere Pro:** descarga directa de marcadores `.csv` (24/25/30/60 fps) y `.edl` (CMX 3600).

---

## 1. Arrancar en tu PC (modo local)

```powershell
npm run dev
```

Abre en tu navegador:
- **Panel de Estudio (Equipo MANGOAMARGO):** `http://localhost:3000/studio`
- **Contraseña local inicial:** `mango2026` (configurable en `.env.local` → `STUDIO_PASSWORD`).
- **Archivos guardados en local:** `.data/mango-review.sqlite` y `.data/uploads/`.

---

## 2. Guardar adjuntos de comentarios directo en tu Google Drive

El conector de Google Drive API v3 ya está incluido en `src/lib/storage.ts`. Cuando lo actives, cada foto, logo o video que adjunte un cliente en un comentario se subirá automáticamente a:

`Mi unidad / MANGO REVIEW - Adjuntos / <Cliente> / <Proyecto> / <archivo>`

### Variables de entorno (`.env.local` o Vercel):
```env
ATTACHMENTS_STORAGE_DRIVER=gdrive
GOOGLE_DRIVE_CLIENT_ID=tu_client_id
GOOGLE_DRIVE_CLIENT_SECRET=tu_client_secret
GOOGLE_DRIVE_REFRESH_TOKEN=tu_refresh_token
# Opcional: ID de una carpeta específica existente en tu Drive
GOOGLE_DRIVE_ROOT_FOLDER_ID=
```

---

## 3. Publicar en línea en `review.mangoamargo.mx` (Vercel)

1. Sube esta carpeta a un repositorio privado de GitHub.
2. En **Vercel**, importa el repositorio (plan Hobby gratuito).
3. En **Domains** de Vercel agrega `review.mangoamargo.mx` y apunta el registro `CNAME` en tu DNS de Squarespace/GoDaddy hacia `cname.vercel-dns.com`.
4. Para persistencia en la nube (Vercel es serverless):
   - **Base de datos:** Conecta **Supabase Postgres** (plan gratis) o **Turso (libSQL/SQLite)** (plan gratis, 100% compatible con SQLite).
   - **Videos grandes:** Conecta **Cloudflare R2** (10 GB gratis + $0 de tráfico/egress) con `MEDIA_STORAGE_DRIVER=r2`.
   - **Adjuntos de comentarios:** Activa las variables de **Google Drive** arriba para que caigan directo a tu Drive.
