import { NativeModules } from "react-native";
import iosScreenTime from "../../iosScreenTime";
import { isIos } from "../../platform";

export const iosScreenTimeEnabled = isIos && !!iosScreenTime?.isSupported();
// On iOS the Screen Time controller provides the screen-time part of the
// Android native module interface.

export const InstaControl =
  NativeModules.InstaControl || (iosScreenTimeEnabled ? iosScreenTime : undefined);

export const SERVICE_HEARTBEAT_STALE_MS = 20000;

export const SERVICE_ERROR_RECENT_MS = 10 * 60 * 1000;

export const SERVICE_HEALTH_POLL_MS = 15000;

// Detects the case where the accessibility service looks enabled but the
// countdown overlay can't work (service killed, not ticking, overlay dropped).

export const getServiceIssue = (health) => {
  if (!health) {
    return null;
  }
  const now = health.now || Date.now();
  if (health.enabledInSettings && !health.bound) {
    return "notBound";
  }
  if (!health.bound) {
    return null;
  }
  const sinceConnect = now - (health.connectedAt || 0);
  const sinceHeartbeat = now - (health.heartbeatAt || 0);
  if (
    sinceHeartbeat > SERVICE_HEARTBEAT_STALE_MS &&
    sinceConnect > SERVICE_HEARTBEAT_STALE_MS
  ) {
    return "stale";
  }
  if (!health.overlayAttached && sinceConnect > 5000) {
    return "overlayDetached";
  }
  if (health.lastError && now - (health.lastErrorAt || 0) < SERVICE_ERROR_RECENT_MS) {
    return "error";
  }
  return null;
};

export const SERVICE_ISSUE_TEXT_KEYS = {
  notBound: "label.serviceIssueNotBound",
  stale: "label.serviceIssueStale",
  overlayDetached: "label.serviceIssueOverlay",
  error: "label.serviceIssueError",
};

export const STORAGE_KEYS = {
  sports: "@sports_v1",
  stats: "@stats_v1",
  settings: "@settings_v1",
  permissions: "@permissions_prompted_v1",
  accessibilityDisclosure: "@accessibility_disclosure_v1",
  usagePermissions: "@usage_permissions_prompted_v1",
  notificationsPermissions: "@notifications_permissions_prompted_v1",
  motivationActions: "@motivation_actions_v1",
  motivationFunFactsUsed: "@motivation_fun_facts_used_v1",
  setFactorPrompts: "@set_factor_prompts_v1",
  carryover: "@carryover_seconds_v1",
  carryoverDay: "@carryover_day_v1",
  usageSnapshot: "@usage_snapshot_v1",
  screenTimeSyncedEntries: "@screen_time_synced_entries_v1",
  logs: "@logs_v1",
  tutorialSeen: "@tutorial_seen_v1",
  onboardingDone: "@onboarding_done_v1",
  workouts: "@workouts_v1",
  sportColors: "@sport_color_links_v1",
  creditLockMinimums: "@credit_lock_minimums_v1",
  creditFactorRestore: "@credit_factor_restore_v1",
  categories: "@sport_categories_v1",
};

export const DEFAULT_SETTINGS = {
  controlledApps: [],
  language: "en",
  prefaceDelaySeconds: 10,
  grayscaleRestrictedApps: false,
  sportSortMode: "recent",
  experimentalFeaturesEnabled: false,
  sickModeDailyMinutes: 30,
  dailyFreeMinutes: 10,
  setTargetSeconds: null,
  creditEnabled: true,
  creditMinutes: 10,
  creditMaxPerDay: 1,
  creditGoal: "moreSport",
  creditFactorAdjustedAt: 0,
};

export const SPEECH_LOCALES = {
  de: "de-DE",
  en: "en-US",
  es: "es-ES",
  fr: "fr-FR",
};

export const normalizeSpeechLocale = (locale) =>
  typeof locale === "string" ? locale.replace(/_/g, "-") : "";

export const DEFAULT_ICON = "⭐";

export const CREDIT_ENTRY_PREFIX = "credit_";

export const CREDIT_STATS_GROUP_ID = "screen_time_credit";

export const CREDIT_ENTRY_ICON = "💳";

