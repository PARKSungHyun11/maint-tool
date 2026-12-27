import { parseDayCount, NEF_MOI_DEFAULT_DAYS } from '../lib/core.js';

export function validCalcHistory(value) {
  if (!Array.isArray(value)) return [];
  const out = [];
  for (const item of value) {
    if (!item || typeof item !== 'object') continue;
    if (!Number.isFinite(item.ts) || !Number.isFinite(new Date(item.ts).getTime())) continue;
    if (typeof item.expr !== 'string' || typeof item.result !== 'string') continue;
    if (!item.expr || !item.result || item.expr.length > 5000 || item.result.length > 500) continue;
    const record = { ts: item.ts, expr: item.expr, result: item.result };
    if (item.kind === 'convert' || item.kind === 'calc') record.kind = item.kind;
    out.push(record);
    if (out.length >= 50) break;
  }
  return out;
}

export const DEFAULT_CALCULATOR_SETTINGS = Object.freeze({ nefMoiName: 'NEF·MOI', nefMoiDays: NEF_MOI_DEFAULT_DAYS });

export function calculatorSettings(value) {
  value = value && typeof value === "object" && !Array.isArray(value) ? value : {};
  return {
    nefMoiName: typeof value?.nefMoiName === 'string' && value.nefMoiName.trim() ? value.nefMoiName.trim().slice(0, 18) : DEFAULT_CALCULATOR_SETTINGS.nefMoiName,
    nefMoiDays: parseDayCount(value?.nefMoiDays) ?? DEFAULT_CALCULATOR_SETTINGS.nefMoiDays,
  };
}

export const ONBOARDING_STORAGE_KEY = 'maintTimerOnboardingV1';

export function parseOnboardingState(value) {
  const seenAccounts = Array.isArray(value?.seenAccounts)
    ? value.seenAccounts.filter((item) => typeof item === 'string' && item.trim() && item.length <= 200).slice(0, 20)
    : [];
  return {
    version: 1,
    completed: Boolean(value?.completed),
    skipped: Boolean(value?.skipped),
    seenAccounts: [...new Set(seenAccounts)],
    updatedAt: typeof value?.updatedAt === 'string' && value.updatedAt.length <= 64 ? value.updatedAt : null,
  };
}

function accountKeyForOnboarding(account) {
  if (!account || typeof account !== 'object') return '';
  if (typeof account.id === 'string' && account.id.trim()) return `id:${account.id.trim().slice(0, 128)}`;
  if (typeof account.email === 'string' && account.email.trim()) return `email:${account.email.trim().toLowerCase().slice(0, 128)}`;
  return '';
}

export function shouldTriggerFirstLaunchOnboarding(state) {
  const normalized = parseOnboardingState(state);
  return !normalized.completed && !normalized.skipped;
}

export function shouldTriggerFirstLoginOnboarding(state, account) {
  const normalized = parseOnboardingState(state);
  if (normalized.completed || normalized.skipped) return false;
  return Boolean(accountKeyForOnboarding(account));
}

export function recordOnboardingDismissal(state, accountOrOptions = null, maybeOptions = undefined) {
  const normalized = parseOnboardingState(state);
  const isOptionsOnly = accountOrOptions && typeof accountOrOptions === 'object'
    && !('id' in accountOrOptions) && !('email' in accountOrOptions) && ('skipped' in accountOrOptions);
  const account = isOptionsOnly ? null : accountOrOptions;
  const options = isOptionsOnly ? accountOrOptions : (maybeOptions || {});
  const skipped = Boolean(options.skipped);
  const key = accountKeyForOnboarding(account);
  const seenAccounts = key && !normalized.seenAccounts.includes(key)
    ? [...normalized.seenAccounts, key].slice(-20)
    : normalized.seenAccounts;
  return {
    version: 1,
    completed: skipped ? normalized.completed : true,
    skipped: skipped ? true : normalized.skipped,
    seenAccounts,
    updatedAt: new Date().toISOString(),
  };
}
