import { Capacitor } from "@capacitor/core";
import { Preferences } from "@capacitor/preferences";
import { Filesystem, Directory, Encoding } from "@capacitor/filesystem";
import { Share } from "@capacitor/share";
import { jsPDF } from "jspdf";
import {
  FLIGHT_LOG_ACCOUNT_KEY,
  FLIGHT_LOG_CURRENT_KEY,
  FLIGHT_LOG_DRAFTS_KEY,
} from "./flight-log.js";
import { ONBOARDING_STORAGE_KEY, parseOnboardingState } from "./saved-state.js";

const env = globalThis.__MAINT_TOOL_CONFIG__ || {};
const CALCULATOR_SETTINGS_KEY = "maintToolCalculatorSettingsV1";
const AUTH_META_KEY = "maintToolAuthMetaV1";

export const serviceConfig = {
  supabaseConfigured: false,
  feedbackEmail: (typeof env.feedbackEmail === "string" && env.feedbackEmail.trim())
    ? env.feedbackEmail.trim()
    : "msha9163@gmail.com",
};

async function readJson(key, fallback) {
  try {
    const { value } = await Preferences.get({ key });
    const parsed = value ? JSON.parse(value) : null;
    if (parsed !== null && parsed !== undefined) return parsed;
  } catch {}
  try {
    const value = localStorage.getItem(key);
    const parsed = value ? JSON.parse(value) : null;
    return parsed ?? fallback;
  } catch {
    return fallback;
  }
}

async function writeJson(key, value) {
  const serialized = JSON.stringify(value);
  let saved = false;
  try {
    await Preferences.set({ key, value: serialized });
    saved = true;
  } catch {}
  try {
    localStorage.setItem(key, serialized);
    saved = true;
  } catch {}
  if (!saved) throw new Error("Unable to save data on this device.");
}

export function readOnboardingStateSync() {
  try {
    const raw = localStorage.getItem(ONBOARDING_STORAGE_KEY);
    return parseOnboardingState(raw ? JSON.parse(raw) : null);
  } catch {
    return parseOnboardingState(null);
  }
}

const jsonSlot = (key, fallback, normalize = (v) => v) => ({
  get: async () => normalize(await readJson(key, fallback)),
  set: (value) => writeJson(key, normalize(value)),
});

export const localStore = {
  drafts: jsonSlot(FLIGHT_LOG_DRAFTS_KEY, []),
  currentDraft: jsonSlot(FLIGHT_LOG_CURRENT_KEY, null),
  account: jsonSlot(FLIGHT_LOG_ACCOUNT_KEY, null),
  calculatorSettings: jsonSlot(CALCULATOR_SETTINGS_KEY, { nefMoiName: "NEF·MOI", nefMoiDays: 240 }),
  authMeta: jsonSlot(AUTH_META_KEY, null),
  onboarding: jsonSlot(ONBOARDING_STORAGE_KEY, null, parseOnboardingState),
};

const draftExportFields = (draft) => ({
  title: draft.ecamMsg || "Untitled Flight Log",
  faultCode: draft.faultCode || "-",
  action: draft.action || "-",
  refManual: draft.refManual || "-",
  result: draft.fullLog || "-",
  updated: draft.updatedAt || "-",
});

const exportText = (drafts) => drafts.map((draft, index) => {
  const f = draftExportFields(draft);
  return [
    `# ${index + 1}. ${f.title}`,
    `FAULT CODE: ${f.faultCode}`,
    `ACTION: ${f.action}`,
    `REF MANUAL:\n${f.refManual}`,
    `RESULT:\n${f.result}`,
    `UPDATED: ${f.updated}`,
  ].join("\n");
}).join("\n\n----------------------------------------\n\n");