export const DAILY_FREE_ENTRY_PREFIX = "daily_free_";

export const DAILY_FREE_STATS_GROUP_ID = "daily_free";

export const DAILY_FREE_ENTRY_ICON = "🎁";

export const DAILY_FREE_MINUTES_MAX = 240;

export const CREDIT_MINUTES_OPTIONS = [5, 10, 15, 20, 30];

export const CREDIT_MAX_PER_DAY_MAX = 10;

export const CREDIT_GOALS = ["moreSport", "adjustFactors", "lessScreenTime"];

export const CREDIT_STATS_WINDOW_MS = 7 * 24 * 60 * 60 * 1000;

export const CREDIT_SHARE_WARNING = 0.25;

export const CREDIT_FACTOR_ADJUST_MAX = 1.25;

export const CREDIT_FACTOR_ADJUST_COOLDOWN_MS = 7 * 24 * 60 * 60 * 1000;

export const WIDGET_BASE_SCHEME = "com.richardbendler.sportforinstatime";

export const WIDGET_ALT_SCHEMES = ["exp+sport-for-insta-time"];

export const ANDROID_PACKAGE_NAME = "com.richardbendler.sportforinstatime";

export const FEEDBACK_EMAIL = "richard.programmiert.apps@gmail.com";

export const normalizeWidgetDeepLink = (rawUrl) => {
  if (!rawUrl) {
    return null;
  }
  let normalized = rawUrl.trim();
  if (!normalized) {
    return null;
  }
  WIDGET_ALT_SCHEMES.forEach((scheme) => {
    const prefix = `${scheme}://`;
    if (normalized.startsWith(prefix)) {
      normalized = normalized.replace(prefix, `${WIDGET_BASE_SCHEME}://`);
    }
  });
  return normalized;
};

export const extractWidgetSportIdFromUrl = (rawUrl) => {
  const normalized = normalizeWidgetDeepLink(rawUrl);
  if (!normalized) {
    return null;
  }
  try {
    const parsed = new URL(normalized);
    const pathSegments = (parsed.pathname || "").split("/").filter(Boolean);
    if (pathSegments[0] === "sport" && pathSegments[1]) {
      return pathSegments[1];
    }
    return parsed.searchParams.get("sportId") || parsed.searchParams.get("id");
  } catch (error) {
    console.warn("Invalid widget deep link", rawUrl, error);
    return null;
  }
};

export const USER_FACTOR_OPTIONS = (() => {
  const maxUserFactor = 3000;
  const options = [];
  let value = 1;
  while (value <= maxUserFactor) {
    options.push(Math.round(value));
    const step = Math.max(1, Math.round(Math.pow(value, 0.25)));
    value += step;
  }
  if (options[options.length - 1] !== maxUserFactor) {
    options.push(maxUserFactor);
  }
  return Array.from(new Set(options));
})();

export const DEFAULT_DIFFICULTY = 451;

export const DEFAULT_DIFFICULTY_INDEX = (() => {
  let closestIndex = 0;
  let smallestDistance = Infinity;
  USER_FACTOR_OPTIONS.forEach((option, index) => {
    const distance = Math.abs(option - DEFAULT_DIFFICULTY);
    if (distance < smallestDistance) {
      smallestDistance = distance;
      closestIndex = index;
    }
  });
  return closestIndex;
})();

export const DEFAULT_TIME_RATE = 0.5;

export const DEFAULT_REPS_RATE = 0.5;

export const DAY_MS = 24 * 60 * 60 * 1000;

export const USAGE_SNAPSHOT_INTERVAL_MS = 60 * 1000;

export const USAGE_SNAPSHOT_RETENTION_MS = DAY_MS * 3;

export const INCREMENTAL_TIME_FACTOR_OPTIONS = Array.from(
  { length: 16 },
  (_, index) => Math.round(index * 0.05 * 100) / 100
);

export const DEFAULT_INCREMENTAL_TIME_FACTOR = 0.35;

export const INCREMENTAL_TIME_SCALING_SECONDS = 60;

export const MAX_INCREMENTAL_TIME_FACTOR = 0.75;

export const SICK_MODE_SPORT_ID = "sick_mode";

