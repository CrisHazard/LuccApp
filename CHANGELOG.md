# Historial de Cambios — LuccApp

Todos los cambios relevantes de **LuccApp** se documentan en este archivo en orden cronológico inverso, desde la primera versión funcional (`v1.0.0`) hasta la versión actual.

---

## [v1.15.0] — 2026-12-29
### Añadido
- **Consultor IA de Papillas (MINSAL Chile / OMS), Recetario Offline y Control de Congelador:**
  - Evolución de la sub-pestaña *Tomas* a **`🍽️ Comida`** con selector interno **`🍼 Leche y Gotas`** | **`🥣 Papillas IA`**.
  - **Endpoint autenticado `POST /papillas` en `cloudflare-worker/worker.js`:** verifica el Firebase ID Token (RS256 contra JWKS públicos de Google) y consulta a **Gemini** (`gemini-flash-lite-latest` con fallback automático) devolviendo 3 recetas estructuradas con reglas estrictas pediátricas (< 12 meses: sin miel, sal ni azúcar; aceite crudo al servir) y guía real de **Batch Cooking / congelación** en porciones pequeñas.
  - **Mi Recetario y Congelador (100% Offline-First en Firestore `recipes`):** guarda recetas sugeridas por la IA o recetas propias del pediatra, controla porciones congeladas (`❄️ Cociné lote`, `-1 servida`, fecha y alerta a los ≥25 días) y registra la reacción de Lucca (`😍 Le encantó`, `😐 Normal`, `🙅 No gustó`).
  - **Checklist de Alimentos Probados (`meta/solidsProfile`):** registro sincronizado de los alimentos ya tolerados por Lucca que se envía automáticamente como contexto al consultor IA.
  - Recetas y alimentos probados incluidos automáticamente en el respaldo JSON.
- Caché offline PWA actualizada a `luccapp-v1.15.0`.

---

## [v1.14.1] — 2026-12-29
### Corregido
- **Visibilidad de avisos flotantes (*toasts*) en iOS Safari / PWA:** se añadió margen superior seguro (`.toast-stack` con `top: max(3.6rem, calc(var(--safe-top) + 1.15rem))`) para que las notificaciones flotantes (como *"✓ Todos tus cambios offline se sincronizaron con la nube"*) aparezcan 100% nítidas por debajo de la barra de estado y el difuminado superior de iPhone.

---

## [v1.14.0] — 2026-12-29
### Añadido
- **Arquitectura Offline-First real (funciona en Modo Avión y con señal rural débil / *Lie-Fi*):**
  - **Indicador real de sincronización (`metadata.hasPendingWrites`):** muestra 🟢 *Sincronizado*, 🟡 *Pendiente* (con pulso y banner informativo de cambios guardados en el celular esperando cobertura) u 🟠 *Sin señal*, más notificación automática cuando todos los cambios offline terminan de subir a la nube.
  - **Escrituras atómicas anti-colisiones (`arrayUnion`):** nuevas tomas, pañales y gotitas se fusionan atómicamente en Firestore para que si mamá y papá registran datos sin señal el mismo día, no se sobrescriban al reconectarse.
  - **Salvavidas de arranque (3.5 s):** evita quedar atrapado en *"Preparando el historial de tu bebé…"* si la red móvil tarda demasiado.

### Corregido
- **Bloqueo en arranque sin señal / señal rural débil:** `onAuthStateChanged` ahora se registra primero (resolviendo desde caché local de IndexedDB al instante) y `getRedirectResult(auth)` corre en segundo plano solo cuando hay red.
- **Timeouts en Service Worker (`sw.js`, `luccapp-v1.14.0`):** `Network-First` ahora aplica un límite de **2.5 segundos** antes de servir la app desde caché, usa **Cache-First** para imágenes/CDNs y pre-cachea Tailwind, Chart.js, jsPDF y los SDKs de Firebase v10.14.1 durante la instalación.
- **Botones congelados al guardar offline:** `awaitFirestoreWrite` cierra los modales en < 0.65 s con guardado optimista en IndexedDB y confirmación visual de cola offline.
- Scripts de Chart.js y jsPDF cargados con `defer` en `index.html` para acelerar el primer pintado en redes lentas.

---

## [v1.13.0] — 2026-12-24
### Añadido
- **Nueva sub-pestaña dedicada `🧷 Pañales` en Inicio** (`🍼 Tomas | 🧷 Pañales | 📅 Citas | 🌡️ Salud`):
  - Registro rápido en 1 toque con exactamente 2 botones (**`💧 Solo pipí`** y **`💩 Pipí + Popó`**) más botón opcional **`+ Hora / nota`** para cambios pasados u observaciones para el pediatra.
  - Indicador destacado del **último popó registrado** con fecha, hora y tiempo relativo.
  - Cronología diaria sincronizada entre mamá y papá, navegador por fecha (`< Anterior | Hoy | Siguiente >`), contador diario en la pestaña y **resumen de últimos 7 días** (`🧷 Total · 💩 Popó`).
  - Almacenado dentro del mismo documento diario `dailyFeedings/{YYYY-MM-DD}` (**0 lecturas extra en Firestore**, incluido automáticamente en el respaldo JSON y sin interferir con el reloj de tomas ni las notificaciones Push).
