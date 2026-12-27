import { Preferences } from "@capacitor/preferences";
import {
  FLIGHT_LOG_ACCOUNT_KEY,
  FLIGHT_LOG_CURRENT_KEY,
  FLIGHT_LOG_DRAFTS_KEY,
} from "./flight-log.js";
import { calculatorSettings, ONBOARDING_STORAGE_KEY, parseOnboardingState } from "./saved-state.js";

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

// Keep both copies backwards compatible. Legacy copies tie at revision zero.
let settingsRevision = 0;
let settingsWrites = Promise.resolve();
const calculatorSlot = {
  async get() {
    await settingsWrites;
    const copies = [];
    try { copies.push(JSON.parse((await Preferences.get({key: CALCULATOR_SETTINGS_KEY})).value)); } catch {}
    try { copies.push(JSON.parse(localStorage.getItem(CALCULATOR_SETTINGS_KEY))); } catch {}
    const revision = v => Number.isSafeInteger(v?.revision) && v.revision > 0 ? v.revision : 0;
    const latest = copies.filter(v => v && typeof v === "object" && !Array.isArray(v))
      .sort((a,b) => revision(b) - revision(a))[0];
    settingsRevision = Math.max(settingsRevision, revision(latest));
    return calculatorSettings(latest);
  },
  set(value) {
    const write = settingsWrites.then(() => {
      settingsRevision = Math.max(Date.now(), settingsRevision + 1);
      return writeJson(CALCULATOR_SETTINGS_KEY, {...calculatorSettings(value), revision: settingsRevision});
    });
    settingsWrites = write.catch(() => {});
    return write;
  },
};

const jsonSlot = (key, fallback, normalize = (v) => v) => ({
  get: async () => normalize(await readJson(key, fallback)),
  set: (value) => writeJson(key, normalize(value)),
});

export const localStore = {
  drafts: jsonSlot(FLIGHT_LOG_DRAFTS_KEY, []),
  currentDraft: jsonSlot(FLIGHT_LOG_CURRENT_KEY, null),
  account: jsonSlot(FLIGHT_LOG_ACCOUNT_KEY, null),
  calculatorSettings: calculatorSlot,
  authMeta: jsonSlot(AUTH_META_KEY, null),
  onboarding: jsonSlot(ONBOARDING_STORAGE_KEY, null, parseOnboardingState),
};
