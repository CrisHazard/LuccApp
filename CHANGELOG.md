# Historial de Cambios — LuccApp

Todos los cambios relevantes de **LuccApp** se documentan en este archivo en orden cronológico inverso.

---

## [v1.9.1] — 2026-12-22
### Corregido
- **Descarga y guardado de fotos en iPhone PWA / Safari y navegadores:** el botón del visor de fotos (usado en *Vacunas*, *Citas Médicas*, *Crecimiento* y *Recuerdos*) ahora convierte la imagen Base64 a un `Blob`/`File` real de forma síncrona. En iOS abre la hoja nativa con **"Guardar imagen"** directo en la galería de Fotos (resolviendo el bloqueo de Safari a enlaces `data:` en modo PWA), y en PC/Android ejecuta una descarga directa mediante `Blob URL`.

---

## [v1.9.0] — 2026-12-21
### Añadido
- **Hero Stage ilustrado Día y Noche** en la pantalla principal (*Inicio*) con escenas personalizadas de bebé y gatitos (`icons/hero-day.jpg` y `icons/hero-night.jpg`, ~59 KB c/u) que alternan automáticamente según el tema activo.
- **Controles de vidrio flotantes** sobre el cielo del Hero (perfil/edad, estado de sincronización, acceso directo a notificaciones, alternador de tema y cierre de sesión).
- **5 corazones de progreso diario** (2 fórmulas + 3 gotitas: Acevit, Zinc, Hierro) y **contador de racha (`🔥`)** de días seguidos con rutina completa, con salto en un toque a la vista de *Tomas*.
- **Barra de navegación inferior flotante en píldora** con vidrio esmerilado y selector superior redondeado en *Inicio* (manteniendo *📅 Citas* como vista por defecto).

### Cambiado
- **Modo oscuro Azul Medianoche Pastel:** actualización de paleta nocturna (`#0D1526` fondo / `#152238` tarjetas / bordes sutiles en celeste translúcido) para mayor calidez, profundidad y coherencia con la identidad pastel celeste de LuccApp.
- Encabezado compacto preservado en las pestañas clínicas (*Crecimiento, Vacunas, Evolución y Recuerdos*) para mantener los datos despejados.
- Versión de caché PWA actualizada a `luccapp-v1.9.0` incluyendo las ilustraciones del Hero en el App Shell offline.

---

## [v1.8.1] — 2026-12-17
### Cambiado
- Activación de clave pública VAPID de Firebase Cloud Messaging (FCM) en configuración de producción y actualización de versión de caché PWA (`luccapp-v1.8.1`).

---

## [v1.8.0] — 2026-12-17
### Añadido
- **Check diario de Tomas y Gotitas** integrado en la pestaña *Inicio* (`🍼 Tomas | 📅 Citas | 🌡️ Salud`):
  - Meta diaria configurable de fórmulas (por defecto 2×120 ml) con registro en 1 toque y registro libre de leche materna sin ml obligatorios.
  - Checklist diario de suplementos (**Acevit ACD, Zinc, Hierro**) sincronizable desde cada toma o de forma independiente.
  - Cronología diaria, navegación por fecha y resumen visual de los últimos 7 días.
  - Banner persistente de pendientes y contador **App Badge** (`navigator.setAppBadge`) en el ícono de la PWA.
- **Sistema de Notificaciones Push Reales ($0/mes):**
  - Registro de tokens FCM desde el cliente y recepción nativa en `sw.js` (`push`, `notificationclick` con salto directo a `#tomas` y actualización de badge en segundo plano).
  - Worker serverless sin dependencias en `cloudflare-worker/worker.js` (Cron `*/15 * * * *`) con firma RS256 mediante Web Crypto API, consulta vía Firestore REST y envío por FCM HTTP v1.
  - Reglas inteligentes: aviso por intervalo configurable (3 horas), repetición suave, horario silencioso nocturno (`00:00–08:00`) y resumen de cierre diario (`21:00`).

---

## [v1.7.1] — 2026-12-16
### Cambiado
- Unificación estética de marcadores en el modo comparativo de gráficos OMS: la serie de **Edad Cronológica** utiliza marcadores circulares naranjos para mayor armonía visual junto a los círculos de **Edad Corregida**.

---

## [v1.7.0] — 2026-12-16
### Añadido
- **Modo "Comparar" en Evolución OMS:** visualización simultánea de puntos por *Edad Corregida* vs. *Edad Cronológica* en las curvas de Peso, Estatura y Perímetro Cefálico.
- **Resumen porcentual (`%`) de crecimiento** respecto al control anterior (peso, estatura y perímetro cefálico).
- **Exportación de Informe Comparativo de Evolución en PDF:** genera un documento limpio con gráficos renderizados en alta resolución sobre lienzo claro y tabla comparativa con variaciones porcentuales.

---

## [v1.6.3] — 2026-12-16
### Corregido
- Margen superior móvil adicional en `.app-header` para posicionar el encabezado 100% por debajo del degradado/difuminado de la barra de estado de iOS Safari.

---

## [v1.6.2] — 2026-12-16
### Corregido
- Renderizado nítido del encabezado en iOS eliminando `backdrop-blur` problemático y optimizando etiquetas compactas en móvil.
- Contraste de píldoras de la Ficha Rápida de Emergencia en modo oscuro (`bg-white/85`).
- Exclusión explícita de `.git/**` y `.firebase/**` en `firebase.json` para garantizar despliegues limpios en Firebase Hosting.

---

## [v1.6.1] — 2026-12-14
### Añadido (Lanzamiento base en repositorio)
- PWA completa mobile-first con estética pastel y alternancia de **tema claro / oscuro** por dispositivo.
- **Autenticación con Google** + sincronización en tiempo real en **Cloud Firestore** restringida por correos autorizados + **Modo Prueba Local**.
- **Perfil del bebé** con cálculo de **edad cronológica y edad corregida** (prematuridad con cálculo bidireccional semanas+días ↔ FPP) y **Ficha Rápida de Emergencia** con llamadas `tel:`.
- **Citas Médicas** con diferenciación de paciente (*Mi Lucca* / *Mi Chechi*), cuenta regresiva, checklist editable, fotos adjuntas y exportación `.ics` con alarma 24h antes (`VALARM`).
- **Bitácora de Fiebre, Medicamentos y Síntomas** con cálculo de próxima dosis.
- **Crecimiento y Fotos** con compresión Canvas client-side, búsqueda y filtros.
- **Calendario de Vacunas** con estados, esquema sugerido, alertas y `.ics`.
- **Evolución OMS (0–24 meses)**, compartir por Web Share API, exportación a **PDF del Historial Médico Completo** y respaldo **JSON**.
- **Álbum "Recuerdos"** paginado en lotes de 12 fotos.