- Caché offline PWA actualizada a `luccapp-v1.13.0`.

---

## [v1.12.0] — 2026-12-24
### Cambiado
- **Leche Materna como protagonista en *Tomas y Gotitas*:**
  - Reestructuración de la tarjeta diaria poniendo **💛 Leche Materna** arriba como alimento principal con 2 accesos rápidos en 1 toque: **Materna extraída (`120 ml`, configurable)** y **Pecho directo** (sin `ml` obligatorios).
  - **🍼 Refuerzos de Fórmula (`2×120 ml`)** reubicados como bloque secundario de indicación médica diaria, manteniendo los 5 corazones de rutina, la racha, el *App Badge* y los avisos Push de las 21:00.
  - Selector de 3 tipos en el modal de registro (`💛 Materna (ml)` por defecto | `🤱 Pecho` | `🍼 Fórmula`), habilitando cantidad personalizable en `ml` y asignación de gotitas (*Acevit, Zinc, Hierro*) tanto para materna extraída como para fórmula.
  - Nuevo ajuste sincronizado de `ml` estándar para leche materna extraída (`120 ml`) en *🔔 Avisos*.
  - **Resumen últimos 7 días** enriquecido para mostrar tomas de leche materna (`💛`), refuerzos de fórmula (`2/2`) y gotitas (`💧`).
- Caché offline PWA actualizada a `luccapp-v1.12.0`.

---

## [v1.11.0] — 2026-12-22
### Cambiado
- **Ilustraciones 100% personalizadas de la familia (estilo libro de cuentos pastel):**
  - Reemplazo de las 2 portadas Día/Noche (`hero-day.jpg` y `hero-night.jpg`) y los 4 emblemas de sección (`section-growth.jpg`, `section-vaccines.jpg`, `section-evolution.jpg` y `section-memories.jpg`) por ilustraciones creadas fielmente a partir de la familia real: **Chechi**, **Lucca** y sus 5 gatitas (**Freya**, **Meme**, **Tichi**, **Mimi** y **Maya**).
- **Micro-animaciones ambientales suaves:** destellos y corazoncito flotante en el Hero Stage y leve flotación orgánica en los emblemas de sección (respetando `prefers-reduced-motion`).
- Versión de caché PWA actualizada a `luccapp-v1.11.0` para refrescar todas las ilustraciones en iOS/Android.

---

## [v1.10.1] — 2026-12-22
### Corregido
- **Gráficos de Evolución OMS (en pantalla y en PDF comparativo):**
  - La serie **Edad cronológica** ahora usa la misma línea continua sólida (`borderWidth: 3`) y círculos idénticos a **Edad corregida**, diferenciándose únicamente por su color naranjo (eliminando el trazo segmentado que generaba separación visual entre puntos).
  - Reemplazo de los recuadros punteados defectuosos de la leyenda (`P3 OMS`, `P50 OMS`, `Edad corregida`, `Edad cronológica`) por indicadores circulares sólidos y limpios (`usePointStyle: true`, `lineDash: []`).
  - Ajuste del relleno de puntos y cuadrícula en modo oscuro al tono azul medianoche pastel (`#152238`).

---

## [v1.10.0] — 2026-12-22
### Añadido
- **Capa embellecedora completa "Bebé y Gatitos" en las 4 pestañas secundarias:**
  - Cabeceras temáticas compactas (`.section-banner`) con degradados pastel Día/Noche, destellos suaves y **4 mini ilustraciones kawaii a juego** (`icons/section-growth.jpg`, `icons/section-vaccines.jpg`, `icons/section-evolution.jpg` y `icons/section-memories.jpg`, ~57 KB en total).
  - Acceso directo a notificaciones (`🔔`) también en el encabezado compacto de pestañas secundarias.
- **Filtro de fechas colapsable en *Crecimiento*** (`📅 Filtrar por fechas ▾`) para despejar el panel de búsqueda sin perder funcionalidad.

### Cambiado
- **Eliminación del efecto "caja dentro de caja":** bordes internos suavizados en tarjetas de Citas, Crecimiento y Vacunas, botones principales y buscadores estilizados en píldora (`rounded-full`) y encabezado compacto sin línea divisoria dura.
- **Métricas y galería renovadas:** burbujas suaves de métricas en *Crecimiento*, barra de progreso tipo cápsula con brillo pastel en *Vacunas*, selector *Corregida / Cronológica / Comparar* en formato píldora en *Evolución* y tarjetas modernas con etiquetas de vidrio esmerilado en *Recuerdos*.
- Caché offline del Service Worker actualizada a `luccapp-v1.10.0` incluyendo las 4 mini ilustraciones.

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
### Añadido
- Sección diferenciada de citas de pareja en el **PDF de Historial Médico y Vacunación** y etiquetas personalizadas (*Mi Lucca* / *Mi Chechi*).
- Inicialización del repositorio Git público de portafolio (`.gitignore`, `README.md` y plantillas `*.example*` sin credenciales).

