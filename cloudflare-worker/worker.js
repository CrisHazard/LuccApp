/**
 * ============================================================================
 * LuccApp — Cloudflare Worker (Cron 15 min) para Notificaciones Push (FCM v1)
 * 100% gratuito en el plan Free de Cloudflare Workers (sin tarjeta de crédito)
 * ============================================================================
 * SECRETS REQUERIDOS EN CLOUDFLARE WORKER (Settings > Variables and Secrets):
 *   - FIREBASE_SERVICE_ACCOUNT_JSON : JSON completo de tu Cuenta de Servicio de Firebase
 *   - FAMILY_ID                     : "lucca-familia" (opcional, por defecto "lucca-familia")
 *   - TEST_SECRET                   : clave corta elegida por ti para probar /test?secret=...
 * ============================================================================
 */

const GOOGLE_TOKEN_URL = "https://oauth2.googleapis.com/token";
const SCOPES = [
  "https://www.googleapis.com/auth/datastore",
  "https://www.googleapis.com/auth/firebase.messaging",
].join(" ");

const DROP_LABELS = {
  acevit: "Acevit (ACD)",
  zinc: "Zinc",
  iron: "Hierro",
};

/* ---------- Utilidades Base64URL y firma JWT RS256 (Web Crypto nativa) ---------- */

function base64UrlEncode(input) {
  const bytes =
    typeof input === "string"
      ? new TextEncoder().encode(input)
      : new Uint8Array(input);
  let binary = "";
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function pemToArrayBuffer(pem) {
  const clean = pem
    .replace(/-----BEGIN PRIVATE KEY-----/g, "")
    .replace(/-----END PRIVATE KEY-----/g, "")
    .replace(/\s+/g, "");
  const binary = atob(clean);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes.buffer;
}

async function getGoogleAccessToken(serviceAccount) {
  const now = Math.floor(Date.now() / 1000);
  const header = base64UrlEncode(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const claim = base64UrlEncode(
    JSON.stringify({
      iss: serviceAccount.client_email,
      scope: SCOPES,
      aud: GOOGLE_TOKEN_URL,
      iat: now,
      exp: now + 3600,
    })
  );
  const unsignedJwt = `${header}.${claim}`;

  const key = await crypto.subtle.importKey(
    "pkcs8",
    pemToArrayBuffer(serviceAccount.private_key),
    { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const sig = await crypto.subtle.sign(
    "RSASSA-PKCS1-v1_5",
    key,
    new TextEncoder().encode(unsignedJwt)
  );
  const assertion = `${unsignedJwt}.${base64UrlEncode(sig)}`;

  const res = await fetch(GOOGLE_TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion,
    }),
  });
  if (!res.ok) {
    throw new Error(`OAuth token error (${res.status}): ${await res.text()}`);
  }
  const data = await res.json();
  return data.access_token;
}

/* ---------- Lectura y escritura simplificada de Firestore REST API ---------- */

function decodeFirestoreValue(val) {
  if (!val || typeof val !== "object") return null;
  if ("stringValue" in val) return val.stringValue;
  if ("integerValue" in val) return Number(val.integerValue);
  if ("doubleValue" in val) return Number(val.doubleValue);
  if ("booleanValue" in val) return Boolean(val.booleanValue);
  if ("nullValue" in val) return null;
  if ("arrayValue" in val) {
    return (val.arrayValue.values || []).map(decodeFirestoreValue);
  }
  if ("mapValue" in val) {
    const obj = {};
    const fields = val.mapValue.fields || {};
    for (const [k, v] of Object.entries(fields)) {
      obj[k] = decodeFirestoreValue(v);
    }
    return obj;
  }
  return null;
}

function decodeFirestoreDoc(docJson) {
  if (!docJson || !docJson.fields) return null;
  const out = {};
  for (const [k, v] of Object.entries(docJson.fields)) {
    out[k] = decodeFirestoreValue(v);
  }
  return out;
}

function encodeFirestoreValue(val) {
  if (val === null || val === undefined) return { nullValue: null };
  if (typeof val === "boolean") return { booleanValue: val };
  if (typeof val === "number") {
    return Number.isInteger(val) ? { integerValue: String(val) } : { doubleValue: val };
  }
  return { stringValue: String(val) };
}

async function firestoreGetDoc(projectId, accessToken, docPath) {
  const url = `https://firestore.googleapis.com/v1/projects/${projectId}/databases/(default)/documents/${docPath}`;
  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`Firestore GET ${docPath}: ${res.status}`);
  return decodeFirestoreDoc(await res.json());
}

