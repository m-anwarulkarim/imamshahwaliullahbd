import { eq, desc } from "drizzle-orm";
import { getDb } from "../db/client";
import { getCfEnv } from "../db/cf-env";
import {
  bookingSmsLogs,
  bookingSmsSettings,
  bookingSubmissions,
} from "../../../drizzle/schema/bookings";

const encoder = new TextEncoder();
const decoder = new TextDecoder();
function envValue(name: string) {
  const binding = getCfEnv() as Record<string, unknown>;
  const env = (globalThis as Record<string, unknown>)["__CF_ENV__"] as
    Record<string, unknown> | undefined;
  const alt = (globalThis as Record<string, unknown>)["__env__"] as
    Record<string, unknown> | undefined;
  const proc = (globalThis as Record<string, unknown>)["process"] as
    { env?: Record<string, unknown> } | undefined;
  return String(binding[name] ?? env?.[name] ?? alt?.[name] ?? proc?.env?.[name] ?? "");
}
async function cryptoKey() {
  const secret = envValue("BOOKING_SMS_ENCRYPTION_KEY");
  if (secret.length < 32)
    throw new Error("BOOKING_SMS_ENCRYPTION_KEY secret is not configured (minimum 32 characters).");
  const digest = await crypto.subtle.digest("SHA-256", encoder.encode(secret));
  return crypto.subtle.importKey("raw", digest, "AES-GCM", false, ["encrypt", "decrypt"]);
}
async function encryptToken(token: string) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const data = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv },
    await cryptoKey(),
    encoder.encode(token),
  );
  return `${Array.from(iv)
    .map((v) => v.toString(16).padStart(2, "0"))
    .join("")}.${btoa(String.fromCharCode(...new Uint8Array(data)))}`;
}
async function decryptToken(value: string) {
  const [ivHex, body] = value.split(".");
  if (!ivHex || !body) throw new Error("Stored SMS credential is invalid.");
  const iv = new Uint8Array(ivHex.match(/.{2}/g)!.map((v) => Number.parseInt(v, 16)));
  const raw = Uint8Array.from(atob(body), (c) => c.charCodeAt(0));
  return decoder.decode(
    await crypto.subtle.decrypt({ name: "AES-GCM", iv }, await cryptoKey(), raw),
  );
}
export async function getSmsSettings() {
  const [row] = await getDb()
    .select()
    .from(bookingSmsSettings)
    .where(eq(bookingSmsSettings.id, 1))
    .limit(1);
  if (row) return row;
  throw new Error("Booking SMS migration is not applied.");
}
export async function saveSmsSettings(input: {
  enabled: boolean;
  provider: "pingoline" | "haqplus";
  token?: string;
  haqplusKey?: string;
  onPending: boolean;
  onConfirmed: boolean;
  onCancelled: boolean;
  pendingTemplate: string;
  confirmedTemplate: string;
  cancelledTemplate: string;
}) {
  const db = getDb();
  const old = await getSmsSettings();
  const tokenCiphertext = input.token?.trim()
    ? await encryptToken(input.token.trim())
    : old.tokenCiphertext;
  const haqplusKeyCiphertext = input.haqplusKey?.trim()
    ? await encryptToken(input.haqplusKey.trim())
    : old.haqplusKeyCiphertext;
  if (input.enabled && !(input.provider === "haqplus" ? haqplusKeyCiphertext : tokenCiphertext))
    throw new Error("SMS চালু করার আগে নির্বাচিত সেবার API key দিন।");
  await db
    .update(bookingSmsSettings)
    .set({
      enabled: input.enabled,
      onPending: input.onPending,
      onConfirmed: input.onConfirmed,
      onCancelled: input.onCancelled,
      pendingTemplate: input.pendingTemplate,
      confirmedTemplate: input.confirmedTemplate,
      cancelledTemplate: input.cancelledTemplate,
      tokenCiphertext,
      haqplusKeyCiphertext,
      provider: input.provider,
      updatedAt: new Date(),
    })
    .where(eq(bookingSmsSettings.id, 1));
}
async function callPingoLineApi(path: string, body?: unknown) {
  const settings = await getSmsSettings();
  if (!settings.tokenCiphertext) throw new Error("PingoLine API token is not configured.");
  const token = await decryptToken(settings.tokenCiphertext);
  const response = await fetch(`https://pingoline.com/api/v1${path}`, {
    method: body ? "POST" : "GET",
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: "application/json",
      ...(body ? { "Content-Type": "application/json" } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
    signal: AbortSignal.timeout(12000),
  });
  const text = await response.text();
  if (!response.ok) throw new Error(`PingoLine HTTP ${response.status}: ${text.slice(0, 500)}`);
  const payload = text ? (JSON.parse(text) as Record<string, unknown>) : {};
  if (
    payload["status"] === "error" ||
    payload["status"] === "failed" ||
    payload["success"] === false
  ) {
    throw new Error(
      `PingoLine rejected SMS: ${String(payload["message"] ?? "unknown error").slice(0, 500)}`,
    );
  }
  return payload;
}

async function callHaqPlusApi(path: string, body?: unknown) {
  const settings = await getSmsSettings();
  if (!settings.haqplusKeyCiphertext) throw new Error("HaqPlus API key is not configured.");
  const key = await decryptToken(settings.haqplusKeyCiphertext);
  const response = await fetch(`https://haqplus.com/api/v1/partner${path}`, {
    method: body ? "POST" : "GET",
    headers: { "X-API-Key": key, Accept: "application/json", ...(body ? { "Content-Type": "application/json" } : {}) },
    ...(body ? { body: JSON.stringify(body) } : {}),
    signal: AbortSignal.timeout(12000),
  });
  const raw = await response.text();
  let payload: Record<string, unknown>;
  try { payload = JSON.parse(raw) as Record<string, unknown>; }
  catch { throw new Error(`HaqPlus HTTP ${response.status}: invalid JSON response`); }
  if (!response.ok || payload["success"] !== true) {
    const detail = typeof payload["error"] === "object" && payload["error"] ? (payload["error"] as Record<string, unknown>)["message"] : payload["message"];
    throw new Error(`HaqPlus HTTP ${response.status}: ${String(detail ?? "request failed").slice(0, 300)}`);
  }
  return payload;
}

async function sendToProvider(phone: string, message: string, requestId: string) {
  const settings = await getSmsSettings();
  if (settings.provider === "haqplus") {
    const result = await callHaqPlusApi("/sms", { phone, message, request_id: requestId });
    const data = result["data"] as Record<string, unknown> | undefined;
    const accepted = (data?.["result"] as Record<string, unknown> | undefined)?.["accepted"];
    if (accepted !== true) throw new Error("HaqPlus did not confirm SMS acceptance. Check its delivery history before retrying.");
    return result;
  }
  return callPingoLineApi("/sms/send", { phone, message });
}

export async function sendBookingBulkSmsBatch(phones: string[], message: string) {
  if (phones.length < 1 || phones.length > 500) throw new Error("এক ব্যাচে ১ থেকে ৫০০টি নম্বর দিন।");
  const settings = await getSmsSettings();
  if (settings.provider === "haqplus") throw new Error("HaqPlus bulk SMS is not available in this batch endpoint.");
  const response = await callPingoLineApi("/sms/bulk", { phones, message });
  const sent = Number(response["sent"]);
  const failed = Number(response["failed"]);
  if (!Number.isInteger(sent) || !Number.isInteger(failed) || sent < 0 || failed < 0 || sent + failed !== phones.length) {
    throw new Error("PingoLine bulk SMS-এর ফলাফল যাচাই করা যায়নি। ড্যাশবোর্ডের SMS লগ দেখুন।");
  }
  return { sent, failed, response };
}

export async function sendHaqPlusBulkSms(phones: string[], message: string) {
  if (phones.length < 1 || phones.length > 100) throw new Error("HaqPlus-এ এক অনুরোধে ১ থেকে ১০০টি নম্বর দিন।");
  const requestId = `bulk-${crypto.randomUUID()}`;
  const response = await callHaqPlusApi("/sms/bulk", { phones, message, request_id: requestId });
  const data = response["data"] as Record<string, unknown> | undefined;
  const queued = Number(data?.["queued"]);
  if (data?.["request_id"] !== requestId || !Number.isInteger(queued) || queued !== phones.length) {
    throw new Error(`HaqPlus bulk result is uncertain for request ${requestId}. Check the provider before retrying.`);
  }
  return { requestId, queued, reservedUnits: Number(data?.["reserved_units"]) };
}

export async function getHaqPlusBulkResult(requestId: string) {
  if (!/^bulk-[a-f0-9-]{36}$/.test(requestId)) throw new Error("Invalid HaqPlus bulk request ID.");
  const response = await callHaqPlusApi(`/sms/bulk/${encodeURIComponent(requestId)}`);
  const data = response["data"] as Record<string, unknown> | undefined;
  if (data?.["request_id"] !== requestId || !Array.isArray(data["results"])) throw new Error("HaqPlus bulk result is incomplete.");
  return data["results"] as Array<Record<string, unknown>>;
}
export async function checkSmsBalance(): Promise<{
  balance: number | null;
  currency: string;
  rate: number | null;
  gatewayActive: boolean | null;
}> {
  const settings = await getSmsSettings();
  const response = settings.provider === "haqplus" ? await callHaqPlusApi("/balance") : await callPingoLineApi("/sms/balance");
  const data =
    response["data"] && typeof response["data"] === "object"
      ? (response["data"] as Record<string, unknown>)
      : response;
  const amount = Number(settings.provider === "haqplus" ? data["sms"] : data["wallet_balance"] ?? data["balance"] ?? data["credits"]);
  const rate = Number(data["sms_rate"] ?? data["rate"]);
  return {
    balance: Number.isFinite(amount) ? amount : null,
    currency: typeof data["currency"] === "string" ? data["currency"] : settings.provider === "haqplus" ? "SMS" : "BDT",
    rate: Number.isFinite(rate) ? rate : null,
    gatewayActive: typeof data["gateway_active"] === "boolean" ? data["gateway_active"] : null,
  };
}
export async function sendBookingSms(
  phone: string,
  message: string,
  event: string,
  bookingId?: string,
) {
  const db = getDb();
  const id = crypto.randomUUID();
  try {
    const result = await sendToProvider(phone, message, `sms-${id}`);
    await db.insert(bookingSmsLogs).values({
      id,
      bookingId: bookingId ?? null,
      phone,
      message,
      event,
      status: "success",
      providerResponse: JSON.stringify(result),
      createdAt: new Date(),
    });
    return result;
  } catch (error) {
    await db.insert(bookingSmsLogs).values({
      id,
      bookingId: bookingId ?? null,
      phone,
      message,
      event,
      status: "failed",
      providerResponse: error instanceof Error ? error.message : "SMS failed",
      createdAt: new Date(),
    });
    throw error;
  }
}
export async function sendStatusSms(
  bookingId: string,
  status: "pending" | "confirmed" | "cancelled",
): Promise<boolean> {
  const settings = await getSmsSettings();
  if (
    !settings.enabled ||
    !{
      pending: settings.onPending,
      confirmed: settings.onConfirmed,
      cancelled: settings.onCancelled,
    }[status]
  )
    return false;
  const [row] = await getDb()
    .select({
      name: bookingSubmissions.fullName,
      phone: bookingSubmissions.phone,
      code: bookingSubmissions.bookingCode,
      entryId: bookingSubmissions.confirmedSerial,
    })
    .from(bookingSubmissions)
    .where(eq(bookingSubmissions.id, bookingId))
    .limit(1);
  if (!row) return false;
  const template = {
    pending: settings.pendingTemplate,
    confirmed: settings.confirmedTemplate,
    cancelled: settings.cancelledTemplate,
  }[status];
  if (status === "confirmed" && !row.entryId) throw new Error("Confirmed booking has no Entry ID.");
  const message = template
    .replaceAll("{name}", row.name)
    .replaceAll("{booking_code}", row.code)
    .replaceAll("{entry_id}", row.entryId ?? "");
  await sendBookingSms(row.phone, message, status, bookingId);
  return true;
}
export async function listSmsLogs() {
  return getDb().select().from(bookingSmsLogs).orderBy(desc(bookingSmsLogs.createdAt)).limit(100);
}
