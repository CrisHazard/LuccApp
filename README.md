# LuccApp — PWA de Seguimiento Pediátrico y Familiar

**LuccApp** es una Progressive Web App (*PWA*) mobile-first construida con **HTML5, Tailwind CSS, JavaScript ES6+ modular y Firebase v10+**, diseñada para el seguimiento integral de controles médicos, crecimiento infantil con referencias de la **OMS**, vacunación, bitácora de salud y álbum familiar, sincronizada en tiempo real entre ambos padres.

---

## Funcionalidades principales

- **Perfil del bebé, Prematuridad y Ficha de Emergencia:**
  - Cálculo automático de **edad cronológica exacta** (meses y días) en cada cita, control, vacuna y fotografía.
  - Soporte para **bebés prematuros**: cálculo bidireccional entre semanas+días de gestación y Fecha Probable de Parto (FPP) para mostrar **edad corregida** en controles, citas y curvas OMS.
  - Ficha rápida con grupo sanguíneo, RUT/ID médico, previsión, alergias y contactos médicos con llamada directa (`tel:`).
- **Citas Médicas y Bitácora de Salud:**
  - Tarjeta destacada de *Próxima Cita* con cuenta regresiva, **checklist interactivo editable** y diferenciación por paciente (bebé vs. pareja).
  - Generación dinámica de archivos universales **`.ics` (RFC 5545)** con alarma `VALARM` configurada exactamente 24 horas antes (`TRIGGER:-PT24H`), compatible con Apple Calendar y Google Calendar.
  - **Bitácora de Fiebre, Medicamentos y Síntomas** sincronizada en tiempo real con hora relativa (*"Hace 2h 15m"*) y cálculo de próxima dosis estimada.
- **Crecimiento y Captura de Fotos:**
  - Registro histórico de peso, estatura, perímetro cefálico, observaciones médicas, búsqueda por palabra clave y filtros por tipo/fechas.
  - Captura directa con cámara móvil (`capture="environment"`) y **compresión en el cliente vía Canvas** (máx. 800–960px, JPEG 0.70–0.75) con visor en pantalla completa.
- **Calendario de Vacunas:**
  - Estados visuales diferenciados (*Pendiente / Programada* y *Aplicada*), alertas automáticas de dosis atrasadas o próximas (≤ 7 días), recordatorio `.ics` 24h antes y carga de esquema inicial sugerido.
- **Evolución OMS, Compartir, PDF y Respaldo:**
  - Gráficos interactivos (`Chart.js`) de **Peso**, **Estatura** y **Perímetro Cefálico** con bandas orientativas **OMS (P3, P15, P50, P85, P97 de 0 a 24 meses)** según sexo, con selector *Edad corregida / Edad cronológica*.
  - Compartir resumen rápido vía **Web Share API** (`navigator.share`) o portapapeles.
  - Exportación de **Historial Médico y Vacunación en PDF** (`jsPDF` + `jspdf-autotable`) con tablas diferenciadas y descarga de **copia de seguridad completa en JSON**.
- **Álbum "Recuerdos":**
  - Galería familiar paginada con categorías, buscador y edad exacta del bebé superpuesta en cada foto.
- **Experiencia PWA y Temas:**
  - Instalable en **iOS (Safari)** y **Android (Chrome)** con Service Worker (`sw.js`) y soporte offline.
  - Alternancia de **tema claro pastel / tema oscuro pastel** guardada por dispositivo (`localStorage`).

---

## Decisiones técnicas y de arquitectura

- **Operación 100% en plan gratuito (Firebase Spark):**
  - *Compresión client-side con Canvas:* las imágenes se redimensionan y comprimen antes de persistirse para respetar holgadamente el límite de 1 MiB por documento en Firestore sin requerir Storage de pago.
  - *Paginación en consultas de Firestore (`orderBy + limit`):* el álbum *Recuerdos* carga lotes de 12 fotos bajo demanda para minimizar transferencia mensual y mantener arranques rápidos en redes móviles.
  - *Recordatorios `.ics` nativos:* evita dependencias de Cloud Functions / cron pagos, delegando las notificaciones al calendario nativo del sistema operativo.
- **Compatibilidad Safari iOS / PWA:**
  - Fallback automático de `signInWithPopup` a `signInWithRedirect` para entornos standalone en iOS.
  - Estrategia *Network-First* con `cache: "no-cache"` y versionado de assets en `sw.js` + `firebase.json` para evitar caché agresivo de hojas de estilo en Safari móvil.
- **Seguridad:**
  - Reglas de Firestore (`firestore.rules`) restringidas por lista blanca de correos verificados con Google Auth bajo un espacio familiar compartido (`families/{familyId}`).

---

## Stack tecnológico

- **Frontend:** HTML5, CSS3, Tailwind CSS (CDN), JavaScript ES6+ modular (sin build step).
- **Backend / BaaS:** Firebase v10+ (Authentication Google Sign-In, Cloud Firestore con `persistentLocalCache`, Firebase Hosting).
- **Librerías:** Chart.js 4, jsPDF + jsPDF-AutoTable.
- **PWA:** Web App Manifest (`manifest.json`), Service Worker (`sw.js`), Apple Touch Icons.

---

## Estructura del proyecto

```text
luccapp/
├── index.html                  # Estructura mobile-first (5 pestañas y modales)
├── styles.css                  # Paleta pastel, modo oscuro suave y utilidades iOS safe-area
├── app.js                      # Lógica modular (Auth, Firestore, OMS, ICS, Canvas, PDF)
├── firebase-config.example.js  # Plantilla de configuración de Firebase
├── firestore.rules.example     # Plantilla de reglas de seguridad por correo verificado
├── firebase.json               # Configuración de Firebase Hosting y cabeceras de caché
├── manifest.json               # Manifiesto PWA (standalone)
├── sw.js                       # Service Worker (caché App Shell y respaldo offline)
└── icons/                      # Iconos PWA (192x192, 512x512, Apple Touch Icon y SVG)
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
2. Copia `firebase-config.example.js` a `firebase-config.js` y pega tus credenciales y correos autorizados.
3. Copia `firestore.rules.example` a `firestore.rules` y reemplaza los correos autorizados.
4. Despliega con Firebase CLI:
   ```bash
   npm install -g firebase-tools
   firebase login
   firebase use --add
   firebase deploy
   ```