async function firestoreListCollection(projectId, accessToken, colPath) {
  const url = `https://firestore.googleapis.com/v1/projects/${projectId}/databases/(default)/documents/${colPath}`;
  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (res.status === 404) return [];
  if (!res.ok) throw new Error(`Firestore LIST ${colPath}: ${res.status}`);
  const data = await res.json();
  return (data.documents || []).map((d) => ({
    name: d.name,
    id: d.name.split("/").pop(),
    data: decodeFirestoreDoc(d),
  }));
}

async function firestorePatchFields(projectId, accessToken, docPath, fieldsObj) {
  const keys = Object.keys(fieldsObj);
  const maskParams = keys.map((k) => `updateMask.fieldPaths=${encodeURIComponent(k)}`).join("&");
  const url = `https://firestore.googleapis.com/v1/projects/${projectId}/databases/(default)/documents/${docPath}?${maskParams}`;
  const fields = {};
  for (const [k, v] of Object.entries(fieldsObj)) {
    fields[k] = encodeFirestoreValue(v);
  }
  const res = await fetch(url, {
    method: "PATCH",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ fields }),
  });
  if (!res.ok) throw new Error(`Firestore PATCH ${docPath}: ${res.status}`);
}

async function firestoreDeleteByName(accessToken, fullDocName) {
  const url = `https://firestore.googleapis.com/v1/${fullDocName}`;
  await fetch(url, {
    method: "DELETE",
    headers: { Authorization: `Bearer ${accessToken}` },
  });
}

/* ---------- Envío de Push vía FCM HTTP v1 API ---------- */

async function sendPushToAllDevices({
  projectId,
  accessToken,
  tokens,
  title,
  body,
  tag,
  badgeCount = 0,
}) {
  const url = `https://fcm.googleapis.com/v1/projects/${projectId}/messages:send`;
  let sent = 0;

  for (const item of tokens) {
    const token = item.data?.token;
    if (!token) continue;

    const payload = {
      message: {
        token,
        data: {
          title,
          body,
          tag: tag || "luccapp-reminder",
          url: "./index.html#tomas",
          badgeCount: String(badgeCount),
        },
        webpush: {
          headers: { Urgency: "high" },
          fcm_options: { link: "/index.html#tomas" },
        },
      },
    };

    const res = await fetch(url, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    });

    if (res.ok) {
      sent += 1;
    } else {
      const errTxt = await res.text();
      if (errTxt.includes("UNREGISTERED") || errTxt.includes("NOT_FOUND")) {
        await firestoreDeleteByName(accessToken, item.name);
      }
      console.error(`FCM error (${res.status}):`, errTxt);
    }
  }
  return sent;
}

/* ---------- Lógica de zona horaria Chile y reglas de recordatorio ---------- */

function getLocalClock(timezone = "America/Santiago") {
  const now = new Date();
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(now);

  const map = {};
  for (const p of parts) map[p.type] = p.value;
  const hour = Number(map.hour) % 24;
  const minute = Number(map.minute);
  return {
    nowMs: now.getTime(),
    dateISO: `${map.year}-${map.month}-${map.day}`,
    hour,
    minute,
  };
}

function isQuietHour(hour, startHour, endHour) {
  if (startHour === endHour) return false;
  if (startHour < endHour) {
    return hour >= startHour && hour < endHour;
  }
  // Rango que cruza medianoche (ej. 23:00 a 08:00)
  return hour >= startHour || hour < endHour;
}