async function shareWrittenFile(filename, data, mimeType) {
  const safeFilename = String(filename || "export").replace(/[^a-zA-Z0-9._-]/g, "_");
  if (Capacitor.isNativePlatform()) {
    const result = await Filesystem.writeFile({
      path: `exports/${safeFilename}`,
      recursive: true,
      data,
      directory: Directory.Cache,
      encoding: mimeType.startsWith("text/") ? Encoding.UTF8 : undefined,
    });
    await Share.share({ title: "Aircraft Timer Flight Logs", url: result.uri, dialogTitle: "Export / Backup" });
    return;
  }
  const href = mimeType.startsWith("text/")
    ? URL.createObjectURL(new Blob([data], { type: mimeType }))
    : `data:${mimeType};base64,${data}`;
  const anchor = document.createElement("a");
  anchor.href = href;
  anchor.download = safeFilename;
  anchor.click();
  if (href.startsWith("blob:")) URL.revokeObjectURL(href);
}

export async function exportLogsAsText(drafts) {
  return shareWrittenFile(`AircraftTimer-Flight-Logs-${Date.now()}.txt`, exportText(drafts), "text/plain");
}

export async function exportLogsAsJson(drafts) {
  return shareWrittenFile(`AircraftTimer-Backup-${Date.now()}.json`, JSON.stringify({ version: 1, exportedAt: new Date().toISOString(), drafts }, null, 2), "text/plain");
}

const normalizePdfText = (text) => String(text ?? "")
  .replace(/[\u2018\u2019]/g, "'")
  .replace(/[\u201C\u201D]/g, '"')
  .replace(/[\u2013\u2014]/g, "-")
  .replace(/\u2026/g, "...")
  .replace(/[\u00A0\u2009]/g, " ");

function renderUnicodeLineImage(line, bold) {
  try {
    const canvas = typeof document !== "undefined" ? document.createElement("canvas") : null;
    const ctx = canvas?.getContext?.("2d");
    if (!canvas || !ctx) return null;
    const scale = 3;
    const widthPt = 510;
    const heightPt = 14;
    canvas.width = widthPt * scale;
    canvas.height = heightPt * scale;
    ctx.scale(scale, scale);
    ctx.fillStyle = "#000000";
    ctx.font = `${bold ? "bold " : ""}10px -apple-system, BlinkMacSystemFont, "Apple SD Gothic Neo", "Malgun Gothic", sans-serif`;
    ctx.textBaseline = "alphabetic";
    ctx.fillText(line, 0, 10.5);
    return { dataUrl: canvas.toDataURL("image/png"), widthPt, heightPt };
  } catch {
    return null;
  }
}

export async function exportLogsAsPdf(drafts) {
  const doc = new jsPDF({ unit: "pt", format: "a4" });
  const margin = 42;
  let y = 50;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(18);
  doc.text("Aircraft Timer - Flight Log Drafts", margin, y);
  y += 28;
  doc.setFontSize(10);
  for (const draft of drafts) {
    const f = draftExportFields(draft);
    const rows = [
      f.title,
      `FAULT CODE: ${f.faultCode}`,
      `ACTION: ${f.action}`,
      `REF MANUAL: ${f.refManual}`,
      `RESULT: ${f.result}`,
    ].map(normalizePdfText);
    for (let index = 0; index < rows.length; index += 1) {
      const bold = index === 0;
      doc.setFont("helvetica", bold ? "bold" : "normal");
      const lines = doc.splitTextToSize(rows[index], 510);
      for (const rawLine of lines) {
        const line = String(rawLine);
        if (y + 14 > 790) { doc.addPage(); y = 50; }
        const rendered = /[^\x00-\xff]/.test(line) ? renderUnicodeLineImage(line, bold) : null;
        if (rendered) {
          doc.addImage(rendered.dataUrl, "PNG", margin, y - 10, rendered.widthPt, rendered.heightPt);
        } else {
          doc.text(line, margin, y);
        }
        y += 14;
      }
      y += 5;
    }
    if (y + 30 > 790) { doc.addPage(); y = 50; }
    y += 12;
    doc.setDrawColor(210);
    doc.line(margin, y, 553, y);
    y += 18;
  }
  const base64 = doc.output("datauristring").split(",")[1];
  return shareWrittenFile(`AircraftTimer-Flight-Logs-${Date.now()}.pdf`, base64, "application/pdf");
}
