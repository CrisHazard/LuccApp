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
    const secret = url.searchParams.get("secret");

    if (!env.TEST_SECRET || secret !== env.TEST_SECRET) {
      return new Response("LuccApp Push Worker activo.", { status: 200 });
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
        return Response.json({ ok: true, tokensFound: tokens.length, sent });
      }

      if (url.pathname === "/check") {
        const result = await runReminderCheck(env, { dryRun: true });
        return Response.json({ ok: true, result });
      }

      return Response.json({ ok: true, endpoints: ["/test", "/check"] });
    } catch (err) {
      return Response.json({ ok: false, error: err.message }, { status: 500 });
    }
  },
};