---

## [v1.6.0] — 2026-12-14
### Añadido
- **Diferenciación de citas por paciente** (bebé vs. pareja): selector de paciente en el formulario de citas, etiquetas visuales distintivas, chips de filtro rápido y omisión automática del cálculo de edades pediátricas en citas de pareja.

---

## [v1.5.0] — 2026-12-14
### Añadido
- **Soporte para bebés prematuros (Edad Cronológica + Edad Corregida):**
  - Cálculo bidireccional automático entre edad gestacional (`semanas + días`) y Fecha Probable de Parto (FPP, 40 semanas = 280 días).
  - Visualización de ambas edades en encabezado, citas, controles de crecimiento, recuerdos y PDF, manteniendo el calendario de vacunas referenciado por edad cronológica según guía clínica.
  - Selector *Edad Corregida / Edad Cronológica* en los gráficos de curvas OMS.

---

## [v1.4.0] — 2026-12-14
### Añadido
- **Ficha Rápida de Emergencia:** grupo sanguíneo, RUT/ID médico, previsión, alergias y contactos médicos con llamada en 1 toque (`tel:`).
- **Bitácora de Fiebre, Medicamentos y Síntomas** integrada en *Inicio* con filtros, tiempo relativo (*"Hace 2h 15m"*) y cálculo de próxima dosis estimada.
- **Curvas de referencia OMS (0–24 meses)** de Peso, Estatura y Perímetro Cefálico (P3, P15, P50, P85, P97 según sexo).
- Alertas de vacunas atrasadas o próximas (≤ 7 días) y carga rápida de esquema inicial sugerido.
- **Web Share API** (`navigator.share`) para compartir resumen médico, **respaldo completo en JSON** y **paginación de Recuerdos** (lotes de 12 fotos) para optimizar cuotas del plan gratuito.

---

## [v1.3.0] — 2026-12-14
### Añadido
- Captura de fotos con cámara y selección de galería (comprimidas en el cliente vía Canvas) extendidas a **Citas Médicas** (órdenes/comprobantes) y **Vacunas** (carné).
- Nueva 5ª pestaña **Álbum "Recuerdos"**: galería familiar de momentos cotidianos con categorías, buscador, edad del bebé en la fecha de la foto y visor en pantalla completa.

---

## [v1.2.0] — 2026-12-14
### Corregido
- Versionado de assets por query string (`styles.css?v=...`, `app.js?v=...`) y recarga sin caché HTTP (`cache: "no-cache"`) en `sw.js` para resolver el caché agresivo de hojas de estilo en Safari iOS (ventana normal).

---

## [v1.1.1] — 2026-12-14
### Cambiado
- Estrategia *Network-First* para archivos locales en `sw.js` y cabeceras `Cache-Control: no-cache` en `firebase.json` para propagar actualizaciones de la PWA de forma inmediata.

---

## [v1.1.0] — 2026-12-14
### Añadido
- **Alternancia de tema claro / oscuro pastel suave** guardada por dispositivo (`localStorage`), con detección inicial de preferencia del sistema (`prefers-color-scheme`) y adaptación automática de gráficos `Chart.js`.

---

## [v1.0.0] — 2026-12-14
### Añadido
- **Lanzamiento inicial de LuccApp (PWA):** interfaz mobile-first en estética pastel (`Plus Jakarta Sans` + `Nunito`), íconos PWA (`192/512/Apple Touch/SVG`), `manifest.json` y Service Worker offline (`sw.js`).
- **Autenticación con Google** (popup + fallback `signInWithRedirect` para iOS standalone), sincronización en tiempo real con **Cloud Firestore** por lista blanca familiar y **Modo Prueba Local**.
- **Perfil del bebé** con cálculo automático de edad cronológica exacta (meses y días).
- **Gestión de Citas Médicas:** tarjeta destacada de próxima cita con cuenta regresiva, checklist interactivo previo y exportación universal **`.ics` (RFC 5545)** con alarma `VALARM` 24 horas antes (`TRIGGER:-PT24H`).
- **Registro de Crecimiento y Fotos:** peso, estatura, perímetro cefálico, búsqueda/filtros y captura con cámara + compresión Canvas client-side.
- **Control de Vacunas:** estados *Pendiente* y *Aplicada*, botón rápido de aplicación y recordatorio `.ics`.
- **Evolución y Exportación:** gráficos de Peso y Estatura (`Chart.js`), botón *Copiar resumen rápido* y exportación de *Historial Médico y Vacunación en PDF* (`jsPDF` + `jspdf-autotable`).
