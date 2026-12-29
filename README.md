# LuccApp — PWA de Seguimiento Pediátrico y Familiar

**LuccApp** es una Progressive Web App (*PWA*) mobile-first construida con **HTML5, Tailwind CSS, JavaScript ES6+ modular, Firebase v10+ y Cloudflare Workers**, diseñada para el seguimiento integral de controles médicos, alimentación diaria y suplementos, crecimiento infantil con curvas de la **OMS**, vacunación, bitácora de salud y álbum familiar, sincronizada en tiempo real entre ambos padres con costo operativo de **$0/mes**.

> Consulta el historial detallado de versiones en [CHANGELOG.md](./CHANGELOG.md).

---

## Funcionalidades principales

- **Portada Ilustrada Día/Noche e Interfaz Pastel Unificada (`v1.9.0` – `v1.11.0`):**
  - *Hero Stage* ilustrado personalizado de la familia (Chechi, Lucca y sus 5 gatitas: Freya, Meme, Tichi, Mimi y Maya) en estilo libro de cuentos pastel, que alterna automáticamente entre escena de **Día** (tema claro) y escena de **Noche** (tema oscuro **azul medianoche pastel**).
  - Controles flotantes de vidrio esmerilado (*perfil, sincronización, avisos, tema y sesión*), **5 corazones de progreso diario** (fórmulas + gotitas) con **racha de días seguidos (`🔥`)** y **barra de navegación inferior flotante en píldora**.
  - Cabeceras temáticas con 4 mini ilustraciones personalizadas, micro-animaciones suaves y tarjetas sin bordes duros en *Crecimiento, Vacunas, Evolución y Recuerdos*.
- **Check Diario de Tomas, Gotitas y Notificaciones Push Reales (`v1.8.0` – `v1.12.0`):**
  - Registro diario sincronizado con **Leche Materna como protagonista** (**extraída en `ml`**, estándar `120 ml`, y **pecho directo** en 1 toque), **refuerzos diarios de fórmula** (`2×120 ml`) y checklist de gotitas (**Acevit ACD, Zinc y Hierro**) asignables a cualquier toma.
  - Reloj inteligente de intervalo configurable (p. ej. cada 3 horas), resumen de últimos 7 días (materna + refuerzos + gotitas), contador de pendientes en el ícono de la app (**App Badge API**) y notificaciones **Web Push reales** (FCM + Cloudflare Workers Cron) respetando horario silencioso nocturno (`00:00–08:00`) y cierre diario (`21:00`).
- **Consultor IA de Papillas, Batch Cooking y Congelador (`v1.15.0`):**
  - Integrado dentro de **`🍽️ Comida`** (`🍼 Leche y Gotas` | `🥣 Papillas IA`), conectado al Cloudflare Worker (`POST /papillas`) con verificación RS256 de Firebase ID Token y **Gemini** guiado por pautas **MINSAL Chile / OMS** (sin ingredientes prohibidos < 12 meses, enfoque en cocinar en lote y congelar porciones).
  - **Recetario Offline y Control de Congelador:** guarda recetas sugeridas o propias en Firestore, descuenta porciones servidas (`-1 servida`), alerta antigüedad en freezer (≥25 días), registra reacción del bebé (`😍 / 😐 / 🙅`) y lleva lista de **alimentos ya probados**.
- **Control Diario de Pañales (`v1.13.0`):**
  - Sub-pestaña dedicada **`🧷 Pañales`** en *Inicio* con registro en 1 toque (**Solo pipí** y **Pipí + Popó**), registro opcional con hora/nota, indicador de **último popó** y resumen interactivo de los últimos 7 días (almacenado en el mismo documento diario sin lecturas adicionales de Firestore).
- **Perfil del Bebé, Prematuridad y Ficha de Emergencia:**
  - Cálculo automático de **edad cronológica exacta** (meses y días) en cada cita, control, vacuna y fotografía.
  - Soporte para **bebés prematuros**: cálculo bidireccional entre semanas+días de gestación y Fecha Probable de Parto (FPP) para mostrar **edad corregida** en controles, citas y curvas OMS.
  - Ficha rápida con grupo sanguíneo, RUT/ID médico, previsión, alergias y contactos médicos con llamada directa (`tel:`).
