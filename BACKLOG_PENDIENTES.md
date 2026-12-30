# Backlog de Ideas y Pendientes — Plataforma MANGOAMARGO

> Documento vivo donde se registran ideas, ajustes futuros y pendientes acordados con David Blanco para no perder ningún detalle entre sesiones.
> **Última actualización:** 2026-12-30

---

## 1. Mango Review (`app.mangoamargo.mx/r/*` y Studio)

- [ ] **Respuestas / comentarios rápidos predeterminados al redactar notas:** Chips de un clic en el compositor de comentarios para frases frecuentes (*"Buscar otra toma"*, *"Buscar otro ángulo"*, *"Cambiar momento del clip"*, *"Ajustar volumen / voz"*, *"Revisar ortografía / texto"*, etc.), con opción de seguir escribiendo encima.
- [ ] **Activar envío de correos automáticos (`RESEND_API_KEY`):** El código (`src/lib/notify-email.ts`) ya está desplegado en producción. Pendiente que David agregue `RESEND_API_KEY` (Secret, Production) en Vercel + Redeploy cuando quiera recibir avisos en `david.blanco@mangoamargo.mx` cada vez que un cliente o editor haga un cambio.
- [ ] **Notificaciones Push (Chrome escritorio + Celular) para cambios externos:** Evaluado — viable con Web Push nativo (`VAPID` + Service Worker + PWA, \$0/mes) o vía Telegram/ntfy.sh; pendiente confirmar si David quiere implementarlo.

---

## 2. Storyboard & Catálogo Visual (`Zinc Nacional 75 Años`)

- [x] **Bloque de 5 mejoras al Editor de Multitoma y Recreación IA** *(completado y publicado en `main`)*:
  1. Editor de Multitoma a ~97% de pantalla con columna izquierda adaptable `1/3` (tope `465 px`) y `2/3` para el Catálogo derecho con miniaturas más grandes.
  2. Vista previa del carrusel en tomas de 3 planos (`T02, T06, T08, T16, T18, T20, T21`) compactada para caber sin scroll vertical.
  3. Botón `Requiere ajuste` compacto + aviso pop-up toast ("Avisaremos al equipo de MANGOAMARGO...").
  4. Líneas de guion más grandes por plano dentro del Editor de Multitoma; al pasar el cursor por la franja de cada línea, atenúa el resto de planos dentro de la columna de edición, ilumina el plano correspondiente y muestra `Recrear este plano con IA`.
  5. Sección persistente **`Recreaciones IA`** del lado del Catálogo (guardada en Supabase/R2 como referencia reutilizable, arrastrable y eliminable).
- [ ] **Impresión / PDF de Storyboards multipágina:** Revisar hojas en blanco que aparecían entre escenas (Escena 1 / Escena 2) y afinar estilo minimalista "amigable para impresión" evitando bloques grandes de color sólido.
- [ ] **Switch de Storyboard dibujado / animado (futuro):** Evaluar si se retoma más adelante como vista alternativa en escenas/tomas.

---

## 3. Hub de Clientes & Expansión

- [ ] **Sumar más clientes al hub de catálogos/storyboards:** Calidra, Celestica, The Home Depot México y futuras cuentas recurrentes.
- [ ] **Editor de video de escritorio con IA (proyecto aparte):** Continuar en conversación dedicada usando el handoff temporal generado previamente.
