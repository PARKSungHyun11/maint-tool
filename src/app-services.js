import { Preferences } from "@capacitor/preferences";
import {
  FLIGHT_LOG_ACCOUNT_KEY,
  FLIGHT_LOG_CURRENT_KEY,
  FLIGHT_LOG_DRAFTS_KEY,
} from "./flight-log.js";
import { DEFAULT_CALCULATOR_SETTINGS, ONBOARDING_STORAGE_KEY, parseOnboardingState } from "./saved-state.js";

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
  calculatorSettings: jsonSlot(CALCULATOR_SETTINGS_KEY, DEFAULT_CALCULATOR_SETTINGS),
  authMeta: jsonSlot(AUTH_META_KEY, null),
  onboarding: jsonSlot(ONBOARDING_STORAGE_KEY, null, parseOnboardingState),
};
