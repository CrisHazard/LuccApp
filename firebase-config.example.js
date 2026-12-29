/**
 * ============================================================================
 * LuccApp - Plantilla de Configuración de Firebase v10+ (Modular)
 * ============================================================================
 * INSTRUCCIONES:
 * 1. Copia este archivo y renómbralo a `firebase-config.js`.
 * 2. Ve a https://console.firebase.google.com/ y crea/abre tu proyecto.
 * 3. En Configuración del proyecto > General > Tus apps, registra una App Web (</>).
 * 4. Pega tus credenciales en `firebaseConfig`.
 * 5. En Authentication > Método de acceso, habilita "Google".
 * 6. En Firestore Database, crea la base de datos en modo producción y
 *    copia `firestore.rules.example` a `firestore.rules` con los correos autorizados.
 *
 * NOTA: Si dejas los valores de ejemplo sin modificar, LuccApp iniciará
 * automáticamente en "Modo Prueba Local" (localStorage) para explorar toda la app.
 * ============================================================================
 */

import { initializeApp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import {
  getAuth,
  GoogleAuthProvider,
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import {
  initializeFirestore,
  getFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";

// >>> 1. PEGA AQUÍ TUS CREDENCIALES DE FIREBASE <<<
export const firebaseConfig = {
  apiKey: "TU_API_KEY_AQUI",
  authDomain: "tu-proyecto.firebaseapp.com",
  projectId: "tu-proyecto",
  storageBucket: "tu-proyecto.firebasestorage.app",
  messagingSenderId: "000000000000",
  appId: "1:000000000000:web:xxxxxxxxxxxxxxxxxxxxxx",
};

// >>> 2. CONFIGURACIÓN DEL ESPACIO FAMILIAR COMPARTIDO <<<
export const FAMILY_SETTINGS = {
  // Identificador único del espacio compartido en Firestore
  familyId: "mi-familia",
  // Lista de correos de Google autorizados (en minúsculas).
  // Restringe también los mismos correos en `firestore.rules`.
  allowedEmails: [
    // "mama@gmail.com",
    // "papa@gmail.com",
  ],
  // Clave VAPID pública de Web Push (Firebase Console > Configuración > Cloud Messaging > Certificados Push web)
  fcmVapidKey: "",
  // URL opcional de tu Cloudflare Worker (para el Consultor IA de Papillas en POST /papillas)
  aiWorkerUrl: "",
};

/**
 * Detecta automáticamente si ya existen credenciales reales configuradas.
 */
export const isFirebaseConfigured = Boolean(
  firebaseConfig.apiKey &&
    !firebaseConfig.apiKey.includes("TU_API_KEY") &&
    firebaseConfig.projectId &&
    !firebaseConfig.projectId.includes("tu-proyecto")
);

let app = null;
let auth = null;
let db = null;
let googleProvider = null;

if (isFirebaseConfigured) {
  app = initializeApp(firebaseConfig);
  auth = getAuth(app);
  auth.useDeviceLanguage();

  googleProvider = new GoogleAuthProvider();
  googleProvider.setCustomParameters({ prompt: "select_account" });

  // Persistencia offline de Firestore (compatible con Safari iOS y Chrome Android)
  try {
    db = initializeFirestore(app, {
      localCache: persistentLocalCache({
        tabManager: persistentMultipleTabManager(),
      }),
    });
  } catch (err) {
    console.warn("LuccApp: usando caché de memoria en Firestore.", err);
    db = getFirestore(app);
  }
}

export { app, auth, db, googleProvider };