async function runReminderCheck(env, { dryRun = false } = {}) {
  if (!env.FIREBASE_SERVICE_ACCOUNT_JSON) {
    throw new Error("Falta el secret FIREBASE_SERVICE_ACCOUNT_JSON en Cloudflare.");
  }

  const serviceAccount = JSON.parse(env.FIREBASE_SERVICE_ACCOUNT_JSON);
  const projectId = serviceAccount.project_id;
  const familyId = env.FAMILY_ID || "lucca-familia";
  const accessToken = await getGoogleAccessToken(serviceAccount);

  const settingsPath = `families/${familyId}/meta/feedingSettings`;
  const settings = (await firestoreGetDoc(projectId, accessToken, settingsPath)) || {};

  const timezone = settings.timezone || "America/Santiago";
  const clock = getLocalClock(timezone);
  const quietStart = settings.quietStartHour ?? 0;
  const quietEnd = settings.quietEndHour ?? 8;
  const intervalHours = Number(settings.intervalHours) || 3;
  const morningMode = settings.morningMode || "after_first";
  const wrapUpHour = settings.dailyWrapUpHour ?? 21;
  const formulaTarget = settings.formulaTargetCount ?? 2;
  const formulaMl = settings.formulaTargetMl ?? 120;

  if (isQuietHour(clock.hour, quietStart, quietEnd)) {
    return { status: "quiet_hours", clock, quietStart, quietEnd };
  }

  const tokens = await firestoreListCollection(
    projectId,
    accessToken,
    `families/${familyId}/pushTokens`
  );
  if (tokens.length === 0) {
    return { status: "no_tokens", clock };
  }

  const todayDoc =
    (await firestoreGetDoc(
      projectId,
      accessToken,
      `families/${familyId}/dailyFeedings/${clock.dateISO}`
    )) || { feedings: [], drops: {} };

  const todayFeedings = Array.isArray(todayDoc.feedings) ? todayDoc.feedings : [];
  const formulaDone = todayFeedings.filter((f) => f.type === "formula").length;
  const remainingFormulas = Math.max(0, formulaTarget - formulaDone);
  const missingDrops = Object.entries(DROP_LABELS)
    .filter(([k]) => !todayDoc.drops?.[k]?.done)
    .map(([, label]) => label);
  const totalPendingToday = remainingFormulas + missingDrops.length;

  const actions = [];

  // 1. Regla de intervalo (ej. 3 horas desde la última toma registrada)
  const lastMs = Number(settings.lastFeedingAtMs) || 0;
  const lastAlertForMs = Number(settings.lastIntervalAlertForMs) || 0;
  const lastRepeatForMs = Number(settings.lastIntervalRepeatForMs) || 0;
  const shouldCheckInterval =
    lastMs > 0 &&
    (morningMode === "at_quiet_end" || todayFeedings.length > 0);

  if (shouldCheckInterval) {
    const elapsedMs = clock.nowMs - lastMs;
    const thresholdMs = intervalHours * 3600 * 1000;
    const repeatThresholdMs = thresholdMs + 45 * 60 * 1000; // 1 recordatorio extra +45 min

    if (elapsedMs >= thresholdMs && lastAlertForMs !== lastMs) {
      const title = "🍼 LuccApp — Recordatorio de toma";
      const body = `Pasaron ${intervalHours}h desde la última toma (${
        settings.lastFeedingTime || "hoy"
      } hrs). ¿Ya tomó Lucca o faltó anotarla?`;

      if (!dryRun) {
        const sent = await sendPushToAllDevices({
          projectId,
          accessToken,
          tokens,
          title,
          body,
          tag: "luccapp-interval-3h",
          badgeCount: Math.max(1, totalPendingToday),
        });
        await firestorePatchFields(projectId, accessToken, settingsPath, {
          lastIntervalAlertForMs: lastMs,
        });
        actions.push({ type: "interval_3h", sent });
      } else {
        actions.push({ type: "interval_3h_dryrun", body });
      }
    } else if (
      elapsedMs >= repeatThresholdMs &&
      lastAlertForMs === lastMs &&
      lastRepeatForMs !== lastMs
    ) {
      const title = "⏰ LuccApp — Aún sin registrar toma";
      const body = `Aún no se registra una nueva toma desde las ${
        settings.lastFeedingTime || "última"
      } hrs. Toca para actualizar.`;

      if (!dryRun) {
        const sent = await sendPushToAllDevices({
          projectId,
          accessToken,
          tokens,
          title,
          body,
          tag: "luccapp-interval-repeat",
          badgeCount: Math.max(1, totalPendingToday),
        });
        await firestorePatchFields(projectId, accessToken, settingsPath, {
          lastIntervalRepeatForMs: lastMs,
        });
        actions.push({ type: "interval_repeat", sent });
      } else {
        actions.push({ type: "interval_repeat_dryrun", body });
      }
    }
  }

  // 2. Regla de cierre diario (21:00 hrs): SOLO si faltan fórmulas o gotitas de hoy
  const lastWrapUpDate = settings.lastWrapUpAlertDate || "";
  if (
    clock.hour >= wrapUpHour &&
    lastWrapUpDate !== clock.dateISO &&
    totalPendingToday > 0
  ) {
    const parts = [];
    if (remainingFormulas > 0) {
      parts.push(
        `${remainingFormulas} ${
          remainingFormulas === 1 ? "fórmula" : "fórmulas"
        } (${formulaMl} ml)`
      );
    }
    if (missingDrops.length > 0) {
      parts.push(missingDrops.join(", "));
    }

    const title = "💧 LuccApp — Pendientes de hoy";
    const body = `Aún falta registrar hoy: ${parts.join(" · ")}.`;

    if (!dryRun) {
      const sent = await sendPushToAllDevices({
        projectId,
        accessToken,
        tokens,
        title,
        body,
        tag: "luccapp-daily-wrapup",
        badgeCount: totalPendingToday,
      });
      await firestorePatchFields(projectId, accessToken, settingsPath, {
        lastWrapUpAlertDate: clock.dateISO,
      });
      actions.push({ type: "daily_wrapup_21h", sent });
    } else {
      actions.push({ type: "daily_wrapup_dryrun", body });
    }
  }

  return {
    status: "checked",
    clock,
    tokensCount: tokens.length,
    totalPendingToday,
    actions,
  };
}