- **Citas Médicas y Bitácora de Salud:**
  - Tarjeta destacada de *Próxima Cita* con cuenta regresiva, **checklist interactivo editable**, foto adjunta (orden médica/comprobante) y diferenciación por paciente (bebé vs. pareja).
  - Generación dinámica de archivos universales **`.ics` (RFC 5545)** con alarma `VALARM` configurada exactamente 24 horas antes (`TRIGGER:-PT24H`), compatible con Apple Calendar y Google Calendar.
  - **Bitácora de Fiebre, Medicamentos y Síntomas** sincronizada en tiempo real con hora relativa (*"Hace 2h 15m"*) y cálculo de próxima dosis estimada.
- **Crecimiento y Captura de Fotos:**
  - Registro histórico de peso, estatura, perímetro cefálico, observaciones médicas, búsqueda por palabra clave y filtros por tipo/fechas.
  - Captura directa con cámara móvil (`capture="environment"`) y **compresión en el cliente vía Canvas** (máx. 800–960px, JPEG 0.70–0.75) con visor en pantalla completa.
- **Calendario de Vacunas:**
  - Estados visuales diferenciados (*Pendiente / Programada* y *Aplicada*), alertas automáticas de dosis atrasadas o próximas (≤ 7 días), recordatorio `.ics` 24h antes, foto de carné y carga de esquema inicial sugerido.
- **Evolución OMS, Comparativa de Crecimiento, PDFs y Respaldo (`v1.7.0`):**
  - Gráficos interactivos (`Chart.js`) de **Peso**, **Estatura** y **Perímetro Cefálico** con bandas orientativas **OMS (P3, P15, P50, P85, P97 de 0 a 24 meses)** según sexo, con selector *Edad corregida / Edad cronológica / Comparar ambas* y cálculo automático de **variación porcentual (`%`)** respecto al control anterior.
  - Dos reportes PDF profesionales (`jsPDF` + `jspdf-autotable`): **Historial Médico y Vacunación Completo** (con secciones diferenciadas) e **Informe Comparativo de Evolución y Gráficos** (renderizado de gráficos en alta resolución en modo claro).
  - Compartir resumen rápido vía **Web Share API** (`navigator.share`) o portapapeles, y descarga de **copia de seguridad completa en JSON**.
- **Álbum "Recuerdos":**
  - Galería familiar paginada con categorías, buscador y edad exacta del bebé superpuesta en cada foto.
- **Experiencia PWA:**
  - Instalable en **iOS (Safari)** y **Android (Chrome)** con Service Worker unificado (`sw.js`) para soporte offline y recepción de notificaciones Push en segundo plano.

---

## Decisiones técnicas y de arquitectura

- **Operación 100% en plan gratuito (Firebase Spark + Cloudflare Workers Free):**
  - *Push serverless sin tarjeta:* un Cloudflare Worker con Cron Trigger (`*/15 * * * *`) sin dependencias externas firma tokens OAuth2 **RS256** con **Web Crypto API**, consulta el estado diario vía **Firestore REST API** y envía notificaciones mediante **FCM HTTP v1 API**, evitando el requerimiento de plan Blaze para Cloud Functions.
  - *Compresión client-side con Canvas:* las imágenes se redimensionan y comprimen antes de persistirse para respetar holgadamente el límite de 1 MiB por documento en Firestore sin requerir Storage de pago.
  - *Paginación en consultas de Firestore (`orderBy + limit`):* el álbum *Recuerdos* carga lotes de 12 fotos bajo demanda y *Tomas diarias* consulta ventanas de 30 días para minimizar lecturas y transferencia mensual.
  - *Recordatorios `.ics` nativos:* delega las alarmas de citas y vacunas al calendario nativo de iOS/Android.
- **Arquitectura Offline-First y Compatibilidad Safari iOS / PWA (`v1.14.0`):**
  - *Resiliencia ante señal rural débil ("Lie-Fi") y Modo Avión:* `sw.js` aplica `Network-First` con timeout de 2.5 s, `Cache-First` para imágenes y CDNs, y pre-caché de los SDKs de Firebase/librerías.
  - *Arranque no bloqueante:* `onAuthStateChanged` resuelve al instante desde caché local IndexedDB sin bloquearse esperando `getRedirectResult`, con salvavidas de 3.5 s.
  - *Guardado optimista + fusión sin conflictos:* escrituras inmediatas en `persistentLocalCache`, seguimiento real de `metadata.hasPendingWrites` y operaciones atómicas `arrayUnion` en tomas y pañales para que ambos padres puedan registrar datos sin señal sin sobrescribirse.
  - Fallback automático de `signInWithPopup` a `signInWithRedirect` para entornos standalone en iOS y manejo de áreas seguras (`env(safe-area-inset-top/bottom)`).