export const SICK_MODE_SPORT_LABELS = {
  de: "Krankheitsmodus",
  en: "Sick mode",
  es: "Modo enfermedad",
  fr: "Mode maladie",
};

export const SICK_MODE_SPORT_TEMPLATE = {
  id: SICK_MODE_SPORT_ID,
  name: SICK_MODE_SPORT_LABELS.en,
  labels: SICK_MODE_SPORT_LABELS,
  type: "time",
  difficultyLevel: DEFAULT_DIFFICULTY,
  icon: "🤒",
  category: "Health",
  screenSecondsPerUnit: DEFAULT_TIME_RATE,
  nonDeletable: true,
  hidden: true,
  system: true,
};

export const BRAIN_MATH_SPORT_ID = "brain_math";

export const BRAIN_MATH_SPORT_LABELS = {
  de: "Gehirnsport",
  en: "Brain sport",
  es: "Deporte mental",
  fr: "Sport mental",
};

export const BRAIN_MATH_SPORT_TEMPLATE = {
  id: BRAIN_MATH_SPORT_ID,
  name: BRAIN_MATH_SPORT_LABELS.en,
  labels: BRAIN_MATH_SPORT_LABELS,
  type: "time",
  difficultyLevel: DEFAULT_DIFFICULTY,
  icon: "🧠",
  category: "Mind",
  screenSecondsPerUnit: DEFAULT_TIME_RATE,
  nonDeletable: true,
  hidden: true,
  system: true,
};

export const ADMIN_FACTOR_TIME = 0.0025; // "Fix Factor" in UI; global base multiplier for time-based sports

export const ADMIN_FACTOR_REPS = 0.055; // "Fix Factor" in UI; base multiplier for reps-based sports

export const ADMIN_FACTOR_WEIGHTED = 0.0025; // "Fix Factor" in UI; base multiplier for weighted reps entries

export const DEFAULT_WEIGHT_RATE = 0.04;

export const SICK_MODE_MINUTES_MIN = 1;

export const SICK_MODE_MINUTES_MAX = 240;

export let globalCreditPenaltyMultiplier = 1;

export const CREDIT_FACTOR_STRICT_MULTIPLIER = 0.8;

export const setGlobalCreditPenaltyMultiplier = (value) => {
  const numeric = Number(value);
  globalCreditPenaltyMultiplier = Number.isFinite(numeric)
    ? Math.max(0, numeric)
    : 1;
};

export const applyCreditPenaltyMultiplier = (value) => {
  const numeric = Number(value);
  const base = Number.isFinite(numeric) ? numeric : 0;
  return base * globalCreditPenaltyMultiplier;
};

export const WORKOUT_CONTINUE_WINDOW_MS = 30 * 60 * 1000;

export const TUTORIAL_STRONG_HIGHLIGHT = "rgba(249, 115, 22, 0.2)";

export const interpolateTemplate = (template = "", values = {}) =>
  template.replace(/\{\{(\w+)\}\}/g, (_, key) =>
    Object.prototype.hasOwnProperty.call(values, key) ? values[key] : ""
  );

export const getWorkoutEndTime = (session) => {
  if (!session) {
    return null;
  }
  if (typeof session.endTs === "number" && Number.isFinite(session.endTs)) {
    return session.endTs;
  }
  const startTs =
    typeof session.startTs === "number" && Number.isFinite(session.startTs)
      ? session.startTs
      : 0;
  const durationMs =
    typeof session.duration === "number" && Number.isFinite(session.duration)
      ? session.duration * 1000
      : 0;
  return startTs + durationMs;
};

export const isWorkoutRecent = (session) => {
  const endTime = getWorkoutEndTime(session);
  if (typeof endTime !== "number" || !Number.isFinite(endTime)) {
    return false;
  }
  const elapsed = Date.now() - endTime;
  return elapsed >= 0 && elapsed <= WORKOUT_CONTINUE_WINDOW_MS;
};

export const DEFAULT_CATEGORY_NAMES_BY_LANG = {
  de: ["Kraft", "Ausdauer"],
  en: ["Strength", "Endurance"],
  es: ["Fuerza", "Resistencia"],
  fr: ["Force", "Endurance"],
};