/* ============================================================================
   CONSULTOR IA DE PAPILLAS (GEMINI + MINSAL CHILE / OMS + BATCH COOKING)
   ============================================================================ */

const GEMINI_MODELS = [
  "gemini-flash-lite-latest",
  "gemini-2.5-flash-lite",
  "gemini-flash-latest",
];

const PAPILLAS_SCHEMA = {
  type: "OBJECT",
  properties: {
    summary: { type: "STRING" },
    pediatricNote: { type: "STRING" },
    recipes: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: {
          title: { type: "STRING" },
          stageTag: { type: "STRING" },
          mealType: {
            type: "STRING",
            enum: ["papilla_salada", "postre_fruta", "cena_suave"],
          },
          portions: { type: "NUMBER" },
          portionSize: { type: "STRING" },
          prepMinutes: { type: "NUMBER" },
          ingredients: { type: "ARRAY", items: { type: "STRING" } },
          steps: { type: "ARRAY", items: { type: "STRING" } },
          textureNote: { type: "STRING" },
          freezable: { type: "BOOLEAN" },
          freezerDays: { type: "NUMBER" },
          fridgeDays: { type: "NUMBER" },
          freezeGuide: { type: "STRING" },
          nutrientsFocus: { type: "ARRAY", items: { type: "STRING" } },
          allergens: { type: "ARRAY", items: { type: "STRING" } },
        },
        required: [
          "title",
          "stageTag",
          "mealType",
          "portions",
          "portionSize",
          "prepMinutes",
          "ingredients",
          "steps",
          "textureNote",
          "freezable",
          "freezerDays",
          "fridgeDays",
          "freezeGuide",
          "nutrientsFocus",
        ],
      },
    },
  },
  required: ["summary", "pediatricNote", "recipes"],
};