- **Seguridad y privacidad:**
  - Reglas de Firestore (`firestore.rules`) restringidas por lista blanca de correos verificados con Google Auth bajo un espacio familiar compartido (`families/{familyId}`).
  - Credenciales de Firebase, reglas personales y llaves de cuenta de servicio permanecen excluidas del repositorio mediante `.gitignore` y secretos encriptados en Cloudflare.

---

## Stack tecnológico

- **Frontend:** HTML5, CSS3, Tailwind CSS (CDN), JavaScript ES6+ modular (sin build step).
- **Backend / BaaS:** Firebase v10+ (Authentication Google Sign-In, Cloud Firestore con `persistentLocalCache`, Firebase Cloud Messaging, Firebase Hosting).
- **Notificaciones programadas:** Cloudflare Workers (Cron Triggers, Web Crypto API RS256, Firestore REST API, FCM HTTP v1).
- **Librerías:** Chart.js 4, jsPDF + jsPDF-AutoTable.
- **PWA:** Web App Manifest (`manifest.json`), Service Worker (`sw.js`), App Badge API, Apple Touch Icons.

---

## Estructura del proyecto

```text
luccapp/
├── index.html                  # Estructura mobile-first (Hero Stage, 5 pestañas y modales)
├── styles.css                  # Paleta pastel, modo oscuro azul medianoche y navegación flotante
├── app.js                      # Lógica modular (Auth, Firestore, Tomas, FCM, OMS, ICS, Canvas, PDF)
├── firebase-config.example.js  # Plantilla de configuración de Firebase y clave VAPID (FCM)
├── firestore.rules.example     # Plantilla de reglas de seguridad por correo verificado
├── firebase.json               # Configuración de Firebase Hosting y cabeceras de caché
├── manifest.json               # Manifiesto PWA (standalone)
├── sw.js                       # Service Worker unificado (caché App Shell + Web Push + App Badge)
├── CHANGELOG.md                # Historial cronológico de versiones y cambios
├── cloudflare-worker/          # Worker serverless ($0) para recordatorios automáticos de tomas
│   ├── worker.js               # Cron */15 min (RS256 Web Crypto + Firestore REST + FCM HTTP v1)
│   └── wrangler.toml           # Configuración de Cloudflare Worker y Cron Trigger
└── icons/                      # Iconos PWA, Hero ilustrado (día/noche) y 4 mini ilustraciones de sección
```

---

## Cómo ejecutarlo localmente

### 1. Modo Prueba Local (sin configurar Firebase)
1. Clona este repositorio:
   ```bash
   git clone https://github.com/CrisHazard/LuccApp.git
   cd LuccApp
   ```
2. Copia la plantilla de configuración:
   ```bash
   cp firebase-config.example.js firebase-config.js
   ```
3. Abre la carpeta con cualquier servidor estático local (por ejemplo, `npx serve .` o Live Server en VS Code) y selecciona **"Entrar en Modo Prueba Local"**.

### 2. Despliegue en Firebase Hosting (Producción)
1. Crea un proyecto en [Firebase Console](https://console.firebase.google.com/), habilita **Authentication (Google)** y crea **Firestore Database** en modo producción.
2. Copia `firebase-config.example.js` a `firebase-config.js` y pega tus credenciales, correos autorizados y clave pública VAPID de Cloud Messaging.
3. Copia `firestore.rules.example` a `firestore.rules` y reemplaza los correos autorizados.
4. Despliega con Firebase CLI:
   ```bash
   npm install -g firebase-tools
   firebase login
   firebase use --add
   firebase deploy
   ```

### 3. Notificaciones Push y Consultor IA de Papillas (Opcional — Cloudflare Workers)
1. Crea una clave privada de cuenta de servicio en Firebase (*Configuración del proyecto → Cuentas de servicio*).
2. Despliega `cloudflare-worker/worker.js` en Cloudflare Workers (plan gratis) con el Cron Trigger `*/15 * * * *`.
3. Agrega los secretos de entorno `FIREBASE_SERVICE_ACCOUNT_JSON`, `FAMILY_ID`, `TEST_SECRET` y `GEMINI_API_KEY` (clave gratuita de Google AI Studio) en la configuración del Worker.
