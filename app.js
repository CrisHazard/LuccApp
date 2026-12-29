/**
 * ============================================================================
 * LuccApp — Aplicación Web Progresiva (PWA) de Seguimiento Pediátrico
 * Módulo principal ES6+
 * ============================================================================
 */

import {
  app,
  auth,
  db,
  googleProvider,
  FAMILY_SETTINGS,
  isFirebaseConfigured,
} from "./firebase-config.js";

import {
  signInWithPopup,
  signInWithRedirect,
  getRedirectResult,
  signOut,
  onAuthStateChanged,
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";

import {
  collection,
  doc,
  addDoc,
  setDoc,
  updateDoc,
  deleteDoc,
  arrayUnion,
  onSnapshot,
  query,
  orderBy,
  limit,
  serverTimestamp,
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";

/* ============================================================================
   ESTÁNDARES DE REFERENCIA OMS (0–24 MESES: PESO, ESTATURA Y P. CEFÁLICO)
   ============================================================================ */

const WHO_MONTHS = [0, 1, 2, 3, 4, 5, 6, 8, 10, 12, 15, 18, 21, 24];

const WHO_STANDARDS = {
  boy: {
    weight: {
      p3: [2.5, 3.4, 4.4, 5.1, 5.6, 6.1, 6.4, 7.0, 7.5, 7.8, 8.4, 8.9, 9.4, 9.8],
      p15: [2.9, 3.9, 4.9, 5.7, 6.2, 6.7, 7.1, 7.7, 8.2, 8.6, 9.2, 9.8, 10.3, 10.8],
      p50: [3.3, 4.5, 5.6, 6.4, 7.0, 7.5, 7.9, 8.6, 9.2, 9.6, 10.3, 10.9, 11.5, 12.2],
      p85: [3.9, 5.1, 6.3, 7.2, 7.8, 8.4, 8.8, 9.6, 10.2, 10.8, 11.5, 12.2, 12.9, 13.6],
      p97: [4.3, 5.7, 7.0, 7.9, 8.6, 9.2, 9.7, 10.5, 11.2, 11.8, 12.6, 13.5, 14.3, 15.1],
    },
    height: {
      p3: [46.3, 51.1, 54.7, 57.6, 60.0, 61.9, 63.6, 66.5, 69.0, 71.3, 74.4, 77.2, 79.7, 82.1],
      p15: [47.9, 52.7, 56.4, 59.3, 61.7, 63.7, 65.4, 68.4, 71.0, 73.3, 76.5, 79.5, 82.2, 84.6],
      p50: [49.9, 54.7, 58.4, 61.4, 63.9, 65.9, 67.6, 70.6, 73.3, 75.7, 79.1, 82.3, 85.1, 87.8],
      p85: [51.8, 56.7, 60.5, 63.5, 66.0, 68.1, 69.8, 72.9, 75.6, 78.2, 81.8, 85.1, 88.1, 91.0],
      p97: [53.4, 58.4, 62.2, 65.3, 67.8, 69.9, 71.6, 74.7, 77.6, 80.2, 83.9, 87.3, 90.5, 93.6],
    },
    head: {
      p3: [32.1, 35.1, 37.0, 38.3, 39.4, 40.3, 41.0, 42.1, 42.9, 43.6, 44.3, 44.9, 45.3, 45.7],
      p15: [33.1, 36.1, 37.9, 39.3, 40.4, 41.3, 42.0, 43.1, 44.0, 44.7, 45.4, 46.0, 46.5, 46.9],
      p50: [34.5, 37.3, 39.1, 40.5, 41.6, 42.6, 43.3, 44.5, 45.4, 46.1, 46.8, 47.4, 47.9, 48.3],
      p85: [35.8, 38.5, 40.3, 41.8, 42.9, 43.8, 44.6, 45.8, 46.7, 47.4, 48.2, 48.8, 49.3, 49.7],
      p97: [36.9, 39.5, 41.3, 42.7, 43.9, 44.8, 45.6, 46.8, 47.7, 48.5, 49.3, 49.9, 50.4, 50.8],
    },
  },
  girl: {
    weight: {
      p3: [2.4, 3.2, 4.0, 4.6, 5.1, 5.5, 5.8, 6.3, 6.8, 7.1, 7.7, 8.2, 8.7, 9.2],
      p15: [2.8, 3.6, 4.5, 5.2, 5.7, 6.1, 6.5, 7.0, 7.5, 7.9, 8.5, 9.1, 9.6, 10.2],
      p50: [3.2, 4.2, 5.1, 5.8, 6.4, 6.9, 7.3, 7.9, 8.5, 8.9, 9.6, 10.2, 10.9, 11.5],
      p85: [3.7, 4.8, 5.8, 6.6, 7.3, 7.8, 8.2, 9.0, 9.6, 10.1, 10.9, 11.6, 12.3, 13.0],
      p97: [4.2, 5.4, 6.5, 7.4, 8.1, 8.7, 9.2, 10.0, 10.7, 11.3, 12.2, 13.0, 13.8, 14.6],
    },
    height: {
      p3: [45.6, 50.0, 53.2, 55.8, 58.0, 59.9, 61.5, 64.3, 66.8, 69.2, 72.4, 75.2, 77.8, 80.3],
      p15: [47.2, 51.7, 55.0, 57.6, 59.8, 61.7, 63.4, 66.3, 68.9, 71.3, 74.7, 77.7, 80.4, 83.0],
      p50: [49.1, 53.7, 57.1, 59.8, 62.1, 64.0, 65.7, 68.7, 71.5, 74.0, 77.5, 80.7, 83.7, 86.4],
      p85: [51.1, 55.7, 59.2, 62.0, 64.3, 66.3, 68.1, 71.2, 74.0, 76.7, 80.3, 83.7, 86.8, 89.8],
      p97: [52.7, 57.4, 60.9, 63.8, 66.2, 68.2, 70.0, 73.2, 76.1, 78.9, 82.7, 86.2, 89.4, 92.5],
    },
    head: {
      p3: [31.7, 34.3, 36.0, 37.2, 38.2, 39.0, 39.7, 40.8, 41.7, 42.3, 43.1, 43.6, 44.1, 44.6],
      p15: [32.7, 35.3, 37.0, 38.3, 39.3, 40.1, 40.8, 42.0, 42.8, 43.5, 44.2, 44.8, 45.3, 45.7],
      p50: [33.9, 36.5, 38.3, 39.5, 40.6, 41.5, 42.2, 43.4, 44.2, 44.9, 45.7, 46.2, 46.7, 47.2],
      p85: [35.1, 37.8, 39.5, 40.8, 41.9, 42.8, 43.5, 44.7, 45.6, 46.3, 47.1, 47.7, 48.2, 48.6],
      p97: [36.1, 38.8, 40.5, 41.9, 43.0, 43.9, 44.6, 45.9, 46.8, 47.5, 48.3, 48.9, 49.4, 49.8],
    },
  },
};

const MEMORIES_PAGE_SIZE = 12;

/* ============================================================================
   ESTADO GLOBAL DE LA APLICACIÓN
   ============================================================================ */

const DEMO_STORAGE_KEY = "luccapp_demo_data_v1";
const THEME_STORAGE_KEY = "luccapp_theme";
const LAST_AUTH_USER_KEY = "luccapp_last_auth_email";

const DEFAULT_CHECKLIST_ITEMS = [
  "Llevar carné de control",
  "Revisar vacunas pendientes",
  "Anotar dudas para el pediatra",
];

const DEFAULT_PARTNER_CHECKLIST_ITEMS = [
  "Llevar orden médica",
  "Llevar carné de identidad",
  "Confirmar ayuno / preparación",
];

const APT_SPECIALTY_SUGGESTIONS = {
  baby: [
    "Control niño sano",
    "Pediatra",
    "Vacunatorio",
    "Terapeuta ocupacional",
  ],
  partner: [
    "Examen de laboratorio",
    "Control médico",
    "Matrona / Ginecología",
    "Odontología",
  ],
};

const DEFAULT_BABY_PROFILE = {
  name: "Lucca",
  birthDate: "",
  sex: "boy",
  isPreterm: false,
  gestationalWeeks: null,
  gestationalDays: null,
  dueDate: "",
  bloodType: "",
  medicalId: "",
  insurance: "",
  allergies: "",
  contacts: {
    pediatricianName: "",
    pediatricianPhone: "",
    emergencyName: "",
    emergencyPhone: "",
    otherName: "",
    otherPhone: "",
  },
};

const DEFAULT_FEEDING_SETTINGS = {
  breastTargetMl: 120,
  formulaTargetCount: 2,
  formulaTargetMl: 120,
  intervalHours: 3,
  quietStartHour: 0,
  quietEndHour: 8,
  morningMode: "after_first", // 'after_first' | 'at_quiet_end'
  dailyWrapUpHour: 21,
  timezone: "America/Santiago",
  lastFeedingAtMs: 0,
  lastFeedingTime: "",
  lastFeedingDate: "",
  lastFeedingType: "",
};

const DROP_DEFINITIONS = [
  { key: "acevit", label: "Acevit (ACD)", icon: "☀️", desc: "Vitaminas A, C y D" },
  { key: "zinc", label: "Zinc", icon: "🛡️", desc: "Suplemento diario" },
  { key: "iron", label: "Hierro", icon: "💧", desc: "Gotas diarias" },
];

const COMMON_BABY_FOODS = [
  "Zapallo camote",
  "Zanahoria",
  "Zapallo italiano",
  "Papa",
  "Pollo",
  "Pavo",
  "Vacuno",
  "Avena",
  "Arroz",
  "Quinoa",
  "Manzana",
  "Pera",
  "Plátano",
  "Palta",
  "Brócoli",
  "Lentejas",
  "Aceite canola/oliva",
];

const DEFAULT_AI_WORKER_URL = "https://luccapp-push-worker.cristophazard.workers.dev";

const state = {
  mode: isFirebaseConfigured ? "firebase" : "demo", // 'firebase' | 'demo'
  user: null,
  activeTab: "appointments",
  homeSubtab: "appointments", // 'feedings' | 'diapers' | 'appointments' | 'health'
  foodSubview: "milk", // 'milk' | 'solids'
  omsAgeMode: "corrected", // 'corrected' | 'chronological' | 'compare' (cuando es prematuro)
  babyProfile: { ...DEFAULT_BABY_PROFILE, contacts: { ...DEFAULT_BABY_PROFILE.contacts } },
  feedingSettings: { ...DEFAULT_FEEDING_SETTINGS },
  dailyFeedingsMap: {}, // { 'YYYY-MM-DD': { date, feedings: [], drops: {}, diapers: [] } }
  selectedFeedingDate: "",
  pushTokens: [],
  swRegistration: null,
  appointments: [],
  healthLogs: [],
  measurements: [],
  vaccines: [],
  memories: [],
  recipes: [],
  testedFoods: [],
  aiSolidsMode: "weekly_batch",
  aiSolidsResponse: null,
  recipeFilter: "all", // 'all' | 'frozen' | 'loved'
  memoriesLimit: MEMORIES_PAGE_SIZE,
  hasMoreMemories: false,
  // Filtros
  growthFilters: {
    query: "",
    type: "all", // 'all' | 'with-photo' | 'with-head' | 'with-notes'
    dateFrom: "",
    dateTo: "",
  },
  healthFilter: "all", // 'all' | 'fever' | 'medication' | 'symptom'
  appointmentPatientFilter: "all", // 'all' | 'baby' | 'partner'
  vaccineFilter: "all", // 'all' | 'pending' | 'applied'
  memoryFilters: {
    query: "",
    tag: "all",
  },
  // Temporales de formularios
  aptFormChecklist: [],
  pendingPhotos: {
    growth: { dataUrl: "", meta: "" },
    appointment: { dataUrl: "", meta: "" },
    vaccine: { dataUrl: "", meta: "" },
    memory: { dataUrl: "", meta: "" },
  },
  lightboxPhoto: {
    dataUrl: "",
    title: "",
    downloadName: "luccapp-foto.jpg",
  },
  // Suscripciones Firestore
  unsubscribers: [],
  unsubMemories: null,
  // Estado Offline-First y sincronización real (Firestore metadata.hasPendingWrites)
  pendingSyncSources: new Set(),
  hadPendingWrites: false,
  // Gráficos Chart.js
  charts: {
    weight: null,
    height: null,
    head: null,
  },
  // Prompt de instalación PWA
  deferredInstallPrompt: null,
};

/* ============================================================================
   GESTIÓN DE TEMA CLARO / OSCURO (POR DISPOSITIVO)
   ============================================================================ */

const THEME_ICONS = {
  moon: `<svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24" aria-hidden="true"><path stroke-linecap="round" stroke-linejoin="round" d="M21.752 15.002A9.718 9.718 0 0118 15.75c-5.385 0-9.75-4.365-9.75-9.75 0-1.33.266-2.597.748-3.752A9.753 9.753 0 003 11.25C3 16.635 7.365 21 12.75 21a9.753 9.753 0 009.002-5.998z"/></svg>`,
  sun: `<svg class="w-4 h-4 text-[#FDBA74]" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24" aria-hidden="true"><path stroke-linecap="round" stroke-linejoin="round" d="M12 3v2.25m6.364.386l-1.591 1.591M21 12h-2.25m-.386 6.364l-1.591-1.591M12 18.75V21m-4.773-4.227l-1.591 1.591M5.25 12H3m4.227-4.773L5.636 5.636M15.75 12a3.75 3.75 0 11-7.5 0 3.75 3.75 0 017.5 0z"/></svg>`,
};

function getCurrentTheme() {
  return document.documentElement.dataset.theme === "dark" ? "dark" : "light";
}

function applyTheme(theme, { persist = true, notify = false } = {}) {
  const normalized = theme === "dark" ? "dark" : "light";
  document.documentElement.dataset.theme = normalized;

  if (persist) {
    try {
      localStorage.setItem(THEME_STORAGE_KEY, normalized);
    } catch (_) {}
  }

  const metaTheme = document.getElementById("meta-theme-color");
  if (metaTheme) {
    metaTheme.setAttribute(
      "content",
      normalized === "dark" ? "#0D1526" : "#7DD3FC"
    );
  }

  const metaApple = document.getElementById("meta-apple-status-bar");
  if (metaApple) {
    metaApple.setAttribute(
      "content",
      normalized === "dark" ? "black" : "default"
    );
  }

  document.querySelectorAll("[data-theme-toggle]").forEach((btn) => {
    btn.innerHTML = normalized === "dark" ? THEME_ICONS.sun : THEME_ICONS.moon;
    const label =
      normalized === "dark"
        ? "Cambiar a tema claro"
        : "Cambiar a tema oscuro";
    btn.setAttribute("title", label);
    btn.setAttribute("aria-label", label);
  });

  // Actualizar colores de ejes y cuadrículas de Chart.js si ya hay mediciones
  if (state.activeTab === "evolution" && state.measurements.length > 0) {
    renderEvolution();
  }

  if (notify) {
    showToast(
      normalized === "dark" ? "Tema oscuro activado" : "Tema claro activado",
      normalized === "dark" ? "lavender" : "sky"
    );
  }
}

function initTheme() {
  let initial = document.documentElement.dataset.theme;
  if (initial !== "dark" && initial !== "light") {
    try {
      const saved = localStorage.getItem(THEME_STORAGE_KEY);
      if (saved === "dark" || saved === "light") {
        initial = saved;
      } else if (
        window.matchMedia &&
        window.matchMedia("(prefers-color-scheme: dark)").matches
      ) {
        initial = "dark";
      } else {
        initial = "light";
      }
    } catch (_) {
      initial = "light";
    }
  }
  applyTheme(initial, { persist: false, notify: false });
}

/* ============================================================================
   UTILIDADES DE FECHA, EDAD CRONOLÓGICA Y FORMATO
   ============================================================================ */

function getTodayISO() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function parseLocalDate(isoDate) {
  if (!isoDate || typeof isoDate !== "string") return null;
  const parts = isoDate.split("-").map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return null;
  return new Date(parts[0], parts[1] - 1, parts[2], 0, 0, 0, 0);
}

function parseLocalDateTime(isoDate, timeStr = "09:00") {
  const date = parseLocalDate(isoDate);
  if (!date) return null;
  const [h = 9, m = 0] = (timeStr || "09:00").split(":").map(Number);
  date.setHours(Number.isNaN(h) ? 9 : h, Number.isNaN(m) ? 0 : m, 0, 0);
  return date;
}

function formatDateES(isoDate, options = { day: "numeric", month: "short", year: "numeric" }) {
  const d = parseLocalDate(isoDate);
  if (!d) return "Sin fecha";
  return d.toLocaleDateString("es-ES", options);
}

function formatTimeES(timeStr) {
  if (!timeStr) return "";
  return `${timeStr} hrs`;
}

function addMonthsToISO(isoDate, monthsToAdd) {
  const base = parseLocalDate(isoDate) || parseLocalDate(getTodayISO());
  const target = new Date(
    base.getFullYear(),
    base.getMonth() + monthsToAdd,
    base.getDate()
  );
  const y = target.getFullYear();
  const m = String(target.getMonth() + 1).padStart(2, "0");
  const d = String(target.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function addDaysToISO(isoDate, daysToAdd) {
  const base = parseLocalDate(isoDate);
  if (!base || Number.isNaN(daysToAdd)) return "";
  const target = new Date(
    base.getFullYear(),
    base.getMonth(),
    base.getDate() + Math.round(daysToAdd)
  );
  const y = target.getFullYear();
  const m = String(target.getMonth() + 1).padStart(2, "0");
  const d = String(target.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/**
 * Calcula la Fecha Probable de Parto (FPP) a partir del nacimiento y semanas+días de gestación.
 * Término estándar = 40 semanas (280 días). Ej.: 36+5 (257 días) -> faltaban 23 días -> FPP = nacimiento + 23 días.
 */
function computeDueDateFromGestation(birthDateISO, weeks, days = 0) {
  const w = Number(weeks);
  const d = Number(days) || 0;
  if (!birthDateISO || Number.isNaN(w) || w < 22 || w > 40) return "";
  const daysPremature = 280 - (w * 7 + d);
  if (daysPremature <= 0) return birthDateISO;
  return addDaysToISO(birthDateISO, daysPremature);
}

function computeGestationFromDueDate(birthDateISO, dueDateISO) {
  const birth = parseLocalDate(birthDateISO);
  const due = parseLocalDate(dueDateISO);
  if (!birth || !due || due < birth) return null;
  const daysPremature = Math.round((due - birth) / 86400000);
  const totalGestDays = 280 - daysPremature;
  if (totalGestDays < 154 || totalGestDays > 280) return null;
  return {
    weeks: Math.floor(totalGestDays / 7),
    days: totalGestDays % 7,
  };
}

function getEffectiveDueDate(profile = state.babyProfile) {
  if (!profile || !profile.isPreterm || !profile.birthDate) return "";
  if (profile.dueDate) return profile.dueDate;
  if (profile.gestationalWeeks) {
    return computeDueDateFromGestation(
      profile.birthDate,
      profile.gestationalWeeks,
      profile.gestationalDays || 0
    );
  }
  return "";
}

function formatGestationBadge(profile = state.babyProfile) {
  if (!profile || !profile.isPreterm) return "";
  if (profile.gestationalWeeks) {
    return `${profile.gestationalWeeks}+${profile.gestationalDays || 0} sem`;
  }
  const due = getEffectiveDueDate(profile);
  const g = computeGestationFromDueDate(profile.birthDate, due);
  return g ? `${g.weeks}+${g.days} sem` : "Prematuro";
}

/**
 * Calcula la edad corregida exacta a una fecha objetivo usando la FPP (Fecha Probable de Parto).
 * Si la fecha objetivo es anterior a la FPP (y posterior al nacimiento), muestra la edad gestacional (ej. "38+2 sem EG").
 */
function calculateCorrectedAge(targetDateISO = getTodayISO(), profile = state.babyProfile) {
  const dueDateISO = getEffectiveDueDate(profile);
  if (!dueDateISO || !profile.birthDate) return null;

  const birth = parseLocalDate(profile.birthDate);
  const due = parseLocalDate(dueDateISO);
  const target = parseLocalDate(targetDateISO);
  if (!birth || !due || !target || target < birth) return null;

  if (target < due) {
    const daysSinceBirth = Math.round((target - birth) / 86400000);
    const daysPremature = Math.round((due - birth) / 86400000);
    const currentGestDays = 280 - daysPremature + daysSinceBirth;
    const w = Math.floor(currentGestDays / 7);
    const d = currentGestDays % 7;
    return {
      valid: true,
      isBeforeDueDate: true,
      text: `${w}+${d} sem EG`,
    };
  }

  return calculateBabyAge(dueDateISO, targetDateISO);
}

/**
 * Calcula la edad cronológica exacta en meses y días (ej. "3 meses y 12 días")
 * entre la fecha de nacimiento del bebé y una fecha objetivo.
 */
function calculateBabyAge(birthDateISO, targetDateISO = getTodayISO()) {
  const birth = parseLocalDate(birthDateISO);
  const target = parseLocalDate(targetDateISO);
  if (!birth || !target) return null;

  if (target < birth) {
    return { valid: false, text: "Antes del nacimiento" };
  }

  let totalMonths =
    (target.getFullYear() - birth.getFullYear()) * 12 +
    (target.getMonth() - birth.getMonth());
  let days = target.getDate() - birth.getDate();

  if (days < 0) {
    totalMonths -= 1;
    const daysInPrevMonth = new Date(
      target.getFullYear(),
      target.getMonth(),
      0
    ).getDate();
    days += daysInPrevMonth;
  }

  if (totalMonths === 0 && days === 0) {
    return { valid: true, months: 0, days: 0, text: "Recién nacido (0 días)" };
  }

  const parts = [];
  if (totalMonths > 0) {
    parts.push(`${totalMonths} ${totalMonths === 1 ? "mes" : "meses"}`);
  }
  if (days > 0) {
    parts.push(`${days} ${days === 1 ? "día" : "días"}`);
  }

  return {
    valid: true,
    months: totalMonths,
    days,
    text: parts.join(" y "),
  };
}

function getCountdownInfo(isoDate, timeStr = "09:00") {
  const today = parseLocalDate(getTodayISO());
  const targetDay = parseLocalDate(isoDate);
  if (!today || !targetDay) return { days: 0, label: "" };

  const diffDays = Math.round((targetDay - today) / (1000 * 60 * 60 * 24));
  if (diffDays === 0) {
    const dt = parseLocalDateTime(isoDate, timeStr);
    if (dt && dt < new Date()) return { days: 0, label: "Hoy (ya pasó)" };
    return { days: 0, label: "¡Es hoy!" };
  }
  if (diffDays === 1) return { days: 1, label: "Mañana" };
  if (diffDays > 1) return { days: diffDays, label: `Faltan ${diffDays} días` };
  return { days: diffDays, label: `Hace ${Math.abs(diffDays)} días` };
}

function isFutureAppointment(apt) {
  const dt = parseLocalDateTime(apt.date, apt.time || "23:59");
  if (!dt) return false;
  return dt >= new Date();
}

function escapeHTML(str = "") {
  return String(str)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function normalizeText(str = "") {
  return String(str)
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

function createId(prefix = "id") {
  if (typeof crypto !== "undefined" && crypto.randomUUID) {
    return `${prefix}_${crypto.randomUUID().slice(0, 12)}`;
  }
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

/* ============================================================================
   NOTIFICACIONES TOAST Y MODAL DE CONFIRMACIÓN
   ============================================================================ */

function showToast(message, variant = "sky") {
  const container = document.getElementById("toast-container");
  if (!container) return;

  const styles = {
    sky: "bg-skySoft border-skyPastel text-inkDark",
    mint: "bg-mintSoft border-mint text-[#14532D]",
    peach: "bg-peachSoft border-peach text-[#7C2D12]",
    lavender: "bg-lavenderSoft border-lavender text-[#4C1D95]",
  };

  const el = document.createElement("div");
  el.className = `toast-item pointer-events-auto px-4 py-3 rounded-2xl border shadow-md text-xs font-bold text-center ${
    styles[variant] || styles.sky
  }`;
  el.textContent = message;
  container.appendChild(el);

  setTimeout(() => {
    el.style.opacity = "0";
    el.style.transform = "translateY(-6px)";
    el.style.transition = "all 0.2s ease";
    setTimeout(() => el.remove(), 220);
  }, 2800);
}

function confirmAction({ title, message }) {
  return new Promise((resolve) => {
    const modal = document.getElementById("modal-confirm");
    document.getElementById("confirm-title").textContent = title;
    document.getElementById("confirm-message").textContent = message;
    modal.classList.remove("hidden");

    const okBtn = document.getElementById("btn-confirm-ok");
    const cancelBtn = document.getElementById("btn-confirm-cancel");

    const cleanup = (result) => {
      modal.classList.add("hidden");
      okBtn.removeEventListener("click", onOk);
      cancelBtn.removeEventListener("click", onCancel);
      modal.removeEventListener("click", onBackdrop);
      resolve(result);
    };

    const onOk = () => cleanup(true);
    const onCancel = () => cleanup(false);
    const onBackdrop = (e) => {
      if (e.target === modal) cleanup(false);
    };

    okBtn.addEventListener("click", onOk);
    cancelBtn.addEventListener("click", onCancel);
    modal.addEventListener("click", onBackdrop);
  });
}

function openModal(id) {
  const el = document.getElementById(id);
  if (el) el.classList.remove("hidden");
}

function closeModal(id) {
  const el = document.getElementById(id);
  if (el) el.classList.add("hidden");
}

/* ============================================================================
   CAPA DE PERSISTENCIA (FIRESTORE FAMILIAR COMPARTIDO + RESPALDO MODO DEMO)
   ============================================================================ */

function getFamilyRef() {
  return doc(db, "families", FAMILY_SETTINGS.familyId || "lucca-familia");
}

function loadDemoData() {
  try {
    const raw = localStorage.getItem(DEMO_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      const p = parsed.babyProfile || {};
      state.babyProfile = {
        ...DEFAULT_BABY_PROFILE,
        ...p,
        contacts: {
          ...DEFAULT_BABY_PROFILE.contacts,
          ...(p.contacts || {}),
        },
      };
      state.appointments = Array.isArray(parsed.appointments)
        ? parsed.appointments
        : [];
      state.healthLogs = Array.isArray(parsed.healthLogs)
        ? parsed.healthLogs
        : [];
      state.measurements = Array.isArray(parsed.measurements)
        ? parsed.measurements
        : [];
      state.vaccines = Array.isArray(parsed.vaccines) ? parsed.vaccines : [];
      state.memories = Array.isArray(parsed.memories) ? parsed.memories : [];
      state.feedingSettings = {
        ...DEFAULT_FEEDING_SETTINGS,
        ...(parsed.feedingSettings || {}),
      };
      state.dailyFeedingsMap =
        parsed.dailyFeedingsMap && typeof parsed.dailyFeedingsMap === "object"
          ? parsed.dailyFeedingsMap
          : {};
      state.recipes = Array.isArray(parsed.recipes) ? parsed.recipes : [];
      state.testedFoods = Array.isArray(parsed.testedFoods) ? parsed.testedFoods : [];
      return;
    }
  } catch (e) {
    console.warn("No se pudo leer el almacenamiento local demo:", e);
  }

  // Datos iniciales de ejemplo suaves solo la primera vez en Modo Demo
  const today = getTodayISO();
  const sampleBirth = addMonthsToISO(today, -3);
  const nextWeek = new Date();
  nextWeek.setDate(nextWeek.getDate() + 5);
  const nextWeekISO = `${nextWeek.getFullYear()}-${String(
    nextWeek.getMonth() + 1
  ).padStart(2, "0")}-${String(nextWeek.getDate()).padStart(2, "0")}`;

  state.babyProfile = {
    ...DEFAULT_BABY_PROFILE,
    name: "Lucca",
    birthDate: sampleBirth,
    contacts: { ...DEFAULT_BABY_PROFILE.contacts },
  };
  state.healthLogs = [];
  state.appointments = [
    {
      id: createId("apt"),
      date: nextWeekISO,
      time: "10:30",
      specialty: "Control niño sano",
      location: "Pediatría Integral",
      notes: "Consultar sobre inicio de vitamina D y rutina de sueño.",
      checklist: DEFAULT_CHECKLIST_ITEMS.map((text, idx) => ({
        id: createId("chk"),
        text,
        done: idx === 0,
      })),
    },
  ];
  state.measurements = [
    {
      id: createId("grw"),
      date: addMonthsToISO(sampleBirth, 1),
      weight: 4.35,
      height: 54.0,
      headCircumference: 37.2,
      location: "Control 1er mes",
      notes: "Excelente incremento de peso. Lactancia a libre demanda.",
      photoDataUrl: "",
    },
    {
      id: createId("grw"),
      date: addMonthsToISO(sampleBirth, 2),
      weight: 5.4,
      height: 58.2,
      headCircumference: 39.1,
      location: "Pediatría Integral",
      notes: "Sonrisa social presente. Buen tono cervical.",
      photoDataUrl: "",
    },
    {
      id: createId("grw"),
      date: today,
      weight: 6.25,
      height: 61.5,
      headCircumference: 40.4,
      location: "Pediatría Integral",
      notes: "Crecimiento armónico dentro de percentiles esperados.",
      photoDataUrl: "",
    },
  ];
  state.vaccines = [
    {
      id: createId("vac"),
      name: "Hexavalente (1ª dosis)",
      suggestedAge: "2 meses",
      status: "applied",
      date: addMonthsToISO(sampleBirth, 2),
      location: "Vacunatorio Central",
      notes: "Sin reacciones adversas. Lote HX-2041.",
    },
    {
      id: createId("vac"),
      name: "Hexavalente (2ª dosis)",
      suggestedAge: "4 meses",
      status: "pending",
      date: addMonthsToISO(sampleBirth, 4),
      location: "Vacunatorio Central",
      notes: "Recordar llevar carné de vacunación.",
    },
    {
      id: createId("vac"),
      name: "Neumocócica Conjugada",
      suggestedAge: "4 meses",
      status: "pending",
      date: addMonthsToISO(sampleBirth, 4),
      location: "Vacunatorio Central",
      notes: "",
    },
  ];
  state.memories = [];
  saveDemoData();
}

function saveDemoData() {
  if (state.mode !== "demo") return;
  try {
    localStorage.setItem(
      DEMO_STORAGE_KEY,
      JSON.stringify({
        babyProfile: state.babyProfile,
        appointments: state.appointments,
        healthLogs: state.healthLogs,
        measurements: state.measurements,
        vaccines: state.vaccines,
        memories: state.memories,
        feedingSettings: state.feedingSettings,
        dailyFeedingsMap: state.dailyFeedingsMap,
        recipes: state.recipes,
        testedFoods: state.testedFoods,
      })
    );
  } catch (err) {
    console.error("Error guardando datos locales:", err);
    showToast("Espacio local lleno. Prueba con fotos más livianas.", "peach");
  }
}

function clearFirestoreListeners() {
  state.unsubscribers.forEach((unsub) => {
    try {
      unsub();
    } catch (_) {}
  });
  state.unsubscribers = [];
  if (state.unsubMemories) {
    try {
      state.unsubMemories();
    } catch (_) {}
    state.unsubMemories = null;
  }
}

/**
 * Espera brevemente confirmación del servidor sin congelar la UI en modo offline
 * o con señal rural débil ("Lie-Fi"). Firestore persistentLocalCache guarda
 * inmediatamente en IndexedDB y sincroniza solo cuando vuelve la señal.
 */
function awaitFirestoreWrite(writePromise, { timeoutMs = 650 } = {}) {
  const safePromise = Promise.resolve(writePromise).catch((err) => {
    console.error("Error sincronizando escritura Firestore:", err);
    throw err;
  });

  if (!navigator.onLine) {
    safePromise.catch(() => {});
    return new Promise((resolve) =>
      setTimeout(() => resolve({ synced: false, queued: true }), 40)
    );
  }

  return new Promise((resolve, reject) => {
    let settled = false;
    const timer = setTimeout(() => {
      if (!settled) {
        settled = true;
        resolve({ synced: false, queued: true });
      }
    }, timeoutMs);

    safePromise.then(
      () => {
        clearTimeout(timer);
        if (!settled) {
          settled = true;
          resolve({ synced: true, queued: false });
        }
      },
      (err) => {
        clearTimeout(timer);
        if (!settled) {
          settled = true;
          reject(err);
        }
      }
    );
  });
}

function updatePendingSyncSource(sourceKey, hasPendingWrites) {
  const hadAny = state.pendingSyncSources.size > 0;
  if (hasPendingWrites) {
    state.pendingSyncSources.add(sourceKey);
    state.hadPendingWrites = true;
  } else {
    state.pendingSyncSources.delete(sourceKey);
  }
  const hasAnyNow = state.pendingSyncSources.size > 0;

  if (hadAny && !hasAnyNow && state.hadPendingWrites && navigator.onLine) {
    state.hadPendingWrites = false;
    showToast("✓ Todos tus cambios offline se sincronizaron con la nube", "mint");
  }
  renderSyncStatus();
}

function subscribeMemoriesPaginated() {
  if (state.mode !== "firebase") return;
  if (state.unsubMemories) {
    try {
      state.unsubMemories();
    } catch (_) {}
    state.unsubMemories = null;
  }
  const famRef = getFamilyRef();
  const q = query(
    collection(famRef, "memories"),
    orderBy("date", "desc"),
    limit(state.memoriesLimit)
  );
  state.unsubMemories = onSnapshot(
    q,
    { includeMetadataChanges: true },
    (snap) => {
      updatePendingSyncSource("memories", snap.metadata.hasPendingWrites);
      state.memories = snap.docs.map((d) => ({
        id: d.id,
        ...d.data(),
      }));
      state.hasMoreMemories = snap.docs.length >= state.memoriesLimit;
      renderMemories();
    },
    (err) => console.error("Error leyendo recuerdos:", err)
  );
}

function subscribeFirestoreData() {
  clearFirestoreListeners();
  state.pendingSyncSources.clear();
  const famRef = getFamilyRef();

  // 1. Perfil del bebé y ficha de emergencia
  const unsubProfile = onSnapshot(
    doc(famRef, "meta", "babyProfile"),
    { includeMetadataChanges: true },
    (snap) => {
      updatePendingSyncSource("profile", snap.metadata.hasPendingWrites);
      if (snap.exists()) {
        const data = snap.data();
        state.babyProfile = {
          ...DEFAULT_BABY_PROFILE,
          ...data,
          name: data.name || "Lucca",
          birthDate: data.birthDate || "",
          sex: data.sex === "girl" ? "girl" : "boy",
          contacts: {
            ...DEFAULT_BABY_PROFILE.contacts,
            ...(data.contacts || {}),
          },
        };
      }
      renderAll();
    },
    (err) => {
      console.error("Error leyendo perfil del bebé:", err);
      showToast("Error de permisos en Firestore. Revisa firestore.rules.", "peach");
    }
  );

  // 2. Citas médicas
  const unsubAppointments = onSnapshot(
    collection(famRef, "appointments"),
    { includeMetadataChanges: true },
    (snap) => {
      updatePendingSyncSource("appointments", snap.metadata.hasPendingWrites);
      state.appointments = snap.docs.map((d) => ({
        id: d.id,
        ...d.data(),
      }));
      renderAll();
    },
    (err) => console.error("Error leyendo citas:", err)
  );

  // 3. Mediciones de crecimiento
  const unsubMeasurements = onSnapshot(
    collection(famRef, "measurements"),
    { includeMetadataChanges: true },
    (snap) => {
      updatePendingSyncSource("measurements", snap.metadata.hasPendingWrites);
      state.measurements = snap.docs.map((d) => ({
        id: d.id,
        ...d.data(),
      }));
      renderAll();
    },
    (err) => console.error("Error leyendo mediciones:", err)
  );

  // 4. Vacunas
  const unsubVaccines = onSnapshot(
    collection(famRef, "vaccines"),
    { includeMetadataChanges: true },
    (snap) => {
      updatePendingSyncSource("vaccines", snap.metadata.hasPendingWrites);
      state.vaccines = snap.docs.map((d) => ({
        id: d.id,
        ...d.data(),
      }));
      renderAll();
    },
    (err) => console.error("Error leyendo vacunas:", err)
  );

  // 5. Bitácora de fiebre, medicamentos y síntomas
  const unsubHealth = onSnapshot(
    collection(famRef, "healthLogs"),
    { includeMetadataChanges: true },
    (snap) => {
      updatePendingSyncSource("health", snap.metadata.hasPendingWrites);
      state.healthLogs = snap.docs.map((d) => ({
        id: d.id,
        ...d.data(),
      }));
      renderAll();
    },
    (err) => console.error("Error leyendo registros de salud:", err)
  );

  // 6. Configuración de Tomas y Notificaciones
  const unsubFeedingSettings = onSnapshot(
    doc(famRef, "meta", "feedingSettings"),
    { includeMetadataChanges: true },
    (snap) => {
      updatePendingSyncSource("feedingSettings", snap.metadata.hasPendingWrites);
      if (snap.exists()) {
        state.feedingSettings = {
          ...DEFAULT_FEEDING_SETTINGS,
          ...snap.data(),
        };
      }
      renderFeedings();
      updatePushSettingsUI();
    },
    (err) => console.error("Error leyendo ajustes de tomas:", err)
  );

  // 7. Tomas, gotitas y pañales diarios (últimos 30 días)
  const unsubDailyFeedings = onSnapshot(
    query(collection(famRef, "dailyFeedings"), orderBy("date", "desc"), limit(30)),
    { includeMetadataChanges: true },
    (snap) => {
      updatePendingSyncSource("dailyFeedings", snap.metadata.hasPendingWrites);
      const nextMap = {};
      snap.docs.forEach((d) => {
        const data = d.data();
        nextMap[d.id] = {
          date: data.date || d.id,
          feedings: Array.isArray(data.feedings) ? data.feedings : [],
          drops: data.drops && typeof data.drops === "object" ? data.drops : {},
          diapers: Array.isArray(data.diapers) ? data.diapers : [],
        };
      });
      state.dailyFeedingsMap = nextMap;
      renderFeedings();
      renderDiapers();
    },
    (err) => console.error("Error leyendo tomas diarias:", err)
  );

  // 8. Dispositivos registrados para Push
  const unsubPushTokens = onSnapshot(
    collection(famRef, "pushTokens"),
    (snap) => {
      state.pushTokens = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      updatePushSettingsUI();
    },
    (err) => console.error("Error leyendo tokens push:", err)
  );

  // 9. Recetario de Papillas y stock en congelador (100% offline-first)
  const unsubRecipes = onSnapshot(
    collection(famRef, "recipes"),
    { includeMetadataChanges: true },
    (snap) => {
      updatePendingSyncSource("recipes", snap.metadata.hasPendingWrites);
      state.recipes = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      renderSolids();
    },
    (err) => console.error("Error leyendo recetas:", err)
  );

  // 10. Alimentos ya probados por el bebé (contexto para Consultor IA)
  const unsubSolidsProfile = onSnapshot(
    doc(famRef, "meta", "solidsProfile"),
    { includeMetadataChanges: true },
    (snap) => {
      updatePendingSyncSource("solidsProfile", snap.metadata.hasPendingWrites);
      if (snap.exists()) {
        const data = snap.data();
        state.testedFoods = Array.isArray(data.foods) ? data.foods : [];
      } else {
        state.testedFoods = [];
      }
      renderSolids();
    },
    (err) => console.error("Error leyendo alimentos probados:", err)
  );

  state.unsubscribers.push(
    unsubProfile,
    unsubAppointments,
    unsubMeasurements,
    unsubVaccines,
    unsubHealth,
    unsubFeedingSettings,
    unsubDailyFeedings,
    unsubPushTokens,
    unsubRecipes,
    unsubSolidsProfile
  );

  // 9. Recuerdos paginados (cuida transferencia gratuita de Firestore)
  subscribeMemoriesPaginated();
}

// Operaciones CRUD unificadas (Firebase o Demo Local)
async function saveBabyProfile(profile) {
  const isPreterm = Boolean(profile.isPreterm);
  const birthDate = profile.birthDate || "";
  const gestWeeks =
    isPreterm && profile.gestationalWeeks !== "" && profile.gestationalWeeks !== null
      ? Number(profile.gestationalWeeks)
      : null;
  const gestDays =
    isPreterm && profile.gestationalDays !== "" && profile.gestationalDays !== null
      ? Number(profile.gestationalDays)
      : gestWeeks !== null
      ? 0
      : null;
  let dueDate = isPreterm ? (profile.dueDate || "") : "";
  if (isPreterm && !dueDate && birthDate && gestWeeks) {
    dueDate = computeDueDateFromGestation(birthDate, gestWeeks, gestDays || 0);
  }

  const clean = {
    name: (profile.name || "Lucca").trim(),
    birthDate,
    sex: profile.sex === "girl" ? "girl" : "boy",
    isPreterm,
    gestationalWeeks: gestWeeks,
    gestationalDays: gestDays,
    dueDate,
    bloodType: (profile.bloodType || "").trim(),
    medicalId: (profile.medicalId || "").trim(),
    insurance: (profile.insurance || "").trim(),
    allergies: (profile.allergies || "").trim(),
    contacts: {
      pediatricianName: (profile.contacts?.pediatricianName || "").trim(),
      pediatricianPhone: (profile.contacts?.pediatricianPhone || "").trim(),
      emergencyName: (profile.contacts?.emergencyName || "").trim(),
      emergencyPhone: (profile.contacts?.emergencyPhone || "").trim(),
      otherName: (profile.contacts?.otherName || "").trim(),
      otherPhone: (profile.contacts?.otherPhone || "").trim(),
    },
  };
  if (state.mode === "firebase") {
    return awaitFirestoreWrite(
      setDoc(
        doc(getFamilyRef(), "meta", "babyProfile"),
        {
          ...clean,
          updatedAt: serverTimestamp(),
          updatedBy: state.user?.email || "",
        },
        { merge: true }
      )
    );
  } else {
    state.babyProfile = clean;
    saveDemoData();
    renderAll();
    return { synced: true, queued: false };
  }
}

async function saveCollectionItem(colName, id, payload) {
  if (state.mode === "firebase") {
    const colRef = collection(getFamilyRef(), colName);
    if (id) {
      return awaitFirestoreWrite(
        updateDoc(doc(colRef, id), {
          ...payload,
          updatedAt: serverTimestamp(),
          updatedBy: state.user?.email || "",
        })
      );
    } else {
      return awaitFirestoreWrite(
        addDoc(colRef, {
          ...payload,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
          createdBy: state.user?.email || "",
        })
      );
    }
  } else {
    const list = state[colName];
    if (id) {
      const idx = list.findIndex((item) => item.id === id);
      if (idx >= 0) list[idx] = { ...list[idx], ...payload };
    } else {
      list.push({ id: createId(colName.slice(0, 3)), ...payload });
    }
    saveDemoData();
    renderAll();
    return { synced: true, queued: false };
  }
}

async function deleteCollectionItem(colName, id) {
  if (state.mode === "firebase") {
    return awaitFirestoreWrite(
      deleteDoc(doc(collection(getFamilyRef(), colName), id))
    );
  } else {
    state[colName] = state[colName].filter((item) => item.id !== id);
    saveDemoData();
    renderAll();
    return { synced: true, queued: false };
  }
}

/* ============================================================================
   GENERADOR UNIVERSAL DE ARCHIVOS .ICS (APPLE CALENDAR / GOOGLE CALENDAR)
   ============================================================================ */

function escapeICS(text = "") {
  return String(text)
    .replace(/\\/g, "\\\\")
    .replace(/\r\n|\n|\r/g, "\\n")
    .replace(/,/g, "\\,")
    .replace(/;/g, "\\;");
}

function formatICSLocalDateTime(dateObj) {
  const y = dateObj.getFullYear();
  const m = String(dateObj.getMonth() + 1).padStart(2, "0");
  const d = String(dateObj.getDate()).padStart(2, "0");
  const hh = String(dateObj.getHours()).padStart(2, "0");
  const mm = String(dateObj.getMinutes()).padStart(2, "0");
  const ss = String(dateObj.getSeconds()).padStart(2, "0");
  return `${y}${m}${d}T${hh}${mm}${ss}`;
}

function formatICSUCTStamp(dateObj = new Date()) {
  const y = dateObj.getUTCFullYear();
  const m = String(dateObj.getUTCMonth() + 1).padStart(2, "0");
  const d = String(dateObj.getUTCDate()).padStart(2, "0");
  const hh = String(dateObj.getUTCHours()).padStart(2, "0");
  const mm = String(dateObj.getUTCMinutes()).padStart(2, "0");
  const ss = String(dateObj.getUTCSeconds()).padStart(2, "0");
  return `${y}${m}${d}T${hh}${mm}${ss}Z`;
}

function downloadICSFile({
  filename,
  summary,
  description,
  location,
  startDate,
  durationMinutes = 60,
}) {
  const endDate = new Date(startDate.getTime() + durationMinutes * 60000);
  const uid = `${Date.now()}-${Math.random().toString(36).slice(2, 9)}@luccapp`;

  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//LuccApp//Seguimiento Pediatrico//ES",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    `UID:${uid}`,
    `DTSTAMP:${formatICSUCTStamp()}`,
    `DTSTART:${formatICSLocalDateTime(startDate)}`,
    `DTEND:${formatICSLocalDateTime(endDate)}`,
    `SUMMARY:${escapeICS(summary)}`,
    location ? `LOCATION:${escapeICS(location)}` : null,
    description ? `DESCRIPTION:${escapeICS(description)}` : null,
    "BEGIN:VALARM",
    "TRIGGER:-PT24H",
    "ACTION:DISPLAY",
    `DESCRIPTION:${escapeICS(`Recordatorio 24h antes: ${summary}`)}`,
    "END:VALARM",
    "END:VEVENT",
    "END:VCALENDAR",
  ].filter(Boolean);

  const icsContent = `${lines.join("\r\n")}\r\n`;
  const blob = new Blob([icsContent], { type: "text/calendar;charset=utf-8" });
  const url = URL.createObjectURL(blob);

  const link = document.createElement("a");
  link.href = url;
  link.setAttribute("download", filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);

  setTimeout(() => URL.revokeObjectURL(url), 4000);
  showToast("Aviso .ics descargado con alarma 24h antes", "lavender");
}

function isPartnerAppointment(apt) {
  return apt?.patient === "partner";
}

function getAppointmentPatientLabel(apt) {
  if (isPartnerAppointment(apt)) {
    return (apt.partnerLabel || "").trim() || "Mi Chechi";
  }
  return `Mi ${state.babyProfile.name || "Lucca"}`;
}

function downloadAppointmentICS(apt) {
  const isPartner = isPartnerAppointment(apt);
  const patientLabel = getAppointmentPatientLabel(apt);
  const startDate = parseLocalDateTime(apt.date, apt.time || "09:00");
  if (!startDate) return;

  const age = isPartner
    ? null
    : calculateBabyAge(state.babyProfile.birthDate, apt.date);
  const correctedAge = isPartner ? null : calculateCorrectedAge(apt.date);
  const descLines = [
    `Cita médica de ${patientLabel} registrada en LuccApp.`,
    age?.valid ? `Edad cronológica ese día: ${age.text}.` : "",
    correctedAge?.valid ? `Edad corregida ese día: ${correctedAge.text}.` : "",
    apt.notes ? `Notas previas: ${apt.notes}` : "",
  ];

  if (Array.isArray(apt.checklist) && apt.checklist.length > 0) {
    descLines.push(
      `Checklist: ${apt.checklist
        .map((c) => `${c.done ? "[x]" : "[ ]"} ${c.text}`)
        .join(" | ")}`
    );
  }

  const safeSlug = normalizeText(apt.specialty || "cita")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

  downloadICSFile({
    filename: `luccapp-cita-${apt.date}-${safeSlug || "control"}.ics`,
    summary: `${patientLabel}: ${apt.specialty}`,
    location: apt.location || "",
    description: descLines.filter(Boolean).join("\n"),
    startDate,
    durationMinutes: 60,
  });
}

function downloadVaccineICS(vac) {
  const babyName = state.babyProfile.name || "Lucca";
  const startDate = parseLocalDateTime(vac.date, "09:00");
  if (!startDate) return;

  const age = calculateBabyAge(state.babyProfile.birthDate, vac.date);
  const descLines = [
    `Recordatorio de vacuna para ${babyName} (LuccApp).`,
    `Vacuna: ${vac.name}`,
    vac.suggestedAge ? `Edad sugerida: ${vac.suggestedAge}` : "",
    age?.valid ? `Edad exacta ese día: ${age.text}` : "",
    vac.notes ? `Observaciones / Lote: ${vac.notes}` : "",
  ];

  const safeSlug = normalizeText(vac.name || "vacuna")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

  downloadICSFile({
    filename: `luccapp-vacuna-${vac.date}-${safeSlug || "dosis"}.ics`,
    summary: `Vacuna ${babyName}: ${vac.name}`,
    location: vac.location || "",
    description: descLines.filter(Boolean).join("\n"),
    startDate,
    durationMinutes: 45,
  });
}

/* ============================================================================
   COMPRESIÓN DE FOTOS EN EL CLIENTE (CANVAS MÁX. 800PX ANCHO, JPEG 0.7)
   ============================================================================ */

function compressImageFile(file, maxWidth = 800, quality = 0.7) {
  return new Promise((resolve, reject) => {
    if (!file || !file.type.startsWith("image/")) {
      reject(new Error("El archivo seleccionado no es una imagen válida."));
      return;
    }

    const reader = new FileReader();
    reader.onerror = () => reject(new Error("No se pudo leer la imagen."));
    reader.onload = (event) => {
      const img = new Image();
      img.onerror = () =>
        reject(new Error("No se pudo procesar la imagen seleccionada."));
      img.onload = () => {
        let width = img.naturalWidth || img.width;
        let height = img.naturalHeight || img.height;

        if (width > maxWidth) {
          height = Math.round((height * maxWidth) / width);
          width = maxWidth;
        }

        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;

        const ctx = canvas.getContext("2d");
        ctx.fillStyle = "#FFFFFF";
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);

        const dataUrl = canvas.toDataURL("image/jpeg", quality);
        const approxBytes = Math.round((dataUrl.length * 3) / 4);
        const kb = Math.max(1, Math.round(approxBytes / 1024));

        resolve({
          dataUrl,
          width,
          height,
          kb,
        });
      };
      img.src = event.target.result;
    };
    reader.readAsDataURL(file);
  });
}

/* ============================================================================
   RENDERIZADO GENERAL Y ENCABEZADO
   ============================================================================ */

function formatCompactAge(ageObj) {
  if (!ageObj?.valid) return "";
  const parts = [];
  if (ageObj.months > 0) parts.push(`${ageObj.months}m`);
  if (ageObj.days > 0 || parts.length === 0) parts.push(`${ageObj.days}d`);
  return parts.join(" ");
}

function renderSyncStatus() {
  const syncBadge = document.getElementById("sync-badge");
  const syncText = document.getElementById("sync-badge-text");
  const heroSyncBadge = document.getElementById("hero-sync-badge");
  const heroSyncDot = document.getElementById("hero-sync-dot");
  const offlineBanner = document.getElementById("offline-sync-banner");
  if (!syncBadge) return;

  const hasPending = state.pendingSyncSources.size > 0;
  const isOffline = !navigator.onLine;

  if (state.mode === "demo") {
    syncBadge.className =
      "inline-flex items-center gap-1.5 px-2.5 py-1.5 sm:py-1 rounded-full bg-peachSoft border border-peach/80 text-[11px] font-semibold text-[#7C2D12] cursor-pointer";
    syncBadge.querySelector("span").className = "w-2 h-2 rounded-full bg-[#FB923C]";
    syncBadge.title = "Demo local";
    if (syncText) syncText.textContent = "Demo local";
    if (heroSyncBadge) heroSyncBadge.title = "Demo local";
    if (heroSyncDot) heroSyncDot.className = "w-2.5 h-2.5 rounded-full bg-[#FB923C] ring-2 ring-white/40";
    if (offlineBanner) {
      offlineBanner.classList.add("hidden");
      offlineBanner.innerHTML = "";
    }
  } else if (hasPending) {
    syncBadge.className =
      "inline-flex items-center gap-1.5 px-2.5 py-1.5 sm:py-1 rounded-full bg-peachSoft border border-peach/80 text-[11px] font-semibold text-[#7C2D12] cursor-pointer";
    syncBadge.querySelector("span").className = "w-2 h-2 rounded-full bg-[#F59E0B] animate-pulse";
    syncBadge.title = "Cambios guardados en este celular · se subirán al volver la señal";
    if (syncText) syncText.textContent = "Pendiente";
    if (heroSyncBadge) heroSyncBadge.title = "Cambios guardados en este celular · esperando señal";
    if (heroSyncDot) heroSyncDot.className = "w-2.5 h-2.5 rounded-full bg-[#FBBF24] ring-2 ring-white/50 animate-pulse";
    if (offlineBanner) {
      offlineBanner.classList.remove("hidden");
      offlineBanner.innerHTML = `
        <div class="pastel-card-peach rounded-3xl px-4 py-2.5 flex items-center gap-2.5 text-xs">
          <span class="w-2.5 h-2.5 rounded-full bg-[#F59E0B] animate-pulse shrink-0"></span>
          <p class="text-[#7C2D12] font-semibold leading-snug">
            <strong>Modo sin señal:</strong> tus cambios están guardados en este celular y se sincronizarán solos al volver la cobertura.
          </p>
        </div>
      `;
    }
  } else if (isOffline) {
    syncBadge.className =
      "inline-flex items-center gap-1.5 px-2.5 py-1.5 sm:py-1 rounded-full bg-peachSoft border border-peach/80 text-[11px] font-semibold text-[#7C2D12] cursor-pointer";
    syncBadge.querySelector("span").className = "w-2 h-2 rounded-full bg-[#FB923C]";
    syncBadge.title = "Sin conexión · usando copia guardada en el celular";
    if (syncText) syncText.textContent = "Sin señal";
    if (heroSyncBadge) heroSyncBadge.title = "Sin conexión · puedes consultar y registrar todo";
    if (heroSyncDot) heroSyncDot.className = "w-2.5 h-2.5 rounded-full bg-[#FB923C] ring-2 ring-white/40";
    if (offlineBanner) {
      offlineBanner.classList.remove("hidden");
      offlineBanner.innerHTML = `
        <div class="rounded-3xl bg-skySoft border border-skyPastel/70 px-4 py-2.5 flex items-center gap-2.5 text-xs">
          <span class="w-2.5 h-2.5 rounded-full bg-[#FB923C] shrink-0"></span>
          <p class="text-ink font-medium leading-snug">
            <strong>Sin internet:</strong> trabajando con datos guardados. Lo que anotes ahora se subirá al volver la señal.
          </p>
        </div>
      `;
    }
  } else {
    syncBadge.className =
      "inline-flex items-center gap-1.5 px-2.5 py-1.5 sm:py-1 rounded-full bg-mintSoft border border-mint/80 text-[11px] font-semibold text-[#166534] cursor-pointer";
    syncBadge.querySelector("span").className = "w-2 h-2 rounded-full bg-[#22C55E]";
    syncBadge.title = "Sincronizado en la nube";
    if (syncText) syncText.textContent = "Sincronizado";
    if (heroSyncBadge) heroSyncBadge.title = "Sincronizado en la nube";
    if (heroSyncDot) heroSyncDot.className = "w-2.5 h-2.5 rounded-full bg-[#4ADE80] ring-2 ring-white/40";
    if (offlineBanner) {
      offlineBanner.classList.add("hidden");
      offlineBanner.innerHTML = "";
    }
  }
}

function showSyncStatusToast() {
  if (state.mode === "demo") {
    showToast("Modo Prueba Local: los datos se guardan solo en este navegador.", "peach");
  } else if (state.pendingSyncSources.size > 0) {
    showToast("Tienes cambios guardados en el celular esperando cobertura para subir.", "peach");
  } else if (!navigator.onLine) {
    showToast("Sin señal: puedes ver y registrar todo. Se sincronizará al volver la red.", "sky");
  } else {
    showToast("✓ Todo sincronizado en tiempo real con la nube.", "mint");
  }
}

function renderHeader() {
  const nameEl = document.getElementById("header-baby-name");
  const ageEl = document.getElementById("header-baby-age");
  const correctedEl = document.getElementById("header-baby-corrected-age");
  const dobBanner = document.getElementById("missing-dob-banner");
  const heroNameEl = document.getElementById("hero-baby-name");
  const heroAgeEl = document.getElementById("hero-baby-age-summary");

  const babyName = state.babyProfile.name || "Lucca";
  nameEl.textContent = babyName;
  if (heroNameEl) heroNameEl.textContent = babyName;

  const filterBabyLbl = document.getElementById("apt-filter-baby-label");
  if (filterBabyLbl) filterBabyLbl.textContent = `👶 Mi ${babyName}`;
  const btnBabyLbl = document.getElementById("apt-btn-baby-label");
  if (btnBabyLbl) btnBabyLbl.textContent = `👶 Para Mi ${babyName}`;

  if (state.babyProfile.birthDate) {
    const age = calculateBabyAge(state.babyProfile.birthDate);
    const corrected = calculateCorrectedAge();
    if (corrected?.valid) {
      ageEl.textContent = age ? `Cronológica: ${age.text}` : "Fecha registrada";
      if (correctedEl) {
        correctedEl.textContent = `Corregida: ${corrected.text}`;
        correctedEl.classList.remove("hidden");
      }
      if (heroAgeEl) {
        const cronShort = formatCompactAge(age);
        const corrShort = formatCompactAge(corrected);
        heroAgeEl.textContent = cronShort
          ? `Cron. ${cronShort} · Corr. ${corrShort}`
          : `Corr. ${corrShort}`;
      }
    } else {
      ageEl.textContent = age ? age.text : "Fecha de nacimiento registrada";
      if (correctedEl) {
        correctedEl.textContent = "";
        correctedEl.classList.add("hidden");
      }
      if (heroAgeEl) {
        heroAgeEl.textContent = age ? age.text : "Fecha registrada";
      }
    }
    dobBanner.classList.add("hidden");
  } else {
    ageEl.textContent = "Configura fecha de nacimiento";
    if (heroAgeEl) heroAgeEl.textContent = "Configura fecha de nacimiento";
    if (correctedEl) {
      correctedEl.textContent = "";
      correctedEl.classList.add("hidden");
    }
    dobBanner.classList.remove("hidden");
  }

  renderSyncStatus();
}

function renderAll() {
  renderHeader();
  renderFeedings();
  renderSolids();
  renderDiapers();
  renderAppointments();
  renderHealthLogs();
  renderGrowth();
  renderVaccines();
  renderEvolution();
  renderMemories();
}

function dataUrlToBlob(dataUrl) {
  const parts = String(dataUrl || "").split(",");
  if (parts.length < 2) return null;
  const mimeMatch = parts[0].match(/data:([^;]+);base64/i);
  const mime = mimeMatch ? mimeMatch[1] : "image/jpeg";
  const binary = atob(parts[1]);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Blob([bytes], { type: mime });
}

async function downloadCurrentLightboxPhoto() {
  const { dataUrl, title, downloadName } = state.lightboxPhoto || {};
  if (!dataUrl) return;

  const safeName = (downloadName || "luccapp-foto.jpg").replace(/[^a-zA-Z0-9._-]+/g, "-");

  try {
    const blob = dataUrlToBlob(dataUrl);
    if (!blob) throw new Error("Imagen inválida");

    // En iPhone / iPad (especialmente PWA instalada), <a download="data:..."> es bloqueado por iOS.
    // Usar Web Share API con File síncrono abre la hoja nativa con "Guardar imagen" directo a Fotos.
    if (isIOSDevice() && typeof File !== "undefined" && navigator.share) {
      const file = new File([blob], safeName, { type: blob.type || "image/jpeg" });
      if (!navigator.canShare || navigator.canShare({ files: [file] })) {
        try {
          await navigator.share({
            files: [file],
            title: title || "Foto de LuccApp",
          });
          return;
        } catch (shareErr) {
          if (shareErr && shareErr.name === "AbortError") return;
          // Si falló Share, continuamos al respaldo con Blob URL
        }
      }
    }

    // Escritorio (Windows/Mac) y Android: descarga directa mediante Blob URL real
    const blobUrl = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = blobUrl;
    link.download = safeName;
    link.rel = "noopener";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(blobUrl), 5000);

    showToast(
      isIOSDevice()
        ? "Si no inició la descarga, mantén presionada la foto para guardarla en Fotos"
        : "Imagen descargada correctamente",
      "mint"
    );
  } catch (err) {
    console.error("Error descargando imagen:", err);
    showToast("Mantén presionada la foto para guardarla en tu galería", "peach");
  }
}

function openPhotoLightbox({ title, subtitle = "", note = "", dataUrl, downloadName = "luccapp-foto.jpg" }) {
  if (!dataUrl) return;
  state.lightboxPhoto = {
    dataUrl,
    title: title || "Foto",
    downloadName: downloadName || "luccapp-foto.jpg",
  };
  document.getElementById("photo-modal-title").textContent = title || "Foto";
  document.getElementById("photo-modal-subtitle").textContent = subtitle || "";
  document.getElementById("photo-modal-img").src = dataUrl;
  const noteEl = document.getElementById("photo-modal-note");
  if (note && note.trim()) {
    noteEl.textContent = note.trim();
    noteEl.classList.remove("hidden");
  } else {
    noteEl.textContent = "";
    noteEl.classList.add("hidden");
  }
  openModal("modal-photo");
}

const PHOTO_SLOT_DOM = {
  growth: {
    wrap: "growth-photo-preview-wrap",
    img: "growth-photo-preview",
    meta: "growth-photo-meta",
    cam: "growth-camera-input",
    gal: "growth-gallery-input",
  },
  appointment: {
    wrap: "apt-photo-preview-wrap",
    img: "apt-photo-preview",
    meta: "apt-photo-meta",
    cam: "apt-camera-input",
    gal: "apt-gallery-input",
  },
  vaccine: {
    wrap: "vac-photo-preview-wrap",
    img: "vac-photo-preview",
    meta: "vac-photo-meta",
    cam: "vac-camera-input",
    gal: "vac-gallery-input",
  },
  memory: {
    wrap: "memory-photo-preview-wrap",
    img: "memory-photo-preview",
    meta: "memory-photo-meta",
    cam: "memory-camera-input",
    gal: "memory-gallery-input",
  },
};

function setSlotPhoto(slotKey, dataUrl = "", metaText = "") {
  state.pendingPhotos[slotKey] = {
    dataUrl: dataUrl || "",
    meta: metaText || (dataUrl ? "Foto adjunta existente" : ""),
  };
  const dom = PHOTO_SLOT_DOM[slotKey];
  if (!dom) return;
  const wrap = document.getElementById(dom.wrap);
  const img = document.getElementById(dom.img);
  const meta = document.getElementById(dom.meta);
  if (dataUrl) {
    img.src = dataUrl;
    meta.textContent = state.pendingPhotos[slotKey].meta;
    wrap.classList.remove("hidden");
  } else {
    img.src = "";
    meta.textContent = "";
    wrap.classList.add("hidden");
    const cam = document.getElementById(dom.cam);
    const gal = document.getElementById(dom.gal);
    if (cam) cam.value = "";
    if (gal) gal.value = "";
  }
}

function bindPhotoPicker({ slotKey, camBtnId, galBtnId, removeBtnId, maxWidth = 800, quality = 0.7 }) {
  const dom = PHOTO_SLOT_DOM[slotKey];
  if (!dom) return;
  document.getElementById(camBtnId).addEventListener("click", () => {
    document.getElementById(dom.cam).click();
  });
  document.getElementById(galBtnId).addEventListener("click", () => {
    document.getElementById(dom.gal).click();
  });

  const onFile = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      showToast("Comprimiendo imagen…", "sky");
      const result = await compressImageFile(file, maxWidth, quality);
      setSlotPhoto(
        slotKey,
        result.dataUrl,
        `Comprimida: ${result.width}×${result.height}px · ~${result.kb} KB`
      );
      showToast("Foto lista para guardar", "mint");
    } catch (err) {
      console.error(err);
      showToast(err.message || "Error al procesar la foto", "peach");
    }
  };

  document.getElementById(dom.cam).addEventListener("change", onFile);
  document.getElementById(dom.gal).addEventListener("change", onFile);
  document.getElementById(removeBtnId).addEventListener("click", () => {
    setSlotPhoto(slotKey, "", "");
  });
}

/* ============================================================================
   PESTAÑA 1: CITAS MÉDICAS + PRÓXIMA CITA + CHECKLIST PREVIO
   ============================================================================ */

function getSortedAppointments() {
  const upcoming = [];
  const past = [];

  for (const apt of state.appointments) {
    if (isFutureAppointment(apt)) {
      upcoming.push(apt);
    } else {
      past.push(apt);
    }
  }

  upcoming.sort((a, b) =>
    `${a.date}T${a.time || "00:00"}`.localeCompare(`${b.date}T${b.time || "00:00"}`)
  );
  past.sort((a, b) =>
    `${b.date}T${b.time || "00:00"}`.localeCompare(`${a.date}T${a.time || "00:00"}`)
  );

  return { upcoming, past };
}

function renderAppointments() {
  const { upcoming: allUpcoming, past: allPast } = getSortedAppointments();
  const matchesFilter = (apt) => {
    if (state.appointmentPatientFilter === "baby") return !isPartnerAppointment(apt);
    if (state.appointmentPatientFilter === "partner") return isPartnerAppointment(apt);
    return true;
  };
  const upcoming = allUpcoming.filter(matchesFilter);
  const past = allPast.filter(matchesFilter);

  const nextContainer = document.getElementById("next-appointment-card");
  const upcomingList = document.getElementById("upcoming-appointments-list");
  const pastList = document.getElementById("past-appointments-list");

  document.getElementById("upcoming-count-badge").textContent = upcoming.length;
  document.getElementById("past-count-badge").textContent = past.length;

  const babyName = state.babyProfile.name || "Lucca";

  // Tarjeta destacada de la Próxima Cita
  if (upcoming.length > 0) {
    const next = upcoming[0];
    const isPartner = isPartnerAppointment(next);
    const patientLabel = getAppointmentPatientLabel(next);
    const countdown = getCountdownInfo(next.date, next.time);
    const ageAtApt = isPartner
      ? null
      : calculateBabyAge(state.babyProfile.birthDate, next.date);
    const correctedAtApt = isPartner ? null : calculateCorrectedAge(next.date);
    const checklist = Array.isArray(next.checklist) ? next.checklist : [];
    const doneCount = checklist.filter((c) => c.done).length;

    nextContainer.innerHTML = `
      <article class="pastel-card-lavender p-5 space-y-4">
        <div class="flex items-start justify-between gap-3">
          <div>
            <div class="flex flex-wrap items-center gap-1.5">
              <span class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/90 border border-lavender text-[11px] font-extrabold text-[#5B21B6]">
                Próxima cita
              </span>
              <span class="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-extrabold border ${
                isPartner
                  ? "bg-peachSoft text-[#7C2D12] border-peach/80"
                  : "bg-skySoft text-inkDark border-skyPastel/80"
              }">
                ${isPartner ? "💛" : "👶"} ${escapeHTML(patientLabel)}
              </span>
            </div>
            <h3 class="font-display text-xl font-extrabold text-ink mt-2 leading-tight">
              ${escapeHTML(next.specialty)}
            </h3>
          </div>
          <span class="px-3.5 py-1.5 rounded-2xl bg-lavender/40 text-[#4C1D95] text-xs font-extrabold shrink-0">
            ${escapeHTML(countdown.label)}
          </span>
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-ink">
          <div class="flex items-center gap-2 bg-white/75 rounded-2xl px-3 py-2 border border-lavender/35">
            <span class="font-bold text-[#5B21B6]">Fecha:</span>
            <span>${escapeHTML(
              formatDateES(next.date, {
                weekday: "short",
                day: "numeric",
                month: "long",
              })
            )} · ${escapeHTML(formatTimeES(next.time))}</span>
          </div>
          ${
            next.location
              ? `<div class="flex items-center gap-2 bg-white/75 rounded-2xl px-3 py-2 border border-lavender/35">
                  <span class="font-bold text-[#5B21B6]">Lugar:</span>
                  <span class="truncate">${escapeHTML(next.location)}</span>
                </div>`
              : ""
          }
        </div>

        ${
          ageAtApt?.valid
            ? `<div class="flex flex-wrap gap-2">
                <div class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-skySoft/90 border border-skyPastel/70 text-xs font-semibold text-inkDark">
                  <span>${correctedAtApt?.valid ? "Cronológica:" : `Edad de ${escapeHTML(babyName)} ese día:`}</span>
                  <strong>${escapeHTML(ageAtApt.text)}</strong>
                </div>
                ${
                  correctedAtApt?.valid
                    ? `<div class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-lavenderSoft border border-lavender/70 text-xs font-semibold text-[#4C1D95]">
                        <span>Corregida:</span>
                        <strong>${escapeHTML(correctedAtApt.text)}</strong>
                      </div>`
                    : ""
                }
              </div>`
            : ""
        }

        ${
          next.notes
            ? `<p class="text-xs text-muted bg-white/70 rounded-2xl px-3.5 py-2.5 border border-pearl leading-relaxed">
                <strong class="text-ink">Notas previas:</strong> ${escapeHTML(
                  next.notes
                )}
              </p>`
            : ""
        }

        <!-- Checklist interactivo previo a la cita -->
        <div class="rounded-2xl bg-white/90 border border-lavender/50 p-3.5 space-y-2.5">
          <div class="flex items-center justify-between">
            <p class="text-xs font-extrabold text-[#4C1D95]">
              Checklist previo a la cita
            </p>
            <span class="text-[11px] font-bold px-2 py-0.5 rounded-full bg-lavenderSoft text-[#5B21B6]">
              ${doneCount}/${checklist.length} listos
            </span>
          </div>

          <ul class="space-y-2">
            ${
              checklist.length > 0
                ? checklist
                    .map(
                      (item) => `
                  <li class="flex items-center justify-between gap-2 group">
                    <label class="flex items-center gap-2.5 cursor-pointer flex-1 min-w-0">
                      <input
                        type="checkbox"
                        class="checklist-checkbox"
                        data-action="toggle-next-check"
                        data-apt-id="${escapeHTML(next.id)}"
                        data-check-id="${escapeHTML(item.id)}"
                        ${item.done ? "checked" : ""}
                      />
                      <span class="text-xs leading-snug break-words ${
                        item.done ? "line-through text-muted" : "text-ink font-medium"
                      }">
                        ${escapeHTML(item.text)}
                      </span>
                    </label>
                    <button
                      type="button"
                      data-action="remove-next-check"
                      data-apt-id="${escapeHTML(next.id)}"
                      data-check-id="${escapeHTML(item.id)}"
                      class="text-muted hover:text-rose-500 text-xs px-1.5 py-0.5 rounded-lg"
                      title="Quitar elemento"
                      aria-label="Quitar elemento"
                    >
                      ✕
                    </button>
                  </li>
                `
                    )
                    .join("")
                : `<li class="text-xs text-muted">Sin recordatorios aún. Agrega tus dudas para el médico abajo.</li>`
            }
          </ul>

          <form
            data-action="add-next-check"
            data-apt-id="${escapeHTML(next.id)}"
            class="flex gap-2 pt-1"
          >
            <input
              type="text"
              name="checkText"
              placeholder="Agregar duda o elemento al checklist…"
              class="pastel-input py-2 text-xs bg-ivory"
            />
            <button
              type="submit"
              class="btn-lavender px-3 py-2 text-xs shrink-0"
            >
              + Añadir
            </button>
          </form>
        </div>

        ${
          next.photoDataUrl
            ? `<button
                type="button"
                data-action="view-apt-photo"
                data-id="${escapeHTML(next.id)}"
                class="group flex items-center gap-3 w-full text-left p-2 rounded-2xl bg-white/80 border border-lavender/45 hover:border-skyPastel transition"
              >
                <img
                  src="${next.photoDataUrl}"
                  alt="Foto adjunta a la próxima cita"
                  class="w-14 h-14 rounded-xl object-cover border border-pearl shrink-0"
                />
                <div class="min-w-0">
                  <p class="text-xs font-bold text-ink group-hover:text-skyStrong transition">
                    Ver foto adjunta en grande
                  </p>
                  <p class="text-[11px] text-muted">
                    Orden médica o comprobante de la cita
                  </p>
                </div>
              </button>`
            : ""
        }

        <div class="flex flex-wrap gap-2 pt-1">
          <button
            type="button"
            data-action="ics-appointment"
            data-id="${escapeHTML(next.id)}"
            class="btn-primary flex-1 py-2.5 px-3.5 text-xs inline-flex items-center justify-center gap-1.5"
          >
            <span>📅 Agendar aviso (24h antes)</span>
          </button>
          <button
            type="button"
            data-action="edit-appointment"
            data-id="${escapeHTML(next.id)}"
            class="btn-secondary py-2.5 px-3.5 text-xs"
          >
            Editar
          </button>
        </div>
      </article>
    `;
  } else {
    nextContainer.innerHTML = `
      <div class="pastel-card-lavender p-5 text-center space-y-2">
        <p class="font-display text-base font-extrabold text-ink">
          Sin citas próximas programadas
        </p>
        <p class="text-xs text-muted">
          Agenda el próximo control pediátrico para activar la cuenta regresiva,
          el checklist y el recordatorio en tu calendario.
        </p>
      </div>
    `;
  }

  // Lista de Próximas Citas
  if (upcoming.length === 0) {
    upcomingList.innerHTML = `
      <div class="pastel-card p-5 text-center text-xs text-muted">
        No tienes citas futuras pendientes. Toca <strong>+ Nueva cita</strong> para agendar una.
      </div>
    `;
  } else {
    upcomingList.innerHTML = upcoming
      .map((apt) => renderAppointmentCard(apt, true))
      .join("");
  }

  // Lista de Citas Pasadas
  if (past.length === 0) {
    pastList.innerHTML = `
      <div class="pastel-card p-5 text-center text-xs text-muted">
        Aquí aparecerán tus controles anteriores una vez cumplida su fecha.
      </div>
    `;
  } else {
    pastList.innerHTML = past
      .map((apt) => renderAppointmentCard(apt, false))
      .join("");
  }
}

function renderAppointmentCard(apt, isUpcoming) {
  const isPartner = isPartnerAppointment(apt);
  const patientLabel = getAppointmentPatientLabel(apt);
  const ageAtApt = isPartner
    ? null
    : calculateBabyAge(state.babyProfile.birthDate, apt.date);
  const correctedAtApt = isPartner ? null : calculateCorrectedAge(apt.date);
  const countdown = getCountdownInfo(apt.date, apt.time);
  const checklist = Array.isArray(apt.checklist) ? apt.checklist : [];
  const doneCount = checklist.filter((c) => c.done).length;

  return `
    <article class="pastel-card p-4 space-y-3 ${
      isUpcoming ? "" : "opacity-90 bg-white/80"
    }">
      <div class="flex items-start justify-between gap-3">
        <div class="min-w-0">
          <div class="flex flex-wrap items-center gap-1.5 mb-1">
            <span class="text-[11px] font-extrabold px-2.5 py-0.5 rounded-full border ${
              isPartner
                ? "bg-peachSoft text-[#7C2D12] border-peach/80"
                : "bg-skySoft text-inkDark border-skyPastel/80"
            }">
              ${isPartner ? "💛" : "👶"} ${escapeHTML(patientLabel)}
            </span>
            <span class="text-[11px] font-bold px-2.5 py-0.5 rounded-full ${
              isUpcoming
                ? "bg-lavenderSoft text-[#5B21B6] border border-lavender/60"
                : "bg-slate-100 text-muted"
            }">
              ${escapeHTML(formatDateES(apt.date))} · ${escapeHTML(
    formatTimeES(apt.time)
  )}
            </span>
            ${
              isUpcoming
                ? `<span class="text-[11px] font-semibold text-[#5B21B6]">${escapeHTML(
                    countdown.label
                  )}</span>`
                : ""
            }
          </div>
          <h4 class="font-display text-base font-extrabold text-ink truncate">
            ${escapeHTML(apt.specialty)}
          </h4>
          ${
            apt.location
              ? `<p class="text-xs text-muted mt-0.5">📍 ${escapeHTML(
                  apt.location
                )}</p>`
              : ""
          }
        </div>
        <div class="flex items-center gap-1 shrink-0">
          <button
            type="button"
            data-action="edit-appointment"
            data-id="${escapeHTML(apt.id)}"
            class="p-2 rounded-xl text-xs font-semibold text-muted hover:bg-slate-100 hover:text-ink"
            title="Editar cita"
          >
            Editar
          </button>
          <button
            type="button"
            data-action="delete-appointment"
            data-id="${escapeHTML(apt.id)}"
            class="p-2 rounded-xl text-xs font-semibold text-rose-500 hover:bg-rose-50"
            title="Eliminar cita"
          >
            Eliminar
          </button>
        </div>
      </div>

      <div class="flex flex-wrap items-center gap-2">
        ${
          ageAtApt?.valid
            ? `<span class="text-[11px] font-semibold px-2.5 py-1 rounded-xl bg-skySoft text-inkDark border border-skyPastel/60">
                ${correctedAtApt?.valid ? "Cron.:" : "Edad:"} ${escapeHTML(ageAtApt.text)}
              </span>`
            : ""
        }
        ${
          correctedAtApt?.valid
            ? `<span class="text-[11px] font-semibold px-2.5 py-1 rounded-xl bg-lavenderSoft text-[#5B21B6] border border-lavender/60">
                Corr.: ${escapeHTML(correctedAtApt.text)}
              </span>`
            : ""
        }
        ${
          checklist.length > 0
            ? `<span class="text-[11px] font-semibold px-2.5 py-1 rounded-xl bg-lavenderSoft/80 text-[#5B21B6]">
                Checklist: ${doneCount}/${checklist.length}
              </span>`
            : ""
        }
      </div>

      ${
        apt.notes
          ? `<p class="text-xs text-muted leading-relaxed bg-ivory rounded-xl p-2.5 border border-pearl">
              ${escapeHTML(apt.notes)}
            </p>`
          : ""
      }

      ${
        apt.photoDataUrl
          ? `<button
              type="button"
              data-action="view-apt-photo"
              data-id="${escapeHTML(apt.id)}"
              class="group flex items-center gap-3 w-full text-left p-2 rounded-2xl bg-ivory border border-pearl hover:border-skyPastel transition"
            >
              <img
                src="${apt.photoDataUrl}"
                alt="Miniatura de foto de cita"
                class="w-14 h-14 rounded-xl object-cover border border-pearl shrink-0"
              />
              <div class="min-w-0">
                <p class="text-xs font-bold text-ink group-hover:text-skyStrong transition">
                  Ver foto adjunta en grande
                </p>
                <p class="text-[11px] text-muted">
                  Orden médica o comprobante guardado
                </p>
              </div>
            </button>`
          : ""
      }

      ${
        isUpcoming
          ? `<div class="pt-1">
              <button
                type="button"
                data-action="ics-appointment"
                data-id="${escapeHTML(apt.id)}"
                class="btn-lavender w-full py-2.5 px-3 text-xs inline-flex items-center justify-center gap-1.5"
              >
                <span>📅 Agendar aviso (24h antes)</span>
              </button>
            </div>`
          : ""
      }
    </article>
  `;
}

function renderAppointmentFormChecklist() {
  const container = document.getElementById("apt-form-checklist");
  if (!state.aptFormChecklist.length) {
    container.innerHTML = `<p class="text-xs text-muted">Sin elementos en el checklist.</p>`;
    return;
  }
  container.innerHTML = state.aptFormChecklist
    .map(
      (item, idx) => `
      <div class="flex items-center justify-between gap-2 bg-white rounded-xl px-3 py-2 border border-lavender/40">
        <label class="flex items-center gap-2 flex-1 min-w-0 cursor-pointer">
          <input
            type="checkbox"
            class="checklist-checkbox"
            data-form-check-toggle="${idx}"
            ${item.done ? "checked" : ""}
          />
          <span class="text-xs truncate ${
            item.done ? "line-through text-muted" : "text-ink"
          }">${escapeHTML(item.text)}</span>
        </label>
        <button
          type="button"
          data-form-check-remove="${idx}"
          class="text-xs text-muted hover:text-rose-500 px-1"
          aria-label="Quitar"
        >
          ✕
        </button>
      </div>
    `
    )
    .join("");
}

function setAppointmentFormPatient(patient, { swapDefaultChecklist = false } = {}) {
  const normalized = patient === "partner" ? "partner" : "baby";
  document.getElementById("apt-patient").value = normalized;
  document.querySelectorAll("[data-apt-patient-btn]").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.aptPatientBtn === normalized);
  });
  document
    .getElementById("apt-partner-extra")
    .classList.toggle("hidden", normalized !== "partner");

  const specInput = document.getElementById("apt-specialty");
  if (specInput) {
    specInput.placeholder =
      normalized === "partner"
        ? "Ej. Examen de laboratorio, Control médico"
        : "Ej. Control niño sano, Pediatra";
  }

  const chipsBox = document.getElementById("apt-specialty-chips");
  if (chipsBox) {
    const list = APT_SPECIALTY_SUGGESTIONS[normalized] || [];
    chipsBox.innerHTML = list
      .map(
        (label) => `
        <button
          type="button"
          class="apt-quick-chip text-[11px] font-semibold px-2.5 py-1 rounded-full ${
            normalized === "partner"
              ? "bg-peachSoft text-[#7C2D12] border border-peach/60"
              : "bg-lavenderSoft text-[#5B21B6] border border-lavender/50"
          }"
          data-value="${escapeHTML(label)}"
        >
          ${escapeHTML(label)}
        </button>
      `
      )
      .join("");
  }

  if (swapDefaultChecklist && !document.getElementById("apt-id").value) {
    const currentTexts = state.aptFormChecklist.map((c) => c.text).join("|");
    const isUntouchedBaby = currentTexts === DEFAULT_CHECKLIST_ITEMS.join("|");
    const isUntouchedPartner =
      currentTexts === DEFAULT_PARTNER_CHECKLIST_ITEMS.join("|");
    if (isUntouchedBaby || isUntouchedPartner) {
      const nextDefaults =
        normalized === "partner"
          ? DEFAULT_PARTNER_CHECKLIST_ITEMS
          : DEFAULT_CHECKLIST_ITEMS;
      state.aptFormChecklist = nextDefaults.map((text) => ({
        id: createId("chk"),
        text,
        done: false,
      }));
      renderAppointmentFormChecklist();
    }
  }
}

function openAppointmentModal(apt = null) {
  const initialPatient = apt?.patient === "partner" ? "partner" : "baby";
  document.getElementById("modal-appointment-title").textContent = apt
    ? "Editar Cita Médica"
    : "Nueva Cita Médica";
  document.getElementById("apt-id").value = apt?.id || "";
  document.getElementById("apt-partner-label").value = apt?.partnerLabel || "";
  document.getElementById("apt-date").value = apt?.date || getTodayISO();
  document.getElementById("apt-time").value = apt?.time || "10:00";
  document.getElementById("apt-specialty").value = apt?.specialty || "";
  document.getElementById("apt-location").value = apt?.location || "";
  document.getElementById("apt-notes").value = apt?.notes || "";
  document.getElementById("apt-form-new-check").value = "";

  state.aptFormChecklist = apt
    ? (apt.checklist || []).map((item) => ({ ...item }))
    : (initialPatient === "partner"
        ? DEFAULT_PARTNER_CHECKLIST_ITEMS
        : DEFAULT_CHECKLIST_ITEMS
      ).map((text) => ({
        id: createId("chk"),
        text,
        done: false,
      }));

  setAppointmentFormPatient(initialPatient);
  setSlotPhoto("appointment", apt?.photoDataUrl || "");
  renderAppointmentFormChecklist();
  openModal("modal-appointment");
}

/* ============================================================================
   FICHA DE EMERGENCIA EN PERFIL DEL BEBÉ
   ============================================================================ */

function renderBabyEmergencyQuickView() {
  const box = document.getElementById("baby-emergency-quick-view");
  if (!box) return;
  const p = state.babyProfile || DEFAULT_BABY_PROFILE;
  const c = p.contacts || {};

  const contacts = [
    { role: "Pediatra", name: c.pediatricianName, phone: c.pediatricianPhone },
    { role: "Urgencias", name: c.emergencyName, phone: c.emergencyPhone },
    { role: "Contacto", name: c.otherName, phone: c.otherPhone },
  ].filter((x) => x.phone);

  const hasMeta = Boolean(p.bloodType || p.allergies || p.medicalId || p.insurance);

  if (!hasMeta && contacts.length === 0) {
    box.classList.add("hidden");
    box.innerHTML = "";
    return;
  }

  box.classList.remove("hidden");
  box.innerHTML = `
    <div class="rounded-2xl bg-mintSoft/80 border border-mint/70 p-3.5 space-y-2.5">
      <div class="flex items-center justify-between gap-2">
        <span class="text-xs font-extrabold text-[#14532D]">Ficha rápida de emergencia</span>
        ${
          p.bloodType
            ? `<span class="text-[11px] font-extrabold px-2.5 py-0.5 rounded-full bg-white/90 text-rose-600 border border-rose-200">Grupo ${escapeHTML(
                p.bloodType
              )}</span>`
            : ""
        }
      </div>
      <div class="flex flex-wrap gap-1.5 text-[11px] text-ink">
        ${
          p.allergies
            ? `<span class="px-2.5 py-1 rounded-xl bg-white/85 border border-pearl"><strong>Alergias:</strong> ${escapeHTML(
                p.allergies
              )}</span>`
            : ""
        }
        ${
          p.medicalId
            ? `<span class="px-2.5 py-1 rounded-xl bg-white/85 border border-pearl"><strong>RUT/ID:</strong> ${escapeHTML(
                p.medicalId
              )}</span>`
            : ""
        }
        ${
          p.insurance
            ? `<span class="px-2.5 py-1 rounded-xl bg-white/85 border border-pearl"><strong>Previsión:</strong> ${escapeHTML(
                p.insurance
              )}</span>`
            : ""
        }
      </div>
      ${
        contacts.length > 0
          ? `<div class="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-0.5">
              ${contacts
                .map(
                  (ct) => `
                <a
                  href="tel:${escapeHTML(ct.phone.replace(/\s+/g, ""))}"
                  class="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-white/90 border border-pearl hover:border-skyPastel text-xs transition"
                >
                  <div class="min-w-0">
                    <span class="block text-[10px] font-bold text-muted">${escapeHTML(
                      ct.role
                    )}</span>
                    <span class="block font-bold text-ink truncate">${escapeHTML(
                      ct.name || ct.phone
                    )}</span>
                  </div>
                  <span class="px-2.5 py-1 rounded-lg bg-skySoft text-inkDark font-bold text-[11px] shrink-0">📞 Llamar</span>
                </a>
              `
                )
                .join("")}
            </div>`
          : ""
      }
    </div>
  `;
}

/* ============================================================================
   SUB-VISTA: BITÁCORA RÁPIDA DE FIEBRE, MEDICAMENTOS Y SÍNTOMAS
   ============================================================================ */

function getNowTimeHHMM() {
  const now = new Date();
  return `${String(now.getHours()).padStart(2, "0")}:${String(
    now.getMinutes()
  ).padStart(2, "0")}`;
}

function formatRelativeTime(dateISO, timeStr) {
  const dt = parseLocalDateTime(dateISO, timeStr || "00:00");
  if (!dt) return "";
  const diffMin = Math.round((Date.now() - dt.getTime()) / 60000);
  if (diffMin < 0) return "Programado";
  if (diffMin < 2) return "Hace instantes";
  if (diffMin < 60) return `Hace ${diffMin} min`;
  const hrs = Math.floor(diffMin / 60);
  const remMin = diffMin % 60;
  if (hrs < 24) {
    return remMin > 0 ? `Hace ${hrs}h ${remMin}m` : `Hace ${hrs}h`;
  }
  const days = Math.floor(hrs / 24);
  return days === 1 ? "Ayer" : `Hace ${days} días`;
}

function getNextDoseLabel(dateISO, timeStr, intervalHours) {
  const hrs = Number(intervalHours);
  if (!hrs || Number.isNaN(hrs)) return "";
  const dt = parseLocalDateTime(dateISO, timeStr || "00:00");
  if (!dt) return "";
  const next = new Date(dt.getTime() + hrs * 3600000);
  const hh = String(next.getHours()).padStart(2, "0");
  const mm = String(next.getMinutes()).padStart(2, "0");
  const isSameDay = next.toDateString() === new Date().toDateString();
  return isSameDay ? `Próxima dosis: ${hh}:${mm} hrs` : `Próxima dosis: ${next.toLocaleDateString("es-ES", { day: "numeric", month: "short" })} ${hh}:${mm}`;
}

function switchHomeSubtab(subtab) {
  const valid = ["feedings", "diapers", "appointments", "health"];
  state.homeSubtab = valid.includes(subtab) ? subtab : "appointments";
  document.querySelectorAll("[data-home-subtab]").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.homeSubtab === state.homeSubtab);
  });
  document
    .getElementById("subtab-feedings-view")
    .classList.toggle("hidden", state.homeSubtab !== "feedings");
  document
    .getElementById("subtab-diapers-view")
    .classList.toggle("hidden", state.homeSubtab !== "diapers");
  document
    .getElementById("subtab-appointments-view")
    .classList.toggle("hidden", state.homeSubtab !== "appointments");
  document
    .getElementById("subtab-health-view")
    .classList.toggle("hidden", state.homeSubtab !== "health");
  updateDailyFeedingAlertBanner();
}

/* ============================================================================
   SUB-VISTA 0: CHECK DIARIO DE TOMAS, GOTITAS, APP BADGE Y PUSH (FCM)
   ============================================================================ */

function getDayFeedingDoc(dateISO) {
  const existing = state.dailyFeedingsMap[dateISO];
  const feedings = Array.isArray(existing?.feedings)
    ? existing.feedings
        .map((f) => ({ ...f, drops: Array.isArray(f.drops) ? [...f.drops] : [] }))
        .sort((a, b) => (a.time || "").localeCompare(b.time || ""))
    : [];
  const diapers = Array.isArray(existing?.diapers)
    ? existing.diapers
        .map((d) => ({ ...d }))
        .sort((a, b) => (a.time || "").localeCompare(b.time || ""))
    : [];
  return {
    date: dateISO,
    feedings,
    drops: {
      acevit: { done: false, time: "", by: "", ...(existing?.drops?.acevit || {}) },
      zinc: { done: false, time: "", by: "", ...(existing?.drops?.zinc || {}) },
      iron: { done: false, time: "", by: "", ...(existing?.drops?.iron || {}) },
    },
    diapers,
  };
}

function getLatestFeedingAcrossDays() {
  let latest = null;
  Object.values(state.dailyFeedingsMap).forEach((dayDoc) => {
    (dayDoc.feedings || []).forEach((f) => {
      const ts =
        Number(f.timestampMs) ||
        parseLocalDateTime(dayDoc.date, f.time || "00:00")?.getTime() ||
        0;
      if (!latest || ts > latest.timestampMs) {
        latest = {
          ...f,
          date: dayDoc.date,
          timestampMs: ts,
        };
      }
    });
  });
  return latest;
}

async function saveFeedingSettings(partial) {
  const next = {
    ...DEFAULT_FEEDING_SETTINGS,
    ...state.feedingSettings,
    ...partial,
  };
  state.feedingSettings = next;
  if (state.mode === "firebase") {
    return awaitFirestoreWrite(
      setDoc(
        doc(getFamilyRef(), "meta", "feedingSettings"),
        {
          ...next,
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      )
    );
  } else {
    saveDemoData();
    renderFeedings();
    return { synced: true, queued: false };
  }
}

async function syncLatestFeedingMeta() {
  const latest = getLatestFeedingAcrossDays();
  const prevLatestMs = Number(state.feedingSettings.lastFeedingAtMs) || 0;
  const nextLatestMs = latest?.timestampMs || 0;
  const settingsPatch = {
    lastFeedingAtMs: nextLatestMs,
    lastFeedingTime: latest?.time || "",
    lastFeedingDate: latest?.date || "",
    lastFeedingType: latest?.type || "",
  };
  if (nextLatestMs > prevLatestMs) {
    settingsPatch.lastIntervalAlertForMs = 0;
    settingsPatch.lastIntervalRepeatForMs = 0;
  }
  await saveFeedingSettings(settingsPatch);
}

/**
 * Escritura atómica libre de conflictos (arrayUnion) al añadir una toma nueva.
 * Si mamá y papá registran tomas sin señal el mismo día, Firestore las fusiona
 * sin sobrescribir las del otro al recuperar cobertura.
 */
async function appendDailyFeedingEntry(dateISO, entry, autoDrops = []) {
  const dayDoc = getDayFeedingDoc(dateISO);
  dayDoc.feedings.push(entry);
  const dropPatch = {};
  autoDrops.forEach((dropKey) => {
    if (!dayDoc.drops[dropKey]?.done) {
      const val = {
        done: true,
        time: entry.time,
        by: state.user?.email || "",
      };
      dayDoc.drops[dropKey] = val;
      dropPatch[dropKey] = val;
    }
  });
  state.dailyFeedingsMap[dateISO] = dayDoc;
  renderFeedings();

  let res = { synced: true, queued: false };
  if (state.mode === "firebase") {
    const payload = {
      date: dateISO,
      feedings: arrayUnion(entry),
      updatedAt: serverTimestamp(),
      updatedBy: state.user?.email || "",
    };
    if (Object.keys(dropPatch).length > 0) {
      payload.drops = dropPatch;
    }
    res = await awaitFirestoreWrite(
      setDoc(doc(getFamilyRef(), "dailyFeedings", dateISO), payload, { merge: true })
    );
  } else {
    saveDemoData();
  }

  await syncLatestFeedingMeta();
  renderFeedings();
  return res;
}

/**
 * Escritura atómica libre de conflictos (arrayUnion) al añadir un pañal nuevo.
 */
async function appendDailyDiaperEntry(dateISO, entry) {
  const dayDoc = getDayFeedingDoc(dateISO);
  dayDoc.diapers.push(entry);
  state.dailyFeedingsMap[dateISO] = dayDoc;
  renderDiapers();

  let res = { synced: true, queued: false };
  if (state.mode === "firebase") {
    res = await awaitFirestoreWrite(
      setDoc(
        doc(getFamilyRef(), "dailyFeedings", dateISO),
        {
          date: dateISO,
          diapers: arrayUnion(entry),
          updatedAt: serverTimestamp(),
          updatedBy: state.user?.email || "",
        },
        { merge: true }
      )
    );
  } else {
    saveDemoData();
  }
  renderDiapers();
  return res;
}

/**
 * Actualización atómica de una sola gotita sin pisar otras gotitas ni arreglos offline.
 */
async function toggleDailyDropAtomic(dateISO, dropKey, nextValue) {
  const dayDoc = getDayFeedingDoc(dateISO);
  dayDoc.drops[dropKey] = nextValue;
  state.dailyFeedingsMap[dateISO] = dayDoc;
  renderFeedings();

  if (state.mode === "firebase") {
    return awaitFirestoreWrite(
      setDoc(
        doc(getFamilyRef(), "dailyFeedings", dateISO),
        {
          date: dateISO,
          drops: { [dropKey]: nextValue },
          updatedAt: serverTimestamp(),
          updatedBy: state.user?.email || "",
        },
        { merge: true }
      )
    );
  } else {
    saveDemoData();
    return { synced: true, queued: false };
  }
}

async function saveDayFeedingDoc(dateISO, dayDoc, { syncLatest = true } = {}) {
  dayDoc.feedings.sort((a, b) => (a.time || "").localeCompare(b.time || ""));
  if (Array.isArray(dayDoc.diapers)) {
    dayDoc.diapers.sort((a, b) => (a.time || "").localeCompare(b.time || ""));
  } else {
    dayDoc.diapers = [];
  }
  state.dailyFeedingsMap[dateISO] = dayDoc;
  renderFeedings();
  renderDiapers();

  let res = { synced: true, queued: false };
  if (state.mode === "firebase") {
    res = await awaitFirestoreWrite(
      setDoc(
        doc(getFamilyRef(), "dailyFeedings", dateISO),
        {
          date: dateISO,
          feedings: dayDoc.feedings,
          drops: dayDoc.drops,
          diapers: dayDoc.diapers,
          updatedAt: serverTimestamp(),
          updatedBy: state.user?.email || "",
        },
        { merge: true }
      )
    );
  } else {
    saveDemoData();
  }

  if (syncLatest) {
    await syncLatestFeedingMeta();
  }

  renderFeedings();
  renderDiapers();
  return res;
}

function getTodayPendingFeedingsSummary() {
  const todayISO = getTodayISO();
  const docToday = getDayFeedingDoc(todayISO);
  const cfg = state.feedingSettings || DEFAULT_FEEDING_SETTINGS;

  const formulaTarget = Number(cfg.formulaTargetCount) || 0;
  const formulaMlTarget = Number(cfg.formulaTargetMl) || 120;
  const formulaDone = docToday.feedings.filter((f) => f.type === "formula").length;
  const remainingFormulas = Math.max(0, formulaTarget - formulaDone);

  const missingDrops = DROP_DEFINITIONS.filter((d) => !docToday.drops[d.key]?.done);
  const totalPending = remainingFormulas + missingDrops.length;

  const missingParts = [];
  if (remainingFormulas > 0) {
    missingParts.push(
      `${remainingFormulas} ${
        remainingFormulas === 1 ? "fórmula" : "fórmulas"
      } (${formulaMlTarget} ml)`
    );
  }
  missingDrops.forEach((d) => missingParts.push(d.label.split(" ")[0]));

  return {
    totalPending,
    remainingFormulas,
    formulaDone,
    formulaTarget,
    missingDrops,
    missingParts,
  };
}

function updateAppBadgeCount(pendingCount) {
  if (!("setAppBadge" in navigator)) return;
  try {
    if (pendingCount > 0) {
      navigator.setAppBadge(pendingCount).catch(() => {});
    } else if ("clearAppBadge" in navigator) {
      navigator.clearAppBadge().catch(() => {});
    }
  } catch (_) {}
}

function isDayRoutineComplete(dateISO) {
  const docDay = state.dailyFeedingsMap[dateISO];
  if (!docDay) return false;
  const cfg = state.feedingSettings || DEFAULT_FEEDING_SETTINGS;
  const formulaTarget = Math.max(0, Number(cfg.formulaTargetCount) || 2);
  const formulaDone = (docDay.feedings || []).filter(
    (f) => f.type === "formula"
  ).length;
  const allDropsDone = DROP_DEFINITIONS.every((d) =>
    Boolean(docDay.drops?.[d.key]?.done)
  );
  return formulaDone >= formulaTarget && allDropsDone;
}

function computeDailyRoutineStreak() {
  const todayISO = getTodayISO();
  let streak = 0;
  let cursor = isDayRoutineComplete(todayISO)
    ? todayISO
    : addDaysToISO(todayISO, -1);

  for (let i = 0; i < 60; i++) {
    if (isDayRoutineComplete(cursor)) {
      streak++;
      cursor = addDaysToISO(cursor, -1);
    } else {
      break;
    }
  }
  return streak;
}

function renderHeroDailyHearts(summary) {
  const rowEl = document.getElementById("hero-hearts-row");
  const statusEl = document.getElementById("hero-hearts-status");
  const streakEl = document.getElementById("hero-streak-count");
  const streakBtn = document.getElementById("btn-hero-streak");
  if (!rowEl) return;

  const todayDoc = getDayFeedingDoc(getTodayISO());
  const formulaTarget = Math.max(1, Number(summary.formulaTarget) || 2);
  const formulaFilled = Math.min(formulaTarget, summary.formulaDone);
  const dropsDoneCount = DROP_DEFINITIONS.filter((d) =>
    Boolean(todayDoc.drops[d.key]?.done)
  ).length;

  const totalSlots = formulaTarget + DROP_DEFINITIONS.length;
  const completedSlots = formulaFilled + dropsDoneCount;

  const heartSvgFilled = `<svg class="w-5 h-5" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M11.645 20.91l-.007-.003-.022-.012a15.247 15.247 0 01-.383-.218 25.18 25.18 0 01-4.244-3.17C4.688 15.36 2.25 12.174 2.25 8.25 2.25 5.322 4.714 3 7.688 3A5.5 5.5 0 0112 5.052 5.5 5.5 0 0116.313 3c2.973 0 5.437 2.322 5.437 5.25 0 3.925-2.438 7.111-4.739 9.256a25.175 25.175 0 01-4.244 3.17 15.247 15.247 0 01-.383.219l-.022.012-.007.004-.003.001a.752.752 0 01-.704 0l-.003-.001z"/></svg>`;
  const heartSvgEmpty = `<svg class="w-5 h-5" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M11.645 20.91l-.007-.003-.022-.012a15.247 15.247 0 01-.383-.218 25.18 25.18 0 01-4.244-3.17C4.688 15.36 2.25 12.174 2.25 8.25 2.25 5.322 4.714 3 7.688 3A5.5 5.5 0 0112 5.052 5.5 5.5 0 0116.313 3c2.973 0 5.437 2.322 5.437 5.25 0 3.925-2.438 7.111-4.739 9.256a25.175 25.175 0 01-4.244 3.17 15.247 15.247 0 01-.383.219l-.022.012-.007.004-.003.001a.752.752 0 01-.704 0l-.003-.001z"/></svg>`;

  const heartsHtml = [];
  for (let i = 0; i < formulaTarget; i++) {
    const filled = i < formulaFilled;
    heartsHtml.push(
      `<span class="hero-heart ${
        filled ? "filled heart-formula" : "empty"
      }" title="Fórmula #${i + 1}">${
        filled ? heartSvgFilled : heartSvgEmpty
      }</span>`
    );
  }
  DROP_DEFINITIONS.forEach((drop) => {
    const filled = Boolean(todayDoc.drops[drop.key]?.done);
    heartsHtml.push(
      `<span class="hero-heart ${
        filled ? "filled" : "empty"
      }" title="${escapeHTML(drop.label)}">${
        filled ? heartSvgFilled : heartSvgEmpty
      }</span>`
    );
  });
  rowEl.innerHTML = heartsHtml.join("");

  if (statusEl) {
    if (summary.totalPending === 0) {
      statusEl.textContent = "✨ ¡Listo!";
      statusEl.className =
        "text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-mintSoft text-[#14532D]";
    } else {
      const hint =
        summary.missingParts.length === 1
          ? `Falta ${summary.missingParts[0]}`
          : `${completedSlots}/${totalSlots} · Faltan ${summary.totalPending}`;
      statusEl.textContent = hint;
      statusEl.className =
        "text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-peachSoft text-[#7C2D12]";
    }
  }

  const streak = computeDailyRoutineStreak();
  if (streakEl) streakEl.textContent = String(streak);
  if (streakBtn) {
    streakBtn.title =
      streak === 1
        ? "1 día seguido con rutina completa"
        : `${streak} días seguidos con rutina completa`;
  }
}

function updateDailyFeedingAlertBanner() {
  const banner = document.getElementById("daily-feeding-alert-banner");
  const badge = document.getElementById("feedings-pending-badge");
  const summary = getTodayPendingFeedingsSummary();

  updateAppBadgeCount(summary.totalPending);
  renderHeroDailyHearts(summary);

  if (badge) {
    if (summary.totalPending > 0) {
      badge.textContent = summary.totalPending;
      badge.classList.remove("hidden");
    } else {
      badge.classList.add("hidden");
    }
  }

  if (!banner) return;
  // En la pantalla principal el Hero Stage ya muestra los corazones y el aviso;
  // mostramos el banner flotante en las pestañas clínicas (Crecimiento, Vacunas, Evolución, Recuerdos).
  const showBanner =
    summary.totalPending > 0 && state.activeTab !== "appointments";

  if (!showBanner) {
    banner.classList.add("hidden");
    banner.innerHTML = "";
    return;
  }

  banner.classList.remove("hidden");
  banner.innerHTML = `
    <div class="pastel-card-peach rounded-3xl px-4 py-3 flex items-center justify-between gap-3">
      <div class="min-w-0 text-xs leading-snug">
        <p class="font-extrabold text-[#7C2D12]">🍼 Pendiente hoy (${summary.totalPending})</p>
        <p class="text-[#9A3412] truncate mt-0.5">${escapeHTML(
          summary.missingParts.join(" · ")
        )}</p>
      </div>
      <button
        type="button"
        id="btn-jump-to-feedings"
        class="btn-primary px-3 py-1.5 text-xs shrink-0"
      >
        Ir a Tomas
      </button>
    </div>
  `;
}

function getShortUserName(email = "") {
  if (!email) return "";
  const lower = email.toLowerCase();
  if (lower.startsWith("cristophazard")) return "Papá";
  if (lower.startsWith("ce.carrasco")) return "Mamá";
  return email.split("@")[0];
}

function formatFeedingTypeLabel(entry, cfg = DEFAULT_FEEDING_SETTINGS) {
  if (!entry) return "Toma de leche";
  if (entry.type === "formula") {
    return `Refuerzo fórmula (${Number(entry.ml) || cfg.formulaTargetMl || 120} ml)`;
  }
  if (entry.type === "breast_bottle") {
    return `Materna extraída (${Number(entry.ml) || cfg.breastTargetMl || 120} ml)`;
  }
  return "Pecho directo";
}

function renderFeedings() {
  if (!state.selectedFeedingDate) {
    state.selectedFeedingDate = getTodayISO();
  }
  const todayISO = getTodayISO();
  const dateISO = state.selectedFeedingDate;
  const isToday = dateISO === todayISO;
  const dayDoc = getDayFeedingDoc(dateISO);
  const cfg = state.feedingSettings || DEFAULT_FEEDING_SETTINGS;

  // Actualizar banner y App Badge siempre con los datos de HOY
  updateDailyFeedingAlertBanner();

  const dayLabel = document.getElementById("feeding-day-label");
  const nextBtn = document.getElementById("btn-feeding-next-day");
  if (dayLabel) {
    const yesterdayISO = addDaysToISO(todayISO, -1);
    if (isToday) {
      dayLabel.textContent = `Hoy · ${formatDateES(dateISO, { day: "numeric", month: "short" })}`;
    } else if (dateISO === yesterdayISO) {
      dayLabel.textContent = `Ayer · ${formatDateES(dateISO, { day: "numeric", month: "short" })}`;
    } else {
      dayLabel.textContent = formatDateES(dateISO, {
        weekday: "short",
        day: "numeric",
        month: "short",
      });
    }
  }
  if (nextBtn) {
    nextBtn.disabled = dateISO >= todayISO;
  }

  // 1. Tarjeta de reloj de 3 horas y silencio nocturno
  const timerCard = document.getElementById("feeding-timer-card");
  if (timerCard) {
    const latest = getLatestFeedingAcrossDays();
    const intervalHrs = Number(cfg.intervalHours) || 3;
    const quietStr = `${String(cfg.quietStartHour ?? 0).padStart(2, "0")}:00–${String(
      cfg.quietEndHour ?? 8
    ).padStart(2, "0")}:00`;

    if (latest && latest.timestampMs) {
      const elapsedMin = Math.max(0, Math.round((Date.now() - latest.timestampMs) / 60000));
      const isOverdue = elapsedMin >= intervalHrs * 60;
      const hrs = Math.floor(elapsedMin / 60);
      const mins = elapsedMin % 60;
      const elapsedTxt =
        hrs > 0 ? `${hrs}h ${mins}m` : `${mins} min`;
      const nextDt = new Date(latest.timestampMs + intervalHrs * 3600000);
      const nextHHMM = `${String(nextDt.getHours()).padStart(2, "0")}:${String(
        nextDt.getMinutes()
      ).padStart(2, "0")}`;

      timerCard.innerHTML = `
        <div class="rounded-3xl p-4 ${
          isOverdue ? "pastel-card-peach" : "pastel-card-lavender"
        } space-y-1.5">
          <div class="flex items-center justify-between gap-2">
            <span class="text-xs font-extrabold ${
              isOverdue ? "text-[#7C2D12]" : "text-[#4C1D95]"
            }">
              ${isOverdue ? "⏰ Pasaron más de " + intervalHrs + "h sin registrar toma" : "⏱️ Próxima toma estimada"}
            </span>
            <span class="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-white/85 text-ink border border-pearl">
              🌙 ${quietStr}
            </span>
          </div>
          <p class="text-xs text-ink">
            Última toma: <strong>${escapeHTML(
              formatFeedingTypeLabel(latest, cfg)
            )}</strong> a las <strong>${escapeHTML(latest.time)} hrs</strong> (hace ${escapeHTML(
        elapsedTxt
      )}) · Sugerida: <strong>${nextHHMM} hrs</strong>.
          </p>
        </div>
      `;
    } else {
      timerCard.innerHTML = `
        <div class="pastel-card-lavender rounded-3xl p-4 flex items-center justify-between gap-2 text-xs">
          <span class="text-ink font-semibold">Registra la primera toma para activar el contador de ${intervalHrs}h.</span>
          <span class="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-white/85 text-ink border border-pearl shrink-0">🌙 ${quietStr}</span>
        </div>
      `;
    }
  }

  // 2. Tarjeta principal: Leche Materna (protagonista) + Refuerzos de Fórmula (meta médica diaria)
  const formulaCard = document.getElementById("feeding-formula-card");
  if (formulaCard) {
    const breastStdMl = Number(cfg.breastTargetMl) || 120;
    const targetCount = Number(cfg.formulaTargetCount) || 2;
    const targetMl = Number(cfg.formulaTargetMl) || 120;

    const breastBottleList = dayDoc.feedings.filter((f) => f.type === "breast_bottle");
    const breastDirectList = dayDoc.feedings.filter((f) => f.type === "breast");
    const breastTotalCount = breastBottleList.length + breastDirectList.length;
    const breastBottleMl = breastBottleList.reduce(
      (acc, f) => acc + (Number(f.ml) || breastStdMl),
      0
    );

    const formulaList = dayDoc.feedings.filter((f) => f.type === "formula");
    const totalFormulaMl = formulaList.reduce((acc, f) => acc + (Number(f.ml) || 0), 0);
    const totalMeasuredMl = breastBottleMl + totalFormulaMl;
    const goalMet = formulaList.length >= targetCount;

    const breastSummaryLine =
      breastTotalCount > 0
        ? [
            breastBottleList.length > 0
              ? `Extraída: ${breastBottleList.length} (${breastBottleMl} ml)`
              : "",
            breastDirectList.length > 0
              ? `Pecho directo: ${breastDirectList.length}`
              : "",
          ]
            .filter(Boolean)
            .join(" · ")
        : `Alimento principal · Estándar ${breastStdMl} ml`;

    const slotsHtml = Array.from({ length: Math.max(targetCount, formulaList.length) })
      .map((_, idx) => {
        const entry = formulaList[idx];
        if (entry) {
          const dropsTxt =
            entry.drops?.length > 0
              ? ` · Gotas: ${entry.drops
                  .map((k) => DROP_DEFINITIONS.find((d) => d.key === k)?.label.split(" ")[0] || k)
                  .join(", ")}`
              : "";
          return `
            <div class="flex items-center justify-between gap-2 rounded-2xl pastel-card-mint px-3.5 py-2.5">
              <div class="min-w-0">
                <p class="text-xs font-extrabold text-[#14532D]">
                  ✓ Refuerzo #${idx + 1} · ${Number(entry.ml) || targetMl} ml
                </p>
                <p class="text-[11px] text-muted truncate">
                  ${escapeHTML(entry.time)} hrs${escapeHTML(dropsTxt)}${
            entry.by ? ` · ${escapeHTML(getShortUserName(entry.by))}` : ""
          }
                </p>
              </div>
              <button
                type="button"
                data-action="edit-feeding"
                data-id="${escapeHTML(entry.id)}"
                class="px-2.5 py-1 rounded-full bg-white/85 text-[11px] font-bold text-ink border border-pearl shrink-0"
              >
                Editar
              </button>
            </div>
          `;
        }
        return `
          <button
            type="button"
            data-action="quick-formula-slot"
            class="w-full flex items-center justify-between gap-2 rounded-2xl bg-ivory hover:bg-skySoft/60 border border-dashed border-skyPastel/80 px-3.5 py-2.5 text-left transition"
          >
            <div class="flex items-center gap-2.5">
              <span class="w-4 h-4 rounded-md border-2 border-skyStrong bg-white shrink-0"></span>
              <div>
                <p class="text-xs font-bold text-ink">Refuerzo fórmula #${idx + 1} (${targetMl} ml)</p>
                <p class="text-[11px] text-muted">Toca para marcar ahora (${getNowTimeHHMM()} hrs)</p>
              </div>
            </div>
            <span class="text-xs font-extrabold text-skyStrong">+ Marcar</span>
          </button>
        `;
      })
      .join("");

    formulaCard.innerHTML = `
      <!-- Bloque protagonista: Leche Materna -->
      <div class="space-y-3">
        <div class="flex items-start justify-between gap-2">
          <div>
            <h3 class="font-display text-base font-extrabold text-ink">
              💛 Leche Materna
            </h3>
            <p class="text-[11px] text-muted mt-0.5">
              ${escapeHTML(breastSummaryLine)}
            </p>
          </div>
          <span class="text-[11px] font-extrabold px-2.5 py-1 rounded-full bg-lavenderSoft text-[#4C1D95] border border-lavender/60 shrink-0">
            ${
              breastBottleMl > 0
                ? `${breastBottleMl} ml${breastDirectList.length > 0 ? ` + ${breastDirectList.length}p` : ""}`
                : `${breastTotalCount} ${breastTotalCount === 1 ? "toma" : "tomas"}`
            }
          </span>
        </div>

        <div class="grid grid-cols-2 gap-2">
          <button
            type="button"
            data-action="quick-breast-bottle"
            class="btn-primary btn-pill py-2.5 px-3 text-xs inline-flex items-center justify-center gap-1.5"
          >
            <span>💛 Materna (${breastStdMl} ml)</span>
          </button>
          <button
            type="button"
            data-action="quick-breast"
            class="btn-lavender btn-pill py-2.5 px-3 text-xs inline-flex items-center justify-center gap-1.5"
          >
            <span>🤱 Pecho directo</span>
          </button>
        </div>

        <button
          type="button"
          data-action="open-custom-feeding"
          class="btn-secondary btn-pill w-full py-2 px-3 text-xs inline-flex items-center justify-center gap-1.5"
        >
          <span>+ Personalizar toma (otros ml, hora o gotitas)</span>
        </button>
      </div>

      <!-- Separador suave -->
      <div class="border-t border-pearl pt-3 space-y-2.5">
        <div class="flex items-center justify-between gap-2">
          <div>
            <h4 class="font-display text-sm font-extrabold text-ink">
              🍼 Refuerzos de Fórmula
            </h4>
            <p class="text-[11px] text-muted">
              Indicación diaria: ${formulaList.length}/${targetCount} (${totalFormulaMl} ml)${
      totalMeasuredMl > 0 ? ` · Total día: ${totalMeasuredMl} ml` : ""
    }
            </p>
          </div>
          <span class="text-[11px] font-extrabold px-2.5 py-0.5 rounded-full shrink-0 ${
            goalMet
              ? "bg-mintSoft text-[#14532D] border border-mint"
              : "bg-peachSoft text-[#7C2D12] border border-peach"
          }">
            ${goalMet ? "✓ Listos" : `Faltan ${targetCount - formulaList.length}`}
          </span>
        </div>

        <div class="space-y-2">${slotsHtml}</div>
      </div>
    `;
  }

  // 3. Tarjeta de Gotitas del Día (Acevit, Zinc, Hierro)
  const dropsCard = document.getElementById("feeding-drops-card");
  if (dropsCard) {
    const doneCount = DROP_DEFINITIONS.filter((d) => dayDoc.drops[d.key]?.done).length;
    dropsCard.innerHTML = `
      <div class="flex items-center justify-between gap-2">
        <div>
          <h3 class="font-display text-base font-extrabold text-ink">
            💧 Gotitas del Día
          </h3>
          <p class="text-[11px] text-muted">
            Toca para marcar o desmarcar (se sincronizan con las tomas)
          </p>
        </div>
        <span class="text-[11px] font-extrabold px-2.5 py-1 rounded-full ${
          doneCount === DROP_DEFINITIONS.length
            ? "bg-mintSoft text-[#14532D] border border-mint"
            : "bg-peachSoft text-[#7C2D12] border border-peach"
        }">
          ${doneCount}/${DROP_DEFINITIONS.length} listas
        </span>
      </div>

      <div class="space-y-2">
        ${DROP_DEFINITIONS.map((drop) => {
          const st = dayDoc.drops[drop.key] || {};
          const checked = Boolean(st.done);
          return `
            <button
              type="button"
              data-action="toggle-daily-drop"
              data-drop-key="${drop.key}"
              class="w-full flex items-center justify-between gap-3 rounded-2xl px-3.5 py-3 text-left transition ${
                checked
                  ? "pastel-card-mint"
                  : "bg-ivory border border-pearl hover:border-peach"
              }"
            >
              <div class="flex items-center gap-3 min-w-0">
                <span class="w-5 h-5 rounded-md flex items-center justify-center text-xs font-extrabold shrink-0 ${
                  checked
                    ? "bg-[#22C55E] text-white"
                    : "border-2 border-peach bg-white"
                }">
                  ${checked ? "✓" : ""}
                </span>
                <div class="min-w-0">
                  <p class="text-xs font-extrabold text-ink">${drop.icon} ${drop.label}</p>
                  <p class="text-[11px] text-muted truncate">
                    ${
                      checked
                        ? `Dada${st.time ? ` a las ${escapeHTML(st.time)} hrs` : ""}${
                            st.by ? ` · ${escapeHTML(getShortUserName(st.by))}` : ""
                          }`
                        : drop.desc
                    }
                  </p>
                </div>
              </div>
              <span class="text-[11px] font-bold shrink-0 ${
                checked ? "text-[#14532D]" : "text-[#7C2D12]"
              }">
                ${checked ? "Lista" : "Pendiente"}
              </span>
            </button>
          `;
        }).join("")}
      </div>
    `;
  }

  // 4. Cronología de tomas del día
  const timelineEl = document.getElementById("feeding-timeline-list");
  const countEl = document.getElementById("feeding-day-count");
  if (countEl) countEl.textContent = dayDoc.feedings.length;

  if (timelineEl) {
    if (dayDoc.feedings.length === 0) {
      timelineEl.innerHTML = `
        <div class="pastel-card p-5 text-center text-xs text-muted">
          Aún no hay tomas registradas este día. Usa los checks rápidos arriba para anotar en un toque.
        </div>
      `;
    } else {
      const descFeedings = [...dayDoc.feedings].reverse();
      timelineEl.innerHTML = descFeedings
        .map((f) => {
          const isFormula = f.type === "formula";
          const isBreastBottle = f.type === "breast_bottle";
          const pillCls = isBreastBottle
            ? "bg-lavenderSoft text-[#4C1D95] border border-lavender/70"
            : isFormula
            ? "bg-skySoft text-inkDark border border-skyPastel/70"
            : "bg-lavenderSoft/80 text-[#5B21B6] border border-lavender/60";
          const pillLabel = isBreastBottle
            ? `💛 Materna · ${Number(f.ml) || cfg.breastTargetMl || 120} ml`
            : isFormula
            ? `🍼 Refuerzo fórmula · ${Number(f.ml) || cfg.formulaTargetMl || 120} ml`
            : "🤱 Pecho directo";
          const dropsBadges = (f.drops || [])
            .map((k) => {
              const def = DROP_DEFINITIONS.find((d) => d.key === k);
              return def
                ? `<span class="text-[10px] font-bold px-2 py-0.5 rounded-full bg-mintSoft text-[#14532D] border border-mint/70">${def.icon} ${def.label.split(" ")[0]}</span>`
                : "";
            })
            .join("");

          return `
            <article class="pastel-card p-3.5 flex items-start justify-between gap-2">
              <div class="min-w-0 space-y-1">
                <div class="flex flex-wrap items-center gap-1.5">
                  <span class="text-[11px] font-extrabold px-2.5 py-0.5 rounded-full ${pillCls}">
                    ${pillLabel}
                  </span>
                  <span class="text-xs font-extrabold text-ink">${escapeHTML(f.time)} hrs</span>
                  ${
                    f.by
                      ? `<span class="text-[11px] text-muted">· ${escapeHTML(getShortUserName(f.by))}</span>`
                      : ""
                  }
                </div>
                ${dropsBadges ? `<div class="flex flex-wrap gap-1">${dropsBadges}</div>` : ""}
                ${
                  f.notes
                    ? `<p class="text-[11px] text-muted">${escapeHTML(f.notes)}</p>`
                    : ""
                }
              </div>
              <div class="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  data-action="edit-feeding"
                  data-id="${escapeHTML(f.id)}"
                  class="px-2 py-1 rounded-xl text-[11px] font-semibold text-muted hover:bg-slate-100 hover:text-ink"
                >
                  Editar
                </button>
                <button
                  type="button"
                  data-action="delete-feeding"
                  data-id="${escapeHTML(f.id)}"
                  class="px-2 py-1 rounded-xl text-[11px] font-semibold text-rose-500 hover:bg-rose-50"
                >
                  Eliminar
                </button>
              </div>
            </article>
          `;
        })
        .join("");
    }
  }

  // 5. Resumen semanal (últimos 7 días: Materna + Refuerzos fórmula + Gotas)
  const weeklyCard = document.getElementById("feeding-weekly-card");
  if (weeklyCard) {
    const targetCount = Number(cfg.formulaTargetCount) || 2;
    const days = [];
    for (let offset = 6; offset >= 0; offset--) {
      const dISO = addDaysToISO(todayISO, -offset);
      const dDoc = getDayFeedingDoc(dISO);
      const mCount = dDoc.feedings.filter(
        (f) => f.type === "breast_bottle" || f.type === "breast"
      ).length;
      const fCount = dDoc.feedings.filter((f) => f.type === "formula").length;
      const drCount = DROP_DEFINITIONS.filter((d) => dDoc.drops[d.key]?.done).length;
      const complete = fCount >= targetCount && drCount === DROP_DEFINITIONS.length;
      const dt = parseLocalDate(dISO);
      const wd = dt
        ? dt.toLocaleDateString("es-ES", { weekday: "short" }).replace(".", "").slice(0, 2)
        : "";
      days.push({ dISO, wd, mCount, fCount, drCount, complete });
    }

    weeklyCard.innerHTML = `
      <div class="flex items-center justify-between gap-2">
        <h3 class="font-display text-sm font-extrabold text-ink">Resumen últimos 7 días</h3>
        <span class="text-[10px] text-muted">💛 Mat · 🍼 Ref · 💧 Gotas</span>
      </div>
      <div class="grid grid-cols-7 gap-1.5">
        ${days
          .map(
            (d) => `
          <button
            type="button"
            data-action="select-feeding-day"
            data-date="${d.dISO}"
            class="rounded-2xl py-2 px-0.5 text-center border transition ${
              d.dISO === dateISO ? "ring-2 ring-skyStrong " : ""
            }${
              d.complete
                ? "pastel-card-mint"
                : d.mCount > 0 || d.fCount > 0 || d.drCount > 0
                ? "bg-skySoft/70 border-skyPastel/60"
                : "bg-ivory border-pearl"
            }"
          >
            <span class="block text-[10px] font-bold uppercase text-muted">${escapeHTML(d.wd)}</span>
            <span class="block text-[10px] font-extrabold text-[#4C1D95] mt-0.5">💛${d.mCount}</span>
            <span class="block text-[10px] font-bold text-ink">${d.fCount}/${targetCount}</span>
            <span class="block text-[10px] font-bold ${
              d.drCount === 3 ? "text-[#15803D]" : "text-muted"
            }">💧${d.drCount}</span>
          </button>
        `
          )
          .join("")}
      </div>
    `;
  }
}

function setFeedingFormType(type) {
  const valid = ["breast_bottle", "breast", "formula"];
  const normalized = valid.includes(type) ? type : "breast_bottle";
  document.getElementById("feeding-type").value = normalized;
  document.querySelectorAll("[data-feeding-type-btn]").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.feedingTypeBtn === normalized);
  });
  const mlWrap = document.getElementById("feeding-ml-wrap");
  if (mlWrap) mlWrap.classList.toggle("hidden", normalized === "breast");
  const mlInput = document.getElementById("feeding-ml");
  if (mlInput && normalized !== "breast" && !mlInput.value) {
    const cfg = state.feedingSettings || DEFAULT_FEEDING_SETTINGS;
    mlInput.value =
      normalized === "formula"
        ? cfg.formulaTargetMl || 120
        : cfg.breastTargetMl || 120;
  }
}

function openFeedingModal(entry = null, defaultType = "breast_bottle") {
  const cfg = state.feedingSettings || DEFAULT_FEEDING_SETTINGS;
  const resolvedType = entry?.type || defaultType;
  document.getElementById("modal-feeding-title").textContent = entry
    ? "Editar Toma de Leche"
    : "Registrar Toma de Leche";
  document.getElementById("feeding-id").value = entry?.id || "";
  document.getElementById("feeding-date").value =
    state.selectedFeedingDate || getTodayISO();
  document.getElementById("feeding-time").value = entry?.time || getNowTimeHHMM();
  document.getElementById("feeding-ml").value =
    entry?.ml ||
    (resolvedType === "formula"
      ? cfg.formulaTargetMl || 120
      : cfg.breastTargetMl || 120);
  document.getElementById("feeding-drop-acevit").checked = Boolean(
    entry?.drops?.includes("acevit")
  );
  document.getElementById("feeding-drop-zinc").checked = Boolean(
    entry?.drops?.includes("zinc")
  );
  document.getElementById("feeding-drop-iron").checked = Boolean(
    entry?.drops?.includes("iron")
  );
  document.getElementById("feeding-notes").value = entry?.notes || "";
  setFeedingFormType(resolvedType);
  openModal("modal-feeding");
}

function openFeedingSettingsModal() {
  const cfg = state.feedingSettings || DEFAULT_FEEDING_SETTINGS;
  const breastMlEl = document.getElementById("cfg-breast-ml");
  if (breastMlEl) breastMlEl.value = cfg.breastTargetMl ?? 120;
  document.getElementById("cfg-formula-count").value = cfg.formulaTargetCount ?? 2;
  document.getElementById("cfg-formula-ml").value = cfg.formulaTargetMl ?? 120;
  document.getElementById("cfg-interval-hours").value = cfg.intervalHours ?? 3;
  document.getElementById("cfg-wrapup-hour").value = String(cfg.dailyWrapUpHour ?? 21);
  document.getElementById("cfg-quiet-start").value = String(cfg.quietStartHour ?? 0);
  document.getElementById("cfg-quiet-end").value = String(cfg.quietEndHour ?? 8);
  document.getElementById("cfg-morning-mode").value = cfg.morningMode || "after_first";
  updatePushSettingsUI();
  openModal("modal-feeding-settings");
}

function switchFoodSubview(view) {
  state.foodSubview = view === "solids" ? "solids" : "milk";
  document.querySelectorAll("[data-food-subview]").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.foodSubview === state.foodSubview);
  });
  const milkEl = document.getElementById("food-subview-milk");
  const solidsEl = document.getElementById("food-subview-solids");
  if (milkEl) milkEl.classList.toggle("hidden", state.foodSubview !== "milk");
  if (solidsEl) solidsEl.classList.toggle("hidden", state.foodSubview !== "solids");
  if (state.foodSubview === "solids") renderSolids();
}

/* ============================================================================
   SUB-VISTA 0B: CONSULTOR IA DE PAPILLAS (MINSAL/OMS), CONGELADOR Y RECETARIO
   ============================================================================ */

async function saveTestedFoodsList(foods) {
  const clean = [...new Set(foods.map((f) => String(f).trim()).filter(Boolean))];
  state.testedFoods = clean;
  renderSolids();
  if (state.mode === "firebase") {
    return awaitFirestoreWrite(
      setDoc(
        doc(getFamilyRef(), "meta", "solidsProfile"),
        {
          foods: clean,
          updatedAt: serverTimestamp(),
          updatedBy: state.user?.email || "",
        },
        { merge: true }
      )
    );
  } else {
    saveDemoData();
    return { synced: true, queued: false };
  }
}

function getRecipeMealBadge(mealType) {
  if (mealType === "postre_fruta") {
    return { label: "🍎 Postre fruta", cls: "bg-peachSoft text-[#7C2D12] border border-peach/70" };
  }
  if (mealType === "cena_suave") {
    return { label: "🌙 Cena suave", cls: "bg-lavenderSoft text-[#4C1D95] border border-lavender/70" };
  }
  return { label: "🥣 Papilla salada", cls: "bg-mintSoft text-[#14532D] border border-mint/70" };
}

function getDaysSinceISO(dateISO) {
  if (!dateISO) return null;
  const dt = parseLocalDate(dateISO);
  const today = parseLocalDate(getTodayISO());
  if (!dt || !today) return null;
  return Math.max(0, Math.round((today - dt) / 86400000));
}

function renderSolidsAIResults() {
  const wrap = document.getElementById("solids-ai-results");
  if (!wrap) return;
  const res = state.aiSolidsResponse;
  if (!res || !Array.isArray(res.recipes) || res.recipes.length === 0) {
    wrap.classList.add("hidden");
    wrap.innerHTML = "";
    return;
  }

  wrap.classList.remove("hidden");
  wrap.innerHTML = `
    ${
      res.summary
        ? `<p class="text-xs text-ink bg-white/85 rounded-2xl p-3 leading-relaxed">
            ${escapeHTML(res.summary)}
          </p>`
        : ""
    }
    ${res.recipes
      .map((rec, idx) => {
        const badge = getRecipeMealBadge(rec.mealType);
        const ingredients = Array.isArray(rec.ingredients) ? rec.ingredients : [];
        const steps = Array.isArray(rec.steps) ? rec.steps : [];
        const nutrients = Array.isArray(rec.nutrientsFocus) ? rec.nutrientsFocus : [];
        const freezeTag = rec.freezable
          ? `❄️ Congela bien (hasta ${Number(rec.freezerDays) || 30}d)`
          : `🥣 Mejor fresca (${Number(rec.fridgeDays) || 2}d refri)`;

        return `
          <article class="rounded-3xl bg-white/95 border border-lavender/45 p-4 space-y-3 shadow-sm">
            <div class="space-y-1.5">
              <div class="flex flex-wrap items-center gap-1.5">
                <span class="text-[10px] font-extrabold px-2.5 py-0.5 rounded-full ${badge.cls}">
                  ${badge.label}
                </span>
                <span class="text-[10px] font-bold px-2.5 py-0.5 rounded-full ${
                  rec.freezable
                    ? "bg-skySoft text-inkDark border border-skyPastel/70"
                    : "bg-peachSoft text-[#7C2D12] border border-peach/70"
                }">
                  ${escapeHTML(freezeTag)}
                </span>
                ${
                  rec.prepMinutes
                    ? `<span class="text-[10px] font-semibold text-muted">⏱ ${Number(rec.prepMinutes)} min</span>`
                    : ""
                }
              </div>
              <h4 class="font-display text-base font-extrabold text-ink leading-snug">
                ${escapeHTML(rec.title)}
              </h4>
              <p class="text-[11px] text-muted">
                Rinde <strong>${Number(rec.portions) || 6} porciones</strong> (${escapeHTML(
          rec.portionSize || "60–80 g"
        )}) · ${escapeHTML(rec.textureNote || "Puré suave sin grumos")}
              </p>
              ${
                nutrients.length > 0
                  ? `<div class="flex flex-wrap gap-1 pt-0.5">
                      ${nutrients
                        .slice(0, 4)
                        .map(
                          (n) =>
                            `<span class="text-[10px] font-bold px-2 py-0.5 rounded-full bg-lavenderSoft/80 text-[#4C1D95]">✦ ${escapeHTML(
                              n
                            )}</span>`
                        )
                        .join("")}
                    </div>`
                  : ""
              }
            </div>

            <div class="rounded-2xl bg-ivory p-3 space-y-2 text-xs text-ink">
              <div>
                <p class="font-extrabold text-[11px] text-muted uppercase mb-1">Ingredientes del lote</p>
                <ul class="list-disc pl-4 space-y-0.5">
                  ${ingredients.map((i) => `<li>${escapeHTML(i)}</li>`).join("")}
                </ul>
              </div>
              ${
                steps.length > 0
                  ? `<div class="pt-1">
                      <p class="font-extrabold text-[11px] text-muted uppercase mb-1">Preparación</p>
                      <ol class="list-decimal pl-4 space-y-1">
                        ${steps.map((s) => `<li>${escapeHTML(s)}</li>`).join("")}
                      </ol>
                    </div>`
                  : ""
              }
            </div>

            ${
              rec.freezeGuide
                ? `<p class="text-[11px] text-ink bg-skySoft/70 border border-skyPastel/50 rounded-2xl px-3 py-2 leading-relaxed">
                    <strong>❄️ Congelación y servido:</strong> ${escapeHTML(rec.freezeGuide)}
                  </p>`
                : ""
            }

            <div class="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-0.5">
              <button
                type="button"
                data-action="save-ai-recipe"
                data-ai-index="${idx}"
                class="btn-lavender btn-pill py-2.5 px-3 text-xs"
              >
                ⭐ Guardar receta
              </button>
              <button
                type="button"
                data-action="save-and-freeze-ai-recipe"
                data-ai-index="${idx}"
                class="btn-primary btn-pill py-2.5 px-3 text-xs"
              >
                ❄️ Guardar + Congelé (${Number(rec.portions) || 6})
              </button>
            </div>
          </article>
        `;
      })
      .join("")}
    ${
      res.pediatricNote
        ? `<p class="text-[11px] text-muted text-center px-2 leading-relaxed">
            🩺 ${escapeHTML(res.pediatricNote)}
          </p>`
        : ""
    }
  `;
}

function renderSolids() {
  const babyName = state.babyProfile.name || "Lucca";
  const totalFrozen = state.recipes.reduce(
    (acc, r) => acc + Math.max(0, Number(r.frozenPortions) || 0),
    0
  );

  // Badge de porciones en congelador en la pestaña Papillas IA
  const freezerBadge = document.getElementById("solids-freezer-badge");
  if (freezerBadge) {
    if (totalFrozen > 0) {
      freezerBadge.textContent = `❄️ ${totalFrozen}`;
      freezerBadge.classList.remove("hidden");
    } else {
      freezerBadge.classList.add("hidden");
    }
  }

  // 1. Contexto pediátrico (edad cronológica + corregida + alergias)
  const ctxBanner = document.getElementById("solids-context-banner");
  if (ctxBanner) {
    const age = state.babyProfile.birthDate
      ? calculateBabyAge(state.babyProfile.birthDate)
      : null;
    const corr = calculateCorrectedAge();
    const allergies = (state.babyProfile.allergies || "").trim() || "Ninguna registrada";
    ctxBanner.innerHTML = `
      <div class="rounded-3xl bg-skySoft/80 border border-skyPastel/60 px-4 py-3 text-[11px] text-ink space-y-1 leading-relaxed">
        <p class="font-bold">
          👶 ${escapeHTML(babyName)}${
      age?.valid ? ` · Cron.: ${escapeHTML(age.text)}` : ""
    }${corr?.valid ? ` · Corr.: ${escapeHTML(corr.text)}` : ""} · Alergias: ${escapeHTML(
      allergies
    )}
        </p>
        <p class="text-muted">
          Guía referencial MINSAL Chile / OMS (sin miel, sal ni azúcar &lt; 1 año). Valida el inicio de sólidos y alérgenos con tu pediatra.
        </p>
      </div>
    `;
  }

  // 2. Alimentos probados
  const testedLabel = document.getElementById("solids-tested-summary-label");
  if (testedLabel) {
    testedLabel.textContent = `🥑 Alimentos probados por ${babyName} (${state.testedFoods.length})`;
  }
  const testedChipsEl = document.getElementById("solids-tested-chips");
  if (testedChipsEl) {
    const allFoods = [
      ...new Set([...COMMON_BABY_FOODS, ...state.testedFoods]),
    ];
    const testedLower = new Set(state.testedFoods.map((f) => f.toLowerCase()));
    testedChipsEl.innerHTML = allFoods
      .map((food) => {
        const active = testedLower.has(food.toLowerCase());
        return `
          <button
            type="button"
            data-action="toggle-tested-food"
            data-food="${escapeHTML(food)}"
            class="filter-chip text-xs ${active ? "active" : ""}"
          >
            ${active ? "✓ " : ""}${escapeHTML(food)}
          </button>
        `;
      })
      .join("");
  }

  // 3. Resultados IA actuales (si hay)
  renderSolidsAIResults();

  // 4. Mi Recetario y Stock en Congelador (100% offline)
  const listEl = document.getElementById("solids-recipes-list");
  const countEl = document.getElementById("solids-recipes-count");
  if (countEl) countEl.textContent = String(state.recipes.length);
  if (!listEl) return;

  const sorted = [...state.recipes].sort((a, b) => {
    const aF = Number(a.frozenPortions) || 0;
    const bF = Number(b.frozenPortions) || 0;
    if ((bF > 0) !== (aF > 0)) return bF > 0 ? 1 : -1;
    return (b.updatedAtMs || 0) - (a.updatedAtMs || 0);
  });

  const filtered = sorted.filter((r) => {
    if (state.recipeFilter === "frozen") return (Number(r.frozenPortions) || 0) > 0;
    if (state.recipeFilter === "loved") return r.reaction === "loved";
    return true;
  });

  if (state.recipes.length === 0) {
    listEl.innerHTML = `
      <div class="pastel-card p-6 text-center space-y-2">
        <p class="font-display text-base font-extrabold text-ink">
          Tu recetario de papillas está listo
        </p>
        <p class="text-xs text-muted leading-relaxed">
          Pide sugerencias arriba con <strong>✨ Sugerir 3 papillas</strong> o guarda una receta de tu pediatra con <strong>+ Propia</strong>. Todo lo que guardes aquí se podrá consultar incluso sin internet.
        </p>
      </div>
    `;
    return;
  }

  if (filtered.length === 0) {
    listEl.innerHTML = `
      <div class="pastel-card p-5 text-center text-xs text-muted">
        No hay recetas en este filtro todavía.
      </div>
    `;
    return;
  }

  listEl.innerHTML = filtered
    .map((rec) => {
      const badge = getRecipeMealBadge(rec.mealType);
      const frozenCount = Math.max(0, Number(rec.frozenPortions) || 0);
      const defaultBatch = Math.max(1, Number(rec.portions) || 6);
      const frozenDays = rec.frozenDate ? getDaysSinceISO(rec.frozenDate) : null;
      const isOldBatch = frozenCount > 0 && frozenDays !== null && frozenDays >= 25;
      const ingredients = Array.isArray(rec.ingredients) ? rec.ingredients : [];
      const steps = Array.isArray(rec.steps) ? rec.steps : [];

      return `
        <article class="pastel-card p-4 space-y-3">
          <div class="flex items-start justify-between gap-2">
            <div class="min-w-0 space-y-1">
              <div class="flex flex-wrap items-center gap-1.5">
                <span class="text-[10px] font-extrabold px-2.5 py-0.5 rounded-full ${badge.cls}">
                  ${badge.label}
                </span>
                ${
                  rec.stageTag
                    ? `<span class="text-[10px] font-semibold text-muted">${escapeHTML(
                        rec.stageTag
                      )}</span>`
                    : ""
                }
              </div>
              <h4 class="font-display text-base font-extrabold text-ink leading-snug">
                ${escapeHTML(rec.title)}
              </h4>
            </div>
            <div class="flex items-center gap-1 shrink-0">
              <button
                type="button"
                data-action="edit-recipe"
                data-id="${escapeHTML(rec.id)}"
                class="px-2 py-1 rounded-xl text-[11px] font-semibold text-muted hover:bg-slate-100 hover:text-ink"
              >
                Editar
              </button>
              <button
                type="button"
                data-action="delete-recipe"
                data-id="${escapeHTML(rec.id)}"
                class="px-2 py-1 rounded-xl text-[11px] font-semibold text-rose-500 hover:bg-rose-50"
              >
                Eliminar
              </button>
            </div>
          </div>

          <!-- Stock en Congelador (Batch Cooking) -->
          <div class="rounded-2xl p-3 flex flex-wrap items-center justify-between gap-2 ${
            frozenCount > 0
              ? isOldBatch
                ? "pastel-card-peach"
                : "bg-skySoft/80 border border-skyPastel/60"
              : "bg-ivory border border-pearl"
          }">
            <div class="min-w-0 text-xs">
              ${
                frozenCount > 0
                  ? `<p class="font-extrabold text-ink">
                      ❄️ ${frozenCount} ${
                      frozenCount === 1 ? "porción" : "porciones"
                    } en congelador
                    </p>
                    <p class="text-[11px] text-muted">
                      ${
                        rec.frozenDate
                          ? `Preparado el ${escapeHTML(
                              formatDateES(rec.frozenDate, {
                                weekday: "short",
                                day: "numeric",
                                month: "short",
                              })
                            )}${
                              frozenDays !== null
                                ? ` (${
                                    frozenDays === 0
                                      ? "hoy"
                                      : frozenDays === 1
                                      ? "hace 1 día"
                                      : `hace ${frozenDays} días`
                                  })`
                                : ""
                            }`
                          : "Listo para descongelar"
                      }${isOldBatch ? " · ⚠️ Cerca de 30 días" : ""}
                    </p>`
                  : `<p class="text-[11px] text-muted font-semibold">
                      ❄️ Sin porciones en congelador (lote base: ${defaultBatch})
                    </p>`
              }
            </div>
            <div class="flex items-center gap-1.5 shrink-0">
              ${
                frozenCount > 0
                  ? `<button
                      type="button"
                      data-action="consume-recipe-portion"
                      data-id="${escapeHTML(rec.id)}"
                      class="btn-primary btn-pill px-3 py-1.5 text-[11px]"
                    >
                      -1 servida
                    </button>`
                  : ""
              }
              <button
                type="button"
                data-action="cook-recipe-batch"
                data-id="${escapeHTML(rec.id)}"
                class="btn-secondary btn-pill px-3 py-1.5 text-[11px]"
              >
                + Lote (${defaultBatch})
              </button>
            </div>
          </div>

          <!-- Reacción de Lucca (1 toque) -->
          <div class="flex items-center justify-between gap-2 flex-wrap">
            <span class="text-[11px] font-bold text-muted">Reacción de ${escapeHTML(
              babyName
            )}:</span>
            <div class="flex items-center gap-1">
              ${[
                { val: "loved", label: "😍 Le encantó" },
                { val: "ok", label: "😐 Normal" },
                { val: "disliked", label: "🙅 No gustó" },
              ]
                .map(
                  (opt) => `
                  <button
                    type="button"
                    data-action="set-recipe-reaction"
                    data-id="${escapeHTML(rec.id)}"
                    data-reaction="${opt.val}"
                    class="filter-chip text-[11px] py-1 px-2.5 ${
                      rec.reaction === opt.val ? "active" : ""
                    }"
                  >
                    ${opt.label}
                  </button>
                `
                )
                .join("")}
            </div>
          </div>

          <!-- Detalle desplegable de ingredientes, pasos y congelación -->
          <details class="growth-date-details">
            <summary>
              <span>📖 Ver ingredientes, pasos y congelación</span>
              <span class="details-chevron" aria-hidden="true">▾</span>
            </summary>
            <div class="pt-2.5 space-y-2.5 text-xs text-ink">
              ${
                ingredients.length > 0
                  ? `<div class="rounded-2xl bg-ivory p-3">
                      <p class="font-extrabold text-[11px] text-muted uppercase mb-1">Ingredientes (${defaultBatch} porc.)</p>
                      <ul class="list-disc pl-4 space-y-0.5">
                        ${ingredients.map((i) => `<li>${escapeHTML(i)}</li>`).join("")}
                      </ul>
                    </div>`
                  : ""
              }
              ${
                steps.length > 0
                  ? `<div class="rounded-2xl bg-ivory p-3">
                      <p class="font-extrabold text-[11px] text-muted uppercase mb-1">Preparación</p>
                      <ol class="list-decimal pl-4 space-y-1">
                        ${steps.map((s) => `<li>${escapeHTML(s)}</li>`).join("")}
                      </ol>
                    </div>`
                  : ""
              }
              ${
                rec.freezeGuide
                  ? `<p class="text-[11px] text-muted bg-skySoft/60 rounded-2xl px-3 py-2 leading-relaxed">
                      <strong class="text-ink">❄️ Congelación y servido:</strong> ${escapeHTML(
                        rec.freezeGuide
                      )}
                    </p>`
                  : ""
              }
            </div>
          </details>
        </article>
      `;
    })
    .join("");
}

function openRecipeModal(rec = null) {
  document.getElementById("modal-recipe-title").textContent = rec
    ? "Editar Receta de Papilla"
    : "Nueva Receta de Papilla";
  document.getElementById("recipe-id").value = rec?.id || "";
  document.getElementById("recipe-title").value = rec?.title || "";
  document.getElementById("recipe-meal-type").value = rec?.mealType || "papilla_salada";
  document.getElementById("recipe-portions").value = rec?.portions || 6;
  document.getElementById("recipe-ingredients").value = Array.isArray(rec?.ingredients)
    ? rec.ingredients.join("\n")
    : "";
  document.getElementById("recipe-steps").value = Array.isArray(rec?.steps)
    ? rec.steps.join("\n")
    : "";
  document.getElementById("recipe-freeze-guide").value = rec?.freezeGuide || "";
  document.getElementById("recipe-frozen-count").value = rec?.frozenPortions ?? 0;
  document.getElementById("recipe-reaction").value = rec?.reaction || "none";
  openModal("modal-recipe");
}

async function askSolidsAI() {
  if (!navigator.onLine) {
    showToast(
      "Necesitas señal para consultar a la IA. Tus recetas guardadas sí funcionan sin internet.",
      "peach"
    );
    return;
  }

  const btn = document.getElementById("btn-ask-solids-ai");
  const loading = document.getElementById("solids-ai-loading");
  const ingredientsHint = (
    document.getElementById("solids-ai-ingredients")?.value || ""
  ).trim();
  const batchPortions =
    parseInt(document.getElementById("solids-ai-portions")?.value, 10) || 6;

  const workerBase = (
    FAMILY_SETTINGS.aiWorkerUrl || DEFAULT_AI_WORKER_URL
  ).replace(/\/+$/, "");

  if (state.mode !== "firebase" || !auth?.currentUser) {
    showToast("Inicia sesión con tu cuenta de Google para usar el consultor IA.", "peach");
    return;
  }

  btn.disabled = true;
  if (loading) loading.classList.remove("hidden");

  try {
    const idToken = await auth.currentUser.getIdToken();
    const age = state.babyProfile.birthDate
      ? calculateBabyAge(state.babyProfile.birthDate)
      : null;
    const corr = calculateCorrectedAge();

    const response = await fetch(`${workerBase}/papillas`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${idToken}`,
      },
      body: JSON.stringify({
        babyName: state.babyProfile.name || "Lucca",
        chronologicalAge: age?.valid ? age.text : "6 meses",
        correctedAge: corr?.valid ? corr.text : "",
        allergies: (state.babyProfile.allergies || "").trim() || "Ninguna conocida",
        testedFoods: state.testedFoods,
        mode: state.aiSolidsMode,
        ingredientsHint,
        batchPortions,
      }),
    });

    const data = await response.json().catch(() => ({}));
    if (!response.ok || !data.ok) {
      throw new Error(
        data.error ||
          "No se pudo conectar con el consultor IA. Verifica que tu Cloudflare Worker esté actualizado."
      );
    }

    state.aiSolidsResponse = {
      summary: data.summary || "",
      pediatricNote: data.pediatricNote || "",
      recipes: Array.isArray(data.recipes) ? data.recipes : [],
    };
    renderSolidsAIResults();
    showToast("✨ ¡3 ideas de papillas listas para Lucca!", "mint");
  } catch (err) {
    console.error("Error consultando Papillas IA:", err);
    showToast(err.message || "Error consultando IA. Intenta nuevamente.", "peach");
  } finally {
    btn.disabled = false;
    if (loading) loading.classList.add("hidden");
  }
}

function isIOSDevice() {
  return /iPad|iPhone|iPod/.test(navigator.userAgent) && !window.MSStream;
}

/* ============================================================================
   SUB-VISTA 1: CONTROL DIARIO DE PAÑALES (SOLO PIPÍ / PIPÍ + POPÓ)
   ============================================================================ */

function getLatestPoopAcrossDays() {
  let latest = null;
  Object.values(state.dailyFeedingsMap).forEach((dayDoc) => {
    (dayDoc.diapers || []).forEach((d) => {
      if (d.type !== "pee_poop") return;
      const ts =
        Number(d.timestampMs) ||
        parseLocalDateTime(dayDoc.date, d.time || "00:00")?.getTime() ||
        0;
      if (!latest || ts > latest.timestampMs) {
        latest = {
          ...d,
          date: dayDoc.date,
          timestampMs: ts,
        };
      }
    });
  });
  return latest;
}

function renderDiapers() {
  if (!state.selectedFeedingDate) {
    state.selectedFeedingDate = getTodayISO();
  }
  const todayISO = getTodayISO();
  const dateISO = state.selectedFeedingDate;
  const isToday = dateISO === todayISO;
  const dayDoc = getDayFeedingDoc(dateISO);
  const todayDoc = getDayFeedingDoc(todayISO);

  // Badge sutil en pestaña Pañales con total de hoy
  const todayBadge = document.getElementById("diapers-today-badge");
  if (todayBadge) {
    const todayTotal = todayDoc.diapers.length;
    if (todayTotal > 0) {
      todayBadge.textContent = String(todayTotal);
      todayBadge.classList.remove("hidden");
    } else {
      todayBadge.classList.add("hidden");
    }
  }

  // Etiqueta de día y botón Siguiente
  const dayLabel = document.getElementById("diaper-day-label");
  const nextBtn = document.getElementById("btn-diaper-next-day");
  if (dayLabel) {
    const yesterdayISO = addDaysToISO(todayISO, -1);
    if (isToday) {
      dayLabel.textContent = `Hoy · ${formatDateES(dateISO, { day: "numeric", month: "short" })}`;
    } else if (dateISO === yesterdayISO) {
      dayLabel.textContent = `Ayer · ${formatDateES(dateISO, { day: "numeric", month: "short" })}`;
    } else {
      dayLabel.textContent = formatDateES(dateISO, {
        weekday: "short",
        day: "numeric",
        month: "short",
      });
    }
  }
  if (nextBtn) {
    nextBtn.disabled = dateISO >= todayISO;
  }

  // 1. Tarjeta de último popó
  const lastPoopCard = document.getElementById("diaper-last-poop-card");
  if (lastPoopCard) {
    const latestPoop = getLatestPoopAcrossDays();
    if (latestPoop && latestPoop.timestampMs) {
      const rel = formatRelativeTime(latestPoop.date, latestPoop.time);
      const dayTxt =
        latestPoop.date === todayISO
          ? "Hoy"
          : latestPoop.date === addDaysToISO(todayISO, -1)
          ? "Ayer"
          : formatDateES(latestPoop.date, { day: "numeric", month: "short" });
      lastPoopCard.innerHTML = `
        <div class="pastel-card-lavender rounded-3xl px-4 py-3.5 flex items-center justify-between gap-3">
          <div class="min-w-0">
            <span class="text-[11px] font-extrabold text-[#4C1D95] block">
              💩 Último popó registrado
            </span>
            <p class="text-xs text-ink mt-0.5">
              <strong>${escapeHTML(dayTxt)}</strong> a las <strong>${escapeHTML(
        latestPoop.time
      )} hrs</strong> · ${escapeHTML(rel)}${
        latestPoop.by ? ` (${escapeHTML(getShortUserName(latestPoop.by))})` : ""
      }
            </p>
          </div>
        </div>
      `;
    } else {
      lastPoopCard.innerHTML = `
        <div class="pastel-card-lavender rounded-3xl px-4 py-3 text-xs text-ink font-medium">
          💩 Aún no hay pañales con popó registrados. Usa los botones abajo para anotar en 1 toque.
        </div>
      `;
    }
  }

  // 2. Tarjeta principal con 2 botones rápidos (Solo pipí | Pipí + Popó)
  const quickCard = document.getElementById("diaper-quick-card");
  if (quickCard) {
    const peeCount = dayDoc.diapers.filter((d) => d.type === "pee").length;
    const poopCount = dayDoc.diapers.filter((d) => d.type === "pee_poop").length;
    const totalCount = dayDoc.diapers.length;

    quickCard.innerHTML = `
      <div class="flex items-start justify-between gap-2">
        <div>
          <h3 class="font-display text-base font-extrabold text-ink">
            🧷 Cambio rápido
          </h3>
          <p class="text-[11px] text-muted mt-0.5">
            💧 Solo pipí: <strong>${peeCount}</strong> · 💩 Pipí + Popó: <strong>${poopCount}</strong>
          </p>
        </div>
        <span class="text-[11px] font-extrabold px-2.5 py-1 rounded-full bg-skySoft text-inkDark border border-skyPastel/60 shrink-0">
          ${totalCount} ${totalCount === 1 ? "pañal" : "pañales"}
        </span>
      </div>

      <div class="grid grid-cols-2 gap-2.5">
        <button
          type="button"
          data-action="quick-diaper-pee"
          class="btn-primary btn-pill py-3.5 px-3 text-xs sm:text-sm inline-flex items-center justify-center gap-1.5"
        >
          <span>💧 Solo pipí</span>
        </button>
        <button
          type="button"
          data-action="quick-diaper-poop"
          class="btn-peach btn-pill py-3.5 px-3 text-xs sm:text-sm inline-flex items-center justify-center gap-1.5"
        >
          <span>💩 Pipí + Popó</span>
        </button>
      </div>

      <p class="text-[11px] text-muted text-center">
        Toca para marcar al instante con la hora actual (${getNowTimeHHMM()} hrs)
      </p>
    `;
  }

  // 3. Cronología de cambios del día
  const timelineEl = document.getElementById("diaper-timeline-list");
  const countEl = document.getElementById("diaper-day-count");
  if (countEl) countEl.textContent = String(dayDoc.diapers.length);

  if (timelineEl) {
    if (dayDoc.diapers.length === 0) {
      timelineEl.innerHTML = `
        <div class="pastel-card p-5 text-center text-xs text-muted">
          Sin cambios de pañal registrados este día. Usa <strong>💧 Solo pipí</strong> o <strong>💩 Pipí + Popó</strong> arriba.
        </div>
      `;
    } else {
      const descDiapers = [...dayDoc.diapers].reverse();
      timelineEl.innerHTML = descDiapers
        .map((d) => {
          const isPoop = d.type === "pee_poop";
          return `
            <article class="pastel-card p-3.5 flex items-start justify-between gap-2">
              <div class="min-w-0 space-y-1">
                <div class="flex flex-wrap items-center gap-1.5">
                  <span class="text-[11px] font-extrabold px-2.5 py-0.5 rounded-full ${
                    isPoop
                      ? "bg-peachSoft text-[#7C2D12] border border-peach/70"
                      : "bg-skySoft text-inkDark border border-skyPastel/70"
                  }">
                    ${isPoop ? "💩 Pipí + Popó" : "💧 Solo pipí"}
                  </span>
                  <span class="text-xs font-extrabold text-ink">${escapeHTML(d.time)} hrs</span>
                  ${
                    d.by
                      ? `<span class="text-[11px] text-muted">· ${escapeHTML(getShortUserName(d.by))}</span>`
                      : ""
                  }
                </div>
                ${
                  d.notes
                    ? `<p class="text-[11px] text-muted">${escapeHTML(d.notes)}</p>`
                    : ""
                }
              </div>
              <div class="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  data-action="edit-diaper"
                  data-id="${escapeHTML(d.id)}"
                  class="px-2 py-1 rounded-xl text-[11px] font-semibold text-muted hover:bg-slate-100 hover:text-ink"
                >
                  Editar
                </button>
                <button
                  type="button"
                  data-action="delete-diaper"
                  data-id="${escapeHTML(d.id)}"
                  class="px-2 py-1 rounded-xl text-[11px] font-semibold text-rose-500 hover:bg-rose-50"
                >
                  Eliminar
                </button>
              </div>
            </article>
          `;
        })
        .join("");
    }
  }

  // 4. Resumen semanal de pañales (últimos 7 días)
  const weeklyCard = document.getElementById("diaper-weekly-card");
  if (weeklyCard) {
    const days = [];
    for (let offset = 6; offset >= 0; offset--) {
      const dISO = addDaysToISO(todayISO, -offset);
      const dDoc = getDayFeedingDoc(dISO);
      const total = dDoc.diapers.length;
      const poop = dDoc.diapers.filter((d) => d.type === "pee_poop").length;
      const dt = parseLocalDate(dISO);
      const wd = dt
        ? dt.toLocaleDateString("es-ES", { weekday: "short" }).replace(".", "").slice(0, 2)
        : "";
      days.push({ dISO, wd, total, poop });
    }

    weeklyCard.innerHTML = `
      <div class="flex items-center justify-between gap-2">
        <h3 class="font-display text-sm font-extrabold text-ink">Resumen últimos 7 días</h3>
        <span class="text-[10px] text-muted">🧷 Total · 💩 Popó</span>
      </div>
      <div class="grid grid-cols-7 gap-1.5">
        ${days
          .map(
            (d) => `
          <button
            type="button"
            data-action="select-diaper-day"
            data-date="${d.dISO}"
            class="rounded-2xl py-2 px-0.5 text-center border transition ${
              d.dISO === dateISO ? "ring-2 ring-skyStrong " : ""
            }${
              d.total > 0
                ? "bg-skySoft/70 border-skyPastel/60"
                : "bg-ivory border-pearl"
            }"
          >
            <span class="block text-[10px] font-bold uppercase text-muted">${escapeHTML(d.wd)}</span>
            <span class="block text-[11px] font-extrabold text-ink mt-0.5">${d.total}</span>
            <span class="block text-[10px] font-bold ${
              d.poop > 0 ? "text-[#7C2D12]" : "text-muted"
            }">${d.poop > 0 ? `💩${d.poop}` : "—"}</span>
          </button>
        `
          )
          .join("")}
      </div>
    `;
  }
}

function setDiaperFormType(type) {
  const normalized = type === "pee_poop" ? "pee_poop" : "pee";
  document.getElementById("diaper-type").value = normalized;
  document.querySelectorAll("[data-diaper-type-btn]").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.diaperTypeBtn === normalized);
  });
}

function openDiaperModal(entry = null, defaultType = "pee") {
  document.getElementById("modal-diaper-title").textContent = entry
    ? "Editar Cambio de Pañal"
    : "Registrar Cambio de Pañal";
  document.getElementById("diaper-id").value = entry?.id || "";
  document.getElementById("diaper-date").value =
    state.selectedFeedingDate || getTodayISO();
  document.getElementById("diaper-time").value = entry?.time || getNowTimeHHMM();
  document.getElementById("diaper-notes").value = entry?.notes || "";
  setDiaperFormType(entry?.type || defaultType);
  openModal("modal-diaper");
}

function isStandalonePWA() {
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    window.navigator.standalone === true
  );
}

function updatePushSettingsUI() {
  const pill = document.getElementById("push-status-pill");
  const desc = document.getElementById("push-status-desc");
  const btn = document.getElementById("btn-enable-push");
  const countEl = document.getElementById("push-devices-count");
  if (!pill || !desc || !btn) return;

  const deviceCount = state.pushTokens.length;
  if (countEl) {
    countEl.textContent =
      deviceCount > 0
        ? `Dispositivos familiares registrados para avisos: ${deviceCount}`
        : "Aún no hay dispositivos registrados en la nube para avisos Push.";
  }

  if (!("Notification" in window) || !("serviceWorker" in navigator)) {
    pill.textContent = "No disponible";
    desc.textContent = isIOSDevice() && !isStandalonePWA()
      ? "En iPhone, primero instala LuccApp en tu Pantalla de Inicio (Compartir > Agregar a inicio) y ábrela desde ese ícono para activar notificaciones Push."
      : "Este navegador no soporta notificaciones Web Push.";
    btn.disabled = true;
    return;
  }

  const perm = Notification.permission;
  const hasVapid = Boolean((FAMILY_SETTINGS.fcmVapidKey || "").trim());

  if (perm === "granted" && hasVapid && deviceCount > 0) {
    pill.textContent = "✓ Activas";
    pill.className =
      "text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-mintSoft text-[#14532D] border border-mint";
    desc.textContent =
      "Este dispositivo está autorizado para recibir recordatorios Push cada 3h (sin molestar de noche) y el cierre de las 21:00.";
    btn.textContent = "Renovar registro aquí";
    btn.disabled = false;
  } else if (perm === "denied") {
    pill.textContent = "Bloqueadas";
    pill.className =
      "text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-rose-100 text-rose-800 border border-rose-200";
    desc.textContent =
      "Las notificaciones fueron bloqueadas en el sistema. Actívalas en Ajustes > Notificaciones > LuccApp.";
    btn.disabled = false;
  } else if (!hasVapid) {
    pill.textContent = "Falta clave VAPID";
    pill.className =
      "text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-peachSoft text-[#7C2D12] border border-peach";
    desc.textContent =
      "Pega tu clave VAPID de Firebase Cloud Messaging en firebase-config.js (fcmVapidKey) para activar Push reales. Mientras tanto puedes probar el aviso local.";
    btn.disabled = false;
  } else {
    pill.textContent = "Pendiente activar";
    pill.className =
      "text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-peachSoft text-[#7C2D12] border border-peach";
    desc.textContent =
      "Toca 'Activar notificaciones aquí' para registrar este celular y recibir avisos automáticos.";
    btn.disabled = false;
  }
}

async function enablePushNotifications() {
  if (!("Notification" in window) || !("serviceWorker" in navigator)) {
    showToast(
      "En iPhone abre LuccApp desde tu Pantalla de Inicio para activar notificaciones.",
      "peach"
    );
    return;
  }

  const perm = await Notification.requestPermission();
  if (perm !== "granted") {
    showToast("Permiso de notificaciones no concedido.", "peach");
    updatePushSettingsUI();
    return;
  }

  const vapidKey = (FAMILY_SETTINGS.fcmVapidKey || "").trim();
  if (!vapidKey || state.mode !== "firebase" || !app) {
    showToast(
      "Permiso concedido. Falta pegar fcmVapidKey en firebase-config.js para conectar Push en la nube.",
      "peach"
    );
    updatePushSettingsUI();
    return;
  }

  const btn = document.getElementById("btn-enable-push");
  btn.disabled = true;
  btn.textContent = "Activando…";

  try {
    const swReg =
      state.swRegistration || (await navigator.serviceWorker.ready);
    const { getMessaging, getToken, isSupported } = await import(
      "https://www.gstatic.com/firebasejs/10.14.1/firebase-messaging.js"
    );
    const supported = await isSupported();
    if (!supported) {
      throw new Error("Este navegador no soporta Firebase Cloud Messaging.");
    }

    const messaging = getMessaging(app);
    const token = await getToken(messaging, {
      vapidKey,
      serviceWorkerRegistration: swReg,
    });
    if (!token) {
      throw new Error("No se obtuvo token FCM del navegador.");
    }

    // Guardar token en Firestore (ID determinístico para no duplicar el mismo celular)
    const tokenDocId = token.slice(-24).replace(/[^a-zA-Z0-9_-]/g, "");
    await setDoc(
      doc(getFamilyRef(), "pushTokens", tokenDocId),
      {
        token,
        email: state.user?.email || "",
        platform: isIOSDevice() ? "iOS" : navigator.platform || "web",
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );

    showToast("¡Notificaciones Push activadas en este celular!", "mint");
    updatePushSettingsUI();
  } catch (err) {
    console.error("Error activando FCM:", err);
    showToast(
      `No se pudo activar Push: ${err.message || "verifica VAPID Key"}`,
      "peach"
    );
  } finally {
    btn.disabled = false;
    updatePushSettingsUI();
  }
}

async function sendTestLocalNotification() {
  if (!("Notification" in window)) {
    showToast("Tu navegador no soporta notificaciones.", "peach");
    return;
  }
  const perm =
    Notification.permission === "granted"
      ? "granted"
      : await Notification.requestPermission();
  if (perm !== "granted") {
    showToast("Acepta el permiso de notificaciones para probar.", "peach");
    return;
  }

  const summary = getTodayPendingFeedingsSummary();
  const body =
    summary.totalPending > 0
      ? `Pendiente hoy: ${summary.missingParts.join(", ")}.`
      : "¡Todo registrado hoy! Así se verán los avisos de LuccApp.";

  try {
    const reg = state.swRegistration || (await navigator.serviceWorker.ready);
    await reg.showNotification("🍼 LuccApp — Prueba de aviso", {
      body,
      icon: "./icons/icon-192.png",
      badge: "./icons/icon-192.png",
      tag: "luccapp-test",
      data: { url: "./index.html#tomas" },
    });
    showToast("Notificación de prueba enviada", "mint");
  } catch (_) {
    new Notification("🍼 LuccApp — Prueba de aviso", { body });
  }
}

function getSortedHealthLogs() {
  return [...state.healthLogs].sort((a, b) =>
    `${b.date || ""}T${b.time || "00:00"}`.localeCompare(
      `${a.date || ""}T${a.time || "00:00"}`
    )
  );
}

function getRecentHealthLogs24h() {
  const cutoff = Date.now() - 24 * 3600 * 1000;
  return getSortedHealthLogs().filter((log) => {
    const dt = parseLocalDateTime(log.date, log.time || "00:00");
    return dt && dt.getTime() >= cutoff;
  });
}

function renderHealthLogs() {
  const listEl = document.getElementById("health-list");
  const recentEl = document.getElementById("health-recent-card");
  const dotEl = document.getElementById("health-24h-dot");
  if (!listEl || !recentEl) return;

  const sorted = getSortedHealthLogs();
  const recent24h = getRecentHealthLogs24h();

  if (dotEl) {
    dotEl.classList.toggle("hidden", recent24h.length === 0);
  }

  // Resumen últimas 24 horas
  const lastMed = recent24h.find((x) => x.type === "medication");
  const lastFever = recent24h.find(
    (x) => x.temperature !== null && x.temperature !== undefined && x.temperature !== ""
  );

  if (lastMed || lastFever) {
    recentEl.innerHTML = `
      <div class="pastel-card-peach rounded-3xl p-4 space-y-2">
        <p class="text-xs font-extrabold text-[#7C2D12]">
          Resumen últimas 24 horas (${recent24h.length} ${recent24h.length === 1 ? "registro" : "registros"})
        </p>
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
          ${
            lastMed
              ? `<div class="bg-white/85 rounded-2xl p-3 border border-pearl">
                  <span class="block text-[10px] font-bold text-muted">Último medicamento · ${escapeHTML(
                    formatRelativeTime(lastMed.date, lastMed.time)
                  )}</span>
                  <span class="block font-extrabold text-ink mt-0.5">${escapeHTML(
                    lastMed.medName || "Medicamento"
                  )}${lastMed.medDose ? ` (${escapeHTML(lastMed.medDose)})` : ""}</span>
                  ${
                    lastMed.intervalHours
                      ? `<span class="block text-[11px] font-bold text-[#5B21B6] mt-0.5">${escapeHTML(
                          getNextDoseLabel(lastMed.date, lastMed.time, lastMed.intervalHours)
                        )}</span>`
                      : ""
                  }
                </div>`
              : ""
          }
          ${
            lastFever
              ? `<div class="bg-white/85 rounded-2xl p-3 border border-pearl">
                  <span class="block text-[10px] font-bold text-muted">Última temperatura · ${escapeHTML(
                    formatRelativeTime(lastFever.date, lastFever.time)
                  )}</span>
                  <span class="block font-extrabold text-ink mt-0.5">${Number(
                    lastFever.temperature
                  ).toFixed(1)} °C</span>
                  <span class="block text-[11px] text-muted">${escapeHTML(
                    Number(lastFever.temperature) >= 38
                      ? "Fiebre (vigilar y consultar)"
                      : Number(lastFever.temperature) >= 37.5
                      ? "Febrícula"
                      : "Temperatura normal"
                  )}</span>
                </div>`
              : ""
          }
        </div>
      </div>
    `;
  } else {
    recentEl.innerHTML = "";
  }

  const filtered = sorted.filter((log) =>
    state.healthFilter === "all" ? true : log.type === state.healthFilter
  );

  if (sorted.length === 0) {
    listEl.innerHTML = `
      <div class="pastel-card p-6 text-center space-y-2">
        <p class="font-display text-base font-extrabold text-ink">
          Sin registros de fiebre o medicamentos
        </p>
        <p class="text-xs text-muted leading-relaxed">
          Anota aquí tomas de vitaminas, paracetamol, fiebre o síntomas para que
          mamá y papá sepan siempre la hora exacta de la última dosis.
        </p>
      </div>
    `;
    return;
  }

  if (filtered.length === 0) {
    listEl.innerHTML = `
      <div class="pastel-card p-5 text-center text-xs text-muted">
        No hay registros en esta categoría.
      </div>
    `;
    return;
  }

  listEl.innerHTML = filtered
    .map((log) => {
      const hasTemp =
        log.temperature !== null &&
        log.temperature !== undefined &&
        log.temperature !== "";
      const tempVal = hasTemp ? Number(log.temperature) : null;
      const typeMeta =
        log.type === "fever"
          ? { icon: "🌡️", label: "Temperatura", badge: "bg-peachSoft text-[#7C2D12] border-peach/70" }
          : log.type === "medication"
          ? { icon: "💊", label: "Medicamento", badge: "bg-lavenderSoft text-[#5B21B6] border-lavender/70" }
          : { icon: "🩺", label: "Síntoma", badge: "bg-skySoft text-inkDark border-skyPastel/70" };

      const tempPill =
        tempVal !== null
          ? `<span class="text-xs font-extrabold px-2.5 py-1 rounded-xl border ${
              tempVal >= 38
                ? "bg-rose-100 text-rose-800 border-rose-200"
                : tempVal >= 37.5
                ? "bg-peachSoft text-[#7C2D12] border-peach"
                : "bg-mintSoft text-[#14532D] border-mint"
            }">${tempVal.toFixed(1)} °C</span>`
          : "";

      const nextDose = log.intervalHours
        ? getNextDoseLabel(log.date, log.time, log.intervalHours)
        : "";

      return `
        <article class="pastel-card p-4 space-y-2.5">
          <div class="flex items-start justify-between gap-2">
            <div class="min-w-0">
              <div class="flex flex-wrap items-center gap-1.5 mb-1">
                <span class="text-[11px] font-extrabold px-2.5 py-0.5 rounded-full border ${typeMeta.badge}">
                  ${typeMeta.icon} ${typeMeta.label}
                </span>
                <span class="text-[11px] font-semibold text-muted">
                  ${escapeHTML(formatDateES(log.date))} · ${escapeHTML(
        formatTimeES(log.time)
      )} (${escapeHTML(formatRelativeTime(log.date, log.time))})
                </span>
              </div>
              <h4 class="font-display text-base font-extrabold text-ink">
                ${escapeHTML(
                  log.type === "medication"
                    ? `${log.medName || "Medicamento"}${log.medDose ? ` · ${log.medDose}` : ""}`
                    : log.type === "fever" && tempVal !== null
                    ? `Temperatura: ${tempVal.toFixed(1)} °C`
                    : "Observación de salud"
                )}
              </h4>
            </div>

            <div class="flex items-center gap-1 shrink-0">
              <button
                type="button"
                data-action="edit-health"
                data-id="${escapeHTML(log.id)}"
                class="px-2 py-1 rounded-xl text-xs font-semibold text-muted hover:bg-slate-100 hover:text-ink"
              >
                Editar
              </button>
              <button
                type="button"
                data-action="delete-health"
                data-id="${escapeHTML(log.id)}"
                class="px-2 py-1 rounded-xl text-xs font-semibold text-rose-500 hover:bg-rose-50"
              >
                Eliminar
              </button>
            </div>
          </div>

          <div class="flex flex-wrap items-center gap-2">
            ${tempPill}
            ${
              nextDose
                ? `<span class="text-[11px] font-bold px-2.5 py-1 rounded-xl bg-lavenderSoft text-[#5B21B6] border border-lavender/60">
                    ⏰ ${escapeHTML(nextDose)}
                  </span>`
                : ""
            }
          </div>

          ${
            log.notes
              ? `<p class="text-xs text-ink bg-ivory rounded-2xl p-2.5 border border-pearl leading-relaxed">
                  ${escapeHTML(log.notes)}
                </p>`
              : ""
          }
        </article>
      `;
    })
    .join("");
}

function updateHealthFormFields() {
  const type = document.getElementById("health-type").value;
  document
    .getElementById("health-med-wrap")
    .classList.toggle("hidden", type !== "medication");
}

function openHealthModal(log = null) {
  document.getElementById("modal-health-title").textContent = log
    ? "Editar Registro de Salud"
    : "Nuevo Registro de Salud";
  document.getElementById("health-id").value = log?.id || "";
  document.getElementById("health-type").value = log?.type || "medication";
  document.getElementById("health-date").value = log?.date || getTodayISO();
  document.getElementById("health-time").value = log?.time || getNowTimeHHMM();
  document.getElementById("health-temp").value =
    log?.temperature !== undefined && log?.temperature !== null
      ? log.temperature
      : "";
  document.getElementById("health-med-name").value = log?.medName || "";
  document.getElementById("health-med-dose").value = log?.medDose || "";
  document.getElementById("health-med-interval").value =
    log?.intervalHours || "";
  document.getElementById("health-notes").value = log?.notes || "";
  updateHealthFormFields();
  openModal("modal-health");
}

/* ============================================================================
   PESTAÑA 2: CRECIMIENTO, FOTOS COMPRIMIDAS Y FILTROS RÁPIDOS
   ============================================================================ */

function getSortedMeasurements(direction = "desc") {
  return [...state.measurements].sort((a, b) =>
    direction === "desc"
      ? (b.date || "").localeCompare(a.date || "")
      : (a.date || "").localeCompare(b.date || "")
  );
}

function getFilteredMeasurements() {
  const sorted = getSortedMeasurements("desc");
  const { query, type, dateFrom, dateTo } = state.growthFilters;
  const q = normalizeText(query.trim());

  return sorted.filter((rec) => {
    if (dateFrom && rec.date < dateFrom) return false;
    if (dateTo && rec.date > dateTo) return false;

    if (type === "with-photo" && !rec.photoDataUrl) return false;
    if (
      type === "with-head" &&
      (rec.headCircumference === null ||
        rec.headCircumference === undefined ||
        rec.headCircumference === "")
    ) {
      return false;
    }
    if (type === "with-notes" && !(rec.notes || "").trim()) return false;

    if (q) {
      const age = calculateBabyAge(state.babyProfile.birthDate, rec.date);
      const haystack = normalizeText(
        [
          rec.notes,
          rec.location,
          rec.date,
          formatDateES(rec.date),
          age?.text || "",
          `${rec.weight} kg`,
          `${rec.height} cm`,
        ].join(" ")
      );
      if (!haystack.includes(q)) return false;
    }

    return true;
  });
}

function renderGrowth() {
  const allDesc = getSortedMeasurements("desc");
  const filtered = getFilteredMeasurements();

  // 1. Tarjetas resumen superiores
  const summaryEl = document.getElementById("growth-summary-cards");
  const latest = allDesc[0] || null;
  const prev = allDesc[1] || null;

  const weightDelta =
    latest && prev ? Number((latest.weight - prev.weight).toFixed(2)) : null;
  const heightDelta =
    latest && prev ? Number((latest.height - prev.height).toFixed(1)) : null;

  summaryEl.innerHTML = `
    <div class="soft-metric-bubble bg-skySoft/80 border-skyPastel/50">
      <span class="block text-[11px] font-semibold text-muted">Último peso</span>
      <span class="block font-display text-lg font-extrabold text-ink mt-0.5">
        ${latest ? `${Number(latest.weight).toFixed(2)} kg` : "--"}
      </span>
      <span class="block text-[10px] font-bold mt-0.5 ${
        weightDelta !== null && weightDelta >= 0
          ? "text-[#15803D]"
          : "text-muted"
      }">
        ${
          weightDelta !== null
            ? `${weightDelta >= 0 ? "+" : ""}${weightDelta} kg`
            : "Sin variación"
        }
      </span>
    </div>

    <div class="soft-metric-bubble bg-lavenderSoft/80 border-lavender/50">
      <span class="block text-[11px] font-semibold text-muted">Estatura</span>
      <span class="block font-display text-lg font-extrabold text-ink mt-0.5">
        ${latest ? `${Number(latest.height).toFixed(1)} cm` : "--"}
      </span>
      <span class="block text-[10px] font-bold mt-0.5 ${
        heightDelta !== null && heightDelta >= 0
          ? "text-[#15803D]"
          : "text-muted"
      }">
        ${
          heightDelta !== null
            ? `${heightDelta >= 0 ? "+" : ""}${heightDelta} cm`
            : "Sin variación"
        }
      </span>
    </div>

    <div class="soft-metric-bubble bg-mintSoft/80 border-mint/60">
      <span class="block text-[11px] font-semibold text-muted">P. Cefálico</span>
      <span class="block font-display text-lg font-extrabold text-ink mt-0.5">
        ${
          latest && latest.headCircumference
            ? `${Number(latest.headCircumference).toFixed(1)} cm`
            : "--"
        }
      </span>
      <span class="block text-[10px] font-medium text-muted mt-0.5">
        ${latest ? escapeHTML(formatDateES(latest.date, { day: "numeric", month: "short" })) : "Opcional"}
      </span>
    </div>
  `;

  // 2. Estado de filtros activos
  const { query, type, dateFrom, dateTo } = state.growthFilters;
  const hasActiveFilter = Boolean(
    query.trim() || type !== "all" || dateFrom || dateTo
  );
  const filterStatus = document.getElementById("growth-filter-status");
  if (hasActiveFilter) {
    filterStatus.classList.remove("hidden");
    document.getElementById(
      "growth-filter-count"
    ).textContent = `Mostrando ${filtered.length} de ${allDesc.length} registros`;
  } else {
    filterStatus.classList.add("hidden");
  }

  // 3. Lista cronológica histórica
  const listEl = document.getElementById("growth-list");
  if (allDesc.length === 0) {
    listEl.innerHTML = `
      <div class="pastel-card p-6 text-center space-y-2">
        <p class="font-display text-base font-extrabold text-ink">
          Aún no hay controles de crecimiento
        </p>
        <p class="text-xs text-muted">
          Toca <strong>+ Registrar</strong> para anotar peso, estatura, observaciones y tomar foto a la receta médica.
        </p>
      </div>
    `;
    return;
  }

  if (filtered.length === 0) {
    listEl.innerHTML = `
      <div class="pastel-card p-6 text-center text-xs text-muted">
        No se encontraron controles que coincidan con tu búsqueda o filtros actuales.
      </div>
    `;
    return;
  }

  listEl.innerHTML = filtered
    .map((rec) => {
      const age = calculateBabyAge(state.babyProfile.birthDate, rec.date);
      const corrected = calculateCorrectedAge(rec.date);
      return `
        <article class="pastel-card p-4 space-y-3">
          <div class="flex items-start justify-between gap-2">
            <div>
              <div class="flex flex-wrap items-center gap-1.5">
                <span class="text-xs font-extrabold text-ink">
                  ${escapeHTML(formatDateES(rec.date))}
                </span>
                ${
                  age?.valid
                    ? `<span class="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-skySoft text-inkDark border border-skyPastel/70">
                        ${corrected?.valid ? "Cron.: " : ""}${escapeHTML(age.text)}
                      </span>`
                    : ""
                }
                ${
                  corrected?.valid
                    ? `<span class="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-lavenderSoft text-[#5B21B6] border border-lavender/70">
                        Corr.: ${escapeHTML(corrected.text)}
                      </span>`
                    : ""
                }
              </div>
              ${
                rec.location
                  ? `<p class="text-xs text-muted mt-1">📍 ${escapeHTML(
                      rec.location
                    )}</p>`
                  : ""
              }
            </div>

            <div class="flex items-center gap-1 shrink-0">
              <button
                type="button"
                data-action="edit-growth"
                data-id="${escapeHTML(rec.id)}"
                class="px-2 py-1 rounded-xl text-xs font-semibold text-muted hover:bg-slate-100 hover:text-ink"
              >
                Editar
              </button>
              <button
                type="button"
                data-action="delete-growth"
                data-id="${escapeHTML(rec.id)}"
                class="px-2 py-1 rounded-xl text-xs font-semibold text-rose-500 hover:bg-rose-50"
              >
                Eliminar
              </button>
            </div>
          </div>

          <!-- Métricas -->
          <div class="grid grid-cols-3 gap-2">
            <div class="rounded-2xl bg-skySoft/70 border border-skyPastel/50 px-3 py-2 text-center">
              <span class="block text-[10px] font-semibold text-muted">Peso</span>
              <span class="text-sm font-extrabold text-ink">${Number(
                rec.weight
              ).toFixed(2)} kg</span>
            </div>
            <div class="rounded-2xl bg-lavenderSoft/80 border border-lavender/50 px-3 py-2 text-center">
              <span class="block text-[10px] font-semibold text-muted">Estatura</span>
              <span class="text-sm font-extrabold text-ink">${Number(
                rec.height
              ).toFixed(1)} cm</span>
            </div>
            <div class="rounded-2xl bg-mintSoft/80 border border-mint/60 px-3 py-2 text-center">
              <span class="block text-[10px] font-semibold text-muted">P. Cefálico</span>
              <span class="text-sm font-extrabold text-ink">${
                rec.headCircumference
                  ? `${Number(rec.headCircumference).toFixed(1)} cm`
                  : "—"
              }</span>
            </div>
          </div>

          ${
            rec.notes
              ? `<p class="text-xs text-ink bg-ivory rounded-2xl p-3 border border-pearl leading-relaxed">
                  <strong class="text-muted block text-[11px] mb-0.5">Observaciones del médico</strong>
                  ${escapeHTML(rec.notes)}
                </p>`
              : ""
          }

          ${
            rec.photoDataUrl
              ? `<div class="flex items-center gap-3 pt-1">
                  <button
                    type="button"
                    data-action="view-photo"
                    data-id="${escapeHTML(rec.id)}"
                    class="group flex items-center gap-3 w-full text-left p-2 rounded-2xl bg-ivory border border-pearl hover:border-skyPastel transition"
                  >
                    <img
                      src="${rec.photoDataUrl}"
                      alt="Miniatura de foto médica"
                      class="w-16 h-16 rounded-xl object-cover border border-pearl shrink-0"
                    />
                    <div class="min-w-0">
                      <p class="text-xs font-bold text-ink group-hover:text-skyStrong transition">
                        Ver foto adjunta en grande
                      </p>
                      <p class="text-[11px] text-muted">
                        Receta médica o comprobante guardado
                      </p>
                    </div>
                  </button>
                </div>`
              : ""
          }
        </article>
      `;
    })
    .join("");
}

function openGrowthModal(rec = null) {
  document.getElementById("modal-growth-title").textContent = rec
    ? "Editar Control de Crecimiento"
    : "Registrar Control de Crecimiento";
  document.getElementById("growth-id").value = rec?.id || "";
  document.getElementById("growth-date").value = rec?.date || getTodayISO();
  document.getElementById("growth-location").value = rec?.location || "";
  document.getElementById("growth-weight").value =
    rec?.weight !== undefined ? rec.weight : "";
  document.getElementById("growth-height").value =
    rec?.height !== undefined ? rec.height : "";
  document.getElementById("growth-head").value =
    rec?.headCircumference !== undefined && rec?.headCircumference !== null
      ? rec.headCircumference
      : "";
  document.getElementById("growth-notes").value = rec?.notes || "";
  setSlotPhoto("growth", rec?.photoDataUrl || "");
  openModal("modal-growth");
}

/* ============================================================================
   PESTAÑA 3: CONTROL Y CALENDARIO DE VACUNAS
   ============================================================================ */

function renderVaccines() {
  const total = state.vaccines.length;
  const applied = state.vaccines.filter((v) => v.status === "applied").length;
  const pending = total - applied;
  const pct = total > 0 ? Math.round((applied / total) * 100) : 0;

  // Alertas visuales para vacunas atrasadas o próximas (≤ 7 días)
  const todayDate = parseLocalDate(getTodayISO());
  const overdueVacs = [];
  const soonVacs = [];
  state.vaccines
    .filter((v) => v.status !== "applied" && v.date)
    .forEach((v) => {
      const vd = parseLocalDate(v.date);
      if (!vd || !todayDate) return;
      const diff = Math.round((vd - todayDate) / 86400000);
      if (diff < 0) overdueVacs.push({ ...v, diff });
      else if (diff <= 7) soonVacs.push({ ...v, diff });
    });

  const alertBanner = document.getElementById("vaccines-alert-banner");
  const pretermVacNote = document.getElementById("vaccines-preterm-note");
  const isPretermActive = Boolean(getEffectiveDueDate());
  if (pretermVacNote) {
    pretermVacNote.classList.toggle("hidden", !isPretermActive);
  }
  if (alertBanner) {
    if (overdueVacs.length > 0 || soonVacs.length > 0) {
      alertBanner.classList.remove("hidden");
      const lines = [];
      if (overdueVacs.length > 0) {
        lines.push(
          `⚠️ <strong>${overdueVacs.length} ${
            overdueVacs.length === 1 ? "vacuna atrasada" : "vacunas atrasadas"
          }:</strong> ${overdueVacs.map((v) => escapeHTML(v.name)).join(", ")}`
        );
      }
      if (soonVacs.length > 0) {
        lines.push(
          `🔔 <strong>Próxima en ≤7 días:</strong> ${soonVacs
            .map(
              (v) =>
                `${escapeHTML(v.name)} (${
                  v.diff === 0 ? "hoy" : v.diff === 1 ? "mañana" : `en ${v.diff} días`
                })`
            )
            .join(", ")}`
        );
      }
      alertBanner.innerHTML = `
        <div class="rounded-3xl p-4 space-y-1 text-xs leading-relaxed ${
          overdueVacs.length > 0
            ? "bg-rose-100 border border-rose-200 text-rose-800"
            : "pastel-card-peach text-[#7C2D12]"
        }">
          ${lines.map((l) => `<p>${l}</p>`).join("")}
        </div>
      `;
    } else {
      alertBanner.classList.add("hidden");
      alertBanner.innerHTML = "";
    }
  }

  // Tarjeta de progreso (cápsula suave con brillo pastel)
  document.getElementById("vaccines-progress-card").innerHTML = `
    <div class="flex items-center justify-between text-xs mb-2.5">
      <div class="flex items-center gap-2 flex-wrap">
        <span class="px-3 py-1 rounded-full bg-mintSoft text-[#14532D] font-extrabold">
          ✓ ${applied} Aplicadas
        </span>
        <span class="px-3 py-1 rounded-full bg-peachSoft text-[#7C2D12] font-extrabold">
          ⏳ ${pending} Pendientes
        </span>
      </div>
      <span class="font-display text-base font-extrabold text-ink">${pct}%</span>
    </div>
    <div class="w-full h-3 rounded-full bg-slate-100 overflow-hidden p-0.5">
      <div
        class="h-full rounded-full transition-all duration-500"
        style="width: ${pct}%; background: linear-gradient(90deg, #86EFAC 0%, #7DD3FC 100%); box-shadow: 0 0 10px rgba(125, 211, 252, 0.45);"
      ></div>
    </div>
  `;

  // Filtrar y ordenar: pendientes más próximas arriba, aplicadas más recientes abajo
  const filtered = state.vaccines
    .filter((v) =>
      state.vaccineFilter === "all" ? true : v.status === state.vaccineFilter
    )
    .sort((a, b) => {
      if (a.status !== b.status) {
        return a.status === "pending" ? -1 : 1;
      }
      if (a.status === "pending") {
        return (a.date || "").localeCompare(b.date || "");
      }
      return (b.date || "").localeCompare(a.date || "");
    });

  const listEl = document.getElementById("vaccines-list");

  if (total === 0) {
    listEl.innerHTML = `
      <div class="pastel-card p-6 text-center space-y-3">
        <p class="font-display text-base font-extrabold text-ink">
          Tu calendario de vacunas está vacío
        </p>
        <p class="text-xs text-muted leading-relaxed">
          Puedes registrar las dosis una por una o cargar un esquema base sugerido (2, 4, 6 y 12 meses) para editarlo a tu medida.
        </p>
        <button
          type="button"
          id="btn-load-suggested-vaccines"
          class="btn-mint px-4 py-2.5 text-xs"
        >
          Cargar esquema sugerido inicial
        </button>
      </div>
    `;
    return;
  }

  if (filtered.length === 0) {
    listEl.innerHTML = `
      <div class="pastel-card p-5 text-center text-xs text-muted">
        No hay vacunas en esta categoría.
      </div>
    `;
    return;
  }

  listEl.innerHTML = filtered
    .map((vac) => {
      const isPending = vac.status !== "applied";
      const age = calculateBabyAge(state.babyProfile.birthDate, vac.date);
      let urgencyBadge = "";
      if (isPending && vac.date && todayDate) {
        const vd = parseLocalDate(vac.date);
        const diff = vd ? Math.round((vd - todayDate) / 86400000) : null;
        if (diff !== null && diff < 0) {
          urgencyBadge = `<span class="text-[11px] font-extrabold px-2.5 py-0.5 rounded-full bg-rose-100 text-rose-800 border border-rose-200">Atrasada hace ${Math.abs(
            diff
          )} ${Math.abs(diff) === 1 ? "día" : "días"}</span>`;
        } else if (diff !== null && diff <= 7) {
          urgencyBadge = `<span class="text-[11px] font-extrabold px-2.5 py-0.5 rounded-full bg-peach/45 text-[#7C2D12]">${
            diff === 0 ? "¡Toca hoy!" : diff === 1 ? "Toca mañana" : `En ${diff} días`
          }</span>`;
        }
      }

      return `
        <article class="rounded-3xl p-4 space-y-3 shadow-sm ${
          isPending ? "pastel-card-peach" : "pastel-card-mint"
        }">
          <div class="flex items-start justify-between gap-2">
            <div class="min-w-0">
              <div class="flex flex-wrap items-center gap-1.5 mb-1">
                <span class="text-[11px] font-extrabold px-2.5 py-0.5 rounded-full ${
                  isPending
                    ? "bg-peach/45 text-[#7C2D12]"
                    : "bg-mint/55 text-[#14532D]"
                }">
                  ${isPending ? "Pendiente / Programada" : "✓ Aplicada"}
                </span>
                ${urgencyBadge}
                ${
                  vac.suggestedAge
                    ? `<span class="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-white/80 text-ink border border-pearl">
                        Sugerida: ${escapeHTML(vac.suggestedAge)}
                      </span>`
                    : ""
                }
              </div>
              <h4 class="font-display text-base font-extrabold text-ink">
                ${escapeHTML(vac.name)}
              </h4>
            </div>

            <div class="flex items-center gap-1 shrink-0">
              <button
                type="button"
                data-action="edit-vaccine"
                data-id="${escapeHTML(vac.id)}"
                class="px-2 py-1 rounded-xl text-xs font-semibold text-muted hover:bg-white/80 hover:text-ink"
              >
                Editar
              </button>
              <button
                type="button"
                data-action="delete-vaccine"
                data-id="${escapeHTML(vac.id)}"
                class="px-2 py-1 rounded-xl text-xs font-semibold text-rose-600 hover:bg-white/80"
              >
                Eliminar
              </button>
            </div>
          </div>

          <div class="flex flex-wrap items-center gap-2 text-xs text-ink">
            <span class="bg-white/80 px-2.5 py-1 rounded-xl border border-pearl font-semibold">
              ${isPending ? "Programada:" : "Aplicada:"} ${escapeHTML(
        formatDateES(vac.date)
      )}
            </span>
            ${
              age?.valid
                ? `<span class="bg-white/80 px-2.5 py-1 rounded-xl border border-pearl font-semibold text-inkDark">
                    ${isPretermActive ? "Edad cron.:" : "Edad:"} ${escapeHTML(age.text)}
                  </span>`
                : ""
            }
            ${
              vac.location
                ? `<span class="text-muted">📍 ${escapeHTML(vac.location)}</span>`
                : ""
            }
          </div>

          ${
            vac.notes
              ? `<p class="text-xs text-muted bg-white/75 rounded-2xl px-3 py-2 border border-pearl">
                  <strong class="text-ink">Lote / Notas:</strong> ${escapeHTML(
                    vac.notes
                  )}
                </p>`
              : ""
          }

          ${
            vac.photoDataUrl
              ? `<button
                  type="button"
                  data-action="view-vac-photo"
                  data-id="${escapeHTML(vac.id)}"
                  class="group flex items-center gap-3 w-full text-left p-2 rounded-2xl bg-white/80 border border-pearl hover:border-skyPastel transition"
                >
                  <img
                    src="${vac.photoDataUrl}"
                    alt="Foto de carné o vacuna"
                    class="w-14 h-14 rounded-xl object-cover border border-pearl shrink-0"
                  />
                  <div class="min-w-0">
                    <p class="text-xs font-bold text-ink group-hover:text-skyStrong transition">
                      Ver foto adjunta en grande
                    </p>
                    <p class="text-[11px] text-muted">
                      Carné o etiqueta de lote guardada
                    </p>
                  </div>
                </button>`
              : ""
          }

          ${
            isPending
              ? `<div class="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                  <button
                    type="button"
                    data-action="ics-vaccine"
                    data-id="${escapeHTML(vac.id)}"
                    class="btn-peach py-2.5 px-3 text-xs inline-flex items-center justify-center gap-1.5 bg-white/90"
                  >
                    <span>📅 Recordar en Calendario 24h antes</span>
                  </button>
                  <button
                    type="button"
                    data-action="mark-vaccine-applied"
                    data-id="${escapeHTML(vac.id)}"
                    class="btn-mint py-2.5 px-3 text-xs inline-flex items-center justify-center gap-1.5"
                  >
                    <span>✓ Marcar como Aplicada</span>
                  </button>
                </div>`
              : ""
          }
        </article>
      `;
    })
    .join("");
}

function openVaccineModal(vac = null) {
  document.getElementById("modal-vaccine-title").textContent = vac
    ? "Editar Vacuna"
    : "Nueva Vacuna";
  document.getElementById("vac-id").value = vac?.id || "";
  document.getElementById("vac-name").value = vac?.name || "";
  document.getElementById("vac-age").value = vac?.suggestedAge || "";
  document.getElementById("vac-status").value = vac?.status || "pending";
  document.getElementById("vac-date").value = vac?.date || getTodayISO();
  document.getElementById("vac-location").value = vac?.location || "";
  document.getElementById("vac-notes").value = vac?.notes || "";
  setSlotPhoto("vaccine", vac?.photoDataUrl || "");
  openModal("modal-vaccine");
}

/* ============================================================================
   PESTAÑA 5: RECUERDOS (ÁLBUM DE MOMENTOS FAMILIARES)
   ============================================================================ */

function getFilteredMemories() {
  const { query, tag } = state.memoryFilters;
  const q = normalizeText(query.trim());

  return [...state.memories]
    .sort((a, b) => (b.date || "").localeCompare(a.date || ""))
    .filter((mem) => {
      if (tag !== "all" && (mem.tag || "Familia") !== tag) return false;
      if (q) {
        const age = calculateBabyAge(state.babyProfile.birthDate, mem.date);
        const haystack = normalizeText(
          [mem.title, mem.note, mem.tag, mem.date, formatDateES(mem.date), age?.text || ""].join(" ")
        );
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
}

function renderMemories() {
  const grid = document.getElementById("memories-grid");
  const countBadge = document.getElementById("memories-count-badge");
  const loadMoreWrap = document.getElementById("memories-load-more-wrap");
  if (!grid || !countBadge) return;

  const total = state.memories.length;
  countBadge.textContent = `${total}${state.hasMoreMemories ? "+" : ""} ${
    total === 1 && !state.hasMoreMemories ? "foto" : "fotos"
  }`;

  if (total === 0) {
    if (loadMoreWrap) loadMoreWrap.classList.add("hidden");
    grid.innerHTML = `
      <div class="col-span-2 pastel-card-lavender p-6 text-center space-y-3">
        <img
          src="./icons/section-memories.jpg?v=1.11.0"
          alt="Recuerdos"
          class="w-20 h-20 rounded-3xl mx-auto object-cover border-2 border-white/80 shadow-md"
        />
        <p class="font-display text-base font-extrabold text-ink">
          Tu álbum de recuerdos está listo
        </p>
        <p class="text-xs text-muted leading-relaxed">
          Guarda sonrisas, paseos y momentos cotidianos de ${escapeHTML(
            state.babyProfile.name || "Lucca"
          )}. Cada foto muestra automáticamente su edad exacta en ese día.
        </p>
        <button
          type="button"
          id="btn-empty-new-memory"
          class="btn-primary btn-pill px-5 py-2.5 text-xs"
        >
          📷 Guardar primer recuerdo
        </button>
      </div>
    `;
    return;
  }

  const filtered = getFilteredMemories();
  const visible =
    state.mode === "demo" ? filtered.slice(0, state.memoriesLimit) : filtered;
  const canLoadMore =
    state.mode === "demo"
      ? filtered.length > visible.length
      : state.hasMoreMemories;

  if (loadMoreWrap) {
    loadMoreWrap.classList.toggle("hidden", !canLoadMore);
  }

  if (visible.length === 0) {
    grid.innerHTML = `
      <div class="col-span-2 pastel-card p-6 text-center text-xs text-muted">
        No hay recuerdos que coincidan con tu búsqueda o categoría seleccionada.
      </div>
    `;
    return;
  }

  grid.innerHTML = visible
    .map((mem) => {
      const age = calculateBabyAge(state.babyProfile.birthDate, mem.date);
      const tag = mem.tag || "Familia";
      return `
        <article class="memory-card">
          <button
            type="button"
            data-action="view-memory-photo"
            data-id="${escapeHTML(mem.id)}"
            class="relative block w-full aspect-square overflow-hidden bg-slate-50 group text-left"
          >
            <img
              src="${mem.photoDataUrl}"
              alt="${escapeHTML(mem.title || "Recuerdo familiar")}"
              class="w-full h-full object-cover group-hover:scale-105 transition duration-300"
              loading="lazy"
            />
            <span class="memory-glass-tag absolute top-2.5 left-2.5 px-2.5 py-0.5 rounded-full text-[10px] font-extrabold shadow-sm">
              ${escapeHTML(tag)}
            </span>
            ${
              age?.valid
                ? `<span class="absolute bottom-2.5 left-2.5 right-2.5 w-fit max-w-[calc(100%-1.25rem)] truncate px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-slate-900/75 text-white backdrop-blur-sm">
                    ${escapeHTML(age.text)}
                  </span>`
                : ""
            }
          </button>

          <div class="p-3.5 flex-1 flex flex-col justify-between gap-2">
            <div>
              <h4 class="font-display text-sm font-extrabold text-ink leading-snug line-clamp-1">
                ${escapeHTML(mem.title || "Momento especial")}
              </h4>
              <p class="text-[11px] text-muted mt-0.5">
                ${escapeHTML(formatDateES(mem.date))}
              </p>
              ${
                mem.note
                  ? `<p class="text-[11px] text-muted mt-1 line-clamp-2 leading-relaxed">
                      ${escapeHTML(mem.note)}
                    </p>`
                  : ""
              }
            </div>

            <div class="flex items-center justify-end gap-1 pt-1">
              <button
                type="button"
                data-action="edit-memory"
                data-id="${escapeHTML(mem.id)}"
                class="px-2.5 py-1 rounded-full text-[11px] font-semibold text-muted hover:bg-slate-100 hover:text-ink"
              >
                Editar
              </button>
              <button
                type="button"
                data-action="delete-memory"
                data-id="${escapeHTML(mem.id)}"
                class="px-2.5 py-1 rounded-full text-[11px] font-semibold text-rose-500 hover:bg-rose-50"
              >
                Eliminar
              </button>
            </div>
          </div>
        </article>
      `;
    })
    .join("");
}

function openMemoryModal(mem = null) {
  document.getElementById("modal-memory-title").textContent = mem
    ? "Editar Recuerdo"
    : "Nuevo Recuerdo Familiar";
  document.getElementById("memory-id").value = mem?.id || "";
  document.getElementById("memory-title").value = mem?.title || "";
  document.getElementById("memory-date").value = mem?.date || getTodayISO();
  document.getElementById("memory-tag").value = mem?.tag || "Familia";
  document.getElementById("memory-note").value = mem?.note || "";
  setSlotPhoto("memory", mem?.photoDataUrl || "");
  openModal("modal-memory");
}

async function loadSuggestedVaccines() {
  const baseDate = state.babyProfile.birthDate || getTodayISO();
  const templates = [
    { name: "BCG y Hepatitis B", suggestedAge: "Recién nacido", months: 0 },
    { name: "Hexavalente (1ª dosis)", suggestedAge: "2 meses", months: 2 },
    { name: "Neumocócica Conjugada (1ª dosis)", suggestedAge: "2 meses", months: 2 },
    { name: "Hexavalente (2ª dosis)", suggestedAge: "4 meses", months: 4 },
    { name: "Neumocócica Conjugada (2ª dosis)", suggestedAge: "4 meses", months: 4 },
    { name: "Hexavalente (3ª dosis)", suggestedAge: "6 meses", months: 6 },
    { name: "Tres Vírica (SRP)", suggestedAge: "12 meses", months: 12 },
  ];

  const today = getTodayISO();
  for (const item of templates) {
    const scheduled = addMonthsToISO(baseDate, item.months);
    await saveCollectionItem("vaccines", null, {
      name: item.name,
      suggestedAge: item.suggestedAge,
      status: scheduled < today ? "applied" : "pending",
      date: scheduled,
      location: "",
      notes: "",
    });
  }
  showToast("Esquema inicial de vacunas cargado", "mint");
}

/* ============================================================================
   PESTAÑA 4: GRÁFICOS OMS, COMPARTIR, RESUMEN RÁPIDO, PDF Y RESPALDO JSON
   ============================================================================ */

function calculateExactAgeMonths(birthDateISO, targetDateISO) {
  const birth = parseLocalDate(birthDateISO);
  const target = parseLocalDate(targetDateISO);
  if (!birth || !target || target < birth) return null;
  const diffDays = (target - birth) / 86400000;
  return Number((diffDays / 30.4375).toFixed(2));
}

function interpolateWHO(series, month) {
  if (month <= WHO_MONTHS[0]) return series[0];
  const lastIdx = WHO_MONTHS.length - 1;
  if (month >= WHO_MONTHS[lastIdx]) return series[lastIdx];

  for (let i = 0; i < lastIdx; i++) {
    const m0 = WHO_MONTHS[i];
    const m1 = WHO_MONTHS[i + 1];
    if (month >= m0 && month <= m1) {
      const t = (month - m0) / (m1 - m0);
      return series[i] + t * (series[i + 1] - series[i]);
    }
  }
  return series[lastIdx];
}

function estimateOMSRange(metricKey, value, ageMonths) {
  if (ageMonths === null || ageMonths < 0 || ageMonths > 24) return "";
  const sex = state.babyProfile.sex === "girl" ? "girl" : "boy";
  const table = WHO_STANDARDS[sex]?.[metricKey];
  if (!table) return "";

  const p3 = interpolateWHO(table.p3, ageMonths);
  const p15 = interpolateWHO(table.p15, ageMonths);
  const p50 = interpolateWHO(table.p50, ageMonths);
  const p85 = interpolateWHO(table.p85, ageMonths);
  const p97 = interpolateWHO(table.p97, ageMonths);

  if (value < p3) return "< P3 OMS";
  if (value < p15) return "P3 – P15 OMS";
  if (value < p50) return "P15 – P50 OMS";
  if (value <= p85) return "P50 – P85 OMS";
  if (value <= p97) return "P85 – P97 OMS";
  return "> P97 OMS";
}

function getEffectiveAgeMonthsForOMS(targetDateISO) {
  const effectiveDue = getEffectiveDueDate();
  if (effectiveDue && state.omsAgeMode === "corrected") {
    return calculateExactAgeMonths(effectiveDue, targetDateISO);
  }
  return calculateExactAgeMonths(state.babyProfile.birthDate, targetDateISO);
}

function buildQuickSummaryText() {
  const babyName = state.babyProfile.name || "Lucca";
  const currentAge = calculateBabyAge(state.babyProfile.birthDate);
  const currentCorrected = calculateCorrectedAge();
  const gestBadge = formatGestationBadge();
  const latestGrowth = getSortedMeasurements("desc")[0] || null;
  const { upcoming } = getSortedAppointments();
  const nextApt = upcoming.find((a) => !isPartnerAppointment(a)) || null;
  const pendingVaccines = state.vaccines
    .filter((v) => v.status !== "applied")
    .sort((a, b) => (a.date || "").localeCompare(b.date || ""));
  const recentHealth = getRecentHealthLogs24h();

  const lines = [];
  if (currentCorrected?.valid) {
    lines.push(`Resumen médico — ${babyName} (${gestBadge})`);
    lines.push(
      `• Edad cronológica: ${currentAge?.text || "—"} · Edad corregida: ${currentCorrected.text}`
    );
  } else {
    lines.push(
      `Resumen médico — ${babyName}${
        currentAge?.valid ? ` (${currentAge.text})` : ""
      }`
    );
  }
  lines.push("");

  if (latestGrowth) {
    const ageAtGrowth = calculateBabyAge(
      state.babyProfile.birthDate,
      latestGrowth.date
    );
    const corrAtGrowth = calculateCorrectedAge(latestGrowth.date);
    const headPart = latestGrowth.headCircumference
      ? ` · P. cefálico: ${Number(latestGrowth.headCircumference).toFixed(1)} cm`
      : "";
    const ageSummary = corrAtGrowth?.valid
      ? `cron. ${ageAtGrowth?.text || "—"}, corr. ${corrAtGrowth.text}`
      : ageAtGrowth?.valid
      ? ageAtGrowth.text
      : "";
    lines.push(
      `Último control (${formatDateES(latestGrowth.date)}${
        ageSummary ? `, ${ageSummary}` : ""
      }):`
    );
    lines.push(
      `• Peso: ${Number(latestGrowth.weight).toFixed(2)} kg · Estatura: ${Number(
        latestGrowth.height
      ).toFixed(1)} cm${headPart}`
    );
  } else {
    lines.push("Último control: sin mediciones registradas aún.");
  }

  if (recentHealth.length > 0) {
    const h = recentHealth[0];
    const hDesc =
      h.type === "medication"
        ? `${h.medName || "Medicamento"}${h.medDose ? ` (${h.medDose})` : ""}`
        : h.temperature
        ? `Temperatura ${Number(h.temperature).toFixed(1)} °C`
        : h.notes || "Registro de salud";
    lines.push(
      `Salud (últimas 24h): ${hDesc} a las ${formatTimeES(h.time)}.`
    );
  }

  lines.push("");
  if (nextApt) {
    const countdown = getCountdownInfo(nextApt.date, nextApt.time);
    lines.push(
      `Próxima cita: ${nextApt.specialty} — ${formatDateES(
        nextApt.date
      )} a las ${formatTimeES(nextApt.time)} (${countdown.label})${
        nextApt.location ? ` en ${nextApt.location}` : ""
      }.`
    );
  } else {
    lines.push("Próxima cita: sin citas futuras agendadas.");
  }

  if (pendingVaccines.length > 0) {
    const topVaccines = pendingVaccines
      .slice(0, 3)
      .map((v) => `${v.name} (${formatDateES(v.date)})`)
      .join(", ");
    const extra =
      pendingVaccines.length > 3 ? ` y ${pendingVaccines.length - 3} más` : "";
    lines.push(`Vacunas pendientes: ${topVaccines}${extra}.`);
  } else {
    lines.push("Vacunas pendientes: ¡al día!");
  }

  lines.push("— Enviado desde LuccApp");
  return lines.join("\n");
}

async function shareQuickSummary() {
  const text = buildQuickSummaryText();
  const babyName = state.babyProfile.name || "Lucca";

  if (navigator.share) {
    try {
      await navigator.share({
        title: `Resumen médico de ${babyName} — LuccApp`,
        text,
      });
      return;
    } catch (err) {
      if (err && err.name === "AbortError") return;
    }
  }
  // Respaldo automático en PC o navegadores sin Web Share API
  await copyQuickSummary();
}

function exportBackupJSON() {
  const backup = {
    app: "LuccApp",
    version: "1.4.0",
    exportedAt: new Date().toISOString(),
    babyProfile: state.babyProfile,
    appointments: state.appointments,
    healthLogs: state.healthLogs,
    measurements: state.measurements,
    vaccines: state.vaccines,
    memories: state.memories,
    feedingSettings: state.feedingSettings,
    dailyFeedingsMap: state.dailyFeedingsMap,
    recipes: state.recipes,
    testedFoods: state.testedFoods,
  };

  const json = JSON.stringify(backup, null, 2);
  const blob = new Blob([json], { type: "application/json;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const slug =
    normalizeText(state.babyProfile.name || "lucca").replace(/[^a-z0-9]+/g, "-") ||
    "bebe";

  const link = document.createElement("a");
  link.href = url;
  link.download = `luccapp-respaldo-${slug}-${getTodayISO()}.json`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 4000);

  showToast("Copia de seguridad JSON descargada", "mint");
}

async function copyQuickSummary() {
  const text = buildQuickSummaryText();
  const labelEl = document.getElementById("btn-copy-summary-label");

  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(text);
    } else {
      throw new Error("Clipboard API no disponible");
    }
  } catch (_) {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.setAttribute("readonly", "");
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    document.execCommand("copy");
    document.body.removeChild(ta);
  }

  labelEl.textContent = "✓ ¡Copiado!";
  showToast("Resumen copiado al portapapeles", "mint");
  setTimeout(() => {
    labelEl.textContent = "📋 Copiar resumen";
  }, 2200);
}

function computeGrowthDelta(records, getValue, decimals, unit) {
  if (!Array.isArray(records) || records.length < 2) return null;
  const prev = records[records.length - 2];
  const latest = records[records.length - 1];
  const prevVal = getValue(prev);
  const latestVal = getValue(latest);
  if (Number.isNaN(prevVal) || Number.isNaN(latestVal) || prevVal <= 0) return null;

  const diff = latestVal - prevVal;
  const pct = (diff / prevVal) * 100;
  const sign = diff >= 0 ? "+" : "";
  const d1 = parseLocalDate(prev.date);
  const d2 = parseLocalDate(latest.date);
  const days = d1 && d2 ? Math.max(0, Math.round((d2 - d1) / 86400000)) : null;

  return {
    diff,
    pct,
    isPositive: diff >= 0,
    diffText: `${sign}${diff.toFixed(decimals)} ${unit}`,
    pctText: `${sign}${pct.toFixed(1)}%`,
    days,
    summaryText: `${sign}${diff.toFixed(decimals)} ${unit} (${sign}${pct.toFixed(1)}%)${
      days !== null ? ` en ${days} ${days === 1 ? "día" : "días"}` : ""
    } vs. control anterior`,
  };
}

function updateDeltaLabel(elId, deltaObj) {
  const el = document.getElementById(elId);
  if (!el) return;
  if (!deltaObj) {
    el.classList.add("hidden");
    el.textContent = "";
    return;
  }
  el.textContent = `Aumento: ${deltaObj.summaryText}`;
  el.classList.remove("hidden");
}

function renderEvolution() {
  const summaryEl = document.getElementById("quick-summary-preview");
  if (summaryEl) {
    summaryEl.textContent = buildQuickSummaryText();
  }

  const effectiveDue = getEffectiveDueDate();
  const isUsingCorrected = Boolean(effectiveDue && state.omsAgeMode === "corrected");
  const isComparing = Boolean(effectiveDue && state.omsAgeMode === "compare");
  const ageModeBar = document.getElementById("oms-age-mode-bar");
  if (ageModeBar) {
    ageModeBar.classList.toggle("hidden", !effectiveDue);
    ageModeBar.querySelectorAll("[data-oms-age-mode]").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.omsAgeMode === state.omsAgeMode);
    });
  }

  const sexPill = document.getElementById("oms-sex-pill");
  if (sexPill) {
    const suffix = isComparing
      ? " · Comp."
      : isUsingCorrected
      ? " · Corr."
      : "";
    sexPill.textContent = `${
      state.babyProfile.sex === "girl" ? "OMS Niña" : "OMS Niño"
    }${suffix}`;
  }

  const asc = getSortedMeasurements("asc");
  const latest = asc[asc.length - 1] || null;
  const headRecords = asc.filter(
    (r) =>
      r.headCircumference !== null &&
      r.headCircumference !== undefined &&
      r.headCircumference !== ""
  );
  const latestHead = headRecords[headRecords.length - 1] || null;

  document.getElementById("chart-weight-latest").textContent = latest
    ? `${Number(latest.weight).toFixed(2)} kg`
    : "--";
  document.getElementById("chart-height-latest").textContent = latest
    ? `${Number(latest.height).toFixed(1)} cm`
    : "--";
  document.getElementById("chart-head-latest").textContent = latestHead
    ? `${Number(latestHead.headCircumference).toFixed(1)} cm`
    : "--";

  // Variación % respecto al control anterior en cada gráfico
  updateDeltaLabel(
    "chart-weight-delta",
    computeGrowthDelta(asc, (r) => Number(r.weight), 2, "kg")
  );
  updateDeltaLabel(
    "chart-height-delta",
    computeGrowthDelta(asc, (r) => Number(r.height), 1, "cm")
  );
  updateDeltaLabel(
    "chart-head-delta",
    computeGrowthDelta(headRecords, (r) => Number(r.headCircumference), 1, "cm")
  );

  const buildMetricSubtitle = (metricKey, record, val, defaultLabel) => {
    if (!record || !state.babyProfile.birthDate) return defaultLabel;
    if (isComparing && effectiveDue) {
      const mCorr = calculateExactAgeMonths(effectiveDue, record.date);
      const mCron = calculateExactAgeMonths(state.babyProfile.birthDate, record.date);
      const pCorr = estimateOMSRange(metricKey, val, mCorr) || "—";
      const pCron = estimateOMSRange(metricKey, val, mCron) || "—";
      return `Corr.: ${pCorr}  |  Cron.: ${pCron}`;
    }
    const ageM = getEffectiveAgeMonthsForOMS(record.date);
    const pct = estimateOMSRange(metricKey, val, ageM);
    const modeNote = isUsingCorrected ? " (edad corregida)" : "";
    return pct ? `Último control: ${pct}${modeNote}` : defaultLabel;
  };

  document.getElementById("chart-weight-percentile").textContent =
    buildMetricSubtitle(
      "weight",
      latest,
      latest ? Number(latest.weight) : 0,
      "Evolución en kilogramos (kg) · Referencia OMS"
    );
  document.getElementById("chart-height-percentile").textContent =
    buildMetricSubtitle(
      "height",
      latest,
      latest ? Number(latest.height) : 0,
      "Evolución en centímetros (cm) · Referencia OMS"
    );
  document.getElementById("chart-head-percentile").textContent =
    buildMetricSubtitle(
      "head",
      latestHead,
      latestHead ? Number(latestHead.headCircumference) : 0,
      "Evolución en centímetros (cm) · Referencia OMS"
    );

  renderEvolutionMetricChart({
    key: "weight",
    metricKey: "weight",
    canvasId: "chart-weight",
    emptyId: "chart-weight-empty",
    records: asc,
    getValue: (r) => Number(r.weight),
    unit: "kg",
    strokeColor: "#38BDF8",
    fillColor: "rgba(125, 211, 252, 0.22)",
  });

  renderEvolutionMetricChart({
    key: "height",
    metricKey: "height",
    canvasId: "chart-height",
    emptyId: "chart-height-empty",
    records: asc,
    getValue: (r) => Number(r.height),
    unit: "cm",
    strokeColor: "#A78BFA",
    fillColor: "rgba(196, 181, 253, 0.24)",
  });

  renderEvolutionMetricChart({
    key: "head",
    metricKey: "head",
    canvasId: "chart-head",
    emptyId: "chart-head-empty",
    records: headRecords,
    getValue: (r) => Number(r.headCircumference),
    unit: "cm",
    strokeColor: "#34D399",
    fillColor: "rgba(134, 239, 172, 0.24)",
  });
}

function buildChartPointSeries(records, getValue, baseDateISO) {
  return records
    .map((r) => {
      const m = baseDateISO ? calculateExactAgeMonths(baseDateISO, r.date) : null;
      const ageObj = state.babyProfile.birthDate
        ? calculateBabyAge(state.babyProfile.birthDate, r.date)
        : null;
      const corrObj = calculateCorrectedAge(r.date);
      return {
        x: m,
        y: getValue(r),
        dateLabel: formatDateES(r.date, { day: "numeric", month: "short" }),
        ageText: corrObj?.valid
          ? `Cron: ${ageObj?.text || "—"} | Corr: ${corrObj.text}`
          : ageObj?.valid
          ? ageObj.text
          : "",
      };
    })
    .filter((pt) => !baseDateISO || (pt.x !== null && pt.x >= 0));
}

function renderEvolutionMetricChart({
  key,
  metricKey,
  canvasId,
  emptyId,
  records,
  getValue,
  unit,
  strokeColor,
  fillColor,
}) {
  const canvas = document.getElementById(canvasId);
  const emptyEl = document.getElementById(emptyId);
  if (!canvas || !emptyEl) return;

  if (records.length === 0) {
    canvas.parentElement.classList.add("hidden");
    emptyEl.classList.remove("hidden");
    if (state.charts[key]) {
      state.charts[key].destroy();
      state.charts[key] = null;
    }
    return;
  }

  canvas.parentElement.classList.remove("hidden");
  emptyEl.classList.add("hidden");

  if (typeof window.Chart === "undefined") return;
  if (state.charts[key]) {
    state.charts[key].destroy();
  }

  const isDark = getCurrentTheme() === "dark";
  const tickColor = isDark ? "#9BB0CE" : "#64748B";
  const gridColor = isDark ? "rgba(125, 211, 252, 0.1)" : "#EEF2F6";
  const pointBg = isDark ? "#152238" : "#FFFFFF";
  const tooltipBg = isDark ? "#0D1526" : "#1E293B";
  const omsOuterColor = isDark
    ? "rgba(155, 176, 206, 0.36)"
    : "rgba(148, 163, 184, 0.55)";
  const omsMedianColor = isDark
    ? "rgba(155, 176, 206, 0.68)"
    : "rgba(100, 116, 139, 0.62)";
  const omsBandFill = isDark
    ? "rgba(125, 211, 252, 0.08)"
    : "rgba(148, 163, 184, 0.11)";

  const hasDOB = Boolean(state.babyProfile.birthDate);
  const effectiveDue = getEffectiveDueDate();
  const isComparing = Boolean(effectiveDue && state.omsAgeMode === "compare");
  const isUsingCorrected = Boolean(effectiveDue && state.omsAgeMode === "corrected");

  const primaryPoints = hasDOB
    ? buildChartPointSeries(
        records,
        getValue,
        isUsingCorrected || isComparing ? effectiveDue : state.babyProfile.birthDate
      )
    : [];
  const chronoPoints =
    hasDOB && isComparing
      ? buildChartPointSeries(records, getValue, state.babyProfile.birthDate)
      : [];

  const allAgePoints = [...primaryPoints, ...chronoPoints];
  const ctx = canvas.getContext("2d");

  const useOMS =
    hasDOB && allAgePoints.length > 0 && allAgePoints.every((p) => p.x <= 24);

  if (useOMS) {
    const sex = state.babyProfile.sex === "girl" ? "girl" : "boy";
    const table = WHO_STANDARDS[sex][metricKey];
    const maxBabyM = Math.max(...allAgePoints.map((p) => p.x), 0);
    const maxAxisM = Math.min(24, Math.max(6, Math.ceil(maxBabyM + 2)));

    const toWHOSeries = (arr) =>
      WHO_MONTHS.map((m, i) => ({ x: m, y: arr[i] }));

    const babyName = state.babyProfile.name || "Bebé";
    const primaryLabel = isComparing ? "Edad corregida" : babyName;
    const chronoLabel = "Edad cronológica";

    const datasets = [
      {
        label: "P3 OMS",
        data: toWHOSeries(table.p3),
        borderColor: omsOuterColor,
        borderWidth: 1,
        borderDash: [4, 4],
        pointRadius: 0,
        pointHitRadius: 0,
        tension: 0.4,
        fill: false,
      },
      {
        label: "P15 OMS",
        data: toWHOSeries(table.p15),
        borderColor: "transparent",
        pointRadius: 0,
        pointHitRadius: 0,
        tension: 0.4,
        fill: false,
      },
      {
        label: "P85 OMS",
        data: toWHOSeries(table.p85),
        borderColor: "transparent",
        backgroundColor: omsBandFill,
        pointRadius: 0,
        pointHitRadius: 0,
        tension: 0.4,
        fill: "-1",
      },
      {
        label: "P50 OMS",
        data: toWHOSeries(table.p50),
        borderColor: omsMedianColor,
        borderWidth: 1.3,
        borderDash: [6, 4],
        pointRadius: 0,
        pointHitRadius: 0,
        tension: 0.4,
        fill: false,
      },
      {
        label: "P97 OMS",
        data: toWHOSeries(table.p97),
        borderColor: omsOuterColor,
        borderWidth: 1,
        borderDash: [4, 4],
        pointRadius: 0,
        pointHitRadius: 0,
        tension: 0.4,
        fill: false,
      },
      {
        label: primaryLabel,
        data: primaryPoints,
        borderColor: strokeColor,
        backgroundColor: fillColor,
        borderWidth: 3,
        tension: 0.35,
        fill: false,
        pointBackgroundColor: pointBg,
        pointBorderColor: strokeColor,
        pointBorderWidth: 2.5,
        pointRadius: 5.5,
        pointHoverRadius: 7.5,
      },
    ];

    if (isComparing && chronoPoints.length > 0) {
      datasets.push({
        label: chronoLabel,
        data: chronoPoints,
        borderColor: "#FB923C",
        backgroundColor: "rgba(251, 146, 60, 0.16)",
        borderWidth: 3,
        tension: 0.35,
        fill: false,
        pointStyle: "circle",
        pointBackgroundColor: pointBg,
        pointBorderColor: "#FB923C",
        pointBorderWidth: 2.5,
        pointRadius: 5.5,
        pointHoverRadius: 7.5,
      });
    }

    state.charts[key] = new window.Chart(ctx, {
      type: "line",
      data: { datasets },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: {
            display: true,
            position: "bottom",
            labels: {
              color: tickColor,
              usePointStyle: true,
              pointStyle: "circle",
              boxWidth: 8,
              boxHeight: 8,
              padding: 14,
              font: { family: "Plus Jakarta Sans", size: 11, weight: "600" },
              generateLabels: (chart) => {
                const visibleSet = new Set([
                  primaryLabel,
                  chronoLabel,
                  "P50 OMS",
                  "P3 OMS",
                ]);
                return chart.data.datasets
                  .map((ds, idx) => {
                    if (!visibleSet.has(ds.label)) return null;
                    const meta = chart.getDatasetMeta(idx);
                    const isHidden = Boolean(meta.hidden);
                    const isOMS = ds.label.includes("OMS");
                    return {
                      text: ds.label,
                      datasetIndex: idx,
                      hidden: isHidden,
                      fontColor: tickColor,
                      pointStyle: "circle",
                      fillStyle: ds.borderColor,
                      strokeStyle: ds.borderColor,
                      lineWidth: isOMS ? 1 : 0,
                      lineDash: [],
                    };
                  })
                  .filter(Boolean);
              },
            },
          },
          tooltip: {
            backgroundColor: tooltipBg,
            titleColor: "#FDFCFB",
            bodyColor: "#F8FAFC",
            padding: 10,
            cornerRadius: 12,
            displayColors: false,
            filter: (item) =>
              item.dataset.label === primaryLabel ||
              item.dataset.label === chronoLabel,
            callbacks: {
              title: (items) => {
                const raw = items[0]?.raw;
                if (!raw) return "";
                return raw.ageText
                  ? `${raw.dateLabel} · ${raw.ageText}`
                  : raw.dateLabel;
              },
              label: (item) => {
                const raw = item.raw;
                const pct = estimateOMSRange(metricKey, raw.y, raw.x);
                const prefix = isComparing ? `${item.dataset.label}: ` : "";
                return pct
                  ? `${prefix}${raw.y} ${unit} (${pct})`
                  : `${prefix}${raw.y} ${unit}`;
              },
            },
          },
        },
        scales: {
          x: {
            type: "linear",
            min: 0,
            max: maxAxisM,
            grid: { display: false },
            ticks: {
              stepSize: maxAxisM <= 12 ? 2 : 3,
              color: tickColor,
              font: { family: "Plus Jakarta Sans", size: 10, weight: "600" },
              callback: (v) => `${v}m`,
            },
          },
          y: {
            grid: { color: gridColor },
            ticks: {
              color: tickColor,
              font: { family: "Plus Jakarta Sans", size: 10 },
              callback: (v) => `${v} ${unit}`,
            },
          },
        },
      },
    });
    return;
  }

  // Respaldo simple por fecha si no hay fecha de nacimiento o edad > 24m
  const labels = records.map((r) =>
    formatDateES(r.date, { day: "numeric", month: "short" })
  );
  state.charts[key] = new window.Chart(ctx, {
    type: "line",
    data: {
      labels,
      datasets: [
        {
          data: records.map((r) => getValue(r)),
          borderColor: strokeColor,
          backgroundColor: fillColor,
          borderWidth: 3,
          fill: true,
          tension: 0.38,
          pointBackgroundColor: pointBg,
          pointBorderColor: strokeColor,
          pointBorderWidth: 2.5,
          pointRadius: 5,
          pointHoverRadius: 7,
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { display: false },
        tooltip: {
          backgroundColor: tooltipBg,
          titleColor: "#FDFCFB",
          bodyColor: "#F8FAFC",
          padding: 10,
          cornerRadius: 12,
          displayColors: false,
          callbacks: {
            label: (item) => `${item.parsed.y} ${unit}`,
          },
        },
      },
      scales: {
        x: {
          grid: { display: false },
          ticks: {
            color: tickColor,
            font: { family: "Plus Jakarta Sans", size: 11, weight: "600" },
          },
        },
        y: {
          grid: { color: gridColor },
          ticks: {
            color: tickColor,
            font: { family: "Plus Jakarta Sans", size: 11 },
            callback: (val) => `${val} ${unit}`,
          },
        },
      },
    },
  });
}

function renderOffscreenComparisonChartPNG({
  metricKey,
  records,
  getValue,
  unit,
  primaryColor,
}) {
  if (typeof window.Chart === "undefined" || records.length === 0) return null;

  const canvas = document.createElement("canvas");
  canvas.width = 1040;
  canvas.height = 430;
  const ctx = canvas.getContext("2d");

  const hasDOB = Boolean(state.babyProfile.birthDate);
  const effectiveDue = getEffectiveDueDate();
  const hasPreterm = Boolean(effectiveDue);

  const chronoPoints = hasDOB
    ? buildChartPointSeries(records, getValue, state.babyProfile.birthDate)
    : [];
  const corrPoints =
    hasDOB && hasPreterm
      ? buildChartPointSeries(records, getValue, effectiveDue)
      : [];

  const allAgePoints = [...chronoPoints, ...corrPoints];
  const useOMS =
    hasDOB && allAgePoints.length > 0 && allAgePoints.every((p) => p.x <= 24);

  const whiteBgPlugin = {
    id: "pdfWhiteBg",
    beforeDraw: (chart) => {
      const { ctx: c, width, height } = chart;
      c.save();
      c.fillStyle = "#FFFFFF";
      c.fillRect(0, 0, width, height);
      c.restore();
    },
  };

  let chartConfig;
  if (useOMS) {
    const sex = state.babyProfile.sex === "girl" ? "girl" : "boy";
    const table = WHO_STANDARDS[sex][metricKey];
    const maxBabyM = Math.max(...allAgePoints.map((p) => p.x), 0);
    const maxAxisM = Math.min(24, Math.max(6, Math.ceil(maxBabyM + 2)));
    const toWHOSeries = (arr) =>
      WHO_MONTHS.map((m, i) => ({ x: m, y: arr[i] }));

    const datasets = [
      {
        label: "P3 / P97 OMS",
        data: toWHOSeries(table.p3),
        borderColor: "rgba(148, 163, 184, 0.7)",
        borderWidth: 1.5,
        borderDash: [6, 6],
        pointRadius: 0,
        tension: 0.4,
        fill: false,
      },
      {
        label: "P15 OMS",
        data: toWHOSeries(table.p15),
        borderColor: "transparent",
        pointRadius: 0,
        tension: 0.4,
        fill: false,
      },
      {
        label: "P85 OMS",
        data: toWHOSeries(table.p85),
        borderColor: "transparent",
        backgroundColor: "rgba(148, 163, 184, 0.14)",
        pointRadius: 0,
        tension: 0.4,
        fill: "-1",
      },
      {
        label: "P50 OMS (mediana)",
        data: toWHOSeries(table.p50),
        borderColor: "rgba(100, 116, 139, 0.78)",
        borderWidth: 2,
        borderDash: [9, 5],
        pointRadius: 0,
        tension: 0.4,
        fill: false,
      },
      {
        label: "P97 OMS",
        data: toWHOSeries(table.p97),
        borderColor: "rgba(148, 163, 184, 0.7)",
        borderWidth: 1.5,
        borderDash: [6, 6],
        pointRadius: 0,
        tension: 0.4,
        fill: false,
      },
    ];

    if (hasPreterm && corrPoints.length > 0) {
      datasets.push({
        label: "Edad Corregida",
        data: corrPoints,
        borderColor: primaryColor,
        backgroundColor: primaryColor,
        borderWidth: 4,
        tension: 0.35,
        fill: false,
        pointBackgroundColor: "#FFFFFF",
        pointBorderColor: primaryColor,
        pointBorderWidth: 3.5,
        pointRadius: 7.5,
      });
    }

    datasets.push({
      label: "Edad Cronológica",
      data: chronoPoints,
      borderColor: hasPreterm ? "#EA580C" : primaryColor,
      backgroundColor: hasPreterm ? "#EA580C" : primaryColor,
      borderWidth: 4,
      tension: 0.35,
      fill: false,
      pointStyle: "circle",
      pointBackgroundColor: "#FFFFFF",
      pointBorderColor: hasPreterm ? "#EA580C" : primaryColor,
      pointBorderWidth: 3.5,
      pointRadius: 7.5,
    });

    chartConfig = {
      type: "line",
      data: { datasets },
      plugins: [whiteBgPlugin],
      options: {
        responsive: false,
        animation: false,
        layout: { padding: { top: 14, right: 24, bottom: 10, left: 12 } },
        plugins: {
          legend: {
            display: true,
            position: "bottom",
            labels: {
              color: "#334155",
              usePointStyle: true,
              pointStyle: "circle",
              boxWidth: 10,
              boxHeight: 10,
              padding: 18,
              font: { family: "Helvetica, Arial, sans-serif", size: 15, weight: "bold" },
              generateLabels: (chart) => {
                const visibleSet = new Set([
                  "Edad Corregida",
                  "Edad Cronológica",
                  "P50 OMS (mediana)",
                  "P3 / P97 OMS",
                ]);
                return chart.data.datasets
                  .map((ds, idx) => {
                    if (!visibleSet.has(ds.label)) return null;
                    return {
                      text: ds.label,
                      datasetIndex: idx,
                      hidden: false,
                      fontColor: "#334155",
                      pointStyle: "circle",
                      fillStyle: ds.borderColor,
                      strokeStyle: ds.borderColor,
                      lineWidth: 0,
                      lineDash: [],
                    };
                  })
                  .filter(Boolean);
              },
            },
          },
        },
        scales: {
          x: {
            type: "linear",
            min: 0,
            max: maxAxisM,
            title: {
              display: true,
              text: "Edad en meses",
              color: "#475569",
              font: { size: 14, weight: "bold" },
            },
            grid: { color: "#F1F5F9" },
            ticks: {
              stepSize: maxAxisM <= 12 ? 1 : 2,
              color: "#475569",
              font: { size: 14, weight: "600" },
              callback: (v) => `${v}m`,
            },
          },
          y: {
            grid: { color: "#E2E8F0" },
            ticks: {
              color: "#475569",
              font: { size: 14 },
              callback: (v) => `${v} ${unit}`,
            },
          },
        },
      },
    };
  } else {
    chartConfig = {
      type: "line",
      data: {
        labels: records.map((r) =>
          formatDateES(r.date, { day: "numeric", month: "short" })
        ),
        datasets: [
          {
            label: `Evolución (${unit})`,
            data: records.map((r) => getValue(r)),
            borderColor: primaryColor,
            borderWidth: 4,
            tension: 0.35,
            fill: false,
            pointBackgroundColor: "#FFFFFF",
            pointBorderColor: primaryColor,
            pointBorderWidth: 3.5,
            pointRadius: 7.5,
          },
        ],
      },
      plugins: [whiteBgPlugin],
      options: {
        responsive: false,
        animation: false,
        layout: { padding: 16 },
        plugins: {
          legend: { display: false },
        },
        scales: {
          x: { ticks: { color: "#475569", font: { size: 14 } } },
          y: {
            grid: { color: "#E2E8F0" },
            ticks: {
              color: "#475569",
              font: { size: 14 },
              callback: (v) => `${v} ${unit}`,
            },
          },
        },
      },
    };
  }

  const tempChart = new window.Chart(ctx, chartConfig);
  const dataUrl = canvas.toDataURL("image/png", 1.0);
  tempChart.destroy();
  return dataUrl;
}

function exportEvolutionChartsPDF() {
  if (!window.jspdf || !window.jspdf.jsPDF || typeof window.Chart === "undefined") {
    showToast("Las librerías de gráficos/PDF aún están cargando.", "peach");
    return;
  }

  const asc = getSortedMeasurements("asc");
  if (asc.length === 0) {
    showToast(
      "Registra al menos un control en Crecimiento para exportar los gráficos.",
      "peach"
    );
    return;
  }

  const { jsPDF } = window.jspdf;
  const docPdf = new jsPDF({ unit: "pt", format: "a4" });
  const pageWidth = docPdf.internal.pageSize.getWidth();
  const pageHeight = docPdf.internal.pageSize.getHeight();

  const p = state.babyProfile || DEFAULT_BABY_PROFILE;
  const babyName = p.name || "Lucca";
  const currentAge = calculateBabyAge(p.birthDate);
  const currentCorrected = calculateCorrectedAge();
  const effectiveDue = getEffectiveDueDate(p);
  const gestBadge = formatGestationBadge(p);
  const generatedStr = new Date().toLocaleDateString("es-ES", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });

  // 1. Encabezado principal
  const headerH = currentCorrected?.valid ? 104 : 86;
  docPdf.setFillColor(240, 249, 255);
  docPdf.roundedRect(36, 28, pageWidth - 72, headerH, 12, 12, "F");
  docPdf.setDrawColor(125, 211, 252);
  docPdf.setLineWidth(1.2);
  docPdf.roundedRect(36, 28, pageWidth - 72, headerH, 12, 12, "S");

  docPdf.setTextColor(30, 41, 59);
  docPdf.setFont("helvetica", "bold");
  docPdf.setFontSize(15.5);
  docPdf.text("Informe Comparativo de Evolución y Gráficos - LuccApp", 50, 54);

  docPdf.setFont("helvetica", "normal");
  docPdf.setFontSize(9.5);
  docPdf.setTextColor(71, 85, 105);
  let hy = 74;
  docPdf.text(
    `Bebé: ${babyName} (${p.sex === "girl" ? "Niña" : "Niño"})   |   Nacimiento: ${
      p.birthDate ? formatDateES(p.birthDate) : "No registrada"
    }   |   Edad cronológica: ${currentAge?.valid ? currentAge.text : "—"}`,
    50,
    hy
  );
  if (currentCorrected?.valid) {
    hy += 17;
    docPdf.text(
      `Prematuro (${gestBadge})   |   FPP: ${formatDateES(
        effectiveDue
      )}   |   Edad corregida actual: ${currentCorrected.text}`,
      50,
      hy
    );
  }
  hy += 17;
  docPdf.text(`Fecha de emisión: ${generatedStr}`, 50, hy);

  // 2. Tarjetas resumen de aumento % respecto al control anterior
  const headRecords = asc.filter(
    (r) =>
      r.headCircumference !== null &&
      r.headCircumference !== undefined &&
      r.headCircumference !== ""
  );
  const latest = asc[asc.length - 1];
  const latestHead = headRecords[headRecords.length - 1] || null;

  const wDelta = computeGrowthDelta(asc, (r) => Number(r.weight), 2, "kg");
  const hDelta = computeGrowthDelta(asc, (r) => Number(r.height), 1, "cm");
  const hcDelta = computeGrowthDelta(
    headRecords,
    (r) => Number(r.headCircumference),
    1,
    "cm"
  );

  const cardsY = 28 + headerH + 18;
  const cardGap = 10;
  const cardW = (pageWidth - 72 - cardGap * 2) / 3;
  const cardH = 74;

  const omsSummaryLine = (metricKey, rec, val) => {
    if (!rec || !p.birthDate) return "Sin referencia OMS";
    const mCron = calculateExactAgeMonths(p.birthDate, rec.date);
    const pCron = estimateOMSRange(metricKey, val, mCron) || "—";
    if (effectiveDue) {
      const mCorr = calculateExactAgeMonths(effectiveDue, rec.date);
      const pCorr = estimateOMSRange(metricKey, val, mCorr) || "—";
      return `Corr: ${pCorr.replace(" OMS", "")} | Cron: ${pCron.replace(" OMS", "")}`;
    }
    return `OMS: ${pCron}`;
  };

  const summaryCards = [
    {
      title: "PESO (último)",
      value: `${Number(latest.weight).toFixed(2)} kg`,
      delta: wDelta ? `${wDelta.diffText} (${wDelta.pctText})` : "1er control registrado",
      oms: omsSummaryLine("weight", latest, Number(latest.weight)),
      bg: [240, 249, 255],
      border: [125, 211, 252],
      accent: [2, 132, 199],
    },
    {
      title: "ESTATURA (última)",
      value: `${Number(latest.height).toFixed(1)} cm`,
      delta: hDelta ? `${hDelta.diffText} (${hDelta.pctText})` : "1er control registrado",
      oms: omsSummaryLine("height", latest, Number(latest.height)),
      bg: [245, 243, 255],
      border: [196, 181, 253],
      accent: [109, 40, 217],
    },
    {
      title: "P. CEFÁLICO (último)",
      value: latestHead ? `${Number(latestHead.headCircumference).toFixed(1)} cm` : "—",
      delta: hcDelta
        ? `${hcDelta.diffText} (${hcDelta.pctText})`
        : latestHead
        ? "1er control registrado"
        : "Sin datos",
      oms: latestHead
        ? omsSummaryLine("head", latestHead, Number(latestHead.headCircumference))
        : "—",
      bg: [240, 253, 244],
      border: [134, 239, 172],
      accent: [21, 128, 61],
    },
  ];

  summaryCards.forEach((c, idx) => {
    const x = 36 + idx * (cardW + cardGap);
    docPdf.setFillColor(...c.bg);
    docPdf.roundedRect(x, cardsY, cardW, cardH, 10, 10, "F");
    docPdf.setDrawColor(...c.border);
    docPdf.setLineWidth(1);
    docPdf.roundedRect(x, cardsY, cardW, cardH, 10, 10, "S");

    docPdf.setFont("helvetica", "bold");
    docPdf.setFontSize(7.5);
    docPdf.setTextColor(100, 116, 139);
    docPdf.text(c.title, x + 10, cardsY + 16);

    docPdf.setFontSize(13.5);
    docPdf.setTextColor(30, 41, 59);
    docPdf.text(c.value, x + 10, cardsY + 34);

    docPdf.setFontSize(8.5);
    docPdf.setTextColor(...c.accent);
    docPdf.text(c.delta, x + 10, cardsY + 50);

    docPdf.setFont("helvetica", "normal");
    docPdf.setFontSize(7.5);
    docPdf.setTextColor(71, 85, 105);
    docPdf.text(c.oms, x + 10, cardsY + 64);
  });

  // 3. Tabla comparativa de variación % y percentiles OMS (Corregida vs Cronológica)
  let cursorY = cardsY + cardH + 24;
  docPdf.setFont("helvetica", "bold");
  docPdf.setFontSize(11.5);
  docPdf.setTextColor(30, 41, 59);
  docPdf.text(
    "1. Comparativa de Controles: Edad Cronológica vs. Corregida y % de Aumento",
    36,
    cursorY
  );

  const fmtCellWithDelta = (currVal, prevVal, dec, unit) => {
    const base = `${currVal.toFixed(dec)} ${unit}`;
    if (prevVal === null || prevVal === undefined || prevVal <= 0) return base;
    const diff = currVal - prevVal;
    const pct = (diff / prevVal) * 100;
    const sign = diff >= 0 ? "+" : "";
    return `${base}\n(${sign}${diff.toFixed(dec)} | ${sign}${pct.toFixed(1)}%)`;
  };

  let lastPrevHead = null;
  const compRows = asc.map((r, i) => {
    const prev = i > 0 ? asc[i - 1] : null;
    const age = calculateBabyAge(p.birthDate, r.date);
    const corr = calculateCorrectedAge(r.date, p);
    const mCron = calculateExactAgeMonths(p.birthDate, r.date);
    const mCorr = effectiveDue ? calculateExactAgeMonths(effectiveDue, r.date) : null;

    const wVal = Number(r.weight);
    const hVal = Number(r.height);
    const hasHc =
      r.headCircumference !== null &&
      r.headCircumference !== undefined &&
      r.headCircumference !== "";
    const hcVal = hasHc ? Number(r.headCircumference) : null;

    const wOmsCron = estimateOMSRange("weight", wVal, mCron) || "—";
    const wOmsCorr = mCorr !== null ? estimateOMSRange("weight", wVal, mCorr) || "—" : null;
    const hOmsCron = estimateOMSRange("height", hVal, mCron) || "—";
    const hOmsCorr = mCorr !== null ? estimateOMSRange("height", hVal, mCorr) || "—" : null;

    const hcCell = hasHc
      ? fmtCellWithDelta(hcVal, lastPrevHead, 1, "cm")
      : "—";
    if (hasHc) lastPrevHead = hcVal;

    return [
      formatDateES(r.date),
      corr?.valid
        ? `Cron: ${age?.text || "—"}\nCorr: ${corr.text}`
        : age?.valid
        ? age.text
        : "—",
      fmtCellWithDelta(wVal, prev ? Number(prev.weight) : null, 2, "kg"),
      wOmsCorr
        ? `Corr: ${wOmsCorr.replace(" OMS", "")}\nCron: ${wOmsCron.replace(" OMS", "")}`
        : wOmsCron,
      fmtCellWithDelta(hVal, prev ? Number(prev.height) : null, 1, "cm"),
      hOmsCorr
        ? `Corr: ${hOmsCorr.replace(" OMS", "")}\nCron: ${hOmsCron.replace(" OMS", "")}`
        : hOmsCron,
      hcCell,
    ];
  });

  docPdf.autoTable({
    startY: cursorY + 10,
    margin: { left: 36, right: 36 },
    head: [
      [
        "Fecha",
        "Edad (Cron. / Corr.)",
        "Peso (% aumento)",
        "OMS Peso",
        "Estatura (% aumento)",
        "OMS Estatura",
        "P. Cef. (%)",
      ],
    ],
    body: compRows,
    styles: {
      fontSize: 7.8,
      cellPadding: 5.5,
      textColor: [30, 41, 59],
      lineColor: [238, 242, 246],
      lineWidth: 0.5,
    },
    headStyles: {
      fillColor: [125, 211, 252],
      textColor: [15, 23, 42],
      fontStyle: "bold",
    },
    alternateRowStyles: { fillColor: [253, 252, 251] },
  });

  // 4. Páginas de Gráficos Comparativos (Edad Corregida vs Edad Cronológica en OMS)
  const chartSpecs = [
    {
      metricKey: "weight",
      title: "2. Gráfico de Peso vs. Edad (kg) — Comparativa OMS",
      delta: wDelta,
      records: asc,
      getValue: (r) => Number(r.weight),
      unit: "kg",
      color: "#0284C7",
    },
    {
      metricKey: "height",
      title: "3. Gráfico de Estatura vs. Edad (cm) — Comparativa OMS",
      delta: hDelta,
      records: asc,
      getValue: (r) => Number(r.height),
      unit: "cm",
      color: "#7C3AED",
    },
  ];

  if (headRecords.length > 0) {
    chartSpecs.push({
      metricKey: "head",
      title: "4. Gráfico de Perímetro Cefálico vs. Edad (cm) — Comparativa OMS",
      delta: hcDelta,
      records: headRecords,
      getValue: (r) => Number(r.headCircumference),
      unit: "cm",
      color: "#059669",
    });
  }

  const imgW = pageWidth - 72;
  const imgH = Math.round((imgW * 430) / 1040);

  docPdf.addPage();
  let chartY = 48;

  chartSpecs.forEach((spec, idx) => {
    const blockNeeded = imgH + 62;
    if (chartY + blockNeeded > pageHeight - 46) {
      docPdf.addPage();
      chartY = 48;
    }

    docPdf.setFont("helvetica", "bold");
    docPdf.setFontSize(11.5);
    docPdf.setTextColor(30, 41, 59);
    docPdf.text(spec.title, 36, chartY);

    docPdf.setFont("helvetica", "normal");
    docPdf.setFontSize(8.5);
    docPdf.setTextColor(71, 85, 105);
    const subLine = spec.delta
      ? `Variación último control: ${spec.delta.summaryText}`
      : "Primer control registrado (el % de aumento aparecerá a partir del 2º control).";
    docPdf.text(subLine, 36, chartY + 14);

    const png = renderOffscreenComparisonChartPNG({
      metricKey: spec.metricKey,
      records: spec.records,
      getValue: spec.getValue,
      unit: spec.unit,
      primaryColor: spec.color,
    });

    if (png) {
      docPdf.setDrawColor(226, 232, 240);
      docPdf.setLineWidth(0.8);
      docPdf.roundedRect(36, chartY + 22, imgW, imgH + 6, 8, 8, "S");
      docPdf.addImage(png, "PNG", 38, chartY + 25, imgW - 4, imgH);
    }

    chartY += blockNeeded + 22;

    if (idx === chartSpecs.length - 1) {
      docPdf.setFontSize(8);
      docPdf.setTextColor(100, 116, 139);
      docPdf.text(
        "Nota: Bandas orientativas OMS (P3, P15–P85, P50 y P97 de 0 a 24 meses). La curva de color principal representa Edad Corregida y la curva naranja Edad Cronológica.",
        36,
        Math.min(chartY, pageHeight - 42),
        { maxWidth: pageWidth - 72 }
      );
    }
  });

  // Pie de página en todas las hojas
  const totalPages = docPdf.internal.getNumberOfPages();
  for (let i = 1; i <= totalPages; i++) {
    docPdf.setPage(i);
    docPdf.setFontSize(8);
    docPdf.setTextColor(100, 116, 139);
    docPdf.text(
      `LuccApp — Evolución Comparativa de ${babyName} · Página ${i} de ${totalPages}`,
      pageWidth / 2,
      pageHeight - 22,
      { align: "center" }
    );
  }

  const slug = normalizeText(babyName).replace(/[^a-z0-9]+/g, "-") || "bebe";
  docPdf.save(`Evolucion-Comparativa-${slug}-LuccApp.pdf`);
  showToast("PDF comparativo con gráficos y % descargado", "mint");
}

function exportMedicalHistoryPDF() {
  if (!window.jspdf || !window.jspdf.jsPDF) {
    showToast("La librería PDF aún está cargando. Intenta nuevamente.", "peach");
    return;
  }

  const { jsPDF } = window.jspdf;
  const docPdf = new jsPDF({ unit: "pt", format: "a4" });
  const pageWidth = docPdf.internal.pageSize.getWidth();
  const p = state.babyProfile || DEFAULT_BABY_PROFILE;
  const babyName = p.name || "Lucca";
  const currentAge = calculateBabyAge(p.birthDate);
  const currentCorrected = calculateCorrectedAge();
  const effectiveDue = getEffectiveDueDate(p);
  const gestBadge = formatGestationBadge(p);
  const generatedStr = new Date().toLocaleDateString("es-ES", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });

  // Encabezado pastel celeste con ficha del bebé (incluyendo prematuridad si aplica)
  const hasEmergencyLine = Boolean(p.bloodType || p.allergies || p.medicalId || p.insurance);
  const extraLines = (currentCorrected?.valid ? 1 : 0) + (hasEmergencyLine ? 1 : 0);
  const headerH = 86 + extraLines * 17;

  docPdf.setFillColor(240, 249, 255);
  docPdf.roundedRect(36, 30, pageWidth - 72, headerH, 12, 12, "F");
  docPdf.setDrawColor(125, 211, 252);
  docPdf.setLineWidth(1.2);
  docPdf.roundedRect(36, 30, pageWidth - 72, headerH, 12, 12, "S");

  docPdf.setTextColor(30, 41, 59);
  docPdf.setFont("helvetica", "bold");
  docPdf.setFontSize(16);
  docPdf.text("Historial Médico y Vacunación - LuccApp", 52, 56);

  docPdf.setFont("helvetica", "normal");
  docPdf.setFontSize(9.5);
  docPdf.setTextColor(71, 85, 105);
  let headerY = 76;
  docPdf.text(
    `Bebé: ${babyName} (${p.sex === "girl" ? "Niña" : "Niño"})   |   Nacimiento: ${
      p.birthDate ? formatDateES(p.birthDate) : "No registrada"
    }   |   Edad cronológica: ${currentAge?.valid ? currentAge.text : "—"}`,
    52,
    headerY
  );

  if (currentCorrected?.valid) {
    headerY += 17;
    docPdf.text(
      `Prematuro (${gestBadge})   |   FPP: ${formatDateES(
        effectiveDue
      )}   |   Edad corregida actual: ${currentCorrected.text}`,
      52,
      headerY
    );
  }

  if (hasEmergencyLine) {
    headerY += 17;
    const infoBits = [
      p.bloodType ? `Grupo: ${p.bloodType}` : "",
      p.medicalId ? `RUT/ID: ${p.medicalId}` : "",
      p.insurance ? `Previsión: ${p.insurance}` : "",
      p.allergies ? `Alergias: ${p.allergies}` : "",
    ].filter(Boolean);
    docPdf.text(infoBits.join("   |   "), 52, headerY);
  }

  headerY += 17;
  docPdf.text(`Fecha de emisión: ${generatedStr}`, 52, headerY);

  let cursorY = 30 + headerH + 24;
  let sectionNum = 1;

  // Sección opcional: Próximas Citas Médicas de Mi Lucca (separadas de las de Mi Chechi)
  const { upcoming: allUpcomingForPdf } = getSortedAppointments();
  const upcoming = allUpcomingForPdf.filter((apt) => !isPartnerAppointment(apt));
  const partnerUpcoming = allUpcomingForPdf.filter((apt) => isPartnerAppointment(apt));
  if (upcoming.length > 0) {
    docPdf.setFont("helvetica", "bold");
    docPdf.setFontSize(12);
    docPdf.setTextColor(30, 41, 59);
    docPdf.text(`${sectionNum++}. Próximas Citas Médicas — Mi ${babyName}`, 36, cursorY);

    docPdf.autoTable({
      startY: cursorY + 10,
      margin: { left: 36, right: 36 },
      head: [["Fecha y Hora", "Especialidad / Motivo", "Lugar", "Notas"]],
      body: upcoming.map((apt) => [
        `${formatDateES(apt.date)} · ${formatTimeES(apt.time)}`,
        apt.specialty || "—",
        apt.location || "—",
        apt.notes || "—",
      ]),
      styles: {
        fontSize: 8.5,
        cellPadding: 6,
        textColor: [30, 41, 59],
        lineColor: [238, 242, 246],
        lineWidth: 0.5,
      },
      headStyles: {
        fillColor: [221, 214, 254],
        textColor: [15, 23, 42],
        fontStyle: "bold",
      },
      alternateRowStyles: { fillColor: [253, 252, 251] },
    });

    cursorY = (docPdf.lastAutoTable?.finalY || cursorY + 60) + 24;
  }

  // Sección: Métricas de crecimiento
  if (cursorY > 680) {
    docPdf.addPage();
    cursorY = 50;
  }
  docPdf.setFont("helvetica", "bold");
  docPdf.setFontSize(12);
  docPdf.setTextColor(30, 41, 59);
  docPdf.text(
    `${sectionNum++}. Registro Cronológico de Crecimiento y Observaciones`,
    36,
    cursorY
  );

  const ascMeasurements = getSortedMeasurements("asc");
  const growthRows =
    ascMeasurements.length > 0
      ? ascMeasurements.map((r) => {
          const age = calculateBabyAge(p.birthDate, r.date);
          const corr = calculateCorrectedAge(r.date, p);
          const ageM = effectiveDue
            ? calculateExactAgeMonths(effectiveDue, r.date)
            : calculateExactAgeMonths(p.birthDate, r.date);
          const pctW = estimateOMSRange("weight", Number(r.weight), ageM);
          const ageCell = corr?.valid
            ? `Cron: ${age?.text || "—"}\nCorr: ${corr.text}`
            : age?.valid
            ? age.text
            : "—";
          return [
            formatDateES(r.date),
            ageCell,
            `${Number(r.weight).toFixed(2)} kg${pctW ? `\n(${pctW})` : ""}`,
            `${Number(r.height).toFixed(1)} cm`,
            r.headCircumference
              ? `${Number(r.headCircumference).toFixed(1)} cm`
              : "—",
            r.location || "—",
            r.notes || "—",
          ];
        })
      : [["Sin registros de crecimiento", "", "", "", "", "", ""]];

  docPdf.autoTable({
    startY: cursorY + 10,
    margin: { left: 36, right: 36 },
    head: [
      [
        "Fecha",
        "Edad",
        "Peso (OMS)",
        "Estatura",
        "P. Cef.",
        "Lugar",
        "Observaciones médicas",
      ],
    ],
    body: growthRows,
    styles: {
      fontSize: 8.5,
      cellPadding: 6,
      textColor: [30, 41, 59],
      lineColor: [238, 242, 246],
      lineWidth: 0.5,
    },
    headStyles: {
      fillColor: [125, 211, 252],
      textColor: [15, 23, 42],
      fontStyle: "bold",
    },
    alternateRowStyles: { fillColor: [253, 252, 251] },
    columnStyles: {
      6: { cellWidth: 135 },
    },
  });

  // Sección: Registro de Vacunación
  cursorY = (docPdf.lastAutoTable?.finalY || 220) + 26;
  if (cursorY > 680) {
    docPdf.addPage();
    cursorY = 50;
  }

  docPdf.setFont("helvetica", "bold");
  docPdf.setFontSize(12);
  docPdf.setTextColor(30, 41, 59);
  docPdf.text(`${sectionNum++}. Registro Completo de Vacunación`, 36, cursorY);

  const sortedVaccines = [...state.vaccines].sort((a, b) =>
    (a.date || "").localeCompare(b.date || "")
  );

  const vaccineRows =
    sortedVaccines.length > 0
      ? sortedVaccines.map((v) => {
          const age = calculateBabyAge(p.birthDate, v.date);
          return [
            v.name,
            v.suggestedAge || "—",
            v.status === "applied" ? "Aplicada" : "Pendiente",
            formatDateES(v.date),
            age?.valid ? age.text : "—",
            v.location || "—",
            v.notes || "—",
          ];
        })
      : [["Sin vacunas registradas", "", "", "", "", "", ""]];

  docPdf.autoTable({
    startY: cursorY + 10,
    margin: { left: 36, right: 36 },
    head: [
      [
        "Vacuna",
        "Edad sug.",
        "Estado",
        "Fecha",
        "Edad bebé",
        "Centro de salud",
        "Lote / Observaciones",
      ],
    ],
    body: vaccineRows,
    styles: {
      fontSize: 8.5,
      cellPadding: 6,
      textColor: [30, 41, 59],
      lineColor: [238, 242, 246],
      lineWidth: 0.5,
    },
    headStyles: {
      fillColor: [196, 181, 253],
      textColor: [15, 23, 42],
      fontStyle: "bold",
    },
    alternateRowStyles: { fillColor: [253, 252, 251] },
    didParseCell: (data) => {
      if (data.section === "body" && data.column.index === 2) {
        if (data.cell.raw === "Aplicada") {
          data.cell.styles.fillColor = [240, 253, 244];
          data.cell.styles.textColor = [20, 83, 45];
          data.cell.styles.fontStyle = "bold";
        } else if (data.cell.raw === "Pendiente") {
          data.cell.styles.fillColor = [255, 247, 237];
          data.cell.styles.textColor = [124, 45, 18];
          data.cell.styles.fontStyle = "bold";
        }
      }
    },
  });

  // Sección opcional: Bitácora reciente de Fiebre y Medicamentos (últimos 20)
  const recentHealthLogs = getSortedHealthLogs().slice(0, 20);
  if (recentHealthLogs.length > 0) {
    cursorY = (docPdf.lastAutoTable?.finalY || 220) + 26;
    if (cursorY > 680) {
      docPdf.addPage();
      cursorY = 50;
    }

    docPdf.setFont("helvetica", "bold");
    docPdf.setFontSize(12);
    docPdf.setTextColor(30, 41, 59);
    docPdf.text(
      `${sectionNum++}. Bitácora de Fiebre, Medicamentos y Síntomas`,
      36,
      cursorY
    );

    docPdf.autoTable({
      startY: cursorY + 10,
      margin: { left: 36, right: 36 },
      head: [["Fecha y Hora", "Tipo", "Detalle / Dosis", "Temp.", "Notas"]],
      body: recentHealthLogs.map((h) => [
        `${formatDateES(h.date)} · ${formatTimeES(h.time)}`,
        h.type === "medication"
          ? "Medicamento"
          : h.type === "fever"
          ? "Fiebre"
          : "Síntoma",
        h.type === "medication"
          ? `${h.medName || "—"}${h.medDose ? ` (${h.medDose})` : ""}`
          : "—",
        h.temperature ? `${Number(h.temperature).toFixed(1)} °C` : "—",
        h.notes || "—",
      ]),
      styles: {
        fontSize: 8.5,
        cellPadding: 6,
        textColor: [30, 41, 59],
        lineColor: [238, 242, 246],
        lineWidth: 0.5,
      },
      headStyles: {
        fillColor: [253, 186, 116],
        textColor: [15, 23, 42],
        fontStyle: "bold",
      },
      alternateRowStyles: { fillColor: [253, 252, 251] },
    });
  }

  // Sección opcional separada: Próximas Citas Médicas de Mi Chechi
  if (partnerUpcoming.length > 0) {
    cursorY = (docPdf.lastAutoTable?.finalY || 220) + 26;
    if (cursorY > 680) {
      docPdf.addPage();
      cursorY = 50;
    }

    docPdf.setFont("helvetica", "bold");
    docPdf.setFontSize(12);
    docPdf.setTextColor(124, 45, 18);
    docPdf.text(
      `${sectionNum++}. Próximas Citas Médicas — Mi Chechi`,
      36,
      cursorY
    );

    docPdf.autoTable({
      startY: cursorY + 10,
      margin: { left: 36, right: 36 },
      head: [["Paciente", "Fecha y Hora", "Especialidad / Motivo", "Lugar", "Notas"]],
      body: partnerUpcoming.map((apt) => [
        getAppointmentPatientLabel(apt),
        `${formatDateES(apt.date)} · ${formatTimeES(apt.time)}`,
        apt.specialty || "—",
        apt.location || "—",
        apt.notes || "—",
      ]),
      styles: {
        fontSize: 8.5,
        cellPadding: 6,
        textColor: [30, 41, 59],
        lineColor: [254, 215, 170],
        lineWidth: 0.5,
      },
      headStyles: {
        fillColor: [254, 215, 170],
        textColor: [124, 45, 18],
        fontStyle: "bold",
      },
      alternateRowStyles: { fillColor: [255, 247, 237] },
    });
  }

  // Pie de página en todas las hojas
  const totalPages = docPdf.internal.getNumberOfPages();
  for (let i = 1; i <= totalPages; i++) {
    docPdf.setPage(i);
    docPdf.setFontSize(8);
    docPdf.setTextColor(100, 116, 139);
    docPdf.text(
      `LuccApp — Historial de ${babyName} · Página ${i} de ${totalPages}`,
      pageWidth / 2,
      docPdf.internal.pageSize.getHeight() - 24,
      { align: "center" }
    );
  }

  const slug = normalizeText(babyName).replace(/[^a-z0-9]+/g, "-") || "bebe";
  docPdf.save(`Historial-Medico-${slug}-LuccApp.pdf`);
  showToast("Historial PDF completo descargado", "sky");
}

/* ============================================================================
   NAVEGACIÓN ENTRE PESTAÑAS
   ============================================================================ */

function switchTab(tabName) {
  state.activeTab = tabName;
  document.body.classList.toggle("is-home", tabName === "appointments");

  document.querySelectorAll(".tab-panel").forEach((panel) => {
    panel.classList.toggle("hidden", panel.id !== `tab-${tabName}`);
  });

  document.querySelectorAll(".nav-item").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.tab === tabName);
  });

  updateDailyFeedingAlertBanner();

  // Renderizar gráficos al entrar a Evolución para que el canvas calcule su ancho exacto
  if (tabName === "evolution") {
    requestAnimationFrame(() => renderEvolution());
  }

  window.scrollTo({ top: 0, behavior: "smooth" });
}

/* ============================================================================
   AUTENTICACIÓN Y ARRANQUE DE LA APP
   ============================================================================ */

function showAuthError(msg) {
  const box = document.getElementById("auth-error-box");
  if (!msg) {
    box.classList.add("hidden");
    box.textContent = "";
    return;
  }
  box.textContent = msg;
  box.classList.remove("hidden");
}

function showScreen(screenName) {
  document
    .getElementById("loading-screen")
    .classList.toggle("hidden", screenName !== "loading");
  document
    .getElementById("auth-screen")
    .classList.toggle("hidden", screenName !== "auth");
  document
    .getElementById("app-shell")
    .classList.toggle("hidden", screenName !== "app");
}

function enterDemoMode() {
  state.mode = "demo";
  state.user = { displayName: "Familia (Demo)", email: "demo@luccapp.local" };
  loadDemoData();
  showScreen("app");
  renderAll();
  showToast("Modo Prueba Local activo (datos guardados en tu navegador)", "peach");
}

async function handleGoogleSignIn() {
  showAuthError("");

  if (!isFirebaseConfigured) {
    showAuthError(
      "Primero pega tus credenciales de Firebase en firebase-config.js, o usa el botón 'Entrar en Modo Prueba Local' para probar la app ahora."
    );
    return;
  }

  try {
    await signInWithPopup(auth, googleProvider);
  } catch (err) {
    // En Safari iOS PWA (standalone), los popups pueden bloquearse -> usar redirect
    if (
      err.code === "auth/popup-blocked" ||
      err.code === "auth/operation-not-supported-in-this-environment"
    ) {
      await signInWithRedirect(auth, googleProvider);
      return;
    }
    if (err.code !== "auth/popup-closed-by-user") {
      console.error("Error de inicio de sesión:", err);
      showAuthError(
        `No se pudo iniciar sesión con Google (${err.code || err.message}). Verifica que el dominio esté autorizado en Firebase Auth.`
      );
    }
  }
}

async function handleSignOut() {
  clearFirestoreListeners();
  state.pendingSyncSources.clear();
  try {
    localStorage.removeItem(LAST_AUTH_USER_KEY);
  } catch (_) {}
  if (state.mode === "firebase" && auth) {
    await signOut(auth);
  }
  state.user = null;
  showScreen("auth");
}

function enterAuthenticatedApp(user) {
  state.mode = "firebase";
  state.user = user;
  try {
    if (user?.email) localStorage.setItem(LAST_AUTH_USER_KEY, user.email);
  } catch (_) {}
  showAuthError("");
  showScreen("app");
  subscribeFirestoreData();
  renderSyncStatus();
}

async function bootstrapAuth() {
  if (!isFirebaseConfigured) {
    document.getElementById("firebase-setup-banner").classList.remove("hidden");
    document.getElementById("btn-demo-mode").classList.remove("hidden");
    showScreen("auth");
    return;
  }

  let authResolved = false;

  // Salvavidas de arranque (3.5s): jamás quedar pegado en "Preparando el historial…"
  const rescueBtn = document.getElementById("btn-loading-rescue");
  const loadingText = document.getElementById("loading-status-text");
  const rescueTimer = setTimeout(() => {
    if (authResolved) return;
    if (auth?.currentUser) {
      authResolved = true;
      enterAuthenticatedApp(auth.currentUser);
      return;
    }
    let lastEmail = "";
    try {
      lastEmail = localStorage.getItem(LAST_AUTH_USER_KEY) || "";
    } catch (_) {}
    if (lastEmail) {
      if (loadingText) {
        loadingText.textContent = "Señal débil detectada. Abriendo datos guardados…";
      }
      authResolved = true;
      enterAuthenticatedApp({ email: lastEmail, displayName: "Familia (Offline)" });
    } else if (rescueBtn) {
      if (loadingText) {
        loadingText.textContent = "La conexión está tardando más de lo normal.";
      }
      rescueBtn.classList.remove("hidden");
    }
  }, 3500);

  if (rescueBtn) {
    rescueBtn.addEventListener("click", () => {
      clearTimeout(rescueTimer);
      authResolved = true;
      showScreen("auth");
    });
  }

  // Registrar onAuthStateChanged PRIMERO (resuelve desde caché local IndexedDB al instante sin esperar red)
  onAuthStateChanged(auth, async (user) => {
    clearTimeout(rescueTimer);
    if (!user) {
      // Si ya entramos con caché offline sin red, no expulsar al usuario hasta verificar online
      if (authResolved && !navigator.onLine) return;
      authResolved = true;
      clearFirestoreListeners();
      state.user = null;
      showScreen("auth");
      return;
    }

    // Validar lista opcional de correos de ambos padres
    const allowed = (FAMILY_SETTINGS.allowedEmails || [])
      .map((e) => e.trim().toLowerCase())
      .filter(Boolean);
    const userEmail = (user.email || "").toLowerCase();

    if (allowed.length > 0 && !allowed.includes(userEmail)) {
      authResolved = true;
      await signOut(auth);
      showAuthError(
        `La cuenta ${user.email} no está autorizada en este espacio familiar. Agrega el correo en firebase-config.js y firestore.rules.`
      );
      showScreen("auth");
      return;
    }

    const alreadySubscribedSameUser =
      authResolved && state.user?.email === user.email && state.unsubscribers.length > 0;
    authResolved = true;
    state.user = user;
    if (!alreadySubscribedSameUser) {
      enterAuthenticatedApp(user);
    } else {
      renderSyncStatus();
    }
  });

  // getRedirectResult corre en segundo plano SOLO si hay red (NUNCA bloquea el arranque)
  if (navigator.onLine) {
    getRedirectResult(auth).catch((err) => {
      console.warn("Resultado redirect Google Auth:", err);
    });
  }
}

/* ============================================================================
   EVENT LISTENERS E INTERACCIONES
   ============================================================================ */

function bindEvents() {
  // Auth
  document
    .getElementById("btn-google-signin")
    .addEventListener("click", handleGoogleSignIn);
  document
    .getElementById("btn-demo-mode")
    .addEventListener("click", enterDemoMode);
  document
    .getElementById("btn-signout")
    .addEventListener("click", handleSignOut);
  document
    .getElementById("btn-hero-signout")
    .addEventListener("click", handleSignOut);
  document
    .getElementById("sync-badge")
    .addEventListener("click", showSyncStatusToast);
  document
    .getElementById("hero-sync-badge")
    .addEventListener("click", showSyncStatusToast);

  // Alternar tema claro / oscuro
  document.querySelectorAll("[data-theme-toggle]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const next = getCurrentTheme() === "dark" ? "light" : "dark";
      applyTheme(next, { persist: true, notify: true });
    });
  });

  // Navegación inferior
  document.querySelectorAll(".nav-item").forEach((btn) => {
    btn.addEventListener("click", () => switchTab(btn.dataset.tab));
  });

  // Descarga / guardado de fotos desde el visor en grande (iOS PWA + Android + PC)
  document
    .getElementById("photo-modal-download")
    .addEventListener("click", downloadCurrentLightboxPhoto);

  // Cerrar modales por botón o backdrop
  document.querySelectorAll("[data-close-modal]").forEach((btn) => {
    btn.addEventListener("click", () => closeModal(btn.dataset.closeModal));
  });
  document.querySelectorAll(".modal-backdrop").forEach((modal) => {
    if (modal.id === "modal-confirm") return;
    modal.addEventListener("click", (e) => {
      if (e.target === modal) modal.classList.add("hidden");
    });
  });

  // Perfil del bebé, prematuridad y ficha de emergencia
  const togglePretermFieldsUI = () => {
    const checked = document.getElementById("baby-preterm-toggle").checked;
    document
      .getElementById("baby-preterm-fields")
      .classList.toggle("hidden", !checked);
  };

  const updateBabyAgePreview = () => {
    const dob = document.getElementById("baby-dob-input").value;
    const isPreterm = document.getElementById("baby-preterm-toggle").checked;
    const gestW = document.getElementById("baby-gest-weeks").value;
    const gestD = document.getElementById("baby-gest-days").value;
    const due = document.getElementById("baby-due-date-input").value;
    const preview = document.getElementById("baby-age-preview");
    if (!dob) {
      preview.innerHTML = "Selecciona una fecha para ver la edad actual.";
      return;
    }
    const age = calculateBabyAge(dob);
    if (!age?.valid) {
      preview.innerHTML = "La fecha seleccionada está en el futuro.";
      return;
    }

    if (isPreterm) {
      const tempProfile = {
        birthDate: dob,
        isPreterm: true,
        gestationalWeeks: gestW ? Number(gestW) : null,
        gestationalDays: gestD ? Number(gestD) : 0,
        dueDate: due || "",
      };
      const effDue = getEffectiveDueDate(tempProfile);
      const corr = calculateCorrectedAge(getTodayISO(), tempProfile);
      preview.innerHTML = `
        <p><strong class="text-ink">Edad cronológica:</strong> ${escapeHTML(age.text)}</p>
        ${
          corr?.valid
            ? `<p class="text-[#5B21B6]"><strong>Edad corregida${
                effDue ? ` (FPP ${escapeHTML(formatDateES(effDue))})` : ""
              }:</strong> ${escapeHTML(corr.text)}</p>`
            : `<p class="text-muted">Ingresa semanas+días o fecha probable de parto para ver la edad corregida.</p>`
        }
      `;
    } else {
      preview.innerHTML = `Edad actual calculada: <strong class="text-ink">${escapeHTML(
        age.text
      )}</strong>`;
    }
  };

  const syncDueDateFromGestation = () => {
    const dob = document.getElementById("baby-dob-input").value;
    const w = document.getElementById("baby-gest-weeks").value;
    const d = document.getElementById("baby-gest-days").value || "0";
    if (dob && w) {
      const calcDue = computeDueDateFromGestation(dob, Number(w), Number(d));
      if (calcDue) document.getElementById("baby-due-date-input").value = calcDue;
    }
    updateBabyAgePreview();
  };

  const syncGestationFromDueDate = () => {
    const dob = document.getElementById("baby-dob-input").value;
    const due = document.getElementById("baby-due-date-input").value;
    if (dob && due) {
      const g = computeGestationFromDueDate(dob, due);
      if (g) {
        document.getElementById("baby-gest-weeks").value = g.weeks;
        document.getElementById("baby-gest-days").value = g.days;
      }
    }
    updateBabyAgePreview();
  };

  const openProfile = () => {
    const p = state.babyProfile || DEFAULT_BABY_PROFILE;
    const c = p.contacts || {};
    document.getElementById("baby-name-input").value = p.name || "Lucca";
    document.getElementById("baby-sex-input").value = p.sex === "girl" ? "girl" : "boy";
    document.getElementById("baby-dob-input").value = p.birthDate || "";
    document.getElementById("baby-preterm-toggle").checked = Boolean(p.isPreterm);
    document.getElementById("baby-gest-weeks").value =
      p.gestationalWeeks !== null && p.gestationalWeeks !== undefined
        ? p.gestationalWeeks
        : "";
    document.getElementById("baby-gest-days").value =
      p.gestationalDays !== null && p.gestationalDays !== undefined
        ? p.gestationalDays
        : "";
    document.getElementById("baby-due-date-input").value = p.dueDate || "";
    document.getElementById("baby-blood-input").value = p.bloodType || "";
    document.getElementById("baby-medid-input").value = p.medicalId || "";
    document.getElementById("baby-insurance-input").value = p.insurance || "";
    document.getElementById("baby-allergies-input").value = p.allergies || "";
    document.getElementById("baby-ped-name").value = c.pediatricianName || "";
    document.getElementById("baby-ped-phone").value = c.pediatricianPhone || "";
    document.getElementById("baby-urg-name").value = c.emergencyName || "";
    document.getElementById("baby-urg-phone").value = c.emergencyPhone || "";
    document.getElementById("baby-other-name").value = c.otherName || "";
    document.getElementById("baby-other-phone").value = c.otherPhone || "";
    togglePretermFieldsUI();
    updateBabyAgePreview();
    renderBabyEmergencyQuickView();
    openModal("modal-baby");
  };
  document
    .getElementById("btn-open-baby-profile")
    .addEventListener("click", openProfile);
  document
    .getElementById("btn-hero-baby-profile")
    .addEventListener("click", openProfile);
  document
    .getElementById("btn-banner-dob")
    .addEventListener("click", openProfile);

  document
    .getElementById("baby-dob-input")
    .addEventListener("input", () => {
      if (
        document.getElementById("baby-preterm-toggle").checked &&
        document.getElementById("baby-gest-weeks").value
      ) {
        syncDueDateFromGestation();
      } else {
        updateBabyAgePreview();
      }
    });

  document
    .getElementById("baby-preterm-toggle")
    .addEventListener("change", () => {
      togglePretermFieldsUI();
      updateBabyAgePreview();
    });
  document
    .getElementById("baby-gest-weeks")
    .addEventListener("input", syncDueDateFromGestation);
  document
    .getElementById("baby-gest-days")
    .addEventListener("input", syncDueDateFromGestation);
  document
    .getElementById("baby-due-date-input")
    .addEventListener("change", syncGestationFromDueDate);

  document.getElementById("form-baby").addEventListener("submit", async (e) => {
    e.preventDefault();
    const name = document.getElementById("baby-name-input").value.trim() || "Lucca";
    const isPreterm = document.getElementById("baby-preterm-toggle").checked;
    await saveBabyProfile({
      name,
      sex: document.getElementById("baby-sex-input").value,
      birthDate: document.getElementById("baby-dob-input").value,
      isPreterm,
      gestationalWeeks: document.getElementById("baby-gest-weeks").value,
      gestationalDays: document.getElementById("baby-gest-days").value,
      dueDate: document.getElementById("baby-due-date-input").value,
      bloodType: document.getElementById("baby-blood-input").value,
      medicalId: document.getElementById("baby-medid-input").value,
      insurance: document.getElementById("baby-insurance-input").value,
      allergies: document.getElementById("baby-allergies-input").value,
      contacts: {
        pediatricianName: document.getElementById("baby-ped-name").value,
        pediatricianPhone: document.getElementById("baby-ped-phone").value,
        emergencyName: document.getElementById("baby-urg-name").value,
        emergencyPhone: document.getElementById("baby-urg-phone").value,
        otherName: document.getElementById("baby-other-name").value,
        otherPhone: document.getElementById("baby-other-phone").value,
      },
    });
    closeModal("modal-baby");
    showToast(`Perfil y ficha de ${name} actualizados`, "mint");
  });

  // Selector superior de pestaña inicio (Tomas | Citas | Salud)
  document.querySelectorAll("[data-home-subtab]").forEach((btn) => {
    btn.addEventListener("click", () => switchHomeSubtab(btn.dataset.homeSubtab));
  });

  // Selector interno dentro de Comida (Leche y Gotas | Papillas IA)
  document.querySelectorAll("[data-food-subview]").forEach((btn) => {
    btn.addEventListener("click", () => switchFoodSubview(btn.dataset.foodSubview));
  });

  // -------- CONSULTOR IA DE PAPILLAS, RECETARIO Y CONGELADOR --------
  document
    .getElementById("solids-ai-modes")
    .addEventListener("click", (e) => {
      const chip = e.target.closest("[data-ai-mode]");
      if (!chip) return;
      state.aiSolidsMode = chip.dataset.aiMode;
      document
        .querySelectorAll("[data-ai-mode]")
        .forEach((c) => c.classList.toggle("active", c === chip));
    });

  document
    .getElementById("btn-ask-solids-ai")
    .addEventListener("click", askSolidsAI);

  document
    .getElementById("btn-new-recipe")
    .addEventListener("click", () => openRecipeModal());

  document
    .getElementById("solids-recipe-filters")
    .addEventListener("click", (e) => {
      const chip = e.target.closest("[data-recipe-filter]");
      if (!chip) return;
      state.recipeFilter = chip.dataset.recipeFilter;
      document
        .querySelectorAll("[data-recipe-filter]")
        .forEach((c) => c.classList.toggle("active", c === chip));
      renderSolids();
    });

  document
    .getElementById("form-add-tested-food")
    .addEventListener("submit", async (e) => {
      e.preventDefault();
      const input = document.getElementById("solids-custom-food-input");
      const food = (input?.value || "").trim();
      if (!food) return;
      const exists = state.testedFoods.some(
        (f) => f.toLowerCase() === food.toLowerCase()
      );
      if (!exists) {
        await saveTestedFoodsList([...state.testedFoods, food]);
        showToast(`🥑 ${food} agregado a alimentos probados`, "mint");
      }
      input.value = "";
    });

  document
    .getElementById("food-subview-solids")
    .addEventListener("click", async (e) => {
      const btn = e.target.closest("[data-action]");
      if (!btn) return;
      const { action, id, aiIndex, food, reaction } = btn.dataset;

      if (action === "toggle-tested-food" && food) {
        const lower = food.toLowerCase();
        const exists = state.testedFoods.some((f) => f.toLowerCase() === lower);
        const next = exists
          ? state.testedFoods.filter((f) => f.toLowerCase() !== lower)
          : [...state.testedFoods, food];
        await saveTestedFoodsList(next);
      } else if (
        action === "save-ai-recipe" ||
        action === "save-and-freeze-ai-recipe"
      ) {
        const idx = Number(aiIndex);
        const rec = state.aiSolidsResponse?.recipes?.[idx];
        if (!rec) return;
        const freezeNow = action === "save-and-freeze-ai-recipe";
        const portions = Math.max(1, Number(rec.portions) || 6);
        const res = await saveCollectionItem("recipes", null, {
          title: rec.title || "Papilla sugerida",
          stageTag: rec.stageTag || "6+ meses",
          mealType: rec.mealType || "papilla_salada",
          portions,
          portionSize: rec.portionSize || "60–80 g",
          prepMinutes: Number(rec.prepMinutes) || 20,
          ingredients: Array.isArray(rec.ingredients) ? rec.ingredients : [],
          steps: Array.isArray(rec.steps) ? rec.steps : [],
          textureNote: rec.textureNote || "",
          freezable: Boolean(rec.freezable),
          freezerDays: Number(rec.freezerDays) || 30,
          fridgeDays: Number(rec.fridgeDays) || 2,
          freezeGuide: rec.freezeGuide || "",
          nutrientsFocus: Array.isArray(rec.nutrientsFocus) ? rec.nutrientsFocus : [],
          frozenPortions: freezeNow ? portions : 0,
          frozenDate: freezeNow ? getTodayISO() : "",
          reaction: "none",
          source: "gemini",
          updatedAtMs: Date.now(),
        });
        showToast(
          res?.queued
            ? "☁️ Receta guardada en tu celular"
            : freezeNow
            ? `❄️ Receta guardada con ${portions} porciones en congelador`
            : "⭐ Receta guardada en tu recetario",
          "mint"
        );
      } else if (action === "consume-recipe-portion" && id) {
        const rec = state.recipes.find((r) => r.id === id);
        if (!rec) return;
        const nextCount = Math.max(0, (Number(rec.frozenPortions) || 0) - 1);
        const res = await saveCollectionItem("recipes", id, {
          frozenPortions: nextCount,
          frozenDate: nextCount > 0 ? rec.frozenDate || getTodayISO() : "",
          updatedAtMs: Date.now(),
        });
        showToast(
          res?.queued
            ? `☁️ Servida (-1) · quedan ${nextCount} (pendiente sincronizar)`
            : nextCount > 0
            ? `🥣 ¡Servida! Quedan ${nextCount} porciones en congelador`
            : "🥣 ¡Última porción servida! Congelador vacío para esta receta",
          "sky"
        );
      } else if (action === "cook-recipe-batch" && id) {
        const rec = state.recipes.find((r) => r.id === id);
        if (!rec) return;
        const batch = Math.max(1, Number(rec.portions) || 6);
        const nextCount = (Number(rec.frozenPortions) || 0) + batch;
        await saveCollectionItem("recipes", id, {
          frozenPortions: nextCount,
          frozenDate: getTodayISO(),
          updatedAtMs: Date.now(),
        });
        showToast(
          `❄️ +${batch} porciones congeladas hoy (total: ${nextCount})`,
          "mint"
        );
      } else if (action === "set-recipe-reaction" && id && reaction) {
        const rec = state.recipes.find((r) => r.id === id);
        if (!rec) return;
        const nextReaction = rec.reaction === reaction ? "none" : reaction;
        await saveCollectionItem("recipes", id, {
          reaction: nextReaction,
          updatedAtMs: Date.now(),
        });
      } else if (action === "edit-recipe" && id) {
        const rec = state.recipes.find((r) => r.id === id);
        if (rec) openRecipeModal(rec);
      } else if (action === "delete-recipe" && id) {
        const rec = state.recipes.find((r) => r.id === id);
        const ok = await confirmAction({
          title: "¿Eliminar esta receta?",
          message: `Se quitará "${rec?.title || "esta papilla"}" de tu recetario.`,
        });
        if (ok) {
          await deleteCollectionItem("recipes", id);
          showToast("Receta eliminada", "peach");
        }
      }
    });

  document
    .getElementById("form-recipe")
    .addEventListener("submit", async (e) => {
      e.preventDefault();
      const id = document.getElementById("recipe-id").value || null;
      const title = document.getElementById("recipe-title").value.trim();
      const mealType = document.getElementById("recipe-meal-type").value;
      const portions =
        parseInt(document.getElementById("recipe-portions").value, 10) || 6;
      const ingredients = document
        .getElementById("recipe-ingredients")
        .value.split(/\r?\n/)
        .map((s) => s.trim())
        .filter(Boolean);
      const steps = document
        .getElementById("recipe-steps")
        .value.split(/\r?\n/)
        .map((s) => s.trim())
        .filter(Boolean);
      const freezeGuide = document.getElementById("recipe-freeze-guide").value.trim();
      const frozenPortions = Math.max(
        0,
        parseInt(document.getElementById("recipe-frozen-count").value, 10) || 0
      );
      const reaction = document.getElementById("recipe-reaction").value || "none";
      const existing = id ? state.recipes.find((r) => r.id === id) : null;

      const payload = {
        title,
        mealType,
        portions,
        ingredients,
        steps,
        freezeGuide,
        frozenPortions,
        frozenDate:
          frozenPortions > 0
            ? existing?.frozenDate || getTodayISO()
            : "",
        reaction,
        freezable: true,
        stageTag: existing?.stageTag || "Receta familiar",
        source: existing?.source || "manual",
        updatedAtMs: Date.now(),
      };

      const res = await saveCollectionItem("recipes", id, payload);
      closeModal("modal-recipe");
      showToast(
        res?.queued
          ? "☁️ Receta guardada en tu celular · subirá al volver la señal"
          : id
          ? "Receta actualizada"
          : "⭐ Receta guardada en tu recetario",
        res?.queued ? "peach" : "mint"
      );
    });

  // Banner persistente "Ir a Tomas"
  document
    .getElementById("daily-feeding-alert-banner")
    .addEventListener("click", (e) => {
      if (e.target.closest("#btn-jump-to-feedings")) {
        switchTab("appointments");
        switchHomeSubtab("feedings");
        switchFoodSubview("milk");
      }
    });

  // -------- TOMAS DIARIAS, GOTITAS Y NOTIFICACIONES PUSH --------
  document
    .getElementById("btn-feeding-settings")
    .addEventListener("click", openFeedingSettingsModal);
  document
    .getElementById("btn-hero-notifications")
    .addEventListener("click", openFeedingSettingsModal);
  document
    .getElementById("btn-header-notifications")
    .addEventListener("click", openFeedingSettingsModal);

  const jumpHeroToFeedings = () => {
    switchTab("appointments");
    switchHomeSubtab("feedings");
    switchFoodSubview("milk");
  };
  document
    .getElementById("btn-hero-hearts-jump")
    .addEventListener("click", jumpHeroToFeedings);
  document
    .getElementById("btn-hero-streak")
    .addEventListener("click", jumpHeroToFeedings);

  document
    .getElementById("btn-feeding-prev-day")
    .addEventListener("click", () => {
      state.selectedFeedingDate = addDaysToISO(
        state.selectedFeedingDate || getTodayISO(),
        -1
      );
      renderFeedings();
      renderDiapers();
    });

  document
    .getElementById("btn-feeding-next-day")
    .addEventListener("click", () => {
      const next = addDaysToISO(state.selectedFeedingDate || getTodayISO(), 1);
      if (next <= getTodayISO()) {
        state.selectedFeedingDate = next;
        renderFeedings();
        renderDiapers();
      }
    });

  // -------- CONTROL DIARIO DE PAÑALES (SOLO PIPÍ / PIPÍ + POPÓ) --------
  document
    .getElementById("btn-new-diaper")
    .addEventListener("click", () => openDiaperModal(null, "pee"));

  document
    .getElementById("btn-diaper-prev-day")
    .addEventListener("click", () => {
      state.selectedFeedingDate = addDaysToISO(
        state.selectedFeedingDate || getTodayISO(),
        -1
      );
      renderFeedings();
      renderDiapers();
    });

  document
    .getElementById("btn-diaper-next-day")
    .addEventListener("click", () => {
      const next = addDaysToISO(state.selectedFeedingDate || getTodayISO(), 1);
      if (next <= getTodayISO()) {
        state.selectedFeedingDate = next;
        renderFeedings();
        renderDiapers();
      }
    });

  document.querySelectorAll("[data-diaper-type-btn]").forEach((btn) => {
    btn.addEventListener("click", () =>
      setDiaperFormType(btn.dataset.diaperTypeBtn)
    );
  });

  document
    .getElementById("subtab-diapers-view")
    .addEventListener("click", async (e) => {
      const btn = e.target.closest("[data-action]");
      if (!btn) return;
      const { action, id, date } = btn.dataset;
      const dateISO = state.selectedFeedingDate || getTodayISO();

      if (action === "quick-diaper-pee" || action === "quick-diaper-poop") {
        const type = action === "quick-diaper-poop" ? "pee_poop" : "pee";
        const nowTime = getNowTimeHHMM();
        const ts =
          parseLocalDateTime(dateISO, nowTime)?.getTime() || Date.now();
        const entry = {
          id: createId("dia"),
          type,
          time: nowTime,
          timestampMs: ts,
          notes: "",
          by: state.user?.email || "",
        };
        const res = await appendDailyDiaperEntry(dateISO, entry);
        showToast(
          res?.queued
            ? `☁️ Pañal guardado sin señal · ${nowTime}`
            : type === "pee_poop"
            ? `💩 Pipí + Popó registrado · ${nowTime}`
            : `💧 Solo pipí registrado · ${nowTime}`,
          type === "pee_poop" ? "peach" : "sky"
        );
      } else if (action === "edit-diaper") {
        const dayDoc = getDayFeedingDoc(dateISO);
        const entry = dayDoc.diapers.find((d) => d.id === id);
        if (entry) openDiaperModal(entry);
      } else if (action === "delete-diaper") {
        const ok = await confirmAction({
          title: "¿Eliminar este cambio de pañal?",
          message: "Se quitará del registro del día.",
        });
        if (ok) {
          const dayDoc = getDayFeedingDoc(dateISO);
          dayDoc.diapers = dayDoc.diapers.filter((d) => d.id !== id);
          await saveDayFeedingDoc(dateISO, dayDoc, { syncLatest: false });
          showToast("Pañal eliminado", "peach");
        }
      } else if (action === "select-diaper-day" && date) {
        state.selectedFeedingDate = date;
        renderFeedings();
        renderDiapers();
      }
    });

  document
    .getElementById("form-diaper")
    .addEventListener("submit", async (e) => {
      e.preventDefault();
      const id = document.getElementById("diaper-id").value || null;
      const dateISO = document.getElementById("diaper-date").value || getTodayISO();
      const time = document.getElementById("diaper-time").value || getNowTimeHHMM();
      const type =
        document.getElementById("diaper-type").value === "pee_poop"
          ? "pee_poop"
          : "pee";
      const notes = document.getElementById("diaper-notes").value.trim();

      const dayDoc = getDayFeedingDoc(dateISO);
      const ts = parseLocalDateTime(dateISO, time)?.getTime() || Date.now();
      const entry = {
        id: id || createId("dia"),
        type,
        time,
        timestampMs: ts,
        notes,
        by: state.user?.email || "",
      };

      let res;
      if (id) {
        const idx = dayDoc.diapers.findIndex((d) => d.id === id);
        if (idx >= 0) dayDoc.diapers[idx] = entry;
        else dayDoc.diapers.push(entry);
        state.selectedFeedingDate = dateISO;
        res = await saveDayFeedingDoc(dateISO, dayDoc, { syncLatest: false });
      } else {
        state.selectedFeedingDate = dateISO;
        res = await appendDailyDiaperEntry(dateISO, entry);
      }

      closeModal("modal-diaper");
      showToast(
        res?.queued
          ? "☁️ Pañal guardado en tu celular · subirá al volver la señal"
          : id
          ? "Cambio de pañal actualizado"
          : "Cambio de pañal guardado",
        res?.queued ? "peach" : "mint"
      );
    });

  document.querySelectorAll("[data-feeding-type-btn]").forEach((btn) => {
    btn.addEventListener("click", () =>
      setFeedingFormType(btn.dataset.feedingTypeBtn)
    );
  });

  document.querySelectorAll(".feeding-ml-chip").forEach((chip) => {
    chip.addEventListener("click", () => {
      document.getElementById("feeding-ml").value = chip.dataset.ml;
    });
  });

  // Delegación de clics en la sub-vista Tomas y Gotitas
  document
    .getElementById("subtab-feedings-view")
    .addEventListener("click", async (e) => {
      const btn = e.target.closest("[data-action]");
      if (!btn) return;
      const { action, id, dropKey, date } = btn.dataset;
      const dateISO = state.selectedFeedingDate || getTodayISO();
      const cfg = state.feedingSettings || DEFAULT_FEEDING_SETTINGS;

      if (action === "quick-breast-bottle") {
        const nowTime = getNowTimeHHMM();
        const ts =
          parseLocalDateTime(dateISO, nowTime)?.getTime() || Date.now();
        const breastMl = Number(cfg.breastTargetMl) || 120;
        const entry = {
          id: createId("fed"),
          type: "breast_bottle",
          time: nowTime,
          timestampMs: ts,
          ml: breastMl,
          drops: [],
          notes: "",
          by: state.user?.email || "",
        };
        const res = await appendDailyFeedingEntry(dateISO, entry);
        showToast(
          res?.queued
            ? `☁️ Materna (${breastMl} ml) guardada sin señal · ${nowTime}`
            : `💛 Leche materna (${breastMl} ml) registrada · ${nowTime}`,
          res?.queued ? "peach" : "mint"
        );
      } else if (action === "quick-formula-slot") {
        const nowTime = getNowTimeHHMM();
        const ts =
          parseLocalDateTime(dateISO, nowTime)?.getTime() || Date.now();
        const fMl = Number(cfg.formulaTargetMl) || 120;
        const entry = {
          id: createId("fed"),
          type: "formula",
          time: nowTime,
          timestampMs: ts,
          ml: fMl,
          drops: [],
          notes: "",
          by: state.user?.email || "",
        };
        const res = await appendDailyFeedingEntry(dateISO, entry);
        showToast(
          res?.queued
            ? `☁️ Refuerzo (${fMl} ml) guardado sin señal · ${nowTime}`
            : `🍼 Refuerzo fórmula (${fMl} ml) registrado · ${nowTime}`,
          res?.queued ? "peach" : "mint"
        );
      } else if (action === "quick-breast") {
        const nowTime = getNowTimeHHMM();
        const ts =
          parseLocalDateTime(dateISO, nowTime)?.getTime() || Date.now();
        const entry = {
          id: createId("fed"),
          type: "breast",
          time: nowTime,
          timestampMs: ts,
          ml: null,
          drops: [],
          notes: "",
          by: state.user?.email || "",
        };
        const res = await appendDailyFeedingEntry(dateISO, entry);
        showToast(
          res?.queued
            ? `☁️ Pecho directo guardado sin señal · ${nowTime}`
            : `🤱 Toma de pecho directo registrada · ${nowTime}`,
          res?.queued ? "peach" : "lavender"
        );
      } else if (action === "open-custom-feeding") {
        openFeedingModal(null, "breast_bottle");
      } else if (action === "toggle-daily-drop" && dropKey) {
        const dayDoc = getDayFeedingDoc(dateISO);
        const prevDone = Boolean(dayDoc.drops[dropKey]?.done);
        const nextDropVal = prevDone
          ? { done: false, time: "", by: "" }
          : {
              done: true,
              time: getNowTimeHHMM(),
              by: state.user?.email || "",
            };
        const res = await toggleDailyDropAtomic(dateISO, dropKey, nextDropVal);
        const def = DROP_DEFINITIONS.find((d) => d.key === dropKey);
        showToast(
          res?.queued
            ? `☁️ ${def?.label || dropKey} guardada sin señal`
            : prevDone
            ? `${def?.label || dropKey} desmarcada`
            : `✓ ${def?.label || dropKey} registrada`,
          res?.queued || prevDone ? "peach" : "mint"
        );
      } else if (action === "edit-feeding") {
        const dayDoc = getDayFeedingDoc(dateISO);
        const entry = dayDoc.feedings.find((f) => f.id === id);
        if (entry) openFeedingModal(entry);
      } else if (action === "delete-feeding") {
        const ok = await confirmAction({
          title: "¿Eliminar esta toma?",
          message: "Se quitará del registro del día.",
        });
        if (ok) {
          const dayDoc = getDayFeedingDoc(dateISO);
          dayDoc.feedings = dayDoc.feedings.filter((f) => f.id !== id);
          await saveDayFeedingDoc(dateISO, dayDoc);
          showToast("Toma eliminada", "peach");
        }
      } else if (action === "select-feeding-day" && date) {
        state.selectedFeedingDate = date;
        renderFeedings();
      }
    });

  document
    .getElementById("form-feeding")
    .addEventListener("submit", async (e) => {
      e.preventDefault();
      const id = document.getElementById("feeding-id").value || null;
      const dateISO = document.getElementById("feeding-date").value || getTodayISO();
      const time = document.getElementById("feeding-time").value || getNowTimeHHMM();
      const type = document.getElementById("feeding-type").value;
      const defaultMlForType =
        type === "formula"
          ? state.feedingSettings.formulaTargetMl || 120
          : state.feedingSettings.breastTargetMl || 120;
      const mlVal =
        type === "formula" || type === "breast_bottle"
          ? parseInt(document.getElementById("feeding-ml").value, 10) ||
            defaultMlForType
          : null;
      const drops = [];
      if (document.getElementById("feeding-drop-acevit").checked) drops.push("acevit");
      if (document.getElementById("feeding-drop-zinc").checked) drops.push("zinc");
      if (document.getElementById("feeding-drop-iron").checked) drops.push("iron");
      const notes = document.getElementById("feeding-notes").value.trim();

      const dayDoc = getDayFeedingDoc(dateISO);
      const ts = parseLocalDateTime(dateISO, time)?.getTime() || Date.now();
      const entry = {
        id: id || createId("fed"),
        type,
        time,
        timestampMs: ts,
        ml: mlVal,
        drops,
        notes,
        by: state.user?.email || "",
      };

      let res;
      if (id) {
        const idx = dayDoc.feedings.findIndex((f) => f.id === id);
        if (idx >= 0) dayDoc.feedings[idx] = entry;
        else dayDoc.feedings.push(entry);
        drops.forEach((dropKey) => {
          if (!dayDoc.drops[dropKey]?.done) {
            dayDoc.drops[dropKey] = {
              done: true,
              time,
              by: state.user?.email || "",
            };
          }
        });
        state.selectedFeedingDate = dateISO;
        res = await saveDayFeedingDoc(dateISO, dayDoc);
      } else {
        state.selectedFeedingDate = dateISO;
        res = await appendDailyFeedingEntry(dateISO, entry, drops);
      }

      closeModal("modal-feeding");
      showToast(
        res?.queued
          ? "☁️ Toma guardada en tu celular · subirá al volver la señal"
          : id
          ? "Toma actualizada"
          : "Toma guardada correctamente",
        res?.queued ? "peach" : "mint"
      );
    });

  document
    .getElementById("btn-enable-push")
    .addEventListener("click", enablePushNotifications);
  document
    .getElementById("btn-test-local-push")
    .addEventListener("click", sendTestLocalNotification);

  document
    .getElementById("form-feeding-settings")
    .addEventListener("submit", async (e) => {
      e.preventDefault();
      const breastMlInput = document.getElementById("cfg-breast-ml");
      await saveFeedingSettings({
        breastTargetMl:
          (breastMlInput ? parseInt(breastMlInput.value, 10) : 120) || 120,
        formulaTargetCount:
          parseInt(document.getElementById("cfg-formula-count").value, 10) || 2,
        formulaTargetMl:
          parseInt(document.getElementById("cfg-formula-ml").value, 10) || 120,
        intervalHours:
          parseFloat(document.getElementById("cfg-interval-hours").value) || 3,
        dailyWrapUpHour: parseInt(
          document.getElementById("cfg-wrapup-hour").value,
          10
        ),
        quietStartHour: parseInt(
          document.getElementById("cfg-quiet-start").value,
          10
        ),
        quietEndHour: parseInt(
          document.getElementById("cfg-quiet-end").value,
          10
        ),
        morningMode: document.getElementById("cfg-morning-mode").value,
      });
      closeModal("modal-feeding-settings");
      showToast("Reglas de tomas y avisos guardadas", "mint");
    });

  // -------- BITÁCORA DE FIEBRE, MEDICAMENTOS Y SÍNTOMAS --------
  document
    .getElementById("btn-new-health")
    .addEventListener("click", () => openHealthModal());

  document
    .getElementById("health-type")
    .addEventListener("change", updateHealthFormFields);

  document
    .getElementById("health-type-filters")
    .addEventListener("click", (e) => {
      const chip = e.target.closest("[data-health-filter]");
      if (!chip) return;
      state.healthFilter = chip.dataset.healthFilter;
      document
        .querySelectorAll("[data-health-filter]")
        .forEach((c) => c.classList.toggle("active", c === chip));
      renderHealthLogs();
    });

  document
    .getElementById("form-health")
    .addEventListener("submit", async (e) => {
      e.preventDefault();
      const id = document.getElementById("health-id").value || null;
      const type = document.getElementById("health-type").value;
      const tempRaw = document.getElementById("health-temp").value;
      const intervalRaw = document.getElementById("health-med-interval").value;

      const payload = {
        type,
        date: document.getElementById("health-date").value,
        time: document.getElementById("health-time").value,
        temperature: tempRaw ? parseFloat(tempRaw) : null,
        medName:
          type === "medication"
            ? document.getElementById("health-med-name").value.trim()
            : "",
        medDose:
          type === "medication"
            ? document.getElementById("health-med-dose").value.trim()
            : "",
        intervalHours:
          type === "medication" && intervalRaw ? Number(intervalRaw) : null,
        notes: document.getElementById("health-notes").value.trim(),
      };

      await saveCollectionItem("healthLogs", id, payload);
      closeModal("modal-health");
      showToast(id ? "Registro de salud actualizado" : "Registro de salud guardado", "mint");
    });

  document.getElementById("health-list").addEventListener("click", async (e) => {
    const btn = e.target.closest("[data-action]");
    if (!btn) return;
    const { action, id } = btn.dataset;
    const log = state.healthLogs.find((h) => h.id === id);
    if (!log) return;

    if (action === "edit-health") {
      openHealthModal(log);
    } else if (action === "delete-health") {
      const ok = await confirmAction({
        title: "¿Eliminar este registro?",
        message: "Se quitará de la bitácora de fiebre y medicamentos.",
      });
      if (ok) {
        await deleteCollectionItem("healthLogs", id);
        showToast("Registro eliminado", "peach");
      }
    }
  });

  // -------- CITAS MÉDICAS --------
  document
    .getElementById("btn-new-appointment")
    .addEventListener("click", () => openAppointmentModal());

  document
    .getElementById("appointment-patient-filters")
    .addEventListener("click", (e) => {
      const chip = e.target.closest("[data-apt-patient-filter]");
      if (!chip) return;
      state.appointmentPatientFilter = chip.dataset.aptPatientFilter;
      document
        .querySelectorAll("[data-apt-patient-filter]")
        .forEach((c) => c.classList.toggle("active", c === chip));
      renderAppointments();
    });

  document.querySelectorAll("[data-apt-patient-btn]").forEach((btn) => {
    btn.addEventListener("click", () => {
      setAppointmentFormPatient(btn.dataset.aptPatientBtn, {
        swapDefaultChecklist: true,
      });
    });
  });

  document
    .getElementById("apt-specialty-chips")
    .addEventListener("click", (e) => {
      const chip = e.target.closest(".apt-quick-chip");
      if (!chip) return;
      document.getElementById("apt-specialty").value = chip.dataset.value;
    });

  // Checklist dentro del formulario de cita
  const addAptFormCheck = () => {
    const input = document.getElementById("apt-form-new-check");
    const text = input.value.trim();
    if (!text) return;
    state.aptFormChecklist.push({ id: createId("chk"), text, done: false });
    input.value = "";
    renderAppointmentFormChecklist();
  };

  document
    .getElementById("btn-apt-form-add-check")
    .addEventListener("click", addAptFormCheck);
  document
    .getElementById("apt-form-new-check")
    .addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        addAptFormCheck();
      }
    });

  document
    .getElementById("apt-form-checklist")
    .addEventListener("click", (e) => {
      const rem = e.target.closest("[data-form-check-remove]");
      if (rem) {
        const idx = Number(rem.dataset.formCheckRemove);
        state.aptFormChecklist.splice(idx, 1);
        renderAppointmentFormChecklist();
      }
    });

  document
    .getElementById("apt-form-checklist")
    .addEventListener("change", (e) => {
      const toggle = e.target.closest("[data-form-check-toggle]");
      if (toggle) {
        const idx = Number(toggle.dataset.formCheckToggle);
        if (state.aptFormChecklist[idx]) {
          state.aptFormChecklist[idx].done = toggle.checked;
          renderAppointmentFormChecklist();
        }
      }
    });

  document
    .getElementById("form-appointment")
    .addEventListener("submit", async (e) => {
      e.preventDefault();
      const id = document.getElementById("apt-id").value || null;
      const patient =
        document.getElementById("apt-patient").value === "partner"
          ? "partner"
          : "baby";
      const payload = {
        patient,
        partnerLabel:
          patient === "partner"
            ? document.getElementById("apt-partner-label").value.trim()
            : "",
        date: document.getElementById("apt-date").value,
        time: document.getElementById("apt-time").value,
        specialty: document.getElementById("apt-specialty").value.trim(),
        location: document.getElementById("apt-location").value.trim(),
        notes: document.getElementById("apt-notes").value.trim(),
        checklist: state.aptFormChecklist,
        photoDataUrl: state.pendingPhotos.appointment.dataUrl || "",
      };
      const saveBtn = document.getElementById("btn-save-appointment");
      saveBtn.disabled = true;
      saveBtn.textContent = "Guardando…";
      try {
        await saveCollectionItem("appointments", id, payload);
        closeModal("modal-appointment");
        showToast(id ? "Cita actualizada" : "Cita agendada correctamente", "lavender");
      } catch (err) {
        console.error("Error guardando cita:", err);
        showToast("No se pudo guardar la cita. Intenta nuevamente.", "peach");
      } finally {
        saveBtn.disabled = false;
        saveBtn.textContent = "Guardar cita";
      }
    });

  // Delegación de eventos en pestaña Citas (incluyendo checklist en vivo y fotos)
  const tabAppointments = document.getElementById("tab-appointments");
  tabAppointments.addEventListener("click", async (e) => {
    const btn = e.target.closest("[data-action]");
    if (!btn) return;
    const { action, id, aptId, checkId } = btn.dataset;

    if (action === "ics-appointment") {
      const apt = state.appointments.find((a) => a.id === id);
      if (apt) downloadAppointmentICS(apt);
    } else if (action === "view-apt-photo") {
      const apt = state.appointments.find((a) => a.id === id);
      if (apt?.photoDataUrl) {
        const isPartner = isPartnerAppointment(apt);
        const age = isPartner
          ? null
          : calculateBabyAge(state.babyProfile.birthDate, apt.date);
        const corr = isPartner ? null : calculateCorrectedAge(apt.date);
        openPhotoLightbox({
          title: `${getAppointmentPatientLabel(apt)} · ${apt.specialty || "Cita médica"}`,
          subtitle: [
            `${formatDateES(apt.date)} · ${formatTimeES(apt.time)}`,
            age?.valid
              ? `${corr?.valid ? "Cron.:" : "Edad:"} ${age.text}`
              : "",
            corr?.valid ? `Corr.: ${corr.text}` : "",
            apt.location || "",
          ]
            .filter(Boolean)
            .join(" · "),
          note: apt.notes || "",
          dataUrl: apt.photoDataUrl,
          downloadName: `luccapp-cita-${apt.date}.jpg`,
        });
      }
    } else if (action === "edit-appointment") {
      const apt = state.appointments.find((a) => a.id === id);
      if (apt) openAppointmentModal(apt);
    } else if (action === "delete-appointment") {
      const ok = await confirmAction({
        title: "¿Eliminar esta cita?",
        message: "Se borrará del historial familiar junto con su checklist.",
      });
      if (ok) {
        await deleteCollectionItem("appointments", id);
        showToast("Cita eliminada", "peach");
      }
    } else if (action === "remove-next-check") {
      const apt = state.appointments.find((a) => a.id === aptId);
      if (!apt) return;
      const updated = (apt.checklist || []).filter((c) => c.id !== checkId);
      await saveCollectionItem("appointments", apt.id, { checklist: updated });
    }
  });

  tabAppointments.addEventListener("change", async (e) => {
    const cb = e.target.closest('[data-action="toggle-next-check"]');
    if (!cb) return;
    const { aptId, checkId } = cb.dataset;
    const apt = state.appointments.find((a) => a.id === aptId);
    if (!apt) return;
    const updated = (apt.checklist || []).map((c) =>
      c.id === checkId ? { ...c, done: cb.checked } : c
    );
    await saveCollectionItem("appointments", apt.id, { checklist: updated });
  });

  tabAppointments.addEventListener("submit", async (e) => {
    const form = e.target.closest('[data-action="add-next-check"]');
    if (!form) return;
    e.preventDefault();
    const input = form.querySelector('input[name="checkText"]');
    const text = input.value.trim();
    if (!text) return;
    const apt = state.appointments.find((a) => a.id === form.dataset.aptId);
    if (!apt) return;
    const updated = [
      ...(apt.checklist || []),
      { id: createId("chk"), text, done: false },
    ];
    input.value = "";
    await saveCollectionItem("appointments", apt.id, { checklist: updated });
  });

  // -------- CÁMARA Y GALERÍA (CITAS, CRECIMIENTO, VACUNAS Y RECUERDOS) --------
  bindPhotoPicker({
    slotKey: "appointment",
    camBtnId: "btn-apt-camera",
    galBtnId: "btn-apt-gallery",
    removeBtnId: "btn-remove-apt-photo",
    maxWidth: 800,
    quality: 0.7,
  });
  bindPhotoPicker({
    slotKey: "growth",
    camBtnId: "btn-open-camera",
    galBtnId: "btn-open-gallery",
    removeBtnId: "btn-remove-growth-photo",
    maxWidth: 800,
    quality: 0.7,
  });
  bindPhotoPicker({
    slotKey: "vaccine",
    camBtnId: "btn-vac-camera",
    galBtnId: "btn-vac-gallery",
    removeBtnId: "btn-remove-vac-photo",
    maxWidth: 800,
    quality: 0.7,
  });
  bindPhotoPicker({
    slotKey: "memory",
    camBtnId: "btn-memory-camera",
    galBtnId: "btn-memory-gallery",
    removeBtnId: "btn-remove-memory-photo",
    maxWidth: 960,
    quality: 0.75,
  });

  // -------- CRECIMIENTO Y FOTOS --------
  document
    .getElementById("btn-new-growth")
    .addEventListener("click", () => openGrowthModal());

  document
    .getElementById("form-growth")
    .addEventListener("submit", async (e) => {
      e.preventDefault();
      const id = document.getElementById("growth-id").value || null;
      const headRaw = document.getElementById("growth-head").value;
      const payload = {
        date: document.getElementById("growth-date").value,
        weight: parseFloat(document.getElementById("growth-weight").value),
        height: parseFloat(document.getElementById("growth-height").value),
        headCircumference: headRaw ? parseFloat(headRaw) : null,
        location: document.getElementById("growth-location").value.trim(),
        notes: document.getElementById("growth-notes").value.trim(),
        photoDataUrl: state.pendingPhotos.growth.dataUrl || "",
      };

      const saveBtn = document.getElementById("btn-save-growth");
      saveBtn.disabled = true;
      saveBtn.textContent = "Guardando…";
      try {
        await saveCollectionItem("measurements", id, payload);
        closeModal("modal-growth");
        showToast(
          id ? "Control actualizado" : "Control de crecimiento guardado",
          "mint"
        );
      } catch (err) {
        console.error("Error guardando medición:", err);
        showToast("No se pudo guardar el control. Verifica tu conexión.", "peach");
      } finally {
        saveBtn.disabled = false;
        saveBtn.textContent = "Guardar control";
      }
    });

  // Filtros y búsqueda de Crecimiento
  document
    .getElementById("growth-search-input")
    .addEventListener("input", (e) => {
      state.growthFilters.query = e.target.value;
      renderGrowth();
    });

  document
    .getElementById("growth-type-filters")
    .addEventListener("click", (e) => {
      const chip = e.target.closest("[data-growth-filter]");
      if (!chip) return;
      state.growthFilters.type = chip.dataset.growthFilter;
      document
        .querySelectorAll("[data-growth-filter]")
        .forEach((c) => c.classList.toggle("active", c === chip));
      renderGrowth();
    });

  document
    .getElementById("growth-date-from")
    .addEventListener("change", (e) => {
      state.growthFilters.dateFrom = e.target.value;
      renderGrowth();
    });
  document
    .getElementById("growth-date-to")
    .addEventListener("change", (e) => {
      state.growthFilters.dateTo = e.target.value;
      renderGrowth();
    });

  document
    .getElementById("btn-clear-growth-filters")
    .addEventListener("click", () => {
      state.growthFilters = { query: "", type: "all", dateFrom: "", dateTo: "" };
      document.getElementById("growth-search-input").value = "";
      document.getElementById("growth-date-from").value = "";
      document.getElementById("growth-date-to").value = "";
      document.querySelectorAll("[data-growth-filter]").forEach((c) => {
        c.classList.toggle("active", c.dataset.growthFilter === "all");
      });
      renderGrowth();
    });

  // Acciones en tarjetas de crecimiento
  document.getElementById("growth-list").addEventListener("click", async (e) => {
    const btn = e.target.closest("[data-action]");
    if (!btn) return;
    const { action, id } = btn.dataset;
    const rec = state.measurements.find((m) => m.id === id);
    if (!rec) return;

    if (action === "view-photo" && rec.photoDataUrl) {
      const age = calculateBabyAge(state.babyProfile.birthDate, rec.date);
      openPhotoLightbox({
        title: `Control del ${formatDateES(rec.date)}`,
        subtitle: [age?.valid ? `Edad: ${age.text}` : "", rec.location || ""]
          .filter(Boolean)
          .join(" · "),
        note: rec.notes || "",
        dataUrl: rec.photoDataUrl,
        downloadName: `luccapp-control-${rec.date}.jpg`,
      });
    } else if (action === "edit-growth") {
      openGrowthModal(rec);
    } else if (action === "delete-growth") {
      const ok = await confirmAction({
        title: "¿Eliminar este control?",
        message: "Se eliminarán las mediciones y la foto asociada a este control.",
      });
      if (ok) {
        await deleteCollectionItem("measurements", id);
        showToast("Control eliminado", "peach");
      }
    }
  });

  // -------- VACUNAS --------
  document
    .getElementById("btn-new-vaccine")
    .addEventListener("click", () => openVaccineModal());

  document
    .getElementById("vaccine-status-filters")
    .addEventListener("click", (e) => {
      const chip = e.target.closest("[data-vaccine-filter]");
      if (!chip) return;
      state.vaccineFilter = chip.dataset.vaccineFilter;
      document
        .querySelectorAll("[data-vaccine-filter]")
        .forEach((c) => c.classList.toggle("active", c === chip));
      renderVaccines();
    });

  document
    .getElementById("form-vaccine")
    .addEventListener("submit", async (e) => {
      e.preventDefault();
      const id = document.getElementById("vac-id").value || null;
      const payload = {
        name: document.getElementById("vac-name").value.trim(),
        suggestedAge: document.getElementById("vac-age").value.trim(),
        status: document.getElementById("vac-status").value,
        date: document.getElementById("vac-date").value,
        location: document.getElementById("vac-location").value.trim(),
        notes: document.getElementById("vac-notes").value.trim(),
        photoDataUrl: state.pendingPhotos.vaccine.dataUrl || "",
      };
      const saveBtn = document.getElementById("btn-save-vaccine");
      saveBtn.disabled = true;
      saveBtn.textContent = "Guardando…";
      try {
        await saveCollectionItem("vaccines", id, payload);
        closeModal("modal-vaccine");
        showToast(id ? "Vacuna actualizada" : "Vacuna guardada", "mint");
      } catch (err) {
        console.error("Error guardando vacuna:", err);
        showToast("No se pudo guardar la vacuna. Intenta nuevamente.", "peach");
      } finally {
        saveBtn.disabled = false;
        saveBtn.textContent = "Guardar vacuna";
      }
    });

  document
    .getElementById("vaccines-list")
    .addEventListener("click", async (e) => {
      if (e.target.closest("#btn-load-suggested-vaccines")) {
        await loadSuggestedVaccines();
        return;
      }

      const btn = e.target.closest("[data-action]");
      if (!btn) return;
      const { action, id } = btn.dataset;
      const vac = state.vaccines.find((v) => v.id === id);
      if (!vac) return;

      if (action === "ics-vaccine") {
        downloadVaccineICS(vac);
      } else if (action === "view-vac-photo" && vac.photoDataUrl) {
        const age = calculateBabyAge(state.babyProfile.birthDate, vac.date);
        openPhotoLightbox({
          title: vac.name || "Vacuna",
          subtitle: [
            formatDateES(vac.date),
            age?.valid ? `Edad: ${age.text}` : "",
            vac.location || "",
          ]
            .filter(Boolean)
            .join(" · "),
          note: vac.notes || "",
          dataUrl: vac.photoDataUrl,
          downloadName: `luccapp-vacuna-${vac.date}.jpg`,
        });
      } else if (action === "mark-vaccine-applied") {
        await saveCollectionItem("vaccines", vac.id, {
          status: "applied",
          date: vac.date > getTodayISO() ? getTodayISO() : vac.date,
        });
        showToast(`${vac.name} marcada como aplicada`, "mint");
      } else if (action === "edit-vaccine") {
        openVaccineModal(vac);
      } else if (action === "delete-vaccine") {
        const ok = await confirmAction({
          title: "¿Eliminar vacuna?",
          message: `Se eliminará "${vac.name}" del registro de vacunación.`,
        });
        if (ok) {
          await deleteCollectionItem("vaccines", id);
          showToast("Vacuna eliminada", "peach");
        }
      }
    });

  // -------- RECUERDOS (ÁLBUM FAMILIAR) --------
  document
    .getElementById("btn-new-memory")
    .addEventListener("click", () => openMemoryModal());

  document
    .getElementById("memories-search-input")
    .addEventListener("input", (e) => {
      state.memoryFilters.query = e.target.value;
      renderMemories();
    });

  document
    .getElementById("memories-tag-filters")
    .addEventListener("click", (e) => {
      const chip = e.target.closest("[data-memory-tag]");
      if (!chip) return;
      state.memoryFilters.tag = chip.dataset.memoryTag;
      document
        .querySelectorAll("[data-memory-tag]")
        .forEach((c) => c.classList.toggle("active", c === chip));
      renderMemories();
    });

  document
    .getElementById("form-memory")
    .addEventListener("submit", async (e) => {
      e.preventDefault();
      const photoDataUrl = state.pendingPhotos.memory.dataUrl;
      if (!photoDataUrl) {
        showToast("Toma o selecciona una foto para guardar el recuerdo", "peach");
        return;
      }

      const id = document.getElementById("memory-id").value || null;
      const payload = {
        title: document.getElementById("memory-title").value.trim(),
        date: document.getElementById("memory-date").value,
        tag: document.getElementById("memory-tag").value || "Familia",
        note: document.getElementById("memory-note").value.trim(),
        photoDataUrl,
      };

      const saveBtn = document.getElementById("btn-save-memory");
      saveBtn.disabled = true;
      saveBtn.textContent = "Guardando…";
      try {
        await saveCollectionItem("memories", id, payload);
        closeModal("modal-memory");
        showToast(
          id ? "Recuerdo actualizado" : "¡Recuerdo guardado en el álbum!",
          "lavender"
        );
      } catch (err) {
        console.error("Error guardando recuerdo:", err);
        showToast("No se pudo guardar el recuerdo. Intenta nuevamente.", "peach");
      } finally {
        saveBtn.disabled = false;
        saveBtn.textContent = "Guardar recuerdo";
      }
    });

  document
    .getElementById("memories-grid")
    .addEventListener("click", async (e) => {
      if (e.target.closest("#btn-empty-new-memory")) {
        openMemoryModal();
        return;
      }

      const btn = e.target.closest("[data-action]");
      if (!btn) return;
      const { action, id } = btn.dataset;
      const mem = state.memories.find((m) => m.id === id);
      if (!mem) return;

      if (action === "view-memory-photo" && mem.photoDataUrl) {
        const age = calculateBabyAge(state.babyProfile.birthDate, mem.date);
        const corr = calculateCorrectedAge(mem.date);
        openPhotoLightbox({
          title: mem.title || "Recuerdo familiar",
          subtitle: [
            formatDateES(mem.date),
            age?.valid
              ? `${corr?.valid ? "Cron.:" : "Edad:"} ${age.text}`
              : "",
            corr?.valid ? `Corr.: ${corr.text}` : "",
            mem.tag || "",
          ]
            .filter(Boolean)
            .join(" · "),
          note: mem.note || "",
          dataUrl: mem.photoDataUrl,
          downloadName: `luccapp-recuerdo-${mem.date}.jpg`,
        });
      } else if (action === "edit-memory") {
        openMemoryModal(mem);
      } else if (action === "delete-memory") {
        const ok = await confirmAction({
          title: "¿Eliminar este recuerdo?",
          message: `Se quitará "${mem.title || "esta foto"}" del álbum familiar.`,
        });
        if (ok) {
          await deleteCollectionItem("memories", id);
          showToast("Recuerdo eliminado", "peach");
        }
      }
    });

  // Paginación de Recuerdos
  document
    .getElementById("btn-load-more-memories")
    .addEventListener("click", () => {
      state.memoriesLimit += MEMORIES_PAGE_SIZE;
      if (state.mode === "firebase") {
        subscribeMemoriesPaginated();
      } else {
        renderMemories();
      }
    });

  // Selector Edad Corregida vs Cronológica en Evolución (OMS)
  document.querySelectorAll("[data-oms-age-mode]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.omsAgeMode = btn.dataset.omsAgeMode;
      renderEvolution();
    });
  });

  // -------- EVOLUCIÓN, COMPARTIR, RESUMEN RÁPIDO, PDF Y RESPALDO JSON --------
  document
    .getElementById("btn-share-summary")
    .addEventListener("click", shareQuickSummary);
  document
    .getElementById("btn-copy-summary")
    .addEventListener("click", copyQuickSummary);
  document
    .getElementById("btn-export-evolution-pdf")
    .addEventListener("click", exportEvolutionChartsPDF);
  document
    .getElementById("btn-export-pdf")
    .addEventListener("click", exportMedicalHistoryPDF);
  document
    .getElementById("btn-export-backup")
    .addEventListener("click", exportBackupJSON);

  // Estado online/offline en vivo
  window.addEventListener("online", renderHeader);
  window.addEventListener("offline", renderHeader);
}

/* ============================================================================
   REGISTRO DE SERVICE WORKER Y PROMPT DE INSTALACIÓN PWA
   ============================================================================ */

function registerPWA() {
  if ("serviceWorker" in navigator) {
    let refreshing = false;
    navigator.serviceWorker.addEventListener("controllerchange", () => {
      if (refreshing) return;
      refreshing = true;
      window.location.reload();
    });

    window.addEventListener("load", () => {
      navigator.serviceWorker
        .register("./sw.js", { updateViaCache: "none" })
        .then((reg) => {
          state.swRegistration = reg;
          reg.update().catch(() => {});
          updatePushSettingsUI();
        })
        .catch((err) => {
          console.warn("No se pudo registrar el Service Worker:", err);
        });
    });

    // Abrir directamente "Tomas" si se entró desde una notificación Push (#tomas)
    const handleHashRoute = () => {
      if (window.location.hash === "#tomas") {
        switchTab("appointments");
        switchHomeSubtab("feedings");
      }
    };
    window.addEventListener("hashchange", handleHashRoute);
    handleHashRoute();
  }

  const installBtn = document.getElementById("btn-install-pwa");
  const heroInstallBtn = document.getElementById("btn-hero-install-pwa");
  const setInstallBtnsHidden = (hidden) => {
    if (installBtn) installBtn.classList.toggle("hidden", hidden);
    if (heroInstallBtn) heroInstallBtn.classList.toggle("hidden", hidden);
  };
  const triggerInstall = async () => {
    if (!state.deferredInstallPrompt) return;
    state.deferredInstallPrompt.prompt();
    await state.deferredInstallPrompt.userChoice;
    state.deferredInstallPrompt = null;
    setInstallBtnsHidden(true);
  };

  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    state.deferredInstallPrompt = e;
    setInstallBtnsHidden(false);
  });

  if (installBtn) installBtn.addEventListener("click", triggerInstall);
  if (heroInstallBtn) heroInstallBtn.addEventListener("click", triggerInstall);

  window.addEventListener("appinstalled", () => {
    setInstallBtnsHidden(true);
    showToast("¡LuccApp instalada en tu pantalla de inicio!", "mint");
  });
}

/* ============================================================================
   INICIALIZACIÓN
   ============================================================================ */

initTheme();
bindEvents();
registerPWA();
bootstrapAuth();