const PAPILLAS_SYSTEM_INSTRUCTION = `Eres la consultora de alimentación complementaria de LuccApp, especialista en nutrición infantil basada en la "Guía de Alimentación del Niño(a) Menor de 2 Años" del MINSAL (Chile) y guías de la OMS / AAP.

REGLAS CLÍNICAS Y DE SEGURIDAD ESTRICTAS (OBLIGATORIAS):
1. Responde SIEMPRE en español natural de Chile (usa nombres locales: zapallo camote, zapallo italiano, zanahoria, papa, posta rosada, pechuga de pollo/pavo, avena, quinoa, palta, pera, manzana, aceite de canola u oliva crudo).
2. PROHIBIDO ABSOLUTAMENTE en bebés menores de 12 meses:
   - NUNCA miel (riesgo de botulismo infantil).
   - NUNCA sal ni azúcar añadida, ni caldos concentrados en cubos.
   - NUNCA leche de vaca entera como bebida, ni quesos salados o embutidos.
   - NUNCA frutos secos enteros, uvas enteras u otros riesgos de atragantamiento.
   - Precaución con exceso de acelga, espinaca o betarraga en bebés de 6 meses (nitratos).
   - Respeta estrictamente cualquier alergia informada del bebé.
3. ESTRUCTURA NUTRICIONAL REAL MINSAL (6+ meses):
   - Para papilla salada: Verdura base + cereal o tubérculo (arroz, fideos finos, avena, quinoa o papa) + proteína rica en hierro (pollo, pavo, vacuno molido magro; o legumbres pasadas por cedazo según edad) + 1 cucharadita (2.5–3 ml) de aceite vegetal crudo (canola u oliva) AGREGADO SIEMPRE AL MOMENTO DE SERVIR (NUNCA antes de congelar).
   - Para postre de fruta: fruta cocida o cruda molida suave sin azúcar añadida.
4. ENFOQUE BATCH COOKING / CONGELACIÓN (cocinar un lote el lunes y congelar en porciones pequeñas):
   - Calcula los ingredientes para la cantidad de porciones pedidas (ej. 6 porciones de ~60–80 g al inicio de los 6 meses, o ~100–150 g en meses posteriores).
   - Indica con honestidad si "freezable" es true o false: las papillas con zapallo camote + zanahoria + arroz/avena + pollo/vacuno congelan excelente; evita papa sola en gran proporción porque queda arenosa al descongelar (si usas papa, mézclala con zapallo/caldo); palta o plátano crudo NO congelan bien como papilla lista.
   - En "freezeGuide" explica exactamente cómo enfriar rápido, porcionar (cubetera de silicona o frasquitos con fecha), duración segura (2 días refri / hasta 30 días freezer), descongelar en refrigerador o baño maría y añadir el aceite crudo recién al servir.
5. Devuelve exactamente 3 recetas variadas, realistas, económicas y fáciles de preparar en casa.
6. En "pediatricNote" incluye un recordatorio breve y amable de validar el inicio de sólidos (evaluando edad corregida si es prematuro y señales de preparación) y nuevos alérgenos con su pediatra.`;

function buildCorsHeaders(request, env) {
  const origin = request.headers.get("Origin") || "";
  const allowed = [
    "https://luccapp-c67d1.web.app",
    "https://luccapp-c67d1.firebaseapp.com",
    env.ALLOWED_ORIGIN || "",
  ].filter(Boolean);
  const isLocal =
    /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(origin);
  const allowOrigin =
    allowed.includes(origin) || isLocal ? origin : allowed[0] || "*";

  return {
    "Access-Control-Allow-Origin": allowOrigin,
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Authorization",
    "Access-Control-Max-Age": "86400",
    Vary: "Origin",
  };
}

function base64UrlDecodeToBytes(str) {
  const norm = str.replace(/-/g, "+").replace(/_/g, "/");
  const pad = norm.length % 4 === 0 ? "" : "=".repeat(4 - (norm.length % 4));
  const binary = atob(norm + pad);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

async function verifyFirebaseIdToken(idToken, expectedProjectId) {
  const parts = String(idToken || "").split(".");
  if (parts.length !== 3) throw new Error("Token inválido.");

  const header = JSON.parse(new TextDecoder().decode(base64UrlDecodeToBytes(parts[0])));
  const payload = JSON.parse(new TextDecoder().decode(base64UrlDecodeToBytes(parts[1])));
  const now = Math.floor(Date.now() / 1000);

  if (header.alg !== "RS256" || !header.kid) {
    throw new Error("Algoritmo de token no soportado.");
  }
  if (payload.aud !== expectedProjectId) {
    throw new Error("Proyecto Firebase no coincide.");
  }
  if (payload.iss !== `https://securetoken.google.com/${expectedProjectId}`) {
    throw new Error("Emisor de token inválido.");
  }
  if (!payload.exp || payload.exp <= now) {
    throw new Error("Sesión expirada. Recarga la app.");
  }

  const jwksRes = await fetch(
    "https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com",
    { cf: { cacheTtl: 3600, cacheEverything: true } }
  );
  if (!jwksRes.ok) throw new Error("No se pudieron verificar claves públicas de Google.");
  const jwks = await jwksRes.json();
  const jwk = (jwks.keys || []).find((k) => k.kid === header.kid);
  if (!jwk) throw new Error("Clave pública de firma no encontrada.");

  const key = await crypto.subtle.importKey(
    "jwk",
    jwk,
    { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
    false,
    ["verify"]
  );

  const signingInput = new TextEncoder().encode(`${parts[0]}.${parts[1]}`);
  const signature = base64UrlDecodeToBytes(parts[2]);
  const valid = await crypto.subtle.verify(
    "RSASSA-PKCS1-v1_5",
    key,
    signature,
    signingInput
  );
  if (!valid) throw new Error("Firma de token inválida.");
  return payload;
}

async function callGeminiPapillas(apiKey, userPrompt) {
  let lastError = null;
  for (const model of GEMINI_MODELS) {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      model
    )}:generateContent`;

    try {
      const res = await fetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": apiKey,
        },
        body: JSON.stringify({
          systemInstruction: {
            parts: [{ text: PAPILLAS_SYSTEM_INSTRUCTION }],
          },
          contents: [{ role: "user", parts: [{ text: userPrompt }] }],
          generationConfig: {
            temperature: 0.6,
            responseMimeType: "application/json",
            responseSchema: PAPILLAS_SCHEMA,
          },
        }),
        signal: AbortSignal.timeout(22000),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        lastError = new Error(data?.error?.message || `Gemini HTTP ${res.status}`);
        if (res.status === 404 || res.status === 429 || res.status >= 500) {
          continue;
        }
        throw lastError;
      }

      const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
      if (!text) {
        lastError = new Error("Gemini devolvió respuesta vacía.");
        continue;
      }

      const cleaned = text
        .replace(/^```json\s*/i, "")
        .replace(/```\s*$/i, "")
        .trim();
      const parsed = JSON.parse(cleaned);
      return { model, result: parsed };
    } catch (err) {
      lastError = err;
    }
  }
  throw lastError || new Error("No se pudo consultar a Gemini en este momento.");
}

async function handlePapillasRequest(request, env, corsHeaders) {
  if (!env.GEMINI_API_KEY) {
    return Response.json(
      {
        ok: false,
        error:
          "Falta configurar el secret GEMINI_API_KEY en tu Cloudflare Worker.",
      },
      { status: 503, headers: corsHeaders }
    );
  }

  const serviceAccount = JSON.parse(env.FIREBASE_SERVICE_ACCOUNT_JSON || "{}");
  const projectId = serviceAccount.project_id || env.FIREBASE_PROJECT_ID || "";
  if (!projectId) {
    return Response.json(
      { ok: false, error: "Proyecto Firebase no configurado en el Worker." },
      { status: 500, headers: corsHeaders }
    );
  }

  const authHeader = request.headers.get("Authorization") || "";
  const idToken = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";
  if (!idToken) {
    return Response.json(
      { ok: false, error: "Inicia sesión con Google para usar el consultor IA." },
      { status: 401, headers: corsHeaders }
    );
  }

  let claims;
  try {
    claims = await verifyFirebaseIdToken(idToken, projectId);
  } catch (err) {
    return Response.json(
      { ok: false, error: `Autenticación inválida: ${err.message}` },
      { status: 401, headers: corsHeaders }
    );
  }

  if (env.ALLOWED_EMAILS) {
    const allowedSet = new Set(
      env.ALLOWED_EMAILS.split(",")
        .map((e) => e.trim().toLowerCase())
        .filter(Boolean)
    );
    if (allowedSet.size > 0 && !allowedSet.has((claims.email || "").toLowerCase())) {
      return Response.json(
        { ok: false, error: "Cuenta no autorizada para consultar la IA." },
        { status: 403, headers: corsHeaders }
      );
    }
  }

  const body = await request.json().catch(() => ({}));
  const babyName = String(body.babyName || "Lucca").slice(0, 40);
  const chronoAge = String(body.chronologicalAge || "6 meses").slice(0, 60);
  const correctedAge = String(body.correctedAge || "").slice(0, 60);
  const allergies = String(body.allergies || "Ninguna conocida").slice(0, 120);
  const testedFoods = Array.isArray(body.testedFoods)
    ? body.testedFoods.map((f) => String(f).trim()).filter(Boolean).slice(0, 40)
    : [];
  const mode = String(body.mode || "weekly_batch").slice(0, 40);
  const ingredientsHint = String(body.ingredientsHint || "").trim().slice(0, 260);
  const batchPortions = Math.max(2, Math.min(14, Number(body.batchPortions) || 6));

  const modeDescriptions = {
    weekly_batch:
      "3 papillas nutritivas y variadas ideales para cocinar el lunes en lote y congelar en porciones pequeñas para la semana.",
    pantry:
      "3 papillas prácticas priorizando los ingredientes disponibles indicados por los padres (aptas para congelar si es posible).",
    fruits:
      "3 postres de fruta suave y nutritiva sin azúcar añadida (indicando claramente cuáles conviene preparar frescas y cuáles congelan bien cocidas).",
    iron_rich:
      "3 papillas especialmente ricas en hierro (combinando proteína con vitamina C para mejorar absorción), ideales para cocinar en lote y congelar.",
  };

  const promptLines = [
    `Bebé: ${babyName}.`,
    `Edad cronológica: ${chronoAge}.`,
    correctedAge ? `Edad corregida (prematuro): ${correctedAge}.` : "",
    `Alergias registradas: ${allergies}.`,
    testedFoods.length > 0
      ? `Alimentos que ya ha probado: ${testedFoods.join(", ")}.`
      : "Aún comenzando la introducción de sus primeros alimentos.",
    `Objetivo: ${modeDescriptions[mode] || modeDescriptions.weekly_batch}`,
    `Tamaño del lote deseado por receta: ${batchPortions} porciones.`,
    ingredientsHint
      ? `Preferencias / ingredientes disponibles en casa: ${ingredientsHint}.`
      : "",
    "Devuelve el JSON exacto siguiendo el esquema.",
  ].filter(Boolean);

  const { model, result } = await callGeminiPapillas(
    env.GEMINI_API_KEY,
    promptLines.join("\n")
  );

  return Response.json(
    {
      ok: true,
      model,
      summary: String(result.summary || "").trim(),
      pediatricNote: String(result.pediatricNote || "").trim(),
      recipes: Array.isArray(result.recipes) ? result.recipes.slice(0, 4) : [],
    },
    { status: 200, headers: corsHeaders }
  );
}

export default {
  async scheduled(_event, env, ctx) {
    ctx.waitUntil(
      runReminderCheck(env).catch((err) =>
        console.error("LuccApp Cron error:", err)
      )
    );
  },

  async fetch(request, env) {
    const url = new URL(request.url);
    const corsHeaders = buildCorsHeaders(request, env);

    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: corsHeaders });
    }

    // Endpoint autenticado para Consultor IA de Papillas (Gemini)
    if (url.pathname === "/papillas" && request.method === "POST") {
      try {
        return await handlePapillasRequest(request, env, corsHeaders);
      } catch (err) {
        return Response.json(
          { ok: false, error: err.message || "Error consultando IA." },
          { status: 500, headers: corsHeaders }
        );
      }
    }

    const secret = url.searchParams.get("secret");

    if (!env.TEST_SECRET || secret !== env.TEST_SECRET) {
      return new Response("LuccApp Worker activo (Push + Papillas IA).", {
        status: 200,
        headers: corsHeaders,
      });
    }

    try {
      if (url.pathname === "/test") {
        const serviceAccount = JSON.parse(env.FIREBASE_SERVICE_ACCOUNT_JSON);
        const accessToken = await getGoogleAccessToken(serviceAccount);
        const familyId = env.FAMILY_ID || "lucca-familia";
        const tokens = await firestoreListCollection(
          serviceAccount.project_id,
          accessToken,
          `families/${familyId}/pushTokens`
        );
        const sent = await sendPushToAllDevices({
          projectId: serviceAccount.project_id,
          accessToken,
          tokens,
          title: "🍼 LuccApp — ¡Push real funcionando!",
          body: "Tu Cloudflare Worker envió esta notificación real a tu celular.",
          tag: "luccapp-worker-test",
          badgeCount: 1,
        });
        return Response.json(
          { ok: true, tokensFound: tokens.length, sent },
          { headers: corsHeaders }
        );
      }

      if (url.pathname === "/check") {
        const result = await runReminderCheck(env, { dryRun: true });
        return Response.json({ ok: true, result }, { headers: corsHeaders });
      }

      return Response.json(
        { ok: true, endpoints: ["/test", "/check", "POST /papillas"] },
        { headers: corsHeaders }
      );
    } catch (err) {
      return Response.json(
        { ok: false, error: err.message },
        { status: 500, headers: corsHeaders }
      );
    }
  },
};
