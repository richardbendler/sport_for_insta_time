
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { SafeAreaProvider, useSafeAreaInsets } from "react-native-safe-area-context";
import {
  SafeAreaView,
  View,
  Text,
  Pressable,
  Switch,
  TextInput,
  ScrollView,
  KeyboardAvoidingView,
  Keyboard,
  StyleSheet,
  ActivityIndicator,
  Animated,
  NativeModules,
  Platform,
  PermissionsAndroid,
  Linking,
  AppState,
  BackHandler,
  Alert,
  Modal,
  useWindowDimensions,
  FlatList,
  InteractionManager,
} from "react-native";
const makeStorageFallback = () => {
  const memory = new Map();
  return {
    getItem: async (key) => (memory.has(key) ? memory.get(key) : null),
    setItem: async (key, value) => {
      memory.set(key, value);
      return value;
    },
    removeItem: async (key) => {
      memory.delete(key);
      return null;
    },
    multiRemove: async (keys = []) => {
      keys.forEach((key) => memory.delete(key));
      return null;
    },
  };
};

let AsyncStorage = makeStorageFallback();
try {
  const imported = require("@react-native-async-storage/async-storage");
  AsyncStorage = imported.default || imported;
} catch (error) {
  console.warn(
    "Native AsyncStorage module unavailable, falling back to in-memory storage.",
    error
  );
}
import * as Localization from "expo-localization";
import Voice from "@react-native-voice/voice";
import { I18nextProvider, useTranslation } from "react-i18next";
import i18n from "./i18n";
import { getFunFactsForLanguage } from "./funFacts";
import CameraRepCounter from "./CameraRepCounter";
import {
  DEFAULT_WEEKDAY_LABELS,
  MONTH_LABELS,
  NUMBER_WORDS,
  WEEKDAY_LABELS_BY_LANG,
} from "./locales";
import { isAndroid, isIos } from "./platform";
import iosScreenTime from "./iosScreenTime";
import IosScreenTimePanel from "./iosScreenTime/IosScreenTimePanel";
import { ensureIosNotificationPermission } from "./iosScreenTime/notifications";

const iosScreenTimeEnabled = isIos && !!iosScreenTime?.isSupported();
// On iOS the Screen Time controller provides the screen-time part of the
// Android native module interface.
const InstaControl =
  NativeModules.InstaControl || (iosScreenTimeEnabled ? iosScreenTime : undefined);
const SERVICE_HEARTBEAT_STALE_MS = 20000;
const SERVICE_ERROR_RECENT_MS = 10 * 60 * 1000;
const SERVICE_HEALTH_POLL_MS = 15000;

// Detects the case where the accessibility service looks enabled but the
// countdown overlay can't work (service killed, not ticking, overlay dropped).
const getServiceIssue = (health) => {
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

const SERVICE_ISSUE_TEXT_KEYS = {
  notBound: "label.serviceIssueNotBound",
  stale: "label.serviceIssueStale",
  overlayDetached: "label.serviceIssueOverlay",
  error: "label.serviceIssueError",
};
const STORAGE_KEYS = {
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
  workouts: "@workouts_v1",
  sportColors: "@sport_color_links_v1",
  creditLockMinimums: "@credit_lock_minimums_v1",
  creditFactorRestore: "@credit_factor_restore_v1",
  categories: "@sport_categories_v1",
};


const DEFAULT_SETTINGS = {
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

const SPEECH_LOCALES = {
  de: "de-DE",
  en: "en-US",
  es: "es-ES",
  fr: "fr-FR",
};

const normalizeSpeechLocale = (locale) =>
  typeof locale === "string" ? locale.replace(/_/g, "-") : "";

const DEFAULT_ICON = "⭐";
const CREDIT_ENTRY_PREFIX = "credit_";
const CREDIT_STATS_GROUP_ID = "screen_time_credit";
const CREDIT_ENTRY_ICON = "💳";
const DAILY_FREE_ENTRY_PREFIX = "daily_free_";
const DAILY_FREE_STATS_GROUP_ID = "daily_free";
const DAILY_FREE_ENTRY_ICON = "🎁";
const DAILY_FREE_MINUTES_MAX = 240;
const CREDIT_MINUTES_OPTIONS = [5, 10, 15, 20, 30];
const CREDIT_MAX_PER_DAY_MAX = 10;
const CREDIT_GOALS = ["moreSport", "adjustFactors", "lessScreenTime"];
const CREDIT_STATS_WINDOW_MS = 7 * 24 * 60 * 60 * 1000;
const CREDIT_SHARE_WARNING = 0.25;
const CREDIT_FACTOR_ADJUST_MAX = 1.25;
const CREDIT_FACTOR_ADJUST_COOLDOWN_MS = 7 * 24 * 60 * 60 * 1000;
const WIDGET_BASE_SCHEME = "com.richardbendler.sportforinstatime";
const WIDGET_ALT_SCHEMES = ["exp+sport-for-insta-time"];
const ANDROID_PACKAGE_NAME = "com.richardbendler.sportforinstatime";
const FEEDBACK_EMAIL = "richard.programmiert.apps@gmail.com";

const normalizeWidgetDeepLink = (rawUrl) => {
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

const extractWidgetSportIdFromUrl = (rawUrl) => {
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
const USER_FACTOR_OPTIONS = (() => {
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
const DEFAULT_DIFFICULTY = 451;
const DEFAULT_DIFFICULTY_INDEX = (() => {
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
const DEFAULT_TIME_RATE = 0.5;
const DEFAULT_REPS_RATE = 0.5;
const DAY_MS = 24 * 60 * 60 * 1000;
const USAGE_SNAPSHOT_INTERVAL_MS = 60 * 1000;
const USAGE_SNAPSHOT_RETENTION_MS = DAY_MS * 3;
const INCREMENTAL_TIME_FACTOR_OPTIONS = Array.from(
  { length: 16 },
  (_, index) => Math.round(index * 0.05 * 100) / 100
);
const DEFAULT_INCREMENTAL_TIME_FACTOR = 0.35;
const INCREMENTAL_TIME_SCALING_SECONDS = 60;
const MAX_INCREMENTAL_TIME_FACTOR = 0.75;
const SICK_MODE_SPORT_ID = "sick_mode";
const SICK_MODE_SPORT_LABELS = {
  de: "Krankheitsmodus",
  en: "Sick mode",
  es: "Modo enfermedad",
  fr: "Mode maladie",
};
const SICK_MODE_SPORT_TEMPLATE = {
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
const BRAIN_MATH_SPORT_ID = "brain_math";
const BRAIN_MATH_SPORT_LABELS = {
  de: "Gehirnsport",
  en: "Brain sport",
  es: "Deporte mental",
  fr: "Sport mental",
};
const BRAIN_MATH_SPORT_TEMPLATE = {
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
const ADMIN_FACTOR_TIME = 0.0025; // "Fix Factor" in UI; global base multiplier for time-based sports
const ADMIN_FACTOR_REPS = 0.055; // "Fix Factor" in UI; base multiplier for reps-based sports
const ADMIN_FACTOR_WEIGHTED = 0.0025; // "Fix Factor" in UI; base multiplier for weighted reps entries
const DEFAULT_WEIGHT_RATE = 0.04;
const SICK_MODE_MINUTES_MIN = 1;
const SICK_MODE_MINUTES_MAX = 240;
let globalCreditPenaltyMultiplier = 1;
const CREDIT_FACTOR_STRICT_MULTIPLIER = 0.8;
const setGlobalCreditPenaltyMultiplier = (value) => {
  const numeric = Number(value);
  globalCreditPenaltyMultiplier = Number.isFinite(numeric)
    ? Math.max(0, numeric)
    : 1;
};
const applyCreditPenaltyMultiplier = (value) => {
  const numeric = Number(value);
  const base = Number.isFinite(numeric) ? numeric : 0;
  return base * globalCreditPenaltyMultiplier;
};
const WORKOUT_CONTINUE_WINDOW_MS = 30 * 60 * 1000;
const TUTORIAL_STRONG_HIGHLIGHT = "rgba(249, 115, 22, 0.2)";
const interpolateTemplate = (template = "", values = {}) =>
  template.replace(/\{\{(\w+)\}\}/g, (_, key) =>
    Object.prototype.hasOwnProperty.call(values, key) ? values[key] : ""
  );

const getWorkoutEndTime = (session) => {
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

const isWorkoutRecent = (session) => {
  const endTime = getWorkoutEndTime(session);
  if (typeof endTime !== "number" || !Number.isFinite(endTime)) {
    return false;
  }
  const elapsed = Date.now() - endTime;
  return elapsed >= 0 && elapsed <= WORKOUT_CONTINUE_WINDOW_MS;
};
const PRESET_KEYS = {};
const STANDARD_SPORT_TRANSLATIONS = {
  pushups: {
    de: "Liegestütze",
    en: "Push-Ups",
    es: "Flexiones",
    fr: "Pompes",
  },
  situps: {
    de: "Situps",
    en: "Situps",
    es: "Abdominales",
    fr: "Abdos",
  },
  pullups: {
    de: "Klimmzüge",
    en: "Pull-Ups",
    es: "Dominadas",
    fr: "Tractions",
  },
};

const RAW_STANDARD_SPORTS = [
  {
    id: "jogging",
    labels: {
      de: "Joggen",
      en: "Jogging",
      es: "Trotar",
      fr: "Jogging",
    },
    aliases: ["Laufen", "Dauerlauf", "Running"],
    icon: "??",
    type: "time",
    defaultRateMinutes: 1,
    difficultyLevel: 4,
    category: "Kardio",
    muscleGroups: [
      "Beine (Quadrizeps, Beinbeuger, Waden)",
      "Gesäß",
      "Core",
      "Herz-Kreislauf",
    ],
  },
  {
    id: "treadmill_running",
    labels: {
      de: "Laufband",
      en: "Treadmill Running",
      es: "Cinta de correr",
      fr: "Tapis de course",
    },
    aliases: ["Indoor Laufen"],
    icon: "??",
    type: "time",
    defaultRateMinutes: 1,
    difficultyLevel: 3,
    category: "Kardio",
    muscleGroups: ["Beine", "Gesäß", "Core", "Herz-Kreislauf"],
  },
  {
    id: "treadmill_walking",
    labels: {
      de: "Laufband (Gehen)",
      en: "Walking (Treadmill)",
      es: "Caminar (cinta)",
      fr: "Marche (tapis)",
    },
    aliases: ["Walking", "Power Walking"],
    icon: "??",
    type: "time",
    defaultRateMinutes: 1,
    difficultyLevel: 90,
    useRawDifficulty: true,
    category: "Kardio",
    muscleGroups: ["Beine", "Gesäß", "Core", "Herz-Kreislauf"],
  },
  {
    id: "walking",
    labels: {
      de: "Gehen",
      en: "Walking",
      es: "Caminar",
      fr: "Marche",
    },
    aliases: ["Walk", "Walking", "Gehen", "Spazieren"],
    icon: "🚶",
    type: "time",
    defaultRateMinutes: 1,
    difficultyLevel: 90,
    useRawDifficulty: true,
    category: "Kardio",
    muscleGroups: ["Beine", "Gesäß", "Core", "Herz-Kreislauf"],
  },
  {
    id: "cycling",
    labels: {
      de: "Radfahren",
      en: "Cycling",
      es: "Ciclismo",
      fr: "Cyclisme",
    },
    aliases: [
      "Cycling",
      "Bike",
      "Biking",
      "Radfahren",
      "Radeln",
      "Fahrrad fahren",
      "Fahrradfahren",
      "Radtour",
      "Radrennen",
      "Mountainbiken",
      "MTB",
      "Rennradfahren",
      "Velo",
      "Velofahren",
      "Bicicleta",
      "Ciclismo",
      "Ciclismo de ruta",
      "Bicicleta de carretera",
      "Ciclismo de montaña",
      "Bicicleta de montaña",
      "Outdoor cycling",
      "Outdoor bike",
      "Cyclisme",
      "Vélo",
      "Vélo de route",
      "Vélo tout-terrain",
      "Vélo de montagne",
      "VTT",
    ],
    icon: "??",
    type: "time",
    defaultRateMinutes: 1,
    difficultyLevel: 4,
    category: "Kardio",
    muscleGroups: ["Quadrizeps", "Gesäß", "Waden", "Herz-Kreislauf"],
  },
  {
    id: "stationary_bike",
    labels: {
      de: "Fahrradergometer",
      en: "Stationary Bike",
      es: "Bicicleta estática",
      fr: "Vélo d'appartement",
    },
    aliases: [
      "Stationary Bike",
      "Stationary Bicycle",
      "Indoor cycling",
      "Indoor bike",
      "Indoor bicycle",
      "Spinning",
      "Spinningbike",
      "Spin Bike",
      "Cycling trainer",
      "Bike trainer",
      "Heimtrainer",
      "Fahrradergometer",
      "Ergometer",
      "Radtrainer",
      "Radtraining",
      "Bicicleta estacionaria",
      "Bicicleta estática",
      "Bicicleta fija",
      "Bicicleta de interior",
      "Bicicleta de sala",
      "Bicicleta indoor",
      "Bicicleta spinning",
      "Vélo d'appartement",
      "Vélo stationnaire",
      "Vélo indoor",
    ],
    icon: "??",
    type: "time",
    defaultRateMinutes: 1,
    difficultyLevel: 3,
    category: "Kardio",
    muscleGroups: ["Beine", "Gesäß", "Herz-Kreislauf"],
  },
  {
    id: "elliptical_trainer",
    labels: {
      de: "Crosstrainer",
      en: "Elliptical Trainer",
      es: "Elíptica",
      fr: "Vélo elliptique",
    },
    aliases: ["Ellipsentrainer"],
    icon: "??",
    type: "time",
    defaultRateMinutes: 1,
    difficultyLevel: 4,
    category: "Kardio",
    muscleGroups: ["Beine", "Arme", "Schultern", "Core", "Herz-Kreislauf"],
  },
  {
    id: "rowing_machine",
    labels: {
      de: "Rudergerät",
      en: "Rowing Machine",
      es: "Máquina de remo",
      fr: "Rameur",
    },
    aliases: ["Indoor Rudern", "Ergometer Rudern"],
    icon: "??",
    type: "time",
    defaultRateMinutes: 1,
    difficultyLevel: 5,
    category: "Kardio",
    muscleGroups: [
      "Rücken",
      "Beine",
      "Gesäß",
      "Arme",
      "Core",
      "Herz-Kreislauf",
    ],
  },
  {
    id: "jump_rope",
    labels: {
      de: "Seilspringen",
      en: "Jump Rope",
      es: "Saltar la cuerda",
      fr: "Corde à sauter",
    },
    aliases: ["Jump Rope"],
    icon: "??",
    type: "time",
    defaultRateMinutes: 1,
    difficultyLevel: 4,
    category: "Kardio",
    muscleGroups: ["Waden", "Beine", "Schultern", "Herz-Kreislauf"],
  },
  {
    id: "stair_climber",
    labels: {
      de: "Stairmaster / Treppensteiger",
      en: "Stair Climber",
      es: "Escaladora",
      fr: "Stepper escalier",
    },
    aliases: ["Stepper (Gerät)", "Stair Climber"],
    icon: "??",
    type: "time",
    defaultRateMinutes: 1,
    difficultyLevel: 4,
    category: "Kardio",
    muscleGroups: ["Quadrizeps", "Gesäß", "Waden", "Herz-Kreislauf"],
  },
  {
    id: "chest_press_machine",
    labels: {
      de: "Brustpresse",
      en: "Chest Press",
      es: "Press de pecho",
      fr: "Presse pectorale",
    },
    aliases: ["Chest Press", "Maschinen-Bankdrücken"],
    icon: "???",
    type: "reps",
    weightExercise: true,
    defaultRateMinutes: 1,
    difficultyLevel: 4,
    category: "Geräte & Maschinen",
    muscleGroups: ["Brust", "Trizeps", "Schultern"],
  },
  {
    id: "pec_deck",
    labels: {
      de: "Butterfly",
      en: "Pec Deck / Machine Fly",
      es: "Peck deck / Aperturas en máquina",
      fr: "Pec deck / Écarté à la machine",
    },
    aliases: ["Pec Deck", "Brust-Fly Maschine", "Machine Fly", "Brustfliegen", "Butterfly Maschine", "Butterfly", "Fliegende", "Pec Deck Machine Fly"],
    icon: "???",
    type: "reps",
    weightExercise: true,
    defaultRateMinutes: 1,
    difficultyLevel: 3,
    category: "Geräte & Maschinen",
    muscleGroups: ["Brust", "vordere Schulter"],
  },
  {
    id: "reverse_pec_deck",
    labels: {
      de: "Reverse Butterfly",
      en: "Reverse Pec Deck / Rear Delt Machine",
      es: "Aperturas inversas en máquina",
      fr: "Oiseau inversé machine",
    },
    aliases: ["Rear Delt Machine"],
    icon: "???",
    type: "reps",
    weightExercise: true,
    defaultRateMinutes: 1,
    difficultyLevel: 3,
    category: "Geräte & Maschinen",
    muscleGroups: ["hintere Schulter", "oberer Rücken"],
  },
  {
    id: "leg_extension",
    labels: {
      de: "Beinstrecker",
      en: "Leg Extension",
      es: "Extensión de piernas",
      fr: "Extension des jambes",
    },
    aliases: ["Leg Extension"],
    icon: "??",
    type: "reps",
    weightExercise: true,
    defaultRateMinutes: 1,
    difficultyLevel: 3,
    category: "Geräte & Maschinen",
    muscleGroups: ["Quadrizeps"],
  },
  {
    id: "leg_curl",
    labels: {
      de: "Beinbeuger",
      en: "Leg Curl",
      es: "Curl femoral",
      fr: "Leg curl",
    },
    aliases: ["Leg Curl"],
    icon: "??",
    type: "reps",
    weightExercise: true,
    defaultRateMinutes: 1,
    difficultyLevel: 3,
    category: "Geräte & Maschinen",
    muscleGroups: ["Beinbeuger"],
  },
  {
    id: "ab_crunch_machine",
    labels: {
      de: "Bauchmaschine",
      en: "Ab Crunch Machine",
      es: "Máquina de abdominales",
      fr: "Machine à abdominaux",
    },
    aliases: ["Ab Crunch Machine"],
    icon: "???",
    type: "reps",
    weightExercise: true,
    defaultRateMinutes: 1,
    difficultyLevel: 3,
    category: "Geräte & Maschinen",
    muscleGroups: ["Bauch / Core"],
  },
  {
    id: "back_extension_machine",
    labels: {
      de: "Rückenstrecker-Maschine",
      en: "Back Extension Machine",
      es: "Máquina de extensión lumbar",
      fr: "Machine d'extension lombaire",
    },
    aliases: ["Back Extension Machine", "Rückenstrecker", "Rückenstrecker Maschine", "Hyperextension Maschine", "Rückenstrecken Maschine"],
    icon: "???",
    type: "reps",
    weightExercise: true,
    defaultRateMinutes: 1,
    difficultyLevel: 3,
    category: "Geräte & Maschinen",
    muscleGroups: ["Rückenstrecker", "Gesäß (sekundär)"],
  },
  {
    id: "biceps_curl_machine",
    labels: {
      de: "Bizepsmaschine",
      en: "Biceps Curl Machine",
      es: "Máquina de curl de bíceps",
      fr: "Machine curl biceps",
    },
    aliases: ["Biceps Curl Machine", "Preacher Curl Machine"],
    icon: "???",
    type: "reps",
    weightExercise: true,
    defaultRateMinutes: 1,
    difficultyLevel: 3,
    category: "Geräte & Maschinen",
    muscleGroups: ["Bizeps", "Unterarme (sekundär)"],
  },
  {
    id: "triceps_extension_machine",
    labels: {
      de: "Trizepsmaschine",
      en: "Triceps Extension Machine",
      es: "Máquina de tríceps",
      fr: "Machine triceps",
    },
    aliases: ["Triceps Extension Machine"],
    icon: "???",
    type: "reps",
    weightExercise: true,
    defaultRateMinutes: 1,
    difficultyLevel: 3,
    category: "Geräte & Maschinen",
    muscleGroups: ["Trizeps"],
  },
  {
    id: "cable_machine",
    labels: {
      de: "Kabelzug (Station)",
      en: "Cable Machine",
      es: "Máquina de poleas",
      fr: "Poulie",
    },
    aliases: ["Seilzug", "Cable Machine"],
    icon: "???",
    type: "reps",
    weightExercise: true,
    defaultRateMinutes: 1,
    difficultyLevel: 3,
    category: "Geräte & Maschinen",
    muscleGroups: ["variabel (je nach Übung)"],
  },
  {
    id: "lat_pulldown",
    labels: {
      de: "Latzug",
      en: "Lat Pulldown",
      es: "Jalón al pecho",
      fr: "Tirage vertical",
    },
    aliases: ["Lat Pulldown"],
    icon: "???",
    type: "reps",
    weightExercise: true,
    defaultRateMinutes: 1,
    difficultyLevel: 4,
    category: "Geräte & Maschinen",
    muscleGroups: ["Rücken (Lat)", "Bizeps", "hintere Schulter"],
  },
  {
    id: "seated_row_machine",
    labels: {
      de: "Rudermaschine (sitzend)",
      en: "Seated Row",
      es: "Remo sentado (máquina)",
      fr: "Tirage horizontal (machine)",
    },
    aliases: ["Seated Row Machine"],
    icon: "???",
    type: "reps",
    weightExercise: true,
    defaultRateMinutes: 1,
    difficultyLevel: 4,
    category: "Geräte & Maschinen",
    muscleGroups: ["Rücken", "Bizeps", "hintere Schulter"],
  },
  {
    id: "shoulder_press_machine",
    labels: {
      de: "Schulterpresse (Maschine)",
      en: "Shoulder Press Machine",
      es: "Press de hombros (máquina)",
      fr: "Développé épaules (machine)",
    },
    aliases: ["Machine Shoulder Press"],
    icon: "???",
    type: "reps",
    weightExercise: true,
    defaultRateMinutes: 1,
    difficultyLevel: 4,
    category: "Geräte & Maschinen",
    muscleGroups: ["Schultern", "Trizeps"],
  },
  {
    id: "leg_press",
    labels: {
      de: "Beinpresse",
      en: "Leg Press",
      es: "Prensa de piernas",
      fr: "Presse à cuisses",
    },
    aliases: ["Leg Press"],
    icon: "???",
    type: "reps",
    weightExercise: true,
    defaultRateMinutes: 1,
    difficultyLevel: 5,
    category: "Geräte & Maschinen",
    muscleGroups: ["Quadrizeps", "Gesäß", "Beinbeuger (sekundär)"],
  },
  {
    id: "calf_raise_machine",
    labels: {
      de: "Wadenmaschine",
      en: "Calf Raise Machine",
      es: "Máquina de gemelos",
      fr: "Machine à mollets",
    },
    aliases: ["Calf Raise Machine"],
    icon: "???",
    type: "reps",
    weightExercise: true,
    defaultRateMinutes: 1,
    difficultyLevel: 3,
    category: "Geräte & Maschinen",
    muscleGroups: ["Waden"],
  },
  {
    id: "hip_abductor_adductor_machine",
    labels: {
      de: "Ab-/Adduktorenmaschine",
      en: "Hip Abductor/Adductor Machine",
      es: "Máquina abductores/aductores",
      fr: "Machine abducteurs/adducteurs",
    },
    aliases: ["Hip Abductor/Adductor Machine"],
    icon: "???",
    type: "reps",
    weightExercise: true,
    defaultRateMinutes: 1,
    difficultyLevel: 3,
    category: "Geräte & Maschinen",
    muscleGroups: [
      "Abduktoren (Gesäß/seitliche Hüfte)",
      "Adduktoren (innere Oberschenkel)",
    ],
  },
  {
    id: "biceps_curl",
    labels: {
      de: "Bizepscurls",
      en: "Biceps Curl",
      es: "Curl de bíceps",
      fr: "Curl biceps",
    },
    aliases: ["Curl", "Kurzhantelcurls", "Langhantelcurls"],
    icon: "??",
    type: "reps",
    weightExercise: true,
    defaultRateMinutes: 1,
    difficultyLevel: 3,
    category: "Freihanteln",
    muscleGroups: ["Bizeps", "Unterarme (sekundär)"],
  },
  {
    id: "triceps_extension_overhead",
    labels: {
      de: "Trizepsdrücken (über Kopf / Strecken)",
      en: "Triceps Extension",
      es: "Extensión de tríceps",
      fr: "Extension triceps",
    },
    aliases: ["Triceps Extension", "French Press"],
    icon: "??",
    type: "reps",
    weightExercise: true,
    defaultRateMinutes: 1,
    difficultyLevel: 3,
    category: "Freihanteln",
    muscleGroups: ["Trizeps"],
  },
  {
    id: "lateral_raise",
    labels: {
      de: "Seitheben",
      en: "Lateral Raise",
      es: "Elevaciones laterales",
      fr: "Élévations latérales",
    },
    aliases: ["Lateral Raises", "Seitenheben", "Schulter Seitheben", "Schulterseitenheben", "Seitheben", "Seitliches Schulterheben"],
    icon: "??",
    type: "reps",
    weightExercise: true,
    defaultRateMinutes: 1,
    difficultyLevel: 3,
    category: "Freihanteln",
    muscleGroups: ["seitliche Schulter"],
  },
  {
    id: "barbell_row",
    labels: {
      de: "Rudern (Kurzhantel/Langhantel)",
      en: "Row (Dumbbell/Barbell)",
      es: "Remo (mancuerna/barra)",
      fr: "Rowing (haltère/barre)",
    },
    aliases: ["Row", "Bent-Over Row", "Rudern", "Rudern Hanteln", "Hanteln Rudern", "Bent Over Row", "Barbell Row", "Dumbbell Row"],
    icon: "???",
    type: "reps",
    weightExercise: true,
    defaultRateMinutes: 1,
    difficultyLevel: 5,
    category: "Freihanteln",
    muscleGroups: ["Rücken", "Bizeps", "hintere Schulter"],
  },
  {
    id: "bodyweight_squat",
    labels: {
      de: "Kniebeuge",
      en: "Bodyweight Squat",
      es: "Sentadilla (peso corporal)",
      fr: "Squat (poids du corps)",
    },
    aliases: ["Squat", "Air Squat", "Bodyweight Squat"],
    icon: "???",
    type: "reps",
    defaultRateMinutes: 1,
    difficultyLevel: 4,
    category: "Eigengewicht",
    muscleGroups: ["Quadrizeps", "Gesäß", "Core"],
  },
  {
    id: "squat",
    labels: {
      de: "Kniebeuge mit Gewicht",
      en: "Weighted Squat",
      es: "Sentadilla con peso",
      fr: "Squat avec poids",
    },
    aliases: ["Squat", "Weighted Squat", "Barbell Squat"],
    icon: "???",
    type: "reps",
    weightExercise: true,
    defaultRateMinutes: 1,
    difficultyLevel: 6,
    category: "Freihanteln",
    muscleGroups: ["Quadrizeps", "Gesäß", "Core"],
  },
  {
    id: "deadlift",
    labels: {
      de: "Kreuzheben",
      en: "Deadlift",
      es: "Peso muerto",
      fr: "Soulevé de terre",
    },
    aliases: ["Deadlift"],
    icon: "???",
    type: "reps",
    weightExercise: true,
    defaultRateMinutes: 1,
    difficultyLevel: 6,
    category: "Freihanteln",
    muscleGroups: ["Rückenstrecker", "Gesäß", "Beinbeuger", "Core"],
  },
  {
    id: "bench_press",
    labels: {
      de: "Bankdrücken",
      en: "Bench Press",
      es: "Press de banca",
      fr: "Développé couché",
    },
    aliases: ["Bench Press", "Brustpresse"],
    icon: "???",
    type: "reps",
    weightExercise: true,
    defaultRateMinutes: 1,
    difficultyLevel: 5,
    category: "Freihanteln",
    muscleGroups: ["Brust", "Trizeps", "Schultern"],
  },
  {
    id: "overhead_press",
    labels: {
      de: "Schulterdrücken",
      en: "Overhead Press",
      es: "Press militar",
      fr: "Développé militaire",
    },
    aliases: ["Overhead Press", "Military Press"],
    icon: "???",
    type: "reps",
    weightExercise: true,
    defaultRateMinutes: 1,
    difficultyLevel: 5,
    category: "Freihanteln",
    muscleGroups: ["Schultern", "Trizeps", "Core"],
  },
  {
    id: "pushups",
    labels: {
      de: "Liegestütze",
      en: "Push-Ups",
      es: "Flexiones",
      fr: "Pompes",
    },
    aliases: ["Push-Ups"],
    icon: "??",
    type: "reps",
    defaultRateMinutes: 1,
    difficultyLevel: 4,
    category: "Eigengewicht",
    muscleGroups: ["Brust", "Schultern", "Trizeps", "Core"],
  },
  {
    id: "situps",
    labels: {
      de: "Situps",
      en: "Situps",
      es: "Abdominales",
      fr: "Abdos",
    },
    aliases: ["Sit-Ups", "Sit Ups", "Sit-Up", "Situp", "Crunches", "Bauchpresse", "Crunch", "Bauchmuskeltraining"],
    icon: "??",
    type: "reps",
    defaultRateMinutes: 1,
    difficultyLevel: 3,
    category: "Eigengewicht",
    muscleGroups: ["Core", "Hüftbeuger"],
  },
  {
    id: "pullups",
    labels: {
      de: "Klimmzüge",
      en: "Pull-Ups",
      es: "Dominadas",
      fr: "Tractions",
    },
    aliases: ["Pull-Ups", "Chin-Ups", "Klimmzüge", "Pull Up", "Pullup", "Chinup", "Chin Up"],
    icon: "???",
    type: "reps",
    defaultRateMinutes: 1,
    difficultyLevel: 5,
    category: "Eigengewicht",
    muscleGroups: ["Rücken", "Bizeps", "Schultern"],
  },
  {
    id: "dips",
    labels: {
      de: "Dips",
      en: "Dips",
      es: "Fondos",
      fr: "Dips",
    },
    aliases: ["Trizeps-Dips", "Trizeps Dips", "Tricep Dips", "Triceps Dips", "Bench Dips"],
    icon: "???",
    type: "reps",
    defaultRateMinutes: 1,
    difficultyLevel: 5,
    category: "Eigengewicht",
    muscleGroups: ["Trizeps", "Brust", "Schultern"],
  },
  {
    id: "plank",
    labels: {
      de: "Plank",
      en: "Plank",
      es: "Plancha",
      fr: "Gainage",
    },
    aliases: ["Unterarmstütz"],
    icon: "??",
    type: "time",
    defaultRateMinutes: 1,
    incrementalTimeEnabled: true,
    incrementalTimeFactor: DEFAULT_INCREMENTAL_TIME_FACTOR,
    difficultyLevel: 3,
    category: "Eigengewicht",
    muscleGroups: ["Core", "Rückenstrecker"],
  },
  {
    id: "hyperextensions",
    labels: {
      de: "Hyperextensions (ohne Maschine möglich)",
      en: "Back Extensions",
      es: "Extensiones lumbares",
      fr: "Extensions lombaires",
    },
    aliases: ["Rückenstrecken", "Back Extensions"],
    icon: "??",
    type: "reps",
    defaultRateMinutes: 1,
    difficultyLevel: 3,
    category: "Eigengewicht",
    muscleGroups: ["Rückenstrecker", "Gesäß", "Beinbeuger (sekundär)"],
  },
  {
    id: "hanging_leg_raises",
    labels: {
      de: "Hanging Leg Raises",
      en: "Hanging Leg Raises",
      es: "Elevaciones de piernas colgado",
      fr: "Relevés de jambes suspendu",
    },
    aliases: ["Beinheben hängend"],
    icon: "??",
    type: "reps",
    defaultRateMinutes: 1,
    difficultyLevel: 4,
    category: "Eigengewicht",
    muscleGroups: ["Core", "Hüftbeuger"],
  },
  {
    id: "swimming",
    labels: {
      de: "Schwimmen",
      en: "Swimming",
      es: "Natación",
      fr: "Natation",
    },
    icon: "??",
    type: "time",
    defaultRateMinutes: 1,
    difficultyLevel: 5,
    category: "Weitere Sportarten",
    muscleGroups: ["Ganzkörper", "Herz-Kreislauf"],
  },
  {
    id: "yoga",
    labels: {
      de: "Yoga",
      en: "Yoga",
      es: "Yoga",
      fr: "Yoga",
    },
    icon: "??",
    type: "time",
    defaultRateMinutes: 1,
    difficultyLevel: 3,
    category: "Weitere Sportarten",
    muscleGroups: ["Core", "Beweglichkeit", "Stabilisierung"],
  },
  {
    id: "pilates",
    labels: {
      de: "Pilates",
      en: "Pilates",
      es: "Pilates",
      fr: "Pilates",
    },
    icon: "??",
    type: "time",
    defaultRateMinutes: 1,
    difficultyLevel: 4,
    category: "Weitere Sportarten",
    muscleGroups: ["Core", "Rücken", "Hüfte"],
  },
  {
    id: "hiit",
    labels: {
      de: "HIIT",
      en: "HIIT",
      es: "Entrenamiento HIIT",
      fr: "HIIT",
    },
    aliases: ["Intervalltraining"],
    icon: "?",
    type: "time",
    defaultRateMinutes: 1,
    difficultyLevel: 6,
    category: "Weitere Sportarten",
    muscleGroups: ["Ganzkörper", "Herz-Kreislauf"],
  },
  {
    id: "hiking",
    labels: {
      de: "Wandern",
      en: "Hiking",
      es: "Senderismo",
      fr: "Randonnée",
    },
    icon: "??",
    type: "time",
    defaultRateMinutes: 1,
    difficultyLevel: 4,
    category: "Weitere Sportarten",
    muscleGroups: ["Beine", "Gesäß", "Herz-Kreislauf"],
  },
  {
    id: "incline_bench_press",
    labels: {
      de: "Schrägbankdrücken",
      en: "Incline Bench Press",
      es: "Press de banca inclinado",
      fr: "Développé incliné",
    },
    aliases: ["Incline Press", "Schrägbank", "Schrägbankdrücken", "Incline Bankdrücken", "Upper Chest Press"],
    icon: "???",
    type: "reps",
    weightExercise: true,
    defaultRateMinutes: 1,
    difficultyLevel: 5,
    category: "Freihanteln",
    muscleGroups: ["obere Brust", "Schultern", "Trizeps"],
  },
  {
    id: "rear_delt_fly",
    labels: {
      de: "Seitenheben gebeugt",
      en: "Rear Delt Fly",
      es: "Pájaro / Elevaciones posteriores",
      fr: "Oiseau / Écarté arrière",
    },
    aliases: ["Seitenheben gebeugt", "Bent-over Lateral Raise", "Rear Delt Raise", "Hintere Schulter Seitheben", "Reverse Fly", "Reverse Dumbbell Fly", "Hinteres Seitheben", "Hintere Schulter"],
    icon: "??",
    type: "reps",
    weightExercise: true,
    defaultRateMinutes: 1,
    difficultyLevel: 3,
    category: "Freihanteln",
    muscleGroups: ["hintere Schulter", "oberer Rücken"],
  },
  {
    id: "inverted_row",
    labels: {
      de: "Reverse Pullup",
      en: "Inverted Row",
      es: "Remo invertido",
      fr: "Tirage horizontal",
    },
    aliases: ["Reverse Pullup", "Reverse Pull-Up", "Australian Pull-Up", "Inverted Row", "Horizontal Pull-Up", "Body Row", "Unterstützter Klimmzug"],
    icon: "???",
    type: "reps",
    defaultRateMinutes: 1,
    difficultyLevel: 4,
    category: "Eigengewicht",
    muscleGroups: ["Rücken", "Bizeps", "hintere Schulter"],
  },
  {
    id: "bouldering",
    labels: {
      de: "Bouldern",
      en: "Bouldering",
      es: "Escalada de bloques",
      fr: "Bloc / Escalade bloc",
    },
    aliases: ["Bouldering", "Klettern", "Indoor Klettern", "Kletterhalle", "Rock Climbing", "Klettern (Indoor)"],
    icon: "??",
    type: "time",
    defaultRateMinutes: 1,
    difficultyLevel: 6,
    category: "Weitere Sportarten",
    muscleGroups: ["Unterarme", "Rücken", "Schultern", "Core", "Beine"],
  },
  {
    id: "dead_hang",
    labels: {
      de: "Aktives Hängen",
      en: "Active / Dead Hang",
      es: "Colgado activo",
      fr: "Suspension active",
    },
    aliases: ["Aktives Hängen", "Dead Hang", "Passives Hängen", "Hängen", "Bar Hang", "Hängetraining", "Active Hang", "Scapular Hang"],
    icon: "??",
    type: "time",
    defaultRateMinutes: 1,
    incrementalTimeEnabled: true,
    incrementalTimeFactor: 0.5,
    difficultyLevel: 4,
    category: "Eigengewicht",
    muscleGroups: ["Unterarme", "Schultern", "Rücken (Lat)", "Core"],
  },
  {
    id: "physiotherapy",
    labels: {
      de: "Physiotherapie",
      en: "Physiotherapy",
      es: "Fisioterapia",
      fr: "Kinésithérapie",
    },
    aliases: ["Physio", "Physiotherapie", "Rehab", "Rehabilitation", "PT", "Physical Therapy", "Krankengymnastik"],
    icon: "??",
    type: "time",
    defaultRateMinutes: 1,
    difficultyLevel: 100,
    useRawDifficulty: true,
    category: "Weitere Sportarten",
    muscleGroups: ["variabel"],
  },
  {
    id: "plank_shoulder_taps",
    labels: {
      de: "Plank Shoulder Taps",
      en: "Plank Shoulder Taps",
      es: "Plancha con toques de hombro",
      fr: "Gainage avec touches d'épaule",
    },
    aliases: ["Shoulder Taps", "Schulter Taps", "Schulter-Taps im Plank", "Plank Taps", "Shoulder Tap Plank"],
    icon: "??",
    type: "reps",
    defaultRateMinutes: 1,
    difficultyLevel: 4,
    category: "Eigengewicht",
    muscleGroups: ["Core", "Schultern", "Stabilisierung"],
  },
  {
    id: "side_plank",
    labels: {
      de: "Seitstütz",
      en: "Side Plank",
      es: "Plancha lateral",
      fr: "Gainage latéral",
    },
    aliases: ["Side Plank", "Seitlicher Plank", "Seitstütz", "Lateral Plank", "Seitplank"],
    icon: "??",
    type: "time",
    defaultRateMinutes: 1,
    incrementalTimeEnabled: true,
    incrementalTimeFactor: 0.5,
    difficultyLevel: 4,
    category: "Eigengewicht",
    muscleGroups: ["seitlicher Core", "Hüfte", "Schultern"],
  },
  {
    id: "sick_day",
    labels: {
      de: "Krank sein",
      en: "Sick Day",
      es: "Día de enfermedad",
      fr: "Journée maladie",
    },
    aliases: ["Krank", "Krank zu Hause", "Krankheit", "Illness", "Sick", "Erkrankt", "Zu Hause krank"],
    icon: "??",
    type: "time",
    defaultRateMinutes: 1,
    difficultyLevel: 100,
    useRawDifficulty: true,
    category: "Weitere Sportarten",
    muscleGroups: [],
  },
];



const TEMPLATE_ICON_KEYWORDS = [
  {
    icon: "🏋️",
    keywords: [
      "bench",
      "press",
      "squat",
      "deadlift",
      "row",
      "curl",
      "dip",
      "fly",
      "extension",
      "shrug",
      "tricep",
      "bicep",
      "good morning",
      "pressdown",
      "kickback",
      "pull",
    ],
  },
  {
    icon: "🤸",
    keywords: [
      "push-up",
      "push up",
      "jump",
      "burpee",
      "clap",
      "pike",
      "planche",
      "force",
      "plyo",
      "skater",
      "bear",
      "crab",
      "craw",
      "wheel",
    ],
  },
  {
    icon: "🏃",
    keywords: [
      "run",
      "sprint",
      "jog",
      "hill",
      "treadmill",
      "cycling",
      "bike",
      "row",
      "assault",
      "climb",
      "stair",
      "rope",
      "agility",
      "shuttle",
      "cone",
      "interval",
      "sled",
    ],
  },
  {
    icon: "🧘",
    keywords: [
      "plank",
      "yoga",
      "pilates",
      "stretch",
      "pose",
      "thread",
      "boat",
      "sun",
      "cat",
      "cow",
      "hollow",
      "dragon",
    ],
  },
  {
    icon: "🚴",
    keywords: ["cycle", "bike", "stationary", "assault", "spin"],
  },
  {
    icon: "⚡",
    keywords: ["agility", "speed", "explosive", "power"],
  },
  {
    icon: "🏊",
    keywords: ["swim", "water", "stroke"],
  },
  {
    icon: "🥊",
    keywords: ["battle rope", "boxing", "punch", "slug", "slam"],
  },
];

const isPlaceholderIcon = (icon) =>
  !icon || icon.includes("?") || icon === DEFAULT_ICON;

const deriveTemplateIcon = (entry) => {
  if (!isPlaceholderIcon(entry.icon)) {
    return entry.icon;
  }
  const candidate = (entry.labels?.en || entry.id || "")
    .toLowerCase()
    .replace(/\s+/g, " ");
  for (const { icon, keywords } of TEMPLATE_ICON_KEYWORDS) {
    if (keywords.some((keyword) => candidate.includes(keyword))) {
      return icon;
    }
  }
  return DEFAULT_ICON;
};

const mergeTranslatedLabels = (entry) => {
  const translations = STANDARD_SPORT_TRANSLATIONS[entry.id] || {};
  return {
    ...entry.labels,
    ...translations,
  };
};

const LEGACY_DIFFICULTY_MIN = 1;
const LEGACY_DIFFICULTY_MAX = 10;
const LEGACY_DIFFICULTY_MIN_SCALE = 400;
const LEGACY_DIFFICULTY_MAX_SCALE = 600;

const mapLegacyDifficultyToNewScale = (value) => {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) {
    return DEFAULT_DIFFICULTY;
  }
  const clamped = Math.max(
    LEGACY_DIFFICULTY_MIN,
    Math.min(LEGACY_DIFFICULTY_MAX, parsed)
  );
  if (LEGACY_DIFFICULTY_MAX === LEGACY_DIFFICULTY_MIN) {
    return LEGACY_DIFFICULTY_MIN_SCALE;
  }
  const ratio =
    (clamped - LEGACY_DIFFICULTY_MIN) /
    (LEGACY_DIFFICULTY_MAX - LEGACY_DIFFICULTY_MIN);
  const scaled =
    LEGACY_DIFFICULTY_MIN_SCALE +
    ratio * (LEGACY_DIFFICULTY_MAX_SCALE - LEGACY_DIFFICULTY_MIN_SCALE);
  return Math.round(scaled);
};

const normalizeAliasList = (aliases) => {
  const seen = new Set();
  const normalized = [];
  const addAlias = (value) => {
    if (!value || typeof value !== "string") {
      return;
    }
    const trimmed = value.trim();
    if (!trimmed || seen.has(trimmed)) {
      return;
    }
    seen.add(trimmed);
    normalized.push(trimmed);
  };
  (Array.isArray(aliases) ? aliases : []).forEach(addAlias);
  return normalized;
};

const SPORT_ID_MIGRATIONS = {
  running_outdoor: "jogging",
};

const LEGACY_JOGGING_NAMES = new Set([
  "Jogging / Running",
  "Jogging",
  "Running",
  "Joggen",
  "Trotar / Correr",
  "Correr",
  "Jogging / Course à pied",
  "Course à pied",
]);

const migrateSportsList = (sportsList = []) => {
  let changed = false;
  const byId = new Map();
  const migrated = [];

  sportsList.forEach((sport) => {
    if (!sport || !sport.id) {
      return;
    }
    const mappedId = SPORT_ID_MIGRATIONS[sport.id] || sport.id;
    let next = mappedId === sport.id ? { ...sport } : { ...sport, id: mappedId };
    if (mappedId !== sport.id) {
      changed = true;
    }

    if (mappedId === "jogging") {
      const name = typeof next.name === "string" ? next.name.trim() : "";
      if (name && LEGACY_JOGGING_NAMES.has(name) && name !== "Jogging") {
        next = { ...next, name: "Jogging" };
        changed = true;
      }
      const aliases = normalizeAliasList(next.aliases || []);
      if (!aliases.includes("Running")) {
        aliases.push("Running");
        next = { ...next, aliases };
        changed = true;
      } else if (aliases.length !== (next.aliases || []).length) {
        next = { ...next, aliases };
        changed = true;
      }
    }

    if (byId.has(mappedId)) {
      const existing = byId.get(mappedId);
      const mergedAliases = normalizeAliasList([
        ...(existing.aliases || []),
        ...(next.aliases || []),
      ]);
      if (mergedAliases.length !== (existing.aliases || []).length) {
        existing.aliases = mergedAliases;
        changed = true;
      }
      if (!existing.name && next.name) {
        existing.name = next.name;
        changed = true;
      }
      return;
    }

    byId.set(mappedId, next);
    migrated.push(next);
  });

  return { list: migrated, changed };
};

const buildStandardSportAliases = (sport) => {
  const combined = [];
  if (Array.isArray(sport.aliases)) {
    combined.push(...sport.aliases);
  }
  Object.values(sport.labels || {}).forEach((label) => combined.push(label));
  if (typeof sport.name === "string") {
    combined.push(sport.name);
  }
  if (typeof sport.id === "string") {
    combined.push(sport.id.replace(/_/g, " "));
  }
  return normalizeAliasList(combined);
};

const STANDARD_SPORTS = RAW_STANDARD_SPORTS.map((sport) => {
  const labels = mergeTranslatedLabels(sport);
  const rawDifficulty = Number(sport.difficultyLevel);
  return {
    ...sport,
    difficultyLevel: sport.useRawDifficulty
      ? Number.isFinite(rawDifficulty)
        ? rawDifficulty
        : DEFAULT_DIFFICULTY
      : mapLegacyDifficultyToNewScale(sport.difficultyLevel),
    icon: deriveTemplateIcon(sport),
    labels,
    aliases: buildStandardSportAliases({ ...sport, labels }),
  };
});
const STANDARD_SPORT_IDS = new Set(STANDARD_SPORTS.map((sport) => sport.id));
const getStandardSportLabel = (entry, language) =>
  entry.labels?.[language] || entry.labels?.en || entry.id;
const STANDARD_SPORT_BY_ID = new Map(
  STANDARD_SPORTS.map((sport) => [sport.id, sport])
);

// Maps every standard sport to the default category bucket ("strength" ->
// Kraft, "endurance" -> Ausdauer) it should be auto-assigned to.
const STANDARD_SPORT_TRAINING_TYPE = {
  jogging: "endurance",
  treadmill_running: "endurance",
  treadmill_walking: "endurance",
  walking: "endurance",
  cycling: "endurance",
  stationary_bike: "endurance",
  elliptical_trainer: "endurance",
  rowing_machine: "endurance",
  jump_rope: "endurance",
  stair_climber: "endurance",
  chest_press_machine: "strength",
  pec_deck: "strength",
  reverse_pec_deck: "strength",
  leg_extension: "strength",
  leg_curl: "strength",
  ab_crunch_machine: "strength",
  back_extension_machine: "strength",
  biceps_curl_machine: "strength",
  triceps_extension_machine: "strength",
  cable_machine: "strength",
  lat_pulldown: "strength",
  seated_row_machine: "strength",
  shoulder_press_machine: "strength",
  leg_press: "strength",
  calf_raise_machine: "strength",
  hip_abductor_adductor_machine: "strength",
  biceps_curl: "strength",
  triceps_extension_overhead: "strength",
  lateral_raise: "strength",
  barbell_row: "strength",
  bodyweight_squat: "strength",
  squat: "strength",
  deadlift: "strength",
  bench_press: "strength",
  overhead_press: "strength",
  pushups: "strength",
  situps: "strength",
  pullups: "strength",
  dips: "strength",
  plank: "strength",
  hyperextensions: "strength",
  hanging_leg_raises: "strength",
  swimming: "endurance",
  yoga: "endurance",
  pilates: "strength",
  hiit: "endurance",
  hiking: "endurance",
  incline_bench_press: "strength",
  rear_delt_fly: "strength",
  inverted_row: "strength",
  bouldering: "strength",
  dead_hang: "strength",
  physiotherapy: "endurance",
  plank_shoulder_taps: "strength",
  side_plank: "strength",
  sick_day: "endurance",
};

const trainingTypeForSport = (sport) => {
  const template = resolveStandardSportTemplate(sport);
  if (!template) {
    return null;
  }
  return STANDARD_SPORT_TRAINING_TYPE[template.id] || null;
};

// Matches a category's (possibly renamed-by-language) name against the known
// default "Kraft"/"Ausdauer" style names across all supported languages, so
// standard sports can be auto-filed even if the category was seeded in a
// different app language than the one currently active.
let defaultCategoryKindByNameCache = null;
const getDefaultCategoryKindByName = () => {
  if (!defaultCategoryKindByNameCache) {
    defaultCategoryKindByNameCache = new Map();
    Object.values(DEFAULT_CATEGORY_NAMES_BY_LANG).forEach(
      ([strengthName, enduranceName]) => {
        defaultCategoryKindByNameCache.set(
          strengthName.toLowerCase(),
          "strength"
        );
        defaultCategoryKindByNameCache.set(
          enduranceName.toLowerCase(),
          "endurance"
        );
      }
    );
  }
  return defaultCategoryKindByNameCache;
};

const findDefaultCategoryIdForKind = (categoriesList, kind) => {
  const kindByName = getDefaultCategoryKindByName();
  const match = (categoriesList || []).find((category) => {
    const name = String(category?.name || "").trim().toLowerCase();
    return kindByName.get(name) === kind;
  });
  return match ? match.id : null;
};

const assignDefaultCategoriesToSports = (sportsList, categoriesList) => {
  let changed = false;
  const list = (sportsList || []).map((sport) => {
    if (!sport || isSystemSportId(sport.id)) {
      return sport;
    }
    const hasValidCategory =
      sport.categoryId &&
      (categoriesList || []).some(
        (category) => category.id === sport.categoryId
      );
    if (hasValidCategory) {
      return sport;
    }
    const kind = trainingTypeForSport(sport);
    if (!kind) {
      return sport;
    }
    const categoryId = findDefaultCategoryIdForKind(categoriesList, kind);
    if (!categoryId || categoryId === sport.categoryId) {
      return sport;
    }
    changed = true;
    return { ...sport, categoryId };
  });
  return { list: changed ? list : sportsList, changed };
};

const normalizeTextForSearch = (value) =>
  String(value || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();

const stripNonAlphanumeric = (value) => value.replace(/[^a-z0-9]+/g, "");

const levenshteinDistance = (a, b) => {
  if (a === b) {
    return 0;
  }
  let previous = Array.from({ length: b.length + 1 }, (_, index) => index);
  for (let i = 1; i <= a.length; i += 1) {
    const current = [i];
    for (let j = 1; j <= b.length; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      current[j] = Math.min(
        previous[j] + 1,
        current[j - 1] + 1,
        previous[j - 1] + cost
      );
    }
    previous = current;
  }
  return previous[b.length];
};

const areSportNamesSimilar = (first, second) => {
  const a = stripNonAlphanumeric(normalizeTextForSearch(first));
  const b = stripNonAlphanumeric(normalizeTextForSearch(second));
  if (!a || !b) {
    return false;
  }
  if (a === b) {
    return true;
  }
  const shorter = a.length <= b.length ? a : b;
  const longer = a.length <= b.length ? b : a;
  if (shorter.length >= 4 && longer.includes(shorter)) {
    return true;
  }
  const allowedDistance = shorter.length >= 8 ? 2 : shorter.length >= 4 ? 1 : 0;
  return (
    allowedDistance > 0 &&
    Math.abs(a.length - b.length) <= allowedDistance &&
    levenshteinDistance(a, b) <= allowedDistance
  );
};

const STANDARD_SPORT_LABEL_MAP = (() => {
  const map = new Map();
  STANDARD_SPORTS.forEach((sport) => {
    const add = (text) => {
      if (!text || typeof text !== "string") return;
      const key = normalizeTextForSearch(text);
      if (key && !map.has(key)) {
        map.set(key, sport.id);
      }
    };
    Object.values(sport.labels || {}).forEach(add);
    (sport.aliases || []).forEach(add);
  });
  return map;
})();

const splitSearchTokens = (value) =>
  (value || "").split(/\s+/).filter((token) => token.length > 0);

const getLabelRoot = (label) => {
  if (!label || typeof label !== "string") {
    return "";
  }
  const tokens = label
    .split(/[\s-]+/)
    .map((token) => token.trim())
    .filter((token) => token.length > 0);
  return tokens[0] || "";
};

const getLabelCandidates = (entry, language = "en") => {
  const labels = entry.labels || {};
  const seen = new Set();
  const candidates = [];
  const addLabel = (text) => {
    if (!text || typeof text !== "string") {
      return;
    }
    const trimmed = text.trim();
    if (!trimmed || seen.has(trimmed)) {
      return;
    }
    seen.add(trimmed);
    candidates.push(trimmed);
  };
  const addAliases = (list) => {
    if (!Array.isArray(list)) {
      return;
    }
    list.forEach(addLabel);
  };
  addLabel(labels?.[language]);
  addLabel(labels?.en);
  Object.values(labels || {}).forEach(addLabel);
  addAliases(entry.aliases);
  addLabel(entry.name);
  addLabel(entry.id);
  const stdSportId =
    typeof entry.standardSportId === "string" && entry.standardSportId
      ? entry.standardSportId
      : typeof entry.id === "string" && STANDARD_SPORT_BY_ID.has(entry.id)
      ? entry.id
      : null;
  if (stdSportId) {
    const stdSport = STANDARD_SPORT_BY_ID.get(stdSportId);
    if (stdSport) {
      const stdLabels = stdSport.labels || {};
      addLabel(stdLabels?.[language]);
      addLabel(stdLabels?.en);
      Object.values(stdLabels).forEach(addLabel);
      addAliases(stdSport.aliases);
    }
  }
  return candidates;
};

const matchLabelScore = (
  normalizedLabel,
  compactLabel,
  searchLower,
  searchCompact
) => {
  if (!searchLower && !searchCompact) {
    return { score: 0, index: 0, candidate: normalizedLabel };
  }
  if (searchLower) {
    if (normalizedLabel.startsWith(searchLower)) {
      return { score: 0, index: 0, candidate: normalizedLabel };
    }
    const normalizedIndex = normalizedLabel.indexOf(searchLower);
    if (normalizedIndex !== -1) {
      return {
        score: 2,
        index: normalizedIndex,
        candidate: normalizedLabel,
      };
    }
  }
  if (searchCompact) {
    if (compactLabel.startsWith(searchCompact)) {
      return { score: 1, index: 0, candidate: normalizedLabel };
    }
    const compactIndex = compactLabel.indexOf(searchCompact);
    if (compactIndex !== -1) {
      return {
        score: 3,
        index: compactIndex,
        candidate: normalizedLabel,
      };
    }
  }
  return null;
};

const getSportMatchScore = (
  entry,
  searchLower,
  searchCompact,
  language = "en"
) => {
  const candidates = getLabelCandidates(entry, language);
  let bestMatch = null;
  for (const candidate of candidates) {
    const normalizedLabel = normalizeTextForSearch(candidate);
    const compactLabel = stripNonAlphanumeric(normalizedLabel);
    const match = matchLabelScore(
      normalizedLabel,
      compactLabel,
      searchLower,
      searchCompact
    );
    if (match === null) {
      continue;
    }
    if (
      !bestMatch ||
      match.score < bestMatch.score ||
      (match.score === bestMatch.score && match.index < bestMatch.index)
    ) {
      bestMatch = match;
      if (match.score === 0 && match.index === 0) {
        break;
      }
    }
  }
  return bestMatch;
};

const scoreAndSortSportsBySearch = (sportsList, searchLower, language = "en") => {
  if (!searchLower) {
    return sportsList;
  }
  const searchCompact = stripNonAlphanumeric(searchLower);
  const scored = sportsList
    .map((sport) => ({
      sport,
      match: getSportMatchScore(sport, searchLower, searchCompact, language),
    }))
    .filter((item) => item.match)
    .sort((a, b) => {
      const scoreDiff = a.match.score - b.match.score;
      if (scoreDiff !== 0) {
        return scoreDiff;
      }
      const indexDiff = a.match.index - b.match.index;
      if (indexDiff !== 0) {
        return indexDiff;
      }
      const distanceA =
        Math.abs((a.match.candidate?.length || 0) - searchLower.length);
      const distanceB =
        Math.abs((b.match.candidate?.length || 0) - searchLower.length);
      if (distanceA !== distanceB) {
        return distanceA - distanceB;
      }
      const nameA = String(a.sport.name || a.sport.id || "");
      const nameB = String(b.sport.name || b.sport.id || "");
      return nameA.localeCompare(nameB);
    })
    .map(({ sport }) => sport);
  return scored;
};

const createDefaultPresetSports = () => [];

const PRESET_IDS_TO_REMOVE = new Set(["pullups", "pushups_alt"]);

const pruneNonPushupPresets = (sportsList) =>
  sportsList.filter((sport) => !PRESET_IDS_TO_REMOVE.has(sport.id));

const ensurePushupPreset = (sportsList) => {
  if (sportsList.some((sport) => sport.id === "pushups")) {
    return sportsList;
  }
  const pushupPreset = createDefaultPresetSports().find(
    (sport) => sport.id === "pushups"
  );
  return pushupPreset ? [pushupPreset, ...sportsList] : sportsList;
};

const ensureSickSport = (sportsList) => {
  let nextSports = sportsList;
  if (!nextSports.some((sport) => sport.id === SICK_MODE_SPORT_ID)) {
    nextSports = [...nextSports, { ...SICK_MODE_SPORT_TEMPLATE }];
  }
  if (!nextSports.some((sport) => sport.id === BRAIN_MATH_SPORT_ID)) {
    nextSports = [...nextSports, { ...BRAIN_MATH_SPORT_TEMPLATE }];
  }
  return nextSports;
};

const isSystemSportId = (sportId) =>
  sportId === SICK_MODE_SPORT_ID || sportId === BRAIN_MATH_SPORT_ID;
const isSystemSport = (sport) => !!sport && isSystemSportId(sport.id);

const COLORS = {
  ink: "#0b1020",
  amber: "#f2a516",
  ember: "#ef4444",
  olive: "#22c55e",
  teal: "#14b8a6",
  tealDark: "rgba(20, 184, 166, 0.45)",
  background: "#0e1626",
  surface: "#1e2a44",
  card: "#18233a",
  cardSolid: "#18233a",
  cardAlt: "rgba(148, 163, 184, 0.18)",
  cardDark: "rgba(2, 6, 23, 0.9)",
  sportCard: "#18233a",
  line: "#26324c",
  onAccent: "#1a1406",
  overlay: "rgba(3, 7, 18, 0.94)",
  modalSurface: "rgba(15, 23, 42, 0.96)",
  menuSurface: "rgba(30, 41, 59, 0.95)",
  text: "#f3f1ea",
  muted: "#a7b0c0",
  accent: "#f2a516",
  accentDark: "rgba(245, 158, 11, 0.85)",
  success: "rgba(34, 197, 94, 0.9)",
  warning: "rgba(245, 158, 11, 0.9)",
  danger: "rgba(239, 68, 68, 0.9)",
  white: "#f8fafc",
};

const SPORT_COLOR_POOL = [
  "#f97316",
  "#fb923c",
  "#f59e0b",
  "#eab308",
  "#84cc16",
  "#22c55e",
  "#10b981",
  "#14b8a6",
  "#06b6d4",
  "#0ea5e9",
  "#38bdf8",
  "#60a5fa",
  "#6366f1",
  "#8b5cf6",
  "#a855f7",
  "#d946ef",
  "#ec4899",
  "#f472b6",
  "#f43f5e",
  "#ef4444",
];

const ensureSportColorLinks = (sportsList = [], existing = {}) => {
  const safeExisting =
    existing && typeof existing === "object" ? existing : {};
  const next = {};
  let changed = false;
  const validIds = new Set(sportsList.map((sport) => sport.id));

  sportsList.forEach((sport) => {
    const current = safeExisting[sport.id];
    const isValid =
      Number.isInteger(current) &&
      current >= 0 &&
      current < SPORT_COLOR_POOL.length;
    const colorId = isValid
      ? current
      : Math.floor(Math.random() * SPORT_COLOR_POOL.length);
    if (!isValid) {
      changed = true;
    }
    next[sport.id] = colorId;
  });

  if (!changed) {
    Object.keys(safeExisting).forEach((sportId) => {
      if (!validIds.has(sportId)) {
        changed = true;
      }
    });
  }

  return { map: next, changed };
};

const addWordBreaks = (label = "") =>
  String(label)
    .split(" ")
    .map((word) =>
      word.length > 12 ? word.split("").join("\u200b") : word
    )
    .join(" ");

const formatFactorValue = (value) => {
  if (!Number.isFinite(value)) {
    return "-";
  }
  const fixed = Number(value).toFixed(4);
  return fixed.replace(/\.?0+$/, "");
};

const SportTitleSlots = ({ sport, sportLabel, matchedLabel }) => {
  const [leftWidth, setLeftWidth] = useState(0);
  const [rightWidth, setRightWidth] = useState(0);
  const slotWidth = Math.max(leftWidth, rightWidth);
  const slotStyle = slotWidth ? { width: slotWidth } : undefined;
  const displayLabel = useMemo(
    () => addWordBreaks(sportLabel),
    [sportLabel]
  );

  const handleLeftLayout = useCallback(
    (event) => setLeftWidth(event.nativeEvent.layout.width),
    []
  );
  const handleRightLayout = useCallback(
    (event) => setRightWidth(event.nativeEvent.layout.width),
    []
  );

  return (
    <View style={styles.sportTitleCenterRow}>
      <View style={[styles.titleSideSlot, slotStyle]} onLayout={handleLeftLayout}>
        <Text style={styles.sportIcon}>{sport.icon || DEFAULT_ICON}</Text>
      </View>
      <View style={styles.sportTitleTextColumn}>
        <View style={styles.sportTitleTextRow}>
          <Text style={styles.sportName} numberOfLines={2} ellipsizeMode="tail">
            {displayLabel}
          </Text>
        </View>
        {matchedLabel ? (
          <Text
            style={styles.sportNameMatchedHint}
            numberOfLines={1}
            ellipsizeMode="tail"
          >
            {matchedLabel}
          </Text>
        ) : null}
      </View>
      <View
        style={[styles.titleSideSlot, slotStyle]}
        onLayout={handleRightLayout}
      />
    </View>
  );
};



const todayKey = () => new Date().toISOString().slice(0, 10);

const dateKeyFromDate = (date) => {
  return new Date(date).toISOString().slice(0, 10);
};

const startOfWeek = (date) => {
  const current = new Date(date);
  const day = (current.getDay() + 6) % 7;
  current.setDate(current.getDate() - day);
  current.setHours(0, 0, 0, 0);
  return current;
};

const getWeekKeys = () => {
  const start = startOfWeek(new Date());
    return Array.from({ length: 7 }, (_, index) => {
      const entry = new Date(start);
      entry.setDate(start.getDate() + index);
      return {
        key: dateKeyFromDate(entry),
        label: DEFAULT_WEEKDAY_LABELS[index],
      };
    });
};

const parseDateKey = (key) => {
  const [year, month, day] = key.split("-").map(Number);
  return new Date(year, month - 1, day);
};

const formatMonthLabel = (date, language) => {
  const labels = MONTH_LABELS[language] || MONTH_LABELS.en;
  return `${labels[date.getMonth()]} ${date.getFullYear()}`;
};

const buildCalendarDays = (sportStats) => {
  const keys = Object.keys(sportStats || {}).sort();
  const today = new Date();
  const startDate = keys.length > 0 ? parseDateKey(keys[0]) : new Date();
  startDate.setHours(0, 0, 0, 0);
  today.setHours(0, 0, 0, 0);
  const days = [];
  for (let d = new Date(startDate); d <= today; d.setDate(d.getDate() + 1)) {
    days.push({ key: dateKeyFromDate(d), date: new Date(d) });
  }
  return days;
};

const buildCalendarDaysFromKeys = (keys) => {
  const sorted = [...keys].sort();
  const today = new Date();
  const startDate = sorted.length > 0 ? parseDateKey(sorted[0]) : new Date();
  startDate.setHours(0, 0, 0, 0);
  today.setHours(0, 0, 0, 0);
  const days = [];
  for (let d = new Date(startDate); d <= today; d.setDate(d.getDate() + 1)) {
    days.push({ key: dateKeyFromDate(d), date: new Date(d) });
  }
  return days;
};

const formatDateLabel = (key) => {
  const date = parseDateKey(key);
  const day = String(date.getDate()).padStart(2, "0");
  const month = String(date.getMonth() + 1).padStart(2, "0");
  return `${day}.${month}.${date.getFullYear()}`;
};

const sanitizeUsageByAppMap = (value) => {
  if (!value || typeof value !== "object") {
    return {};
  }
  return Object.fromEntries(
    Object.entries(value)
      .map(([key, seconds]) => [key, Math.max(0, Number(seconds) || 0)])
      .filter(([key, seconds]) => key && seconds > 0)
  );
};

const normalizeUsageSnapshots = (snapshots = [], now = Date.now()) => {
  const cutoff = now - USAGE_SNAPSHOT_RETENTION_MS;
  return (Array.isArray(snapshots) ? snapshots : [])
    .map((snapshot) => {
      const ts = Number(snapshot?.ts || 0);
      if (!Number.isFinite(ts) || ts <= 0) {
        return null;
      }
      const dayKey =
        typeof snapshot?.dayKey === "string" && snapshot.dayKey
          ? snapshot.dayKey
          : dateKeyFromDate(new Date(ts));
      return {
        ts,
        dayKey,
        usedSeconds: Math.max(0, Number(snapshot?.usedSeconds) || 0),
        usedByApp: sanitizeUsageByAppMap(snapshot?.usedByApp),
      };
    })
    .filter(Boolean)
    .filter((snapshot) => snapshot.ts >= cutoff)
    .sort((a, b) => a.ts - b.ts);
};

const buildRollingUsageFromSnapshots = (snapshots = [], now = Date.now()) => {
  const cutoff = now - DAY_MS;
  let totalUsedSeconds = 0;
  const usedByApp = {};
  let previous = null;
  snapshots.forEach((snapshot) => {
    const sameDay = previous?.dayKey === snapshot.dayKey;
    const intervalStart = sameDay
      ? previous.ts
      : parseDateKey(snapshot.dayKey).getTime();
    const intervalEnd = snapshot.ts;
    const overlapStart = Math.max(cutoff, intervalStart);
    const overlapEnd = Math.min(now, intervalEnd);
    if (overlapEnd <= overlapStart) {
      previous = snapshot;
      return;
    }
    const intervalDuration = Math.max(1, intervalEnd - intervalStart);
    const overlapRatio = (overlapEnd - overlapStart) / intervalDuration;
    const usedDelta = sameDay
      ? Math.max(0, snapshot.usedSeconds - (previous?.usedSeconds || 0))
      : snapshot.usedSeconds;
    totalUsedSeconds += usedDelta * overlapRatio;
    const appKeys = new Set([
      ...Object.keys(snapshot.usedByApp || {}),
      ...(sameDay ? Object.keys(previous?.usedByApp || {}) : []),
    ]);
    appKeys.forEach((pkg) => {
      const currentValue = Number(snapshot.usedByApp?.[pkg] || 0);
      const previousValue = sameDay
        ? Number(previous?.usedByApp?.[pkg] || 0)
        : 0;
      const delta = Math.max(0, currentValue - previousValue);
      usedByApp[pkg] = (usedByApp[pkg] || 0) + delta * overlapRatio;
    });
    previous = snapshot;
  });
  return {
    usedSeconds: Math.round(totalUsedSeconds),
    usedByApp: Object.fromEntries(
      Object.entries(usedByApp)
        .map(([pkg, seconds]) => [pkg, Math.round(seconds)])
        .filter(([, seconds]) => seconds > 0)
    ),
  };
};

const formatLockExpiryLabel = (timestamp, languageCode) => {
  if (!timestamp || !Number.isFinite(timestamp)) {
    return "";
  }
  const normalizedLanguage =
    typeof languageCode === "string" ? languageCode.replace(/_/g, "-") : undefined;
  const date = new Date(timestamp);
  const options = {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  };
  return date.toLocaleString(normalizedLanguage, options);
};

const getMonthsForCalendar = (keysSet) => {
  const earliestKey = keysSet.size > 0 ? [...keysSet].sort()[0] : todayKey();
  const earliestDate = parseDateKey(earliestKey);
  const earliestMonthStart = new Date(
    earliestDate.getFullYear(),
    earliestDate.getMonth(),
    1
  );
  const currentMonthStart = new Date();
  currentMonthStart.setDate(1);
  currentMonthStart.setHours(0, 0, 0, 0);
  const months = [];
  let cursor = new Date(currentMonthStart);
  while (months.length < 2 || cursor >= earliestMonthStart) {
    months.push(new Date(cursor));
    cursor.setMonth(cursor.getMonth() - 1);
  }
  return months;
};

const buildWeeksForMonth = (monthDate) => {
  const monthStart = new Date(
    monthDate.getFullYear(),
    monthDate.getMonth(),
    1
  );
  const monthEnd = new Date(
    monthDate.getFullYear(),
    monthDate.getMonth() + 1,
    0
  );
  const firstWeekStart = startOfWeek(monthStart);
  const weeks = [];
  const cursorDate = new Date(firstWeekStart);
  while (cursorDate <= monthEnd) {
    const weekStart = new Date(cursorDate);
    const days = Array.from({ length: 7 }, (_, index) => {
      const day = new Date(weekStart);
      day.setDate(weekStart.getDate() + index);
      return day;
    });
    weeks.push(days);
    cursorDate.setDate(cursorDate.getDate() + 7);
  }
  return weeks;
};

const formatSeconds = (totalSeconds) => {
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  if (hours > 0) {
    return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(
      2,
      "0"
    )}:${String(seconds).padStart(2, "0")}`;
  }
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(
    2,
    "0"
  )}`;
};

const getRollingStats = (logs, sportId, sport) => {
  const cutoff = Date.now() - 24 * 60 * 60 * 1000;
  const sportLogs = logs[sportId] || {};
  let reps = 0;
  let seconds = 0;
  let km = 0;
  let screenSeconds = 0;
  Object.values(sportLogs).forEach((dayLogs) => {
    (dayLogs || []).forEach((entry) => {
      if (!entry || !entry.ts || entry.ts < cutoff) {
        return;
      }
      reps += entry.reps || 0;
      seconds += entry.seconds || 0;
      km += entry.km || 0;
      screenSeconds += resolveEntryScreenSeconds(sport, entry);
    });
  });
  return { reps, seconds, km, screenSeconds };
};

const getRollingWeightTotal = (logs, sportId) => {
  const cutoff = Date.now() - 24 * 60 * 60 * 1000;
  const sportLogs = logs[sportId] || {};
  let total = 0;
  Object.values(sportLogs).forEach((dayLogs) => {
    (dayLogs || []).forEach((entry) => {
      if (!entry || !entry.ts || entry.ts < cutoff) {
        return;
      }
      const weight = entry.weight || 0;
      const reps = entry.reps || 0;
      if (weight > 0 && reps > 0) {
        total += weight * reps;
      }
    });
  });
  return total;
};

const getWeeklyStats = (stats, sportId) => {
  const weekKeys = getWeekKeys();
  return weekKeys.map(({ key, label }) => ({
    key,
    label,
    dayStats: (stats[sportId] || {})[key] || { reps: 0, seconds: 0, km: 0 },
  }));
};

const formatSportValue = (sportType, dayStats, repsLabel = "Wdh.") => {
  if (sportType === "reps") {
    return `${dayStats.reps} ${repsLabel}`;
  }
  return formatSeconds(dayStats.seconds || 0);
};

const TIME_UNITS_BY_LANG = {
  de: { sec: "Sek.", min: "Min.", hour: "Std." },
  en: { sec: "sec", min: "min", hour: "h" },
  es: { sec: "s", min: "min", hour: "h" },
  fr: { sec: "s", min: "min", hour: "h" },
};

// Bildschirmzeit lesbar: "45 Sek.", "4 Min.", "4:20 Min.", "1 Std. 5 Min."
const formatScreenTime = (seconds) => {
  const total = Math.max(0, Math.round(seconds || 0));
  const lang = String(i18n.language || "en").slice(0, 2);
  const u = TIME_UNITS_BY_LANG[lang] || TIME_UNITS_BY_LANG.en;
  if (total < 60) {
    return `${total} ${u.sec}`;
  }
  if (total < 3600) {
    const minutes = Math.floor(total / 60);
    const rest = total % 60;
    return rest === 0
      ? `${minutes} ${u.min}`
      : `${minutes}:${String(rest).padStart(2, "0")} ${u.min}`;
  }
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  return minutes === 0 ? `${hours} ${u.hour}` : `${hours} ${u.hour} ${minutes} ${u.min}`;
};

// Kategorienamen aus der Grundausstattung immer in der aktuellen Sprache zeigen,
// auch wenn sie beim ersten Start in einer anderen Sprache angelegt wurden.
const displayCategoryName = (category) => {
  const name = category?.name || "";
  const lang = String(i18n.language || "en").slice(0, 2);
  const target = DEFAULT_CATEGORY_NAMES_BY_LANG[lang] || DEFAULT_CATEGORY_NAMES_BY_LANG.en;
  for (const names of Object.values(DEFAULT_CATEGORY_NAMES_BY_LANG)) {
    const index = names.indexOf(name);
    if (index >= 0 && target[index]) {
      return target[index];
    }
  }
  return name;
};

const formatTime = (timestamp) => {
  const date = new Date(timestamp);
  const hours = String(date.getHours()).padStart(2, "0");
  const minutes = String(date.getMinutes()).padStart(2, "0");
  return `${hours}:${minutes}`;
};

const formatWeightValue = (value, maxDecimals = 2) => {
  if (!Number.isFinite(value)) {
    return "0";
  }
  const factor = Math.pow(10, maxDecimals);
  const rounded = Math.round(value * factor) / factor;
  const text = rounded.toFixed(maxDecimals);
  return text.replace(/\.0+$/, "").replace(/(\.\d*[1-9])0+$/, "$1");
};

const formatDistanceValue = (value, maxDecimals = 2) => {
  if (!Number.isFinite(value)) {
    return "0";
  }
  const factor = Math.pow(10, maxDecimals);
  const rounded = Math.round(value * factor) / factor;
  const text = rounded.toFixed(maxDecimals);
  return text.replace(/\.0+$/, "").replace(/(\.\d*[1-9])0+$/, "$1");
};

const computeKmPerHour = (km, seconds) => {
  if (!Number.isFinite(km) || km <= 0) {
    return 0;
  }
  if (!Number.isFinite(seconds) || seconds <= 0) {
    return 0;
  }
  return (km * 3600) / seconds;
};

const formatKmPerHour = (km, seconds) =>
  formatDistanceValue(computeKmPerHour(km, seconds), 1);

const CHART_RANGE_DAYS = {
  today: 7,
  week: 7,
  month: 30,
};

const CHART_BALANCE = {
  reps: 1,
  timeSeconds: 1 / 60,
  weightRep: 1 / 100,
};

const CHART_SCALE_MODE = {
  overallSummary: "sqrt",
  overallLines: "sqrt",
  sport: "sqrt",
};

const RESUME_WINDOW_MS = 5 * 60 * 1000;

const scaleChartValue = (value, mode) => {
  if (value <= 0) {
    return 0;
  }
  if (mode === "log") {
    return Math.log10(value + 1);
  }
  if (mode === "linear") {
    return value;
  }
  return Math.sqrt(value);
};

const getRecentDayKeys = (days) => {
  const result = [];
  for (let index = days - 1; index >= 0; index -= 1) {
    const date = new Date();
    date.setDate(date.getDate() - index);
    result.push(dateKeyFromDate(date));
  }
  return result;
};

const formatChartDayLabel = (dayKey) => {
  if (!dayKey) {
    return "";
  }
  return dayKey.slice(5);
};

const sparseLabels = (labels, maxCount = 8) => {
  if (labels.length <= maxCount) {
    return labels;
  }
  const step = Math.ceil(labels.length / maxCount);
  return labels.map((label, index) => (index % step === 0 ? label : ""));
};

const flattenSportEntries = (logs, sportId) => {
  const sportLog = (logs || {})[sportId] || {};
  return Object.values(sportLog || {}).flatMap((dayEntries) => dayEntries || []);
};

const getRecentWeightEntriesForSport = (logs, sportId, limit = 5) => {
  if (!sportId) {
    return [];
  }
  const allEntries = flattenSportEntries(logs, sportId);
  const weightEntries = allEntries.filter(
    (entry) =>
      entry &&
      Number.isFinite(entry.weight) &&
      Number.isFinite(entry.reps) &&
      entry.weight > 0 &&
      entry.reps > 0
  );
  return weightEntries
    .sort((a, b) => (b.ts || 0) - (a.ts || 0))
    .slice(0, limit);
};

const getRecentTimeEntriesForSport = (logs, sportId, limit = 5) => {
  if (!sportId) {
    return [];
  }
  const allEntries = flattenSportEntries(logs, sportId);
  return allEntries
    .filter((entry) => entry && entry.seconds > 0)
    .sort((a, b) => (b.ts || 0) - (a.ts || 0))
    .slice(0, limit);
};

const getRecentRepsEntriesForSport = (logs, sportId, limit = 20) => {
  if (!sportId) {
    return [];
  }
  const allEntries = flattenSportEntries(logs, sportId);
  return allEntries
    .filter(
      (entry) =>
        entry &&
        entry.reps > 0 &&
        !(Number.isFinite(entry.weight) && entry.weight > 0)
    )
    .sort((a, b) => (b.ts || 0) - (a.ts || 0))
    .slice(0, limit);
};

const SESSION_ACROSS_MIDNIGHT_GAP_MS = 20 * 60 * 1000;

// Groups entries (newest first) by day. Sets that continue a session from
// before midnight (at most 20 minutes apart) stay with the day it started.
// Each entry keeps its own storage day in logDayKey.
const groupEntriesByDay = (entries = []) => {
  const validEntries = entries.filter(Boolean);
  const groupDayByEntry = new Map();
  let previous = null;
  [...validEntries]
    .sort((a, b) => (a.ts || 0) - (b.ts || 0))
    .forEach((entry) => {
      const ownDayKey = dateKeyFromDate(entry.ts || Date.now());
      let groupDayKey = ownDayKey;
      if (
        previous &&
        previous.groupDayKey !== ownDayKey &&
        (entry.ts || 0) - (previous.entry.ts || 0) <= SESSION_ACROSS_MIDNIGHT_GAP_MS
      ) {
        groupDayKey = previous.groupDayKey;
      }
      groupDayByEntry.set(entry, groupDayKey);
      previous = { entry, groupDayKey };
    });
  const groups = [];
  validEntries.forEach((entry) => {
    const logDayKey = dateKeyFromDate(entry.ts || Date.now());
    const dayKey = groupDayByEntry.get(entry) || logDayKey;
    const item = { ...entry, logDayKey };
    const lastGroup = groups[groups.length - 1];
    if (!lastGroup || lastGroup.dayKey !== dayKey) {
      groups.push({ dayKey, entries: [item] });
      return;
    }
    lastGroup.entries.push(item);
  });
  return groups.map((group) => ({
    ...group,
    totalReps: group.entries.reduce((sum, entry) => sum + (Number(entry.reps) || 0), 0),
    totalSeconds: group.entries.reduce(
      (sum, entry) => sum + (Number(entry.seconds) || 0),
      0
    ),
    totalWeight: group.entries.reduce(
      (sum, entry) => sum + (Number(entry.weight) || 0) * (Number(entry.reps) || 0),
      0
    ),
    totalKm: group.entries.reduce((sum, entry) => sum + (Number(entry.km) || 0), 0),
  }));
};

// Compares a day's total with the previous (older) day in the list.
const getDayTotalTrend = (groups, index, metricKey) => {
  const current = Number(groups[index]?.[metricKey]) || 0;
  const previous = Number(groups[index + 1]?.[metricKey]) || 0;
  if (!groups[index + 1] || current === previous) {
    return null;
  }
  return current > previous ? "up" : "down";
};

// Percent change of a day's total against the previous (older) day.
const getDayTotalChangeLabel = (groups, index, metricKey) => {
  const current = Number(groups[index]?.[metricKey]) || 0;
  const previous = Number(groups[index + 1]?.[metricKey]) || 0;
  if (!groups[index + 1] || previous <= 0) {
    return "";
  }
  const percent = Math.round((current / previous - 1) * 100);
  return ` (${percent > 0 ? "+" : ""}${percent} %)`;
};

const sumSportEntryMetric = (sport, entries) => {
  if (!sport || !entries || entries.length === 0) {
    return 0;
  }
  if (sport.type === "time") {
    return entries.reduce((sum, entry) => sum + (entry.seconds || 0), 0);
  }
  if (sport.weightExercise) {
    return entries.reduce(
      (sum, entry) => sum + (entry.weight || 0) * (entry.reps || 0),
      0
    );
  }
  return entries.reduce((sum, entry) => sum + (entry.reps || 0), 0);
};

const sumBalancedMetric = (sport, entries) => {
  if (!sport || !entries || entries.length === 0) {
    return 0;
  }
  if (sport.type === "time") {
    return entries.reduce(
      (sum, entry) => sum + (entry.seconds || 0) * CHART_BALANCE.timeSeconds,
      0
    );
  }
  if (sport.weightExercise) {
    return entries.reduce(
      (sum, entry) =>
        sum + (entry.weight || 0) * (entry.reps || 0) * CHART_BALANCE.weightRep,
      0
    );
  }
  return entries.reduce(
    (sum, entry) => sum + (entry.reps || 0) * CHART_BALANCE.reps,
    0
  );
};

const normalizeChartSeries = (seriesValues, mode) => {
  const scaled = seriesValues.map((value) => scaleChartValue(value, mode));
  const max = Math.max(1, ...scaled);
  return scaled.map((value) => value / max);
};

const buildChartYAxisTicks = (maxValue, scaleMode, formatLabel) => {
  const safeMax = Math.max(0, Number(maxValue) || 0);
  const maxScaled = Math.max(1, scaleChartValue(safeMax, scaleMode));
  const fractions = [1, 2 / 3, 1 / 3, 0];
  const ticks = fractions.map((fraction) => {
    const rawValue = safeMax * fraction;
    const scaledValue = scaleChartValue(rawValue, scaleMode);
    return {
      rawValue,
      normalized: scaledValue / maxScaled,
      label: formatLabel(rawValue),
    };
  });
  return ticks.filter((tick, index) => {
    if (index === 0 || index === ticks.length - 1) {
      return true;
    }
    return tick.label !== ticks[index - 1].label;
  });
};

const ChartBars = ({ labels, normalizedValues, valueLabels, color, style }) => {
  return (
    <View style={[styles.chartCard, style]}>
      <View style={styles.chartBarsRow}>
        {normalizedValues.map((value, index) => (
          <View key={`bar-${index}`} style={styles.chartBarColumn}>
            <View
              style={[
                styles.chartBar,
                {
                  height: Math.max(4, value * 120),
                  backgroundColor: color,
                },
              ]}
            />
            <Text style={styles.chartAxisLabel}>{labels[index]}</Text>
            {valueLabels ? (
              <Text style={styles.chartValueLabel}>{valueLabels[index]}</Text>
            ) : null}
          </View>
        ))}
      </View>
    </View>
  );
};

const ChartLines = ({ labels, series, style, yAxisTicks = null }) => {
  const [layoutWidth, setLayoutWidth] = useState(0);
  const plotHeight = 140;
  const usableWidth = Math.max(layoutWidth - 8, 0);
  const pointCount = labels.length;
  const stepX = pointCount > 1 ? usableWidth / (pointCount - 1) : 0;
  return (
    <View style={[styles.chartCard, style]}>
      <View style={styles.chartMainRow}>
        {yAxisTicks?.length ? (
          <View style={[styles.chartYAxisColumn, { height: plotHeight }]}>
            {yAxisTicks.map((tick, index) => (
              <Text
                key={`y-${index}-${tick.label}`}
                style={[
                  styles.chartYAxisLabel,
                  {
                    top: Math.max(
                      -2,
                      Math.min(plotHeight - 12, (1 - tick.normalized) * plotHeight - 6)
                    ),
                  },
                ]}
              >
                {tick.label}
              </Text>
            ))}
          </View>
        ) : null}
        <View style={styles.chartMainColumn}>
          <View
            style={styles.chartPlot}
            onLayout={(event) => setLayoutWidth(event.nativeEvent.layout.width)}
          >
            {series.map((line) =>
              line.normalized.map((value, index) => {
                const x = stepX * index;
                const y = (1 - value) * plotHeight;
                const nextValue = line.normalized[index + 1];
                const nextX = stepX * (index + 1);
                const nextY = nextValue != null ? (1 - nextValue) * plotHeight : y;
                const dx = nextX - x;
                const dy = nextY - y;
                const length = Math.sqrt(dx * dx + dy * dy);
                const angle = Math.atan2(dy, dx);
                return (
                  <View key={`${line.sportId}-${index}`}>
                    {nextValue != null ? (
                      <View
                        style={[
                          styles.chartLineSegment,
                          {
                            backgroundColor: line.color,
                            width: length,
                            left: x,
                            top: y,
                            transform: [{ rotate: `${angle}rad` }],
                          },
                        ]}
                      />
                    ) : null}
                    <View
                      style={[
                        styles.chartLineDot,
                        {
                          backgroundColor: line.color,
                          left: x - 3,
                          top: y - 3,
                        },
                      ]}
                    />
                  </View>
                );
              })
            )}
          </View>
          <View style={styles.chartAxisRow}>
            {labels.map((label, index) => (
              <Text key={`${label}-${index}`} style={styles.chartAxisLabel}>
                {label}
              </Text>
            ))}
          </View>
        </View>
      </View>
      <View style={styles.chartLegendRow}>
        {series.map((line) => (
          <View key={line.sportId} style={styles.chartLegendItem}>
            <View
              style={[styles.chartLegendSwatch, { backgroundColor: line.color }]}
            />
            <Text style={styles.chartLegendText} numberOfLines={1}>
              {line.label}
            </Text>
          </View>
        ))}
      </View>
    </View>
  );
};

const parseRateMinutes = (value, fallback) => {
  const parsed = Number.parseFloat(String(value).replace(",", "."));
  if (Number.isNaN(parsed) || parsed <= 0) {
    return fallback;
  }
  return parsed;
};

const parsePositiveNumber = (value) => {
  const parsed = Number.parseFloat(String(value).replace(",", "."));
  if (Number.isNaN(parsed)) {
    return 0;
  }
  return Math.max(0, parsed);
};

const scaleKmForSeconds = (km, fromSeconds, toSeconds) => {
  if (!Number.isFinite(km) || km <= 0) {
    return 0;
  }
  if (!Number.isFinite(fromSeconds) || fromSeconds <= 0) {
    return km;
  }
  const ratio = Math.max(0, toSeconds) / fromSeconds;
  return Math.max(0, km * ratio);
};

const parsePositiveInteger = (value) => {
  const parsed = Number.parseInt(String(value).replace(",", "."), 10);
  if (Number.isNaN(parsed)) {
    return 0;
  }
  return Math.max(0, parsed);
};

const parseTimeUnitWithFraction = (value) => {
  const raw = String(value ?? "").trim();
  if (!raw) {
    return { whole: 0, fraction: 0 };
  }
  const [wholePart, fractionPart] = raw.replace(",", ".").split(".");
  const whole = Math.max(0, Number.parseInt(wholePart, 10) || 0);
  const fraction = fractionPart
    ? Math.max(0, Number.parseInt(fractionPart, 10) || 0)
    : 0;
  return { whole, fraction };
};

const manualTimeSecondsFromParts = (hoursValue, minutesValue, secondsValue) => {
  const hoursParts = parseTimeUnitWithFraction(hoursValue);
  const minutesParts = parseTimeUnitWithFraction(minutesValue);
  const secondsParts = parseTimeUnitWithFraction(secondsValue);
  return (
    hoursParts.whole * 3600 +
    hoursParts.fraction * 60 +
    minutesParts.whole * 60 +
    minutesParts.fraction +
    secondsParts.whole
  );
};

const getDifficultyOptionIndex = (value) => {
  const parsed = Number.parseFloat(String(value));
  if (!Number.isFinite(parsed)) {
    return DEFAULT_DIFFICULTY_INDEX;
  }
  let closestIndex = 0;
  let smallestDistance = Infinity;
  USER_FACTOR_OPTIONS.forEach((option, index) => {
    const distance = Math.abs(option - parsed);
    if (distance < smallestDistance) {
      smallestDistance = distance;
      closestIndex = index;
    }
  });
  return closestIndex;
};

const clampDifficultyIndex = (index) =>
  Math.max(0, Math.min(USER_FACTOR_OPTIONS.length - 1, index));

const clampDifficultyLevel = (value) =>
  USER_FACTOR_OPTIONS[getDifficultyOptionIndex(value)];

const stricterCreditDifficultyLevel = (value) =>
  clampDifficultyLevel(
    Math.max(USER_FACTOR_OPTIONS[0], Number(value) * CREDIT_FACTOR_STRICT_MULTIPLIER)
  );

const getIncrementalTimeFactorIndex = (value) => {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) {
    return INCREMENTAL_TIME_FACTOR_OPTIONS.findIndex(
      (option) => option === DEFAULT_INCREMENTAL_TIME_FACTOR
    );
  }
  let closestIndex = 0;
  let smallestDistance = Infinity;
  INCREMENTAL_TIME_FACTOR_OPTIONS.forEach((option, index) => {
    const distance = Math.abs(option - parsed);
    if (distance < smallestDistance) {
      smallestDistance = distance;
      closestIndex = index;
    }
  });
  return closestIndex;
};

const clampIncrementalTimeFactor = (value) =>
  INCREMENTAL_TIME_FACTOR_OPTIONS[getIncrementalTimeFactorIndex(value)];

const resolveStandardSportTemplate = (sport) => {
  if (!sport) {
    return null;
  }
  const standardSportId =
    typeof sport.standardSportId === "string" && sport.standardSportId
      ? sport.standardSportId
      : typeof sport.id === "string" && STANDARD_SPORT_BY_ID.has(sport.id)
      ? sport.id
      : null;
  return standardSportId ? STANDARD_SPORT_BY_ID.get(standardSportId) : null;
};

const isIncrementalTimeSport = (sport) =>
  !!sport &&
  sport.type === "time" &&
  Boolean(
    sport.incrementalTimeEnabled ??
      resolveStandardSportTemplate(sport)?.incrementalTimeEnabled
  );

const incrementalTimeFactorForSport = (sport) =>
  clampIncrementalTimeFactor(
    sport?.incrementalTimeFactor ??
      resolveStandardSportTemplate(sport)?.incrementalTimeFactor ??
      DEFAULT_INCREMENTAL_TIME_FACTOR
  );

const effectiveSecondsForIncrementalTime = (seconds, factor) => {
  const safeSeconds = parsePositiveNumber(seconds);
  if (safeSeconds <= 0) {
    return 0;
  }
  const k = Math.max(0, Math.min(MAX_INCREMENTAL_TIME_FACTOR, Number(factor)));
  return safeSeconds *
    (1 + k * (safeSeconds / INCREMENTAL_TIME_SCALING_SECONDS));
};

const difficultyLevelForSport = (sport) => {
  if (!sport) {
    return DEFAULT_DIFFICULTY;
  }
  const fallbackWeightFactor =
    Number.isFinite(Number(sport.weightFactor)) &&
    sport.weightFactor !== undefined
      ? Number(sport.weightFactor)
      : undefined;
  const rawDifficulty =
    Number.isFinite(Number(sport.difficultyLevel)) &&
    sport.difficultyLevel !== undefined
      ? Number(sport.difficultyLevel)
      : undefined;
  const legacyIdentifier =
    typeof sport.id === "string"
      ? sport.id
      : typeof sport.standardSportId === "string"
      ? sport.standardSportId
      : null;
  const isLegacyStandard =
    rawDifficulty !== undefined &&
    Number(rawDifficulty) <= LEGACY_DIFFICULTY_MAX &&
    legacyIdentifier &&
    STANDARD_SPORT_IDS.has(legacyIdentifier);
  const candidateDifficulty = isLegacyStandard
    ? mapLegacyDifficultyToNewScale(rawDifficulty)
    : rawDifficulty;
  const selected =
    candidateDifficulty ?? fallbackWeightFactor ?? DEFAULT_DIFFICULTY;
  return clampDifficultyLevel(selected);
};

const defaultCategoryForSport = (sport) => {
  if (!sport) {
    return "General";
  }
  if (sport.type === "time") {
    return "Cardio";
  }
  if (sport.weightExercise) {
    return "Strength (Weighted)";
  }
  return "Strength";
};

const deriveSportCategory = (sport) => {
  if (!sport) {
    return defaultCategoryForSport(sport);
  }
  const explicitCategory =
    typeof sport.category === "string" ? sport.category.trim() : "";
  if (explicitCategory) {
    return explicitCategory;
  }
  return defaultCategoryForSport(sport);
};

const getDefaultRateMinutes = (sportType) => {
  if (sportType === "reps") {
    return 1;
  }
  return 1;
};

const generateLogId = () =>
  `log_${Date.now()}_${Math.floor(Math.random() * 10000)}`;

const screenSecondsForStats = (sport, dayStats) => {
  if (!sport || !dayStats) {
    return 0;
  }
  const storedScreenSeconds =
    Number.isFinite(dayStats.screenSeconds) && dayStats.screenSeconds >= 0
      ? Math.max(0, Math.floor(dayStats.screenSeconds))
      : null;
  if (storedScreenSeconds !== null) {
    return storedScreenSeconds;
  }
  const userFactor = difficultyLevelForSport(sport);
  if (sport.type === "reps") {
    const value = (dayStats.reps || 0) * ADMIN_FACTOR_REPS * userFactor;
    return Math.max(0, Math.round(applyCreditPenaltyMultiplier(value)));
  }
  const value = (dayStats.seconds || 0) * ADMIN_FACTOR_TIME * userFactor;
  return Math.max(0, Math.round(applyCreditPenaltyMultiplier(value)));
};

const screenSecondsForEntry = (sport, entry, options = {}) => {
  if (!sport || !entry) {
    return 0;
  }
  const userFactor = difficultyLevelForSport(sport);
  if (sport.type === "reps" && sport.weightExercise) {
    const reps = parsePositiveInteger(entry.reps);
    const weight = parsePositiveNumber(entry.weight);
    const value = weight * reps * userFactor * ADMIN_FACTOR_WEIGHTED;
    return Math.max(0, Math.round(applyCreditPenaltyMultiplier(value)));
  }
  if (sport.type === "reps") {
    const reps = parsePositiveInteger(entry.reps);
    const value = reps * ADMIN_FACTOR_REPS * userFactor;
    return Math.max(0, Math.round(applyCreditPenaltyMultiplier(value)));
  }
  const seconds = parsePositiveNumber(entry.seconds);
  const useIncrementalTime =
    options.useIncrementalTime === true ||
    Boolean(entry.incrementalTimeEnabled);
  const effectiveSeconds =
    useIncrementalTime && sport.type === "time"
      ? effectiveSecondsForIncrementalTime(
          seconds,
          clampIncrementalTimeFactor(
            options.incrementalTimeFactor ??
              entry.incrementalTimeFactor ??
              incrementalTimeFactorForSport(sport)
          )
        )
      : seconds;
  const value = effectiveSeconds * ADMIN_FACTOR_TIME * userFactor;
  return Math.max(0, Math.round(applyCreditPenaltyMultiplier(value)));
};

// Screen time per set: 5 minutes by default. Once there is enough data, the
// reference is the average per set of the user's other sports (or a custom
// target from the settings). Every 12 sets a sport is compared with it.
const SET_FACTOR_DEFAULT_TARGET_SECONDS = 5 * 60;
const SET_FACTOR_CHECK_SETS = 12;
const SET_FACTOR_MIN_REFERENCE_SETS = 10;
const SET_FACTOR_REFERENCE_SETS_PER_SPORT = 20;
const SET_FACTOR_TOLERANCE = 0.35;
const PROGRESS_RECENT_MS = 7 * 24 * 60 * 60 * 1000;
const PROGRESS_PREVIOUS_MS = 35 * 24 * 60 * 60 * 1000;
const PROGRESS_MIN_SETS = 3;
const PROGRESS_MIN_CHANGE = 0.1;

const getRecentSportSets = (logs, sportId, limit = Infinity) =>
  flattenSportEntries(logs, sportId)
    .filter((entry) => entry && entry.ts)
    .sort((a, b) => (b.ts || 0) - (a.ts || 0))
    .slice(0, limit);

const isFactorRelevantSport = (sport) =>
  !!sport && !sport.system && !sport.hidden;

const computeSetScreenAverage = (logs, sports, excludeSportId = null) => {
  let total = 0;
  let count = 0;
  (sports || []).forEach((sport) => {
    if (!isFactorRelevantSport(sport) || sport.id === excludeSportId) {
      return;
    }
    getRecentSportSets(logs, sport.id, SET_FACTOR_REFERENCE_SETS_PER_SPORT).forEach(
      (entry) => {
        total += screenSecondsForEntry(sport, entry);
        count += 1;
      }
    );
  });
  return { average: count > 0 ? total / count : 0, count };
};

const resolveSetTargetSeconds = (customTargetSeconds, reference) => {
  const custom = Number(customTargetSeconds);
  if (Number.isFinite(custom) && custom > 0) {
    return custom;
  }
  if (reference && reference.count >= SET_FACTOR_MIN_REFERENCE_SETS && reference.average > 0) {
    return reference.average;
  }
  return SET_FACTOR_DEFAULT_TARGET_SECONDS;
};

// sets: newest first. Returns a suggestion when the average screen time per
// set deviates significantly from the target.
const evaluateSetFactor = (sport, sets, targetSeconds) => {
  if (!isFactorRelevantSport(sport) || !targetSeconds) {
    return null;
  }
  const window = (sets || []).slice(0, SET_FACTOR_CHECK_SETS);
  if (window.length < SET_FACTOR_CHECK_SETS) {
    return null;
  }
  const averageSeconds =
    window.reduce((sum, entry) => sum + screenSecondsForEntry(sport, entry), 0) /
    window.length;
  const deviation = averageSeconds / targetSeconds - 1;
  if (Math.abs(deviation) < SET_FACTOR_TOLERANCE) {
    return null;
  }
  const currentFactor = difficultyLevelForSport(sport);
  const suggestedFactor = clampDifficultyLevel(
    averageSeconds > 0
      ? currentFactor * (targetSeconds / averageSeconds)
      : USER_FACTOR_OPTIONS[USER_FACTOR_OPTIONS.length - 1]
  );
  if (suggestedFactor === currentFactor) {
    return null;
  }
  return {
    currentFactor,
    suggestedFactor,
    averageSeconds,
    targetSeconds,
    direction: deviation > 0 ? "tooEasy" : "tooHard",
    lastTs: window[0].ts || 0,
  };
};

const setProgressMetric = (sport, entry) => {
  if (sport.type === "time") {
    return Number(entry.seconds) || 0;
  }
  if (sport.weightExercise) {
    return (Number(entry.weight) || 0) * (Number(entry.reps) || 0);
  }
  return Number(entry.reps) || 0;
};

// Average per set of the last 7 days compared with the 4 weeks before.
const computeSportProgress = (sport, entries, now) => {
  const recent = [];
  const previous = [];
  (entries || []).forEach((entry) => {
    const age = now - (entry.ts || 0);
    const value = setProgressMetric(sport, entry);
    if (value <= 0 || age < 0) {
      return;
    }
    if (age <= PROGRESS_RECENT_MS) {
      recent.push(value);
    } else if (age <= PROGRESS_PREVIOUS_MS) {
      previous.push(value);
    }
  });
  if (recent.length < PROGRESS_MIN_SETS || previous.length < PROGRESS_MIN_SETS) {
    return null;
  }
  const average = (values) => values.reduce((sum, value) => sum + value, 0) / values.length;
  const previousAverage = average(previous);
  if (previousAverage <= 0) {
    return null;
  }
  return average(recent) / previousAverage - 1;
};

const BALANCE_WINDOW_MS = 30 * 60 * 1000;
const BALANCE_RATIO_THRESHOLD = 2.5;
const BALANCE_COOLDOWN_MS = 10 * 60 * 1000;
const BALANCE_MIN_REPS = 3;
const BALANCE_MIN_SECONDS = 30;

const detectBalanceSuggestion = (logs, sports, now = Date.now()) => {
  const today = dateKeyFromDate(now);
  const yesterday = dateKeyFromDate(now - 86400000);

  const repsCandidates = [];
  const timeCandidates = [];

  sports
    .filter((s) => !isSystemSport(s) && !s.hidden)
    .forEach((sport) => {
      const entries = [
        ...(logs[sport.id]?.[today] || []),
        ...(logs[sport.id]?.[yesterday] || []),
      ].filter(
        (e) =>
          e.ts &&
          now - e.ts <= BALANCE_WINDOW_MS &&
          (e.screenSeconds || 0) > 0
      );
      if (entries.length === 0) return;
      if (sport.type === "reps" && !sport.weightExercise) {
        const totalReps = entries.reduce((s, e) => s + (e.reps || 0), 0);
        if (totalReps < BALANCE_MIN_REPS) return;
        const totalSS = entries.reduce((s, e) => s + (e.screenSeconds || 0), 0);
        repsCandidates.push({ sport, rate: totalSS / totalReps });
      } else if (sport.type === "time") {
        const totalSeconds = entries.reduce((s, e) => s + (e.seconds || 0), 0);
        if (totalSeconds < BALANCE_MIN_SECONDS) return;
        const totalSS = entries.reduce((s, e) => s + (e.screenSeconds || 0), 0);
        timeCandidates.push({ sport, rate: totalSS / totalSeconds });
      }
    });

  const findPair = (candidates) => {
    if (candidates.length < 2) return null;
    candidates.sort((a, b) => b.rate - a.rate);
    const high = candidates[0];
    const low = candidates[candidates.length - 1];
    if (high.rate / low.rate < BALANCE_RATIO_THRESHOLD) return null;
    const currentIndex = getDifficultyOptionIndex(low.sport.difficultyLevel);
    const suggestedIndex = clampDifficultyIndex(currentIndex + 2);
    const suggestedFactor = USER_FACTOR_OPTIONS[suggestedIndex];
    if (suggestedFactor <= (low.sport.difficultyLevel || 0)) return null;
    return { sportHigh: high.sport, sportLow: low.sport, rateHigh: high.rate, rateLow: low.rate, suggestedFactor };
  };

  return findPair(repsCandidates) || findPair(timeCandidates) || null;
};

const resolveEntryScreenSeconds = (sport, entry) => {
  if (!entry) {
    return 0;
  }
  if (Number.isFinite(entry.screenSeconds) && entry.screenSeconds >= 0) {
    return entry.screenSeconds;
  }
  return screenSecondsForEntry(sport, entry);
};

const widgetValueForStats = (sport, dayStats) => {
  if (!sport) {
    return "0";
  }
  if (sport.type === "reps") {
    return String(dayStats.reps || 0);
  }
  return String(Math.floor((dayStats.seconds || 0) / 60));
};

const rollingScreenSecondsTotal = (logs, sports) => {
  const cutoff = Date.now() - 24 * 60 * 60 * 1000;
  const sportMap = new Map(sports.map((sport) => [sport.id, sport]));
  let totalSeconds = 0;
  Object.entries(logs || {}).forEach(([sportId, sportLogs]) => {
    const sport = sportMap.get(sportId);
    if (!sport) {
      return;
    }
    Object.values(sportLogs || {}).forEach((dayLogs) => {
      (dayLogs || []).forEach((entry) => {
        if (!entry || !entry.ts || entry.ts < cutoff) {
          return;
        }
        totalSeconds += resolveEntryScreenSeconds(sport, entry);
      });
    });
  });
  return Math.max(0, Math.floor(totalSeconds));
};

const migrateLogsForSportIds = (logs, mapping = {}) => {
  if (!logs) {
    return { logs: {}, changed: false };
  }
  let changed = false;
  const nextLogs = {};
  Object.entries(logs).forEach(([sportId, sportLogs]) => {
    const mappedId = mapping[sportId] || sportId;
    if (mappedId !== sportId) {
      changed = true;
    }
    if (!nextLogs[mappedId]) {
      nextLogs[mappedId] = sportLogs || {};
      return;
    }
    const merged = { ...(nextLogs[mappedId] || {}) };
    Object.entries(sportLogs || {}).forEach(([dayKey, entries]) => {
      if (!merged[dayKey]) {
        merged[dayKey] = entries || [];
      } else {
        merged[dayKey] = [...(merged[dayKey] || []), ...(entries || [])];
      }
    });
    nextLogs[mappedId] = merged;
    changed = true;
  });
  return { logs: nextLogs, changed };
};

const normalizeLogs = (logs, sports) => {
  if (!logs) {
    return { normalized: {}, changed: false };
  }
  const sportsMap = new Map(sports.map((sport) => [sport.id, sport]));
  let changed = false;
  const normalized = Object.entries(logs).reduce((acc, [sportId, sportLogs]) => {
    const sport = sportsMap.get(sportId);
    if (!sport) {
      acc[sportId] = sportLogs;
      return acc;
    }
    const nextLogsByDay = Object.entries(sportLogs || {}).reduce(
      (dayAcc, [dayKey, entries]) => {
        const nextEntries = (entries || []).map((entry) => {
          const nextEntry = { ...entry };
          if (!nextEntry.id) {
            nextEntry.id = generateLogId();
            changed = true;
          }
          if (sport.type === "time") {
            const normalizedKm = parsePositiveNumber(nextEntry.km);
            if (normalizedKm !== (nextEntry.km || 0)) {
              nextEntry.km = normalizedKm;
              changed = true;
            }
          } else if (nextEntry.km) {
            nextEntry.km = 0;
            changed = true;
          }
          if (!Number.isFinite(nextEntry.screenSeconds)) {
            nextEntry.screenSeconds = screenSecondsForEntry(sport, nextEntry);
            changed = true;
          }
          return nextEntry;
        });
        dayAcc[dayKey] = nextEntries;
        return dayAcc;
      },
      {}
    );
    acc[sportId] = nextLogsByDay;
    return acc;
  }, {});
  return { normalized, changed };
};

const buildStatsFromLogs = (logs, sports = []) => {
  const sportsMap = new Map(sports.map((sport) => [sport.id, sport]));
  const nextStats = {};
  Object.entries(logs || {}).forEach(([sportId, sportLogs]) => {
    const sport = sportsMap.get(sportId);
    const nextSportStats = {};
    Object.entries(sportLogs || {}).forEach(([dayKey, entries]) => {
      const dayEntries = entries || [];
      if (dayEntries.length === 0) {
        return;
      }
      const reps = dayEntries.reduce((sum, entry) => sum + (entry.reps || 0), 0);
      const seconds = dayEntries.reduce(
        (sum, entry) => sum + (entry.seconds || 0),
        0
      );
      const km = dayEntries.reduce((sum, entry) => sum + (entry.km || 0), 0);
      const screenSeconds = dayEntries.reduce(
        (sum, entry) => sum + resolveEntryScreenSeconds(sport, entry),
        0
      );
      if (reps <= 0 && seconds <= 0 && km <= 0 && screenSeconds <= 0) {
        return;
      }
      nextSportStats[dayKey] = {
        reps,
        seconds,
        km,
        screenSeconds,
      };
    });
    if (Object.keys(nextSportStats).length > 0) {
      nextStats[sportId] = nextSportStats;
    }
  });
  return nextStats;
};

const groupEntriesByWindow = (entries, sportOrType, weightMode = false) => {
  const sorted = [...entries].sort((a, b) => a.ts - b.ts);
  const groups = [];
  const resolvedType =
    typeof sportOrType === "string" ? sportOrType : sportOrType?.type;
  const resolvedWeightMode =
    typeof sportOrType === "string"
      ? weightMode
      : !!sportOrType?.weightExercise;
  const windowMs =
    resolvedType === "reps"
      ? resolvedWeightMode
        ? 5 * 60 * 1000
        : 15 * 1000
      : 30 * 60 * 1000;
  sorted.forEach((entry) => {
    const last = groups[groups.length - 1];
    const gapMs = last ? entry.ts - last.endTs : null;
    const splitOnGap =
      resolvedType === "reps" && !resolvedWeightMode
        ? gapMs >= windowMs
        : gapMs > windowMs;
    if (!last || splitOnGap) {
      groups.push({
        startTs: entry.ts,
        endTs: entry.ts,
        reps: entry.reps || 0,
        seconds: entry.seconds || 0,
        km: entry.km || 0,
        kmSeconds: entry.km ? entry.seconds || 0 : 0,
      });
    } else {
      last.endTs = entry.ts;
      last.reps += entry.reps || 0;
      last.seconds += entry.seconds || 0;
      if (entry.km) {
        last.km += entry.km || 0;
        last.kmSeconds += entry.seconds || 0;
      }
    }
  });
  return groups;
};

const weeklyScreenSeconds = (stats, sport) => {
  const weekEntries = getWeeklyStats(stats, sport.id);
  return weekEntries.reduce(
    (sum, entry) => sum + screenSecondsForStats(sport, entry.dayStats),
    0
  );
};

const normalizeIcon = (value) => {
  const trimmed = value.trim();
  if (!trimmed) {
    return "";
  }
  return Array.from(trimmed)[0];
};

const defaultIconForSport = (sport) => {
  if (sport.id === "pushups") return "💪";
  if (sport.id === "situps") return "🧘";
  if (sport.id === "pullups") return "🏋️";
  if (sport.id === "pushups_alt") return "🧘";
  if (sport.id === "jogging") return "🏃";
  return DEFAULT_ICON;
};

const defaultScreenSecondsPerUnit = (sport) => {
  if (!sport) {
    return DEFAULT_TIME_RATE;
  }
  if (sport.weightExercise && sport.type === "reps") {
    return DEFAULT_WEIGHT_RATE;
  }
  if (sport.id === "pushups") {
    return DEFAULT_REPS_RATE * 1.2;
  }
  if (sport.id === "situps") {
    return DEFAULT_REPS_RATE * 0.85;
  }
  if (sport.id === "pullups") {
    return DEFAULT_REPS_RATE * 1.4;
  }
  if (sport.id === "pushups_alt") {
    return DEFAULT_REPS_RATE * 0.85;
  }
  if (sport.id === "jogging") {
    return DEFAULT_TIME_RATE * 1.2;
  }
  if (sport.type === "reps") {
    return DEFAULT_REPS_RATE;
  }
  return DEFAULT_TIME_RATE;
};

const normalizeSports = (sportList) => {
  let changed = false;
  const normalized = sportList.map((sport) => {
    const presetKey = PRESET_KEYS[sport.id];
    const standardTemplate = resolveStandardSportTemplate(sport);
    let name = sport.name;
    if (sport.id === "pushups_alt" && sport.name === "Pushups") {
      name = "Situps";
      changed = true;
    }
    const difficultyLevel = difficultyLevelForSport(sport);
    const category = deriveSportCategory(sport);
    const incrementalTimeEnabled =
      sport.type === "time"
        ? Boolean(
            sport.incrementalTimeEnabled ??
              standardTemplate?.incrementalTimeEnabled ??
              false
          )
        : false;
    const incrementalTimeFactor =
      sport.type === "time"
        ? clampIncrementalTimeFactor(
            sport.incrementalTimeFactor ??
              standardTemplate?.incrementalTimeFactor ??
              DEFAULT_INCREMENTAL_TIME_FACTOR
          )
        : DEFAULT_INCREMENTAL_TIME_FACTOR;
    const next = {
      ...sport,
      name,
      presetKey,
      icon: sport.icon || defaultIconForSport(sport),
      aliases: Array.isArray(sport.aliases) ? sport.aliases : [],
      screenSecondsPerUnit:
        sport.screenSecondsPerUnit ?? defaultScreenSecondsPerUnit(sport),
      difficultyLevel,
      incrementalTimeEnabled,
      incrementalTimeFactor,
      category,
      nonDeletable: sport.nonDeletable ?? false,
    };
    if (
      !sport.icon ||
      sport.screenSecondsPerUnit == null ||
      presetKey ||
      !Number.isFinite(Number(sport.difficultyLevel)) ||
      sport.incrementalTimeEnabled !== incrementalTimeEnabled ||
      Number(sport.incrementalTimeFactor) !== incrementalTimeFactor
    ) {
      changed = true;
    }
    if (!next.standardSportId && next.name && !STANDARD_SPORT_BY_ID.has(next.id)) {
      const key = normalizeTextForSearch(next.name);
      const matchedId = STANDARD_SPORT_LABEL_MAP.get(key);
      if (matchedId) {
        next.standardSportId = matchedId;
        changed = true;
      }
    }
    return next;
  });
  return { normalized, changed };
};

const computeWeeklyTotal = (stats, sport) => {
  const weekEntries = getWeeklyStats(stats, sport.id);
  if (sport.type === "reps") {
    return weekEntries.reduce((sum, entry) => sum + entry.dayStats.reps, 0);
  }
  return weekEntries.reduce(
    (sum, entry) => sum + (entry.dayStats.seconds || 0),
    0
  );
};

const ensureDefaultSettings = async () => {
  const existing = await AsyncStorage.getItem(STORAGE_KEYS.settings);
  if (!existing) {
    await AsyncStorage.setItem(
      STORAGE_KEYS.settings,
      JSON.stringify(DEFAULT_SETTINGS)
    );
  }
};

const generateId = () =>
  `sport_${Date.now()}_${Math.floor(Math.random() * 10000)}`;

const generateCategoryId = () =>
  `category_${Date.now()}_${Math.floor(Math.random() * 10000)}`;

const DEFAULT_CATEGORY_NAMES_BY_LANG = {
  de: ["Kraft", "Ausdauer"],
  en: ["Strength", "Endurance"],
  es: ["Fuerza", "Resistencia"],
  fr: ["Force", "Endurance"],
};

const createDefaultCategories = (language) => {
  const names =
    DEFAULT_CATEGORY_NAMES_BY_LANG[language] ||
    DEFAULT_CATEGORY_NAMES_BY_LANG.en;
  return names.map((name) => ({
    id: generateCategoryId(),
    name,
    createdAt: Date.now(),
  }));
};

const normalizeSpeechText = (value) =>
  String(value || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/ß/g, "ss")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

const extractNumberToken = (value, lang) => {
  const normalized = normalizeSpeechText(value);
  if (!normalized) {
    return null;
  }
  const digitMatches = normalized.match(/\d+/g);
  if (digitMatches && digitMatches.length > 0) {
    return digitMatches[digitMatches.length - 1];
  }
  const words = NUMBER_WORDS[lang] || NUMBER_WORDS.en;
  const tokens = normalized.split(/\s+/).filter(Boolean);
  let found = null;
  tokens.forEach((token) => {
    if (words.includes(token)) {
      found = token;
    }
  });
  return found;
};

const angleBetween = (a, b, c) => {
  if (!a || !b || !c) {
    return null;
  }
  const ab = { x: a.x - b.x, y: a.y - b.y };
  const cb = { x: c.x - b.x, y: c.y - b.y };
  const dot = ab.x * cb.x + ab.y * cb.y;
  const abLen = Math.hypot(ab.x, ab.y);
  const cbLen = Math.hypot(cb.x, cb.y);
  if (!abLen || !cbLen) {
    return null;
  }
  const cos = Math.max(-1, Math.min(1, dot / (abLen * cbLen)));
  return (Math.acos(cos) * 180) / Math.PI;
};

const pickElbowAngle = (landmarks, side, minConfidence) => {
  const shoulder = landmarks[`${side}Shoulder`];
  const elbow = landmarks[`${side}Elbow`];
  const wrist = landmarks[`${side}Wrist`];
  if (
    !shoulder ||
    !elbow ||
    !wrist ||
    shoulder.confidence < minConfidence ||
    elbow.confidence < minConfidence ||
    wrist.confidence < minConfidence
  ) {
    return null;
  }
  return angleBetween(shoulder, elbow, wrist);
};

function AppContent() {
  const { width, height } = useWindowDimensions();
  const safeAreaInsets = useSafeAreaInsets();
  const { t } = useTranslation();
  const [sports, setSports] = useState([]);
  const [categories, setCategories] = useState([]);
  const [categoriesModalOpen, setCategoriesModalOpen] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState("");
  const [categoryRenameId, setCategoryRenameId] = useState(null);
  const [categoryRenameValue, setCategoryRenameValue] = useState("");
  const [categoryPendingDeleteId, setCategoryPendingDeleteId] = useState(null);
  const [categoryDeleteResolution, setCategoryDeleteResolution] =
    useState("delete");
  const [categoryDeleteTargetId, setCategoryDeleteTargetId] = useState(null);
  const [homeCategoryFilterId, setHomeCategoryFilterId] = useState(null);
  const [sportColorLinks, setSportColorLinks] = useState({});
  const [stats, setStats] = useState({});
  const [logs, setLogs] = useState({});
  const [settings, setSettings] = useState(DEFAULT_SETTINGS);
  const creditSettings = {
    enabled: settings.creditEnabled !== false,
    minutes: CREDIT_MINUTES_OPTIONS.includes(Number(settings.creditMinutes))
      ? Number(settings.creditMinutes)
      : DEFAULT_SETTINGS.creditMinutes,
    maxPerDay: Math.max(
      1,
      Math.min(
        CREDIT_MAX_PER_DAY_MAX,
        Math.round(Number(settings.creditMaxPerDay) || DEFAULT_SETTINGS.creditMaxPerDay)
      )
    ),
    goal: CREDIT_GOALS.includes(settings.creditGoal)
      ? settings.creditGoal
      : DEFAULT_SETTINGS.creditGoal,
  };
  const dailyFreeMinutes = Number.isFinite(Number(settings.dailyFreeMinutes))
    ? Math.max(
        0,
        Math.min(DAILY_FREE_MINUTES_MAX, Math.round(Number(settings.dailyFreeMinutes)))
      )
    : DEFAULT_SETTINGS.dailyFreeMinutes;
  const [language, setLanguage] = useState(DEFAULT_SETTINGS.language);
  const [selectedSportId, setSelectedSportId] = useState(null);
  const [statsSportId, setStatsSportId] = useState(null);
  const [statsDayKey, setStatsDayKey] = useState(null);
  const [overallStatsOpen, setOverallStatsOpen] = useState(false);
  const [overallDayKey, setOverallDayKey] = useState(null);
  const [statsEditMode, setStatsEditMode] = useState(false);
  const [editEntryKey, setEditEntryKey] = useState(null);
  const [editEntryValue, setEditEntryValue] = useState("");
  const [editingSportId, setEditingSportId] = useState(null);
  const [isSportModalOpen, setIsSportModalOpen] = useState(false);
  const [isFormulaModalOpen, setIsFormulaModalOpen] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isPrefaceSettingsOpen, setIsPrefaceSettingsOpen] = useState(false);
  const [isAppsSettingsOpen, setIsAppsSettingsOpen] = useState(false);
  const [isWorkoutOpen, setIsWorkoutOpen] = useState(false);
  const [isScreenTimeDetailsOpen, setIsScreenTimeDetailsOpen] =
    useState(false);
  const [prefaceDelayInput, setPrefaceDelayInput] = useState("");
  const [isSickLimitSettingsOpen, setIsSickLimitSettingsOpen] = useState(false);
  const [sickLimitInput, setSickLimitInput] = useState("");
  const [isDailyFreeSettingsOpen, setIsDailyFreeSettingsOpen] = useState(false);
  const [dailyFreeInput, setDailyFreeInput] = useState("");
  const [currentWorkout, setCurrentWorkout] = useState(null);
  const [workoutHistory, setWorkoutHistory] = useState([]);
  const [workoutDetailId, setWorkoutDetailId] = useState(null);
  const [isWorkoutDetailOpen, setIsWorkoutDetailOpen] = useState(false);
  const [workoutRunning, setWorkoutRunning] = useState(false);
  const [workoutSeconds, setWorkoutSeconds] = useState(0);
  const [workoutSessionCount, setWorkoutSessionCount] = useState(0);
  const [iosWorkoutNotificationHintShown, setIosWorkoutNotificationHintShown] =
    useState(false);
  /*
  const workoutTrackingMode = workoutRunning && isWorkoutOpen;
  */
  const workoutTrackingMode = false;
  const [showHidden, setShowHidden] = useState(false);
  const [sportSearch, setSportSearch] = useState("");
  const [sportSortMode, setSportSortMode] = useState(DEFAULT_SETTINGS.sportSortMode);
  const [newName, setNewName] = useState("");
  const [newType, setNewType] = useState("reps");
  const [newIcon, setNewIcon] = useState("");
  const [newRateMinutes, setNewRateMinutes] = useState("1");
  const [newWeightExercise, setNewWeightExercise] = useState(false);
  const [newCategoryId, setNewCategoryId] = useState(null);
  const [categoryPickerOpen, setCategoryPickerOpen] = useState(false);
  const [newIncrementalTimeEnabled, setNewIncrementalTimeEnabled] =
    useState(false);
  const [newIncrementalTimeFactor, setNewIncrementalTimeFactor] = useState(
    DEFAULT_INCREMENTAL_TIME_FACTOR
  );
  const [newDifficultyLevel, setNewDifficultyLevel] = useState(
    DEFAULT_DIFFICULTY
  );
  const [selectedStandardSportId, setSelectedStandardSportId] = useState(null);
  const [isCustomSportMode, setIsCustomSportMode] = useState(true);
  const [hasLoaded, setHasLoaded] = useState(false);
  const [creditLockMinimums, setCreditLockMinimums] = useState({});
  const [creditFactorRestore, setCreditFactorRestore] = useState(null);
  const creditLockSnapshotExpiresAtRef = useRef(0);
  const creditLockExpiresAtValue = Number(usageState?.creditLockExpiresAt || 0);
  const difficultyLockActive = creditLockExpiresAtValue > Date.now();
  const editingDifficultyMinimum =
    editingSportId && difficultyLockActive
      ? clampDifficultyLevel(
          creditLockMinimums?.[editingSportId] ??
            difficultyLevelForSport(
              sports.find((entry) => entry.id === editingSportId)
            ) ??
            USER_FACTOR_OPTIONS[0]
        )
      : null;
  const showCreditLockAlert = useCallback(() => {
    const formatted = formatLockExpiryLabel(creditLockExpiresAtValue, language);
    Alert.alert(
      t("label.creditLockTitle"),
      t("label.creditLockBody", {
        date: formatted,
        min: editingDifficultyMinimum ?? newDifficultyLevel,
      })
    );
  }, [
    creditLockExpiresAtValue,
    editingDifficultyMinimum,
    language,
    newDifficultyLevel,
    t,
  ]);
  const holdRepeatTimersRef = useRef({ timeout: null, interval: null });
  const stopHoldRepeat = useCallback(() => {
    const timers = holdRepeatTimersRef.current;
    if (timers.timeout) {
      clearTimeout(timers.timeout);
      timers.timeout = null;
    }
    if (timers.interval) {
      clearInterval(timers.interval);
      timers.interval = null;
    }
  }, []);
  const startHoldRepeat = useCallback(
    (action) => {
      stopHoldRepeat();
      action();
      holdRepeatTimersRef.current.timeout = setTimeout(() => {
        holdRepeatTimersRef.current.interval = setInterval(action, 90);
      }, 400);
    },
    [stopHoldRepeat]
  );
  useEffect(() => stopHoldRepeat, [stopHoldRepeat]);

  const adjustDifficultyLevel = useCallback((delta) => {
    setNewDifficultyLevel((current) => {
      const currentIndex = getDifficultyOptionIndex(current);
      const nextIndex = clampDifficultyIndex(currentIndex + delta);
      return USER_FACTOR_OPTIONS[nextIndex];
    });
  }, []);
  const adjustIncrementalTimeFactor = useCallback((delta) => {
    setNewIncrementalTimeFactor((current) => {
      const currentIndex = getIncrementalTimeFactorIndex(current);
      const nextIndex = Math.max(
        0,
        Math.min(
          INCREMENTAL_TIME_FACTOR_OPTIONS.length - 1,
          currentIndex + delta
        )
      );
      return INCREMENTAL_TIME_FACTOR_OPTIONS[nextIndex];
    });
  }, []);
  const handleDifficultyButtonPress = useCallback(
    (delta) => {
      if (difficultyLockActive) {
        showCreditLockAlert();
        return;
      }
      if (
        delta < 0 &&
        editingSportId &&
        difficultyLockActive &&
        Number.isFinite(editingDifficultyMinimum) &&
        newDifficultyLevel <= editingDifficultyMinimum
      ) {
        const formatted = formatLockExpiryLabel(creditLockExpiresAtValue, language);
        Alert.alert(
          t("label.creditLockTitle"),
          t("label.creditLockBody", {
            date: formatted,
            min: editingDifficultyMinimum,
          })
        );
        return;
      }
      if (
        delta < 0 &&
        editingSportId &&
        difficultyLockActive &&
        Number.isFinite(editingDifficultyMinimum)
      ) {
        setNewDifficultyLevel((current) => {
          const currentIndex = getDifficultyOptionIndex(current);
          const nextIndex = clampDifficultyIndex(currentIndex + delta);
          const proposed = USER_FACTOR_OPTIONS[nextIndex];
          return Math.max(proposed, editingDifficultyMinimum);
        });
        return;
      }
      adjustDifficultyLevel(delta);
    },
    [
      adjustDifficultyLevel,
      creditLockExpiresAtValue,
      difficultyLockActive,
      editingDifficultyMinimum,
      editingSportId,
      language,
      newDifficultyLevel,
      showCreditLockAlert,
      t,
    ]
  );
  const newDifficultyIndex = getDifficultyOptionIndex(newDifficultyLevel);
  const difficultyFillPercent =
    (newDifficultyIndex /
      Math.max(1, USER_FACTOR_OPTIONS.length - 1)) *
    100;
  const newIncrementalTimeFactorIndex = getIncrementalTimeFactorIndex(
    newIncrementalTimeFactor
  );
  const canDecreaseIncrementalTimeFactor =
    newIncrementalTimeFactorIndex > 0;
  const canIncreaseIncrementalTimeFactor =
    newIncrementalTimeFactorIndex <
    INCREMENTAL_TIME_FACTOR_OPTIONS.length - 1;
  const canAdjustDifficulty = !difficultyLockActive;
  const canDecreaseDifficulty =
    canAdjustDifficulty &&
    (!editingSportId ||
      !Number.isFinite(editingDifficultyMinimum) ||
      newDifficultyLevel > editingDifficultyMinimum);
  const canIncreaseDifficulty = canAdjustDifficulty;
  const [showIconInput, setShowIconInput] = useState(false);
  const [customSuggestionUsed, setCustomSuggestionUsed] = useState(false);
  const [infoModalKey, setInfoModalKey] = useState(null);
  const [keyboardVisible, setKeyboardVisible] = useState(false);
  const [sportDetailScrollHeight, setSportDetailScrollHeight] = useState(0);
  const [sportDetailContentHeight, setSportDetailContentHeight] = useState(0);
  const [sportModalColorId, setSportModalColorId] = useState(() =>
    Math.floor(Math.random() * SPORT_COLOR_POOL.length)
  );
  const [colorPickerVisible, setColorPickerVisible] = useState(false);
  const [colorPickerSelection, setColorPickerSelection] = useState(null);
  const [isManualTimeModalOpen, setIsManualTimeModalOpen] = useState(false);
  const [usageSnapshots, setUsageSnapshots] = useState([]);
  const scrollViewRef = useRef(null);
  const homeScrollRef = useRef(null);
  const screenTimeDetailsScrollRef = useRef(null);
  const usageSnapshotsRef = useRef([]);
  const homeScrollYRef = useRef(0);
  const screenTimeDetailsScrollYRef = useRef(0);
  const [installedApps, setInstalledApps] = useState([]);
  const [appSearch, setAppSearch] = useState("");
  const [appSearchInput, setAppSearchInput] = useState("");
  const [appSearchBusy, setAppSearchBusy] = useState(false);
  const [appsLoading, setAppsLoading] = useState(false);
  const [appsUsageLoading, setAppsUsageLoading] = useState(false);
  const [appsInitialLoadComplete, setAppsInitialLoadComplete] = useState(false);
  const [appToggleLoading, setAppToggleLoading] = useState({});
  const [appUsageMap, setAppUsageMap] = useState({});
  const [usageState, setUsageState] = useState({
    remainingSeconds: 0,
    usedSeconds: 0,
    day: todayKey(),
    remainingBySport: {},
    entryCount: 0,
    carryoverSeconds: 0,
    usedByApp: {},
    creditPenaltyMultiplier: 1,
    creditLockExpiresAt: 0,
  });
  useEffect(() => {
    // The credit penalty is applied only via the visible, lowered user factors.
    setGlobalCreditPenaltyMultiplier(1);
  }, []);
  useEffect(() => {
    if (!editingSportId || !difficultyLockActive) {
      return;
    }
    const editingSport = sports.find((entry) => entry.id === editingSportId);
    if (editingSport) {
      setNewDifficultyLevel(difficultyLevelForSport(editingSport));
    }
  }, [difficultyLockActive, editingSportId, sports]);
  // Credits used to make the user factors stricter for 24 hours. That penalty
  // was removed; factors lowered by an older version are restored once.
  useEffect(() => {
    if (!hasLoaded || !creditFactorRestore?.bySport) {
      return;
    }
    const restore = async () => {
      const restoredSports = sports.map((sport) => {
        const original = creditFactorRestore.bySport?.[sport.id];
        if (!Number.isFinite(Number(original))) {
          return sport;
        }
        return { ...sport, difficultyLevel: clampDifficultyLevel(original) };
      });
      await saveSports(restoredSports);
      setCreditFactorRestore(null);
      setCreditLockMinimums({});
      creditLockSnapshotExpiresAtRef.current = 0;
      try {
        await AsyncStorage.multiRemove([
          STORAGE_KEYS.creditFactorRestore,
          STORAGE_KEYS.creditLockMinimums,
        ]);
      } catch (error) {
        console.warn("Failed to clear credit factor restore", error);
      }
    };
    restore();
  }, [creditFactorRestore, hasLoaded, sports]);
  const [screenTimeEntries, setScreenTimeEntries] = useState([]);
  const refreshScreenTimeEntriesRef = useRef(null);
  const screenTimeSyncedEntryIdsRef = useRef(new Set());
  const [needsAccessibility, setNeedsAccessibility] = useState(true);
  const [accessibilityDisclosureVisible, setAccessibilityDisclosureVisible] =
    useState(false);
  const [permissionsPrompted, setPermissionsPrompted] = useState(false);
  const [accessibilityDisclosureAccepted, setAccessibilityDisclosureAccepted] =
    useState(false);
  const [usagePermissionsPrompted, setUsagePermissionsPrompted] = useState(false);
  const [usageAccessGranted, setUsageAccessGranted] = useState(false);
  const [batteryOptimizationIgnored, setBatteryOptimizationIgnored] =
    useState(true);
  const [serviceHealth, setServiceHealth] = useState(null);
  const [confirmedServiceIssue, setConfirmedServiceIssue] = useState(null);
  const serviceIssueCandidateRef = useRef(null);
  const [iosScreenTimeSetupNeeded, setIosScreenTimeSetupNeeded] =
    useState(false);
  const [notificationsPrompted, setNotificationsPrompted] = useState(false);
  const [notificationsGranted, setNotificationsGranted] = useState(false);
  const [gettingStartedOpen, setGettingStartedOpen] = useState(false);
  const [gettingStartedTouched, setGettingStartedTouched] = useState(false);
  const [motivationOpen, setMotivationOpen] = useState(false);
  const [motivationHiddenThisSession, setMotivationHiddenThisSession] =
    useState(false);
  const [permissionsCheckTick, setPermissionsCheckTick] = useState(0);
  const [dismissedMotivationActionId, setDismissedMotivationActionId] =
    useState(null);
  const [completedMotivationActionIds, setCompletedMotivationActionIds] =
    useState([]);
  const [usedFunFactIds, setUsedFunFactIds] = useState([]);
  const [activeFunFactId, setActiveFunFactId] = useState(null);
  const [showLanguageMenu, setShowLanguageMenu] = useState(false);
  const [statsRange, setStatsRange] = useState("month");
  const [overallStatsView, setOverallStatsView] = useState("chart");
  const [chartSportFilter, setChartSportFilter] = useState(null);
  const [sportStatsView, setSportStatsView] = useState("calendar");
  const [infoHint, setInfoHint] = useState(null);
  const [infoAnchors, setInfoAnchors] = useState({});
  const [infoCardWidth, setInfoCardWidth] = useState(0);
  const [tutorialStepIndex, setTutorialStepIndex] = useState(null);
  const [tutorialTarget, setTutorialTarget] = useState(null);
  const [tutorialCardHeight, setTutorialCardHeight] = useState(0);
  const [tutorialSeen, setTutorialSeen] = useState(false);
  const [tutorialWaitingForSportCreation, setTutorialWaitingForSportCreation] =
    useState(false);
  const [pendingOverlaySportId, setPendingOverlaySportId] = useState(null);

  const [sessionSeconds, setSessionSeconds] = useState(0);
  const [running, setRunning] = useState(false);
  const [runningSportId, setRunningSportId] = useState(null);
  const [runningSportLabel, setRunningSportLabel] = useState("");
  const [voiceEnabled, setVoiceEnabled] = useState(false);
  const [voiceListening, setVoiceListening] = useState(false);
  const [cameraCounterOpen, setCameraCounterOpen] = useState(false);
  const [voiceError, setVoiceError] = useState(null);
  const [voiceInstructionVisible, setVoiceInstructionVisible] = useState(false);
  const [manualTimeMinutes, setManualTimeMinutes] = useState("");
  const [manualTimeSeconds, setManualTimeSeconds] = useState("");
  const [manualTimeHours, setManualTimeHours] = useState("");
  const [manualTimeKm, setManualTimeKm] = useState("");
  const [manualRepsInput, setManualRepsInput] = useState("");
  // Getippte Wiederholungen sammeln sich zu einem Satz, der erst beim
  // Speichern (oder beim Verlassen der Übung) als ein Eintrag gespeichert wird.
  const [pendingReps, setPendingReps] = useState(0);
  const pendingRepsRef = useRef({ sport: null, reps: 0 });
  const [repsInputMode, setRepsInputMode] = useState("tap");
  const commitPendingRepsRef = useRef(() => {});
  const [isAppActive, setIsAppActive] = useState(
    AppState.currentState === "active"
  );
  const [weightEntryWeight, setWeightEntryWeight] = useState("");
  const [weightEntryReps, setWeightEntryReps] = useState("");
  const intervalRef = useRef(null);
  const sessionStartRef = useRef(null);
  const runningRef = useRef(false);
  const resumeEntryRef = useRef(null);
  const lastBalanceSuggestionRef = useRef(0);
  // Per sport: { lastTs, never } of the last user factor suggestion.
  const [setFactorPrompts, setSetFactorPrompts] = useState({});
  const [isSetTargetSettingsOpen, setIsSetTargetSettingsOpen] = useState(false);
  const [setTargetInput, setSetTargetInput] = useState("");
  const workoutStartRef = useRef(null);
  const workoutIntervalRef = useRef(null);
  const sportDetailScrollRef = useRef(null);
  const manualRepsInputRef = useRef(null);
  const manualTimeHoursRef = useRef(null);
  const manualTimeMinutesRef = useRef(null);
  const manualTimeSecondsRef = useRef(null);
  const manualTimeKmRef = useRef(null);
  const weightEntryWeightRef = useRef(null);
  const weightEntryRepsRef = useRef(null);
  const workoutRunningRef = useRef(false);
  const lastPermissionPromptAt = useRef(0);
  const notificationsPromptedRef = useRef(false);
  const lastVoiceTokenRef = useRef(null);
  const lastVoiceAtRef = useRef(0);
  const voiceEnabledRef = useRef(false);
  const voiceListeningRef = useRef(false);
  const voiceSportIdRef = useRef(null);
  const voiceInstructionTimeoutRef = useRef(null);
  const languageRef = useRef(language);
  const selectedSportRef = useRef(null);
  const lastTutorialTargetRef = useRef(null);
  useEffect(() => {
    const showSub = Keyboard.addListener("keyboardDidShow", () =>
      setKeyboardVisible(true)
    );
    const hideSub = Keyboard.addListener("keyboardDidHide", () =>
      setKeyboardVisible(false)
    );
    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, []);
  const tutorialScreenTimeRef = useRef(null);
  const tutorialFirstSportRef = useRef(null);
  const tutorialTrackingAreaRef = useRef(null);
  const tutorialBackButtonRef = useRef(null);
  const tutorialSettingsNavRef = useRef(null);
  const tutorialWorkoutStartRef = useRef(null);
  const tutorialStatsNavRef = useRef(null);
  const tutorialWorkoutTimerRef = useRef(null);
  const tutorialAddSportRef = useRef(null);
  const tutorialCategoriesLinkRef = useRef(null);
  const tutorialSportNameRef = useRef(null);
  const tutorialSportIconRef = useRef(null);
  const tutorialSportTypeRef = useRef(null);
  const tutorialSportDifficultyRef = useRef(null);
  const tutorialSportWeightRef = useRef(null);
  const tutorialSportSaveRef = useRef(null);
  const tutorialSettingsCardRef = useRef(null);
  const tutorialStatsSummaryRef = useRef(null);
  const tutorialOverlayRef = useRef(null);
  const tutorialHeaderButtonRef = useRef(null);
  const tutorialAccessibilityPermissionRef = useRef(null);
  const tutorialUsagePermissionRef = useRef(null);
  const tutorialAppsBackRef = useRef(null);
  const [overlayOffset, setOverlayOffset] = useState({ x: 0, y: 0 });
  const tutorialAppsButtonRef = useRef(null);
  const tutorialAppsScreenRef = useRef(null);
  const tutorialSamplePushupRef = useRef({
    entryId: null,
    cleaned: false,
    sportId: null,
    entry: null,
  });
  const tutorialFingerScale = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    const pulse = Animated.loop(
      Animated.sequence([
        Animated.timing(tutorialFingerScale, {
          toValue: 1.15,
          duration: 400,
          useNativeDriver: true,
        }),
        Animated.timing(tutorialFingerScale, {
          toValue: 1,
          duration: 400,
          useNativeDriver: true,
        }),
      ])
    );
    pulse.start();
    return () => pulse.stop();
  }, [tutorialFingerScale]);
  const storageErrorAlertedRef = useRef(false);
  const handleStorageError = useCallback(
    (contextLabel, error) => {
      console.warn("Storage save failed", contextLabel, error);
      if (storageErrorAlertedRef.current) {
        return;
      }
      storageErrorAlertedRef.current = true;
      Alert.alert(
        t("label.storageErrorTitle"),
        interpolateTemplate(t("label.storageErrorBody"), {
          context: contextLabel,
        })
      );
    },
    [t]
  );
  const persistStorageValue = useCallback(
    async (key, value, contextLabel) => {
      try {
        await AsyncStorage.setItem(key, value);
      } catch (error) {
        handleStorageError(contextLabel, error);
      }
    },
    [handleStorageError]
  );
  const persistSyncedEntryIds = useCallback(() => {
    const ids = Array.from(screenTimeSyncedEntryIdsRef.current);
    persistStorageValue(
      STORAGE_KEYS.screenTimeSyncedEntries,
      JSON.stringify(ids),
      "screen time synced entries"
    );
  }, [persistStorageValue]);
  const addSyncedEntryIds = useCallback(
    (ids = []) => {
      if (!ids.length) {
        return;
      }
      const current = screenTimeSyncedEntryIdsRef.current;
      let changed = false;
      ids.forEach((id) => {
        if (!id || current.has(id)) {
          return;
        }
        current.add(id);
        changed = true;
      });
      if (!changed) {
        return;
      }
      persistSyncedEntryIds();
    },
    [persistSyncedEntryIds]
  );
  const markMotivationActionCompleted = useCallback(
    (actionId) => {
      if (!actionId) {
        return;
      }
      setCompletedMotivationActionIds((current) => {
        if (current.includes(actionId)) {
          return current;
        }
        const next = [...current, actionId];
        persistStorageValue(
          STORAGE_KEYS.motivationActions,
          JSON.stringify(next),
          "motivation actions"
        );
        return next;
      });
    },
    [persistStorageValue]
  );
  const markFunFactUsed = useCallback(
    (nextUsedIds) => {
      setUsedFunFactIds(nextUsedIds);
      persistStorageValue(
        STORAGE_KEYS.motivationFunFactsUsed,
        JSON.stringify(nextUsedIds),
        "motivation fun facts"
      );
    },
    [persistStorageValue]
  );
  const repsShort = t("label.repsShort");
  const experimentalFeaturesEnabled = !!settings.experimentalFeaturesEnabled;
  const voiceCountingAvailable = experimentalFeaturesEnabled;
  const cameraCountingAvailable = experimentalFeaturesEnabled && isAndroid;
  const voiceStatusText = voiceError
    ? voiceError
    : voiceEnabled
    ? voiceListening
      ? t("label.voiceListening")
      : t("label.voiceIdle")
    : "";
  const trimmedSportSearch = newName.trim();
  const normalizedSportSearch = normalizeTextForSearch(trimmedSportSearch);
  const standardSportSuggestions = useMemo(() => {
    if (!normalizedSportSearch) {
      return STANDARD_SPORTS.map((entry) => ({ entry, matchedLabel: null }));
    }
    const searchCompact = stripNonAlphanumeric(normalizedSportSearch);
    const searchTokens = splitSearchTokens(normalizedSportSearch);
    const singleWordSearch = searchTokens.length === 1;
    const scoredMatches = STANDARD_SPORTS.map((entry) => {
      const match = getSportMatchScore(
        entry,
        normalizedSportSearch,
        searchCompact,
        language
      );
      if (match === null) {
        return null;
      }
      return { entry, match };
    })
      .filter(Boolean)
      .sort((a, b) => {
        if (a.match.score !== b.match.score) {
          return a.match.score - b.match.score;
        }
        if (a.match.index !== b.match.index) {
          return a.match.index - b.match.index;
        }
        const labelA = getStandardSportLabel(a.entry, language);
        const labelB = getStandardSportLabel(b.entry, language);
        return labelA.localeCompare(labelB);
      });
    const prefixMatches = singleWordSearch
      ? scoredMatches.filter((item) => item.match.index === 0)
      : scoredMatches;
    const toSuggestion = (item) => {
      const defaultLabel = getStandardSportLabel(item.entry, language);
      const candidate = item.match.candidate;
      const matchedLabel =
        candidate &&
        normalizeTextForSearch(candidate) !== normalizeTextForSearch(defaultLabel)
          ? candidate
          : null;
      return { entry: item.entry, matchedLabel };
    };
    const shouldDedupRoots = singleWordSearch && normalizedSportSearch.length <= 2;
    if (!shouldDedupRoots) {
      return prefixMatches.slice(0, 6).map(toSuggestion);
    }
    const dedupedMatches = [];
    const seenRoots = new Set();
    prefixMatches.forEach((item) => {
      const candidateRoot = getLabelRoot(item.match.candidate);
      if (candidateRoot && seenRoots.has(candidateRoot)) {
        return;
      }
      if (candidateRoot) {
        seenRoots.add(candidateRoot);
      }
      dedupedMatches.push(item);
    });
    return dedupedMatches.slice(0, 6).map(toSuggestion);
  }, [language, normalizedSportSearch]);
  const showCustomSuggestionButton =
    trimmedSportSearch.length > 0 && standardSportSuggestions.length === 0;
  const customSuggestionLabel = interpolateTemplate(
    t("label.useAsCustomSport"),
    { term: trimmedSportSearch }
  );
  const handleSportNameChange = (value) => {
    setNewName(value);
    setSelectedStandardSportId(null);
    setIsCustomSportMode(true);
    setCustomSuggestionUsed(false);
  };
  const applyStandardSport = (entry) => {
    const label = getStandardSportLabel(entry, language);
    setNewName(label);
    setNewType(entry.type);
    setNewRateMinutes(
      String(
        entry.defaultRateMinutes ?? getDefaultRateMinutes(entry.type)
      )
    );
    setNewIcon(entry.icon || DEFAULT_ICON);
    setNewWeightExercise(!!entry.weightExercise);
    setNewIncrementalTimeEnabled(isIncrementalTimeSport(entry));
    setNewIncrementalTimeFactor(incrementalTimeFactorForSport(entry));
    setNewDifficultyLevel(
      clampDifficultyLevel(entry.difficultyLevel ?? DEFAULT_DIFFICULTY)
    );
    setShowIconInput(false);
    setSelectedStandardSportId(entry.id);
    setIsCustomSportMode(false);
    setCustomSuggestionUsed(false);
  };
  const handleUseSearchAsCustom = () => {
    setIsCustomSportMode(true);
    setSelectedStandardSportId(null);
    setShowIconInput(false);
    setNewName(trimmedSportSearch);
    setCustomSuggestionUsed(true);
    setNewIncrementalTimeEnabled(false);
    setNewIncrementalTimeFactor(DEFAULT_INCREMENTAL_TIME_FACTOR);
    setNewDifficultyLevel(DEFAULT_DIFFICULTY);
  };

  useEffect(() => {
    languageRef.current = language;
  }, [language]);

  useEffect(() => {
    if (!language) {
      return;
    }
    i18n.changeLanguage(language);
  }, [language]);

  useEffect(() => {
    runningRef.current = running;
  }, [running]);

  useEffect(() => {
    workoutRunningRef.current = workoutRunning;
  }, [workoutRunning]);

  useEffect(() => {
    notificationsPromptedRef.current = notificationsPrompted;
  }, [notificationsPrompted]);

  useEffect(() => {
    usageSnapshotsRef.current = usageSnapshots;
  }, [usageSnapshots]);

  const getSportLabel = (sport) => {
    if (!sport) {
      return "";
    }
    if (sport.presetKey) {
      return t(`sport.${sport.presetKey}`);
    }
    if (sport.standardSportId) {
      const standardSport = STANDARD_SPORT_BY_ID.get(sport.standardSportId);
      if (standardSport) {
        const officialLabels = Object.values(standardSport.labels || {});
        if (sport.name && !officialLabels.includes(sport.name)) {
          return sport.name;
        }
        return getStandardSportLabel(standardSport, language);
      }
    }
    return sport.name;
  };

  const pickRandomSportColorId = () =>
    Math.floor(Math.random() * SPORT_COLOR_POOL.length);

  const getSportAccentColor = (sportId) => {
    const colorId = sportColorLinks?.[sportId];
    if (!Number.isInteger(colorId)) {
      return COLORS.accent;
    }
    return SPORT_COLOR_POOL[colorId % SPORT_COLOR_POOL.length] || COLORS.accent;
  };

  const scrollToInput = useCallback((inputRef) => {
    const input = inputRef?.current;
    const scrollView = sportDetailScrollRef.current;
    if (!input || !scrollView?.scrollTo) {
      return;
    }
    const measureTarget =
      scrollView.getInnerViewNode?.() || scrollView;
    setTimeout(() => {
      try {
        input.measureLayout(
          measureTarget,
          (_x, y) => {
            scrollView.scrollTo({
              y: Math.max(0, y - 24),
              animated: true,
            });
          },
          () => {}
        );
      } catch (error) {
        // no-op for platforms that can't measure
      }
    }, 80);
  }, []);

  const getWorkoutExerciseCount = (sportId) => {
    const entry = currentWorkout?.exercises?.find(
      (item) => item.sportId === sportId
    );
    return entry?.count || 0;
  };

const confirmAction = (message, onConfirm) => {
    Alert.alert(
      t("label.confirmTitle"),
      message,
      [
        { text: t("label.cancel"), style: "cancel" },
        { text: t("label.confirm"), onPress: onConfirm },
      ],
      { cancelable: true }
    );
};

const canDeleteSport = (sport) => !sport.nonDeletable;

  const setAppLanguage = async (nextLanguage) => {
    const nextSettings = { ...settings, language: nextLanguage };
    await saveSettings(nextSettings);
    if (InstaControl?.setAppLanguage) {
      InstaControl.setAppLanguage(nextLanguage);
    }
    if (InstaControl?.updateWidgets) {
      InstaControl.updateWidgets();
    }
    if (InstaControl?.updateOverallWidgets) {
      InstaControl.updateOverallWidgets();
    }
    setLanguage(nextLanguage);
    setShowLanguageMenu(false);
  };

  useEffect(() => {
    const load = async () => {
      await ensureDefaultSettings();
      const sportsRaw = await AsyncStorage.getItem(STORAGE_KEYS.sports);
      const statsRaw = await AsyncStorage.getItem(STORAGE_KEYS.stats);
      const logsRaw = await AsyncStorage.getItem(STORAGE_KEYS.logs);
      const settingsRaw = await AsyncStorage.getItem(STORAGE_KEYS.settings);
      const permissionsRaw = await AsyncStorage.getItem(STORAGE_KEYS.permissions);
      const accessibilityDisclosureRaw = await AsyncStorage.getItem(
        STORAGE_KEYS.accessibilityDisclosure
      );
      const notificationsPermissionsRaw = await AsyncStorage.getItem(
        STORAGE_KEYS.notificationsPermissions
      );
      const sportColorsRaw = await AsyncStorage.getItem(
        STORAGE_KEYS.sportColors
      );
      const categoriesRaw = await AsyncStorage.getItem(
        STORAGE_KEYS.categories
      );
      const usagePermissionsRaw = await AsyncStorage.getItem(
        STORAGE_KEYS.usagePermissions
      );
      const tutorialSeenRaw = await AsyncStorage.getItem(
        STORAGE_KEYS.tutorialSeen
      );
      const workoutsRaw = await AsyncStorage.getItem(STORAGE_KEYS.workouts);
      const usageSnapshotRaw = await AsyncStorage.getItem(
        STORAGE_KEYS.usageSnapshot
      );
      const creditLockMinimumsRaw = await AsyncStorage.getItem(
        STORAGE_KEYS.creditLockMinimums
      );
      const creditFactorRestoreRaw = await AsyncStorage.getItem(
        STORAGE_KEYS.creditFactorRestore
      );
      let parsedSettings = DEFAULT_SETTINGS;
      if (settingsRaw) {
        try {
          const parsed = JSON.parse(settingsRaw);
          parsedSettings = { ...DEFAULT_SETTINGS, ...(parsed || {}) };
        } catch (error) {
          console.warn("Failed to parse settings", error);
        }
      }
      setSettings(parsedSettings);
      const resolvedLanguage = parsedSettings.language || DEFAULT_SETTINGS.language;
      setLanguage(resolvedLanguage);

      let parsedCategories = null;
      if (categoriesRaw) {
        try {
          const parsed = JSON.parse(categoriesRaw);
          parsedCategories = Array.isArray(parsed) ? parsed : null;
        } catch (error) {
          console.warn("Failed to parse categories", error);
        }
      }
      const resolvedCategories = parsedCategories || createDefaultCategories(resolvedLanguage);
      setCategories(resolvedCategories);
      if (!parsedCategories) {
        await AsyncStorage.setItem(
          STORAGE_KEYS.categories,
          JSON.stringify(resolvedCategories)
        );
      }

      let parsedSports = [];
      if (sportsRaw) {
        try {
          const parsed = JSON.parse(sportsRaw);
          parsedSports = Array.isArray(parsed) ? parsed : [];
        } catch (error) {
          console.warn("Failed to parse sports", error);
        }
      }
      const cleanedSports = parsedSports.length
        ? pruneNonPushupPresets(parsedSports)
        : parsedSports;
      const baseSports = cleanedSports.length
        ? ensurePushupPreset(cleanedSports)
        : createDefaultPresetSports();
      const sportsWithSick = ensureSickSport(baseSports);
      const { list: migratedSports, changed: sportsMigrated } =
        migrateSportsList(sportsWithSick);
      const { normalized: normalizedSportsRaw, changed } =
        normalizeSports(migratedSports);
      const { list: normalized, changed: categoriesAssigned } =
        assignDefaultCategoriesToSports(normalizedSportsRaw, resolvedCategories);
      setSports(normalized);
      if (
        changed ||
        sportsMigrated ||
        categoriesAssigned ||
        !parsedSports.length
      ) {
        await AsyncStorage.setItem(
          STORAGE_KEYS.sports,
          JSON.stringify(normalized)
        );
      }
      let parsedSportColors = {};
      if (sportColorsRaw) {
        try {
          parsedSportColors = JSON.parse(sportColorsRaw) || {};
        } catch (error) {
          console.warn("Failed to parse sport colors", error);
        }
      }
      const { map: normalizedSportColors, changed: colorsChanged } =
        ensureSportColorLinks(normalized, parsedSportColors);
      setSportColorLinks(normalizedSportColors);
      if (colorsChanged || !sportColorsRaw) {
        await AsyncStorage.setItem(
          STORAGE_KEYS.sportColors,
          JSON.stringify(normalizedSportColors)
        );
      }
      let parsedLogs = {};
      if (logsRaw) {
        try {
          const parsed = JSON.parse(logsRaw);
          parsedLogs = parsed && typeof parsed === "object" ? parsed : {};
        } catch (error) {
          console.warn("Failed to parse logs", error);
        }
      }
      const { logs: migratedLogs, changed: logsMigrated } =
        migrateLogsForSportIds(parsedLogs, SPORT_ID_MIGRATIONS);
      const { normalized: normalizedLogs, changed: logsChanged } = normalizeLogs(
        migratedLogs,
        normalized
      );
      const rebuiltStats = buildStatsFromLogs(normalizedLogs, normalized);
      setStats(rebuiltStats);
      const statsJson = JSON.stringify(rebuiltStats);
      if (statsJson !== statsRaw) {
        await AsyncStorage.setItem(STORAGE_KEYS.stats, statsJson);
      }
      const syncedEntryIdsRaw = await AsyncStorage.getItem(
        STORAGE_KEYS.screenTimeSyncedEntries
      );
      let parsedSyncedIds = [];
      if (syncedEntryIdsRaw) {
        try {
          const parsed = JSON.parse(syncedEntryIdsRaw);
          if (Array.isArray(parsed)) {
            parsedSyncedIds = parsed.filter(
              (id) => typeof id === "string" && id
            );
          }
        } catch (error) {
          console.warn("Failed to load synced screen time entries", error);
        }
      }
      screenTimeSyncedEntryIdsRef.current = new Set(parsedSyncedIds);
      setLogs(normalizedLogs);
      if (usageSnapshotRaw) {
        try {
          setUsageSnapshots(
            normalizeUsageSnapshots(JSON.parse(usageSnapshotRaw) || [])
          );
        } catch (error) {
          console.warn("Failed to load usage snapshots", error);
          setUsageSnapshots([]);
        }
      } else {
        setUsageSnapshots([]);
      }
      if (logsChanged || logsMigrated) {
        await AsyncStorage.setItem(
          STORAGE_KEYS.logs,
          JSON.stringify(normalizedLogs)
        );
      }
      setSportSortMode(
        parsedSettings.sportSortMode || DEFAULT_SETTINGS.sportSortMode
      );
      if (InstaControl?.setAppLanguage) {
        InstaControl.setAppLanguage(
          parsedSettings.language || DEFAULT_SETTINGS.language
        );
      }
      if (InstaControl?.setGrayscaleRestrictedApps) {
        InstaControl.setGrayscaleRestrictedApps(
          !!parsedSettings.grayscaleRestrictedApps
        );
      }
      setPermissionsPrompted(permissionsRaw === "true");
      setAccessibilityDisclosureAccepted(
        accessibilityDisclosureRaw === "true"
      );
      setUsagePermissionsPrompted(usagePermissionsRaw === "true");
      setNotificationsPrompted(!!notificationsPermissionsRaw);
      setNotificationsGranted(false);
      setTutorialSeen(tutorialSeenRaw === "true");
      let parsedWorkoutHistory = [];
      if (workoutsRaw) {
        try {
          const parsed = JSON.parse(workoutsRaw);
          parsedWorkoutHistory = Array.isArray(parsed) ? parsed : [];
        } catch (error) {
          console.warn("Failed to parse workout history", error);
        }
      }
      setWorkoutHistory(parsedWorkoutHistory);
      if (creditLockMinimumsRaw) {
        try {
          const parsed = JSON.parse(creditLockMinimumsRaw) || {};
          const expiresAt = Number(parsed.expiresAt || 0);
          const now = Date.now();
          if (
            expiresAt > now &&
            parsed.bySport &&
            typeof parsed.bySport === "object"
          ) {
            const sanitized = {};
            Object.entries(parsed.bySport).forEach(([sportId, value]) => {
              if (typeof sportId !== "string" || !sportId) {
                return;
              }
              const numeric = Number(value);
              if (!Number.isFinite(numeric)) {
                return;
              }
              sanitized[sportId] = clampDifficultyLevel(numeric);
            });
            setCreditLockMinimums(sanitized);
            creditLockSnapshotExpiresAtRef.current = expiresAt;
          } else {
            await AsyncStorage.removeItem(STORAGE_KEYS.creditLockMinimums);
            setCreditLockMinimums({});
            creditLockSnapshotExpiresAtRef.current = 0;
          }
        } catch (error) {
          console.warn("Failed to parse credit lock minimums", error);
          await AsyncStorage.removeItem(STORAGE_KEYS.creditLockMinimums);
          setCreditLockMinimums({});
          creditLockSnapshotExpiresAtRef.current = 0;
        }
      } else {
        setCreditLockMinimums({});
        creditLockSnapshotExpiresAtRef.current = 0;
      }
      if (creditFactorRestoreRaw) {
        try {
          const parsed = JSON.parse(creditFactorRestoreRaw) || {};
          const expiresAt = Number(parsed.expiresAt || 0);
          const now = Date.now();
          if (parsed.bySport && typeof parsed.bySport === "object") {
            const bySport = {};
            Object.entries(parsed.bySport).forEach(([sportId, value]) => {
              if (typeof sportId !== "string" || !sportId) {
                return;
              }
              const numeric = Number(value);
              if (Number.isFinite(numeric)) {
                bySport[sportId] = clampDifficultyLevel(numeric);
              }
            });
            if (Object.keys(bySport).length > 0) {
              setCreditFactorRestore({ expiresAt, bySport });
              if (expiresAt > now) {
                creditLockSnapshotExpiresAtRef.current = Math.max(
                  creditLockSnapshotExpiresAtRef.current,
                  expiresAt
                );
              }
            } else {
              await AsyncStorage.removeItem(STORAGE_KEYS.creditFactorRestore);
              setCreditFactorRestore(null);
            }
          } else {
            await AsyncStorage.removeItem(STORAGE_KEYS.creditFactorRestore);
            setCreditFactorRestore(null);
          }
        } catch (error) {
          console.warn("Failed to parse credit factor restore", error);
          await AsyncStorage.removeItem(STORAGE_KEYS.creditFactorRestore);
          setCreditFactorRestore(null);
        }
      } else {
        setCreditFactorRestore(null);
      }
      const motivationActionsRaw = await AsyncStorage.getItem(
        STORAGE_KEYS.motivationActions
      );
      let parsedCompletedMotivationActions = [];
      if (motivationActionsRaw) {
        try {
          const parsed = JSON.parse(motivationActionsRaw);
          if (Array.isArray(parsed)) {
            parsedCompletedMotivationActions = parsed;
          }
        } catch (error) {
          console.warn(
            "Failed to parse completed motivation actions",
            error
          );
        }
      }
      setCompletedMotivationActionIds(parsedCompletedMotivationActions);
      const motivationFunFactsRaw = await AsyncStorage.getItem(
        STORAGE_KEYS.motivationFunFactsUsed
      );
      let parsedUsedFunFacts = [];
      if (motivationFunFactsRaw) {
        try {
          const parsed = JSON.parse(motivationFunFactsRaw);
          if (Array.isArray(parsed)) {
            parsedUsedFunFacts = parsed;
          }
        } catch (error) {
          console.warn("Failed to parse used fun facts", error);
        }
      }
      setUsedFunFactIds(parsedUsedFunFacts);
      const setFactorPromptsRaw = await AsyncStorage.getItem(
        STORAGE_KEYS.setFactorPrompts
      );
      if (setFactorPromptsRaw) {
        try {
          const parsed = JSON.parse(setFactorPromptsRaw);
          if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
            setSetFactorPrompts(parsed);
          }
        } catch (error) {
          console.warn("Failed to parse set factor prompts", error);
        }
      }
      setHasLoaded(true);
    };
    load().catch((error) => {
      console.warn("Failed to load app data", error);
      setHasLoaded(true);
    });
  }, []);

  const consumeWorkoutOverlayOpen = async () => {
    if (!InstaControl?.getAndClearWorkoutOverlayOpenSportId) {
      return;
    }
    try {
      const sportId = await InstaControl.getAndClearWorkoutOverlayOpenSportId();
      if (!sportId) {
        return;
      }
      if (!hasLoaded) {
        setPendingOverlaySportId(sportId);
        return;
      }
      openSportFromOverlay(sportId);
    } catch (error) {
      console.warn("Failed to read workout overlay target", error);
    }
  };

  useEffect(() => {
    const subscription = AppState.addEventListener("change", (nextState) => {
      const active = nextState === "active";
      setIsAppActive(active);
      if (active) {
        consumeWorkoutOverlayOpen();
        if (runningRef.current && sessionStartRef.current) {
          const elapsed = Math.max(
            0,
            Math.floor((Date.now() - sessionStartRef.current) / 1000)
          );
          setSessionSeconds(elapsed);
        }
        if (workoutRunningRef.current && workoutStartRef.current) {
          const elapsedWorkout = Math.max(
            0,
            Math.floor((Date.now() - workoutStartRef.current) / 1000)
          );
          setWorkoutSeconds(elapsedWorkout);
        }
        refreshUsageState();
        refreshScreenTimeEntriesRef.current?.();
        refreshMainPermissions();
        refreshNotificationPermission();
      }
    });
    return () => {
      subscription.remove();
    };
  }, []);

  useEffect(() => {
    if (isAppActive) {
      consumeWorkoutOverlayOpen();
    }
  }, []);

  useEffect(() => {
    if (!pendingOverlaySportId || !hasLoaded) {
      return;
    }
    openSportFromOverlay(pendingOverlaySportId);
    setPendingOverlaySportId(null);
  }, [pendingOverlaySportId, hasLoaded, sports]);

  useEffect(() => {
    if (!isAppActive || !runningSportId || selectedSportId) {
      return;
    }
    const interval = setInterval(() => {
      consumeWorkoutOverlayOpen();
    }, 1000);
    return () => clearInterval(interval);
  }, [isAppActive, runningSportId, selectedSportId]);

  useEffect(() => {
    refreshMainPermissions();
  }, [refreshMainPermissions]);

  useEffect(() => {
    if (!running) {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
      return;
    }
    const updateElapsed = () => {
      if (!sessionStartRef.current) {
        sessionStartRef.current = Date.now();
      }
      const elapsed = Math.max(
        0,
        Math.floor((Date.now() - sessionStartRef.current) / 1000)
      );
      setSessionSeconds(elapsed);
    };
    updateElapsed();
    intervalRef.current = setInterval(updateElapsed, 1000);
    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
    };
  }, [running]);

  useEffect(() => {
    if (!InstaControl?.setWorkoutOverlayState) {
      return;
    }
    const startTs = sessionStartRef.current || 0;
    const isRunning = !!running && !!runningSportId;
    const shouldShow =
      isRunning && (!isAppActive || !selectedSportId);
    InstaControl.setWorkoutOverlayState(
      isRunning,
      shouldShow,
      runningSportId || "",
      runningSportLabel || "",
      startTs
    );
  }, [
    running,
    runningSportId,
    runningSportLabel,
    isAppActive,
    selectedSportId,
  ]);

  useEffect(() => {
    if (!runningSportId) {
      return;
    }
    const sport = sports.find((item) => item.id === runningSportId);
    if (!sport) {
      return;
    }
    const label = getSportLabel(sport);
    if (label !== runningSportLabel) {
      setRunningSportLabel(label);
    }
  }, [runningSportId, runningSportLabel, sports, language]);

  useEffect(() => {
    if (selectedSportId) {
      return;
    }
    setIsManualTimeModalOpen(false);
  }, [selectedSportId]);

  useEffect(() => {
    if (!workoutRunning) {
      if (workoutIntervalRef.current) {
        clearInterval(workoutIntervalRef.current);
        workoutIntervalRef.current = null;
      }
      return;
    }
    if (!workoutStartRef.current) {
      workoutStartRef.current = Date.now();
    }
    const updateWorkoutElapsed = () => {
      const elapsed = Math.max(
        0,
        Math.floor((Date.now() - (workoutStartRef.current || Date.now())) / 1000)
      );
      setWorkoutSeconds(elapsed);
    };
    updateWorkoutElapsed();
    workoutIntervalRef.current = setInterval(updateWorkoutElapsed, 1000);
    return () => {
      if (workoutIntervalRef.current) {
        clearInterval(workoutIntervalRef.current);
        workoutIntervalRef.current = null;
      }
    };
  }, [workoutRunning]);

  const androidNotificationsSupported =
    isAndroid && Number(Platform.Version) >= 33;
  const notificationsSupported = androidNotificationsSupported || isIos;
  const notificationStatusText = isIos
    ? t("label.notificationsStatusIos")
    : androidNotificationsSupported
    ? notificationsGranted
      ? t("label.active")
      : t("label.off")
    : t("label.notificationsNotRequired");
  const showNotificationAction = isIos || androidNotificationsSupported;

  useEffect(() => {
    if (
      !androidNotificationsSupported ||
      !notificationsGranted ||
      !workoutRunning
    ) {
      InstaControl?.clearWorkoutNotification?.();
      return;
    }
    const title = t("label.workoutRunning");
    const timerText = formatSeconds(workoutSeconds);
    InstaControl?.showWorkoutNotification?.(title, timerText);
  }, [
    androidNotificationsSupported,
    notificationsGranted,
    workoutRunning,
    workoutSeconds,
    t,
  ]);

  useEffect(() => {
    if (!isIos) {
      return;
    }
    if (!workoutRunning) {
      if (iosWorkoutNotificationHintShown) {
        setIosWorkoutNotificationHintShown(false);
      }
      return;
    }
    if (iosWorkoutNotificationHintShown) {
      return;
    }
    Alert.alert(
      t("label.iosWorkoutNotificationTitle"),
      t("label.iosWorkoutNotificationBody"),
      [
        {
          text: t("label.notificationsPromptCancel"),
          style: "cancel",
        },
        {
          text: t("label.notificationsButton"),
          onPress: openIosNotificationSettings,
        },
      ],
      { cancelable: true }
    );
    setIosWorkoutNotificationHintShown(true);
  }, [
    isIos,
    iosWorkoutNotificationHintShown,
    openIosNotificationSettings,
    t,
    workoutRunning,
  ]);

  useEffect(() => {
    if (!isAppActive) {
      return;
    }
    const usageInterval = setInterval(() => {
      refreshUsageState();
    }, 2000);
    return () => {
      clearInterval(usageInterval);
    };
  }, [isAppActive, permissionsCheckTick]);

  const saveSports = async (nextSports) => {
    const nextWithSick = ensureSickSport(nextSports);
    setSports(nextWithSick);
    const { map: normalizedSportColors, changed } = ensureSportColorLinks(
      nextWithSick,
      sportColorLinks
    );
    if (changed) {
      setSportColorLinks(normalizedSportColors);
      await persistStorageValue(
        STORAGE_KEYS.sportColors,
        JSON.stringify(normalizedSportColors),
        t("menu.sports")
      );
    }
    await persistStorageValue(
      STORAGE_KEYS.sports,
      JSON.stringify(nextWithSick),
      t("menu.sports")
    );
  };

  const saveCategories = async (nextCategories) => {
    setCategories(nextCategories);
    await persistStorageValue(
      STORAGE_KEYS.categories,
      JSON.stringify(nextCategories),
      t("label.categories")
    );
  };

  const createCategory = async (rawName) => {
    const name = rawName.trim();
    if (!name) {
      return;
    }
    const nextCategories = [
      ...categories,
      { id: generateCategoryId(), name, createdAt: Date.now() },
    ];
    await saveCategories(nextCategories);
    setNewCategoryName("");
  };

  const renameCategory = async (categoryId, rawName) => {
    const name = rawName.trim();
    if (!name) {
      return;
    }
    const nextCategories = categories.map((category) =>
      category.id === categoryId ? { ...category, name } : category
    );
    await saveCategories(nextCategories);
    setCategoryRenameId(null);
    setCategoryRenameValue("");
  };

  const assignSportCategory = async (sportId, categoryId) => {
    const nextSports = sports.map((sport) =>
      sport.id === sportId ? { ...sport, categoryId: categoryId || null } : sport
    );
    await saveSports(nextSports);
  };

  const startDeleteCategory = (categoryId) => {
    setCategoryPendingDeleteId(categoryId);
    setCategoryDeleteResolution("delete");
    setCategoryDeleteTargetId(null);
  };

  const cancelDeleteCategory = () => {
    setCategoryPendingDeleteId(null);
    setCategoryDeleteResolution("delete");
    setCategoryDeleteTargetId(null);
  };

  const confirmDeleteCategory = () => {
    const categoryId = categoryPendingDeleteId;
    if (!categoryId) {
      return;
    }
    const sportsInCategory = sports.filter(
      (sport) => sport.categoryId === categoryId
    );
    const performDelete = async () => {
      if (sportsInCategory.length > 0) {
        const nextSports = sports.map((sport) =>
          sport.categoryId === categoryId
            ? {
                ...sport,
                categoryId:
                  categoryDeleteResolution === "move"
                    ? categoryDeleteTargetId || null
                    : sport.categoryId,
                hidden:
                  categoryDeleteResolution === "delete"
                    ? true
                    : sport.hidden,
              }
            : sport
        );
        if (categoryDeleteResolution === "delete") {
          const deletableIds = new Set(
            sportsInCategory.filter(canDeleteSport).map((sport) => sport.id)
          );
          if (deletableIds.has(selectedSportId)) {
            setSelectedSportId(null);
          }
          await saveSports(
            nextSports.filter((sport) => !deletableIds.has(sport.id))
          );
        } else {
          await saveSports(nextSports);
        }
      }
      const nextCategories = categories.filter(
        (category) => category.id !== categoryId
      );
      await saveCategories(nextCategories);
      cancelDeleteCategory();
    };
    confirmAction(t("label.categoryDeleteFinalConfirm"), performDelete);
  };

  const updateSportColorLink = async (sportId, colorId) => {
    if (!sportId || !Number.isInteger(colorId)) {
      return;
    }
    const nextLinks = { ...sportColorLinks, [sportId]: colorId };
    setSportColorLinks(nextLinks);
    await persistStorageValue(
      STORAGE_KEYS.sportColors,
      JSON.stringify(nextLinks),
      t("menu.sports")
    );
  };

  const saveStats = async (nextStats) => {
    setStats(nextStats);
    await persistStorageValue(
      STORAGE_KEYS.stats,
      JSON.stringify(nextStats),
      t("menu.stats")
    );
  };

  const saveLogs = async (nextLogs) => {
    setLogs(nextLogs);
    await persistStorageValue(
      STORAGE_KEYS.logs,
      JSON.stringify(nextLogs),
      t("label.recentActivity")
    );
  };

  const saveSettings = async (nextSettings) => {
    setSettings(nextSettings);
    await persistStorageValue(
      STORAGE_KEYS.settings,
      JSON.stringify(nextSettings),
      t("menu.settings")
    );
  };

  const updateSportSortMode = async (nextMode) => {
    setSportSortMode(nextMode);
    if (settings?.sportSortMode === nextMode) {
      return;
    }
    await saveSettings({ ...settings, sportSortMode: nextMode });
  };

  const updateDayStat = (sportId, updater) => {
    const day = todayKey();
    setStats((prev) => {
      const nextStats = { ...prev };
      const sportStats = { ...(nextStats[sportId] || {}) };
      const dayStats = {
        reps: 0,
        seconds: 0,
        km: 0,
        screenSeconds: 0,
        ...(sportStats[day] || {}),
      };
      const updated = updater(dayStats);
      sportStats[day] = updated;
      nextStats[sportId] = sportStats;
      AsyncStorage.setItem(STORAGE_KEYS.stats, JSON.stringify(nextStats));
      return nextStats;
    });
  };

  const syncDayStatsFromEntries = (sportId, dayKey, entries) => {
    setStats((prev) => {
      const nextStats = { ...prev };
      const sportStats = { ...(nextStats[sportId] || {}) };
      const dayEntries = entries || [];
      const sport = sports.find((item) => item.id === sportId);
      const repsTotal = dayEntries.reduce((sum, entry) => sum + (entry.reps || 0), 0);
      const secondsTotal = dayEntries.reduce(
        (sum, entry) => sum + (entry.seconds || 0),
        0
      );
      const kmTotal = dayEntries.reduce((sum, entry) => sum + (entry.km || 0), 0);
      const screenSecondsTotal = dayEntries.reduce(
        (sum, entry) => sum + resolveEntryScreenSeconds(sport, entry),
        0
      );
      if (
        repsTotal <= 0 &&
        secondsTotal <= 0 &&
        kmTotal <= 0 &&
        screenSecondsTotal <= 0
      ) {
        delete sportStats[dayKey];
      } else {
        sportStats[dayKey] = {
          reps: repsTotal,
          seconds: secondsTotal,
          km: kmTotal,
          screenSeconds: screenSecondsTotal,
        };
      }
      if (Object.keys(sportStats).length === 0) {
        delete nextStats[sportId];
      } else {
        nextStats[sportId] = sportStats;
      }
      AsyncStorage.setItem(STORAGE_KEYS.stats, JSON.stringify(nextStats));
      return nextStats;
    });
  };

  const syncScreenTimeEntry = (sport, entry) => {
    if (!sport || !entry?.id || !InstaControl?.upsertScreenTimeEntry) {
      return;
    }
    const screenSeconds = resolveEntryScreenSeconds(sport, entry);
    InstaControl.upsertScreenTimeEntry(
      entry.id,
      sport.id,
      entry.ts,
      screenSeconds
    );
    addSyncedEntryIds([entry.id]);
    InstaControl?.updateOverallWidgets?.();
    if (isScreenTimeDetailsOpen) {
      refreshScreenTimeEntriesRef.current?.();
    }
  };

  const removeScreenTimeEntry = (entryId) => {
    if (!entryId || !InstaControl?.removeScreenTimeEntry) {
      return;
    }
    InstaControl.removeScreenTimeEntry(entryId);
    InstaControl?.updateOverallWidgets?.();
    if (isScreenTimeDetailsOpen) {
      refreshScreenTimeEntriesRef.current?.();
    }
  };

  const updateLogEntry = (sport, entryId, updater) => {
    if (!sport || !entryId) {
      return null;
    }
    let updatedEntry = null;
    setLogs((prev) => {
      const nextLogs = { ...prev };
      const sportLogs = { ...(nextLogs[sport.id] || {}) };
      Object.keys(sportLogs).forEach((dayKey) => {
        const dayEntries = [...(sportLogs[dayKey] || [])];
        const index = dayEntries.findIndex((entry) => entry.id === entryId);
        if (index < 0) {
          return;
        }
        const nextEntry = updater(dayEntries[index]);
        if (!nextEntry) {
          return;
        }
        dayEntries[index] = nextEntry;
        sportLogs[dayKey] = dayEntries;
        updatedEntry = nextEntry;
      });
      nextLogs[sport.id] = sportLogs;
      AsyncStorage.setItem(STORAGE_KEYS.logs, JSON.stringify(nextLogs));
      return nextLogs;
    });
    if (updatedEntry) {
      syncScreenTimeEntry(sport, updatedEntry);
      refreshUsageState();
    }
    return updatedEntry;
  };

  const updateSetFactorPrompt = (sportId, patch) => {
    setSetFactorPrompts((current) => {
      const next = {
        ...current,
        [sportId]: { ...(current[sportId] || {}), ...patch },
      };
      persistStorageValue(
        STORAGE_KEYS.setFactorPrompts,
        JSON.stringify(next),
        "set factor prompts"
      );
      return next;
    });
  };

  const applySuggestedFactor = async (sportId, factor) => {
    const nextSports = sports.map((item) =>
      item.id === sportId ? { ...item, difficultyLevel: factor } : item
    );
    await saveSports(nextSports);
  };

  const getSetTargetForSport = (sportId) =>
    resolveSetTargetSeconds(
      settings.setTargetSeconds,
      computeSetScreenAverage(logs, sports, sportId)
    );

  const maybeSuggestSetFactor = (sport, newEntry) => {
    if (
      !screenTimeFeaturesEnabled ||
      difficultyLockActive ||
      tutorialActive ||
      !isFactorRelevantSport(sport)
    ) {
      return false;
    }
    const promptState = setFactorPrompts[sport.id] || {};
    if (promptState.never) {
      return false;
    }
    const sinceTs = Number(promptState.lastTs) || 0;
    const sets = [
      ...flattenSportEntries(logs, sport.id).filter(
        (entry) => entry?.id !== newEntry.id
      ),
      newEntry,
    ]
      .filter((entry) => entry && (entry.ts || 0) > sinceTs)
      .sort((a, b) => (b.ts || 0) - (a.ts || 0));
    if (sets.length < SET_FACTOR_CHECK_SETS) {
      return false;
    }
    const suggestion = evaluateSetFactor(
      sport,
      sets,
      getSetTargetForSport(sport.id)
    );
    if (!suggestion) {
      return false;
    }
    const remember = (patch = {}) =>
      updateSetFactorPrompt(sport.id, { lastTs: suggestion.lastTs, ...patch });
    Alert.alert(
      t("label.setFactorSuggestTitle"),
      t(
        suggestion.direction === "tooEasy"
          ? "label.setFactorSuggestBodyEasy"
          : "label.setFactorSuggestBodyHard",
        {
          sport: getSportLabel(sport),
          sets: SET_FACTOR_CHECK_SETS,
          earned: formatScreenTime(suggestion.averageSeconds),
          target: formatScreenTime(suggestion.targetSeconds),
          current: suggestion.currentFactor,
          factor: suggestion.suggestedFactor,
        }
      ),
      [
        {
          text: t("label.setFactorSuggestNever"),
          style: "destructive",
          onPress: () => remember({ never: true }),
        },
        {
          text: t("label.setFactorSuggestLater"),
          style: "cancel",
          onPress: () => remember(),
        },
        {
          text: t("label.setFactorSuggestApply"),
          onPress: async () => {
            remember();
            await applySuggestedFactor(sport.id, suggestion.suggestedFactor);
          },
        },
      ],
      { cancelable: false }
    );
    return true;
  };

  const addLogEntry = (sport, entry) => {
    if (!sport) {
      return;
    }
    const incrementalTimeEnabled =
      sport.type === "time" && Boolean(entry.incrementalTimeEnabled);
    const nextEntry = {
      id: entry.id || generateLogId(),
      ts: entry.ts || Date.now(),
      reps: entry.reps || 0,
      seconds: entry.seconds || 0,
      km: sport.type === "time" ? parsePositiveNumber(entry.km) : 0,
      weight: entry.weight || 0,
      incrementalTimeEnabled,
      incrementalTimeFactor: incrementalTimeEnabled
        ? clampIncrementalTimeFactor(
            entry.incrementalTimeFactor ?? incrementalTimeFactorForSport(sport)
          )
        : undefined,
    };
    nextEntry.screenSeconds =
      Number.isFinite(entry.screenSeconds) && entry.screenSeconds >= 0
        ? entry.screenSeconds
        : screenSecondsForEntry(sport, nextEntry);
    const day = dateKeyFromDate(nextEntry.ts);
    let capturedNextLogs = null;
    setLogs((prev) => {
      const nextLogs = { ...prev };
      const sportLogs = { ...(nextLogs[sport.id] || {}) };
      const dayLogs = [...(sportLogs[day] || [])];
      dayLogs.push(nextEntry);
      sportLogs[day] = dayLogs;
      nextLogs[sport.id] = sportLogs;
      AsyncStorage.setItem(STORAGE_KEYS.logs, JSON.stringify(nextLogs));
      capturedNextLogs = nextLogs;
      return nextLogs;
    });
    syncScreenTimeEntry(sport, nextEntry);
    refreshUsageState();
    if (maybeSuggestSetFactor(sport, nextEntry)) {
      return nextEntry;
    }
    if (capturedNextLogs && !difficultyLockActive) {
      const now = Date.now();
      if (now - lastBalanceSuggestionRef.current > BALANCE_COOLDOWN_MS) {
        const suggestion = detectBalanceSuggestion(capturedNextLogs, sports, now);
        if (suggestion) {
          lastBalanceSuggestionRef.current = now;
          const labelHigh = getSportLabel(suggestion.sportHigh);
          const labelLow = getSportLabel(suggestion.sportLow);
          const ssPerUnit = (r) => formatSeconds(Math.round(r));
          Alert.alert(
            t("label.balanceSuggestTitle"),
            t("label.balanceSuggestBody", {
              high: labelHigh,
              low: labelLow,
              rateHigh: ssPerUnit(suggestion.rateHigh),
              rateLow: ssPerUnit(suggestion.rateLow),
              factor: suggestion.suggestedFactor,
            }),
            [
              { text: t("label.cancel"), style: "cancel" },
              {
                text: t("label.balanceSuggestApply"),
                onPress: async () => {
                  const nextSports = sports.map((s) =>
                    s.id === suggestion.sportLow.id
                      ? { ...s, difficultyLevel: suggestion.suggestedFactor }
                      : s
                  );
                  await saveSports(nextSports);
                },
              },
            ]
          );
        }
      }
    }
    return nextEntry;
  };

  const syncScreenTimeEntries = useCallback(() => {
    if (!InstaControl?.upsertScreenTimeEntry) {
      return;
    }
    if (sports.length === 0) {
      return;
    }
    const sportMap = new Map(sports.map((sport) => [sport.id, sport]));
    const toSync = [];
    Object.entries(logs || {}).forEach(([sportId, sportLogs]) => {
      const sport = sportMap.get(sportId);
      if (!sport) {
        return;
      }
      Object.values(sportLogs || {}).forEach((dayEntries) => {
        (dayEntries || []).forEach((entry) => {
          if (!entry?.id || !entry?.ts) {
            return;
          }
          if (screenTimeSyncedEntryIdsRef.current.has(entry.id)) {
            return;
          }
          const screenSeconds = Number.isFinite(entry.screenSeconds)
            ? entry.screenSeconds
            : screenSecondsForEntry(sport, entry);
          InstaControl.upsertScreenTimeEntry(
            entry.id,
            sport.id,
            entry.ts,
            screenSeconds
          );
          toSync.push(entry.id);
        });
      });
    });
    if (toSync.length > 0) {
      addSyncedEntryIds(toSync);
    }
  }, [logs, sports, addSyncedEntryIds]);

  useEffect(() => {
    if (!InstaControl?.upsertScreenTimeEntry) {
      return;
    }
    syncScreenTimeEntries();
    if (InstaControl?.updateOverallWidgets) {
      InstaControl.updateOverallWidgets();
    }
    refreshUsageState();
  }, [logs, sports, syncScreenTimeEntries]);

  const adjustLogsToTarget = (sport, dayKey, targetValue) => {
    if (!sport) {
      return;
    }
    setLogs((prev) => {
      const nextLogs = { ...prev };
      const sportLogs = { ...(nextLogs[sport.id] || {}) };
      const dayLogs = [...(sportLogs[dayKey] || [])].sort((a, b) => a.ts - b.ts);
      let total =
        sport.type === "reps"
          ? dayLogs.reduce((sum, e) => sum + (e.reps || 0), 0)
          : dayLogs.reduce((sum, e) => sum + (e.seconds || 0), 0);
      let remaining = Math.max(0, targetValue);
      if (total <= remaining) {
        return prev;
      }
      const removedIds = [];
      const updatedEntries = [];
      for (let i = dayLogs.length - 1; i >= 0; i -= 1) {
        const entry = dayLogs[i];
        const value =
          sport.type === "reps" ? entry.reps || 0 : entry.seconds || 0;
        if (remaining <= 0) {
          removedIds.push(entry.id);
          dayLogs.splice(i, 1);
          continue;
        }
        if (value <= remaining) {
          remaining -= value;
        } else {
          const reduced = remaining;
          if (sport.type === "reps") {
            entry.reps = reduced;
          } else {
            const previousSeconds = entry.seconds || 0;
            entry.seconds = reduced;
            entry.km = scaleKmForSeconds(entry.km || 0, previousSeconds, reduced);
          }
          entry.screenSeconds = screenSecondsForEntry(sport, entry);
          updatedEntries.push(entry);
          remaining = 0;
        }
      }
      if (dayLogs.length === 0) {
        delete sportLogs[dayKey];
      } else {
        sportLogs[dayKey] = dayLogs;
      }
      if (Object.keys(sportLogs).length === 0) {
        delete nextLogs[sport.id];
      } else {
        nextLogs[sport.id] = sportLogs;
      }
      AsyncStorage.setItem(STORAGE_KEYS.logs, JSON.stringify(nextLogs));
      removedIds.forEach((entryId) => removeScreenTimeEntry(entryId));
      updatedEntries.forEach((entry) => syncScreenTimeEntry(sport, entry));
      if (removedIds.length > 0 || updatedEntries.length > 0) {
        refreshUsageState();
      }
      syncDayStatsFromEntries(sport.id, dayKey, dayLogs);
      return nextLogs;
    });
  };

  const deleteLogGroup = (sportId, dayKey, group, type) => {
    let nextDayLogs = null;
    let removedIds = [];
    setLogs((prev) => {
      const nextLogs = { ...prev };
      const sportLogs = { ...(nextLogs[sportId] || {}) };
      const dayLogs = [...(sportLogs[dayKey] || [])];
      if (dayLogs.length === 0) {
        return prev;
      }
      removedIds = dayLogs
        .filter((entry) => entry.ts >= group.startTs && entry.ts <= group.endTs)
        .map((entry) => entry.id);
      const filtered = dayLogs.filter(
        (entry) => entry.ts < group.startTs || entry.ts > group.endTs
      );
      if (filtered.length === dayLogs.length) {
        return prev;
      }
      nextDayLogs = filtered;
      if (filtered.length === 0) {
        delete sportLogs[dayKey];
      } else {
        sportLogs[dayKey] = filtered;
      }
      if (Object.keys(sportLogs).length === 0) {
        delete nextLogs[sportId];
      } else {
        nextLogs[sportId] = sportLogs;
      }
      AsyncStorage.setItem(STORAGE_KEYS.logs, JSON.stringify(nextLogs));
      removedIds.forEach((entryId) => removeScreenTimeEntry(entryId));
      if (removedIds.length > 0) {
        refreshUsageState();
      }
      syncDayStatsFromEntries(sportId, dayKey, nextDayLogs);
      return nextLogs;
    });
  };

  const decrementLogGroup = (sport, dayKey, group) => {
    if (!sport) {
      return;
    }
    let removedEntryId = null;
    let updatedEntry = null;
    setLogs((prev) => {
      const nextLogs = { ...prev };
      const sportLogs = { ...(nextLogs[sport.id] || {}) };
      const dayLogs = [...(sportLogs[dayKey] || [])];
      if (dayLogs.length === 0) {
        return prev;
      }
      const candidates = dayLogs
        .filter((entry) => entry.ts >= group.startTs && entry.ts <= group.endTs)
        .sort((a, b) => b.ts - a.ts);
      if (candidates.length === 0) {
        return prev;
      }
      const target = candidates[0];
      const index = dayLogs.findIndex((entry) => entry.id === target.id);
      if (index < 0) {
        return prev;
      }
      const entry = { ...dayLogs[index] };
      if (sport.type === "reps") {
        const nextReps = Math.max(0, (entry.reps || 0) - 1);
        if (nextReps <= 0) {
          removedEntryId = entry.id;
          dayLogs.splice(index, 1);
        } else {
          entry.reps = nextReps;
          entry.screenSeconds = screenSecondsForEntry(sport, entry);
          dayLogs[index] = entry;
          updatedEntry = entry;
        }
      } else {
        const nextSeconds = Math.max(0, (entry.seconds || 0) - 60);
        if (nextSeconds <= 0) {
          removedEntryId = entry.id;
          dayLogs.splice(index, 1);
        } else {
          const previousSeconds = entry.seconds || 0;
          entry.seconds = nextSeconds;
          entry.km = scaleKmForSeconds(entry.km || 0, previousSeconds, nextSeconds);
          entry.screenSeconds = screenSecondsForEntry(sport, entry);
          dayLogs[index] = entry;
          updatedEntry = entry;
        }
      }
      if (dayLogs.length === 0) {
        delete sportLogs[dayKey];
      } else {
        sportLogs[dayKey] = dayLogs;
      }
      if (Object.keys(sportLogs).length === 0) {
        delete nextLogs[sport.id];
      } else {
        nextLogs[sport.id] = sportLogs;
      }
      AsyncStorage.setItem(STORAGE_KEYS.logs, JSON.stringify(nextLogs));
      if (removedEntryId) {
        removeScreenTimeEntry(removedEntryId);
      }
      if (updatedEntry) {
        syncScreenTimeEntry(sport, updatedEntry);
      }
      if (removedEntryId || updatedEntry) {
        refreshUsageState();
      }
      syncDayStatsFromEntries(sport.id, dayKey, dayLogs);
      return nextLogs;
    });
  };

  const updateSpecificDayStat = (sportId, dayKey, updater) => {
    setStats((prev) => {
      const nextStats = { ...prev };
      const sportStats = { ...(nextStats[sportId] || {}) };
      const current = {
        reps: 0,
        seconds: 0,
        km: 0,
        screenSeconds: 0,
        ...(sportStats[dayKey] || {}),
      };
      const updated = updater(current);
      if (
        (updated.reps || 0) <= 0 &&
        (updated.seconds || 0) <= 0 &&
        (updated.km || 0) <= 0
      ) {
        delete sportStats[dayKey];
      } else {
        sportStats[dayKey] = updated;
      }
      if (Object.keys(sportStats).length === 0) {
        delete nextStats[sportId];
      } else {
        nextStats[sportId] = sportStats;
      }
      AsyncStorage.setItem(STORAGE_KEYS.stats, JSON.stringify(nextStats));
      return nextStats;
    });
  };

  const clearAllStatsForSport = async (sportId) => {
    const nextStats = { ...stats };
    delete nextStats[sportId];
    await saveStats(nextStats);
    const nextLogs = { ...logs };
    delete nextLogs[sportId];
    await saveLogs(nextLogs);
    if (InstaControl?.clearScreenTimeEntriesForSport) {
      InstaControl.clearScreenTimeEntriesForSport(sportId);
      InstaControl?.updateOverallWidgets?.();
      refreshUsageState();
    }
  };

  const clearAllStats = async () => {
    await saveStats({});
    await saveLogs({});
    await AsyncStorage.multiRemove([
      STORAGE_KEYS.carryover,
      STORAGE_KEYS.carryoverDay,
      STORAGE_KEYS.usageSnapshot,
      STORAGE_KEYS.screenTimeSyncedEntries,
    ]);
    setUsageSnapshots([]);
    usageSnapshotsRef.current = [];
    screenTimeSyncedEntryIdsRef.current = new Set();
    if (InstaControl?.clearAllScreenTimeEntries) {
      InstaControl.clearAllScreenTimeEntries();
      InstaControl?.updateOverallWidgets?.();
      refreshUsageState();
    }
  };

  const resetAllData = async () => {
    const nextSports = createDefaultPresetSports();
    const { normalized: normalizedSportsRaw } = normalizeSports(nextSports);
    const { list: normalizedSports } = assignDefaultCategoriesToSports(
      normalizedSportsRaw,
      categories
    );
    await AsyncStorage.multiRemove([
      STORAGE_KEYS.sports,
      STORAGE_KEYS.stats,
      STORAGE_KEYS.settings,
      STORAGE_KEYS.carryover,
      STORAGE_KEYS.carryoverDay,
      STORAGE_KEYS.usageSnapshot,
      STORAGE_KEYS.screenTimeSyncedEntries,
      STORAGE_KEYS.logs,
      STORAGE_KEYS.tutorialSeen,
      STORAGE_KEYS.workouts,
      STORAGE_KEYS.permissions,
      STORAGE_KEYS.accessibilityDisclosure,
      STORAGE_KEYS.usagePermissions,
      STORAGE_KEYS.notificationsPermissions,
      STORAGE_KEYS.creditLockMinimums,
      STORAGE_KEYS.creditFactorRestore,
    ]);
    screenTimeSyncedEntryIdsRef.current = new Set();
    await saveSports(normalizedSports);
    await saveStats({});
    await saveLogs({});
    await saveSettings(DEFAULT_SETTINGS);
    sessionStartRef.current = null;
    workoutStartRef.current = null;
    setRunning(false);
    setRunningSportId(null);
    setRunningSportLabel("");
    setSessionSeconds(0);
    setWorkoutRunning(false);
    setWorkoutSeconds(0);
    setWorkoutSessionCount(0);
    setCurrentWorkout(null);
    setWorkoutHistory([]);
    setWorkoutDetailId(null);
    setLanguage(DEFAULT_SETTINGS.language);
    setSportSortMode(DEFAULT_SETTINGS.sportSortMode);
    setSelectedSportId(null);
    setStatsSportId(null);
    setStatsDayKey(null);
    setOverallStatsOpen(false);
    setOverallDayKey(null);
    setStatsEditMode(false);
    setPermissionsPrompted(false);
    setUsagePermissionsPrompted(false);
    setAccessibilityDisclosureAccepted(false);
    setNotificationsPrompted(false);
    setPrefaceDelayInput(String(DEFAULT_SETTINGS.prefaceDelaySeconds));
    setShowLanguageMenu(false);
    setInstalledApps([]);
    setAppSearch("");
    setAppUsageMap({});
    setTutorialSeen(false);
    setTutorialStepIndex(null);
    setTutorialTarget(null);
    setUsageState({
      remainingSeconds: 0,
      usedSeconds: 0,
      day: todayKey(),
      remainingBySport: {},
      entryCount: 0,
      carryoverSeconds: 0,
      usedByApp: {},
      creditPenaltyMultiplier: 1,
      creditLockExpiresAt: 0,
    });
    setUsageSnapshots([]);
    usageSnapshotsRef.current = [];
    setCreditLockMinimums({});
    setCreditFactorRestore(null);
    creditLockSnapshotExpiresAtRef.current = 0;
    if (InstaControl?.setControlledApps) {
      InstaControl.setControlledApps([]);
    }
    if (InstaControl?.clearAppData) {
      InstaControl.clearAppData();
    }
    if (InstaControl?.clearAllScreenTimeEntries) {
      InstaControl.clearAllScreenTimeEntries();
      InstaControl?.updateOverallWidgets?.();
    }
    await checkAccessibility();
    await checkUsageAccess();
    await refreshNotificationPermission();
    refreshUsageState();
  };

  const openSportModal = (sport = null) => {
    const linkedColorId =
      sport && Number.isInteger(sportColorLinks?.[sport.id])
        ? sportColorLinks[sport.id]
        : pickRandomSportColorId();
    setSportModalColorId(linkedColorId);
    if (sport) {
      const rateMinutes =
        sport.type === "reps"
          ? Math.max(0, Number(sport.screenSecondsPerUnit) || 0) / 60
          : Math.max(0, Number(sport.screenSecondsPerUnit) || 0);
      setEditingSportId(sport.id);
      setNewName(getSportLabel(sport));
      setNewType(sport.type);
      setNewIcon(sport.icon || "");
      setNewRateMinutes(String(rateMinutes || getDefaultRateMinutes(sport.type)));
      setNewWeightExercise(!!sport.weightExercise);
      setNewIncrementalTimeEnabled(isIncrementalTimeSport(sport));
      setNewIncrementalTimeFactor(incrementalTimeFactorForSport(sport));
      setNewDifficultyLevel(difficultyLevelForSport(sport));
      setSelectedStandardSportId(sport.standardSportId ?? null);
      setIsCustomSportMode(!sport.standardSportId);
      setNewCategoryId(sport.categoryId || null);
    } else {
      setEditingSportId(null);
      setNewName("");
      setNewType("reps");
      setNewIcon("");
      setNewRateMinutes(String(getDefaultRateMinutes("reps")));
      setNewWeightExercise(false);
      setNewIncrementalTimeEnabled(false);
      setNewIncrementalTimeFactor(DEFAULT_INCREMENTAL_TIME_FACTOR);
      setNewDifficultyLevel(DEFAULT_DIFFICULTY);
      setSelectedStandardSportId(null);
      setIsCustomSportMode(true);
      setNewCategoryId(
        homeCategoryFilterId && homeCategoryFilterId !== "__none__"
          ? homeCategoryFilterId
          : null
      );
      maybeAdvanceTutorial("openAddSport");
    }
    setShowIconInput(false);
    setCategoryPickerOpen(false);
    setIsSportModalOpen(true);
  };

  const closeSportModal = () => {
    setIsSportModalOpen(false);
    setEditingSportId(null);
    setShowIconInput(false);
    setCustomSuggestionUsed(false);
    setColorPickerVisible(false);
  };

  const handleIncreaseDifficulty = () => {
    if (!motivationSport) {
      return;
    }
    openSportModal(motivationSport);
  };

  const saveSportModal = async () => {
    const trimmed = newName.trim();
    if (!trimmed) {
      return;
    }
    const icon = normalizeIcon(newIcon) || DEFAULT_ICON;
    const rateMinutes = parseRateMinutes(
      newRateMinutes,
      getDefaultRateMinutes(newType)
    );
    const screenSecondsPerUnit =
      newType === "reps" ? rateMinutes * 60 : rateMinutes;
    const weightMode = newType === "reps" && newWeightExercise;
    const incrementalTimeEnabled =
      newType === "time" ? newIncrementalTimeEnabled : false;
    const incrementalTimeFactor =
      newType === "time"
        ? clampIncrementalTimeFactor(newIncrementalTimeFactor)
        : DEFAULT_INCREMENTAL_TIME_FACTOR;
    const parsedDifficulty = clampDifficultyLevel(newDifficultyLevel);
    const lockedCurrentDifficulty =
      editingSportId && difficultyLockActive
        ? difficultyLevelForSport(
            sports.find((entry) => entry.id === editingSportId)
          )
        : null;
    const minimumDifficulty =
      editingSportId && difficultyLockActive && Number.isFinite(editingDifficultyMinimum)
        ? editingDifficultyMinimum
        : null;
    const safeDifficulty =
      Number.isFinite(lockedCurrentDifficulty)
        ? lockedCurrentDifficulty
        : minimumDifficulty == null
        ? parsedDifficulty
        : Math.max(parsedDifficulty, minimumDifficulty);
    if (editingSportId) {
      const nextSports = sports.map((sport) => {
        if (sport.id !== editingSportId) {
          return sport;
        }
        const keepPresetKey =
          sport.presetKey && trimmed === getSportLabel(sport)
            ? sport.presetKey
            : undefined;
        return {
          ...sport,
          name: trimmed,
          type: newType,
          icon,
          screenSecondsPerUnit,
          presetKey: keepPresetKey,
          weightExercise: weightMode,
          incrementalTimeEnabled,
          incrementalTimeFactor,
          difficultyLevel: safeDifficulty,
          standardSportId: selectedStandardSportId ?? sport.standardSportId,
          categoryId:
            newCategoryId ||
            findDefaultCategoryIdForKind(
              categories,
              trainingTypeForSport({ standardSportId: selectedStandardSportId })
            ) ||
            null,
        };
      });
      await saveSports(nextSports);
      await updateSportColorLink(editingSportId, sportModalColorId);
    } else {
      const newSport = {
        id: generateId(),
        name: trimmed,
        type: newType,
        hidden: false,
        icon,
        screenSecondsPerUnit,
        createdAt: Date.now(),
        weightExercise: weightMode,
        incrementalTimeEnabled,
        incrementalTimeFactor,
        difficultyLevel: safeDifficulty,
        standardSportId: selectedStandardSportId ?? undefined,
        categoryId:
          newCategoryId ||
          findDefaultCategoryIdForKind(
            categories,
            trainingTypeForSport({ standardSportId: selectedStandardSportId })
          ) ||
          null,
      };
      await saveSports([newSport, ...sports]);
      await updateSportColorLink(newSport.id, sportModalColorId);
      markMotivationActionCompleted("newSport");
      if (tutorialActive && tutorialStep?.id === "createSportSave") {
        setTutorialWaitingForSportCreation(true);
        maybeAdvanceTutorial("saveSport");
      }
    }
    closeSportModal();
  };

  const findSimilarExistingSport = (name, standardSportId) =>
    sports.find((sport) => {
      if (!sport || sport.system) {
        return false;
      }
      if (standardSportId && sport.standardSportId === standardSportId) {
        return true;
      }
      return (
        areSportNamesSimilar(name, getSportLabel(sport)) ||
        areSportNamesSimilar(name, sport.name)
      );
    }) || null;

  const useExistingSport = async (sport) => {
    closeSportModal();
    if (sport.hidden) {
      await handleHideSport(sport.id, false);
    }
    handleSelectSport(sport.id);
  };

  const requestSaveSportModal = () => {
    const trimmed = newName.trim();
    if (!trimmed) {
      Alert.alert(t("label.sportNameMissingTitle"), t("label.sportNameMissingBody"));
      return;
    }
    const similar =
      !editingSportId && !tutorialActive
        ? findSimilarExistingSport(trimmed, selectedStandardSportId)
        : null;
    if (!similar) {
      saveSportModal();
      return;
    }
    Alert.alert(
      t("label.similarSportTitle"),
      t("label.similarSportBody", { name: getSportLabel(similar) }),
      [
        { text: t("label.cancel"), style: "cancel" },
        {
          text: t("label.similarSportUseExisting"),
          onPress: () => useExistingSport(similar),
        },
        {
          text: t("label.similarSportCreateAnyway"),
          onPress: () => saveSportModal(),
        },
      ]
    );
  };

  const handleHideSport = async (sportId, hidden) => {
    const nextSports = sports.map((sport) =>
      sport.id === sportId ? { ...sport, hidden } : sport
    );
    await saveSports(nextSports);
  };

  const handleDeleteSport = async (sportId) => {
    const sport = sports.find((entry) => entry.id === sportId);
    if (sport && !canDeleteSport(sport)) {
      return;
    }
    const nextSports = sports.filter((sport) => sport.id !== sportId);
    await saveSports(nextSports);
    if (selectedSportId === sportId) {
      setSelectedSportId(null);
    }
  };

  const openWorkoutDetail = (sessionId) => {
    setWorkoutDetailId(sessionId);
    setIsWorkoutDetailOpen(true);
  };

  const closeWorkoutDetail = () => {
    setIsWorkoutDetailOpen(false);
    setWorkoutDetailId(null);
  };

  const moveSport = async (sportId, direction) => {
    const currentIndex = sports.findIndex((sport) => sport.id === sportId);
    if (currentIndex === -1 || direction === 0) {
      return;
    }
    const isHidden = sports[currentIndex].hidden;
    const step = direction > 0 ? 1 : -1;
    let targetIndex = currentIndex + step;
    while (
      targetIndex >= 0 &&
      targetIndex < sports.length &&
      sports[targetIndex].hidden !== isHidden
    ) {
      targetIndex += step;
    }
    if (targetIndex < 0 || targetIndex >= sports.length) {
      return;
    }
    const nextSports = [...sports];
    [nextSports[currentIndex], nextSports[targetIndex]] = [
      nextSports[targetIndex],
      nextSports[currentIndex],
    ];
    await saveSports(nextSports);
  };

  const checkAccessibility = async () => {
    if (!InstaControl?.isAccessibilityEnabled) {
      return;
    }
    const enabled = await InstaControl.isAccessibilityEnabled();
    setNeedsAccessibility(!enabled);
    setPermissionsCheckTick((tick) => tick + 1);
  };

  const checkUsageAccess = async () => {
    if (!InstaControl?.hasUsageAccess) {
      return true;
    }
    const hasAccess = await InstaControl.hasUsageAccess();
    setUsageAccessGranted(!!hasAccess);
    return !!hasAccess;
  };

  const checkBatteryOptimization = async () => {
    if (!InstaControl?.isIgnoringBatteryOptimizations) {
      return true;
    }
    try {
      const ignored = await InstaControl.isIgnoringBatteryOptimizations();
      setBatteryOptimizationIgnored(!!ignored);
      return !!ignored;
    } catch (error) {
      console.warn("isIgnoringBatteryOptimizations failed", error);
      return true;
    }
  };

  const refreshIosScreenTimeSetup = useCallback(() => {
    if (!iosScreenTimeEnabled) {
      return;
    }
    const authorized = iosScreenTime.isAuthorized();
    const selection = iosScreenTime.getSelectionSummary();
    setIosScreenTimeSetupNeeded(!authorized || selection.total === 0);
  }, []);

  const checkServiceHealth = async () => {
    if (!isAndroid || !InstaControl?.getServiceHealth) {
      return null;
    }
    try {
      const health = await InstaControl.getServiceHealth();
      setServiceHealth(health || null);
      // Erst warnen, wenn dasselbe Problem zweimal hintereinander gemeldet wird.
      // Einzelne Aussetzer (Neustart des Dienstes, langsamer Herzschlag) sind
      // normal und lösten vorher eine Warnung aus, die ständig kam und ging.
      const issue = getServiceIssue(health);
      const serious = issue === "notBound" || issue === "stale" ? issue : null;
      if (serious && serviceIssueCandidateRef.current === serious) {
        setConfirmedServiceIssue(serious);
      } else if (!serious) {
        setConfirmedServiceIssue(null);
      }
      serviceIssueCandidateRef.current = serious;
      return health;
    } catch (error) {
      console.warn("getServiceHealth failed", error);
      return null;
    }
  };

  const openBatteryOptimizationSettings = () => {
    if (InstaControl?.requestIgnoreBatteryOptimizations) {
      InstaControl.requestIgnoreBatteryOptimizations();
    }
  };

  const refreshMainPermissions = useCallback(async () => {
    try {
      await checkAccessibility();
    } catch (error) {
      console.warn("checkAccessibility failed", error);
    }
    try {
      await checkUsageAccess();
    } catch (error) {
      console.warn("checkUsageAccess failed", error);
    }
    try {
      await checkBatteryOptimization();
    } catch (error) {
      console.warn("checkBatteryOptimization failed", error);
    }
    await checkServiceHealth();
    refreshIosScreenTimeSetup();
  }, []);

  const refreshUsageState = async () => {
    if (!InstaControl?.getUsageState) {
      return;
    }
    const state = await InstaControl.getUsageState();
    if (state) {
      const stateRemaining =
        typeof state.remainingSeconds === "number"
          ? state.remainingSeconds
          : null;
      const fallbackRemaining =
        stateRemaining === null
          ? rollingScreenSecondsTotal(logs, sports)
          : 0;
      setUsageState({
        remainingSeconds: Math.max(
          stateRemaining ?? 0,
          fallbackRemaining
        ),
        usedSeconds: state.usedSeconds || 0,
        day: state.day || todayKey(),
        remainingBySport: state.remainingBySport || {},
        entryCount: state.entryCount || 0,
        carryoverSeconds: state.carryoverSeconds || 0,
        usedByApp: state.usedByApp || {},
        creditPenaltyMultiplier:
          Number.isFinite(state.creditPenaltyMultiplier)
            ? state.creditPenaltyMultiplier
            : 1,
        creditLockExpiresAt:
          Number.isFinite(state.creditLockExpiresAt)
            ? state.creditLockExpiresAt
            : 0,
        creditsToday: Number(state.creditsToday) || 0,
        creditHistory: Array.isArray(state.creditHistory)
          ? state.creditHistory
          : [],
      });
    }
  };

  useEffect(() => {
    if (!isAndroid || !usageState.day) {
      return;
    }
    const now = Date.now();
    const nextSnapshot = {
      ts: now,
      dayKey: usageState.day,
      usedSeconds: Math.max(0, Number(usageState.usedSeconds) || 0),
      usedByApp: sanitizeUsageByAppMap(usageState.usedByApp),
    };
    const bucket = Math.floor(now / USAGE_SNAPSHOT_INTERVAL_MS);
    const currentSnapshots = usageSnapshotsRef.current;
    const lastSnapshot = currentSnapshots[currentSnapshots.length - 1];
    const lastBucket = lastSnapshot
      ? Math.floor(lastSnapshot.ts / USAGE_SNAPSHOT_INTERVAL_MS)
      : null;
    const shouldReplaceLast = lastBucket === bucket;
    const baseSnapshots = shouldReplaceLast
      ? currentSnapshots.slice(0, -1)
      : currentSnapshots;
    const nextSnapshots = normalizeUsageSnapshots(
      [...baseSnapshots, nextSnapshot],
      now
    );
    const previousSerialized = JSON.stringify(currentSnapshots);
    const nextSerialized = JSON.stringify(nextSnapshots);
    if (previousSerialized === nextSerialized) {
      return;
    }
    usageSnapshotsRef.current = nextSnapshots;
    setUsageSnapshots(nextSnapshots);
    AsyncStorage.setItem(
      STORAGE_KEYS.usageSnapshot,
      JSON.stringify(nextSnapshots)
    ).catch((error) => {
      console.warn("Failed to save usage snapshots", error);
    });
  }, [isAndroid, usageState.day, usageState.usedByApp, usageState.usedSeconds]);

  const refreshScreenTimeEntries = useCallback(async () => {
    if (!InstaControl?.getScreenTimeEntries) {
      setScreenTimeEntries([]);
      return;
    }
    try {
      const entries = await InstaControl.getScreenTimeEntries();
      setScreenTimeEntries(entries || []);
    } catch (error) {
      console.warn("getScreenTimeEntries failed", error);
      setScreenTimeEntries([]);
    }
  }, []);
  refreshScreenTimeEntriesRef.current = refreshScreenTimeEntries;

  const refreshNotificationPermission = async () => {
    if (!isAndroid) {
      return;
    }
    if (Number(Platform.Version) < 33) {
      return;
    }
    const granted = await PermissionsAndroid.check(
      PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS
    );
    setNotificationsGranted(!!granted);
  };

  const showPermissionInstruction = (titleKey, bodyKey) => {
    Alert.alert(t(titleKey), t(bodyKey));
  };

  const showWidgetInstructions = useCallback(() => {
    Alert.alert(t("label.widget"), t("label.widgetInstructions"));
  }, [t]);

  const requestWidgetPin = useCallback(
    (widgetId, widgetLabel) => {
      if (InstaControl?.requestPinWidget) {
        InstaControl.requestPinWidget(widgetId, widgetLabel);
        return;
      }
      showWidgetInstructions();
    },
    [showWidgetInstructions]
  );

  const IOS_ACCESSIBILITY_SETTINGS_URL =
    "App-Prefs:root=General&path=ACCESSIBILITY";
  const IOS_SCREEN_TIME_SETTINGS_URL = "App-Prefs:root=SCREEN_TIME";

  const openFeedbackEmail = useCallback(async () => {
    const url = `mailto:${FEEDBACK_EMAIL}?subject=${encodeURIComponent(
      t("label.feedbackEmailSubject")
    )}`;
    try {
      const supported = await Linking.canOpenURL(url);
      if (!supported) {
        Alert.alert(
          t("label.feedbackEmailUnavailableTitle"),
          t("label.feedbackEmailUnavailableBody", { email: FEEDBACK_EMAIL })
        );
        return;
      }
      await Linking.openURL(url);
    } catch (error) {
      console.warn("Failed to open feedback email", error);
      Alert.alert(
        t("label.feedbackEmailUnavailableTitle"),
        t("label.feedbackEmailUnavailableBody", { email: FEEDBACK_EMAIL })
      );
    }
  }, [t]);

  const openIosSettingsUrl = useCallback(async (url) => {
    try {
      await Linking.openURL(url);
      return true;
    } catch (error) {
      console.warn("Failed to open iOS settings URL", url, error);
      return false;
    }
  }, []);

  const openIosAccessibilitySettings = useCallback(
    () => openIosSettingsUrl(IOS_ACCESSIBILITY_SETTINGS_URL),
    [IOS_ACCESSIBILITY_SETTINGS_URL, openIosSettingsUrl]
  );

  const openIosScreenTimeSettings = useCallback(
    () => openIosSettingsUrl(IOS_SCREEN_TIME_SETTINGS_URL),
    [IOS_SCREEN_TIME_SETTINGS_URL, openIosSettingsUrl]
  );

  const openAccessibilitySettingsDirect = async () => {
    if (InstaControl?.openAccessibilitySettings) {
      InstaControl.openAccessibilitySettings();
      return;
    }
    showPermissionInstruction("label.accessibilityTitle", "label.accessibilitySteps");
    if (isIos) {
      const opened = await openIosAccessibilitySettings();
      if (opened) {
        return;
      }
    }
    await openAppSettingsFallback();
  };

  const openAccessibilitySettings = async () => {
    await openAccessibilitySettingsDirect();
    await AsyncStorage.setItem(STORAGE_KEYS.permissions, "true");
    setPermissionsPrompted(true);
    maybeAdvanceTutorial("openAccessibility");
  };

  const requestAccessibilityAccess = () => {
    if (accessibilityDisclosureAccepted) {
      openAccessibilitySettings();
      return;
    }
    setAccessibilityDisclosureVisible(true);
  };

  const confirmAccessibilityDisclosure = async () => {
    setAccessibilityDisclosureVisible(false);
    if (!accessibilityDisclosureAccepted) {
      setAccessibilityDisclosureAccepted(true);
      await AsyncStorage.setItem(
        STORAGE_KEYS.accessibilityDisclosure,
        "true"
      );
    }
    openAccessibilitySettings();
  };

  const cancelAccessibilityDisclosure = () => {
    setAccessibilityDisclosureVisible(false);
  };

  const openUsageAccessSettings = async () => {
    if (InstaControl?.openUsageAccessSettings) {
      InstaControl.openUsageAccessSettings();
    } else {
      showPermissionInstruction("label.usageAccessTitle", "label.usageAccessSteps");
      if (isIos) {
        const opened = await openIosScreenTimeSettings();
        if (!opened) {
          await openAppSettingsFallback();
        }
      } else {
        await openAppSettingsFallback();
      }
    }
    await AsyncStorage.setItem(STORAGE_KEYS.usagePermissions, "true");
    setUsagePermissionsPrompted(true);
    maybeAdvanceTutorial("openUsageAccess");
  };

  useEffect(() => {
    if (InstaControl?.setControlledApps) {
      InstaControl.setControlledApps(settings.controlledApps || []);
      syncScreenTimeEntries();
      refreshUsageState();
    }
    if (InstaControl?.setPrefaceDelaySeconds) {
      const delay = Number.isFinite(settings.prefaceDelaySeconds)
        ? settings.prefaceDelaySeconds
        : DEFAULT_SETTINGS.prefaceDelaySeconds;
      InstaControl.setPrefaceDelaySeconds(delay);
    }
    if (InstaControl?.setGrayscaleRestrictedApps) {
      InstaControl.setGrayscaleRestrictedApps(
        !!settings.grayscaleRestrictedApps
      );
    }
  }, [settings, syncScreenTimeEntries]);

  useEffect(() => {
    checkAccessibility();
    checkUsageAccess();
    checkBatteryOptimization();
    refreshNotificationPermission();
    checkServiceHealth();
  }, [isSettingsOpen, statsSportId]);

  useEffect(() => {
    if (!isAndroid || !isAppActive) {
      return undefined;
    }
    const interval = setInterval(() => {
      checkServiceHealth();
    }, SERVICE_HEALTH_POLL_MS);
    return () => clearInterval(interval);
  }, [isAppActive]);

  useEffect(() => {
    if (!iosScreenTimeEnabled) {
      return;
    }
    iosScreenTime.setShieldTexts({
      title: t("label.iosShieldTitle"),
      subtitle: t("label.iosShieldSubtitle"),
      primaryButtonLabel: t("label.iosShieldPrimary"),
      secondaryButtonLabel: t("label.iosShieldSecondary"),
      notificationTitle: t("label.iosShieldNotificationTitle"),
      notificationBody: t("label.iosShieldNotificationBody"),
      usedUpTitle: t("label.iosScreenTimeUsedUpTitle"),
      usedUpBody: t("label.iosScreenTimeUsedUpBody"),
      warningTitle: t("label.iosScreenTimeWarningTitle"),
      warningBody: t("label.iosScreenTimeWarningBody"),
      countingTitle: t("label.iosScreenTimeCountingTitle"),
      // filled in per monitor with the remaining minutes
      countingBody: t("label.iosScreenTimeCountingBody", { minutes: "{{minutes}}" }),
    });
    refreshIosScreenTimeSetup();
  }, [language, t]);

  useEffect(() => {
    if (!InstaControl?.setSickModeLimitMinutes) {
      return;
    }
    const nextLimit = Number.isFinite(settings.sickModeDailyMinutes)
      ? Math.max(0, Math.round(settings.sickModeDailyMinutes))
      : DEFAULT_SETTINGS.sickModeDailyMinutes;
    InstaControl.setSickModeLimitMinutes(nextLimit);
  }, [settings.sickModeDailyMinutes]);

  useEffect(() => {
    if (!hasLoaded || !InstaControl?.setCreditSettings) {
      return;
    }
    InstaControl.setCreditSettings(
      creditSettings.enabled,
      creditSettings.minutes,
      creditSettings.maxPerDay
    );
  }, [
    creditSettings.enabled,
    creditSettings.minutes,
    creditSettings.maxPerDay,
    hasLoaded,
  ]);

  useEffect(() => {
    if (!hasLoaded || !InstaControl?.setDailyFreeMinutes) {
      return;
    }
    InstaControl.setDailyFreeMinutes(dailyFreeMinutes);
    refreshUsageState();
    refreshScreenTimeEntriesRef.current?.();
  }, [dailyFreeMinutes, hasLoaded]);

  useEffect(() => {
    if (!isAppsSettingsOpen) {
      return;
    }
    loadInstalledApps();
  }, [isAppsSettingsOpen]);

  useEffect(() => {
    if (gettingStartedOpen) {
      checkAccessibility();
      checkUsageAccess();
      checkBatteryOptimization();
      refreshNotificationPermission();
    }
  }, [gettingStartedOpen]);

  useEffect(() => {
    if (needsAccessibility === false && accessibilityDisclosureVisible) {
      setAccessibilityDisclosureVisible(false);
    }
  }, [needsAccessibility, accessibilityDisclosureVisible]);

  useEffect(() => {
    if (!selectedSportId) {
      if (!running) {
        setSessionSeconds(0);
        sessionStartRef.current = null;
        resumeEntryRef.current = null;
      }
    }
  }, [selectedSportId]);

  useEffect(() => {
    const handler = () => {
      if (isScreenTimeDetailsOpen) {
        setIsScreenTimeDetailsOpen(false);
        return true;
      }
      if (statsSportId) {
        setStatsSportId(null);
        return true;
      }
      if (statsDayKey) {
        setStatsDayKey(null);
        return true;
      }
      if (overallDayKey) {
        setOverallDayKey(null);
        return true;
      }
      if (overallStatsOpen) {
        setOverallStatsOpen(false);
        return true;
      }
      if (selectedSportId) {
        setSelectedSportId(null);
        return true;
      }
      /*
      if (isWorkoutOpen) {
        setIsWorkoutOpen(false);
        return true;
      }
      */
      if (isPrefaceSettingsOpen) {
        setIsPrefaceSettingsOpen(false);
        return true;
      }
      if (isAppsSettingsOpen) {
        setIsAppsSettingsOpen(false);
        return true;
      }
      if (isSettingsOpen) {
        setIsSettingsOpen(false);
        return true;
      }
      /*
      if (workoutRunning) {
        handleWorkoutStop();
      }
      */
      return false;
    };
    const subscription = BackHandler.addEventListener(
      "hardwareBackPress",
      handler
    );
    return () => subscription.remove();
  }, [
    statsSportId,
    statsDayKey,
    overallDayKey,
    overallStatsOpen,
    selectedSportId,
    isAppsSettingsOpen,
    isSettingsOpen,
    isScreenTimeDetailsOpen,
    isWorkoutOpen,
    workoutRunning,
    isPrefaceSettingsOpen,
  ]);

  useEffect(() => {
    if (!isScreenTimeDetailsOpen) {
      return;
    }
    refreshScreenTimeEntries();
  }, [
    isScreenTimeDetailsOpen,
    refreshScreenTimeEntries,
    usageState.remainingSeconds,
    usageState.carryoverSeconds,
    usageState.entryCount,
    usageState.usedSeconds,
  ]);

  useEffect(() => {
    if (!statsSportId) {
      setStatsEditMode(false);
      setEditEntryKey(null);
      setEditEntryValue("");
      setStatsDayKey(null);
    }
  }, [statsSportId]);

  useEffect(() => {
    if (!overallStatsOpen) {
      setOverallDayKey(null);
    }
  }, [overallStatsOpen]);

  useEffect(() => {
    setWeightEntryReps("");
  }, [selectedSportId]);

  const loadInstalledApps = async () => {
    if (!InstaControl?.getInstalledApps) {
      setAppsInitialLoadComplete(true);
      return;
    }
    setAppsLoading(true);
    try {
      const hasUsageAccess = await checkUsageAccess();
      const apps = await InstaControl.getInstalledApps();
      setInstalledApps(apps || []);
      if (!hasUsageAccess || !InstaControl?.getAppUsageStats) {
        setAppUsageMap({});
        return;
      }
      setAppsUsageLoading(true);
      const usageStats = await InstaControl.getAppUsageStats();
      const usageMap = {};
      (usageStats || []).forEach((entry) => {
        if (!entry?.packageName) {
          return;
        }
        const totalMs = Number(entry.totalTimeMs || 0);
        usageMap[entry.packageName] = Number.isFinite(totalMs) ? totalMs : 0;
      });
      setAppUsageMap(usageMap);
    } finally {
      setAppsLoading(false);
      setAppsUsageLoading(false);
      setAppsInitialLoadComplete(true);
    }
  };

  const toggleControlledApp = (packageName) => {
    setAppToggleLoading((prev) => ({ ...prev, [packageName]: true }));
    InteractionManager.runAfterInteractions(async () => {
      try {
        const current = settings.controlledApps || [];
        const exists = current.includes(packageName);
        const nextApps = exists
          ? current.filter((pkg) => pkg !== packageName)
          : [packageName, ...current];
        await saveSettings({ ...settings, controlledApps: nextApps });
        if (InstaControl?.setControlledApps) {
          InstaControl.setControlledApps(nextApps);
        }
      } catch (error) {
        console.warn("toggleControlledApp failed", packageName, error);
      } finally {
        setAppToggleLoading((prev) => {
          const next = { ...prev };
          delete next[packageName];
          return next;
        });
      }
    });
  };

  const toggleGrayscaleRestrictedApps = async () => {
    const nextEnabled = !settings.grayscaleRestrictedApps;
    const nextSettings = {
      ...settings,
      grayscaleRestrictedApps: nextEnabled,
    };
    if (InstaControl?.setGrayscaleRestrictedApps) {
      InstaControl.setGrayscaleRestrictedApps(nextEnabled);
    }
    await saveSettings(nextSettings);
  };

  const toggleExperimentalFeatures = async () => {
    const nextEnabled = !settings.experimentalFeaturesEnabled;
    await saveSettings({
      ...settings,
      experimentalFeaturesEnabled: nextEnabled,
    });
  };

  const openPrefaceSettings = () => {
    const delay = Number.isFinite(settings.prefaceDelaySeconds)
      ? settings.prefaceDelaySeconds
      : DEFAULT_SETTINGS.prefaceDelaySeconds;
    setPrefaceDelayInput(String(delay));
    setIsPrefaceSettingsOpen(true);
  };

  const openDailyFreeSettings = () => {
    setDailyFreeInput(String(dailyFreeMinutes));
    setIsDailyFreeSettingsOpen(true);
  };

  const openSickLimitSettings = () => {
    const limit = Number.isFinite(settings.sickModeDailyMinutes)
      ? settings.sickModeDailyMinutes
      : DEFAULT_SETTINGS.sickModeDailyMinutes;
    setSickLimitInput(String(limit));
    setIsSickLimitSettingsOpen(true);
  };

  const handleHomeScroll = useCallback((event) => {
    const offset = event?.nativeEvent?.contentOffset?.y;
    if (Number.isFinite(offset)) {
      homeScrollYRef.current = offset;
    }
  }, []);

  const handleScreenTimeDetailsScroll = useCallback((event) => {
    const offset = event?.nativeEvent?.contentOffset?.y;
    if (Number.isFinite(offset)) {
      screenTimeDetailsScrollYRef.current = offset;
    }
  }, []);

  useEffect(() => {
    if (!isScreenTimeDetailsOpen) {
      return;
    }
    const node = screenTimeDetailsScrollRef.current;
    if (!node || typeof node.scrollTo !== "function") {
      return;
    }
    const y = screenTimeDetailsScrollYRef.current || 0;
    const raf = requestAnimationFrame(() => {
      node.scrollTo({ y, animated: false });
    });
    return () => cancelAnimationFrame(raf);
  }, [isScreenTimeDetailsOpen]);

  useEffect(() => {
    if (
      isScreenTimeDetailsOpen ||
      isSettingsOpen ||
      overallStatsOpen ||
      isPrefaceSettingsOpen ||
      isAppsSettingsOpen ||
      selectedSportId ||
      statsSportId ||
      statsDayKey ||
      overallDayKey
    ) {
      return;
    }
    const node = homeScrollRef.current;
    if (!node || typeof node.scrollTo !== "function") {
      return;
    }
    const y = homeScrollYRef.current || 0;
    const raf = requestAnimationFrame(() => {
      node.scrollTo({ y, animated: false });
    });
    return () => cancelAnimationFrame(raf);
  }, [
    isScreenTimeDetailsOpen,
    isSettingsOpen,
    overallStatsOpen,
    isPrefaceSettingsOpen,
    isAppsSettingsOpen,
    selectedSportId,
    statsSportId,
    statsDayKey,
    overallDayKey,
  ]);

  const openHome = () => {
    setIsSettingsOpen(false);
    setOverallStatsOpen(false);
    setIsPrefaceSettingsOpen(false);
    // setIsWorkoutOpen(false);
    setIsScreenTimeDetailsOpen(false);
    setSelectedSportId(null);
    setStatsSportId(null);
    setStatsDayKey(null);
    setOverallDayKey(null);
    setStatsEditMode(false);
  };

  /*
  const openWorkout = () => {
    setIsSettingsOpen(false);
    setOverallStatsOpen(false);
    setIsPrefaceSettingsOpen(false);
    setIsScreenTimeDetailsOpen(false);
    setSelectedSportId(null);
    setStatsSportId(null);
    setStatsDayKey(null);
    setOverallDayKey(null);
    setStatsEditMode(false);
    setWorkoutDetailId(null);
    setIsWorkoutOpen(true);
    maybeAdvanceTutorial("openWorkout");
  };
  */
  const openWorkout = () => {};

  const openStatsOverview = () => {
    setIsSettingsOpen(false);
    setIsPrefaceSettingsOpen(false);
    // setIsWorkoutOpen(false);
    setIsScreenTimeDetailsOpen(false);
    setSelectedSportId(null);
    setStatsSportId(null);
    setStatsDayKey(null);
    setOverallDayKey(null);
    setStatsEditMode(false);
    setOverallStatsOpen(true);
    maybeAdvanceTutorial("openStats");
  };

  const openSportStats = (sportId) => {
    setIsSettingsOpen(false);
    setIsPrefaceSettingsOpen(false);
    setSelectedSportId(null);
    setStatsDayKey(null);
    setOverallDayKey(null);
    setStatsEditMode(false);
    setOverallStatsOpen(false);
    setIsScreenTimeDetailsOpen(false);
    setStatsSportId(sportId);
  };

  const openSportFromOverlay = (sportId) => {
    if (!sportId) {
      return;
    }
    const exists = sports.some((sport) => sport.id === sportId);
    if (!exists) {
      return;
    }
    setIsSettingsOpen(false);
    setOverallStatsOpen(false);
    setIsPrefaceSettingsOpen(false);
    setIsScreenTimeDetailsOpen(false);
    setStatsSportId(null);
    setStatsDayKey(null);
    setOverallDayKey(null);
    setStatsEditMode(false);
    setSelectedSportId(sportId);
  };

  const openSettings = () => {
    setOverallStatsOpen(false);
    setIsPrefaceSettingsOpen(false);
    // setIsWorkoutOpen(false);
    setIsScreenTimeDetailsOpen(false);
    setSelectedSportId(null);
    setStatsSportId(null);
    setStatsDayKey(null);
    setOverallDayKey(null);
    setStatsEditMode(false);
    setIsSettingsOpen(true);
    refreshUsageState();
    maybeAdvanceTutorial("openSettings");
  };

  const handleSelectSport = (sportId) => {
    setSelectedSportId(sportId);
    maybeAdvanceTutorial("openSport");
  };

  const openScreenTimeDetails = () => {
    if (!screenTimeFeaturesEnabled) {
      return;
    }
    setIsSettingsOpen(false);
    setOverallStatsOpen(false);
    setIsPrefaceSettingsOpen(false);
    // setIsWorkoutOpen(false);
    setSelectedSportId(null);
    setStatsSportId(null);
    setStatsDayKey(null);
    setOverallDayKey(null);
    setStatsEditMode(false);
    setIsScreenTimeDetailsOpen(true);
    refreshUsageState();
    refreshScreenTimeEntries();
    loadInstalledApps();
  };

  const handleBackFromSport = () => {
    if (voiceEnabledRef.current || voiceListeningRef.current) {
      voiceEnabledRef.current = false;
      voiceSportIdRef.current = null;
      setVoiceEnabled(false);
      setVoiceError(null);
      hideVoiceInstruction();
      stopVoice();
    }
    setSelectedSportId(null);
    // setWorkoutSessionCount(0);
    maybeAdvanceTutorial("backHome");
  };

  const openAppsSettings = () => {
    setAppsInitialLoadComplete(false);
    setIsAppsSettingsOpen(true);
    setAppSearch("");
    setAppSearchInput("");
    maybeAdvanceTutorial("openApps");
  };

  const handleWidgetDeepLink = useCallback(
    (linkUrl) => {
      const sportId = extractWidgetSportIdFromUrl(linkUrl);
      if (sportId) {
        openSportFromOverlay(sportId);
      }
    },
    [openSportFromOverlay]
  );

  useEffect(() => {
    const handleUrl = ({ url }) => {
      handleWidgetDeepLink(url);
    };
    Linking.getInitialURL()
      .then(handleWidgetDeepLink)
      .catch((error) => {
        console.warn("Could not read widget deep link", error);
      });
    let subscription = null;
    try {
      subscription = Linking.addEventListener("url", handleUrl);
    } catch (error) {
      console.warn("Widget link listener unavailable", error);
    }
    return () => {
      if (subscription?.remove) {
        subscription.remove();
      }
    };
  }, [handleWidgetDeepLink]);

  const startTutorial = () => {
    tutorialSamplePushupRef.current = {
      entryId: null,
      cleaned: false,
      sportId: null,
      entry: null,
    };
    openHome();
    setTutorialTarget(null);
    setTutorialStepIndex(0);
  };

  const finishTutorial = async () => {
    openHome();
    setTutorialStepIndex(null);
    setTutorialTarget(null);
    setTutorialSeen(true);
    await AsyncStorage.setItem(STORAGE_KEYS.tutorialSeen, "true");
    tutorialSamplePushupRef.current = {
      entryId: null,
      cleaned: false,
      sportId: null,
      entry: null,
    };
    await maybePromptNotifications();
  };

  const completeTutorial = async () => {
    await finishTutorial();
  };

  const renderTutorialHeaderButton = () => {
    if (!completedGettingStarted) {
      return null;
    }
    return (
      <Pressable
        ref={tutorialHeaderButtonRef}
        style={styles.tutorialHeaderButton}
        onPress={startTutorial}
      >
        <Text style={styles.tutorialHeaderText}>{t("label.tutorial")}</Text>
      </Pressable>
    );
  };

  const MainNavIcon = ({ type, active }) => {
    const strokeColor = active ? COLORS.background : COLORS.muted;
    const fillColor = active ? COLORS.background : "transparent";
    if (type === "home") {
      return (
        <View style={styles.mainNavIconWrapper}>
          <View style={styles.navIconTrophyRow}>
            <View
              style={[
                styles.navIconTrophyHandle,
                { borderColor: strokeColor },
              ]}
            />
            <View
              style={[
                styles.navIconTrophyCup,
                { borderColor: strokeColor },
              ]}
            />
            <View
              style={[
                styles.navIconTrophyHandle,
                { borderColor: strokeColor },
              ]}
            />
          </View>
          <View
            style={[
              styles.navIconTrophyStem,
              { backgroundColor: strokeColor },
            ]}
          />
          <View
            style={[
              styles.navIconTrophyBase,
              { backgroundColor: strokeColor },
            ]}
          />
        </View>
      );
    }
    if (type === "workout") {
      return (
        <View style={styles.mainNavIconWrapper}>
          <View style={[styles.navIconDumbbellBar, { backgroundColor: strokeColor }]} />
          <View style={styles.navIconDumbbellEnds}>
            <View style={[styles.navIconCircle, { borderColor: strokeColor }]} />
            <View style={[styles.navIconCircle, { borderColor: strokeColor }]} />
          </View>
        </View>
      );
    }
    if (type === "stats") {
      return (
        <View style={styles.mainNavIconWrapper}>
          <View style={styles.navIconBars}>
            <View style={[styles.navIconBar, { height: 12, backgroundColor: strokeColor }]} />
            <View style={[styles.navIconBar, { height: 16, backgroundColor: strokeColor }]} />
            <View style={[styles.navIconBar, { height: 8, backgroundColor: strokeColor }]} />
          </View>
        </View>
      );
    }
    // settings or default
    return (
      <View style={styles.mainNavIconWrapper}>
        <View style={styles.navIconGearTeeth}>
          {[0, 60, 120, 180, 240, 300].map((angle) => (
            <View
              key={angle}
              style={[
                styles.navIconGearTooth,
                {
                  backgroundColor: strokeColor,
                  transform: [{ rotate: `${angle}deg` }, { translateY: -11 }],
                },
              ]}
            />
          ))}
        </View>
        <View
          style={[
            styles.navIconGear,
            { borderColor: strokeColor, backgroundColor: fillColor },
          ]}
        />
        <View
          style={[
            styles.navIconGearCenter,
            { backgroundColor: strokeColor },
          ]}
        />
      </View>
    );
  };

  const ActionGlyph = ({ type, color = COLORS.muted }) => {
    if (type === "stats") {
      return (
        <View style={styles.actionGlyphBars}>
          {[10, 14, 8].map((height, index) => (
            <View
              key={index}
              style={[styles.actionGlyphBar, { height, backgroundColor: color }]}
            />
          ))}
        </View>
      );
    }
    if (type === "edit") {
      return (
        <View style={styles.actionGlyphPencil}>
          <View
            style={[styles.actionGlyphPencilCap, { backgroundColor: color }]}
          />
          <View
            style={[styles.actionGlyphPencilBody, { backgroundColor: color }]}
          />
          <View
            style={[styles.actionGlyphPencilTip, { borderTopColor: color }]}
          />
        </View>
      );
    }
    if (type === "hide") {
      return (
        <View style={[styles.actionGlyphEye, { borderColor: color }]}>
          <View style={[styles.actionGlyphEyePupil, { backgroundColor: color }]} />
        </View>
      );
    }
    if (type === "delete") {
      return (
        <View style={styles.actionGlyphCross}>
          <View
            style={[
              styles.actionGlyphCrossLine,
              { backgroundColor: color, transform: [{ rotate: "45deg" }] },
            ]}
          />
          <View
            style={[
              styles.actionGlyphCrossLine,
              { backgroundColor: color, transform: [{ rotate: "-45deg" }] },
            ]}
          />
        </View>
      );
    }
    return null;
  };

  const WidgetGlyph = ({ color = COLORS.text }) => (
    <View style={styles.widgetGlyphGrid}>
      {Array.from({ length: 4 }).map((_, index) => (
        <View
          key={index}
          style={[
            styles.widgetGlyphSquare,
            { backgroundColor: color },
          ]}
        />
      ))}
    </View>
  );

  const ScreenTimeBadge = ({ seconds, style }) => (
    <View style={[styles.screenTimeBadge, style]}>
      <Text style={styles.screenTimeBadgeText}>
        {"+ "}
        {formatScreenTime(seconds || 0)}
      </Text>
    </View>
  );

  const InfoGlyph = ({ type, color = COLORS.text }) => {
    if (type === "earned") {
      return (
        <View style={styles.infoGlyph}>
          <View style={[styles.infoGlyphStopwatch, { borderColor: color }]} />
          <View
            style={[styles.infoGlyphStopwatchKnob, { backgroundColor: color }]}
          />
        </View>
      );
    }
    if (type === "remaining") {
      return (
        <View style={[styles.infoGlyph, styles.infoGlyphHourglassWrapper]}>
          <View
            style={[
              styles.infoGlyphHourglassTop,
              { borderBottomColor: color },
            ]}
          />
          <View
            style={[
              styles.infoGlyphHourglassBottom,
              { borderTopColor: color },
            ]}
          />
        </View>
      );
    }
    if (type === "carryover") {
      return (
        <View style={styles.infoGlyph}>
          <View
            style={[styles.infoGlyphCarryoverCircle, { borderColor: color }]}
          />
          <View
            style={[
              styles.infoGlyphCarryoverArrow,
              { borderColor: color, transform: [{ rotate: "45deg" }] },
            ]}
          />
          <View
            style={[
              styles.infoGlyphCarryoverArrow,
              { borderColor: color, transform: [{ rotate: "-45deg" }] },
            ]}
          />
        </View>
      );
    }
    return null;
  };

  const renderMainNav = (active) => (
    <View style={styles.mainNav}>
      <Pressable
        style={[
          styles.mainNavButton,
          active === "home" && styles.mainNavButtonActive,
        ]}
        onPress={openHome}
      >
        <MainNavIcon type="home" active={active === "home"} />
        <Text
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.75}
          style={[
            styles.mainNavText,
            active === "home" && styles.mainNavTextActive,
          ]}
        >
          {t("menu.home")}
        </Text>
      </Pressable>
      <Pressable
        style={[
          styles.mainNavButton,
          active === "stats" && styles.mainNavButtonActive,
        ]}
        ref={tutorialStatsNavRef}
        onPress={openStatsOverview}
      >
        <MainNavIcon type="stats" active={active === "stats"} />
        <Text
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.75}
          style={[
            styles.mainNavText,
            active === "stats" && styles.mainNavTextActive,
          ]}
        >
          {t("menu.stats")}
        </Text>
      </Pressable>
      <Pressable
        style={[
          styles.mainNavButton,
          active === "settings" && styles.mainNavButtonActive,
        ]}
        ref={tutorialSettingsNavRef}
        onPress={openSettings}
      >
        <MainNavIcon type="settings" active={active === "settings"} />
        <Text
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.75}
          style={[
            styles.mainNavText,
            active === "settings" && styles.mainNavTextActive,
          ]}
        >
          {t("menu.settings")}
        </Text>
      </Pressable>
    </View>
  );

  /*
  const renderWorkoutBanner = () => {
    if (!workoutRunning || isAppActive) {
      return null;
    }
    return (
      <View style={styles.workoutNotification}>
        <Text style={styles.workoutNotificationText}>
          {t("label.workoutRunning")}: {formatSeconds(workoutSeconds)}
        </Text>
      </View>
    );
  };
  */
  const renderWorkoutBanner = () => null;

  const savePrefaceSettings = async () => {
    const parsed = Math.max(0, Number.parseInt(prefaceDelayInput, 10) || 0);
    const nextSettings = { ...settings, prefaceDelaySeconds: parsed };
    await saveSettings(nextSettings);
    if (InstaControl?.setPrefaceDelaySeconds) {
      InstaControl.setPrefaceDelaySeconds(parsed);
    }
    setIsPrefaceSettingsOpen(false);
  };

  const saveSickLimitSettings = async () => {
    const trimmedInput = sickLimitInput.trim();
    if (!trimmedInput) {
      Alert.alert(t("label.sickModeLimitTitle"), t("label.sickModeLimitRequired"));
      return;
    }
    const parsed = Number.parseInt(trimmedInput, 10);
    const normalized = Number.isFinite(parsed)
      ? Math.max(
          SICK_MODE_MINUTES_MIN,
          Math.min(SICK_MODE_MINUTES_MAX, parsed)
        )
      : DEFAULT_SETTINGS.sickModeDailyMinutes;
    await saveSettings({
      ...settings,
      sickModeDailyMinutes: normalized,
    });
    setIsSickLimitSettingsOpen(false);
  };

  const saveDailyFreeSettings = async () => {
    const parsed = Number.parseInt(dailyFreeInput.trim(), 10);
    if (!Number.isFinite(parsed)) {
      Alert.alert(t("label.dailyFreeTitle"), t("label.sickModeLimitRequired"));
      return;
    }
    await saveSettings({
      ...settings,
      dailyFreeMinutes: Math.max(0, Math.min(DAILY_FREE_MINUTES_MAX, parsed)),
    });
    setIsDailyFreeSettingsOpen(false);
  };

  const updateCreditSettings = (patch) =>
    saveSettings({ ...settings, ...patch });

  const adjustFactorsForCredit = async () => {
    const multiplier = 1 + creditFactorAdjustPercent / 100;
    const nextSports = sports.map((sport) =>
      isFactorRelevantSport(sport)
        ? {
            ...sport,
            difficultyLevel: clampDifficultyLevel(
              difficultyLevelForSport(sport) * multiplier
            ),
          }
        : sport
    );
    await saveSports(nextSports);
    await saveSettings({ ...settings, creditFactorAdjustedAt: Date.now() });
  };

  const lowerCreditLimit = async () => {
    if (creditSettings.maxPerDay > 1) {
      await updateCreditSettings({ creditMaxPerDay: creditSettings.maxPerDay - 1 });
      return;
    }
    const index = CREDIT_MINUTES_OPTIONS.indexOf(creditSettings.minutes);
    if (index > 0) {
      await updateCreditSettings({ creditMinutes: CREDIT_MINUTES_OPTIONS[index - 1] });
    }
  };
  const canLowerCreditLimit =
    creditSettings.maxPerDay > 1 ||
    CREDIT_MINUTES_OPTIONS.indexOf(creditSettings.minutes) > 0;

  const renderStepper = (value, onDecrease, onIncrease, canDecrease, canIncrease) => (
    <View style={styles.creditStepper}>
      <Pressable
        style={[styles.creditStepperButton, !canDecrease && styles.tipsButtonDisabled]}
        onPress={onDecrease}
        disabled={!canDecrease}
      >
        <Text style={styles.creditStepperButtonText}>-</Text>
      </Pressable>
      <Text style={styles.creditStepperValue}>{value}</Text>
      <Pressable
        style={[styles.creditStepperButton, !canIncrease && styles.tipsButtonDisabled]}
        onPress={onIncrease}
        disabled={!canIncrease}
      >
        <Text style={styles.creditStepperButtonText}>+</Text>
      </Pressable>
    </View>
  );

  const openSetTargetSettings = () => {
    const custom = Number(settings.setTargetSeconds);
    setSetTargetInput(
      Number.isFinite(custom) && custom > 0
        ? String(Math.round((custom / 60) * 10) / 10)
        : ""
    );
    setIsSetTargetSettingsOpen(true);
  };

  const saveSetTargetSettings = async (useAutomatic = false) => {
    const parsed = Number.parseFloat(setTargetInput.replace(",", "."));
    const nextTarget =
      !useAutomatic && Number.isFinite(parsed) && parsed > 0
        ? Math.round(Math.min(60, Math.max(0.5, parsed)) * 60)
        : null;
    await saveSettings({ ...settings, setTargetSeconds: nextTarget });
    setIsSetTargetSettingsOpen(false);
  };

  const renderSetTargetSettingsModal = () => {
    if (!isSetTargetSettingsOpen) {
      return null;
    }
    return (
      <Modal
        visible={isSetTargetSettingsOpen}
        animationType="fade"
        transparent
        onRequestClose={() => setIsSetTargetSettingsOpen(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>{t("label.setTargetTitle")}</Text>
            <Text style={styles.modalSubtitle}>
              {t("label.setTargetDescription", {
                average: formatScreenTime(setScreenReference.average),
              })}
            </Text>
            <TextInput
              style={styles.input}
              value={setTargetInput}
              onChangeText={setSetTargetInput}
              keyboardType="decimal-pad"
              placeholder={t("label.setTargetPlaceholder")}
              placeholderTextColor="#7a7a7a"
            />
            <View style={styles.modalActions}>
              <Pressable
                style={styles.secondaryButton}
                onPress={() => saveSetTargetSettings(true)}
              >
                <Text style={styles.secondaryButtonText}>
                  {t("label.setTargetAutomatic")}
                </Text>
              </Pressable>
              <Pressable
                style={styles.primaryButton}
                onPress={() => saveSetTargetSettings(false)}
              >
                <Text style={styles.primaryButtonText}>{t("label.save")}</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    );
  };

  const renderDailyFreeSettingsModal = () => {
    if (!isDailyFreeSettingsOpen) {
      return null;
    }
    const isSaveDisabled = !dailyFreeInput.trim();
    return (
      <Modal
        visible={isDailyFreeSettingsOpen}
        animationType="fade"
        transparent
        onRequestClose={() => setIsDailyFreeSettingsOpen(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>{t("label.dailyFreeTitle")}</Text>
            <Text style={styles.modalSubtitle}>
              {t("label.dailyFreeDescription", { max: DAILY_FREE_MINUTES_MAX })}
            </Text>
            <TextInput
              style={styles.input}
              value={dailyFreeInput}
              onChangeText={setDailyFreeInput}
              keyboardType="number-pad"
              placeholder="10"
              placeholderTextColor="#7a7a7a"
            />
            <View style={styles.modalActions}>
              <Pressable
                style={styles.secondaryButton}
                onPress={() => setIsDailyFreeSettingsOpen(false)}
              >
                <Text style={styles.secondaryButtonText}>
                  {t("label.cancel")}
                </Text>
              </Pressable>
              <Pressable
                style={[
                  styles.primaryButton,
                  isSaveDisabled && { opacity: 0.5 },
                ]}
                onPress={saveDailyFreeSettings}
                disabled={isSaveDisabled}
              >
                <Text style={styles.primaryButtonText}>{t("label.save")}</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    );
  };

  const renderPrefaceSettingsModal = () => {
    if (!isPrefaceSettingsOpen) {
      return null;
    }
    return (
      <Modal
        visible={isPrefaceSettingsOpen}
        animationType="fade"
        transparent
        onRequestClose={() => setIsPrefaceSettingsOpen(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>{t("label.prefaceSettings")}</Text>
            <Text style={styles.rateLabel}>{t("label.prefaceDelay")}</Text>
            <TextInput
              style={styles.input}
              value={prefaceDelayInput}
              onChangeText={setPrefaceDelayInput}
              keyboardType="number-pad"
              placeholder="10"
              placeholderTextColor="#7a7a7a"
            />
            <View style={styles.modalActions}>
              <Pressable
                style={styles.secondaryButton}
                onPress={() => setIsPrefaceSettingsOpen(false)}
              >
                <Text style={styles.secondaryButtonText}>{t("label.cancel")}</Text>
              </Pressable>
              <Pressable style={styles.primaryButton} onPress={savePrefaceSettings}>
                <Text style={styles.primaryButtonText}>{t("label.save")}</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    );
  };

  const openColorPicker = () => {
    const defaultSelection =
      Number.isInteger(sportModalColorId) && sportModalColorId >= 0
        ? sportModalColorId
        : pickRandomSportColorId();
    setColorPickerSelection(defaultSelection);
    setColorPickerVisible(true);
  };

  const renderSportModal = () => {
    if (!isSportModalOpen) {
      return null;
    }
    const normalizedColorId =
      Number.isInteger(sportModalColorId) && sportModalColorId >= 0
        ? sportModalColorId % SPORT_COLOR_POOL.length
        : 0;
    const indicatorColor =
      SPORT_COLOR_POOL[normalizedColorId] || COLORS.accent;
    return (
      <Modal
        visible={isSportModalOpen}
        animationType="fade"
        transparent
        onRequestClose={closeSportModal}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeaderRow}>
              <Text style={styles.modalTitle}>
                {editingSportId ? t("label.editSport") : t("label.addSport")}
              </Text>
              <Pressable
                style={styles.colorBadgeButton}
                onPress={openColorPicker}
                accessibilityRole="button"
                accessibilityLabel={t("label.chooseSportColor")}
              >
                <View
                  style={[
                    styles.colorBadge,
                    { backgroundColor: indicatorColor },
                  ]}
                />
              </Pressable>
            </View>
            <View
              style={styles.createSportField}
              ref={tutorialSportNameRef}
              collapsable={false}
            >
              <Text style={styles.fieldLabel}>{t("label.sportNameLabel")}</Text>
              <View style={styles.searchInputWrapper}>
                <TextInput
                  style={[styles.searchInput, styles.searchInputWithClear]}
                  value={newName}
                  onChangeText={handleSportNameChange}
                  placeholder={t("label.sportNamePlaceholder")}
                  placeholderTextColor="#7a7a7a"
                />
                {newName.length > 0 ? (
                  <Pressable
                    style={styles.searchInputClearButton}
                    onPress={() => handleSportNameChange("")}
                    accessibilityRole="button"
                    accessibilityLabel={t("label.clearSearch")}
                  >
                    <ActionGlyph type="delete" color={COLORS.muted} />
                  </Pressable>
                ) : null}
              </View>
              {!editingSportId ? (
                <View style={styles.standardSuggestionWindow}>
                  <Text style={styles.suggestionsHeader}>
                    {t("label.sportSuggestions")}
                  </Text>
                  <View style={styles.suggestionListContainer}>
                    <ScrollView
                      contentContainerStyle={styles.suggestionList}
                      showsVerticalScrollIndicator={false}
                    >
                      {standardSportSuggestions.length > 0 ? (
                        standardSportSuggestions.map(({ entry, matchedLabel }) => {
                          const defaultLabel = getStandardSportLabel(entry, language);
                          const label = matchedLabel || defaultLabel;
                          const isActive = entry.id === selectedStandardSportId;
                          return (
                            <Pressable
                              key={entry.id}
                              style={[
                                styles.suggestionItem,
                                isActive && styles.suggestionItemActive,
                              ]}
                              onPress={() => applyStandardSport(entry)}
                            >
                              <View style={styles.suggestionMain}>
                                <Text style={styles.suggestionIcon}>
                                  {entry.icon || DEFAULT_ICON}
                                </Text>
                                <View>
                                  <Text style={styles.suggestionLabel}>{label}</Text>
                                  <Text style={styles.suggestionMeta}>
                                    {entry.type === "reps"
                                      ? t("label.reps")
                                      : t("label.timeBased")}
                                    {matchedLabel ? ` · ${defaultLabel}` : ""}
                                  </Text>
                                </View>
                              </View>
                            </Pressable>
                          );
                        })
                      ) : (
                        <Text style={styles.helperText}>
                          {t("label.noSportSuggestions")}
                        </Text>
                      )}
                    </ScrollView>
                  </View>
                  {showCustomSuggestionButton ? (
                    <Pressable
                      style={({ pressed }) => [
                        styles.customSuggestionButton,
                        (pressed || customSuggestionUsed) &&
                          styles.customSuggestionButtonActive,
                      ]}
                      onPress={handleUseSearchAsCustom}
                    >
                      {({ pressed }) => (
                        <Text
                          style={[
                            styles.customSuggestionButtonText,
                            (pressed || customSuggestionUsed) &&
                              styles.customSuggestionButtonTextActive,
                          ]}
                        >
                          {customSuggestionLabel}
                        </Text>
                      )}
                    </Pressable>
                  ) : null}
                </View>
              ) : null}
            </View>
            <View
              style={styles.createSportField}
              ref={tutorialSportIconRef}
              collapsable={false}
            >
              {isCustomSportMode ? (
                <>
                  <View style={styles.iconRow}>
                    <Pressable
                      style={styles.secondaryButton}
                      onPress={() => setShowIconInput((prev) => !prev)}
                    >
                      <Text style={styles.secondaryButtonText}>
                        {t("label.iconChoose")}
                      </Text>
                    </Pressable>
                    <Text style={styles.iconPreview}>{newIcon || DEFAULT_ICON}</Text>
                  </View>
                  {showIconInput ? (
                    <TextInput
                      style={styles.input}
                      value={newIcon}
                      onChangeText={(text) => setNewIcon(normalizeIcon(text))}
                      placeholder={t("label.iconPlaceholder")}
                      placeholderTextColor="#7a7a7a"
                      maxLength={2}
                    />
                  ) : null}
                </>
              ) : (
                <View style={styles.iconRow}>
                  <Text style={styles.helperText}>
                    {t("label.iconPlaceholder")}: {newIcon || DEFAULT_ICON}
                  </Text>
                </View>
              )}
            </View>
            <View style={styles.typeHeaderRow}>
              <Text style={styles.typeHeaderTitle}>
                {t("label.typePickerTitle")}
              </Text>
              <Pressable
                style={styles.infoButton}
                onPress={() =>
                  setInfoModalKey((prev) => (prev === "type" ? null : "type"))
                }
              >
                <Text style={styles.infoButtonText}>?</Text>
              </Pressable>
            </View>
            <View
              style={styles.createSportField}
              ref={tutorialSportTypeRef}
              collapsable={false}
            >
              <View style={styles.typeRow}>
                <Pressable
                  style={[
                    styles.typeButton,
                    newType === "reps" && styles.typeButtonActive,
                  ]}
                  onPress={() => {
                    setNewType("reps");
                    setNewRateMinutes(String(getDefaultRateMinutes("reps")));
                    setNewIncrementalTimeEnabled(false);
                  }}
                >
                  <Text
                    style={[
                      styles.typeButtonText,
                      newType === "reps" && styles.typeButtonTextActive,
                    ]}
                  >
                    {t("label.reps")}
                  </Text>
                </Pressable>
                <Pressable
                  style={[
                    styles.typeButton,
                    newType === "time" && styles.typeButtonActive,
                  ]}
                  onPress={() => {
                    setNewType("time");
                    setNewRateMinutes(String(getDefaultRateMinutes("time")));
                    setNewWeightExercise(false);
                    setNewIncrementalTimeFactor(DEFAULT_INCREMENTAL_TIME_FACTOR);
                  }}
                >
                  <Text
                    style={[
                      styles.typeButtonText,
                      newType === "time" && styles.typeButtonTextActive,
                    ]}
                  >
                    {t("label.timeBased")}
                  </Text>
                </Pressable>
              </View>
            </View>
            <View style={styles.createSportField}>
              <Text style={styles.rateLabel}>{t("label.categoryLabel")}</Text>
              <View style={styles.quickActionsRow}>
                <Pressable
                  style={[
                    styles.quickActionButton,
                    !newCategoryId && styles.quickActionButtonActive,
                  ]}
                  onPress={() => setNewCategoryId(null)}
                >
                  <Text
                    style={[
                      styles.quickActionText,
                      !newCategoryId && styles.quickActionTextActive,
                    ]}
                  >
                    {t("label.noCategory")}
                  </Text>
                </Pressable>
                {categories.map((category) => (
                  <Pressable
                    key={category.id}
                    style={[
                      styles.quickActionButton,
                      newCategoryId === category.id &&
                        styles.quickActionButtonActive,
                    ]}
                    onPress={() => setNewCategoryId(category.id)}
                  >
                    <Text
                      style={[
                        styles.quickActionText,
                        newCategoryId === category.id &&
                          styles.quickActionTextActive,
                      ]}
                    >
                      {displayCategoryName(category)}
                    </Text>
                  </Pressable>
                ))}
                <Pressable
                  style={styles.quickActionButton}
                  onPress={() => setCategoriesModalOpen(true)}
                >
                  <Text style={styles.quickActionText}>
                    {t("label.manageCategories")}
                  </Text>
                </Pressable>
              </View>
            </View>
            {screenTimeFeaturesEnabled ? (
              <View
                style={[styles.sliderSection, styles.createSportField]}
                ref={tutorialSportDifficultyRef}
                collapsable={false}
              >
              <View style={styles.difficultyHeaderRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.rateLabel}>{t("label.rewardLabel")}</Text>
                  <Text style={styles.rewardPreview}>
                    {newType === "reps" && !newWeightExercise
                      ? t("label.rewardPerRep", {
                          time: formatScreenTime(
                            ADMIN_FACTOR_REPS * newDifficultyLevel
                          ),
                        })
                      : newType === "reps"
                      ? t("label.rewardPerKgRep", {
                          time: formatScreenTime(
                            ADMIN_FACTOR_WEIGHTED * newDifficultyLevel * 10
                          ),
                        })
                      : t("label.rewardPerMinute", {
                          time: formatScreenTime(
                            ADMIN_FACTOR_TIME * 60 * newDifficultyLevel
                          ),
                        })}
                  </Text>
                </View>
                <View style={styles.difficultyHeaderActions}>
                  <Pressable
                    style={styles.infoButton}
                    onPress={() =>
                      setInfoModalKey((prev) =>
                        prev === "difficulty" ? null : "difficulty"
                      )
                    }
                  >
                    <Text style={styles.infoButtonText}>?</Text>
                  </Pressable>
                </View>
              </View>
              <View style={styles.trackModeRow}>
                {(newType === "reps" && !newWeightExercise
                  ? [
                      { id: "low", label: t("label.rewardLow"), value: 182 },
                      { id: "mid", label: t("label.rewardMid"), value: 364 },
                      { id: "high", label: t("label.rewardHigh"), value: 727 },
                    ]
                  : newType === "reps"
                  ? []
                  : [
                      { id: "low", label: t("label.rewardLow"), value: 200 },
                      { id: "mid", label: t("label.rewardMid"), value: 400 },
                      { id: "high", label: t("label.rewardHigh"), value: 800 },
                    ]
                ).map((preset) => {
                  const snapped =
                    USER_FACTOR_OPTIONS[getDifficultyOptionIndex(preset.value)];
                  const active = newDifficultyLevel === snapped;
                  return (
                    <Pressable
                      key={preset.id}
                      style={[
                        styles.trackModeChip,
                        active && styles.trackModeChipActive,
                      ]}
                      onPress={() => {
                        if (difficultyLockActive && snapped < newDifficultyLevel) {
                          showCreditLockAlert();
                          return;
                        }
                        setNewDifficultyLevel(snapped);
                      }}
                    >
                      <Text
                        style={[
                          styles.trackModeChipText,
                          active && styles.trackModeChipTextActive,
                        ]}
                      >
                        {preset.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            <View style={styles.difficultyButtonsRow}>
              <Pressable
                style={[
                  styles.difficultyButton,
                  !canDecreaseDifficulty && styles.difficultyButtonDisabled,
                ]}
                disabled={!canDecreaseDifficulty}
                onPressIn={() =>
                  startHoldRepeat(() => handleDifficultyButtonPress(-1))
                }
                onPressOut={stopHoldRepeat}
              >
                <Text
                  style={[
                    styles.difficultyButtonText,
                    !canDecreaseDifficulty && styles.difficultyButtonTextDisabled,
                  ]}
                >
                  -
                </Text>
              </Pressable>
              <Pressable
                style={[
                  styles.difficultyButton,
                  !canIncreaseDifficulty && styles.difficultyButtonDisabled,
                ]}
                disabled={!canIncreaseDifficulty}
                onPressIn={() =>
                  startHoldRepeat(() => handleDifficultyButtonPress(1))
                }
                onPressOut={stopHoldRepeat}
              >
                <Text
                  style={[
                    styles.difficultyButtonText,
                    !canIncreaseDifficulty && styles.difficultyButtonTextDisabled,
                  ]}
                >
                  +
                </Text>
              </Pressable>
            </View>
                {editingSportId && difficultyLockActive && (
                  <View style={styles.lockNotice}>
                    <Text style={styles.lockNoticeText}>
                      {t("label.creditLockNotice", {
                        date: formatLockExpiryLabel(
                          creditLockExpiresAtValue,
                          language
                        ),
                        min: editingDifficultyMinimum ?? newDifficultyLevel,
                      })}
                    </Text>
                  </View>
                )}
              </View>
            ) : null}
            {newType === "reps" ? (
              <View
                style={styles.weightToggleRow}
                ref={tutorialSportWeightRef}
                collapsable={false}
              >
                <Pressable
                  style={[
                    styles.weightToggleButton,
                    newWeightExercise && styles.weightToggleButtonActive,
                  ]}
                  onPress={() => setNewWeightExercise((prev) => !prev)}
                >
                  <View
                    style={[
                      styles.weightToggleIcon,
                      newWeightExercise && styles.weightToggleIconActive,
                    ]}
                  >
                    {newWeightExercise ? (
                      <Text style={styles.weightToggleIconText}>✓</Text>
                    ) : null}
                  </View>
                  <Text style={styles.weightToggleLabel}>
                    {t("label.weightExercise")}
                  </Text>
                </Pressable>
                <Pressable
                  style={styles.infoButton}
                  onPress={() =>
                    setInfoModalKey((prev) => (prev === "weight" ? null : "weight"))
                  }
                >
                  <Text style={styles.infoButtonText}>?</Text>
                </Pressable>
              </View>
            ) : null}
            {newType === "time" ? (
              <View style={styles.weightToggleRow}>
                <Pressable
                  style={[
                    styles.weightToggleButton,
                    newIncrementalTimeEnabled && styles.weightToggleButtonActive,
                  ]}
                  onPress={() =>
                    setNewIncrementalTimeEnabled((prev) => !prev)
                  }
                >
                  <View
                    style={[
                      styles.weightToggleIcon,
                      newIncrementalTimeEnabled &&
                        styles.weightToggleIconActive,
                    ]}
                  >
                    {newIncrementalTimeEnabled ? (
                      <Text style={styles.weightToggleIconText}>✓</Text>
                    ) : null}
                  </View>
                  <Text style={styles.weightToggleLabel}>
                    {t("label.incrementalTime")}
                  </Text>
                </Pressable>
              </View>
            ) : null}
            {newType === "time" && newIncrementalTimeEnabled ? (
              <View style={[styles.sliderSection, styles.createSportField]}>
                <View style={styles.difficultyHeaderRow}>
                  <Text style={styles.rateLabel}>
                    {t("label.incrementalTimeFactor")}
                  </Text>
                  <Text style={styles.difficultyHeaderValue}>
                    {formatFactorValue(newIncrementalTimeFactor)}
                  </Text>
                </View>
                <View style={styles.difficultyButtonsRow}>
                  <Pressable
                    style={[
                      styles.difficultyButton,
                      !canDecreaseIncrementalTimeFactor &&
                        styles.difficultyButtonDisabled,
                    ]}
                    disabled={!canDecreaseIncrementalTimeFactor}
                    onPressIn={() =>
                      startHoldRepeat(() => adjustIncrementalTimeFactor(-1))
                    }
                    onPressOut={stopHoldRepeat}
                  >
                    <Text
                      style={[
                        styles.difficultyButtonText,
                        !canDecreaseIncrementalTimeFactor &&
                          styles.difficultyButtonTextDisabled,
                      ]}
                    >
                      -
                    </Text>
                  </Pressable>
                  <Pressable
                    style={[
                      styles.difficultyButton,
                      !canIncreaseIncrementalTimeFactor &&
                        styles.difficultyButtonDisabled,
                    ]}
                    disabled={!canIncreaseIncrementalTimeFactor}
                    onPressIn={() =>
                      startHoldRepeat(() => adjustIncrementalTimeFactor(1))
                    }
                    onPressOut={stopHoldRepeat}
                  >
                    <Text
                      style={[
                        styles.difficultyButtonText,
                        !canIncreaseIncrementalTimeFactor &&
                          styles.difficultyButtonTextDisabled,
                      ]}
                    >
                      +
                    </Text>
                  </Pressable>
                </View>
                <Text style={styles.helperText}>
                  {t("label.incrementalTimeHint")}
                </Text>
              </View>
            ) : null}
            <View style={styles.modalActions}>
              <Pressable style={styles.secondaryButton} onPress={closeSportModal}>
                <Text style={styles.secondaryButtonText}>{t("label.cancel")}</Text>
              </Pressable>
              <Pressable
                style={styles.primaryButton}
                onPress={requestSaveSportModal}
                ref={tutorialSportSaveRef}
                collapsable={false}
              >
                <Text style={styles.primaryButtonText}>{t("label.save")}</Text>
              </Pressable>
            </View>
          </View>
          {tutorialOverlayInModal ? (
            <View style={styles.tutorialPortal} pointerEvents="box-none">
              {renderTutorialOverlay()}
            </View>
          ) : null}
        </View>
      </Modal>
    );
  };

  const renderCategoriesModal = () => {
    if (!categoriesModalOpen) {
      return null;
    }
    return (
      <Modal
        visible={categoriesModalOpen}
        animationType="fade"
        transparent
        onRequestClose={() => setCategoriesModalOpen(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>{t("label.manageCategories")}</Text>
            <ScrollView style={styles.categoryListScroll}>
              {categories.length === 0 ? (
                <Text style={styles.helperText}>{t("label.noCategoriesYet")}</Text>
              ) : (
                categories.map((category) => {
                  const count = sports.filter(
                    (sport) => sport.categoryId === category.id
                  ).length;
                  const isRenaming = categoryRenameId === category.id;
                  return (
                    <View key={category.id} style={styles.categoryRow}>
                      {isRenaming ? (
                        <TextInput
                          style={[styles.input, styles.categoryRenameInput]}
                          value={categoryRenameValue}
                          onChangeText={setCategoryRenameValue}
                          autoFocus
                          onSubmitEditing={() =>
                            renameCategory(category.id, categoryRenameValue)
                          }
                        />
                      ) : (
                        <Pressable
                          style={styles.categoryRowNameButton}
                          onPress={() => {
                            setCategoryRenameId(category.id);
                            setCategoryRenameValue(category.name);
                          }}
                        >
                          <Text style={styles.categoryRowName}>
                            {displayCategoryName(category)}
                          </Text>
                          <Text style={styles.categoryRowCount}>
                            {t("label.categorySportCount", { count })}
                          </Text>
                        </Pressable>
                      )}
                      <View style={styles.categoryRowActions}>
                        {isRenaming ? (
                          <Pressable
                            style={styles.iconAction}
                            onPress={() =>
                              renameCategory(category.id, categoryRenameValue)
                            }
                          >
                            <Text style={styles.categoryRowConfirm}>✓</Text>
                          </Pressable>
                        ) : null}
                        <Pressable
                          style={styles.iconAction}
                          onPress={() => startDeleteCategory(category.id)}
                        >
                          <ActionGlyph type="delete" color={COLORS.text} />
                        </Pressable>
                      </View>
                    </View>
                  );
                })
              )}
            </ScrollView>
            <View style={styles.categoryAddRow}>
              <TextInput
                style={[styles.input, styles.categoryAddInput]}
                value={newCategoryName}
                onChangeText={setNewCategoryName}
                placeholder={t("label.newCategoryPlaceholder")}
                placeholderTextColor="#7a7a7a"
                onSubmitEditing={() => createCategory(newCategoryName)}
              />
              <Pressable
                style={[styles.primaryButton, styles.categoryAddButton]}
                onPress={() => createCategory(newCategoryName)}
              >
                <Text style={styles.primaryButtonText}>+</Text>
              </Pressable>
            </View>
            <Pressable
              style={styles.secondaryButton}
              onPress={() => setCategoriesModalOpen(false)}
            >
              <Text style={styles.secondaryButtonText}>{t("label.close")}</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    );
  };

  const renderCategoryDeleteModal = () => {
    if (!categoryPendingDeleteId) {
      return null;
    }
    const pendingCategory = categories.find(
      (category) => category.id === categoryPendingDeleteId
    );
    const sportsInPendingCategory = sports.filter(
      (sport) => sport.categoryId === categoryPendingDeleteId
    );
    const otherCategoriesForMove = categories.filter(
      (category) => category.id !== categoryPendingDeleteId
    );
    const moveBlocked =
      sportsInPendingCategory.length > 0 &&
      categoryDeleteResolution === "move" &&
      !categoryDeleteTargetId;
    return (
      <Modal
        visible={!!categoryPendingDeleteId}
        animationType="fade"
        transparent
        onRequestClose={cancelDeleteCategory}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Text style={[styles.modalTitle, styles.categoryDeleteWarningTitle]}>
              {t("label.categoryDeleteWarningTitle")}
            </Text>
            <Text style={styles.modalSubtitle}>
              {t("label.categoryDeleteWarningBody", {
                name: pendingCategory?.name || "",
              })}
            </Text>
            {sportsInPendingCategory.length > 0 ? (
              <>
                <Text style={styles.helperText}>
                  {t("label.categoryDeleteSportsCount", {
                    count: sportsInPendingCategory.length,
                  })}
                </Text>
                <View style={styles.categoryDeleteChoiceRow}>
                  <Pressable
                    style={[
                      styles.quickActionButton,
                      categoryDeleteResolution === "delete" &&
                        styles.quickActionButtonActive,
                    ]}
                    onPress={() => setCategoryDeleteResolution("delete")}
                  >
                    <Text
                      style={[
                        styles.quickActionText,
                        categoryDeleteResolution === "delete" &&
                          styles.quickActionTextActive,
                      ]}
                    >
                      {t("label.categoryDeleteSportsToo")}
                    </Text>
                  </Pressable>
                  {otherCategoriesForMove.length > 0 ? (
                    <Pressable
                      style={[
                        styles.quickActionButton,
                        categoryDeleteResolution === "move" &&
                          styles.quickActionButtonActive,
                      ]}
                      onPress={() => setCategoryDeleteResolution("move")}
                    >
                      <Text
                        style={[
                          styles.quickActionText,
                          categoryDeleteResolution === "move" &&
                            styles.quickActionTextActive,
                        ]}
                      >
                        {t("label.categoryDeleteMoveSports")}
                      </Text>
                    </Pressable>
                  ) : null}
                </View>
                {categoryDeleteResolution === "move" ? (
                  <View style={styles.quickActionsRow}>
                    {otherCategoriesForMove.map((category) => (
                      <Pressable
                        key={category.id}
                        style={[
                          styles.quickActionButton,
                          categoryDeleteTargetId === category.id &&
                            styles.quickActionButtonActive,
                        ]}
                        onPress={() => setCategoryDeleteTargetId(category.id)}
                      >
                        <Text
                          style={[
                            styles.quickActionText,
                            categoryDeleteTargetId === category.id &&
                              styles.quickActionTextActive,
                          ]}
                        >
                          {displayCategoryName(category)}
                        </Text>
                      </Pressable>
                    ))}
                  </View>
                ) : null}
              </>
            ) : null}
            <View style={styles.modalActions}>
              <Pressable style={styles.secondaryButton} onPress={cancelDeleteCategory}>
                <Text style={styles.secondaryButtonText}>{t("label.cancel")}</Text>
              </Pressable>
              <Pressable
                style={[
                  styles.primaryButton,
                  styles.detailDangerButton,
                  moveBlocked && styles.categoryDeleteButtonDisabled,
                ]}
                disabled={moveBlocked}
                onPress={confirmDeleteCategory}
              >
                <Text style={styles.primaryButtonText}>
                  {t("label.categoryDeleteConfirmButton")}
                </Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    );
  };

  const renderColorPickerModal = () => {
    if (!colorPickerVisible) {
      return null;
    }
    return (
      <Modal
        visible
        animationType="slide"
        transparent
        onRequestClose={() => setColorPickerVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.modalCard, styles.colorPickerCard]}>
            <Text style={styles.modalTitle}>{t("label.chooseSportColor")}</Text>
            <Text style={styles.modalSubtitle}>
              {t("label.chooseSportColorHint")}
            </Text>
            <View style={styles.colorPickerGrid}>
              {SPORT_COLOR_POOL.map((color, index) => (
                <Pressable
                  key={`sport-color-${color}-${index}`}
                  style={[
                    styles.colorPickerSwatch,
                    colorPickerSelection === index &&
                      styles.colorPickerSwatchActive,
                    { backgroundColor: color },
                  ]}
                  onPress={() => setColorPickerSelection(index)}
                />
              ))}
            </View>
            <View style={styles.modalActions}>
              <Pressable
                style={styles.secondaryButton}
                onPress={() => setColorPickerVisible(false)}
              >
                <Text style={styles.secondaryButtonText}>
                  {t("label.cancel")}
                </Text>
              </Pressable>
              <Pressable
                style={styles.primaryButton}
                onPress={() => {
                  if (Number.isInteger(colorPickerSelection)) {
                    setSportModalColorId(colorPickerSelection);
                  }
                  setColorPickerVisible(false);
                }}
              >
                <Text style={styles.primaryButtonText}>
                  {t("label.confirm")}
                </Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    );
  };

  const renderSickLimitSettingsModal = () => {
    if (!isSickLimitSettingsOpen) {
      return null;
    }
    const isSickLimitSaveDisabled = !sickLimitInput.trim();
    return (
      <Modal
        visible={isSickLimitSettingsOpen}
        animationType="fade"
        transparent
        onRequestClose={() => setIsSickLimitSettingsOpen(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>{t("label.sickModeLimitTitle")}</Text>
            <Text style={styles.modalSubtitle}>
              {t("label.sickModeLimitDescription")}
            </Text>
            <TextInput
              style={styles.input}
              value={sickLimitInput}
              onChangeText={setSickLimitInput}
              keyboardType="number-pad"
              placeholder="30"
              placeholderTextColor="#7a7a7a"
            />
            <View style={styles.modalActions}>
              <Pressable
                style={styles.secondaryButton}
                onPress={() => setIsSickLimitSettingsOpen(false)}
              >
                <Text style={styles.secondaryButtonText}>
                  {t("label.cancel")}
                </Text>
              </Pressable>
              <Pressable
                style={[
                  styles.primaryButton,
                  isSickLimitSaveDisabled && { opacity: 0.5 },
                ]}
                onPress={saveSickLimitSettings}
                disabled={isSickLimitSaveDisabled}
              >
                <Text style={styles.primaryButtonText}>{t("label.save")}</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    );
  };

  const renderInfoModal = () => {
    if (!infoModalKey) {
      return null;
    }
    return (
      <Modal
        visible={!!infoModalKey}
        animationType="fade"
        transparent
        onRequestClose={() => setInfoModalKey(null)}
      >
        <Pressable
          style={styles.modalOverlay}
          onPress={() => setInfoModalKey(null)}
        >
          <Pressable
            style={styles.modalCard}
            onPress={(event) => event.stopPropagation()}
          >
            <Text style={styles.modalTitle}>
              {infoModalKey === "type"
                ? t("label.typeInfoTitle")
                : infoModalKey === "difficulty"
                ? t("label.difficultyLabel")
                : t("label.weightExerciseInfoTitle")}
            </Text>
            <Text style={styles.modalSubtitle}>
              {infoModalKey === "type"
                ? t("label.typeHelp")
                : infoModalKey === "difficulty"
                ? t("label.difficultyDescription")
                : t("label.weightExerciseInfoBody")}
            </Text>
            {infoModalKey === "difficulty" && screenTimeFeaturesEnabled ? (
              <View style={styles.difficultyFormulaList}>
                <View style={styles.difficultyFormulaRow}>
                  <Text style={styles.difficultyFormulaLabel}>
                    {t("label.formulaTimeBased")}
                  </Text>
                  <Text style={styles.difficultyFormulaValue}>
                    {t("label.formulaTimeUnit")} ×{" "}
                    {formatFactorValue(ADMIN_FACTOR_TIME)} ×{" "}
                    {t("label.formulaUserFactor")}
                  </Text>
                </View>
                <View style={styles.difficultyFormulaRow}>
                  <Text style={styles.difficultyFormulaLabel}>
                    {t("label.formulaRepsBased")}
                  </Text>
                  <Text style={styles.difficultyFormulaValue}>
                    {repsShort} × {formatFactorValue(ADMIN_FACTOR_REPS)} ×{" "}
                    {t("label.formulaUserFactor")}
                  </Text>
                </View>
                <View style={styles.difficultyFormulaRow}>
                  <Text style={styles.difficultyFormulaLabel}>
                    {t("label.formulaWeighted")}
                  </Text>
                  <Text style={styles.difficultyFormulaValue}>
                    {t("label.weightUnit")} × {repsShort} ×{" "}
                    {t("label.formulaUserFactor")} ×{" "}
                    {formatFactorValue(ADMIN_FACTOR_WEIGHTED)}
                  </Text>
                </View>
              </View>
            ) : null}
            <View style={styles.modalActions}>
              <Pressable
                style={styles.secondaryButton}
                onPress={() => setInfoModalKey(null)}
              >
                <Text style={styles.secondaryButtonText}>{t("label.close")}</Text>
              </Pressable>
            </View>
          </Pressable>
        </Pressable>
      </Modal>
    );
  };

  const renderManualTimeModal = () => {
    if (!isManualTimeModalOpen || !selectedSport || selectedSport.type !== "time") {
      return null;
    }
    const manualTimeInputSeconds = manualTimeSecondsFromParts(
      manualTimeHours,
      manualTimeMinutes,
      manualTimeSeconds
    );
    const manualTimeKmValue = parsePositiveNumber(manualTimeKm);
    const manualTimePreviewSeconds =
      manualTimeInputSeconds > 0
        ? screenSecondsForEntry(selectedSport, {
            seconds: manualTimeInputSeconds,
            km: manualTimeKmValue,
          })
        : 0;
    return (
      <Modal
        visible={isManualTimeModalOpen}
        animationType="slide"
        transparent
        onRequestClose={() => setIsManualTimeModalOpen(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.modalCard, styles.manualTimeModalCard]}>
            <Text style={styles.modalTitle}>{t("label.manualTimeEntryTitle")}</Text>
            <Text style={styles.modalSubtitle}>{t("label.manualTimeEntryHint")}</Text>
            <View style={styles.manualTimeModalBody}>
              <View style={styles.manualTimeInputsRow}>
                <View style={styles.manualTimeInputWrap}>
                  <Text style={styles.manualTimeInputLabel}>
                    {t("label.manualTimeEntryHours")}
                  </Text>
                  <TextInput
                    style={[styles.input, styles.manualTimeInput]}
                    ref={manualTimeHoursRef}
                    value={manualTimeHours}
                    onChangeText={setManualTimeHours}
                    placeholder={t("label.manualTimeEntryHours")}
                    placeholderTextColor="#7a7a7a"
                    keyboardType="decimal-pad"
                    maxLength={5}
                  />
                </View>
                <View style={styles.manualTimeInputWrap}>
                  <Text style={styles.manualTimeInputLabel}>
                    {t("label.manualTimeEntryMinutes")}
                  </Text>
                  <TextInput
                    style={[styles.input, styles.manualTimeInput]}
                    ref={manualTimeMinutesRef}
                    value={manualTimeMinutes}
                    onChangeText={setManualTimeMinutes}
                    placeholder={t("label.manualTimeEntryMinutes")}
                    placeholderTextColor="#7a7a7a"
                    keyboardType="decimal-pad"
                    maxLength={5}
                  />
                </View>
                <View style={styles.manualTimeInputWrap}>
                  <Text style={styles.manualTimeInputLabel}>
                    {t("label.manualTimeEntrySeconds")}
                  </Text>
                  <TextInput
                    style={[styles.input, styles.manualTimeInput]}
                    ref={manualTimeSecondsRef}
                    value={manualTimeSeconds}
                    onChangeText={setManualTimeSeconds}
                    placeholder={t("label.manualTimeEntrySeconds")}
                    placeholderTextColor="#7a7a7a"
                    keyboardType="number-pad"
                    maxLength={2}
                  />
                </View>
              </View>
              <View style={styles.manualTimeInputsRow}>
                <View style={styles.manualTimeInputWrap}>
                  <Text style={styles.manualTimeInputLabel}>
                    {t("label.distanceKm")}
                  </Text>
                  <TextInput
                    style={[styles.input, styles.manualTimeInput]}
                    ref={manualTimeKmRef}
                    value={manualTimeKm}
                    onChangeText={setManualTimeKm}
                    placeholder="5.0"
                    placeholderTextColor="#7a7a7a"
                    keyboardType="decimal-pad"
                    maxLength={6}
                  />
                </View>
              </View>
              <Text style={styles.manualEntryHelper}>
                {t("label.distanceKmHint")}
              </Text>
              {screenTimeFeaturesEnabled ? (
                <Text style={styles.manualEntryPreview}>
                  {t("label.manualTimeEntryPreview")}:{" "}
                  {formatScreenTime(manualTimePreviewSeconds)}
                </Text>
              ) : null}
            </View>
            <View style={styles.modalActions}>
              <Pressable
                style={styles.secondaryButton}
                onPress={() => setIsManualTimeModalOpen(false)}
              >
                <Text style={styles.secondaryButtonText}>{t("label.cancel")}</Text>
              </Pressable>
              <Pressable
                style={styles.primaryButton}
                onPress={handleManualTimeLog}
              >
                <Text style={styles.primaryButtonText}>
                  {t("label.manualTimeEntryButton")}
                </Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    );
  };

  const handleStart = () => {
    resumeEntryRef.current = null;
    sessionStartRef.current = Date.now();
    setSessionSeconds(0);
    setRunning(true);
    if (selectedSport) {
      setRunningSportId(selectedSport.id);
      setRunningSportLabel(getSportLabel(selectedSport));
    } else {
      setRunningSportId(null);
      setRunningSportLabel("");
    }
    maybeAdvanceTutorial("trackAction");
  };

  const handleResumeStart = (entry) => {
    if (!selectedSport || !entry || isIncrementalTimeSport(selectedSport)) {
      return;
    }
    const priorSeconds = Number(entry.seconds || 0);
    const priorKm = Number(entry.km || 0);
    const priorScreenSeconds = Number.isFinite(entry.screenSeconds)
      ? entry.screenSeconds
      : screenSecondsForEntry(selectedSport, entry);
    resumeEntryRef.current = {
      id: entry.id,
      ts: entry.ts || Date.now(),
      seconds: priorSeconds,
      km: priorKm,
      screenSeconds: priorScreenSeconds,
    };
    sessionStartRef.current = Date.now() - priorSeconds * 1000;
    setSessionSeconds(priorSeconds);
    setRunning(true);
    setRunningSportId(selectedSport.id);
    setRunningSportLabel(getSportLabel(selectedSport));
    maybeAdvanceTutorial("trackAction");
  };

  const handleStop = () => {
    if (runningSportId && selectedSport?.id && selectedSport.id !== runningSportId) {
      openSportFromOverlay(runningSportId);
      return;
    }
    const elapsed =
      sessionStartRef.current != null
        ? Math.max(
            0,
            Math.floor((Date.now() - sessionStartRef.current) / 1000)
          )
        : sessionSeconds;
    setRunning(false);
    setRunningSportId(null);
    setRunningSportLabel("");
    if (!selectedSport) {
      setSessionSeconds(0);
      sessionStartRef.current = null;
      resumeEntryRef.current = null;
      return;
    }
    const resumeInfo = resumeEntryRef.current;
    if (resumeInfo?.id) {
      const baseSeconds = resumeInfo.seconds || 0;
      const baseKm = resumeInfo.km || 0;
      const baseScreenSeconds = resumeInfo.screenSeconds || 0;
      const km = parsePositiveNumber(manualTimeKm);
      const deltaSeconds = Math.max(0, elapsed - baseSeconds);
      const nextSeconds = Math.max(baseSeconds, elapsed);
      const nextKm = baseKm + km;
      const nextEntry = updateLogEntry(selectedSport, resumeInfo.id, (current) => {
        if (!current) {
          return current;
        }
        const next = {
          ...current,
          seconds: nextSeconds,
          km: selectedSport.type === "time" ? nextKm : current.km || 0,
        };
        next.screenSeconds = screenSecondsForEntry(selectedSport, next);
        return next;
      });
      if (nextEntry) {
        const nextScreenSeconds = nextEntry.screenSeconds || 0;
        const deltaScreenSeconds = Math.max(0, nextScreenSeconds - baseScreenSeconds);
        updateDayStat(selectedSport.id, (dayStats) => ({
          ...dayStats,
          seconds: dayStats.seconds + deltaSeconds,
          km: (dayStats.km || 0) + km,
          screenSeconds: (dayStats.screenSeconds || 0) + deltaScreenSeconds,
        }));
      }
      setSessionSeconds(0);
      sessionStartRef.current = null;
      resumeEntryRef.current = null;
      setManualTimeKm("");
      return;
    }
    if (elapsed > 0) {
      const km = parsePositiveNumber(manualTimeKm);
      const entry = addLogEntry(selectedSport, {
        ts: Date.now(),
        seconds: elapsed,
        km,
        incrementalTimeEnabled: isIncrementalTimeSport(selectedSport),
        incrementalTimeFactor: incrementalTimeFactorForSport(selectedSport),
      });
      const addedSeconds =
        entry?.screenSeconds ??
        screenSecondsForEntry(selectedSport, {
          seconds: elapsed,
        });
      updateDayStat(selectedSport.id, (dayStats) => ({
        ...dayStats,
        seconds: dayStats.seconds + elapsed,
        km: (dayStats.km || 0) + km,
        screenSeconds: (dayStats.screenSeconds || 0) + addedSeconds,
      }));
    }
    setSessionSeconds(0);
    sessionStartRef.current = null;
    setManualTimeKm("");
  };

  const handleManualTimeLog = () => {
    const currentSport = selectedSportRef.current;
    if (!currentSport || currentSport.type !== "time") {
      return;
    }
    const totalSeconds = manualTimeSecondsFromParts(
      manualTimeHours,
      manualTimeMinutes,
      manualTimeSeconds
    );
    if (totalSeconds <= 0) {
      return;
    }
    const km = parsePositiveNumber(manualTimeKm);
    const timestamp = Date.now();
    const entryPayload = { ts: timestamp, seconds: totalSeconds, km };
    const loggedEntry = addLogEntry(currentSport, entryPayload);
    const addedSeconds =
      loggedEntry?.screenSeconds ??
      screenSecondsForEntry(currentSport, entryPayload);
    updateDayStat(currentSport.id, (dayStats) => ({
      ...dayStats,
      seconds: (dayStats.seconds || 0) + totalSeconds,
      km: (dayStats.km || 0) + km,
      screenSeconds: (dayStats.screenSeconds || 0) + addedSeconds,
    }));
    setManualTimeMinutes("");
    setManualTimeSeconds("");
    setManualTimeHours("");
    setManualTimeKm("");
    setIsManualTimeModalOpen(false);
    maybeAdvanceTutorial("trackAction");
  };

  const handleWorkoutStart = () => {
    if (workoutRunning) {
      return;
    }
    const now = Date.now();
    setCurrentWorkout({
      id: `workout-${now}`,
      startTs: now,
      exercises: [],
    });
    workoutStartRef.current = now;
    setWorkoutSeconds(0);
    setWorkoutSessionCount(0);
    setWorkoutRunning(true);
    setWorkoutDetailId(null);
  };

  const handleContinueWorkout = useCallback(
    (session) => {
      if (workoutRunning || !session) {
        return;
      }
      const now = Date.now();
      const exercises = (session.exercises || []).map((entry) => ({
        ...entry,
      }));
      setCurrentWorkout({
        id: `workout-${now}`,
        startTs: now,
        exercises,
      });
      workoutStartRef.current = now;
      setWorkoutSeconds(0);
      setWorkoutSessionCount(0);
      setWorkoutRunning(true);
      setWorkoutDetailId(null);
    },
    [workoutRunning]
  );

  const handleWorkoutStop = () => {
    if (!workoutRunning) {
      return;
    }
    const now = Date.now();
    const startTs = workoutStartRef.current || now;
    const durationSeconds = Math.max(0, Math.floor((now - startTs) / 1000));
    const workoutScreenSeconds = sumScreenSecondsForRange(startTs, now);
    const completedWorkout = {
      id: currentWorkout?.id || `workout-${now}`,
      startTs,
      endTs: now,
      duration: durationSeconds,
      screenSeconds: workoutScreenSeconds,
      exercises: currentWorkout?.exercises || [],
    };
    workoutStartRef.current = null;
    setWorkoutRunning(false);
    setWorkoutSeconds(0);
    setCurrentWorkout(null);
    setWorkoutHistory((prev) => {
      const next = [completedWorkout, ...prev].slice(0, 20);
      AsyncStorage.setItem(STORAGE_KEYS.workouts, JSON.stringify(next));
      return next;
    });
    setWorkoutDetailId(completedWorkout.id);
  };

  const recordWorkoutExercise = (sport) => {
    if (!currentWorkout || !sport) {
      return;
    }
    setCurrentWorkout((prev) => {
      if (!prev) {
        return prev;
      }
      const previousExercises = prev.exercises || [];
      const nextExercises = [...previousExercises];
      const index = nextExercises.findIndex((entry) => entry.sportId === sport.id);
      if (index >= 0) {
        nextExercises[index] = {
          ...nextExercises[index],
          count: (nextExercises[index].count || 0) + 1,
        };
      } else {
        nextExercises.push({ sportId: sport.id, count: 1 });
      }
      return { ...prev, exercises: nextExercises };
    });
  };

  const sumScreenSecondsForRange = (startTs, endTs) => {
    if (!startTs || !endTs) {
      return 0;
    }
    const sportMap = new Map(sports.map((sport) => [sport.id, sport]));
    let total = 0;
    Object.entries(logs || {}).forEach(([sportId, sportLogs]) => {
      const sport = sportMap.get(sportId);
      if (!sport) {
        return;
      }
      Object.values(sportLogs || {}).forEach((dayEntries) => {
        (dayEntries || []).forEach((entry) => {
          if (!entry || !entry.ts) {
            return;
          }
          if (entry.ts < startTs || entry.ts > endTs) {
            return;
          }
          total += resolveEntryScreenSeconds(sport, entry);
        });
      });
    });
    return Math.max(0, Math.floor(total));
  };

  const handleWorkoutExercisePress = (sport) => {
    if (!workoutRunning) {
      Alert.alert(
        t("label.startWorkout"),
        t("label.startWorkoutFirst"),
        [{ text: t("label.close"), style: "cancel" }],
        { cancelable: true }
      );
      return;
    }
    const exerciseEntry = {
      ts: Date.now(),
    };
    if (sport.type === "reps") {
      exerciseEntry.reps = 1;
    }
    if (sport.type === "time" && Number.isFinite(sport.defaultRateMinutes)) {
      exerciseEntry.seconds = Math.max(1, sport.defaultRateMinutes * 60);
    }
    const loggedEntry = addLogEntry(sport, exerciseEntry);
    const addedSeconds =
      loggedEntry?.screenSeconds ??
      screenSecondsForEntry(sport, exerciseEntry);
    updateDayStat(sport.id, (dayStats) => ({
      ...dayStats,
      reps: dayStats.reps + (exerciseEntry.reps || 0),
      seconds: dayStats.seconds + (exerciseEntry.seconds || 0),
      screenSeconds: (dayStats.screenSeconds || 0) + addedSeconds,
    }));
    setWorkoutSessionCount((prev) => prev + 1);
    recordWorkoutExercise(sport);
    handleSelectSport(sport.id);
  };

  const deleteWorkout = (workoutId) => {
    setWorkoutHistory((prev) => {
      const next = (prev || []).filter((entry) => entry.id !== workoutId);
      AsyncStorage.setItem(STORAGE_KEYS.workouts, JSON.stringify(next));
      return next;
    });
    if (workoutDetailId === workoutId) {
      setWorkoutDetailId(null);
    }
  };

const getSpeechLocale = () => {
  const preferred = normalizeSpeechLocale(SPEECH_LOCALES[language]);
  if (preferred) {
    return preferred;
  }
  return normalizeSpeechLocale("en-US");
};

  const cleanupTutorialSamplePushup = useCallback(
    (sport, entry) => {
      if (!sport || !entry?.id || tutorialSamplePushupRef.current.cleaned) {
        return;
      }
      const dayKey = dateKeyFromDate(entry.ts || Date.now());
      let nextDayEntries = null;
      setLogs((prev) => {
        const nextLogs = { ...prev };
        const sportLogs = { ...(nextLogs[sport.id] || {}) };
        const dayEntries = [...(sportLogs[dayKey] || [])];
        const filtered = dayEntries.filter((item) => item.id !== entry.id);
        nextDayEntries = filtered;
        if (filtered.length === 0) {
          delete sportLogs[dayKey];
        } else {
          sportLogs[dayKey] = filtered;
        }
        if (Object.keys(sportLogs).length === 0) {
          delete nextLogs[sport.id];
        } else {
          nextLogs[sport.id] = sportLogs;
        }
        AsyncStorage.setItem(STORAGE_KEYS.logs, JSON.stringify(nextLogs));
        return nextLogs;
      });
      if (nextDayEntries !== null) {
        syncDayStatsFromEntries(sport.id, dayKey, nextDayEntries);
      }
      removeScreenTimeEntry(entry.id);
      refreshUsageState();
      tutorialSamplePushupRef.current.cleaned = true;
    },
    [refreshUsageState, syncDayStatsFromEntries]
  );

  useEffect(() => {
    if (tutorialStep?.id !== "samplePushupInfo") {
      return;
    }
    if (running) {
      setRunning(false);
      setSessionSeconds(0);
      sessionStartRef.current = null;
      resumeEntryRef.current = null;
      setRunningSportId(null);
      setRunningSportLabel("");
    }
    const info = tutorialSamplePushupRef.current;
    if (!info?.entry || info.cleaned) {
      return;
    }
    const sport = sports.find((item) => item.id === info.sportId);
    if (!sport) {
      return;
    }
    cleanupTutorialSamplePushup(sport, info.entry);
  }, [tutorialStep, cleanupTutorialSamplePushup, sports, running]);

  const incrementReps = () => {
    const currentSport = selectedSportRef.current;
    if (!currentSport || currentSport.type !== "reps") {
      return;
    }
    /*
    if (workoutTrackingMode) {
      recordWorkoutExercise(currentSport);
      setWorkoutSessionCount((prev) => prev + 1);
    }
    */
    const pending = pendingRepsRef.current;
    if (pending.sport && pending.sport.id !== currentSport.id) {
      commitPendingReps();
    }
    const next = (pendingRepsRef.current.sport ? pendingRepsRef.current.reps : 0) + 1;
    pendingRepsRef.current = { sport: currentSport, reps: next };
    setPendingReps(next);
  };

  const commitPendingReps = () => {
    const { sport, reps } = pendingRepsRef.current || {};
    pendingRepsRef.current = { sport: null, reps: 0 };
    setPendingReps(0);
    if (!sport || !reps || reps <= 0) {
      return;
    }
    const entryPayload = { ts: Date.now(), reps };
    const entry = addLogEntry(sport, entryPayload);
    const addedSeconds =
      entry?.screenSeconds ?? screenSecondsForEntry(sport, entryPayload);
    updateDayStat(sport.id, (dayStats) => ({
      ...dayStats,
      reps: (dayStats.reps || 0) + reps,
      screenSeconds: (dayStats.screenSeconds || 0) + addedSeconds,
    }));
  };

  commitPendingRepsRef.current = commitPendingReps;

  const discardPendingReps = () => {
    pendingRepsRef.current = { sport: null, reps: 0 };
    setPendingReps(0);
  };

  const handleManualRepsLog = () => {
    const currentSport = selectedSportRef.current;
    if (!currentSport || currentSport.type !== "reps") {
      return;
    }
    const reps = Math.max(0, Number.parseInt(manualRepsInput, 10) || 0);
    if (reps <= 0) {
      return;
    }
    /*
    if (workoutTrackingMode) {
      recordWorkoutExercise(currentSport);
      setWorkoutSessionCount((prev) => prev + 1);
    }
    */
    const timestamp = Date.now();
    const entryPayload = { ts: timestamp, reps };
    const entry = addLogEntry(currentSport, entryPayload);
    const addedSeconds =
      entry?.screenSeconds ??
      screenSecondsForEntry(currentSport, entryPayload);
    updateDayStat(currentSport.id, (dayStats) => ({
      ...dayStats,
      reps: (dayStats.reps || 0) + reps,
      screenSeconds: (dayStats.screenSeconds || 0) + addedSeconds,
    }));
    setManualRepsInput("");
    maybeAdvanceTutorial("trackAction");
  };

  const ensureAudioPermission = async () => {
    if (!isAndroid) {
      return true;
    }
    const permission = PermissionsAndroid.PERMISSIONS.RECORD_AUDIO;
    const alreadyGranted = await PermissionsAndroid.check(permission);
    if (alreadyGranted) {
      return true;
    }
    const granted = await PermissionsAndroid.request(permission);
    return granted === PermissionsAndroid.RESULTS.GRANTED;
  };

  const requestNotificationPermission = async () => {
    if (!isAndroid) {
      return;
    }
    if (Number(Platform.Version) < 33) {
      return;
    }
    const result = await PermissionsAndroid.request(
      PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS
    );
    await AsyncStorage.setItem(STORAGE_KEYS.notificationsPermissions, "1");
    setNotificationsPrompted(true);
    setNotificationsGranted(
      result === PermissionsAndroid.RESULTS.GRANTED
    );
  };

  const openNotificationSettings = () => {
    if (isAndroid) {
      if (Number(Platform.Version) < 33) {
        return;
      }
      Linking.openSettings();
      return;
    }
    if (isIos) {
      openIosNotificationSettings();
    }
  };

  const openAppSettingsFallback = useCallback(async () => {
    try {
      await Linking.openSettings();
    } catch (error) {
      console.warn("Failed to open settings fallback", error);
    }
  }, []);

  const openIosNotificationSettings = useCallback(async () => {
    // iOS only lists apps under notification settings after they asked once.
    const granted = await ensureIosNotificationPermission();
    if (!granted) {
      openAppSettingsFallback();
    }
  }, [openAppSettingsFallback]);

  useEffect(() => {
    if (!hasLoaded || !iosScreenTimeEnabled || iosScreenTimeSetupNeeded) {
      return;
    }
    // Screen Time is set up: make sure the extension notifications can show.
    ensureIosNotificationPermission();
  }, [hasLoaded, iosScreenTimeSetupNeeded]);

  const maybePromptNotifications = async () => {
    if (notificationsPromptedRef.current) {
      return;
    }
    if (isAndroid) {
      if (Number(Platform.Version) < 33) {
        notificationsPromptedRef.current = true;
        await AsyncStorage.setItem(STORAGE_KEYS.notificationsPermissions, "1");
        setNotificationsPrompted(true);
        return;
      }
      const prompted = await AsyncStorage.getItem(
        STORAGE_KEYS.notificationsPermissions
      );
      if (prompted) {
        notificationsPromptedRef.current = true;
        setNotificationsPrompted(true);
        return;
      }
      notificationsPromptedRef.current = true;
      Alert.alert(
        t("label.notificationsPromptTitle"),
        t("label.notificationsPromptBody"),
        [
          {
            text: t("label.notificationsPromptCancel"),
            style: "cancel",
            onPress: async () => {
              await AsyncStorage.setItem(
                STORAGE_KEYS.notificationsPermissions,
                "1"
              );
              setNotificationsPrompted(true);
            },
          },
          {
            text: t("label.notificationsPromptConfirm"),
            onPress: requestNotificationPermission,
          },
        ],
        { cancelable: true }
      );
      return;
    }
    if (isIos) {
      const prompted = await AsyncStorage.getItem(
        STORAGE_KEYS.notificationsPermissions
      );
      if (prompted) {
        notificationsPromptedRef.current = true;
        setNotificationsPrompted(true);
        return;
      }
      notificationsPromptedRef.current = true;
      Alert.alert(
        t("label.notificationsPromptTitle"),
        t("label.notificationsPromptBody"),
        [
          {
            text: t("label.notificationsPromptCancel"),
            style: "cancel",
            onPress: async () => {
              await AsyncStorage.setItem(
                STORAGE_KEYS.notificationsPermissions,
                "1"
              );
              setNotificationsPrompted(true);
            },
          },
          {
            text: t("label.notificationsPromptConfirm"),
            onPress: async () => {
              await AsyncStorage.setItem(
                STORAGE_KEYS.notificationsPermissions,
                "1"
              );
              setNotificationsPrompted(true);
              await openIosNotificationSettings();
            },
          },
        ],
        { cancelable: true }
      );
    }
  };

  const setListeningState = (value) => {
    voiceListeningRef.current = value;
    setVoiceListening(value);
  };

  const hideVoiceInstruction = () => {
    if (voiceInstructionTimeoutRef.current) {
      clearTimeout(voiceInstructionTimeoutRef.current);
      voiceInstructionTimeoutRef.current = null;
    }
    setVoiceInstructionVisible(false);
  };

  const showVoiceInstructionBriefly = () => {
    if (voiceInstructionTimeoutRef.current) {
      clearTimeout(voiceInstructionTimeoutRef.current);
    }
    setVoiceInstructionVisible(true);
    voiceInstructionTimeoutRef.current = setTimeout(() => {
      voiceInstructionTimeoutRef.current = null;
      setVoiceInstructionVisible(false);
    }, 6500);
  };

  const getAndroidSpeechServices = async () => {
    if (!isAndroid) {
      return null;
    }
    try {
      const services = await Voice.getSpeechRecognitionServices();
      return Array.isArray(services) ? services : null;
    } catch (error) {
      return null;
    }
  };

  const startVoice = async () => {
    if (voiceListeningRef.current) {
      return;
    }
    setVoiceError(null);
    const currentSport = selectedSportRef.current;
    if (
      !voiceCountingAvailable ||
      !currentSport ||
      currentSport.type !== "reps"
    ) {
      setVoiceEnabled(false);
      voiceEnabledRef.current = false;
      voiceSportIdRef.current = null;
      hideVoiceInstruction();
      return;
    }
    try {
      const hasPermission = await ensureAudioPermission();
      if (!hasPermission) {
        setVoiceError(t("label.voicePermissionMissing"));
        setVoiceEnabled(false);
        voiceEnabledRef.current = false;
        voiceSportIdRef.current = null;
        hideVoiceInstruction();
        return;
      }
      if (isIos) {
        const available = await Voice.isAvailable();
        if (!available) {
          setVoiceError(t("label.voiceUnavailable"));
          setVoiceEnabled(false);
          voiceEnabledRef.current = false;
          voiceSportIdRef.current = null;
          hideVoiceInstruction();
          return;
        }
      } else {
        const available = await Voice.isAvailable();
        if (!available) {
          const services = await getAndroidSpeechServices();
          if (!services || services.length === 0) {
            setVoiceError(t("label.voiceServiceMissing"));
            setVoiceEnabled(false);
            voiceEnabledRef.current = false;
            voiceSportIdRef.current = null;
            hideVoiceInstruction();
            return;
          }
        }
      }
      if (isAndroid) {
        await Voice.start(getSpeechLocale(), {
          REQUEST_PERMISSIONS_AUTO: true,
        });
      } else {
        await Voice.start(getSpeechLocale());
      }
      setListeningState(true);
    } catch (error) {
      setListeningState(false);
      const message =
        typeof error?.message === "string" && error.message.trim().length > 0
          ? error.message
          : t("label.voiceError");
      setVoiceError(message);
      setVoiceEnabled(false);
      voiceEnabledRef.current = false;
      voiceSportIdRef.current = null;
      hideVoiceInstruction();
    }
  };

  const stopVoice = async () => {
    setListeningState(false);
    try {
      await Voice.stop();
    } catch (error) {
      // Ignore stop errors when not active.
    }
  };

  const handleVoiceResults = (event) => {
    const currentSport = selectedSportRef.current;
    if (
      !voiceCountingAvailable ||
      !currentSport ||
      currentSport.type !== "reps"
    ) {
      return;
    }
    const transcript = (event?.value || []).join(" ");
    const token = extractNumberToken(transcript, languageRef.current);
    if (!token) {
      return;
    }
    setVoiceError(null);
    const now = Date.now();
    if (
      token === lastVoiceTokenRef.current &&
      now - lastVoiceAtRef.current < 1200
    ) {
      return;
    }
    lastVoiceTokenRef.current = token;
    lastVoiceAtRef.current = now;
    incrementReps();
  };

  const handleVoiceError = (event) => {
    setListeningState(false);
    if (!voiceEnabledRef.current) {
      return;
    }
    const error = event?.error;
    const errorCode = error?.code;
    const trimmedMessage =
      typeof error?.message === "string" ? error.message.trim() : "";
    const languageUnsupported = errorCode === "10" || errorCode === "11";
    if (languageUnsupported) {
      setVoiceError(t("label.voiceUnavailable"));
      setVoiceEnabled(false);
      voiceEnabledRef.current = false;
      voiceSportIdRef.current = null;
      hideVoiceInstruction();
      return;
    }
    // Android SpeechRecognizer error 7 (no match) and 6 (speech timeout)
    // fire constantly during normal pauses between reps - onSpeechEnd
    // already restarts listening right after, so surfacing these as a
    // user-facing error just makes the status text flash on every pause.
    const isBenignSilence = errorCode === "7" || errorCode === "6";
    if (isBenignSilence) {
      return;
    }
    const message =
      trimmedMessage.length > 0 ? trimmedMessage : t("label.voiceError");
    setVoiceError(message);
  };

  const handleVoiceEnd = () => {
    setListeningState(false);
    const currentSport = selectedSportRef.current;
    if (
      voiceCountingAvailable &&
      voiceEnabledRef.current &&
      currentSport?.type === "reps"
    ) {
      startVoice();
    }
  };

  const toggleVoice = () => {
    if (!voiceCountingAvailable) {
      return;
    }
    const nextEnabled = !voiceEnabledRef.current;
    voiceEnabledRef.current = nextEnabled;
    voiceSportIdRef.current = nextEnabled
      ? selectedSportRef.current?.id || null
      : null;
    setVoiceEnabled(nextEnabled);
    if (!nextEnabled) {
      setVoiceError(null);
      hideVoiceInstruction();
      stopVoice();
    } else {
      showVoiceInstructionBriefly();
    }
  };

  const userSports = useMemo(
    () => sports.filter((sport) => !isSystemSport(sport)),
    [sports]
  );
  const activeSports = userSports.filter((sport) => !sport.hidden);
  const chartFilterOptions = [
    { key: null, label: t("label.chartAllSports") },
    ...activeSports.map((sport) => ({
      key: sport.id,
      label: `${sport.icon || DEFAULT_ICON} ${getSportLabel(sport)}`,
    })),
  ];
  const hiddenSports = userSports.filter((sport) => sport.hidden);
  const normalizedSportSearchTerm = normalizeTextForSearch(sportSearch);
  const sportLastUsageMap = useMemo(() => {
    const map = new Map();
    sports.forEach((sport) => {
      const sportLogs = logs?.[sport.id];
      let latest = 0;
      Object.values(sportLogs || {}).forEach((dayLogs) => {
        (dayLogs || []).forEach((entry) => {
          const ts = entry?.ts || 0;
          if (ts > latest) {
            latest = ts;
          }
        });
      });
      map.set(sport.id, latest || Number(sport.createdAt || 0));
    });
    return map;
  }, [logs, sports]);

  const homeCategoryTiles = useMemo(() => {
    const counts = new Map();
    activeSports.forEach((sport) => {
      const key =
        sport.categoryId &&
        categories.some((category) => category.id === sport.categoryId)
          ? sport.categoryId
          : "__none__";
      counts.set(key, (counts.get(key) || 0) + 1);
    });
    const tiles = categories.map((category) => ({
      key: category.id,
      name: category.name,
      count: counts.get(category.id) || 0,
    }));
    if (counts.has("__none__")) {
      tiles.push({
        key: "__none__",
        name: t("label.noCategory"),
        count: counts.get("__none__") || 0,
      });
    }
    return tiles;
  }, [activeSports, categories, t]);

  const homeGridSports = useMemo(() => {
    if (!homeCategoryFilterId) {
      return activeSports;
    }
    if (homeCategoryFilterId === "__none__") {
      return activeSports.filter(
        (sport) =>
          !sport.categoryId ||
          !categories.some((category) => category.id === sport.categoryId)
      );
    }
    return activeSports.filter(
      (sport) => sport.categoryId === homeCategoryFilterId
    );
  }, [activeSports, categories, homeCategoryFilterId]);

  useEffect(() => {
    if (!homeCategoryFilterId || homeCategoryFilterId === "__none__") {
      return;
    }
    if (!categories.some((category) => category.id === homeCategoryFilterId)) {
      setHomeCategoryFilterId(null);
    }
  }, [categories, homeCategoryFilterId]);

  const filteredActiveSports = useMemo(() => {
    const base = scoreAndSortSportsBySearch(
      homeGridSports,
      normalizedSportSearchTerm,
      language
    );
    if (sportSortMode === "manual") {
      return base;
    }
    if (sportSortMode === "alpha") {
      return [...base].sort((a, b) =>
        getSportLabel(a).localeCompare(getSportLabel(b), language)
      );
    }
    if (sportSortMode === "recent") {
      return [...base].sort((a, b) => {
        const tsA = sportLastUsageMap.get(a.id) || 0;
        const tsB = sportLastUsageMap.get(b.id) || 0;
        if (tsA !== tsB) {
          return tsB - tsA;
        }
        return getSportLabel(a).localeCompare(getSportLabel(b), language);
      });
    }
    return base;
  }, [
    homeGridSports,
    normalizedSportSearchTerm,
    language,
    sportSortMode,
    sportLastUsageMap,
  ]);
  // All sports in one list; the category filter chips narrow it down.
  const groupedActiveSportsDisplay = useMemo(
    () => ({
      sportsOrdered: filteredActiveSports,
      groupStartIds: new Set(),
      groupHeaderLabel: new Map(),
      groupCount: 1,
    }),
    [filteredActiveSports]
  );
  const sportSearchMatchLabels = useMemo(() => {
    const map = new Map();
    if (!normalizedSportSearchTerm) {
      return map;
    }
    const searchCompact = stripNonAlphanumeric(normalizedSportSearchTerm);
    activeSports.forEach((sport) => {
      const match = getSportMatchScore(
        sport,
        normalizedSportSearchTerm,
        searchCompact,
        language
      );
      if (!match || !match.candidate) {
        return;
      }
      const defaultLabel = getSportLabel(sport);
      if (
        normalizeTextForSearch(match.candidate) !==
        normalizeTextForSearch(defaultLabel)
      ) {
        map.set(sport.id, match.candidate);
      }
    });
    return map;
  }, [activeSports, normalizedSportSearchTerm, language]);

  const filteredHiddenSports = useMemo(() => {
    const base = scoreAndSortSportsBySearch(
      hiddenSports,
      normalizedSportSearchTerm,
      language
    );
    if (sportSortMode === "manual") {
      return base;
    }
    if (sportSortMode === "alpha") {
      return [...base].sort((a, b) =>
        getSportLabel(a).localeCompare(getSportLabel(b), language)
      );
    }
    if (sportSortMode === "recent") {
      return [...base].sort((a, b) => {
        const tsA = sportLastUsageMap.get(a.id) || 0;
        const tsB = sportLastUsageMap.get(b.id) || 0;
        if (tsA !== tsB) {
          return tsB - tsA;
        }
        return getSportLabel(a).localeCompare(getSportLabel(b), language);
      });
    }
    return base;
  }, [
    hiddenSports,
    normalizedSportSearchTerm,
    language,
    sportSortMode,
    sportLastUsageMap,
  ]);
  const selectedSport = sports.find((sport) => sport.id === selectedSportId);
  const tutorialSportId = activeSports[0]?.id;
  const motivationSport = activeSports[0] ?? null;
  /*
  const workoutWeightSummary = (() => {
    if (
      !selectedSport ||
      !selectedSport.weightExercise ||
      !workoutRunning ||
      !currentWorkout
    ) {
      return { total: 0, last: null };
    }
    const startTs = workoutStartRef.current || currentWorkout.startTs;
    if (!startTs) {
      return { total: 0, last: null };
    }
    const now = Date.now();
    const entries = flattenSportEntries(logs, selectedSport.id);
    let total = 0;
    let last = null;
    entries.forEach((entry) => {
      if (!entry || !Number.isFinite(entry.weight) || !entry.reps) {
        return;
      }
      const timestamp = entry.ts || 0;
      if (timestamp < startTs || timestamp > now) {
        return;
      }
      total += entry.weight * entry.reps;
      if (!last || timestamp > (last.ts || 0)) {
        last = entry;
      }
    });
    return { total: Math.round(total), last };
  })();
  const weightWorkoutTotal = workoutWeightSummary.total || 0;
  const lastWorkoutWeightEntry = workoutWeightSummary.last;
  */
  const weightWorkoutTotal = 0;
  const lastWorkoutWeightEntry = null;
  const recentWeightEntries = useMemo(() => {
    if (!selectedSport || !selectedSport.weightExercise) {
      return [];
    }
    return getRecentWeightEntriesForSport(logs, selectedSport.id, Infinity);
  }, [logs, selectedSport?.id]);
  const recentWeightEntryGroups = useMemo(
    () => groupEntriesByDay(recentWeightEntries),
    [recentWeightEntries]
  );
  const lastLoggedWeight = recentWeightEntries[0]?.weight;
  useEffect(() => {
    if (!selectedSport || !selectedSport.weightExercise) {
      return;
    }
    setWeightEntryWeight(
      Number.isFinite(lastLoggedWeight) && lastLoggedWeight > 0
        ? String(lastLoggedWeight)
        : ""
    );
  }, [selectedSportId, lastLoggedWeight]);
  const recentTimeEntries = useMemo(() => {
    if (!selectedSport || selectedSport.type !== "time") {
      return [];
    }
    return getRecentTimeEntriesForSport(logs, selectedSport.id, Infinity);
  }, [logs, selectedSport?.id, selectedSport?.type]);
  const recentTimeEntryGroups = useMemo(
    () => groupEntriesByDay(recentTimeEntries),
    [recentTimeEntries]
  );
  const recentRepsEntries = useMemo(() => {
    if (
      !selectedSport ||
      selectedSport.type !== "reps" ||
      selectedSport.weightExercise
    ) {
      return [];
    }
    return getRecentRepsEntriesForSport(logs, selectedSport.id, Infinity);
  }, [logs, selectedSport?.id, selectedSport?.type, selectedSport?.weightExercise]);
  const recentRepsEntryGroups = useMemo(
    () => groupEntriesByDay(recentRepsEntries),
    [recentRepsEntries]
  );
  const statsSport = sports.find((sport) => sport.id === statsSportId);
  const rollingEarnedSeconds = useMemo(
    () => rollingScreenSecondsTotal(logs, sports),
    [logs, sports]
  );
  const totalRemainingSeconds = usageState.remainingSeconds || 0;
  const remainingTodaySeconds = Math.max(
    0,
    totalRemainingSeconds - (usageState.carryoverSeconds || 0)
  );
  const overallChartDayKeys = useMemo(() => {
    const days = CHART_RANGE_DAYS[statsRange] || CHART_RANGE_DAYS.month;
    return getRecentDayKeys(days);
  }, [statsRange]);
  const overallSummaryChart = useMemo(() => {
    const values = overallChartDayKeys.map((dayKey) => {
      return sports.reduce((sum, sport) => {
        const entries = (logs[sport.id] || {})[dayKey] || [];
        return sum + sumBalancedMetric(sport, entries);
      }, 0);
    });
    const normalized = normalizeChartSeries(values, CHART_SCALE_MODE.overallSummary);
    return {
      values,
      normalized,
      labels: sparseLabels(overallChartDayKeys.map(formatChartDayLabel)),
    };
  }, [overallChartDayKeys, logs, sports]);
  const overallLinesChart = useMemo(() => {
    const series = sports.map((sport) => {
      const values = overallChartDayKeys.map((dayKey) => {
        const entries = (logs[sport.id] || {})[dayKey] || [];
        return sumSportEntryMetric(sport, entries);
      });
      return {
        sportId: sport.id,
        label: getSportLabel(sport),
        color: getSportAccentColor(sport.id),
        values,
      };
    }).filter((item) => item.values.some((value) => value > 0));
    return {
      labels: sparseLabels(overallChartDayKeys.map(formatChartDayLabel)),
      series,
    };
  }, [overallChartDayKeys, logs, sports, language, getSportAccentColor]);
  const overallScreenTimeChart = useMemo(() => {
    const values = overallChartDayKeys.map((dayKey) =>
      sports.reduce((sum, sport) => {
        const entries = (logs[sport.id] || {})[dayKey] || [];
        return (
          sum +
          entries.reduce(
            (entrySum, entry) => entrySum + resolveEntryScreenSeconds(sport, entry),
            0
          )
        );
      }, 0)
    );
    return {
      values,
      normalized: normalizeChartSeries(values, CHART_SCALE_MODE.overallLines),
    };
  }, [overallChartDayKeys, logs, sports]);
  const aggregatedChartSeries = useMemo(() => {
    const hasData = overallScreenTimeChart.values.some((value) => value > 0);
    if (!hasData) {
      return null;
    }
    return {
      sportId: "all",
      label: t("label.chartAllSports"),
      color: COLORS.accent,
      values: overallScreenTimeChart.values,
      normalized: overallScreenTimeChart.normalized,
    };
  }, [overallScreenTimeChart, t]);
  const chartLinesSeries = useMemo(() => {
    if (chartSportFilter) {
      const sportSeries = overallLinesChart.series.find(
        (line) => line.sportId === chartSportFilter
      );
      if (sportSeries) {
        return [
          {
            ...sportSeries,
            normalized: normalizeChartSeries(
              sportSeries.values,
              CHART_SCALE_MODE.overallLines
            ),
          },
        ];
      }
      // Sport has no entries in this range yet - that's not an error, just
      // show it as a flat empty line instead of hiding the chart entirely.
      const sport = sports.find((entry) => entry.id === chartSportFilter);
      if (!sport) {
        return [];
      }
      const emptyValues = overallChartDayKeys.map(() => 0);
      return [
        {
          sportId: sport.id,
          label: getSportLabel(sport),
          color: getSportAccentColor(sport.id),
          values: emptyValues,
          normalized: normalizeChartSeries(emptyValues, CHART_SCALE_MODE.overallLines),
        },
      ];
    }
    return aggregatedChartSeries ? [aggregatedChartSeries] : [];
  }, [
    chartSportFilter,
    overallLinesChart.series,
    aggregatedChartSeries,
    sports,
    overallChartDayKeys,
    getSportAccentColor,
  ]);
  const overallChartYAxisTicks = useMemo(() => {
    if (chartSportFilter) {
      const sport = sports.find((entry) => entry.id === chartSportFilter);
      const line = chartLinesSeries[0];
      if (!sport || !line) {
        return null;
      }
      const maxValue = Math.max(0, ...(line.values || []));
      return buildChartYAxisTicks(maxValue, CHART_SCALE_MODE.overallLines, (value) => {
        if (sport.type === "time") {
          return formatSeconds(Math.round(value));
        }
        if (sport.weightExercise) {
          return `${Math.round(value)} kg`;
        }
        return `${Math.round(value)} ${repsShort}`;
      });
    }
    const line = chartLinesSeries[0];
    if (!line) {
      return null;
    }
    const maxValue = Math.max(0, ...(line.values || []));
    return buildChartYAxisTicks(maxValue, CHART_SCALE_MODE.overallLines, (value) =>
      formatScreenTime(value)
    );
  }, [chartSportFilter, chartLinesSeries, sports, repsShort]);
  useEffect(() => {
    // Only clear the filter if the sport itself is gone (deleted) - a sport
    // with no chart data yet is a perfectly valid, still-selectable filter,
    // it should just render an empty chart instead of bouncing the
    // selection back to "all sports".
    if (
      chartSportFilter &&
      !sports.some((sport) => sport.id === chartSportFilter)
    ) {
      setChartSportFilter(null);
    }
  }, [chartSportFilter, sports]);
  const earnedBySportList = useMemo(() => {
    const cutoff = Date.now() - 24 * 60 * 60 * 1000;
    return sports
      .map((sport) => {
        const entries = flattenSportEntries(logs, sport.id);
        const totalSeconds = entries.reduce(
          (sum, entry) => {
            if (!entry?.ts || entry.ts < cutoff) {
              return sum;
            }
            return sum + resolveEntryScreenSeconds(sport, entry);
          },
          0
        );
        return {
          sportId: sport.id,
          label: getSportLabel(sport),
          icon: sport.icon || DEFAULT_ICON,
          totalSeconds,
        };
      })
      .filter((entry) => entry.totalSeconds > 0)
      .sort((a, b) => b.totalSeconds - a.totalSeconds);
  }, [logs, sports, language]);
  const logEntryById = useMemo(() => {
    const map = {};
    Object.values(logs || {}).forEach((sportLog) => {
      Object.values(sportLog || {}).forEach((dayEntries) => {
        (dayEntries || []).forEach((entry) => {
          if (entry?.id) {
            map[entry.id] = entry;
          }
        });
      });
    });
    return map;
  }, [logs]);
  const rollingUsage24h = useMemo(
    () =>
      buildRollingUsageFromSnapshots(
        normalizeUsageSnapshots([
          ...usageSnapshots,
          {
            ts: Date.now(),
            dayKey: usageState.day || todayKey(),
            usedSeconds: usageState.usedSeconds || 0,
            usedByApp: usageState.usedByApp || {},
          },
        ]),
        Date.now()
      ),
    [
      usageSnapshots,
      usageState.day,
      usageState.usedByApp,
      usageState.usedSeconds,
    ]
  );
  const rollingUsedSeconds24h = rollingUsage24h.usedSeconds || 0;
  const usageByAppList = useMemo(() => {
    const usedByApp = rollingUsage24h.usedByApp || {};
    return (settings.controlledApps || [])
      .map((pkg) => {
        const app = installedApps.find((entry) => entry.packageName === pkg);
        return {
          key: pkg,
          label: app?.label || pkg,
          seconds: Number(usedByApp[pkg] || 0),
        };
      })
      .filter((entry) => entry.seconds > 0 && entry.label)
      .sort((a, b) => b.seconds - a.seconds);
  }, [installedApps, rollingUsage24h.usedByApp, settings.controlledApps]);
  const screenTimeEntryRows = useMemo(() => {
    return (screenTimeEntries || [])
      .map((entry, index) => {
        const sport = sports.find((item) => item.id === entry.sportId);
        const logEntry = entry?.id ? logEntryById[entry.id] : null;
        const createdAt = Number(entry.createdAt || 0);
        const remainingSeconds = Number(entry.remainingSeconds || 0);
        const originalSeconds = Number(entry.originalSeconds || 0);
        const dayKey = createdAt
          ? dateKeyFromDate(new Date(createdAt))
          : todayKey();
        const isCreditEntry = !!entry?.id?.startsWith(CREDIT_ENTRY_PREFIX);
        const isDailyFreeEntry = !!entry?.id?.startsWith(DAILY_FREE_ENTRY_PREFIX);
        const entryLabel = sport
          ? getSportLabel(sport)
          : isCreditEntry
            ? t("label.creditEntry")
            : isDailyFreeEntry
              ? t("label.dailyFreeEntry")
              : t("label.screenTime");
        const entryIcon =
          sport?.icon ||
          (isCreditEntry
            ? CREDIT_ENTRY_ICON
            : isDailyFreeEntry
              ? DAILY_FREE_ENTRY_ICON
              : DEFAULT_ICON);
        const statsGroupId = isCreditEntry
          ? CREDIT_STATS_GROUP_ID
          : isDailyFreeEntry
            ? DAILY_FREE_STATS_GROUP_ID
            : entry.sportId || null;
        return {
          key: entry.id || `${entry.sportId || "entry"}-${index}`,
          sportId: entry.sportId || null,
          statsGroupId,
          label: entryLabel,
          icon: entryIcon,
          createdAt,
          dayKey,
          remainingSeconds,
          originalSeconds,
          decayCount: Number(entry.decayCount || 0),
          reps: Number.isFinite(logEntry?.reps) ? logEntry.reps : 0,
          seconds: Number.isFinite(logEntry?.seconds) ? logEntry.seconds : 0,
          weight: Number.isFinite(logEntry?.weight) ? logEntry.weight : 0,
        };
      })
      .sort((a, b) => {
        const tsA = Number(a.createdAt || 0);
        const tsB = Number(b.createdAt || 0);
        if (tsA !== tsB) {
          return tsB - tsA;
        }
        const keyA = a.key || "";
        const keyB = b.key || "";
        return keyA.localeCompare(keyB);
    });
  }, [screenTimeEntries, sports, language, t, logEntryById]);
  const halvingCounter = useMemo(
    () =>
      screenTimeEntryRows.reduce(
        (sum, entry) => sum + (Number(entry.decayCount) || 0),
        0
      ),
    [screenTimeEntryRows]
  );
  const remainingSportStatuses = useMemo(() => {
    const map = new Map();
      screenTimeEntryRows.forEach((entry) => {
        const key = entry.statsGroupId || entry.sportId || "overall";
        if (!map.has(key)) {
          map.set(key, {
            sportId: key,
            label: entry.label,
            icon: entry.icon,
            remainingSeconds: 0,
            originalSeconds: 0,
            decayCount: 0,
          });
        }
        const current = map.get(key);
      current.remainingSeconds += entry.remainingSeconds;
      current.originalSeconds += entry.originalSeconds;
      current.decayCount = Math.max(current.decayCount, entry.decayCount || 0);
    });
    const statusOrder = { full: 0, partial: 1, empty: 2 };
    return Array.from(map.values())
      .filter((item) => item.originalSeconds > 0)
      .map((item) => {
        const status =
          item.remainingSeconds <= 0
            ? "empty"
            : item.remainingSeconds >= item.originalSeconds
            ? "full"
            : "partial";
        return {
          ...item,
          usedSeconds: Math.max(0, item.originalSeconds - item.remainingSeconds),
          status,
        };
      })
      .sort((a, b) => {
        const order =
          statusOrder[a.status] - statusOrder[b.status] ||
          (b.remainingSeconds - a.remainingSeconds);
        return order;
      });
  }, [screenTimeEntryRows]);
  const screenTimeEntryCutoff = Date.now() - 24 * 60 * 60 * 1000;
  const currentScreenTimeEntries = screenTimeEntryRows.filter(
    (entry) =>
      entry.createdAt >= screenTimeEntryCutoff && entry.remainingSeconds > 0
  );
  const carryoverScreenTimeEntries = screenTimeEntryRows.filter(
    (entry) =>
      entry.createdAt < screenTimeEntryCutoff && entry.remainingSeconds > 0
  );
  const carryoverEntriesTotalSeconds = carryoverScreenTimeEntries.reduce(
    (sum, entry) => sum + (entry.remainingSeconds || 0),
    0
  );
  const trackBodyKey =
    selectedSport && selectedSport.type === "time"
      ? "tutorial.step.track.body.time"
      : "tutorial.step.track.body.reps";
  const tutorialAccessibilityMissing = isAndroid && needsAccessibility !== false;
  const tutorialUsageAccessMissing = isAndroid && usageAccessGranted !== true;
  const tutorialSteps = useMemo(() => {
    const steps = [
      {
        id: "overview",
        titleKey: "tutorial.step.overview.title",
        bodyKey: "tutorial.step.overview.body",
        targetRef: tutorialScreenTimeRef,
        requiresAction: false,
      },
    ];
    if (activeSports.length > 0) {
      steps.push({
        id: "singleExercises",
        titleKey: "tutorial.step.singleExercises.title",
        bodyKey: "tutorial.step.singleExercises.body",
        targetRef: tutorialFirstSportRef,
        blockTargetTouches: true,
      });
      steps.push({
        id: "openSport",
        titleKey: "tutorial.step.openSport.title",
        bodyKey: "tutorial.step.openSport.body",
        targetRef: tutorialFirstSportRef,
        actionId: "openSport",
        requiresAction: true,
      });
      steps.push({
        id: "track",
        titleKey: "tutorial.step.track.title",
        bodyKey: trackBodyKey,
        targetRef: tutorialTrackingAreaRef,
        actionId: "trackAction",
        requiresAction: true,
      });
      steps.push({
        id: "samplePushupInfo",
        titleKey: "tutorial.step.samplePushupInfo.title",
        bodyKey: "tutorial.step.samplePushupInfo.body",
        targetRef: tutorialTrackingAreaRef,
        hideHighlight: true,
        centerCard: true,
      });
      steps.push({
        id: "back",
        titleKey: "tutorial.step.back.title",
        bodyKey: "tutorial.step.back.body",
        targetRef: tutorialBackButtonRef,
        actionId: "backHome",
        requiresAction: true,
      });
    } else {
      steps.push({
        id: "addSport",
        titleKey: "tutorial.step.addSport.title",
        bodyKey: "tutorial.step.addSport.body",
        targetRef: tutorialAddSportRef,
        actionId: "openAddSport",
        requiresAction: true,
      });
      steps.push({
        id: "createSport",
        titleKey: "tutorial.step.createSport.title",
        bodyKey: "tutorial.step.createSport.body",
        hideHighlight: true,
        centerCard: true,
        requiresAction: false,
        blocksTouches: true,
        renderInModal: true,
      });
      steps.push({
        id: "createSportName",
        titleKey: "tutorial.step.createSportName.title",
        bodyKey: "tutorial.step.createSportName.body",
        targetRef: tutorialSportNameRef,
        highlightColor: TUTORIAL_STRONG_HIGHLIGHT,
        blocksTouches: true,
        renderInModal: true,
      });
      steps.push({
        id: "createSportIcon",
        titleKey: "tutorial.step.createSportIcon.title",
        bodyKey: "tutorial.step.createSportIcon.body",
        targetRef: tutorialSportIconRef,
        highlightColor: TUTORIAL_STRONG_HIGHLIGHT,
        blocksTouches: true,
        renderInModal: true,
      });
      steps.push({
        id: "createSportType",
        titleKey: "tutorial.step.createSportType.title",
        bodyKey: "tutorial.step.createSportType.body",
        targetRef: tutorialSportTypeRef,
        highlightColor: TUTORIAL_STRONG_HIGHLIGHT,
        blocksTouches: true,
        renderInModal: true,
      });
      steps.push({
        id: "createSportDifficulty",
        titleKey: "tutorial.step.createSportDifficulty.title",
        bodyKey: "tutorial.step.createSportDifficulty.body",
        targetRef: tutorialSportDifficultyRef,
        highlightColor: TUTORIAL_STRONG_HIGHLIGHT,
        blocksTouches: true,
        renderInModal: true,
      });
      steps.push({
        id: "createSportWeight",
        titleKey: "tutorial.step.createSportWeight.title",
        bodyKey: "tutorial.step.createSportWeight.body",
        targetRef: tutorialSportWeightRef,
        highlightColor: TUTORIAL_STRONG_HIGHLIGHT,
        blocksTouches: true,
        renderInModal: true,
      });
      steps.push({
        id: "createSportSave",
        titleKey: "tutorial.step.createSportSave.title",
        bodyKey: "tutorial.step.createSportSave.body",
        targetRef: tutorialSportSaveRef,
        actionId: "saveSport",
        requiresAction: true,
        blocksTouches: true,
        renderInModal: true,
      });
    }
    /*
    steps.push({
      id: "workout",
      titleKey: "tutorial.step.workout.title",
      bodyKey: "tutorial.step.workout.body",
      targetRef: tutorialWorkoutStartRef,
      actionId: "openWorkout",
      requiresAction: true,
    });
    steps.push({
      id: "workoutDetail",
      titleKey: "tutorial.step.workoutDetail.title",
      bodyKey: "tutorial.step.workoutDetail.body",
      targetRef: tutorialWorkoutTimerRef,
      blocksTouches: true,
    });
    */
    steps.push({
      id: "categories",
      titleKey: "tutorial.step.categories.title",
      bodyKey: "tutorial.step.categories.body",
      targetRef: tutorialCategoriesLinkRef,
    });
    steps.push({
      id: "statsNav",
      titleKey: "tutorial.step.stats.title",
      bodyKey: "tutorial.step.stats.body",
      targetRef: tutorialStatsNavRef,
      actionId: "openStats",
      requiresAction: true,
    });
    steps.push({
      id: "statsDetail",
      titleKey: "tutorial.step.statsDetail.title",
      bodyKey: "tutorial.step.statsDetail.body",
      targetRef: tutorialStatsSummaryRef,
      blocksTouches: true,
    });
    steps.push({
      id: "openSettings",
      titleKey: "tutorial.step.openSettings.title",
      bodyKey: "tutorial.step.openSettings.body",
      targetRef: tutorialSettingsNavRef,
      actionId: "openSettings",
      requiresAction: true,
    });
    if (isAndroid) {
      if (tutorialAccessibilityMissing) {
        steps.push({
          id: "openAccessibility",
          titleKey: "label.accessibilityTitle",
          bodyKey: "label.accessibilityReason",
          targetRef: tutorialAccessibilityPermissionRef,
          actionId: "openAccessibility",
          requiresAction: true,
        });
      }
      if (tutorialUsageAccessMissing) {
        steps.push({
          id: "openUsageAccess",
          titleKey: "label.usageAccessTitle",
          bodyKey: "label.usageAccessReason",
          targetRef: tutorialUsagePermissionRef,
          actionId: "openUsageAccess",
          requiresAction: true,
        });
      }
      steps.push({
        id: "openApps",
        titleKey: "tutorial.step.openApps.title",
        bodyKey: "tutorial.step.openApps.body",
        targetRef: tutorialAppsButtonRef,
        actionId: "openApps",
        requiresAction: true,
      });
      steps.push({
        id: "openAppsInfo",
        titleKey: "tutorial.step.openAppsInfo.title",
        bodyKey: "tutorial.step.openAppsInfo.body",
        targetRef: tutorialAppsScreenRef,
      });
      steps.push({
        id: "chooseAppAction",
        titleKey: "tutorial.step.chooseAppAction.title",
        targetRef: tutorialAppsScreenRef,
        hideHighlight: true,
        maskColor: "transparent",
        blocksTouches: false,
        cardDock: "top",
        inlineAction: true,
        actionLabelKey: "tutorial.cta.done",
      });
      steps.push({
        id: "chooseAppBack",
        titleKey: "tutorial.step.back.title",
        bodyKey: "tutorial.step.back.body",
        targetRef: tutorialAppsBackRef,
        actionId: "backFromApps",
        requiresAction: true,
      });
    }
    steps.push({
      id: "finish",
      titleKey: "tutorial.step.finish.title",
      bodyKey: "tutorial.step.finish.body",
      targetRef: tutorialHeaderButtonRef,
    });
    return steps;
  }, [
    activeSports.length,
    trackBodyKey,
    tutorialAccessibilityMissing,
    tutorialUsageAccessMissing,
  ]);
  const tutorialActive = tutorialStepIndex !== null;
  const tutorialStep = tutorialActive ? tutorialSteps[tutorialStepIndex] : null;
  const isTutorialLastStep =
    tutorialStepIndex !== null &&
    tutorialStepIndex === tutorialSteps.length - 1;
  const tutorialOverlayInRoot =
    tutorialActive && !tutorialStep?.renderInModal;
  const tutorialOverlayInModal =
    tutorialActive && tutorialStep?.renderInModal && isSportModalOpen;
  useEffect(() => {
    if (
      !tutorialWaitingForSportCreation ||
      !tutorialActive ||
      activeSports.length === 0
    ) {
      return;
    }
    setTutorialWaitingForSportCreation(false);
    setTutorialStepIndex(1);
  }, [activeSports.length, tutorialActive, tutorialWaitingForSportCreation]);
  const recentActivityGroups = useMemo(() => {
    const groups = [];
    sports.forEach((sport) => {
      const sportLogs = logs[sport.id] || {};
      const dayKeys = Object.keys(sportLogs || {});
      if (dayKeys.length === 0) {
        return;
      }
      const latestKey = [...dayKeys].sort().pop();
      if (!latestKey) {
        return;
      }
      const dayLogs = sportLogs[latestKey] || [];
      if (dayLogs.length === 0) {
        return;
      }
      const sorted = [...dayLogs].sort((a, b) => (a.ts || 0) - (b.ts || 0));
      const latestTs = sorted[sorted.length - 1]?.ts || 0;
      groups.push({
        sport,
        dayKey: latestKey,
        groups: groupEntriesByWindow(sorted, sport),
        latestTs,
      });
    });
    groups.sort((a, b) => b.latestTs - a.latestTs);
    return groups;
  }, [logs, sports]);
  const micIcon = "\uD83C\uDFA4";
  const tooltipWidth =
    infoCardWidth > 0 ? Math.min(220, Math.max(180, infoCardWidth - 24)) : 200;

  const gridPadding = 16;
  const gridGap = 12;
  const gridWidth = Math.max(0, width - gridPadding * 2);
  const columnCount = width >= 900 ? 3 : width >= 520 ? 2 : 1;
  const cardWidth = Math.max(
    0,
    Math.floor((gridWidth - gridGap * (columnCount - 1)) / columnCount)
  );
  const titleWidth = Math.max(140, cardWidth - 64 * 2 - 24);
  const highestAppUsageMs = useMemo(() => {
    const values = Object.values(appUsageMap || {});
    if (values.length === 0) {
      return 0;
    }
    return Math.max(
      ...values.map((value) => (Number.isFinite(value) ? Number(value) : 0))
    );
  }, [appUsageMap]);
  const highestAppUsageMinutes = Math.max(
    0,
    Math.round(highestAppUsageMs / 60000)
  );
  const showMotivationAlert = (titleKey, bodyKey) => {
    Alert.alert(t(titleKey), t(bodyKey));
  };
  const funFacts = useMemo(
    () => getFunFactsForLanguage(language),
    [language]
  );
  // Picks the fun fact for the tips card. Called only from the toggle
  // handler (never from an effect) so it cannot trigger a render loop.
  const pickTipsFunFact = () => {
    if (!experimentalFeaturesEnabled || !funFacts.length) {
      setActiveFunFactId(null);
      return;
    }
    const validIds = new Set(funFacts.map((fact) => fact.id));
    const usedIds = usedFunFactIds.filter((id) => validIds.has(id));
    const usedSet = new Set(usedIds);
    const availableFacts = funFacts.filter((fact) => !usedSet.has(fact.id));
    const taggedFacts = recommendedActionId
      ? availableFacts.filter((fact) => fact.tag === recommendedActionId)
      : [];
    const pool = taggedFacts.length
      ? taggedFacts
      : availableFacts.length
      ? availableFacts
      : funFacts;
    const selected = pool[Math.floor(Math.random() * pool.length)];
    if (!selected) {
      setActiveFunFactId(null);
      return;
    }
    setActiveFunFactId(selected.id);
    markFunFactUsed(
      availableFacts.length
        ? Array.from(new Set([...usedIds, selected.id]))
        : [selected.id]
    );
  };

  const screenTimeFeaturesEnabled = isAndroid || iosScreenTimeEnabled;

  const motivationActions = useMemo(() => {
    const defaultSport = motivationSport ?? activeSports[0];
    const actions = [
      {
        id: "startSport",
        icon: "Start",
        titleKey: "label.motivationStartSportTitle",
        bodyKey: "label.motivationStartSportBody",
        actionLabelKey: "label.motivationActionStartSport",
        action: () => openSportModal(),
      },
      ...(screenTimeFeaturesEnabled
        ? [
            {
              id: "difficulty",
              icon: "Diff",
              titleKey: "label.motivationDifficultyTitle",
              bodyKey: "label.motivationDifficultyBody",
              actionLabelKey: "label.motivationActionDifficulty",
              action: handleIncreaseDifficulty,
              disabled: !motivationSport,
            },
          ]
        : []),
      {
        id: "stats",
        icon: "Stats",
        titleKey: "label.motivationStatsTitle",
        bodyKey: "label.motivationStatsBody",
        actionLabelKey: "label.motivationActionStats",
        action: () => openStatsOverview(),
      },
      {
        id: "newSport",
        icon: "New",
        titleKey: "label.motivationNewSportTitle",
        bodyKey: "label.motivationNewSportBody",
        actionLabelKey: "label.motivationActionNewSport",
        action: () => openSportModal(),
      },
      {
        id: "createCategory",
        icon: "Cat",
        titleKey: "label.motivationCreateCategoryTitle",
        bodyKey: "label.motivationCreateCategoryBody",
        actionLabelKey: "label.motivationActionCreateCategory",
        action: () => setCategoriesModalOpen(true),
      },
      ...(isAndroid
        ? [
          {
            id: "widget",
            icon: "Widget",
            titleKey: "label.motivationWidgetTitle",
            bodyKey: "label.motivationWidgetBody",
            actionLabelKey: "label.motivationActionWidget",
            action: () =>
              requestWidgetPin("overall", t("label.todayScreenTime")),
          },
          ]
        : []),
      {
        id: "notifications",
        icon: "Notif",
        titleKey: "label.motivationNotificationsTitle",
        bodyKey: "label.motivationNotificationsBody",
        actionLabelKey: "label.motivationActionNotifications",
        action: openNotificationSettings,
      },
    ];
    if (isAndroid) {
      actions.push({
        id: "apps",
        icon: "Apps",
        titleKey: "label.motivationAppsTitle",
        bodyKey: "label.motivationAppsBody",
        actionLabelKey: "label.motivationActionApps",
        action: openAppsSettings,
        bodyParams: { minutes: highestAppUsageMinutes },
      });
    }
    actions.push(
      {
        id: "settings",
        icon: "Set",
        titleKey: "label.motivationSettingsTitle",
        bodyKey: "label.motivationSettingsBody",
        actionLabelKey: "label.motivationActionSettings",
        action: openSettings,
      },
      ...(isAndroid
        ? [
            {
              id: "preface",
              icon: "Pref",
              titleKey: "label.motivationPrefaceTitle",
              bodyKey: "label.motivationPrefaceBody",
              actionLabelKey: "label.motivationActionPreface",
              action: openPrefaceSettings,
            },
          ]
        : []),
      {
        id: "voice",
        icon: "Voice",
        titleKey: "label.motivationVoiceTitle",
        bodyKey: "label.motivationVoiceBody",
        actionLabelKey: "label.motivationActionVoice",
        action: toggleVoice,
      },
      {
        id: "language",
        icon: "Lang",
        titleKey: "label.motivationLanguageTitle",
        bodyKey: "label.motivationLanguageBody",
        actionLabelKey: "label.motivationActionLanguage",
        action: () => setShowLanguageMenu(true),
      },
      {
        id: "tutorial",
        icon: "Tut",
        titleKey: "label.motivationTutorialTitle",
        bodyKey: "label.motivationTutorialBody",
        actionLabelKey: "label.motivationActionTutorial",
        action: startTutorial,
      },
      {
        id: "history",
        icon: "Hist",
        titleKey: "label.motivationHistoryTitle",
        bodyKey: "label.motivationHistoryBody",
        actionLabelKey: "label.motivationActionHistory",
        action: () =>
          showMotivationAlert("label.motivationHistoryTitle", "label.motivationHistoryBody"),
      },
      {
        id: "logWeight",
        icon: "Weight",
        titleKey: "label.motivationLogWeightTitle",
        bodyKey: "label.motivationLogWeightBody",
        actionLabelKey: "label.motivationActionLogWeight",
        action: () =>
          showMotivationAlert("label.motivationLogWeightTitle", "label.motivationLogWeightBody"),
      },
      {
        id: "challenge",
        icon: "Goal",
        titleKey: "label.motivationChallengeTitle",
        bodyKey: "label.motivationChallengeBody",
        actionLabelKey: "label.motivationActionChallenge",
        action: () =>
          showMotivationAlert("label.motivationChallengeTitle", "label.motivationChallengeBody"),
      }
    );
    return actions;
  }, [
    activeSports,
    handleIncreaseDifficulty,
    openAppsSettings,
    openNotificationSettings,
    openPrefaceSettings,
    openSettings,
    openSportModal,
    openStatsOverview,
    openWorkout,
    requestWidgetPin,
    setShowLanguageMenu,
    showMotivationAlert,
    startTutorial,
    toggleVoice,
    motivationSport,
    highestAppUsageMinutes,
    isAndroid,
    screenTimeFeaturesEnabled,
  ]);
  const motivationActionMap = useMemo(
    () => new Map(motivationActions.map((item) => [item.id, item])),
    [motivationActions]
  );
  const completedMotivationActionIdsSet = useMemo(
    () => new Set(completedMotivationActionIds),
    [completedMotivationActionIds]
  );

  const recommendedActionId = useMemo(() => {
    const hasSports = activeSports.length > 0;
    const hasEntries = (usageState.entryCount || 0) > 0;
    const candidateId = (() => {
      if (!hasSports || !hasEntries) {
        return "startSport";
      }
      if (highestAppUsageMinutes >= 45) {
        return "apps";
      }
      const usedSeconds = usageState.usedSeconds || 0;
      const remainingSeconds = remainingTodaySeconds;
      /*
      if (remainingSeconds < 10 * 60 && usedSeconds > 0) {
        return "workout";
      }
      */
      const totalSeconds = usedSeconds + remainingSeconds;
      const usageRatio = totalSeconds > 0 ? usedSeconds / totalSeconds : 0;
      if (usageRatio >= 0.7 && remainingSeconds < 30 * 60) {
        return "difficulty";
      }
      if (highestAppUsageMinutes >= 25) {
        return "notifications";
      }
      return "stats";
    })();
    const isActionAvailable = (id) => {
      const action = motivationActionMap.get(id);
      return !!action && !action.disabled;
    };
    if (
      candidateId &&
      !completedMotivationActionIdsSet.has(candidateId) &&
      isActionAvailable(candidateId)
    ) {
      return candidateId;
    }
    const fallback = motivationActions.find(
      (action) =>
        !completedMotivationActionIdsSet.has(action.id) &&
        !action.disabled
    );
    return fallback ? fallback.id : null;
  }, [
    activeSports.length,
    highestAppUsageMinutes,
    usageState.entryCount,
    remainingTodaySeconds,
    usageState.usedSeconds,
    completedMotivationActionIdsSet,
    motivationActionMap,
    motivationActions,
  ]);

  useEffect(() => {
    if (
      dismissedMotivationActionId &&
      dismissedMotivationActionId !== recommendedActionId
    ) {
      setDismissedMotivationActionId(null);
    }
  }, [recommendedActionId, dismissedMotivationActionId]);

  const showGettingStartedSection = isAndroid;
  const accessibilityMissing = isAndroid && needsAccessibility !== false;
  const usageAccessMissing = isAndroid && usageAccessGranted !== true;
  const batteryOptimizationMissing =
    isAndroid && batteryOptimizationIgnored !== true;
  const serviceIssue = isAndroid ? confirmedServiceIssue : null;
  // iOS has no accessibility/usage permissions; its Screen Time setup is
  // handled by the iOS Screen Time panel.
  const missingPermissions = isAndroid
    ? accessibilityMissing || usageAccessMissing
    : false;
  const showPermissionPrompt =
    showGettingStartedSection && missingPermissions;
  const completedGettingStarted =
    !missingPermissions &&
    (permissionsPrompted ||
      usagePermissionsPrompted ||
      accessibilityDisclosureAccepted);
  const appTitle = t("app.title");

  const activeFunFact = activeFunFactId
    ? funFacts.find((fact) => fact.id === activeFunFactId) || null
    : null;

  const activeAction = recommendedActionId
    ? motivationActionMap.get(recommendedActionId)
    : null;
  const activeActionTitle = activeAction ? t(activeAction.titleKey) : "";
  const activeActionBody = activeAction
    ? interpolateTemplate(
        t(activeAction.bodyKey),
        activeAction.bodyParams ?? {}
      )
    : "";
  const activeActionLabel = t(
    activeAction?.actionLabelKey ?? "label.motivationActionDefault"
  );
  const shouldShowMotivationAction =
    activeAction &&
    recommendedActionId &&
    !completedMotivationActionIdsSet.has(recommendedActionId) &&
    (!dismissedMotivationActionId ||
      dismissedMotivationActionId !== recommendedActionId);
  const showGettingStartedBlock =
    showGettingStartedSection && missingPermissions;
  const showMotivationBlock =
    !missingPermissions &&
    !motivationHiddenThisSession &&
    shouldShowMotivationAction;

  const setScreenReference = useMemo(
    () => computeSetScreenAverage(logs, sports),
    [logs, sports]
  );
  const progressInsights = useMemo(() => {
    const now = Date.now();
    const improvements = [];
    const factorHints = [];
    sports.forEach((sport) => {
      if (!isFactorRelevantSport(sport)) {
        return;
      }
      const entries = getRecentSportSets(logs, sport.id);
      const change = computeSportProgress(sport, entries, now);
      if (change !== null && change >= PROGRESS_MIN_CHANGE) {
        improvements.push({ sport, change });
      }
      if (
        !screenTimeFeaturesEnabled ||
        difficultyLockActive ||
        setFactorPrompts[sport.id]?.never
      ) {
        return;
      }
      const suggestion = evaluateSetFactor(
        sport,
        entries,
        resolveSetTargetSeconds(
          settings.setTargetSeconds,
          computeSetScreenAverage(logs, sports, sport.id)
        )
      );
      if (suggestion && suggestion.direction === "tooEasy") {
        factorHints.push({ sport, suggestion });
      }
    });
    improvements.sort((a, b) => b.change - a.change);
    return {
      improvements: improvements.slice(0, 3),
      factorHints: factorHints.slice(0, 2),
    };
  }, [
    logs,
    sports,
    settings.setTargetSeconds,
    setFactorPrompts,
    difficultyLockActive,
    screenTimeFeaturesEnabled,
  ]);
  const hasProgressInsights = progressInsights.factorHints.length > 0;
  const creditStats = useMemo(() => {
    const now = Date.now();
    const since = now - CREDIT_STATS_WINDOW_MS;
    let sportSeconds = 0;
    sports.forEach((sport) => {
      if (!sport || sport.system) {
        return;
      }
      flattenSportEntries(logs, sport.id).forEach((entry) => {
        if (!entry || (entry.ts || 0) < since || (entry.ts || 0) > now) {
          return;
        }
        sportSeconds += Number.isFinite(entry.screenSeconds)
          ? entry.screenSeconds
          : screenSecondsForEntry(sport, entry);
      });
    });
    let creditSeconds = 0;
    let creditCount = 0;
    (usageState.creditHistory || []).forEach((record) => {
      const ts = Number(record?.ts) || 0;
      if (ts >= since && ts <= now) {
        creditSeconds += (Number(record.minutes) || 0) * 60;
        creditCount += 1;
      }
    });
    const totalSeconds = sportSeconds + creditSeconds;
    return {
      sportSeconds,
      creditSeconds,
      creditCount,
      creditShare: totalSeconds > 0 ? creditSeconds / totalSeconds : 0,
    };
  }, [logs, sports, usageState.creditHistory]);
  const showCreditStatsCard = isAndroid && creditStats.creditCount > 0;
  const creditNeedsAttention = creditStats.creditShare >= CREDIT_SHARE_WARNING;
  const creditFactorAdjustPercent =
    creditStats.sportSeconds > 0
      ? Math.round(
          (Math.min(
            CREDIT_FACTOR_ADJUST_MAX,
            (creditStats.sportSeconds + creditStats.creditSeconds) /
              creditStats.sportSeconds
          ) -
            1) *
            100
        )
      : 0;
  const canAdjustFactorsForCredit =
    creditFactorAdjustPercent > 0 &&
    Date.now() - (Number(settings.creditFactorAdjustedAt) || 0) >
      CREDIT_FACTOR_ADJUST_COOLDOWN_MS;
  const creditSetsToReplace = Math.max(
    1,
    Math.ceil(
      creditStats.creditSeconds /
        Math.max(
          60,
          resolveSetTargetSeconds(settings.setTargetSeconds, setScreenReference)
        )
    )
  );

  const showTipsCard =
    !missingPermissions &&
    (hasProgressInsights || (showMotivationBlock && !!activeAction));
  const progressMetricLabelKey = (sport) =>
    sport.type === "time"
      ? "label.progressMetricTime"
      : sport.weightExercise
      ? "label.progressMetricWeight"
      : "label.progressMetricReps";
  const tipsHeaderTitle = progressInsights.factorHints[0]
    ? t("label.progressFactorHintTitle", {
        sport: getSportLabel(progressInsights.factorHints[0].sport),
      })
    : activeActionTitle;

  const handleMotivationAction = (actionItem) => {
    if (!actionItem?.action) {
      return;
    }
    if (actionItem.id === recommendedActionId) {
      setDismissedMotivationActionId(actionItem.id);
    }
    markMotivationActionCompleted(actionItem.id);
    setMotivationHiddenThisSession(true);
    try {
      actionItem.action();
    } catch (error) {
      console.warn("Motivation action failed", actionItem?.id, error);
    }
  };

  const toggleTipsCard = () => {
    if (!motivationOpen) {
      pickTipsFunFact();
    }
    setMotivationOpen((prev) => !prev);
  };

  const handleMotivationDismiss = (actionItem) => {
    if (!actionItem) {
      return;
    }
    setDismissedMotivationActionId(actionItem.id);
    markMotivationActionCompleted(actionItem.id);
    setMotivationHiddenThisSession(true);
  };

  useEffect(() => {
    if (voiceCountingAvailable || !voiceEnabledRef.current) {
      return;
    }
    voiceEnabledRef.current = false;
    voiceSportIdRef.current = null;
    setVoiceEnabled(false);
    setVoiceError(null);
    hideVoiceInstruction();
    stopVoice();
  }, [voiceCountingAvailable]);

  useEffect(() => {
    if (usageState.entryCount > 0) {
      markMotivationActionCompleted("startSport");
    }
    /*
    if (isWorkoutOpen || workoutRunning) {
      markMotivationActionCompleted("workout");
    }
    */
    if (overallStatsOpen) {
      markMotivationActionCompleted("stats");
    }
    if (categoriesModalOpen) {
      markMotivationActionCompleted("createCategory");
    }
    if (isSettingsOpen) {
      markMotivationActionCompleted("settings");
    }
    if (isPrefaceSettingsOpen) {
      markMotivationActionCompleted("preface");
    }
    if (isAppsSettingsOpen) {
      markMotivationActionCompleted("apps");
    }
    if (showLanguageMenu) {
      markMotivationActionCompleted("language");
    }
    if (notificationsPrompted) {
      markMotivationActionCompleted("notifications");
    }
    if (voiceEnabled) {
      markMotivationActionCompleted("voice");
    }
    if (tutorialActive) {
      markMotivationActionCompleted("tutorial");
    }
  }, [
    usageState.entryCount,
    isWorkoutOpen,
    workoutRunning,
    overallStatsOpen,
    categoriesModalOpen,
    isSettingsOpen,
    isPrefaceSettingsOpen,
    isAppsSettingsOpen,
    showLanguageMenu,
    notificationsPrompted,
    voiceEnabled,
    tutorialActive,
    markMotivationActionCompleted,
  ]);

  useEffect(() => {
    if (
      !isSportModalOpen ||
      !editingSportId ||
      !motivationSport ||
      motivationSport.id !== editingSportId
    ) {
      return;
    }
    markMotivationActionCompleted("difficulty");
  }, [
    isSportModalOpen,
    editingSportId,
    motivationSport?.id,
    markMotivationActionCompleted,
  ]);

  useEffect(() => {
    if (!infoHint) {
      return;
    }
    return () => {};
  }, [infoHint]);

  const showInfoHint = (key, titleKey, bodyKey) => {
    const anchor = infoAnchors[key];
    if (!anchor) {
      return;
    }
    setInfoHint({
      title: t(titleKey),
      body: t(bodyKey),
      y: anchor.y,
      height: anchor.height,
    });
  };

  const advanceTutorial = () => {
    if (!tutorialActive) {
      return;
    }
    const nextIndex = (tutorialStepIndex ?? 0) + 1;
    if (nextIndex >= tutorialSteps.length) {
      completeTutorial();
      return;
    }
    setTutorialStepIndex(nextIndex);
  };

  const maybeAdvanceTutorial = (actionId) => {
    if (!tutorialActive) {
      return;
    }
    if (tutorialStep?.actionId !== actionId) {
      return;
    }
    const nextIndex = (tutorialStepIndex ?? 0) + 1;
    if (nextIndex >= tutorialSteps.length) {
      completeTutorial();
      return;
    }
    setTutorialStepIndex(nextIndex);
  };

  useEffect(() => {
    if (!tutorialActive || !tutorialStep) {
      setTutorialTarget(null);
      return;
    }
    let raf = null;
    let cancelled = false;
    const updateTarget = () => {
      if (cancelled || !tutorialActive || !tutorialStep) {
        return;
      }
      const ref = tutorialStep.targetRef;
      if (!ref?.current?.measureInWindow) {
        if (lastTutorialTargetRef.current) {
          lastTutorialTargetRef.current = null;
          setTutorialTarget(null);
        }
        raf = requestAnimationFrame(updateTarget);
        return;
      }
      ref.current.measureInWindow((x, y, widthValue, heightValue) => {
        if (cancelled) {
          return;
        }
        if (
          !Number.isFinite(x) ||
          !Number.isFinite(y) ||
          !Number.isFinite(widthValue) ||
          !Number.isFinite(heightValue)
        ) {
          if (lastTutorialTargetRef.current) {
            lastTutorialTargetRef.current = null;
            setTutorialTarget(null);
          }
          raf = requestAnimationFrame(updateTarget);
          return;
        }
        const next = {
          x,
          y,
          width: widthValue,
          height: heightValue,
        };
        const prev = lastTutorialTargetRef.current;
        const delta =
          !prev ||
          Math.abs(prev.x - next.x) > 0.5 ||
          Math.abs(prev.y - next.y) > 0.5 ||
          Math.abs(prev.width - next.width) > 0.5 ||
          Math.abs(prev.height - next.height) > 0.5;
        if (delta) {
          lastTutorialTargetRef.current = next;
          setTutorialTarget(next);
        }
        raf = requestAnimationFrame(updateTarget);
      });
    };
    raf = requestAnimationFrame(updateTarget);
    return () => {
      cancelled = true;
      if (raf) {
        cancelAnimationFrame(raf);
      }
    };
  }, [
    tutorialActive,
    tutorialStepIndex,
    tutorialStep,
    width,
    height,
    isSettingsOpen,
    selectedSportId,
    activeSports.length,
    isSportModalOpen,
  ]);
  useEffect(() => {
    lastTutorialTargetRef.current = null;
    setTutorialTarget(null);
    setTutorialCardHeight(0);
  }, [tutorialStepIndex]);

  useEffect(() => {
    if (!tutorialActive) {
      setOverlayOffset((prev) =>
        prev.x === 0 && prev.y === 0 ? prev : { x: 0, y: 0 }
      );
      return;
    }
    let raf = null;
    let cancelled = false;
    const measureOverlay = () => {
      if (cancelled) {
        return;
      }
      const node = tutorialOverlayRef.current;
      if (!node?.measureInWindow) {
        raf = requestAnimationFrame(measureOverlay);
        return;
      }
      node.measureInWindow((x, y) => {
        if (cancelled) {
          return;
        }
        setOverlayOffset((prev) =>
          prev.x === x && prev.y === y ? prev : { x, y }
        );
      });
    };
    raf = requestAnimationFrame(measureOverlay);
    return () => {
      cancelled = true;
      if (raf) {
        cancelAnimationFrame(raf);
      }
    };
  }, [tutorialActive, tutorialStepIndex, width, height]);

  useEffect(() => {
    if (
      !tutorialTarget ||
      !scrollViewRef.current ||
      typeof scrollViewRef.current.scrollTo !== "function"
    ) {
      return;
    }
    let raf = null;
    let cancelled = false;
    const ensureVisible = () => {
      scrollViewRef.current.measureInWindow((scrollX, scrollY, scrollWidth, scrollHeight) => {
        if (cancelled) {
          return;
        }
        const margin = 32;
        const targetTop = tutorialTarget.y;
        const targetBottom = tutorialTarget.y + (tutorialTarget.height || 0);
        const visibleTop = scrollY + margin;
        const visibleBottom = scrollY + scrollHeight - margin;
        if (targetTop >= visibleTop && targetBottom <= visibleBottom) {
          return;
        }
        const centerOffset =
          targetTop - scrollY - scrollHeight / 2 + (tutorialTarget.height || 0) / 2;
        const desiredY = Math.max(centerOffset, 0);
        scrollViewRef.current.scrollTo({ y: desiredY, animated: true });
      });
    };
    raf = requestAnimationFrame(ensureVisible);
    return () => {
      cancelled = true;
      if (raf) {
        cancelAnimationFrame(raf);
      }
    };
  }, [tutorialTarget, tutorialStepIndex]);

  const renderTutorialOverlay = () => {
    if (!tutorialActive || !tutorialStep) {
      return null;
    }
    const target = tutorialTarget;
    const hasTarget =
      target &&
      Number.isFinite(target.x) &&
      Number.isFinite(target.y) &&
      Number.isFinite(target.width) &&
      Number.isFinite(target.height);
    const usesTarget = !tutorialStep.hideHighlight && hasTarget;
    const effectiveTarget = usesTarget ? target : null;
    const hasEffectiveTarget = !!effectiveTarget;
    const basePadding = 14;
    const paddingByStep = {
      "tutorial.step.track.title": 8,
      "tutorial.step.addSport.title": 10,
      "tutorial.step.createSportName.title": 6,
      "tutorial.step.createSportIcon.title": 6,
      "tutorial.step.createSportType.title": 6,
      "tutorial.step.createSportDifficulty.title": 6,
      "tutorial.step.createSportWeight.title": 6,
      "tutorial.step.createSportSave.title": 8,
    };
    const highlightPadding =
      paddingByStep[tutorialStep.titleKey] ?? basePadding;
    const minWidthByStep = {
      "tutorial.step.track.title": 48,
    };
    const minHeightByStep = {
      "tutorial.step.track.title": 32,
    };
    const minHighlightWidth = minWidthByStep[tutorialStep.titleKey] ?? 56;
    const minHighlightHeight = minHeightByStep[tutorialStep.titleKey] ?? 40;
    const highlightScaleByStep = {
      "tutorial.step.track.title": 0.7,
      "tutorial.step.samplePushupInfo.title": 0.7,
    };
    const highlightScale = highlightScaleByStep[tutorialStep.titleKey] ?? 1;
    const safeTargetWidth = effectiveTarget?.width ?? 0;
    const safeTargetHeight = effectiveTarget?.height ?? 0;
    const baseWidth = Math.max(safeTargetWidth + highlightPadding * 2, minHighlightWidth);
    const baseHeight = Math.max(
      safeTargetHeight + highlightPadding * 2,
      minHighlightHeight
    );
    const forcedHighlightWidthByStep = {
      "tutorial.step.track.title": width - 32,
    };
    const forcedHighlightLeftByStep = {
      "tutorial.step.track.title": 16,
    };
    const baseHighlightWidth =
      hasEffectiveTarget ? Math.max(baseWidth * highlightScale, minHighlightWidth) : 64;
    const forcedWidth = forcedHighlightWidthByStep[tutorialStep.titleKey];
    const highlightWidth = forcedWidth
      ? Math.min(Math.max(forcedWidth, 64), Math.max(width - 32, 0))
      : baseHighlightWidth;
    const highlightHeight =
      hasEffectiveTarget
        ? Math.max(baseHeight * highlightScale, minHighlightHeight)
        : 64;
    const offsetYByStep = {
      "tutorial.step.back.title": -8,
      "tutorial.step.openSettings.title": -2,
      "tutorial.step.workout.title": -4,
      "tutorial.step.stats.title": -4,
      "tutorial.step.chooseAppAction.title": height * 0.05,
    };
    const offsetXByStep = {
      // Additional horizontal adjustments can be added here.
    };
    const overlayX = overlayOffset?.x ?? 0;
    const overlayY = overlayOffset?.y ?? 0;
    const desiredLeft = hasEffectiveTarget
      ? effectiveTarget.x -
        highlightPadding -
        overlayX +
        (offsetXByStep[tutorialStep.titleKey] ?? 0)
      : (width - highlightWidth) / 2;
    const desiredTop = hasEffectiveTarget
      ? effectiveTarget.y -
        highlightPadding -
        overlayY +
        (offsetYByStep[tutorialStep.titleKey] ?? 0)
      : (height - highlightHeight) / 2;
    const horizontalMax = Math.max(width - highlightWidth, 0);
    const verticalMax = Math.max(height - highlightHeight, 0);
    const forcedLeft = forcedHighlightLeftByStep[tutorialStep.titleKey];
    const highlightLeft =
      forcedLeft !== undefined
        ? Math.min(Math.max(forcedLeft, 0), horizontalMax)
        : Math.min(Math.max(desiredLeft, 0), horizontalMax);
    const highlightTop = Math.min(
      Math.max(desiredTop, 0),
      verticalMax
    );
    const centerX = highlightLeft + highlightWidth / 2;
    const centerY = highlightTop + highlightHeight / 2;
    const cardWidth = Math.min(320, width - 32);
    const estimatedCardHeight = tutorialCardHeight || 160;
    const spaceAbove = centerY - highlightHeight / 2 - 12;
    const spaceBelow = height - (centerY + highlightHeight / 2) - 12;
    const preferBelow = spaceBelow >= estimatedCardHeight || spaceBelow >= spaceAbove;
    const exitButtonSafe = 72;
    const maxTop = Math.max(16, height - estimatedCardHeight - exitButtonSafe);
    const safeCenterTop = Math.max(
      16,
      Math.min((height - estimatedCardHeight) / 2, height - estimatedCardHeight - 16)
    );
    const safeCenterLeft = Math.max(
      16,
      Math.min((width - cardWidth) / 2, width - cardWidth - 16)
    );
    let cardTop = preferBelow
      ? centerY + highlightHeight / 2 + 12
      : centerY - highlightHeight / 2 - 12 - estimatedCardHeight;
    cardTop = Math.min(maxTop, Math.max(16, cardTop));
    const cardLeft = Math.min(
      width - cardWidth - 16,
      Math.max(16, centerX - cardWidth / 2)
    );
    const cardDock = tutorialStep.cardDock;
    const dockTop = Math.min(16, Math.max(0, height - estimatedCardHeight - 16));
    const dockLeft = Math.min(16, Math.max(0, width - cardWidth - 16));
    const finalCardTop =
      cardDock === "top"
        ? dockTop
        : tutorialStep.centerCard
        ? safeCenterTop
        : cardTop;
    const finalCardLeft =
      cardDock === "top"
        ? dockLeft
        : tutorialStep.centerCard
        ? safeCenterLeft
        : cardLeft;
    const highlightBottom = highlightTop + highlightHeight;
    const highlightRight = highlightLeft + highlightWidth;
    const pointerSize = 56;
    const pointerSpacing = 12;
    const pointerCenterX = highlightLeft + highlightWidth / 2;
    const pointerTop = Math.min(
      Math.max(
        highlightBottom - pointerSize + 8,
        pointerSpacing
      ),
      height - pointerSize - pointerSpacing
    );
    const pointerLeft = Math.min(
      Math.max(pointerCenterX - pointerSize / 2, pointerSpacing),
      width - pointerSize - pointerSpacing
    );
    const showHighlight = hasEffectiveTarget && !tutorialStep.hideHighlight;
    const shouldBlockTouches = tutorialStep.blocksTouches ?? true;
    const blockTargetTouches =
      tutorialStep.blockTargetTouches ?? !tutorialStep.requiresAction;
    const showPointer = tutorialStep.requiresAction && hasEffectiveTarget;
    const highlightBackground =
      tutorialStep.highlightColor ??
      (tutorialStep.requiresAction
        ? "rgba(249, 115, 22, 0.12)"
        : "rgba(249, 115, 22, 0.06)");
    const defaultMaskColor = tutorialStep.requiresAction
      ? "rgba(2, 6, 23, 0.72)"
      : "rgba(2, 6, 23, 0.54)";
    const maskColor = tutorialStep.maskColor ?? defaultMaskColor;
    const blockingResponder = { onStartShouldSetResponder: () => true };
    const touchProps = shouldBlockTouches
      ? { ...blockingResponder, pointerEvents: "auto" }
      : { pointerEvents: "none" };
    const bodyText = tutorialStep.bodyKey ? t(tutorialStep.bodyKey) : null;
    const actionLabelKey = tutorialStep.actionLabelKey;
    const defaultActionLabel = isTutorialLastStep
      ? t("tutorial.cta.done")
      : t("tutorial.cta.next");
    const actionLabel = actionLabelKey
      ? t(actionLabelKey)
      : defaultActionLabel;
    const actionHandler = isTutorialLastStep ? completeTutorial : advanceTutorial;
    const showInlineAction = !!tutorialStep.inlineAction;
    const showFooterAction = !tutorialStep.requiresAction && !showInlineAction;
    const renderBlockingAreas = () => {
      if (!hasEffectiveTarget) {
        return (
          <View
            style={[
              styles.tutorialBackdrop,
              StyleSheet.absoluteFillObject,
              { backgroundColor: maskColor },
            ]}
            {...(shouldBlockTouches ? blockingResponder : {})}
            pointerEvents={shouldBlockTouches ? "auto" : "none"}
          />
        );
      }
      return (
        <>
          <View
            style={[
              styles.tutorialBlockingLayer,
              {
                left: 0,
                right: 0,
                top: 0,
                height: highlightTop,
                backgroundColor: maskColor,
              },
            ]}
            {...touchProps}
          />
          <View
            style={[
              styles.tutorialBlockingLayer,
              {
                left: 0,
                right: 0,
                top: highlightBottom,
                bottom: 0,
                backgroundColor: maskColor,
              },
            ]}
            {...touchProps}
          />
          <View
            style={[
              styles.tutorialBlockingLayer,
              {
                left: 0,
                top: highlightTop,
                width: highlightLeft,
                height: highlightHeight,
                backgroundColor: maskColor,
              },
            ]}
            {...touchProps}
          />
          <View
            style={[
              styles.tutorialBlockingLayer,
              {
                top: highlightTop,
                left: highlightRight,
                right: 0,
                height: highlightHeight,
                backgroundColor: maskColor,
              },
            ]}
            {...touchProps}
          />
        </>
      );
    };

    return (
      <View
        style={styles.tutorialOverlay}
        pointerEvents="box-none"
        ref={tutorialOverlayRef}
      >
        {renderBlockingAreas()}
          {showHighlight ? (
            <View
              style={[
                styles.tutorialHighlight,
                {
                  width: highlightWidth,
                  height: highlightHeight,
                  left: highlightLeft,
                  top: highlightTop,
                  backgroundColor: highlightBackground,
                },
              ]}
              {...(blockTargetTouches ? blockingResponder : {})}
              pointerEvents={blockTargetTouches ? "auto" : "none"}
            />
          ) : null}
        {showPointer ? (
          <Animated.View
            style={[
              styles.tutorialPointer,
              {
                left: pointerLeft,
                top: pointerTop,
                transform: [{ scale: tutorialFingerScale }],
              },
            ]}
            pointerEvents="none"
          >
            <Text style={styles.tutorialPointerText}>👆</Text>
          </Animated.View>
        ) : null}
        <Pressable style={styles.tutorialExitButton} onPress={finishTutorial}>
          <Text style={styles.tutorialExitText}>{t("tutorial.cta.exit")}</Text>
        </Pressable>
        <View
          style={[
            styles.tutorialCard,
            { width: cardWidth, left: finalCardLeft, top: finalCardTop },
          ]}
          onLayout={(event) => {
            const nextHeight = event.nativeEvent.layout.height;
            if (Math.abs(nextHeight - tutorialCardHeight) > 1) {
              setTutorialCardHeight(nextHeight);
            }
          }}
        >
          <View
            style={[
              styles.tutorialTitleRow,
              showInlineAction && styles.tutorialTitleRowInline,
            ]}
          >
            <Text style={styles.tutorialTitle}>{t(tutorialStep.titleKey)}</Text>
            {showInlineAction ? (
              <Pressable
                style={[
                  styles.tutorialActionButton,
                  styles.tutorialActionPrimary,
                  styles.tutorialInlineActionButton,
                ]}
                onPress={actionHandler}
              >
                <Text style={styles.tutorialActionPrimaryText}>{actionLabel}</Text>
              </Pressable>
            ) : null}
          </View>
          {bodyText ? (
            <Text style={styles.tutorialBody}>{bodyText}</Text>
          ) : null}
          {showFooterAction ? (
            <View style={styles.tutorialActions}>
              <Pressable
                style={[styles.tutorialActionButton, styles.tutorialActionPrimary]}
                onPress={actionHandler}
              >
                <Text style={styles.tutorialActionPrimaryText}>{actionLabel}</Text>
              </Pressable>
            </View>
          ) : null}
        </View>
      </View>
    );
  };

  const todayStats = useMemo(() => {
    if (!selectedSport) {
      return { reps: 0, seconds: 0 };
    }
    return getRollingStats(logs, selectedSport.id, selectedSport);
  }, [logs, selectedSport]);
  const todayWeightTotal = useMemo(() => {
    if (!selectedSport || selectedSport.type !== "reps" || !selectedSport.weightExercise) {
      return 0;
    }
    return getRollingWeightTotal(logs, selectedSport.id);
  }, [logs, selectedSport]);

  /*
  const workoutDisplayReps = workoutTrackingMode
    ? workoutSessionCount
    : todayStats.reps;
  */
  const workoutDisplayReps = todayStats.reps;

  useEffect(() => {
    selectedSportRef.current = selectedSport || null;
  }, [selectedSport]);

  // Beim Verlassen der Übung einen offenen Satz nicht verlieren.
  const selectedSportIdForPending = selectedSport?.id || null;
  useEffect(() => {
    return () => {
      commitPendingRepsRef.current();
    };
  }, [selectedSportIdForPending]);

  useEffect(() => {
    const sub = AppState.addEventListener("change", (state) => {
      if (state !== "active") {
        commitPendingRepsRef.current();
      }
    });
    return () => sub.remove();
  }, []);

  useEffect(() => {
    voiceEnabledRef.current = voiceEnabled;
  }, [voiceEnabled]);

  useEffect(() => {
    if (voiceEnabled) {
      lastVoiceTokenRef.current = null;
      lastVoiceAtRef.current = 0;
    }
  }, [voiceEnabled]);

  const prevShowGettingStartedRef = useRef(showGettingStartedBlock);
  useEffect(() => {
    if (prevShowGettingStartedRef.current && !showGettingStartedBlock) {
      setGettingStartedTouched(false);
      setGettingStartedOpen(false);
    }
    prevShowGettingStartedRef.current = showGettingStartedBlock;
  }, [showGettingStartedBlock]);

  const prevShowTipsCardRef = useRef(showTipsCard);
  useEffect(() => {
    if (prevShowTipsCardRef.current && !showTipsCard) {
      setMotivationOpen(false);
    }
    prevShowTipsCardRef.current = showTipsCard;
  }, [showTipsCard]);

  useEffect(() => {
    if (gettingStartedTouched || !showGettingStartedBlock) {
      return;
    }
    if (missingPermissions) {
      setGettingStartedOpen(true);
    }
  }, [gettingStartedTouched, showGettingStartedBlock, missingPermissions]);

  useEffect(() => {
    if (!isAppActive || !showGettingStartedBlock) {
      return;
    }
    const interval = setInterval(() => {
      refreshMainPermissions();
    }, 4000);
    return () => clearInterval(interval);
  }, [isAppActive, showGettingStartedBlock, refreshMainPermissions]);

  useEffect(() => {
    if (!hasLoaded) {
      return;
    }
    if (tutorialSeen || tutorialActive) {
      return;
    }
    if (!completedGettingStarted) {
      return;
    }
    startTutorial();
  }, [hasLoaded, tutorialSeen, tutorialActive, completedGettingStarted]);
  useEffect(() => {
    if (appSearchInput === appSearch) {
      setAppSearchBusy(false);
      return;
    }
    setAppSearchBusy(true);
    const handle = setTimeout(() => {
      setAppSearch(appSearchInput);
      setAppSearchBusy(false);
    }, 200);
    return () => clearTimeout(handle);
  }, [appSearchInput, appSearch]);

  const appSearchTerm = useMemo(() => appSearch.trim().toLowerCase(), [
    appSearch,
  ]);

  const filteredApps = useMemo(() => {
    if (!appSearchTerm) {
      return installedApps;
    }
    return installedApps.filter((app) => {
      const label = (app.label || "").toLowerCase();
      const pkg = (app.packageName || "").toLowerCase();
      return label.includes(appSearchTerm) || pkg.includes(appSearchTerm);
    });
  }, [installedApps, appSearchTerm]);

  const sortedApps = useMemo(() => {
    const appsToSort = [...filteredApps];
    return appsToSort.sort((a, b) => {
      const aUsage = appUsageMap[a.packageName] || 0;
      const bUsage = appUsageMap[b.packageName] || 0;
      if (bUsage !== aUsage) {
        return bUsage - aUsage;
      }
      return (a.label || "").localeCompare(b.label || "");
    });
  }, [filteredApps, appUsageMap]);

  const controlledApps = settings.controlledApps || [];
  const grayscaleRestrictedApps = !!settings.grayscaleRestrictedApps;

  const renderAppRowItem = useCallback(
    ({ item: app }) => {
      const enabled = controlledApps.includes(app.packageName);
      const usageMinutes = Math.floor(
        (appUsageMap[app.packageName] || 0) / 60000
      );
      const grayscaleActive = grayscaleRestrictedApps && enabled;
      const isToggling = !!appToggleLoading[app.packageName];
      return (
        <Pressable
          style={[
            styles.appRow,
            isToggling && styles.appRowDisabled,
            enabled && styles.appRowActive,
            grayscaleActive && styles.appRowGrayscale,
          ]}
          disabled={appsLoading || isToggling}
          onPress={() => toggleControlledApp(app.packageName)}
        >
          <Text
            style={[
              styles.appLabel,
              grayscaleActive && styles.grayscaleText,
            ]}
          >
            {app.label}
          </Text>
          <Text
            style={[
              styles.appPackage,
              grayscaleActive && styles.grayscaleText,
            ]}
          >
            {app.packageName}
          </Text>
          <Text
            style={[
              styles.appUsageText,
              grayscaleActive && styles.grayscaleText,
            ]}
          >
            {appsUsageLoading ? "..." : `${usageMinutes} min`}
          </Text>
          {isToggling ? (
            <ActivityIndicator
              size="small"
              color={COLORS.accent}
              style={styles.appToggleSpinner}
            />
          ) : (
            <Text
              style={[
                styles.appToggle,
                enabled && styles.appToggleActive,
                grayscaleActive && styles.grayscaleText,
              ]}
            >
              {enabled ? t("label.active") : t("label.off")}
            </Text>
          )}
        </Pressable>
      );
    },
    [
      appsLoading,
      appToggleLoading,
      appsUsageLoading,
      appUsageMap,
      controlledApps,
      grayscaleRestrictedApps,
      toggleControlledApp,
      t,
    ]
  );

  const renderAppListHeader = useCallback(
    () => (
      <View style={styles.appsHeaderWrap}>
        <View style={styles.headerRow}>
          <Pressable
            style={styles.backButton}
            ref={tutorialAppsBackRef}
            onPress={() => {
              setIsAppsSettingsOpen(false);
              maybeAdvanceTutorial("backFromApps");
            }}
          >
            <Text style={styles.backText}>{t("label.back")}</Text>
          </Pressable>
          <Text style={styles.headerTitle}>{t("label.apps")}</Text>
        </View>
        {isAndroid ? (
          <>
            <TextInput
              style={styles.searchInput}
              value={appSearchInput}
              onChangeText={setAppSearchInput}
              placeholder={t("label.searchApps")}
              placeholderTextColor="#7a7a7a"
            />
            {appsLoading ? (
              <View style={styles.appsStatusRow}>
                <ActivityIndicator size="small" color={COLORS.accent} />
                <Text style={styles.appsStatusText}>
                  {t("label.loadApps")}
                </Text>
              </View>
            ) : null}
            {appSearchBusy ? (
              <View style={styles.appsStatusRow}>
                <ActivityIndicator size="small" color={COLORS.accent} />
                <Text style={styles.appsStatusText}>
                  {t("label.searchApps")}
                </Text>
              </View>
            ) : null}
          </>
        ) : iosScreenTimeEnabled ? (
          <IosScreenTimePanel
            t={t}
            colors={COLORS}
            remainingSeconds={usageState.remainingSeconds}
            onChanged={refreshIosScreenTimeSetup}
          />
        ) : (
          <View style={styles.appsHeaderIosFallback}>
            <Text style={styles.helperText}>{t("label.androidOnly")}</Text>
            <Text style={styles.helperText}>{t("label.iosScreenTimeHint")}</Text>
            <Pressable
              style={[styles.secondaryButton, styles.appsHeaderFallbackButton]}
              onPress={openIosScreenTimeSettings}
            >
              <Text style={styles.secondaryButtonText}>
                {t("label.iosScreenTimeOpen")}
              </Text>
            </Pressable>
          </View>
        )}
      </View>
    ),
    [
      appSearchInput,
      appSearchBusy,
      appsLoading,
      maybeAdvanceTutorial,
      setIsAppsSettingsOpen,
      setAppSearchInput,
      t,
      usageState.remainingSeconds,
      refreshIosScreenTimeSetup,
    ]
  );

  const renderAppListEmpty = useCallback(() => {
    if (!isAndroid || appsLoading || sortedApps.length > 0) {
      return null;
    }
    return <Text style={styles.helperText}>{t("label.noApps")}</Text>;
  }, [appsLoading, sortedApps.length, t]);

  useEffect(() => {
    Voice.onSpeechResults = handleVoiceResults;
    Voice.onSpeechError = handleVoiceError;
    Voice.onSpeechEnd = handleVoiceEnd;
    Voice.onSpeechStart = () => setListeningState(true);
  }, [language]);

  useEffect(() => {
    if (!voiceEnabled) {
      voiceSportIdRef.current = null;
      hideVoiceInstruction();
      stopVoice();
      return;
    }
    voiceSportIdRef.current = selectedSportRef.current?.id || null;
    startVoice();
  }, [voiceEnabled, language]);

  useEffect(() => {
    if (
      voiceEnabled &&
      voiceSportIdRef.current &&
      selectedSport?.id !== voiceSportIdRef.current
    ) {
      voiceEnabledRef.current = false;
      voiceSportIdRef.current = null;
      setVoiceEnabled(false);
      setVoiceError(null);
      hideVoiceInstruction();
      stopVoice();
      return;
    }
    if (!selectedSport || selectedSport.type !== "reps") {
      if (voiceEnabled) {
        voiceEnabledRef.current = false;
        voiceSportIdRef.current = null;
        setVoiceEnabled(false);
        hideVoiceInstruction();
      }
    }
  }, [selectedSport, voiceEnabled]);

  useEffect(() => {
    if (!isAppActive && voiceEnabledRef.current) {
      voiceEnabledRef.current = false;
      setVoiceEnabled(false);
      setVoiceError(null);
      hideVoiceInstruction();
      stopVoice();
    }
  }, [isAppActive]);

  useEffect(() => {
    if (selectedSportId === null) {
      // setWorkoutSessionCount(0);
      setIsFormulaModalOpen(false);
    }
  }, [selectedSportId]);

  useEffect(() => {
    return () => {
      if (voiceInstructionTimeoutRef.current) {
        clearTimeout(voiceInstructionTimeoutRef.current);
        voiceInstructionTimeoutRef.current = null;
      }
      Voice.destroy()
        .then(Voice.removeAllListeners)
        .catch((error) => {
          console.warn("Voice cleanup failed", error);
        });
    };
  }, []);

  useEffect(() => {
    if (!isAndroid) {
      return;
    }
    if (!InstaControl?.setWidgetSportData || !InstaControl?.updateWidgets) {
      return;
    }
    sports.forEach((sport) => {
      const dayStats = getRollingStats(logs, sport.id, sport);
      const label = getSportLabel(sport);
      InstaControl.setWidgetSportData(
        sport.id,
        label,
        widgetValueForStats(sport, dayStats),
        "",
        t("label.screenTime"),
        sport.icon || DEFAULT_ICON
      );
    });
    InstaControl.updateWidgets();
  }, [sports, logs, stats, language, usageState.remainingBySport]);

  useEffect(() => {
    if (!isAndroid) {
      return;
    }
    InstaControl?.updateOverallWidgets?.();
    InstaControl?.setOverallWidgetData?.(
      usageState.remainingSeconds || 0,
      rollingEarnedSeconds,
      carryoverEntriesTotalSeconds
    );
  }, [
    usageState.remainingSeconds,
    usageState.usedSeconds,
    rollingEarnedSeconds,
    carryoverEntriesTotalSeconds,
  ]);
  const renderAppContent = () => {
    if (overallStatsOpen) {
    const allKeys = Object.values(stats || {}).reduce((acc, sportStats) => {
      Object.keys(sportStats || {}).forEach((key) => acc.add(key));
      return acc;
    }, new Set());
    const weekdayLabels =
      WEEKDAY_LABELS_BY_LANG[language] || DEFAULT_WEEKDAY_LABELS;
    const dayTotals = Object.entries(stats || {}).reduce((acc, [sportId, sportStats]) => {
      const sport = sports.find((entry) => entry.id === sportId);
      if (!sport) {
        return acc;
      }
      Object.entries(sportStats || {}).forEach(([key, dayStats]) => {
        acc[key] = (acc[key] || 0) + screenSecondsForStats(sport, dayStats);
      });
      return acc;
    }, {});
    const rangeKeys =
      statsRange === "month"
        ? []
        : Array.from({ length: statsRange === "week" ? 7 : 1 }, (_, index) => {
            const date = new Date();
            date.setDate(date.getDate() - index);
            return dateKeyFromDate(date);
          });
    const months = getMonthsForCalendar(allKeys);
    if (overallDayKey) {
      const workoutGroups = sports
        .flatMap((sport) => {
          const dayLogs = (logs[sport.id] || {})[overallDayKey] || [];
          const groups = groupEntriesByWindow(dayLogs, sport);
          return groups.map((group, index) => ({
            key: `${sport.id}-${group.startTs}-${index}`,
            sport,
            group,
          }));
        })
        .sort((a, b) => (b.group.startTs || 0) - (a.group.startTs || 0));
      return (
    <SafeAreaView style={styles.container}>
        <ScrollView
          ref={scrollViewRef}
          contentContainerStyle={styles.scrollContent}
        >
            <View style={styles.headerRow}>
              <View
                style={[
                  styles.headerTitleBlock,
                  { flexDirection: "row", alignItems: "center" },
                ]}
              >
                <Pressable
                  style={styles.backButton}
                  onPress={() => setOverallDayKey(null)}
                >
                  <Text style={styles.backText}>{t("label.back")}</Text>
                </Pressable>
                <Text style={styles.headerTitle}>{t("label.dayDetails")}</Text>
              </View>
              {renderTutorialHeaderButton()}
            </View>
            {renderMainNav("stats")}
            <View style={styles.infoCard}>
              <Text style={styles.sectionTitle}>{formatDateLabel(overallDayKey)}</Text>
              <Text style={styles.cardMeta}>{t("label.overallStats")}</Text>
            </View>
            {workoutGroups.length === 0 ? (
              <Text style={styles.helperText}>{t("label.noEntries")}</Text>
            ) : (
              workoutGroups.map(({ key, sport, group }) => {
                const hasKm = sport.type === "time" && (group.km || 0) > 0;
                const kmSeconds = group.kmSeconds || group.seconds || 0;
                const valueText =
                  sport.type === "reps"
                    ? `${group.reps} ${repsShort}`
                    : hasKm
                    ? `${formatSeconds(group.seconds)} · ${formatDistanceValue(
                        group.km
                      )} ${t("label.kmUnit")} · ${formatKmPerHour(
                        group.km,
                        kmSeconds
                      )} ${t("label.kmhUnit")}`
                    : formatSeconds(group.seconds);
                const range =
                  group.startTs === group.endTs
                    ? formatTime(group.startTs)
                    : `${formatTime(group.startTs)}-${formatTime(group.endTs)}`;
                return (
                  <View key={key} style={styles.statRow}>
                    <Text style={styles.statLabel}>
                      {sport.icon || DEFAULT_ICON} {getSportLabel(sport)} · {range}
                    </Text>
                    <View style={styles.statRowActions}>
                      <Text style={styles.statValue}>{valueText}</Text>
                      <Pressable
                        style={styles.statMinusButton}
                        onPress={() =>
                          decrementLogGroup(sport, overallDayKey, group)
                        }
                      >
                        <Text style={styles.statMinusText}>-</Text>
                      </Pressable>
                      <Pressable
                        style={styles.statDeleteButton}
                        onPress={() =>
                          confirmAction(t("label.confirmDelete"), () =>
                            deleteLogGroup(
                              sport.id,
                              overallDayKey,
                              group,
                              sport.type
                            )
                          )
                        }
                      >
                        <Text style={styles.statDeleteText}>{t("label.delete")}</Text>
                      </Pressable>
                    </View>
                  </View>
                );
              })
            )}
          </ScrollView>
        </SafeAreaView>
      );
    }
    return (
      <SafeAreaView style={styles.container}>
        <Pressable
          style={styles.deleteAllButton}
          onPress={() =>
            confirmAction(t("label.confirmDeleteAllGlobal"), clearAllStats)
          }
        >
          <Text style={styles.deleteAllText}>
            {t("label.deleteAllEntriesGlobal")}
          </Text>
        </Pressable>
        <ScrollView ref={scrollViewRef} contentContainerStyle={styles.scrollContent}>
          <View style={styles.headerRow}>
            <View style={styles.headerTitleBlock}>
              <View style={styles.titleWrap}>
                <Text style={styles.title}>{appTitle}</Text>
                <View style={styles.titleDecoration} />
              </View>
              <Text style={styles.subtitle}>{t("menu.stats")}</Text>
            </View>
            {renderTutorialHeaderButton()}
          </View>
          {renderMainNav("stats")}
          <View style={styles.chartToggleRow}>
            <Pressable
              style={[
                styles.chartToggleButton,
                overallStatsView === "chart" && styles.chartToggleButtonActive,
              ]}
              onPress={() => setOverallStatsView("chart")}
            >
              <Text
                style={[
                  styles.chartToggleText,
                  overallStatsView === "chart" && styles.chartToggleTextActive,
                ]}
              >
                {t("label.chart")}
              </Text>
            </Pressable>
            <Pressable
              style={[
                styles.chartToggleButton,
                overallStatsView === "calendar" && styles.chartToggleButtonActive,
              ]}
              onPress={() => setOverallStatsView("calendar")}
            >
              <Text
                style={[
                  styles.chartToggleText,
                  overallStatsView === "calendar" && styles.chartToggleTextActive,
                ]}
              >
                {t("label.calendar")}
              </Text>
            </Pressable>
          </View>
          {overallStatsView === "chart" ? (
            <>
              {chartLinesSeries.length === 0 ? (
                <Text style={styles.helperText}>{t("label.noChartData")}</Text>
              ) : (
                <ChartLines
                  labels={overallLinesChart.labels}
                  series={chartLinesSeries}
                  yAxisTicks={overallChartYAxisTicks}
                />
              )}
            </>
          ) : null}
          {overallStatsView === "calendar" ? (
            <>
              {statsRange !== "month" ? (
                <View style={styles.infoCard}>
                  {rangeKeys.map((key) => (
                    <View key={key} style={styles.statRow}>
                      <Text style={styles.statLabel}>{formatDateLabel(key)}</Text>
                      <Text style={styles.statValue}>
                        {formatScreenTime(dayTotals[key] || 0)}
                      </Text>
                    </View>
                  ))}
                </View>
              ) : null}
              <View style={styles.infoCard}>
                <Text style={styles.sectionTitle}>{t("label.overallStats")}</Text>
              </View>
              {statsRange === "month"
                ? months.map((monthDate) => {
                    const monthKey = `${monthDate.getFullYear()}-${String(
                      monthDate.getMonth() + 1
                    ).padStart(2, "0")}`;
                    const weeks = buildWeeksForMonth(monthDate);
                    return (
                      <View key={monthKey} style={styles.overallMonth}>
                        <Text style={styles.calendarMonthTitle}>
                          {formatMonthLabel(monthDate, language)}
                        </Text>
                        {weeks.map((weekDays, weekIndex) => (
                          <View
                            key={`${monthKey}-w${weekIndex}`}
                            style={styles.overallWeekRow}
                          >
                            {weekDays.map((day, index) => {
                              const key = dateKeyFromDate(day);
                              const totalSeconds = dayTotals[key] || 0;
                              const hasValue = totalSeconds > 0;
                              const inMonth = day.getMonth() === monthDate.getMonth();
                              const isToday = key === todayKey();
                              return (
                                <Pressable
                                  key={key}
                                  style={[
                                    styles.overallDayCell,
                                    !inMonth && styles.overallDayCellOut,
                                    isToday && styles.overallDayCellToday,
                                  ]}
                                  onPress={() => setOverallDayKey(key)}
                                >
                                  <Text style={styles.overallWeekday}>
                                    {weekdayLabels[index]}
                                  </Text>
                                  <Text style={styles.overallDayNumber}>
                                    {day.getDate()}
                                  </Text>
                                  <Text style={styles.overallDayValue}>
                                    {hasValue ? formatScreenTime(totalSeconds) : "-"}
                                  </Text>
                                </Pressable>
                              );
                            })}
                          </View>
                        ))}
                      </View>
                    );
                  })
                : null}
            </>
          ) : null}
          <View style={styles.infoCard} ref={tutorialStatsSummaryRef}>
            <Text style={styles.sectionTitle}>{t("label.statsBySport")}</Text>
            <View style={styles.quickActionsRow}>
              {activeSports.length === 0 ? (
                <Text style={styles.helperText}>{t("label.noSports")}</Text>
              ) : (
                chartFilterOptions.map((option) => {
                  const isActive =
                    (option.key === null && chartSportFilter === null) ||
                    option.key === chartSportFilter;
                  return (
                    <Pressable
                      key={`chart-filter-${option.key ?? "all"}`}
                      style={[
                        styles.quickActionButton,
                        isActive && styles.quickActionButtonActive,
                      ]}
                      onPress={() => setChartSportFilter(option.key)}
                    >
                      <Text
                        style={[
                          styles.quickActionText,
                          isActive && styles.quickActionTextActive,
                        ]}
                      >
                        {option.label}
                      </Text>
                    </Pressable>
                  );
                })
              )}
            </View>
          </View>
          <View style={styles.filterRow}>
            {[
              { key: "today", label: t("label.today") },
              { key: "week", label: t("label.week") },
              { key: "month", label: t("label.month") },
            ].map((item) => (
              <Pressable
                key={item.key}
                style={[
                  styles.filterChip,
                  statsRange === item.key && styles.filterChipActive,
                ]}
                onPress={() => setStatsRange(item.key)}
              >
                <Text
                  style={[
                    styles.filterChipText,
                    statsRange === item.key && styles.filterChipTextActive,
                  ]}
                >
                  {item.label}
                </Text>
              </Pressable>
            ))}
          </View>
        </ScrollView>
      </SafeAreaView>
    );
  }

  if (statsSport) {
    const sportStats = stats[statsSport.id] || {};
    const sportKeys = new Set(Object.keys(sportStats || {}));
    const months = getMonthsForCalendar(sportKeys);
    const weekdayLabels =
      WEEKDAY_LABELS_BY_LANG[language] || DEFAULT_WEEKDAY_LABELS;
    const editUnitLabel =
      statsSport.type === "reps" ? repsShort : t("label.timeUnit");
    const sportChartDayKeys = getRecentDayKeys(30);
    const sportChartValues = sportChartDayKeys.map((dayKey) => {
      const entries = (logs[statsSport.id] || {})[dayKey] || [];
      return sumSportEntryMetric(statsSport, entries);
    });
    const sportChartNormalized = normalizeChartSeries(
      sportChartValues,
      CHART_SCALE_MODE.sport
    );
    const sportChartLabels = sparseLabels(sportChartDayKeys.map(formatChartDayLabel));
    const sportChartYAxisTicks = buildChartYAxisTicks(
      Math.max(0, ...sportChartValues),
      CHART_SCALE_MODE.sport,
      (value) => {
        if (statsSport.type === "time") {
          return formatSeconds(Math.round(value));
        }
        if (statsSport.weightExercise) {
          return `${Math.round(value)} kg`;
        }
        return `${Math.round(value)} ${repsShort}`;
      }
    );

    const openEditEntry = (dayKey) => {
      const dayStats = sportStats[dayKey] || { reps: 0, seconds: 0 };
      const currentValue =
        statsSport.type === "reps"
          ? dayStats.reps
          : Math.floor((dayStats.seconds || 0) / 60);
      if (currentValue <= 0) {
        return;
      }
      setEditEntryKey(dayKey);
      setEditEntryValue(String(currentValue));
    };

    const saveEditedEntry = () => {
      if (!editEntryKey) {
        return;
      }
      const dayStats = sportStats[editEntryKey] || { reps: 0, seconds: 0 };
      const currentValue =
        statsSport.type === "reps"
          ? dayStats.reps
          : Math.floor((dayStats.seconds || 0) / 60);
      const parsed = Math.max(0, Number.parseInt(editEntryValue, 10) || 0);
      const nextValue = Math.min(parsed, currentValue);
      if (statsSport.type === "reps") {
        updateSpecificDayStat(statsSport.id, editEntryKey, (current) => ({
          ...current,
          reps: nextValue,
        }));
        adjustLogsToTarget(statsSport, editEntryKey, nextValue);
      } else {
        updateSpecificDayStat(statsSport.id, editEntryKey, (current) => ({
          ...current,
          seconds: nextValue * 60,
        }));
        adjustLogsToTarget(statsSport, editEntryKey, nextValue * 60);
      }
      setEditEntryKey(null);
      setEditEntryValue("");
    };
    if (statsDayKey) {
      const dayLogs = (logs[statsSport.id] || {})[statsDayKey] || [];
      const groups = groupEntriesByWindow(dayLogs, statsSport).sort(
        (a, b) => (b.startTs || 0) - (a.startTs || 0)
      );
      const sortedEntries = [...dayLogs].sort(
        (a, b) => (b.ts || 0) - (a.ts || 0)
      );
      return (
        <SafeAreaView style={styles.container}>
          <ScrollView
            ref={scrollViewRef}
            contentContainerStyle={styles.scrollContent}
          >
            <View style={styles.headerRow}>
              <View
                style={[
                  styles.headerTitleBlock,
                  { flexDirection: "row", alignItems: "center" },
                ]}
              >
                <Pressable
                  style={styles.backButton}
                  onPress={() => setStatsDayKey(null)}
                >
                  <Text style={styles.backText}>{t("label.back")}</Text>
                </Pressable>
                <Text style={styles.headerTitle}>{t("label.dayDetails")}</Text>
              </View>
              {renderTutorialHeaderButton()}
            </View>
            <View style={styles.infoCard}>
              <Text style={styles.sectionTitle}>{formatDateLabel(statsDayKey)}</Text>
              <Text style={styles.cardMeta}>{getSportLabel(statsSport)}</Text>
            </View>
            {groups.length === 0 ? (
              <Text style={styles.helperText}>{t("label.noEntries")}</Text>
            ) : (
              groups.map((group, index) => {
                const hasKm =
                  statsSport.type === "time" && (group.km || 0) > 0;
                const kmSeconds = group.kmSeconds || group.seconds || 0;
                const valueText =
                  statsSport.type === "reps"
                    ? `${group.reps} ${repsShort}`
                    : hasKm
                    ? `${formatSeconds(group.seconds)} · ${formatDistanceValue(
                        group.km
                      )} ${t("label.kmUnit")} · ${formatKmPerHour(
                        group.km,
                        kmSeconds
                      )} ${t("label.kmhUnit")}`
                    : formatSeconds(group.seconds);
                const range =
                  group.startTs === group.endTs
                    ? formatTime(group.startTs)
                    : `${formatTime(group.startTs)}-${formatTime(group.endTs)}`;
                return (
                  <View key={`${group.startTs}-${index}`} style={styles.statRow}>
                    <Text style={styles.statLabel}>{range}</Text>
                    <View style={styles.statRowActions}>
                      <Text style={styles.statValue}>{valueText}</Text>
                      <Pressable
                        style={styles.statMinusButton}
                        onPress={() =>
                          decrementLogGroup(statsSport, statsDayKey, group)
                        }
                      >
                        <Text style={styles.statMinusText}>-</Text>
                      </Pressable>
                      <Pressable
                        style={styles.statDeleteButton}
                        onPress={() =>
                          confirmAction(t("label.confirmDelete"), () =>
                            deleteLogGroup(
                              statsSport.id,
                              statsDayKey,
                              group,
                              statsSport.type
                            )
                          )
                        }
                      >
                        <Text style={styles.statDeleteText}>{t("label.delete")}</Text>
                      </Pressable>
                    </View>
                  </View>
                );
              })
            )}
            {sortedEntries.length > 0 ? (
              <View style={styles.breakdownSection}>
                <Text style={styles.sectionTitle}>{t("label.breakdown")}</Text>
                {sortedEntries.map((entry) => {
                  const hasKm = statsSport.type === "time" && (entry.km || 0) > 0;
                  const baseValue =
                    statsSport.type === "reps"
                      ? `${entry.reps || 0} ${repsShort}`
                      : hasKm
                      ? `${formatSeconds(entry.seconds || 0)} · ${formatDistanceValue(
                          entry.km || 0
                        )} ${t("label.kmUnit")} · ${formatKmPerHour(
                          entry.km || 0,
                          entry.seconds || 0
                        )} ${t("label.kmhUnit")}`
                      : formatSeconds(entry.seconds || 0);
                  const earnedSeconds = resolveEntryScreenSeconds(statsSport, entry);
                  return (
                    <View key={entry.id} style={styles.statRow}>
                      <Text style={styles.statLabel}>
                        {formatTime(entry.ts)} · {baseValue}
                      </Text>
                      <Text style={styles.statValue}>
                        +{formatScreenTime(earnedSeconds)}
                      </Text>
                    </View>
                  );
                })}
              </View>
            ) : null}
          </ScrollView>
        </SafeAreaView>
      );
    }
    return (
      <SafeAreaView style={styles.container}>
        <ScrollView
          ref={(node) => {
            scrollViewRef.current = node;
            screenTimeDetailsScrollRef.current = node;
          }}
          contentContainerStyle={styles.scrollContent}
          onScroll={handleScreenTimeDetailsScroll}
          scrollEventThrottle={16}
        >
          <View style={styles.headerRow}>
            <Pressable
              style={styles.backButton}
              onPress={() => setStatsSportId(null)}
            >
              <Text style={styles.backText}>{t("label.back")}</Text>
            </Pressable>
            <Text style={styles.headerTitle}>{t("menu.stats")}</Text>
          </View>
          <View style={styles.statsActionsRow}>
            <Pressable
              style={styles.statsActionButtonDanger}
              onPress={() =>
                confirmAction(t("label.confirmDeleteAll"), () =>
                  clearAllStatsForSport(statsSport.id)
                )
              }
            >
              <Text style={styles.deleteAllText}>{t("label.deleteAllEntries")}</Text>
            </Pressable>
          </View>
          <View style={styles.chartToggleRow}>
            <Pressable
              style={[
                styles.chartToggleButton,
                sportStatsView === "calendar" && styles.chartToggleButtonActive,
              ]}
              onPress={() => setSportStatsView("calendar")}
            >
              <Text
                style={[
                  styles.chartToggleText,
                  sportStatsView === "calendar" && styles.chartToggleTextActive,
                ]}
              >
                {t("label.calendar")}
              </Text>
            </Pressable>
            <Pressable
              style={[
                styles.chartToggleButton,
                sportStatsView === "chart" && styles.chartToggleButtonActive,
              ]}
              onPress={() => setSportStatsView("chart")}
            >
              <Text
                style={[
                  styles.chartToggleText,
                  sportStatsView === "chart" && styles.chartToggleTextActive,
                ]}
              >
                {t("label.chart")}
              </Text>
            </Pressable>
          </View>
          {sportStatsView === "chart" ? (
            <>
              <Text style={styles.sectionTitle}>{t("label.chart")}</Text>
              {sportChartValues.every((value) => value <= 0) ? (
                <Text style={styles.helperText}>{t("label.noChartData")}</Text>
              ) : (
                <ChartLines
                  labels={sportChartLabels}
                  series={[
                    {
                      sportId: statsSport.id,
                      label: getSportLabel(statsSport),
                      color: getSportAccentColor(statsSport.id),
                      normalized: sportChartNormalized,
                    },
                  ]}
                  yAxisTicks={sportChartYAxisTicks}
                />
              )}
            </>
          ) : null}
          {sportStatsView === "calendar"
            ? months.map((monthDate) => {
                const monthKey = `${monthDate.getFullYear()}-${String(
                  monthDate.getMonth() + 1
                ).padStart(2, "0")}`;
                const weeks = buildWeeksForMonth(monthDate);
                return (
                  <View key={monthKey} style={styles.overallMonth}>
                    <Text style={styles.calendarMonthTitle}>
                      {formatMonthLabel(monthDate, language)}
                    </Text>
                    {weeks.map((weekDays, weekIndex) => (
                      <View key={`${monthKey}-w${weekIndex}`} style={styles.overallWeekRow}>
                        {weekDays.map((day, index) => {
                          const key = dateKeyFromDate(day);
                          const dayStats = sportStats[key] || { reps: 0, seconds: 0 };
                          const hasValue =
                            statsSport.type === "reps"
                              ? dayStats.reps > 0
                              : (dayStats.seconds || 0) > 0;
                          const displayValue = hasValue
                            ? statsSport.type === "reps"
                              ? `${dayStats.reps}`
                              : formatSeconds(dayStats.seconds || 0)
                            : "-";
                          const inMonth = day.getMonth() === monthDate.getMonth();
                          const isToday = key === todayKey();
                          return (
                            <Pressable
                              key={key}
                              style={[
                                styles.overallDayCell,
                                !inMonth && styles.overallDayCellOut,
                                isToday && styles.overallDayCellToday,
                              ]}
                              onPress={() => {
                                if (statsEditMode) {
                                  if (hasValue) {
                                    openEditEntry(key);
                                  }
                                  return;
                                }
                                if (!statsEditMode) {
                                  setStatsDayKey(key);
                                }
                              }}
                            >
                              <Text style={styles.overallWeekday}>
                                {weekdayLabels[index]}
                              </Text>
                              <Text style={styles.overallDayNumber}>{day.getDate()}</Text>
                              <Text style={styles.overallDayValue}>{displayValue}</Text>
                              {statsEditMode && hasValue ? (
                                <View
                                  style={styles.calendarEditOverlay}
                                  pointerEvents="none"
                                >
                                  <Text style={styles.calendarEditMinus}>-</Text>
                                </View>
                              ) : null}
                            </Pressable>
                          );
                        })}
                      </View>
                    ))}
                  </View>
                );
              })
            : null}
          <View style={styles.infoCard}>
            <Text style={styles.sectionTitle}>{getSportLabel(statsSport)}</Text>
          </View>
        </ScrollView>
        {editEntryKey ? (
          <View style={styles.modalOverlay}>
            <View style={styles.modalCard}>
              <Text style={styles.modalTitle}>{t("label.editEntry")}</Text>
              <Text style={styles.modalSubtitle}>{formatDateLabel(editEntryKey)}</Text>
              <TextInput
                style={styles.input}
                value={editEntryValue}
                onChangeText={setEditEntryValue}
                keyboardType="number-pad"
                placeholder="0"
                placeholderTextColor="#7a7a7a"
              />
              <Text style={styles.modalUnit}>{editUnitLabel}</Text>
              <Text style={styles.helperText}>{t("label.editHint")}</Text>
              <View style={styles.modalActions}>
                <Pressable
                  style={styles.secondaryButton}
                  onPress={() => {
                    setEditEntryKey(null);
                    setEditEntryValue("");
                  }}
                >
                  <Text style={styles.secondaryButtonText}>{t("label.cancel")}</Text>
                </Pressable>
                <Pressable style={styles.primaryButton} onPress={saveEditedEntry}>
                  <Text style={styles.primaryButtonText}>{t("label.save")}</Text>
                </Pressable>
              </View>
            </View>
          </View>
        ) : null}
      </SafeAreaView>
    );
  }

  if (selectedSport) {
    const isReps = selectedSport.type === "reps";
    const isWeightMode = isReps && selectedSport.weightExercise;
    const isSimpleReps = isReps && !selectedSport.weightExercise;
    const isIncrementalTimeMode = isIncrementalTimeSport(selectedSport);
    const resumeLabelRaw = t("label.resume");
    const startNewLabelRaw = t("label.startNew");
    const resumeLabel =
      resumeLabelRaw && resumeLabelRaw.trim()
        ? resumeLabelRaw
        : t("label.start");
    const startNewLabel =
      startNewLabelRaw && startNewLabelRaw.trim()
        ? startNewLabelRaw
        : t("label.start");
    const latestTimeEntry = recentTimeEntries[0] || null;
    const hasLastTimeEntry = !!latestTimeEntry?.ts;
    const canResumeLatestTimeEntry =
      hasLastTimeEntry &&
      Date.now() - latestTimeEntry.ts <= RESUME_WINDOW_MS &&
      !isIncrementalTimeMode;
    const timePrimaryActionLabel = canResumeLatestTimeEntry
      ? startNewLabel
      : t("label.start");
    const userFactor = difficultyLevelForSport(selectedSport); // Screen Time Faktor (userFactor)
    // Admin factor is displayed as "Fix Factor" in the UI.
    const adminFactor = isWeightMode
      ? ADMIN_FACTOR_WEIGHTED
      : isReps
      ? ADMIN_FACTOR_REPS
      : ADMIN_FACTOR_TIME;
    const formulaBaseLabel = isWeightMode
      ? `${t("label.weightUnit")} × ${repsShort}`
      : isReps
      ? repsShort
      : t("label.formulaTimeUnit");
    const combinedFactor = adminFactor * userFactor;
    const formulaShort = `${formulaBaseLabel} × ${formatFactorValue(
      adminFactor
    )} × ${formatFactorValue(userFactor)}`;
    const screenTimePerRepSeconds = isSimpleReps
      ? screenSecondsForEntry(selectedSport, { reps: 1 })
      : null;
    const screenTimePerMinuteSeconds =
      selectedSport.type === "time"
        ? screenSecondsForEntry(selectedSport, { seconds: 60 })
        : null;
    const formulaBadgeValue =
      screenTimePerRepSeconds != null
        ? t("label.rewardPerRepShort", { time: formatScreenTime(screenTimePerRepSeconds) })
        : screenTimePerMinuteSeconds != null
        ? t("label.rewardPerMinuteShort", { time: formatScreenTime(screenTimePerMinuteSeconds) })
        : `${formulaBaseLabel} × ${formatFactorValue(combinedFactor)}`;
    const manualTimeHoursValue = Math.max(
      0,
      Number.parseInt(manualTimeHours, 10) || 0
    );
    const manualTimeMinutesValue = Math.max(
      0,
      Number.parseInt(manualTimeMinutes, 10) || 0
    );
    const manualTimeSecondsValue = Math.max(
      0,
      Number.parseInt(manualTimeSeconds, 10) || 0
    );
    const manualTimeInputSeconds =
      manualTimeHoursValue * 3600 +
      manualTimeMinutesValue * 60 +
      manualTimeSecondsValue;
    const manualTimeKmValue = parsePositiveNumber(manualTimeKm);
    const manualTimePreviewSeconds =
      selectedSport.type === "time" && manualTimeInputSeconds > 0
        ? screenSecondsForEntry(selectedSport, {
            seconds: manualTimeInputSeconds,
            km: manualTimeKmValue,
          })
        : 0;
    const userFactorDeltaPercent = Math.round((userFactor - 1) * 100);
    const userFactorPercentText = `${userFactorDeltaPercent > 0 ? "+" : ""}${userFactorDeltaPercent}%`;
    const previewWeight = parsePositiveNumber(weightEntryWeight);
    const previewReps = parsePositiveInteger(weightEntryReps);
    const weightPreviewSeconds =
      isWeightMode && previewWeight > 0 && previewReps > 0
        ? screenSecondsForEntry(selectedSport, {
            reps: previewReps,
            weight: previewWeight,
          })
        : 0;
    const logWeightSet = () => {
      if (!isWeightMode) {
        return;
      }
      const weight = parsePositiveNumber(weightEntryWeight);
      const reps = parsePositiveInteger(weightEntryReps);
      if (weight <= 0 || reps <= 0) {
        return;
      }
      const entry = {
        ts: Date.now(),
        reps,
        weight,
      };
      const loggedEntry = addLogEntry(selectedSport, entry);
      const addedSeconds =
        loggedEntry?.screenSeconds ??
        screenSecondsForEntry(selectedSport, entry);
      updateDayStat(selectedSport.id, (dayStats) => ({
        ...dayStats,
        reps: dayStats.reps + reps,
        screenSeconds: (dayStats.screenSeconds || 0) + addedSeconds,
      }));
      setWeightEntryReps("");
    };
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.header}>
          <View style={styles.headerLeft}>
            <Pressable
              style={styles.backButton}
              ref={tutorialBackButtonRef}
              onPress={handleBackFromSport}
            >
              <Text style={styles.backText}>{t("label.back")}</Text>
            </Pressable>
            <View style={styles.headerTitleRow}>
              <Text style={styles.headerIcon}>{selectedSport.icon || DEFAULT_ICON}</Text>
              <Text
                style={styles.headerTitle}
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.75}
              >
                {getSportLabel(selectedSport)}
              </Text>
            </View>
          </View>
          <Pressable
            style={styles.iconButton}
            onPress={() => openSportModal(selectedSport)}
            accessibilityRole="button"
            accessibilityLabel={t("label.editSport")}
          >
            <ActionGlyph type="edit" color={COLORS.text} />
          </Pressable>
        </View>
        <KeyboardAvoidingView
          style={styles.flexGrow}
          behavior={isIos ? "padding" : "height"}
          keyboardVerticalOffset={isIos ? 80 : 0}
        >
          <ScrollView
            ref={sportDetailScrollRef}
            contentContainerStyle={styles.sportDetailScrollContent}
            keyboardShouldPersistTaps="handled"
            onLayout={(event) =>
              setSportDetailScrollHeight(event.nativeEvent.layout.height)
            }
            onContentSizeChange={(_, height) =>
              setSportDetailContentHeight(height)
            }
          >
            <View style={styles.detailTopRow}>
              <Pressable
                style={styles.editSportButton}
                onPress={() => setStatsSportId(selectedSport.id)}
              >
                <View style={styles.editSportButtonContent}>
                  <ActionGlyph type="stats" color={COLORS.text} />
                  <Text style={styles.editSportButtonText}>
                    {t("menu.stats")}
                  </Text>
                </View>
              </Pressable>
              {screenTimeFeaturesEnabled ? (
                <Pressable
                  style={styles.formulaBadge}
                  onPress={() => setIsFormulaModalOpen(true)}
                  accessibilityRole="button"
                  accessibilityLabel={t("label.formulaTitle")}
                >
                  <Text style={styles.formulaBadgeTitle}>
                    {t("label.formulaBadge")} ›
                  </Text>
                  <Text
                    style={styles.formulaBadgeValue}
                    numberOfLines={1}
                    adjustsFontSizeToFit
                    minimumFontScale={0.7}
                  >
                    {formulaBadgeValue}
                  </Text>
                </Pressable>
              ) : null}
            </View>
            {isSimpleReps ? (
              <View
                style={styles.trackingArea}
                ref={tutorialTrackingAreaRef}
              >
                <View style={styles.trackModeRow}>
                  {[
                    { id: "tap", label: t("label.inputModeTap") },
                    cameraCountingAvailable
                      ? { id: "camera", label: t("label.inputModeCamera") }
                      : null,
                    voiceCountingAvailable
                      ? { id: "voice", label: t("label.inputModeVoice") }
                      : null,
                    { id: "number", label: t("label.inputModeNumber") },
                  ]
                    .filter(Boolean)
                    .map((mode) => (
                      <Pressable
                        key={mode.id}
                        style={[
                          styles.trackModeChip,
                          repsInputMode === mode.id && styles.trackModeChipActive,
                        ]}
                        onPress={() => {
                          if (mode.id === "camera") {
                            setCameraCounterOpen(true);
                          }
                          if (mode.id === "voice" && !voiceEnabled) {
                            toggleVoice();
                          }
                          if (mode.id !== "voice" && voiceEnabled) {
                            toggleVoice();
                          }
                          setRepsInputMode(mode.id);
                        }}
                      >
                        <Text
                          style={[
                            styles.trackModeChipText,
                            repsInputMode === mode.id &&
                              styles.trackModeChipTextActive,
                          ]}
                        >
                          {mode.label}
                        </Text>
                      </Pressable>
                    ))}
                </View>
                {repsInputMode === "number" ? (
                  <View style={styles.manualEntryContainer}>
                    <TextInput
                      style={[styles.input, styles.manualRepsInput]}
                      ref={manualRepsInputRef}
                      value={manualRepsInput}
                      onChangeText={setManualRepsInput}
                      onFocus={() => scrollToInput(manualRepsInputRef)}
                      placeholder={t("label.manualRepsEntryPlaceholder")}
                      placeholderTextColor={COLORS.muted}
                      keyboardType="number-pad"
                    />
                    <Pressable
                      style={styles.bigPrimaryButton}
                      onPress={handleManualRepsLog}
                    >
                      <Text style={styles.bigPrimaryButtonText}>
                        {t("label.manualRepsEntryButton")}
                      </Text>
                    </Pressable>
                  </View>
                ) : (
                  <Pressable
                    style={styles.tapCounterArea}
                    onPress={incrementReps}
                    accessibilityRole="button"
                    accessibilityLabel={t("label.tapHint")}
                  >
                    <Text style={styles.tapCounterValue}>{pendingReps}</Text>
                    <Text style={styles.tapCounterHint}>
                      {repsInputMode === "voice"
                        ? voiceStatusText || t("label.voiceCountInstruction")
                        : repsInputMode === "camera"
                        ? t("label.cameraCountHint")
                        : t("label.tapHint")}
                    </Text>
                  </Pressable>
                )}
                <View style={styles.setInfoCard}>
                  <View>
                    <Text style={styles.setInfoLabel}>
                      {pendingReps > 0
                        ? t("label.setEarns")
                        : t("label.perRepEarns")}
                    </Text>
                    <Text style={styles.setInfoValue}>
                      +{" "}
                      {formatScreenTime(
                        screenSecondsForEntry(selectedSport, {
                          reps: Math.max(1, pendingReps),
                        })
                      )}
                    </Text>
                  </View>
                  <Text style={styles.setInfoMeta}>
                    {t("label.todayAlready", { count: workoutDisplayReps })}
                  </Text>
                </View>
                {pendingReps > 0 && repsInputMode !== "number" ? (
                  <View style={styles.setActionsRow}>
                    <Pressable
                      style={styles.setDiscardButton}
                      onPress={() =>
                        confirmAction(t("label.discardSetConfirm"), discardPendingReps)
                      }
                    >
                      <Text style={styles.setDiscardText}>
                        {t("label.discardSet")}
                      </Text>
                    </Pressable>
                    <Pressable
                      style={styles.setSaveButton}
                      onPress={commitPendingReps}
                    >
                      <Text style={styles.bigPrimaryButtonText}>
                        {t("label.saveSet")}
                      </Text>
                    </Pressable>
                  </View>
                ) : null}
                {cameraCountingAvailable ? (
                  <CameraRepCounter
                    visible={cameraCounterOpen}
                    onClose={() => {
                      setCameraCounterOpen(false);
                      setRepsInputMode("tap");
                    }}
                    onRep={incrementReps}
                    colors={COLORS}
                    labels={{
                      reps: t("label.reps"),
                      hint: t("label.cameraCountHint"),
                      done: t("label.cameraCountDone"),
                      close: t("label.cancel"),
                      permissionHint: t("label.cameraPermissionHint"),
                      grantPermission: t("label.cameraGrantPermission"),
                      noDevice: t("label.cameraNoDevice"),
                      searchingDevice: t("label.cameraSearchingDevice"),
                    }}
                  />
                ) : null}
              </View>
            ) : isWeightMode ? (
              <View style={styles.weightEntryArea} ref={tutorialTrackingAreaRef}>
                <View style={styles.weightTopCounter}>
                  <Text style={styles.counterValue}>
                    {formatWeightValue(todayWeightTotal)}
                  </Text>
                  <Text
                    style={[
                      styles.helperText,
                      styles.trackingHelperText,
                      styles.weightTopHelper,
                    ]}
                  >
                    {t("label.today")} {t("label.weightUnit")}
                  </Text>
                </View>
            {/*
            <View style={styles.weightSummaryRow}>
              <View style={styles.weightSummaryColumn}>
                <Text style={styles.weightSummaryLabel}>{t("label.weightLastSet")}</Text>
                <Text style={styles.weightSummaryValue}>
                  {lastWorkoutWeightEntry
                    ? `${formatWeightValue(lastWorkoutWeightEntry.weight)} × ${lastWorkoutWeightEntry.reps}`
                    : t("label.weightEntryPreview")}
                </Text>
              </View>
              <View style={styles.weightSummaryColumn}>
                <Text style={styles.weightSummaryLabel}>{t("label.weightWorkoutTotal")}</Text>
                <Text style={styles.weightSummaryValue}>
                  {weightWorkoutTotal > 0
                    ? `${formatWeightValue(weightWorkoutTotal)} ${t("label.weightUnit")}`
                    : "-"}
                </Text>
              </View>
            </View>
            */}
            <View style={styles.weightFieldsRow}>
              <View style={styles.weightField}>
                <Text style={styles.weightFieldLabel}>
                  {t("label.weightEntryWeight")}
                </Text>
                <TextInput
                  style={[styles.input, styles.weightFieldInput]}
                  ref={weightEntryWeightRef}
                  value={weightEntryWeight}
                  onChangeText={setWeightEntryWeight}
                  onFocus={() => scrollToInput(weightEntryWeightRef)}
                  placeholder="60"
                  keyboardType="decimal-pad"
                  placeholderTextColor="#7a7a7a"
                />
              </View>
              <View style={styles.weightField}>
                <Text style={styles.weightFieldLabel}>
                  {t("label.weightEntryReps")}
                </Text>
                <TextInput
                  style={[styles.input, styles.weightFieldInput]}
                  ref={weightEntryRepsRef}
                  value={weightEntryReps}
                  onChangeText={setWeightEntryReps}
                  onFocus={() => scrollToInput(weightEntryRepsRef)}
                  placeholder="10"
                  keyboardType="number-pad"
                  placeholderTextColor="#7a7a7a"
                />
              </View>
            </View>
            {screenTimeFeaturesEnabled ? (
              <View style={styles.weightPreviewRow}>
                <Text style={styles.weightPreviewText}>
                  {t("label.weightEntryPreview")}:
                </Text>
                <ScreenTimeBadge seconds={weightPreviewSeconds} />
              </View>
            ) : null}
            <Pressable
              style={[
                styles.detailAccentButton,
                styles.detailPrimaryButton,
                styles.fullWidthButton,
              ]}
              onPress={logWeightSet}
            >
              <Text
                style={[
                  styles.detailAccentButtonText,
                  styles.detailPrimaryButtonText,
                ]}
              >
                {t("label.weightEntryButton")}
              </Text>
            </Pressable>
              </View>
            ) : (
              <View style={styles.trackingArea} ref={tutorialTrackingAreaRef}>
                {running || hasLastTimeEntry ? (
                  <View
                    style={[
                      styles.timeSessionHighlight,
                      running
                        ? styles.timeSessionHighlightActive
                        : styles.timeSessionHighlightRecent,
                    ]}
                  >
                    <Text style={styles.timeSessionHighlightLabel}>
                      {running
                        ? t("label.runningSession")
                        : t("label.lastRunningSession")}
                    </Text>
                    <Text style={styles.timeSessionHighlightValue}>
                      {formatSeconds(
                        running
                          ? sessionSeconds
                          : Number(latestTimeEntry?.seconds || 0)
                      )}
                    </Text>
                    {!running && latestTimeEntry?.ts ? (
                      <Text style={styles.timeSessionHighlightMeta}>
                        {formatTime(latestTimeEntry.ts)}
                      </Text>
                    ) : null}
                    {canResumeLatestTimeEntry ? (
                      <Pressable
                        style={[
                          styles.secondaryButton,
                          styles.detailSecondaryButton,
                          styles.timeSessionResumeButton,
                        ]}
                        onPress={() => handleResumeStart(latestTimeEntry)}
                      >
                        <Text
                          style={[
                            styles.secondaryButtonText,
                            styles.detailSecondaryButtonText,
                          ]}
                        >
                          {resumeLabel}
                        </Text>
                      </Pressable>
                    ) : null}
                  </View>
                ) : null}
                <Text style={styles.counterValue}>
                  {formatSeconds(
                    todayStats.seconds +
                      sessionSeconds -
                      (resumeEntryRef.current?.seconds || 0)
                  )}
                </Text>
                <Text style={[styles.helperText, styles.trackingHelperText]}>
                  {t("label.today")}
                </Text>
                <View style={styles.timerRow}>
                  {!running ? (
                    <Pressable
                      style={[
                        styles.detailAccentButton,
                        styles.detailPrimaryButton,
                        styles.timePrimaryActionButton,
                      ]}
                      onPress={handleStart}
                    >
                      <Text
                        style={[
                          styles.detailAccentButtonText,
                          styles.detailPrimaryButtonText,
                        ]}
                      >
                        {timePrimaryActionLabel}
                      </Text>
                    </Pressable>
                  ) : (
                <Pressable
                  style={[
                    styles.detailDangerAccentButton,
                    styles.detailDangerButton,
                    styles.timePrimaryActionButton,
                  ]}
                  onPress={handleStop}
                >
                  <Text
                    style={[
                      styles.primaryButtonText,
                      styles.detailPrimaryButtonText,
                    ]}
                  >
                    {t("label.stop")}
                  </Text>
                    </Pressable>
                  )}
                </View>
                <Pressable
                  style={[
                    styles.secondaryButton,
                    styles.detailSecondaryButton,
                    styles.manualTimeOpenButton,
                  ]}
                  onPress={() => setIsManualTimeModalOpen(true)}
                >
                  <Text
                    style={[
                      styles.secondaryButtonText,
                      styles.detailSecondaryButtonText,
                    ]}
                  >
                    {t("label.manualTimeEntryTitle")}
                  </Text>
                </Pressable>
              </View>
            )}
            {renderManualTimeModal()}
            {screenTimeFeaturesEnabled &&
            !isSimpleReps &&
            (screenTimePerRepSeconds != null || screenTimePerMinuteSeconds != null) ? (
              <View style={styles.formulaRateRow}>
                {screenTimePerRepSeconds != null ? (
                  <View style={styles.formulaRateItem}>
                    <Text style={styles.formulaRateText}>
                      {t("label.screenRateReps")}:
                    </Text>
                    <ScreenTimeBadge seconds={screenTimePerRepSeconds} />
                  </View>
                ) : null}
                {screenTimePerMinuteSeconds != null ? (
                  <View style={styles.formulaRateItem}>
                    <Text style={styles.formulaRateText}>
                      {t("label.screenRateTime")}:
                    </Text>
                    <ScreenTimeBadge seconds={screenTimePerMinuteSeconds} />
                  </View>
                ) : null}
              </View>
            ) : null}
            {isWeightMode && recentWeightEntries.length > 0 ? (
              <View style={styles.weightHistoryCard}>
                <Text style={styles.sectionTitle}>{t("label.weightHistory")}</Text>
                <ScrollView
                  style={[
                    styles.weightHistoryScroll,
                    { maxHeight: Math.max(260, height * 0.45) },
                  ]}
                  nestedScrollEnabled
                  showsVerticalScrollIndicator
                >
                  {recentWeightEntryGroups.map((group, groupIndex) => {
                    const dayTrend = getDayTotalTrend(
                      recentWeightEntryGroups,
                      groupIndex,
                      "totalWeight"
                    );
                    const dayChange = getDayTotalChangeLabel(
                      recentWeightEntryGroups,
                      groupIndex,
                      "totalWeight"
                    );
                    return (
                    <View key={group.dayKey} style={styles.weightHistoryDayGroup}>
                      <View style={styles.weightHistoryDayHeader}>
                        <Text style={styles.weightHistoryDateLabel}>
                          {formatDateLabel(group.dayKey)}
                        </Text>
                        <Text
                          style={[
                            styles.weightHistoryDayTotal,
                            dayTrend === "up" && styles.weightHistoryDayTotalUp,
                            dayTrend === "down" && styles.weightHistoryDayTotalDown,
                          ]}
                        >
                          {t("label.dayTotal")}: {formatWeightValue(Math.round(group.totalWeight))}{" "}
                          {t("label.weightUnit")}
                          {dayChange}
                        </Text>
                      </View>
                      {group.entries.map((entry, index) => (
                        <View
                          key={entry.id || entry.ts}
                          style={[
                            styles.weightHistoryRow,
                            index === group.entries.length - 1 &&
                              styles.weightHistoryRowLast,
                          ]}
                        >
                          <Text style={styles.weightHistoryTime}>
                            {formatTime(entry.ts || Date.now())}
                          </Text>
                          <View style={styles.statRowActions}>
                            <View style={styles.weightHistorySetColumn}>
                              <Text style={styles.weightHistorySet}>
                                {formatWeightValue(entry.weight)}{" "}
                                {t("label.weightUnit")} × {entry.reps}{" "}
                                {repsShort}{" "}
                              <Text style={styles.weightHistorySetTotal}>
                                = {formatWeightValue(
                                  Math.round(
                                    (Number(entry.weight) || 0) *
                                      (Number(entry.reps) || 0)
                                  )
                                )}{" "}
                                {t("label.weightUnit")}
                              </Text>
                              </Text>
                              <ScreenTimeBadge seconds={entry.screenSeconds} />
                            </View>
                            <Pressable
                              style={styles.statMinusButton}
                              onPress={() =>
                                decrementLogGroup(selectedSport, entry.logDayKey, {
                                  startTs: entry.ts,
                                  endTs: entry.ts,
                                })
                              }
                            >
                              <Text style={styles.statMinusText}>-</Text>
                            </Pressable>
                            <Pressable
                              style={styles.statDeleteButton}
                              onPress={() =>
                                confirmAction(t("label.confirmDelete"), () =>
                                  deleteLogGroup(
                                    selectedSport.id,
                                    entry.logDayKey,
                                    { startTs: entry.ts, endTs: entry.ts },
                                    selectedSport.type
                                  )
                                )
                              }
                            >
                              <Text style={styles.statDeleteText}>
                                {t("label.delete")}
                              </Text>
                            </Pressable>
                          </View>
                        </View>
                      ))}
                    </View>
                    );
                  })}
                </ScrollView>
              </View>
            ) : null}
            {isSimpleReps && recentRepsEntries.length > 0 ? (
              <View style={styles.weightHistoryCard}>
                <Text style={styles.sectionTitle}>{t("label.repsHistory")}</Text>
                <ScrollView
                  style={[
                    styles.weightHistoryScroll,
                    { maxHeight: Math.max(260, height * 0.45) },
                  ]}
                  nestedScrollEnabled
                  showsVerticalScrollIndicator
                >
                  {recentRepsEntryGroups.map((group, groupIndex) => {
                    const dayTrend = getDayTotalTrend(
                      recentRepsEntryGroups,
                      groupIndex,
                      "totalReps"
                    );
                    const dayChange = getDayTotalChangeLabel(
                      recentRepsEntryGroups,
                      groupIndex,
                      "totalReps"
                    );
                    return (
                    <View key={group.dayKey} style={styles.weightHistoryDayGroup}>
                      <View style={styles.weightHistoryDayHeader}>
                        <Text style={styles.weightHistoryDateLabel}>
                          {formatDateLabel(group.dayKey)}
                        </Text>
                        <Text
                          style={[
                            styles.weightHistoryDayTotal,
                            dayTrend === "up" && styles.weightHistoryDayTotalUp,
                            dayTrend === "down" && styles.weightHistoryDayTotalDown,
                          ]}
                        >
                          {t("label.dayTotal")}: {group.totalReps} {repsShort}
                          {dayChange}
                        </Text>
                      </View>
                      {group.entries.map((entry, index) => (
                        <View
                          key={entry.id || entry.ts}
                          style={[
                            styles.weightHistoryRow,
                            index === group.entries.length - 1 &&
                              styles.weightHistoryRowLast,
                          ]}
                        >
                          <Text style={styles.weightHistoryTime}>
                            {formatTime(entry.ts || Date.now())}
                          </Text>
                          <View style={styles.statRowActions}>
                            <View style={styles.weightHistorySetColumn}>
                              <Text style={styles.weightHistorySet}>
                                {entry.reps} {repsShort}
                              </Text>
                              <ScreenTimeBadge seconds={entry.screenSeconds} />
                            </View>
                            <Pressable
                              style={styles.statMinusButton}
                              onPress={() =>
                                decrementLogGroup(selectedSport, entry.logDayKey, {
                                  startTs: entry.ts,
                                  endTs: entry.ts,
                                })
                              }
                            >
                              <Text style={styles.statMinusText}>-</Text>
                            </Pressable>
                            <Pressable
                              style={styles.statDeleteButton}
                              onPress={() =>
                                confirmAction(t("label.confirmDelete"), () =>
                                  deleteLogGroup(
                                    selectedSport.id,
                                    entry.logDayKey,
                                    { startTs: entry.ts, endTs: entry.ts },
                                    selectedSport.type
                                  )
                                )
                              }
                            >
                              <Text style={styles.statDeleteText}>
                                {t("label.delete")}
                              </Text>
                            </Pressable>
                          </View>
                        </View>
                      ))}
                    </View>
                    );
                  })}
                </ScrollView>
              </View>
            ) : null}
            {selectedSport.type === "time" && recentTimeEntries.length > 0 ? (
              <View style={styles.weightHistoryCard}>
                <Text style={styles.sectionTitle}>{t("label.timeHistory")}</Text>
                <ScrollView
                  style={[
                    styles.weightHistoryScroll,
                    { maxHeight: Math.max(260, height * 0.45) },
                  ]}
                  nestedScrollEnabled
                  showsVerticalScrollIndicator
                >
                  {recentTimeEntryGroups.map((group, groupIndex) => {
                    const dayTrend = getDayTotalTrend(
                      recentTimeEntryGroups,
                      groupIndex,
                      "totalSeconds"
                    );
                    const dayChange = getDayTotalChangeLabel(
                      recentTimeEntryGroups,
                      groupIndex,
                      "totalSeconds"
                    );
                    return (
                    <View key={group.dayKey} style={styles.weightHistoryDayGroup}>
                      <View style={styles.weightHistoryDayHeader}>
                        <Text style={styles.weightHistoryDateLabel}>
                          {formatDateLabel(group.dayKey)}
                        </Text>
                        <Text
                          style={[
                            styles.weightHistoryDayTotal,
                            dayTrend === "up" && styles.weightHistoryDayTotalUp,
                            dayTrend === "down" && styles.weightHistoryDayTotalDown,
                          ]}
                        >
                          {t("label.dayTotal")}: {formatSeconds(group.totalSeconds)}
                          {group.totalKm > 0
                            ? ` · ${formatDistanceValue(group.totalKm)} ${t("label.distanceKm")}`
                            : ""}
                          {dayChange}
                        </Text>
                      </View>
                      {group.entries.map((entry, index) => (
                        <View
                          key={entry.id || entry.ts}
                          style={[
                            styles.weightHistoryRow,
                            index === group.entries.length - 1 &&
                              styles.weightHistoryRowLast,
                          ]}
                        >
                          <Text style={styles.weightHistoryTime}>
                            {formatTime(entry.ts || Date.now())}
                          </Text>
                          <View style={styles.statRowActions}>
                            <View style={styles.weightHistorySetColumn}>
                              <Text style={styles.weightHistorySet}>
                                {formatSeconds(entry.seconds)}
                                {entry.km > 0
                                  ? ` · ${formatDistanceValue(entry.km)} ${t("label.distanceKm")}`
                                  : ""}
                              </Text>
                              <ScreenTimeBadge seconds={entry.screenSeconds} />
                            </View>
                            <Pressable
                              style={styles.statMinusButton}
                              onPress={() =>
                                decrementLogGroup(selectedSport, entry.logDayKey, {
                                  startTs: entry.ts,
                                  endTs: entry.ts,
                                })
                              }
                            >
                              <Text style={styles.statMinusText}>-</Text>
                            </Pressable>
                            <Pressable
                              style={styles.statDeleteButton}
                              onPress={() =>
                                confirmAction(t("label.confirmDelete"), () =>
                                  deleteLogGroup(
                                    selectedSport.id,
                                    entry.logDayKey,
                                    { startTs: entry.ts, endTs: entry.ts },
                                    selectedSport.type
                                  )
                                )
                              }
                            >
                              <Text style={styles.statDeleteText}>
                                {t("label.delete")}
                              </Text>
                            </Pressable>
                          </View>
                        </View>
                      ))}
                    </View>
                    );
                  })}
                </ScrollView>
              </View>
            ) : null}
            <View style={styles.sportDetailBottomSpacer} />
          </ScrollView>
        </KeyboardAvoidingView>
        {screenTimeFeaturesEnabled ? (
          <Modal
            visible={isFormulaModalOpen}
            animationType="slide"
            transparent
            onRequestClose={() => setIsFormulaModalOpen(false)}
          >
            <View style={styles.formulaModalOverlay}>
              <View style={styles.formulaModalCard}>
                <View style={styles.formulaModalHeader}>
                  <Text style={styles.sectionTitle}>
                    {t("label.formulaTitle")}
                  </Text>
                  <Pressable
                    style={styles.secondaryButton}
                    onPress={() => setIsFormulaModalOpen(false)}
                  >
                    <Text style={styles.secondaryButtonText}>
                      {t("label.close")}
                    </Text>
                  </Pressable>
                </View>
                <Text style={styles.formulaDetailText}>
                  {t("label.formulaIntro")}
                </Text>
                <Text style={styles.formulaEquation}>
                  {t("label.screenTime")}: {formulaShort}
                </Text>
                {screenTimePerRepSeconds != null ? (
                  <Text style={styles.formulaDetailText}>
                    {t("label.screenRateReps")}:{" "}
                    {formatScreenTime(screenTimePerRepSeconds)}
                  </Text>
                ) : null}
                {screenTimePerMinuteSeconds != null ? (
                  <Text style={styles.formulaDetailText}>
                    {t("label.screenRateTime")}:{" "}
                    {formatScreenTime(screenTimePerMinuteSeconds)}
                  </Text>
                ) : null}
                <View style={styles.formulaFactorsRow}>
                  <View style={styles.formulaFactorCard}>
                    <Text style={styles.formulaFactorLabel}>
                      {t("label.formulaAdminFactor")}
                    </Text>
                    <Text style={styles.formulaFactorValue}>
                      {formatFactorValue(adminFactor)}
                    </Text>
                  </View>
                  <View style={styles.formulaFactorCard}>
                    <Text style={styles.formulaFactorLabel}>
                      {t("label.formulaUserFactor")}
                    </Text>
                    <Text style={styles.formulaFactorValue}>
                      {formatFactorValue(userFactor)}
                    </Text>
                  </View>
                </View>
                <Text style={styles.formulaDetailText}>
                  {t("label.formulaAdminInfo")}
                </Text>
                <Text style={styles.formulaDetailText}>
                  {t("label.formulaUserEffect", {
                    percent: userFactorPercentText,
                  })}
                </Text>
                <Pressable
                  style={[styles.primaryButton, styles.fullWidthButton]}
                  onPress={() => {
                    setIsFormulaModalOpen(false);
                    openSportModal(selectedSport);
                  }}
                >
                  <Text style={styles.primaryButtonText}>
                    {t("label.formulaEditButton")}
                  </Text>
                </Pressable>
              </View>
            </View>
          </Modal>
        ) : null}
      </SafeAreaView>
    );
  }

  if (screenTimeFeaturesEnabled && isScreenTimeDetailsOpen) {
    const statusLabelMap = {
      full: t("label.remainingStatusFull"),
      partial: t("label.remainingStatusPartial"),
      empty: t("label.remainingStatusEmpty"),
    };
    return (
      <SafeAreaView style={styles.container}>
        <ScrollView
          ref={scrollViewRef}
          contentContainerStyle={styles.scrollContent}
        >
          <View style={styles.headerRow}>
            <View style={styles.workoutHeaderLeft}>
              <Pressable style={styles.backButton} onPress={openHome}>
                <Text style={styles.backText}>{t("label.back")}</Text>
              </Pressable>
              <View style={styles.headerTitleBlock}>
                <View style={styles.titleWrap}>
                  <Text style={styles.title}>{appTitle}</Text>
                  <View style={styles.titleDecoration} />
                </View>
                <Text style={styles.subtitle}>
                  {t("label.screenTimeDetailsTitle")}
                </Text>
              </View>
            </View>
            {renderTutorialHeaderButton()}
          </View>
          {renderMainNav("home")}
          <Text style={styles.sectionTitle}>{t("label.breakdownSummary")}</Text>
          <View style={styles.infoCard}>
            <View style={styles.detailRow}>
              <Text style={styles.detailLabel}>{t("label.screenTime")}</Text>
              <Text style={styles.detailValue}>
                {formatScreenTime(rollingEarnedSeconds)}
              </Text>
            </View>
            <View style={styles.detailRow}>
              <Text style={styles.detailLabel}>{t("label.used")}</Text>
              <Text style={styles.detailValue}>
                {formatScreenTime(rollingUsedSeconds24h)}
              </Text>
            </View>
            <View style={styles.detailRow}>
              <Text style={styles.detailLabel}>{t("label.remainingToday")}</Text>
              <Text style={styles.detailValue}>
                {formatScreenTime(remainingTodaySeconds)}
              </Text>
            </View>
            <View style={styles.detailRow}>
              <Text style={styles.detailLabel}>{t("label.carryover")}</Text>
              <Text style={styles.detailValue}>
                {formatScreenTime(usageState.carryoverSeconds || 0)}
              </Text>
            </View>
            <View style={styles.detailRow}>
              <Text style={styles.detailLabel}>{t("label.remainingTotal")}</Text>
              <Text style={[styles.detailValue, styles.detailValueStrong]}>
                {formatScreenTime(totalRemainingSeconds)}
              </Text>
            </View>
            <View style={styles.detailRow}>
              <Text style={styles.detailLabel}>{t("label.halvingCounter")}</Text>
              <Text style={styles.detailValue}>{halvingCounter}</Text>
            </View>
          </View>
          <Text style={styles.sectionTitle}>
            {t("label.screenTimeEntriesCurrent")}
          </Text>
          <View style={styles.infoCard}>
            {currentScreenTimeEntries.length === 0 ? (
              <Text style={styles.helperText}>
                {t("label.noScreenTimeEntriesCurrent")}
              </Text>
            ) : (
              currentScreenTimeEntries.map((entry) => (
                <View key={entry.key} style={styles.detailEntryRow}>
                  <View style={styles.detailEntryLeft}>
                    <Text style={styles.detailListIcon}>{entry.icon}</Text>
                    <View>
                      <Text style={styles.detailListLabel}>{entry.label}</Text>
                      <Text style={styles.detailEntryMeta}>
                        {formatDateLabel(entry.dayKey)} ·{" "}
                        {formatTime(entry.createdAt || Date.now())}
                      </Text>
                      {entry.reps > 0 ? (
                        <Text style={styles.detailEntryMeta}>
                          {t("label.reps")}: {entry.reps}
                        </Text>
                      ) : null}
                      {entry.weight > 0 ? (
                        <Text style={styles.detailEntryMeta}>
                          {t("label.weightEntryWeight")}:{" "}
                          {formatWeightValue(entry.weight)}
                        </Text>
                      ) : null}
                      {entry.seconds > 0 ? (
                        <Text style={styles.detailEntryMeta}>
                          {t("label.timeUnit")}: {formatSeconds(entry.seconds)}
                        </Text>
                      ) : null}
                      {entry.decayCount > 0 ? (
                        <Text style={styles.detailEntryMeta}>
                          {t("label.halvings")}: {entry.decayCount}
                        </Text>
                      ) : null}
                    </View>
                  </View>
                  <View style={styles.detailEntryRight}>
                    <Text style={styles.detailEntryValue}>
                      {formatScreenTime(entry.originalSeconds)}
                    </Text>
                    <Text style={styles.detailEntrySubValue}>
                      {t("label.screenTime")}
                    </Text>
                    <Text style={styles.detailEntrySubValue}>
                      {t("label.remaining")}:{" "}
                      {formatScreenTime(entry.remainingSeconds)}
                    </Text>
                  </View>
                </View>
              ))
            )}
          </View>
          <Text style={styles.sectionTitle}>
            {t("label.screenTimeEntriesCarryover")}
          </Text>
          <View style={styles.infoCard}>
            <View style={styles.detailRow}>
              <Text style={styles.detailLabel}>{t("label.carryover")}</Text>
              <Text style={styles.detailValue}>
                {formatScreenTime(carryoverEntriesTotalSeconds)}
              </Text>
            </View>
            <Text style={styles.helperText}>
              {t("label.carryoverEntriesHint")}
            </Text>
            {carryoverScreenTimeEntries.length === 0 ? (
              <Text style={styles.helperText}>
                {t("label.noScreenTimeEntriesCarryover")}
              </Text>
            ) : (
              carryoverScreenTimeEntries.map((entry) => (
                <View key={entry.key} style={styles.detailEntryRow}>
                  <View style={styles.detailEntryLeft}>
                    <Text style={styles.detailListIcon}>{entry.icon}</Text>
                    <View>
                      <Text style={styles.detailListLabel}>{entry.label}</Text>
                      <Text style={styles.detailEntryMeta}>
                        {formatDateLabel(entry.dayKey)} ·{" "}
                        {formatTime(entry.createdAt || Date.now())}
                      </Text>
                      {entry.reps > 0 ? (
                        <Text style={styles.detailEntryMeta}>
                          {t("label.reps")}: {entry.reps}
                        </Text>
                      ) : null}
                      {entry.weight > 0 ? (
                        <Text style={styles.detailEntryMeta}>
                          {t("label.weightEntryWeight")}:{" "}
                          {formatWeightValue(entry.weight)}
                        </Text>
                      ) : null}
                      {entry.seconds > 0 ? (
                        <Text style={styles.detailEntryMeta}>
                          {t("label.timeUnit")}: {formatSeconds(entry.seconds)}
                        </Text>
                      ) : null}
                      {entry.decayCount > 0 ? (
                        <Text style={styles.detailEntryMeta}>
                          {t("label.halvings")}: {entry.decayCount}
                        </Text>
                      ) : null}
                    </View>
                  </View>
                  <View style={styles.detailEntryRight}>
                    <Text style={styles.detailEntryValue}>
                      {formatScreenTime(entry.originalSeconds)}
                    </Text>
                    <Text style={styles.detailEntrySubValue}>
                      {t("label.screenTime")}
                    </Text>
                    <Text style={styles.detailEntrySubValue}>
                      {t("label.remaining")}:{" "}
                      {formatScreenTime(entry.remainingSeconds)}
                    </Text>
                  </View>
                </View>
              ))
            )}
          </View>
          <Text style={styles.sectionTitle}>{t("label.earnedBySport")}</Text>
          <View style={styles.infoCard}>
            {earnedBySportList.length === 0 ? (
              <Text style={styles.helperText}>
                {t("label.noEarnedBySport")}
              </Text>
            ) : (
              earnedBySportList.map((entry) => (
                <View key={entry.sportId} style={styles.detailListItem}>
                  <View style={styles.detailListLeft}>
                    <Text style={styles.detailListIcon}>{entry.icon}</Text>
                    <Text style={styles.detailListLabel}>{entry.label}</Text>
                  </View>
                  <Text style={styles.detailListValue}>
                    {formatScreenTime(entry.totalSeconds)}
                  </Text>
                </View>
              ))
            )}
          </View>
          <Text style={styles.sectionTitle}>
            {t("label.remainingBySport")}
          </Text>
          <View style={styles.infoCard}>
            {remainingSportStatuses.length === 0 ? (
              <Text style={styles.helperText}>
                {t("label.noRemainingBySport")}
              </Text>
            ) : (
              remainingSportStatuses.map((entry) => (
                <View key={entry.sportId} style={styles.detailListItem}>
                  <View style={styles.detailListLeft}>
                    <Text style={styles.detailListIcon}>{entry.icon}</Text>
                    <View>
                      <Text style={styles.detailListLabel}>{entry.label}</Text>
                      <View
                        style={[
                          styles.detailListStatusBadge,
                          entry.status === "full" && styles.detailListStatusFull,
                          entry.status === "partial" &&
                            styles.detailListStatusPartial,
                          entry.status === "empty" && styles.detailListStatusEmpty,
                        ]}
                      >
                        <Text style={styles.detailListStatusText}>
                          {statusLabelMap[entry.status]}
                        </Text>
                      </View>
                      {entry.status === "partial" ? (
                        <Text style={styles.detailListMeta}>
                          {t("label.screenTime")}:{" "}
                          {formatScreenTime(entry.originalSeconds)} ·{" "}
                          {t("label.used")}: {formatScreenTime(entry.usedSeconds)} ·{" "}
                          {t("label.remaining")}:{" "}
                          {formatScreenTime(entry.remainingSeconds)}
                        </Text>
                      ) : null}
                    </View>
                  </View>
                  <Text style={styles.detailListValue}>
                    {formatScreenTime(entry.remainingSeconds)}
                  </Text>
                </View>
              ))
            )}
          </View>
          {/* iOS does not report per-app usage */}
          {isAndroid ? (
            <>
            <Text style={styles.sectionTitle}>{t("label.usageBreakdown")}</Text>
            <View style={styles.infoCard}>
              <View style={styles.detailRow}>
                <Text style={styles.detailLabel}>{t("label.used")}</Text>
                <Text style={styles.detailValue}>
                  {formatScreenTime(rollingUsedSeconds24h)}
                </Text>
              </View>
              {usageByAppList.length === 0 ? (
                <Text style={styles.helperText}>{t("label.noUsageData")}</Text>
              ) : (
                usageByAppList.map((entry) => (
                  <View key={entry.key} style={styles.detailListItem}>
                    <Text style={styles.detailListLabel}>{entry.label}</Text>
                    <Text style={styles.detailListValue}>
                      {formatScreenTime(entry.seconds)}
                    </Text>
                  </View>
                ))
              )}
            </View>
            </>
          ) : null}
        </ScrollView>
      </SafeAreaView>
    );
  }

  /*
  if (isWorkoutOpen) {
    const recentWorkouts = [...workoutHistory].sort(
      (a, b) => (b.startTs || 0) - (a.startTs || 0)
    );
    const workoutDetail = workoutHistory.find(
      (entry) => entry.id === workoutDetailId
    );
    return (
      <SafeAreaView style={styles.container}>
        <ScrollView
          ref={scrollViewRef}
          contentContainerStyle={styles.scrollContent}
        >
          <View style={styles.headerRow}>
            <View style={styles.workoutHeaderLeft}>
              <Pressable style={styles.backButton} onPress={openHome}>
                <Text style={styles.backText}>{t("label.back")}</Text>
              </Pressable>
              <View style={styles.headerTitleBlock}>
                <View style={styles.titleWrap}>
                  <Text style={styles.title}>{appTitle}</Text>
                  <View style={styles.titleDecoration} />
                </View>
                <Text style={styles.subtitle}>{t("menu.workout")}</Text>
              </View>
            </View>
            {renderTutorialHeaderButton()}
          </View>
          {renderMainNav("home")}
          {renderWorkoutBanner()}
          <View
            style={[styles.infoCard, styles.workoutTimerCard]}
            ref={tutorialWorkoutTimerRef}
          >
            <View style={styles.workoutTimerContent}>
              <Text
                style={[styles.sectionTitle, styles.workoutTimerTitle]}
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.75}
              >
                {t("label.workoutTimer")}
              </Text>
              <Text style={styles.workoutTimerValue}>
                {formatSeconds(workoutSeconds)}
              </Text>
            </View>
            <Pressable
              style={[
                workoutRunning ? styles.dangerButton : styles.primaryButton,
                styles.workoutTimerButton,
              ]}
              onPress={workoutRunning ? handleWorkoutStop : handleWorkoutStart}
            >
              <Text style={styles.primaryButtonText}>
                {workoutRunning
                  ? t("label.endWorkout")
                  : t("label.startWorkout")}
              </Text>
            </Pressable>
          </View>
          <Text style={styles.sectionTitle}>{t("label.workoutExercises")}</Text>
          <View style={styles.workoutList}>
            {activeSports.length === 0 ? (
              <Text style={styles.helperText}>{t("label.noSports")}</Text>
            ) : (
            activeSports.map((sport) => {
              const workoutCount = getWorkoutExerciseCount(sport.id);
              return (
                <Pressable
                  key={sport.id}
                  style={[
                    styles.workoutListItem,
                    !workoutRunning && styles.workoutListItemDisabled,
                  ]}
                  onPress={() => handleWorkoutExercisePress(sport)}
                >
                  <Text style={styles.workoutListItemMain}>
                    {sport.icon || DEFAULT_ICON} {getSportLabel(sport)}
                  </Text>
                  <Text style={styles.workoutListItemMeta}>
                    {sport.type === "reps"
                        ? `${workoutCount} ${repsShort}`
                        : formatSeconds(0)}
                  </Text>
                </Pressable>
              );
            })
            )}
          </View>
          <Text style={styles.sectionTitle}>{t("label.workoutHistory")}</Text>
          {recentWorkouts.length === 0 ? (
            <Text style={styles.helperText}>{t("label.noEntries")}</Text>
          ) : (
            <View style={styles.workoutHistoryList}>
              {recentWorkouts.map((session) => (
                <View key={session.id} style={styles.workoutHistoryListItem}>
                  <View style={styles.workoutHistoryRowWrapper}>
                    <Pressable
                      style={({ pressed }) => [
                        styles.workoutHistoryRow,
                        pressed && styles.workoutHistoryRowPressed,
                      ]}
                      onPress={() => openWorkoutDetail(session.id)}
                    >
                      <View style={styles.workoutHistoryRowMain}>
                        <View>
                          <Text style={styles.workoutHistoryRowTitle}>
                            {formatDateLabel(
                              dateKeyFromDate(
                                new Date(session.startTs || Date.now())
                              )
                            )}
                          </Text>
                          <Text style={styles.workoutHistoryRowMeta}>
                            {formatTime(session.startTs || Date.now())} ·{" "}
                            {formatSeconds(session.duration || 0)}
                          </Text>
                        </View>
                        <Text style={styles.workoutHistoryRowArrow}>›</Text>
                      </View>
                    </Pressable>
                    <Pressable
                      style={styles.workoutHistoryDelete}
                      onPress={() =>
                        confirmAction(t("label.confirmDelete"), () =>
                          deleteWorkout(session.id)
                        )
                      }
                    >
                      <Text style={styles.iconActionText}>🗑</Text>
                    </Pressable>
                  </View>
                  <Text style={styles.workoutHistoryRowStats}>
                    {t("label.screenTime")}:{" "}
                    {formatScreenTime(session.screenSeconds || 0)}
                  </Text>
                  {isWorkoutRecent(session) ? (
                    <Pressable
                      style={[
                        styles.workoutHistoryContinueButton,
                        workoutRunning &&
                          styles.workoutHistoryContinueButtonDisabled,
                      ]}
                      onPress={() => handleContinueWorkout(session)}
                      disabled={workoutRunning}
                    >
                      <Text style={styles.workoutHistoryContinueButtonText}>
                        {t("label.continueWorkout")}
                      </Text>
                    </Pressable>
                  ) : null}
                </View>
              ))}
            </View>
          )}
          <Modal
            visible={isWorkoutDetailOpen && Boolean(workoutDetail)}
            animationType="slide"
            transparent
            onRequestClose={closeWorkoutDetail}
          >
            <View style={styles.workoutDetailModalOverlay}>
              <View style={styles.workoutDetailModalCard}>
                <View style={styles.workoutDetailModalHeader}>
                  <Text style={styles.sectionTitle}>
                    {t("label.workoutDetail")}
                  </Text>
                  <Pressable
                    style={styles.secondaryButton}
                    onPress={closeWorkoutDetail}
                  >
                    <Text style={styles.secondaryButtonText}>
                      {t("label.close")}
                    </Text>
                  </Pressable>
                </View>
                <Text style={styles.workoutDetailText}>
                  {formatTime(workoutDetail?.startTs || Date.now())} ·{" "}
                  {t("label.workoutDuration")}:{" "}
                  {formatSeconds(workoutDetail?.duration || 0)}
                </Text>
                <Text style={styles.workoutDetailText}>
                  {t("label.screenTime")}:{" "}
                  {formatScreenTime(workoutDetail?.screenSeconds || 0)}
                </Text>
                {(workoutDetail?.exercises || []).length === 0 ? (
                  <Text style={styles.helperText}>{t("label.noEntries")}</Text>
                ) : (
                  (workoutDetail?.exercises || []).map((entry) => {
                    const sport = sports.find((item) => item.id === entry.sportId);
                    return (
                      <View key={entry.sportId} style={styles.workoutDetailRow}>
                        <Text style={styles.workoutDetailLabel}>
                          {sport?.icon || DEFAULT_ICON}{" "}
                          {sport ? getSportLabel(sport) : entry.sportId}
                        </Text>
                        <Text style={styles.workoutDetailValue}>
                          {entry.count}x
                        </Text>
                      </View>
                    );
                  })
                )}
              </View>
            </View>
          </Modal>
        </ScrollView>
      </SafeAreaView>
    );
  }
  */

  if (isAppsSettingsOpen) {
    if (!appsInitialLoadComplete) {
      return (
        <SafeAreaView style={styles.container}>
          {renderAppListHeader()}
          <View style={styles.appsInitialLoader}>
            <ActivityIndicator size="large" color={COLORS.accent} />
            <Text style={styles.appsInitialLoaderText}>
              {t("label.loadApps")}
            </Text>
          </View>
        </SafeAreaView>
      );
    }
    return (
      <SafeAreaView style={styles.container}>
        {renderAppListHeader()}
        <FlatList
          ref={(node) => {
            scrollViewRef.current = node;
            tutorialAppsScreenRef.current = node;
          }}
          contentContainerStyle={styles.scrollContent}
          data={sortedApps}
          keyExtractor={(app) => app.packageName}
          renderItem={renderAppRowItem}
          ListEmptyComponent={renderAppListEmpty}
          extraData={grayscaleRestrictedApps}
          keyboardShouldPersistTaps="handled"
          initialNumToRender={12}
          windowSize={6}
        />
        {appsLoading ? (
          <View style={styles.appsLoadingOverlay} pointerEvents="none">
            <ActivityIndicator size="large" color={COLORS.accent} />
            <Text style={styles.appsLoadingOverlayText}>
              {t("label.loadApps")}
            </Text>
          </View>
        ) : null}
      </SafeAreaView>
    );
  }

  if (isSettingsOpen) {
    return (
      <SafeAreaView style={styles.container}>
        <ScrollView
          ref={scrollViewRef}
          contentContainerStyle={styles.scrollContent}
        >
          <View style={styles.headerRow}>
            <View style={styles.headerTitleBlock}>
              <View style={styles.titleWrap}>
                <Text style={styles.title}>{appTitle}</Text>
                <View style={styles.titleDecoration} />
              </View>
              <Text style={styles.subtitle}>{t("menu.settings")}</Text>
            </View>
            {renderTutorialHeaderButton()}
          </View>
          {renderMainNav("settings")}
          <Pressable
            style={[styles.feedbackButton, styles.feedbackButtonBelowNav]}
            onPress={openFeedbackEmail}
          >
            <Text style={styles.feedbackButtonText}>
              {t("label.sendFeedback")}
            </Text>
          </Pressable>
          <Text style={styles.settingsSectionTitle}>{t("menu.language")}</Text>
            <View style={styles.infoCard} ref={tutorialSettingsCardRef}>
              <View style={styles.languageWrap}>
                {showLanguageMenu ? (
                  <View style={styles.languageMenu}>
                  <Text style={styles.languageTitle}>{t("menu.language")}</Text>
                  {["de", "en", "es", "fr"].map((code) => {
                    const isActive = code === language;
                    return (
                      <Pressable
                        key={code}
                        style={[
                          styles.languageOption,
                          isActive && styles.languageOptionActive,
                        ]}
                        onPress={() => setAppLanguage(code)}
                      >
                        <Text
                          style={[
                            styles.languageOptionText,
                            isActive && styles.languageOptionTextActive,
                          ]}
                        >
                          {t(`language.${code}`)}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              ) : null}
              <Pressable
                style={styles.languageButton}
                onPress={() => setShowLanguageMenu((prev) => !prev)}
              >
                <Text style={styles.languageButtonText}>
                  {t("label.changeLanguage")}
                </Text>
              </Pressable>
            </View>
          </View>
          {isAndroid || iosScreenTimeEnabled ? (
            <>
              <View style={styles.settingsDivider} />
              <Text style={styles.settingsSectionTitle}>{t("label.apps")}</Text>
              <View style={styles.infoCard}>
                <Pressable
                  ref={tutorialAppsButtonRef}
                  style={styles.secondaryButton}
                  onPress={openAppsSettings}
                >
                  <Text style={styles.secondaryButtonText}>
                    {t("label.openApps")}
                  </Text>
                </Pressable>
                {isAndroid ? (
                  <>
                    <View style={styles.settingsSwitchRow}>
                      <Text style={styles.settingsSwitchLabel}>
                        {t("label.grayscaleRestrictedApps")}
                      </Text>
                      <Switch
                        value={!!settings.grayscaleRestrictedApps}
                        onValueChange={toggleGrayscaleRestrictedApps}
                        trackColor={{
                          true: "rgba(245, 158, 11, 0.4)",
                          false: "rgba(148, 163, 184, 0.2)",
                        }}
                        thumbColor={
                          settings.grayscaleRestrictedApps ? COLORS.ember : "#f4f3f4"
                        }
                      />
                    </View>
                    <Text style={styles.helperText}>
                      {t("label.grayscaleRestrictedAppsHint")}
                    </Text>
                  </>
                ) : null}
              </View>
            </>
          ) : null}
          {isAndroid ? (
            <>
            <View style={styles.settingsDivider} />
            <Text style={styles.settingsSectionTitle}>
              {t("label.widgets")}
            </Text>
            <View style={styles.infoCard}>
              <Text style={styles.helperText}>{t("label.widgetOverall")}</Text>
              <Pressable
                style={[styles.secondaryButton, styles.widgetButton]}
                onPress={() =>
                  requestWidgetPin("overall", t("label.todayScreenTime"))
                }
              >
                <View style={styles.widgetButtonContent}>
                  <WidgetGlyph color={COLORS.text} />
                  <Text
                    style={[styles.secondaryButtonText, styles.widgetButtonText]}
                  >
                    {t("label.widgetOverall")}
                  </Text>
                </View>
              </Pressable>
            </View>
            </>
          ) : null}
          {screenTimeFeaturesEnabled && InstaControl?.setDailyFreeMinutes ? (
            <>
              <View style={styles.settingsDivider} />
              <Text style={styles.settingsSectionTitle}>
                {t("label.dailyFreeTitle")}
              </Text>
              <View style={styles.infoCard}>
                <Text style={styles.helperText}>
                  {t("label.dailyFreeSubtitle", { minutes: dailyFreeMinutes })}
                </Text>
                <Pressable
                  style={styles.secondaryButton}
                  onPress={openDailyFreeSettings}
                >
                  <Text style={styles.secondaryButtonText}>
                    {t("label.sickModeLimitAction")}
                  </Text>
                </Pressable>
              </View>
            </>
          ) : null}
          {isAndroid ? (
            <>
              <View style={styles.settingsDivider} />
              <Text style={styles.settingsSectionTitle}>
                {t("label.creditSettingsTitle")}
              </Text>
              <View style={styles.infoCard}>
                <View style={styles.settingsSwitchRow}>
                  <Text style={styles.settingsSwitchLabel}>
                    {t("label.creditEnabled")}
                  </Text>
                  <Switch
                    value={creditSettings.enabled}
                    onValueChange={(value) =>
                      updateCreditSettings({ creditEnabled: value })
                    }
                    trackColor={{
                      true: "rgba(245, 158, 11, 0.4)",
                      false: "rgba(148, 163, 184, 0.2)",
                    }}
                    thumbColor={creditSettings.enabled ? COLORS.ember : "#f4f3f4"}
                  />
                </View>
                {creditSettings.enabled ? (
                  <>
                    <View style={styles.creditSettingRow}>
                      <Text style={styles.settingsSwitchLabel}>
                        {t("label.creditMinutesPerCredit")}
                      </Text>
                      {renderStepper(
                        `${creditSettings.minutes} min`,
                        () =>
                          updateCreditSettings({
                            creditMinutes: CREDIT_MINUTES_OPTIONS[CREDIT_MINUTES_OPTIONS.indexOf(creditSettings.minutes) - 1],
                          }),
                        () =>
                          updateCreditSettings({
                            creditMinutes: CREDIT_MINUTES_OPTIONS[CREDIT_MINUTES_OPTIONS.indexOf(creditSettings.minutes) + 1],
                          }),
                        CREDIT_MINUTES_OPTIONS.indexOf(creditSettings.minutes) > 0,
                        CREDIT_MINUTES_OPTIONS.indexOf(creditSettings.minutes) < CREDIT_MINUTES_OPTIONS.length - 1
                      )}
                    </View>
                    <View style={styles.creditSettingRow}>
                      <Text style={styles.settingsSwitchLabel}>
                        {t("label.creditMaxPerDay")}
                      </Text>
                      {renderStepper(
                        `${creditSettings.maxPerDay}×`,
                        () =>
                          updateCreditSettings({
                            creditMaxPerDay: creditSettings.maxPerDay - 1,
                          }),
                        () =>
                          updateCreditSettings({
                            creditMaxPerDay: creditSettings.maxPerDay + 1,
                          }),
                        creditSettings.maxPerDay > 1,
                        creditSettings.maxPerDay < CREDIT_MAX_PER_DAY_MAX
                      )}
                    </View>
                  </>
                ) : null}
                <Text style={styles.helperText}>
                  {t("label.creditUsageSummary", {
                    count: creditStats.creditCount,
                    minutes: Math.round(creditStats.creditSeconds / 60),
                  })}
                </Text>
                <Text style={[styles.settingsSwitchLabel, styles.creditGoalTitle]}>
                  {t("label.creditGoalTitle")}
                </Text>
                {CREDIT_GOALS.map((goal) => {
                  const active = creditSettings.goal === goal;
                  return (
                    <Pressable
                      key={goal}
                      style={[styles.creditGoalOption, active && styles.creditGoalOptionActive]}
                      onPress={() => updateCreditSettings({ creditGoal: goal })}
                    >
                      <Text
                        style={[
                          styles.creditGoalOptionTitle,
                          active && styles.creditGoalOptionTitleActive,
                        ]}
                      >
                        {active ? "\u25CF " : "\u25CB "}
                        {t(`label.creditGoal_${goal}`)}
                      </Text>
                      <Text style={styles.creditGoalOptionText}>
                        {t(`label.creditGoal_${goal}_hint`)}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </>
          ) : null}
          {screenTimeFeaturesEnabled ? (
            <>
              <View style={styles.settingsDivider} />
              <Text style={styles.settingsSectionTitle}>
                {t("label.setTargetTitle")}
              </Text>
              <View style={styles.infoCard}>
                <Text style={styles.helperText}>
                  {setScreenReference.count >= SET_FACTOR_MIN_REFERENCE_SETS
                    ? t("label.setTargetAverage", {
                        average: formatScreenTime(setScreenReference.average),
                        count: setScreenReference.count,
                      })
                    : t("label.setTargetAverageMissing", {
                        target: formatScreenTime(SET_FACTOR_DEFAULT_TARGET_SECONDS),
                      })}
                </Text>
                <Text style={styles.helperText}>
                  {Number(settings.setTargetSeconds) > 0
                    ? t("label.setTargetCustom", {
                        target: formatScreenTime(settings.setTargetSeconds),
                      })
                    : t("label.setTargetAuto")}
                </Text>
                <Pressable
                  style={styles.secondaryButton}
                  onPress={openSetTargetSettings}
                >
                  <Text style={styles.secondaryButtonText}>
                    {t("label.setTargetAction")}
                  </Text>
                </Pressable>
              </View>
            </>
          ) : null}
          {screenTimeFeaturesEnabled && isAndroid ? (
            <>
              <View style={styles.settingsDivider} />
              <Text style={styles.settingsSectionTitle}>
                {t("label.prefaceSettings")}
              </Text>
              <View style={styles.infoCard}>
                <Text style={styles.helperText}>
                  {t("label.prefaceDelay")}: {settings.prefaceDelaySeconds} s
                </Text>
                <Pressable
                  style={styles.secondaryButton}
                  onPress={openPrefaceSettings}
                >
                  <Text style={styles.secondaryButtonText}>
                    {t("label.prefaceSettings")}
                  </Text>
                </Pressable>
              </View>
              <View style={styles.settingsDivider} />
              <Text style={styles.settingsSectionTitle}>
                {t("label.sickModeSection")}
              </Text>
              <View style={styles.infoCard}>
                <Text style={styles.helperText}>
                  {t("label.sickModeLimitSubtitle", {
                    minutes:
                      Number.isFinite(settings.sickModeDailyMinutes) &&
                      settings.sickModeDailyMinutes > 0
                        ? settings.sickModeDailyMinutes
                        : DEFAULT_SETTINGS.sickModeDailyMinutes,
                  })}
                </Text>
                <Pressable
                  style={styles.secondaryButton}
                  onPress={openSickLimitSettings}
                >
                  <Text style={styles.secondaryButtonText}>
                    {t("label.sickModeLimitAction")}
                  </Text>
                </Pressable>
              </View>
            </>
          ) : null}
          <View style={styles.settingsDivider} />
          <Text style={styles.settingsSectionTitle}>
            {t("label.notificationsTitle")}
          </Text>
          <View style={styles.infoCard}>
            <Text style={styles.helperText}>
              {t("label.notificationsReason")}
            </Text>
            <Text style={styles.helperText}>
              {t("label.status")}: {notificationStatusText}
            </Text>
            {showNotificationAction ? (
                <Pressable
                  style={styles.secondaryButton}
                  onPress={openNotificationSettings}
                >
                  <Text style={styles.secondaryButtonText}>
                    {t("label.notificationsButton")}
                  </Text>
                </Pressable>
              ) : null}
          </View>
          <View style={styles.settingsDivider} />
          <Text style={styles.settingsSectionTitle}>
            {t("label.permissions")}
          </Text>
          <View style={styles.infoCard}>
            {isAndroid ? (
              <>
                <Text style={styles.helperText}>
                  {t("label.accessibilityTitle")}:{" "}
                  {accessibilityMissing
                    ? t("label.accessibilityMissing")
                    : t("label.accessibilityActive")}
                </Text>
                <Text style={styles.helperText}>
                  {t("label.usageAccessTitle")}:{" "}
                  {usageAccessMissing
                    ? t("label.usageAccessMissing")
                    : t("label.usageAccessActive")}
                </Text>
                <Text style={styles.helperText}>
                  {t("label.batteryOptimizationTitle")}:{" "}
                  {batteryOptimizationMissing
                    ? t("label.batteryOptimizationMissing")
                    : t("label.batteryOptimizationActive")}
                </Text>
                {serviceHealth && (serviceHealth.bound || serviceIssue) ? (
                  <Text style={styles.helperText}>
                    {t("label.serviceStatusTitle")}:{" "}
                    {serviceIssue
                      ? t(SERVICE_ISSUE_TEXT_KEYS[serviceIssue])
                      : t("label.serviceStatusOk")}
                  </Text>
                ) : null}
                {accessibilityMissing ? (
                  <Pressable
                    ref={tutorialAccessibilityPermissionRef}
                    style={styles.permissionActionButton}
                    onPress={requestAccessibilityAccess}
                  >
                    <Text style={styles.permissionActionButtonText}>
                      {t("label.accessibilityDisclosureConfirm")}
                    </Text>
                  </Pressable>
                ) : null}
                {usageAccessMissing ? (
                  <Pressable
                    ref={tutorialUsagePermissionRef}
                    style={styles.permissionActionButton}
                    onPress={openUsageAccessSettings}
                  >
                    <Text style={styles.permissionActionButtonText}>
                      {t("label.openUsageAccess")}
                    </Text>
                  </Pressable>
                ) : null}
                {batteryOptimizationMissing ? (
                  <Pressable
                    style={styles.permissionActionButton}
                    onPress={openBatteryOptimizationSettings}
                  >
                    <Text style={styles.permissionActionButtonText}>
                      {t("label.openBatteryOptimization")}
                    </Text>
                  </Pressable>
                ) : null}
                <Text style={styles.helperText}>
                  {t("label.batteryOptimizationHint")}
                </Text>
              </>
            ) : (
              <>
                <Text style={styles.helperText}>
                  {t("label.notificationsTitle")}: {notificationStatusText}
                </Text>
                {showNotificationAction ? (
                  <Pressable
                    style={styles.secondaryButton}
                    onPress={openNotificationSettings}
                  >
                    <Text style={styles.secondaryButtonText}>
                      {t("label.notificationsButton")}
                    </Text>
                  </Pressable>
                ) : null}
              </>
            )}
          </View>
            <View style={styles.settingsDivider} />
          <Text style={styles.settingsSectionTitle}>
            {t("label.sectionData")}
          </Text>
          <View style={styles.infoCard}>
            <Text style={styles.helperText}>{t("label.resetDataHint")}</Text>
            <Pressable
              style={styles.resetDataButton}
              onPress={() =>
                confirmAction(t("label.confirmResetData"), resetAllData)
              }
            >
              <Text style={styles.deleteAllText}>{t("label.resetData")}</Text>
            </Pressable>
          </View>
          {screenTimeFeaturesEnabled ? (
            <>
              <View style={styles.settingsDivider} />
              <Text style={styles.settingsSectionTitle}>
                {t("label.statusOverview")}
              </Text>
              <View style={styles.infoCard}>
                <Text style={styles.cardTitle}>{t("label.availableToday")}</Text>
                <Text style={styles.cardValue}>
                  {Math.floor(remainingTodaySeconds / 60)} min
                </Text>
                <Text style={styles.cardMeta}>
                  {t("label.used")}: {Math.floor(rollingUsedSeconds24h / 60)} min
                </Text>
              </View>
            </>
          ) : null}
          <View style={styles.settingsDivider} />
          <Text style={styles.settingsSectionTitle}>
            {t("label.experimentalFeaturesTitle")}
          </Text>
          <View style={styles.infoCard}>
            <Text style={styles.warningText}>
              {t("label.experimentalFeaturesWarning")}
            </Text>
            <View style={styles.settingsSwitchRow}>
              <Text style={styles.settingsSwitchLabel}>
                {t("label.experimentalFeaturesToggle")}
              </Text>
              <Switch
                value={!!settings.experimentalFeaturesEnabled}
                onValueChange={toggleExperimentalFeatures}
                trackColor={{
                  true: "rgba(245, 158, 11, 0.4)",
                  false: "rgba(148, 163, 184, 0.2)",
                }}
                thumbColor={
                  settings.experimentalFeaturesEnabled
                    ? COLORS.ember
                    : "#f4f3f4"
                }
              />
            </View>
          </View>
        </ScrollView>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
        <ScrollView
          ref={(node) => {
            scrollViewRef.current = node;
            homeScrollRef.current = node;
          }}
          contentContainerStyle={styles.scrollContent}
          onScroll={handleHomeScroll}
          scrollEventThrottle={16}
          onTouchStart={() => {
          if (infoHint) {
            setInfoHint(null);
          }
        }}
      >
        <View style={styles.headerRow}>
          <View style={styles.headerTitleBlock}>
            <View style={styles.titleWrap}>
              <Text style={styles.title}>{appTitle}</Text>
              <View style={styles.titleDecoration} />
            </View>
            <Text style={styles.subtitle}>{t("menu.sports")}</Text>
          </View>
          {renderTutorialHeaderButton()}
        </View>
        {renderMainNav("home")}
        {/* {renderWorkoutBanner()} */}
        {iosScreenTimeEnabled && iosScreenTimeSetupNeeded ? (
          <View style={[styles.serviceIssueCard, styles.iosSetupCard]}>
            <Text style={styles.serviceIssueTitle}>
              {t("label.iosScreenTimeSetupTitle")}
            </Text>
            <Text style={styles.serviceIssueText}>
              {t("label.iosScreenTimeSetupBody")}
            </Text>
            <View style={styles.serviceIssueActions}>
              <Pressable
                style={styles.permissionActionButton}
                onPress={() => setIsAppsSettingsOpen(true)}
              >
                <Text style={styles.permissionActionButtonText}>
                  {t("label.iosScreenTimeSetupButton")}
                </Text>
              </Pressable>
            </View>
          </View>
        ) : null}
        {serviceIssue ? (
          <View style={styles.serviceIssueCard}>
            <Text style={styles.serviceIssueTitle}>
              {t("label.serviceIssueTitle")}
            </Text>
            <Text style={styles.serviceIssueText}>
              {t(SERVICE_ISSUE_TEXT_KEYS[serviceIssue])}
            </Text>
            <Text style={styles.serviceIssueSteps}>
              {t("label.serviceIssueSteps")}
            </Text>
            {serviceHealth?.lastError ? (
              <Text style={styles.serviceIssueDetail}>
                {t("label.serviceIssueLastError")}: {serviceHealth.lastError}
              </Text>
            ) : null}
            <View style={styles.serviceIssueActions}>
              <Pressable
                style={styles.permissionActionButton}
                onPress={openAccessibilitySettingsDirect}
              >
                <Text style={styles.permissionActionButtonText}>
                  {t("label.serviceIssueOpenAccessibility")}
                </Text>
              </Pressable>
              {batteryOptimizationMissing ? (
                <Pressable
                  style={styles.permissionActionButton}
                  onPress={openBatteryOptimizationSettings}
                >
                  <Text style={styles.permissionActionButtonText}>
                    {t("label.openBatteryOptimization")}
                  </Text>
                </Pressable>
              ) : null}
              <Pressable
                style={styles.secondaryButton}
                onPress={refreshMainPermissions}
              >
                <Text style={styles.secondaryButtonText}>
                  {t("label.serviceIssueRecheck")}
                </Text>
              </Pressable>
            </View>
          </View>
        ) : null}
        {showGettingStartedBlock ? (
          <View
            style={[
              styles.permissionCardLarge,
              !gettingStartedOpen && styles.permissionCardCollapsed,
            ]}
          >
              <Pressable
                style={styles.permissionHeaderRow}
                onPress={() => {
                  setGettingStartedTouched(true);
                  setGettingStartedOpen((prev) => !prev);
                }}
              >
              <View>
                <Text style={styles.permissionTitle}>
                  {t("label.gettingStarted")}
                </Text>
                <Text style={styles.permissionSubtitle}>
                  {t("label.permissionsNeeded")}
                </Text>
                <Text style={styles.permissionHint}>
                  {t("label.permissionsHint")}
                </Text>
              </View>
              <Text style={styles.permissionToggle}>
                {gettingStartedOpen ? "-" : "+"}
              </Text>
            </Pressable>
            <View style={styles.permissionReminder}>
              <Text style={styles.permissionReminderText}>
                {t("label.permissionsReminder")}
              </Text>
            </View>
            {gettingStartedOpen ? (
              <View style={styles.permissionList}>
                <View
                  style={[
                    styles.permissionItem,
                    !accessibilityMissing && styles.permissionItemGranted,
                  ]}
                >
                  <Text style={styles.permissionItemTitle}>
                    {t("label.accessibilityTitle")}
                  </Text>
                  <Text style={styles.permissionItemText}>
                    {t("label.accessibilityReason")}
                  </Text>
                  <Text style={styles.permissionItemSteps}>
                    {t("label.accessibilitySteps")}
                  </Text>
                  {!accessibilityMissing ? null : (
                    <View style={styles.permissionItemActions}>
                      <Pressable
                        style={styles.permissionActionButton}
                        onPress={requestAccessibilityAccess}
                      >
                        <Text style={styles.permissionActionButtonText}>
                          {t("label.accessibilityDisclosureConfirm")}
                        </Text>
                      </Pressable>
                    </View>
                  )}
                </View>
                <View
                  style={[
                    styles.permissionItem,
                    !usageAccessMissing && styles.permissionItemGranted,
                  ]}
                >
                  <Text style={styles.permissionItemTitle}>
                    {t("label.usageAccessTitle")}
                  </Text>
                  <Text style={styles.permissionItemText}>
                    {t("label.usageAccessReason")}
                  </Text>
                  <Text style={styles.permissionItemSteps}>
                    {t("label.usageAccessSteps")}
                  </Text>
                  {usageAccessMissing ? (
                    <View style={styles.permissionItemActions}>
                      <Pressable
                        style={styles.permissionActionButton}
                        onPress={openUsageAccessSettings}
                      >
                        <Text style={styles.permissionActionButtonText}>
                          {t("label.openUsageAccess")}
                        </Text>
                      </Pressable>
                    </View>
                  ) : null}
                </View>
              </View>
            ) : null}
          </View>
        ) : null}
        {showTipsCard ? (
          <View style={styles.tipsCard}>
            <Pressable
              style={styles.tipsHeader}
              onPress={toggleTipsCard}
              accessibilityRole="button"
              accessibilityState={{ expanded: motivationOpen }}
            >
              <View style={styles.tipsIconBubble}>
                <Text style={styles.tipsIcon}>
                  {hasProgressInsights ? "\u{1F4C8}" : "\u{1F4A1}"}
                </Text>
              </View>
              <View style={styles.tipsHeaderTextColumn}>
                <Text style={styles.tipsEyebrow}>
                  {t("label.tipsAndProgress")}
                </Text>
                <Text
                  style={styles.tipsHeaderTitle}
                  numberOfLines={motivationOpen ? 3 : 1}
                >
                  {tipsHeaderTitle}
                </Text>
              </View>
              <Text style={styles.tipsChevron}>
                {motivationOpen ? "\u2212" : "+"}
              </Text>
            </Pressable>
            {motivationOpen ? (
              <View style={styles.tipsBody}>
                {progressInsights.factorHints.map(({ sport, suggestion }) => (
                  <View key={`factor-${sport.id}`} style={styles.tipsFact}>
                    <Text style={styles.tipsFactTitle}>
                      {t("label.progressFactorHintTitle", {
                        sport: getSportLabel(sport),
                      })}
                    </Text>
                    <Text style={styles.tipsFactText}>
                      {t("label.progressFactorHintBody", {
                        earned: formatScreenTime(suggestion.averageSeconds),
                        target: formatScreenTime(suggestion.targetSeconds),
                        current: suggestion.currentFactor,
                        factor: suggestion.suggestedFactor,
                      })}
                    </Text>
                    <View style={styles.tipsActions}>
                      <Pressable
                        style={styles.tipsPrimaryButton}
                        onPress={async () => {
                          updateSetFactorPrompt(sport.id, {
                            lastTs: suggestion.lastTs,
                          });
                          await applySuggestedFactor(
                            sport.id,
                            suggestion.suggestedFactor
                          );
                        }}
                      >
                        <Text style={styles.tipsPrimaryButtonText}>
                          {t("label.setFactorSuggestApply")}
                        </Text>
                      </Pressable>
                      <Pressable
                        style={styles.tipsSecondaryButton}
                        onPress={() =>
                          updateSetFactorPrompt(sport.id, { never: true })
                        }
                      >
                        <Text style={styles.tipsSecondaryButtonText}>
                          {t("label.setFactorSuggestNever")}
                        </Text>
                      </Pressable>
                    </View>
                  </View>
                ))}
                {showMotivationBlock && activeAction ? (
                  <View style={styles.tipsSection}>
                    {hasProgressInsights ? (
                      <Text style={styles.tipsSectionTitle}>
                        {activeActionTitle}
                      </Text>
                    ) : null}
                    {activeActionBody ? (
                      <Text style={styles.tipsText}>{activeActionBody}</Text>
                    ) : null}
                    {activeFunFact?.text ? (
                      <View style={styles.tipsFact}>
                        <Text style={styles.tipsFactTitle}>
                          {t("label.motivationQuoteStartTitle")}
                        </Text>
                        <Text style={styles.tipsFactText}>
                          {activeFunFact.text}
                        </Text>
                      </View>
                    ) : null}
                    <View style={styles.tipsActions}>
                      <Pressable
                        style={[
                          styles.tipsPrimaryButton,
                          activeAction.disabled && styles.tipsButtonDisabled,
                        ]}
                        onPress={() => handleMotivationAction(activeAction)}
                        disabled={!!activeAction.disabled}
                      >
                        <Text style={styles.tipsPrimaryButtonText}>
                          {activeActionLabel}
                        </Text>
                      </Pressable>
                      <Pressable
                        style={styles.tipsSecondaryButton}
                        onPress={() => handleMotivationDismiss(activeAction)}
                      >
                        <Text style={styles.tipsSecondaryButtonText}>
                          {t("label.motivationNotInterested")}
                        </Text>
                      </Pressable>
                    </View>
                  </View>
                ) : null}
              </View>
            ) : null}
          </View>
        ) : null}
        {/*
        <View style={styles.workoutStartRow}>
          <Pressable
            ref={tutorialWorkoutStartRef}
            style={[styles.primaryButton, styles.fullWidthButton]}
            onPress={openWorkout}
          >
            <Text style={styles.primaryButtonText}>
              {t("label.startWorkout")}
            </Text>
          </Pressable>
        </View>
        */}
        <Modal
          visible={accessibilityDisclosureVisible}
          transparent
          animationType="fade"
          onRequestClose={cancelAccessibilityDisclosure}
        >
          <View style={styles.accessibilityDisclosureOverlay}>
            <View style={styles.accessibilityDisclosureModal}>
              <Text style={styles.accessibilityDisclosureTitle}>
                {t("label.accessibilityDisclosureTitle")}
              </Text>
              <Text style={styles.accessibilityDisclosureBody}>
                {t("label.accessibilityDisclosureBody")}
              </Text>
              <View style={styles.accessibilityDisclosureActions}>
                <Pressable
                  style={[
                    styles.accessibilityDisclosureButton,
                    styles.accessibilityDisclosurePrimary,
                  ]}
                  onPress={confirmAccessibilityDisclosure}
                >
                  <Text
                    style={[
                      styles.accessibilityDisclosureButtonText,
                      styles.accessibilityDisclosurePrimaryText,
                    ]}
                  >
                    {t("label.accessibilityDisclosureConfirm")}
                  </Text>
                </Pressable>
                <Pressable
                  style={[
                    styles.accessibilityDisclosureButton,
                    styles.accessibilityDisclosureSecondary,
                  ]}
                  onPress={cancelAccessibilityDisclosure}
                >
                  <Text
                    style={[
                      styles.accessibilityDisclosureButtonText,
                      styles.accessibilityDisclosureSecondaryText,
                    ]}
                  >
                    {t("label.accessibilityDisclosureCancel")}
                  </Text>
                </Pressable>
              </View>
            </View>
          </View>
        </Modal>
        <View style={styles.searchInputWrapper}>
          <TextInput
            style={[styles.searchInput, styles.searchInputWithClear]}
            autoCorrect={false}
            autoCapitalize="none"
            placeholder={t("label.searchSports")}
            placeholderTextColor="#7a7a7a"
            value={sportSearch}
            onChangeText={setSportSearch}
            clearButtonMode="while-editing"
          />
          {sportSearch.length > 0 ? (
            <Pressable
              style={styles.searchInputClearButton}
              onPress={() => setSportSearch("")}
              accessibilityRole="button"
              accessibilityLabel={t("label.clearSearch")}
            >
              <ActionGlyph type="delete" color={COLORS.muted} />
            </Pressable>
          ) : null}
        </View>
        <View style={styles.sportsHeaderRow}>
          <Text style={styles.sectionTitle}>{t("menu.sports")}</Text>
          <View style={styles.sportsHeaderActions}>
            <Pressable
              ref={tutorialCategoriesLinkRef}
              style={styles.manageCategoriesLink}
              onPress={() => setCategoriesModalOpen(true)}
            >
              <Text style={styles.manageCategoriesLinkText}>
                {t("label.manageCategories")}
              </Text>
            </Pressable>
            <Pressable
              style={styles.addSportHeaderButton}
              ref={tutorialAddSportRef}
              collapsable={false}
              onPress={() => openSportModal()}
              accessibilityRole="button"
            >
              <Text style={styles.addSportHeaderButtonText}>
                + {t("label.addSport")}
              </Text>
            </Pressable>
          </View>
        </View>
        <View style={styles.categoryFilterRow}>
          {homeCategoryTiles.map((tile) => {
            const isActive = homeCategoryFilterId === tile.key;
            return (
              <Pressable
                key={tile.key}
                style={[
                  styles.categoryFilterChip,
                  isActive && styles.categoryFilterChipActive,
                ]}
                onPress={() =>
                  setHomeCategoryFilterId(isActive ? null : tile.key)
                }
              >
                <Text
                  style={[
                    styles.categoryFilterChipText,
                    isActive && styles.categoryFilterChipTextActive,
                  ]}
                >
                  {displayCategoryName(tile)} ({tile.count})
                </Text>
              </Pressable>
            );
          })}
          <Pressable
            style={[styles.categoryFilterChip, styles.categoryFilterChipAdd]}
            onPress={() => setCategoriesModalOpen(true)}
          >
            <Text style={styles.categoryFilterChipAddText}>
              + {t("label.categories")}
            </Text>
          </Pressable>
        </View>
        <View style={styles.sortRow}>
          <Pressable
            style={[
              styles.sortButton,
              sportSortMode === "alpha" && styles.sortButtonActive,
            ]}
            onPress={() => updateSportSortMode("alpha")}
          >
            <Text
              style={[
                styles.sortButtonText,
                sportSortMode === "alpha" && styles.sortButtonTextActive,
              ]}
            >
              {t("label.sortAlpha")}
            </Text>
          </Pressable>
          <Pressable
            style={[
              styles.sortButton,
              sportSortMode === "recent" && styles.sortButtonActive,
            ]}
            onPress={() => updateSportSortMode("recent")}
          >
            <Text
              style={[
                styles.sortButtonText,
                sportSortMode === "recent" && styles.sortButtonTextActive,
              ]}
            >
              {t("label.sortRecent")}
            </Text>
          </Pressable>
          <Pressable
            style={[
              styles.sortButton,
              sportSortMode === "manual" && styles.sortButtonActive,
            ]}
            onPress={() => updateSportSortMode("manual")}
          >
            <Text
              style={[
                styles.sortButtonText,
                sportSortMode === "manual" && styles.sortButtonTextActive,
              ]}
            >
              {t("label.sortManual")}
            </Text>
          </Pressable>
        </View>
        {homeGridSports.length === 0 ? (
          <Text style={styles.helperText}>{t("label.noSports")}</Text>
        ) : null}
        {homeGridSports.length > 0 && filteredActiveSports.length === 0 ? (
          <Text style={styles.helperText}>{t("label.noSportsMatch")}</Text>
        ) : null}
        <View style={styles.sportsGrid}>
          {groupedActiveSportsDisplay.sportsOrdered.map((sport) => {
            const daily = getRollingStats(logs, sport.id, sport);
            const sportLabel = getSportLabel(sport);
            const sportAccentColor = getSportAccentColor(sport.id);
            const isGroupStart =
              groupedActiveSportsDisplay.groupCount > 1 &&
              groupedActiveSportsDisplay.groupStartIds.has(sport.id);
            const groupHeaderText = isGroupStart
              ? groupedActiveSportsDisplay.groupHeaderLabel.get(sport.id)
              : null;
            return (
              <React.Fragment key={sport.id}>
                {isGroupStart ? (
                  <Text style={styles.categorySectionHeader}>
                    {groupHeaderText}
                  </Text>
                ) : null}
              <View
                style={[
                  styles.sportCard,
                  { width: cardWidth, borderTopColor: sportAccentColor },
                ]}
                ref={sport.id === tutorialSportId ? tutorialFirstSportRef : undefined}
              >
                <View style={styles.sportTopRow}>
                  <View style={styles.sportTopIconsLeft}>
                    <Pressable
                      style={styles.iconAction}
                      onPress={() => setStatsSportId(sport.id)}
                    >
                      <ActionGlyph type="stats" color={COLORS.text} />
                    </Pressable>
                    <Pressable
                      style={styles.iconAction}
                      onPress={() => openSportModal(sport)}
                    >
                      <ActionGlyph type="edit" color={COLORS.text} />
                    </Pressable>
                  </View>
                  <View style={[styles.sportTopTitleCenter, { width: titleWidth }]}>
                    <SportTitleSlots
                      sport={sport}
                      sportLabel={sportLabel}
                      matchedLabel={sportSearchMatchLabels.get(sport.id)}
                    />
                  </View>
                  <View style={styles.sportTopIconsRight}>
                    <Pressable
                      style={styles.iconAction}
                      onPress={() =>
                        confirmAction(t("label.confirmHide"), () =>
                          handleHideSport(sport.id, true)
                        )
                      }
                    >
                      <ActionGlyph type="hide" color={COLORS.text} />
                    </Pressable>
                    {canDeleteSport(sport) ? (
                      <Pressable
                        style={styles.iconAction}
                        onPress={() =>
                          confirmAction(t("label.confirmDelete"), () =>
                            handleDeleteSport(sport.id)
                          )
                        }
                      >
                        <ActionGlyph type="delete" color={COLORS.text} />
                      </Pressable>
                    ) : null}
                  </View>
                </View>
                <Pressable
                  style={styles.sportBodyPressable}
                  onPress={() => handleSelectSport(sport.id)}
                >
                  <View style={styles.sportInfo}>
                    <View style={styles.sportGridContent}>
                      <View style={styles.sportGridRow}>
                        <View style={styles.sportGridColumnLeft}>
                          {isAndroid ? (
                          <Pressable
                            style={[styles.secondaryButton, styles.widgetButton]}
                            onPress={() => requestWidgetPin(sport.id, sportLabel)}
                          >
                            <View style={styles.widgetButtonContent}>
                              <WidgetGlyph color={COLORS.text} />
                              <Text
                                style={[
                                  styles.secondaryButtonText,
                                  styles.widgetButtonText,
                                ]}
                              >
                                {t("label.widget")}
                              </Text>
                            </View>
                          </Pressable>
                          ) : null}
                        </View>
                        <View style={styles.sportGridColumnCenter}>
                          <View style={styles.sportCounterCenter}>
                            <View
                              style={[styles.counterBlock, styles.sportCounterBlock]}
                            >
                              <Text style={styles.counterLabel}>
                                {t("label.today")}
                              </Text>
                              <Text style={styles.counterValueSmall}>
                                {sport.type === "reps"
                                  ? sport.weightExercise
                                    ? formatWeightValue(
                                        getRollingWeightTotal(logs, sport.id)
                                      )
                                    : `${daily.reps}`
                                  : formatSeconds(daily.seconds || 0)}
                              </Text>
                              <Text style={styles.counterUnit}>
                                {sport.type === "reps"
                                  ? sport.weightExercise
                                    ? t("label.weightUnit")
                                    : repsShort
                                  : t("label.timeUnit")}
                              </Text>
                            </View>
                          </View>
                        </View>
                        <View style={styles.sportGridColumnRight}>
                          <View style={styles.moveActionsRow}>
                            {screenTimeFeaturesEnabled ? (
                              <ScreenTimeBadge seconds={daily.screenSeconds || 0} />
                            ) : null}
                            {sportSortMode === "manual" ? (
                              <View style={styles.moveButtonColumn}>
                                <Pressable
                                  style={styles.iconAction}
                                  onPress={() => moveSport(sport.id, -1)}
                                >
                                  <Text style={styles.iconActionText}>↑</Text>
                                </Pressable>
                                <Pressable
                                  style={[styles.iconAction, styles.moveButtonArrow]}
                                  onPress={() => moveSport(sport.id, 1)}
                                >
                                  <Text style={styles.iconActionText}>↓</Text>
                                </Pressable>
                              </View>
                            ) : null}
                          </View>
                        </View>
                      </View>
                    </View>
                  </View>
                </Pressable>
              </View>
              </React.Fragment>
            );
          })}
        </View>
        <View style={styles.hiddenSection}>
          <Pressable
            style={styles.hiddenToggle}
            onPress={() => setShowHidden((s) => !s)}
          >
            <Text style={styles.hiddenToggleText}>
              {showHidden ? t("label.hiddenHide") : t("label.hiddenShow")} ({filteredHiddenSports.length})
            </Text>
            <Text style={styles.hiddenToggleIcon}>{showHidden ? "v" : ">"}</Text>
          </Pressable>
          {showHidden
            ? filteredHiddenSports.map((sport) => {
                const daily = getRollingStats(logs, sport.id, sport);
                const sportLabel = getSportLabel(sport);
                const sportAccentColor = getSportAccentColor(sport.id);
                return (
                  <View
                    key={sport.id}
                    style={[
                      styles.sportCard,
                      styles.hiddenCard,
                      { width: cardWidth, borderTopColor: sportAccentColor },
                    ]}
                  >
                    <View style={styles.sportTopRow}>
                      <View style={styles.sportTopIconsLeft}>
                        <Pressable
                          style={styles.iconAction}
                          onPress={() => setStatsSportId(sport.id)}
                        >
                          <ActionGlyph type="stats" color={COLORS.text} />
                        </Pressable>
                        <Pressable
                          style={styles.iconAction}
                          onPress={() => openSportModal(sport)}
                        >
                          <ActionGlyph type="edit" color={COLORS.text} />
                        </Pressable>
                      </View>
                      <View
                        style={[styles.sportTopTitleCenter, { width: titleWidth }]}
                      >
                        <SportTitleSlots sport={sport} sportLabel={sportLabel} />
                      </View>
                      <View style={styles.sportTopIconsRight}>
                        <Pressable
                          style={[styles.iconAction, styles.iconActionWithLabel]}
                          onPress={() =>
                            confirmAction(t("label.confirmShow"), () =>
                              handleHideSport(sport.id, false)
                            )
                          }
                        >
                          <ActionGlyph type="hide" color={COLORS.text} />
                          <Text style={styles.iconActionLabel}>{t("label.show")}</Text>
                        </Pressable>
                        {canDeleteSport(sport) ? (
                          <Pressable
                            style={styles.iconAction}
                            onPress={() =>
                              confirmAction(t("label.confirmDelete"), () =>
                                handleDeleteSport(sport.id)
                              )
                            }
                          >
                            <ActionGlyph type="delete" color={COLORS.text} />
                          </Pressable>
                        ) : null}
                      </View>
                    </View>
                    <Pressable
                      style={styles.sportBodyPressable}
                      onPress={() => handleSelectSport(sport.id)}
                    >
                      <View style={styles.sportInfo}>
                        <View style={styles.sportGridContent}>
                        <View style={styles.sportGridRow}>
                          <View style={styles.sportGridColumnLeft}>
                      {isAndroid ? (
                      <Pressable
                        style={[styles.secondaryButton, styles.widgetButton]}
                        onPress={() => requestWidgetPin(sport.id, sportLabel)}
                      >
                        <View style={styles.widgetButtonContent}>
                          <WidgetGlyph color={COLORS.text} />
                          <Text
                            style={[
                              styles.secondaryButtonText,
                              styles.widgetButtonText,
                            ]}
                          >
                            {t("label.widget")}
                          </Text>
                        </View>
                      </Pressable>
                      ) : null}
                          </View>
                          <View style={styles.sportGridColumnCenter}>
                            <View style={styles.sportCounterCenter}>
                              <View
                                style={[styles.counterBlock, styles.sportCounterBlock]}
                              >
                                <Text style={styles.counterLabel}>
                                  {t("label.today")}
                                </Text>
                                <Text style={styles.counterValueSmall}>
                                  {sport.type === "reps"
                                    ? sport.weightExercise
                                      ? formatWeightValue(
                                          getRollingWeightTotal(logs, sport.id)
                                        )
                                      : `${daily.reps}`
                                    : formatSeconds(daily.seconds || 0)}
                                </Text>
                                <Text style={styles.counterUnit}>
                                  {sport.type === "reps"
                                    ? sport.weightExercise
                                      ? t("label.weightUnit")
                                      : repsShort
                                    : t("label.timeUnit")}
                                </Text>
                              </View>
                            </View>
                          </View>
                          <View style={styles.sportGridColumnRight}>
                            <View style={styles.moveActionsRow}>
                              {screenTimeFeaturesEnabled ? (
                                <ScreenTimeBadge seconds={daily.screenSeconds || 0} />
                              ) : null}
                              {sportSortMode === "manual" ? (
                                <View style={styles.moveButtonColumn}>
                                  <Pressable
                                    style={styles.iconAction}
                                    onPress={() => moveSport(sport.id, -1)}
                                  >
                                    <Text style={styles.iconActionText}>↑</Text>
                                  </Pressable>
                                  <Pressable
                                    style={[styles.iconAction, styles.moveButtonArrow]}
                                    onPress={() => moveSport(sport.id, 1)}
                                  >
                                    <Text style={styles.iconActionText}>↓</Text>
                                  </Pressable>
                                </View>
                              ) : null}
                            </View>
                          </View>
                        </View>
                        </View>
                      </View>
                    </Pressable>
                  </View>
                );
              })
            : null}
        </View>
        <View style={styles.infoCard}>
          <Text style={styles.sectionTitle}>{t("label.recentActivity")}</Text>
          {recentActivityGroups.length === 0 ? (
            <Text style={styles.helperText}>{t("label.recentActivityEmpty")}</Text>
          ) : (
            <ScrollView
              style={styles.recentActivityScroll}
              nestedScrollEnabled
              showsVerticalScrollIndicator
            >
              {recentActivityGroups.map(({ sport, dayKey, groups }) => (
                <View key={`${sport.id}-${dayKey}`} style={styles.recentGroup}>
                  <Text style={styles.recentGroupTitle}>
                    {sport.icon || DEFAULT_ICON} {getSportLabel(sport)}
                  </Text>
                  <Text style={styles.cardMeta}>{formatDateLabel(dayKey)}</Text>
                  {groups.length === 0 ? (
                    <Text style={styles.helperText}>{t("label.noEntries")}</Text>
                  ) : (
                    [...groups]
                      .reverse()
                      .map((group, index) => {
                      const valueText =
                        sport.type === "reps"
                          ? `${group.reps} ${repsShort}`
                          : formatSeconds(group.seconds);
                      const range =
                        group.startTs === group.endTs
                          ? formatTime(group.startTs)
                          : `${formatTime(group.startTs)}-${formatTime(group.endTs)}`;
                      return (
                        <View key={`${group.startTs}-${index}`} style={styles.statRow}>
                          <Text style={styles.statLabel}>{range}</Text>
                          <Text style={styles.statValue}>{valueText}</Text>
                        </View>
                      );
                    })
                  )}
                </View>
              ))}
            </ScrollView>
          )}
        </View>
        <Pressable style={styles.feedbackButton} onPress={openFeedbackEmail}>
          <Text style={styles.feedbackButtonText}>
            {t("label.sendFeedback")}
          </Text>
        </Pressable>
    </ScrollView>
          {screenTimeFeaturesEnabled ? (
            <View style={styles.fixedTimers}>
              <Pressable
                style={[
                  styles.dockContent,
                  { paddingBottom: 12 + (safeAreaInsets.bottom || 0) },
                ]}
                ref={tutorialScreenTimeRef}
                onLayout={(event) => setInfoCardWidth(event.nativeEvent.layout.width)}
                onPress={() => {
                  setInfoHint(null);
                  maybeAdvanceTutorial("overviewCard");
                }}
              >
                <View style={styles.dockHeaderRow}>
                  <Text style={styles.dockTitle}>{t("label.screenTimeTitle")}</Text>
                  {showCreditStatsCard ? (
                    <Text style={styles.dockHeaderMeta}>
                      {t("label.dockSportShare", {
                        percent: Math.round((1 - creditStats.creditShare) * 100),
                      })}
                    </Text>
                  ) : null}
                </View>
                <View style={styles.infoRow}>
                  <Pressable
                    style={styles.dockStat}
                    onLayout={(event) => {
                      const layout = event.nativeEvent.layout;
                      setInfoAnchors((prev) => ({
                        ...prev,
                        screenTime: layout,
                      }));
                    }}
                    onPress={() =>
                      showInfoHint(
                        "screenTime",
                        "label.screenTime",
                        "label.screenTimeHint"
                      )
                    }
                  >
                    <InfoGlyph type="earned" color={COLORS.text} />
                    <View style={styles.dockStatText}>
                      <Text style={styles.dockStatValue}>
                        {formatScreenTime(rollingEarnedSeconds)}
                      </Text>
                      <Text style={styles.dockStatLabel} numberOfLines={1}>
                        {t("label.earnedTimeToday")}
                      </Text>
                    </View>
                  </Pressable>
                  <Pressable
                    style={styles.dockStat}
                    onLayout={(event) => {
                      const layout = event.nativeEvent.layout;
                      setInfoAnchors((prev) => ({
                        ...prev,
                        remaining: layout,
                      }));
                    }}
                    onPress={() =>
                      showInfoHint(
                        "remaining",
                        "label.remainingTotal",
                        "label.remainingTotalHint"
                      )
                    }
                  >
                    <InfoGlyph type="remaining" color={COLORS.text} />
                    <View style={styles.dockStatText}>
                      <Text style={styles.dockStatValue}>
                        {formatScreenTime(totalRemainingSeconds)}
                      </Text>
                      <Text style={styles.dockStatLabel} numberOfLines={1}>
                        {t("label.remainingTotal")}
                      </Text>
                      {(usageState.carryoverSeconds || 0) > 0 ? (
                        <Text style={styles.dockStatSub} numberOfLines={1}>
                          {t("label.carryover")}:{" "}
                          {formatScreenTime(usageState.carryoverSeconds)}
                        </Text>
                      ) : null}
                    </View>
                  </Pressable>
                </View>
                {showCreditStatsCard ? (
                  <View style={styles.dockSection}>
                    <View style={styles.creditStatsBar}>
                      <View
                        style={[
                          styles.creditStatsBarSport,
                          { flex: Math.max(0.0001, creditStats.sportSeconds) },
                        ]}
                      />
                      <View
                        style={[
                          styles.creditStatsBarCredit,
                          { flex: Math.max(0.0001, creditStats.creditSeconds) },
                        ]}
                      />
                    </View>
                    <View style={styles.creditStatsLegend}>
                      <Text style={styles.creditStatsSport}>
                        {t("label.creditStatsSport", {
                          time: formatScreenTime(creditStats.sportSeconds),
                        })}
                      </Text>
                      <Text style={styles.creditStatsCredit}>
                        {t("label.creditStatsCredit", {
                          time: formatScreenTime(creditStats.creditSeconds),
                          count: creditStats.creditCount,
                        })}
                      </Text>
                    </View>
                    {creditNeedsAttention ? (
                      <View style={styles.dockMessageRow}>
                        <Text style={styles.dockMessage} numberOfLines={2}>
                          {creditSettings.goal === "adjustFactors" &&
                          canAdjustFactorsForCredit
                            ? t("label.creditStatsAdjust", {
                                percent: creditFactorAdjustPercent,
                              })
                            : creditSettings.goal === "lessScreenTime"
                            ? t("label.creditStatsLess")
                            : t("label.creditStatsMoreSport", {
                                sets: creditSetsToReplace,
                              })}
                        </Text>
                        {creditSettings.goal === "adjustFactors" &&
                        canAdjustFactorsForCredit ? (
                          <Pressable
                            style={styles.dockActionButton}
                            onPress={adjustFactorsForCredit}
                          >
                            <Text style={styles.dockActionText}>
                              +{creditFactorAdjustPercent} %
                            </Text>
                          </Pressable>
                        ) : null}
                        {creditSettings.goal === "lessScreenTime" &&
                        canLowerCreditLimit ? (
                          <Pressable
                            style={styles.dockActionButton}
                            onPress={lowerCreditLimit}
                          >
                            <Text style={styles.dockActionText}>
                              {t("label.creditStatsLessAction")}
                            </Text>
                          </Pressable>
                        ) : null}
                      </View>
                    ) : null}
                  </View>
                ) : null}
                {progressInsights.improvements.length > 0 ? (
                  <View style={styles.dockProgressRow}>
                    <Text style={styles.dockProgressIcon}>{"\u{1F4C8}"}</Text>
                    <Text style={styles.dockProgressText} numberOfLines={2}>
                      {progressInsights.improvements
                        .slice(0, 2)
                        .map(
                          ({ sport, change }) =>
                            `${getSportLabel(sport)} +${Math.round(change * 100)} %`
                        )
                        .join(" · ")}{" "}
                      <Text style={styles.dockProgressHint}>
                        {t("label.dockProgressHint")}
                      </Text>
                    </Text>
                  </View>
                ) : null}
                {infoHint ? (
                  <Pressable
                    style={[
                      styles.infoTooltip,
                      {
                        left:
                          infoCardWidth > 0
                            ? Math.max(12, (infoCardWidth - tooltipWidth) / 2)
                            : 12,
                        top: Math.max(8, infoHint.y + infoHint.height / 2 - 24),
                        width: tooltipWidth,
                      },
                    ]}
                    onPress={() => setInfoHint(null)}
                  >
                    <Text style={styles.infoTooltipTitle}>{infoHint.title}</Text>
                    <Text style={styles.infoTooltipText}>{infoHint.body}</Text>
                    <Pressable
                      onPress={(event) => {
                        event.stopPropagation?.();
                        setInfoHint(null);
                        openScreenTimeDetails();
                      }}
                    >
                      <Text style={styles.infoTooltipLink}>
                        {t("label.moreInfo")}
                      </Text>
                    </Pressable>
                  </Pressable>
                ) : null}
              </Pressable>
            </View>
          ) : null}
    </SafeAreaView>
  );
};

  return (
    <I18nextProvider i18n={i18n}>
      <View style={{ flex: 1 }}>
        {renderAppContent()}
        {tutorialOverlayInRoot ? (
          <View style={styles.tutorialPortal} pointerEvents="box-none">
            {renderTutorialOverlay()}
          </View>
        ) : null}
        {renderPrefaceSettingsModal()}
        {renderSickLimitSettingsModal()}
        {renderDailyFreeSettingsModal()}
        {renderSetTargetSettingsModal()}
        {renderSportModal()}
        {renderCategoriesModal()}
        {renderCategoryDeleteModal()}
        {renderColorPickerModal()}
        {renderInfoModal()}
      </View>
    </I18nextProvider>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  rewardPreview: {
    marginTop: 4,
    fontSize: 18,
    fontWeight: "700",
    color: COLORS.accent,
  },
  fieldLabel: {
    fontSize: 14,
    fontWeight: "600",
    color: COLORS.text,
    marginBottom: 8,
  },
  trackModeRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginBottom: 14,
  },
  trackModeChip: {
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 18,
    backgroundColor: COLORS.cardSolid,
  },
  trackModeChipActive: {
    backgroundColor: COLORS.accent,
  },
  trackModeChipText: {
    color: COLORS.text,
    fontSize: 14,
  },
  trackModeChipTextActive: {
    color: COLORS.onAccent,
    fontWeight: "700",
  },
  tapCounterArea: {
    minHeight: 320,
    borderRadius: 32,
    backgroundColor: COLORS.cardSolid,
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
  },
  tapCounterValue: {
    fontSize: 120,
    lineHeight: 130,
    fontWeight: "800",
    color: COLORS.text,
  },
  tapCounterHint: {
    marginTop: 8,
    fontSize: 15,
    color: COLORS.muted,
    textAlign: "center",
  },
  setInfoCard: {
    marginTop: 14,
    padding: 16,
    borderRadius: 18,
    backgroundColor: COLORS.cardSolid,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  setInfoLabel: {
    fontSize: 13,
    color: COLORS.muted,
  },
  setInfoValue: {
    marginTop: 2,
    fontSize: 22,
    fontWeight: "700",
    color: COLORS.accent,
  },
  setInfoMeta: {
    fontSize: 14,
    color: COLORS.muted,
  },
  setActionsRow: {
    marginTop: 14,
    flexDirection: "row",
    gap: 12,
  },
  setDiscardButton: {
    flex: 1,
    height: 56,
    borderRadius: 28,
    borderWidth: 1,
    borderColor: COLORS.line,
    alignItems: "center",
    justifyContent: "center",
  },
  setDiscardText: {
    color: COLORS.text,
    fontSize: 16,
  },
  setSaveButton: {
    flex: 2,
    height: 56,
    borderRadius: 28,
    backgroundColor: COLORS.accent,
    alignItems: "center",
    justifyContent: "center",
  },
  bigPrimaryButton: {
    marginTop: 12,
    height: 56,
    borderRadius: 28,
    backgroundColor: COLORS.accent,
    alignItems: "center",
    justifyContent: "center",
  },
  bigPrimaryButtonText: {
    color: COLORS.onAccent,
    fontSize: 16,
    fontWeight: "700",
  },
  flexGrow: {
    flex: 1,
  },
  scrollContent: {
    padding: 16,
    paddingTop: 68,
    paddingBottom: 280,
  },
  sportDetailScrollContent: {
    paddingTop: 6,
    paddingHorizontal: 16,
    paddingBottom: 120,
  },
  sportDetailBottomSpacer: {
    height: 16,
  },
  title: {
    fontSize: 28,
    fontWeight: "700",
    color: COLORS.text,
    letterSpacing: 0.2,
  },
  titleWrap: {
    alignItems: "flex-start",
  },
  titleDecoration: {
    marginTop: 6,
    width: 54,
    height: 4,
    borderRadius: 999,
    backgroundColor: COLORS.accent,
  },
  subtitle: {
    fontSize: 16,
    color: COLORS.muted,
    marginTop: 6,
  },
  header: {
    paddingHorizontal: 16,
    paddingTop: 62,
    paddingBottom: 10,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  headerLeft: {
    flexDirection: "row",
    alignItems: "center",
  },
  headerRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 16,
  },
  workoutHeaderLeft: {
    flexDirection: "row",
    alignItems: "center",
    flex: 1,
  },
  headerTitleBlock: {
    flex: 1,
    paddingRight: 12,
  },
  tutorialHeaderButton: {
    marginTop: 6,
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 999,
    backgroundColor: COLORS.cardAlt,
  },
  tutorialHeaderText: {
    color: COLORS.text,
    fontWeight: "700",
    fontSize: 12,
  },
  mainNav: {
    flexDirection: "row",
    flexWrap: "nowrap",
    justifyContent: "space-between",
    marginBottom: 12,
    width: "100%",
  },
  workoutStartRow: {
    marginBottom: 12,
  },
  mainNavButton: {
    flex: 1,
    minWidth: 0,
    marginHorizontal: 4,
    paddingVertical: 6,
    borderRadius: 999,
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "column",
    gap: 4,
  },
  mainNavButtonActive: {
    backgroundColor: COLORS.accent,
  },
  mainNavText: {
    color: COLORS.text,
    fontWeight: "700",
    fontSize: 12,
    textAlign: "center",
    flexShrink: 1,
  },
  mainNavTextActive: {
    color: COLORS.ink,
  },
  mainNavIconWrapper: {
    width: 24,
    height: 24,
    alignItems: "center",
    justifyContent: "center",
  },
  actionGlyphBars: {
    flexDirection: "row",
    width: 18,
    justifyContent: "space-between",
    alignItems: "flex-end",
  },
  actionGlyphBar: {
    width: 4,
    borderRadius: 2,
  },
  actionGlyphBox: {
    width: 16,
    height: 16,
    borderWidth: 2,
    borderRadius: 4,
    alignItems: "center",
    justifyContent: "center",
  },
  actionGlyphBoxDot: {
    width: 6,
    height: 6,
    borderRadius: 1,
  },
  actionGlyphPencil: {
    width: 16,
    height: 16,
    alignItems: "center",
    justifyContent: "center",
    transform: [{ rotate: "45deg" }],
  },
  actionGlyphPencilCap: {
    width: 4,
    height: 3,
    borderTopLeftRadius: 1,
    borderTopRightRadius: 1,
    opacity: 0.55,
    marginBottom: 1,
  },
  actionGlyphPencilBody: {
    width: 4,
    height: 9,
    borderRadius: 1,
  },
  actionGlyphPencilTip: {
    width: 0,
    height: 0,
    borderLeftWidth: 2,
    borderRightWidth: 2,
    borderTopWidth: 4,
    borderLeftColor: "transparent",
    borderRightColor: "transparent",
    marginTop: -1,
  },
  actionGlyphEye: {
    width: 16,
    height: 10,
    borderWidth: 2,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  actionGlyphEyePupil: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  actionGlyphCross: {
    width: 14,
    height: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  actionGlyphCrossLine: {
    position: "absolute",
    width: 2,
    height: 16,
  },
  mainNavIconWrapper: {
    width: 24,
    height: 24,
    alignItems: "center",
    justifyContent: "center",
  },
  navIconRoof: {
    width: 20,
    height: 10,
    borderLeftWidth: 2,
    borderTopWidth: 2,
    borderRightWidth: 2,
    borderColor: COLORS.muted,
    borderBottomWidth: 0,
  },
  navIconHouse: {
    width: 18,
    height: 12,
    borderWidth: 2,
    borderColor: COLORS.muted,
    borderTopWidth: 0,
    borderBottomLeftRadius: 3,
    borderBottomRightRadius: 3,
  },
  navIconTrophyRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 2,
  },
  navIconTrophyHandle: {
    width: 4,
    height: 6,
    borderWidth: 2,
    borderRadius: 3,
  },
  navIconTrophyCup: {
    width: 12,
    height: 8,
    borderWidth: 2,
    borderRadius: 3,
  },
  navIconTrophyStem: {
    width: 4,
    height: 4,
    borderRadius: 2,
    marginTop: 1,
  },
  navIconTrophyBase: {
    width: 14,
    height: 3,
    borderRadius: 2,
    marginTop: 2,
  },
  navIconDumbbellBar: {
    width: 16,
    height: 3,
    borderRadius: 1.5,
    backgroundColor: COLORS.muted,
    marginBottom: 4,
  },
  navIconDumbbellEnds: {
    flexDirection: "row",
    width: 22,
    justifyContent: "space-between",
  },
  navIconCircle: {
    width: 6,
    height: 6,
    borderRadius: 3,
    borderWidth: 2,
    borderColor: COLORS.muted,
  },
  navIconBars: {
    flexDirection: "row",
    alignItems: "flex-end",
    justifyContent: "space-between",
    width: 22,
  },
  navIconBar: {
    width: 4,
    borderRadius: 2,
  },
  navIconGear: {
    width: 18,
    height: 18,
    borderWidth: 2,
    borderRadius: 9,
    borderColor: COLORS.muted,
    justifyContent: "center",
    alignItems: "center",
  },
  navIconGearTeeth: {
    position: "absolute",
    width: 22,
    height: 22,
    top: 1,
    left: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  navIconGearTooth: {
    position: "absolute",
    width: 4,
    height: 3,
    borderRadius: 1,
    top: "50%",
    left: "50%",
    marginLeft: -2,
    marginTop: -1.5,
  },
  navIconGearCenter: {
    position: "absolute",
    top: "50%",
    left: "50%",
    width: 6,
    height: 6,
    borderRadius: 3,
    marginLeft: -3,
    marginTop: -3,
    backgroundColor: COLORS.muted,
  },
  settingsSectionTitle: {
    color: COLORS.muted,
    fontSize: 12,
    fontWeight: "700",
    marginTop: 12,
    marginBottom: 6,
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  settingsSwitchRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 12,
  },
  settingsSwitchLabel: {
    color: COLORS.text,
    fontWeight: "600",
    flex: 1,
    marginRight: 8,
  },
  settingsDivider: {
    height: 1,
    backgroundColor: COLORS.cardAlt,
    marginVertical: 8,
  },
  filterRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginBottom: 12,
  },
  chartToggleRow: {
    flexDirection: "row",
    gap: 8,
    marginBottom: 12,
  },
  chartToggleButton: {
    backgroundColor: COLORS.cardAlt,
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 999,
  },
  chartToggleButtonActive: {
    backgroundColor: COLORS.accent,
  },
  chartToggleText: {
    color: COLORS.text,
    fontWeight: "700",
    fontSize: 12,
  },
  chartToggleTextActive: {
    color: COLORS.ink,
  },
  filterChip: {
    backgroundColor: COLORS.cardAlt,
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 999,
  },
  filterChipActive: {
    backgroundColor: COLORS.accent,
  },
  filterChipText: {
    color: COLORS.text,
    fontWeight: "700",
    fontSize: 12,
  },
  filterChipTextActive: {
    color: COLORS.ink,
  },
  chartCard: {
    backgroundColor: COLORS.card,
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: "rgba(148, 163, 184, 0.2)",
    marginBottom: 12,
  },
  chartBarsRow: {
    flexDirection: "row",
    alignItems: "flex-end",
    justifyContent: "space-between",
    gap: 6,
  },
  chartBarColumn: {
    flex: 1,
    alignItems: "center",
    justifyContent: "flex-end",
  },
  chartBar: {
    width: "100%",
    borderRadius: 6,
  },
  chartPlot: {
    height: 140,
    position: "relative",
    width: "100%",
    marginBottom: 8,
  },
  chartMainRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
  },
  chartMainColumn: {
    flex: 1,
  },
  chartYAxisColumn: {
    width: 58,
    position: "relative",
  },
  chartYAxisLabel: {
    position: "absolute",
    left: 0,
    right: 0,
    color: COLORS.muted,
    fontSize: 9,
    textAlign: "right",
  },
  chartLineSegment: {
    position: "absolute",
    height: 2,
    borderRadius: 999,
    transformOrigin: "left center",
  },
  chartLineDot: {
    position: "absolute",
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  chartAxisRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 8,
  },
  chartAxisLabel: {
    color: COLORS.muted,
    fontSize: 10,
  },
  chartValueLabel: {
    color: COLORS.muted,
    fontSize: 9,
    marginTop: 2,
  },
  chartLegendRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  chartLegendItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    maxWidth: 140,
  },
  chartLegendSwatch: {
    width: 10,
    height: 10,
    borderRadius: 2,
  },
  chartLegendText: {
    color: COLORS.muted,
    fontSize: 10,
  },
  quickActionsRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  quickActionButton: {
    backgroundColor: COLORS.cardAlt,
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderRadius: 10,
  },
  quickActionButtonActive: {
    backgroundColor: COLORS.accent,
  },
  quickActionText: {
    color: COLORS.text,
    fontWeight: "700",
    fontSize: 11,
    textTransform: "uppercase",
    letterSpacing: 0.4,
  },
  quickActionTextActive: {
    color: COLORS.ink,
  },
  recentActivityScroll: {
    maxHeight: 420,
  },
  recentGroup: {
    marginTop: 10,
  },
  recentGroupTitle: {
    color: COLORS.text,
    fontWeight: "700",
    marginBottom: 6,
  },
  fabButton: {
    position: "absolute",
    right: 18,
    bottom: 130,
    width: 54,
    height: 54,
    borderRadius: 27,
    backgroundColor: COLORS.accent,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#000",
    shadowOpacity: 0.22,
    shadowRadius: 8,
    elevation: 6,
  },
  fabButtonText: {
    color: COLORS.ink,
    fontSize: 28,
    fontWeight: "800",
    marginTop: -2,
  },
  screenTimeBadge: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    backgroundColor: "rgba(34, 197, 94, 0.18)",
    borderWidth: 1,
    borderColor: "rgba(34, 197, 94, 0.5)",
    borderRadius: 999,
    paddingVertical: 3,
    paddingHorizontal: 8,
  },
  screenTimeBadgeText: {
    color: COLORS.olive,
    fontSize: 11,
    fontWeight: "800",
  },
  categorySectionHeader: {
    width: "100%",
    color: COLORS.text,
    fontSize: 14,
    fontWeight: "800",
    textTransform: "uppercase",
    letterSpacing: 0.6,
    marginTop: 8,
    marginBottom: -4,
  },
  sportsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "flex-start",
    gap: 12,
    width: "100%",
  },
  sortRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginBottom: 10,
  },
  sortButton: {
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 999,
    backgroundColor: COLORS.cardAlt,
    borderWidth: 1,
    borderColor: COLORS.cardAlt,
  },
  sortButtonActive: {
    backgroundColor: COLORS.accent,
    borderColor: COLORS.accent,
  },
  sortButtonText: {
    color: COLORS.muted,
    fontSize: 12,
    fontWeight: "600",
  },
  sortButtonTextActive: {
    color: COLORS.white,
  },
  backButton: {
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 6,
    backgroundColor: COLORS.cardAlt,
    marginRight: 12,
  },
  backText: {
    color: COLORS.text,
    fontWeight: "600",
  },
  headerTitleRow: {
    flexDirection: "row",
    alignItems: "center",
  },
  headerIcon: {
    fontSize: 20,
    marginRight: 8,
  },
  headerTitle: {
    fontSize: 18,
    color: COLORS.text,
    fontWeight: "700",
  },
  iconButton: {
    backgroundColor: COLORS.cardAlt,
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderRadius: 8,
  },
  trackingArea: {
    flex: 1,
    marginTop: 8,
    marginBottom: 10,
    borderRadius: 18,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: "rgba(148, 163, 184, 0.2)",
    alignItems: "center",
    justifyContent: "center",
    padding: 14,
  },
  tapTrackingArea: {
    width: "100%",
    alignItems: "center",
    justifyContent: "center",
  },
  timeSessionHighlight: {
    width: "100%",
    marginBottom: 10,
    borderRadius: 18,
    paddingVertical: 10,
    paddingHorizontal: 16,
    alignItems: "center",
    borderWidth: 1,
  },
  timeSessionHighlightActive: {
    backgroundColor: "rgba(20, 184, 166, 0.16)",
    borderColor: "rgba(45, 212, 191, 0.45)",
    shadowColor: "rgba(45, 212, 191, 0.3)",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.3,
    shadowRadius: 18,
    elevation: 5,
  },
  timeSessionHighlightRecent: {
    backgroundColor: "rgba(245, 158, 11, 0.12)",
    borderColor: "rgba(245, 158, 11, 0.32)",
  },
  timeSessionHighlightLabel: {
    color: COLORS.muted,
    fontSize: 11,
    fontWeight: "700",
    textTransform: "uppercase",
    letterSpacing: 0.8,
  },
  timeSessionHighlightValue: {
    marginTop: 6,
    color: COLORS.text,
    fontSize: 34,
    fontWeight: "800",
    letterSpacing: 0.3,
  },
  timeSessionHighlightMeta: {
    marginTop: 4,
    color: COLORS.muted,
    fontSize: 12,
  },
  timeSessionResumeButton: {
    marginTop: 12,
    alignSelf: "stretch",
    width: "100%",
  },
  weightEntryArea: {
    marginTop: 8,
    marginBottom: 10,
    borderRadius: 18,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: "rgba(148, 163, 184, 0.2)",
    padding: 14,
    alignItems: "stretch",
  },
  weightTopCounter: {
    alignItems: "center",
    marginBottom: 8,
  },
  weightTopHelper: {
    marginTop: 2,
  },
  weightFieldsRow: {
    flexDirection: "row",
    gap: 12,
  },
  weightField: {
    flex: 1,
  },
  weightFieldLabel: {
    color: COLORS.muted,
    fontSize: 12,
    marginBottom: 4,
  },
  weightFieldInput: {
    marginBottom: 0,
  },
  weightPreviewText: {
    color: COLORS.muted,
  },
  weightPreviewRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginTop: 10,
    marginBottom: 8,
  },
  weightSummaryRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 12,
    marginBottom: 12,
  },
  weightSummaryColumn: {
    flex: 1,
  },
  weightSummaryLabel: {
    color: COLORS.muted,
    fontSize: 12,
    marginBottom: 4,
  },
  weightSummaryValue: {
    color: COLORS.text,
    fontSize: 32,
    fontWeight: "700",
  },
  weightHistoryCard: {
    marginTop: 10,
    padding: 14,
    borderRadius: 14,
    backgroundColor: COLORS.cardAlt,
    borderWidth: 1,
    borderColor: "rgba(148, 163, 184, 0.12)",
  },
  weightHistoryScroll: {
    maxHeight: 260,
  },
  weightHistoryDayGroup: {
    marginTop: 10,
  },
  weightHistoryDayHeader: {
    flexDirection: "row",
    alignItems: "baseline",
    justifyContent: "space-between",
    gap: 8,
    marginBottom: 6,
  },
  weightHistoryDateLabel: {
    color: COLORS.muted,
    fontSize: 11,
    fontWeight: "700",
    textTransform: "uppercase",
    letterSpacing: 0.4,
  },
  weightHistoryDayTotal: {
    color: COLORS.text,
    fontSize: 12,
    fontWeight: "700",
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 8,
    overflow: "hidden",
  },
  weightHistoryDayTotalUp: {
    backgroundColor: "rgba(34, 197, 94, 0.28)",
  },
  weightHistoryDayTotalDown: {
    backgroundColor: "rgba(249, 115, 22, 0.22)",
  },
  weightHistoryRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 8,
    paddingHorizontal: 4,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(148, 163, 184, 0.15)",
  },
  weightHistoryRowLast: {
    borderBottomWidth: 0,
  },
  weightHistoryTime: {
    color: COLORS.muted,
    fontSize: 12,
  },
  weightHistorySetTotal: {
    color: COLORS.accent,
    fontWeight: "700",
    fontSize: 12,
  },
  weightHistorySet: {
    color: COLORS.text,
    fontWeight: "700",
    fontSize: 13,
    paddingVertical: 4,
    paddingHorizontal: 10,
    borderRadius: 999,
    backgroundColor: "rgba(148, 163, 184, 0.14)",
    overflow: "hidden",
  },
  weightHistorySetColumn: {
    flexDirection: "column",
    alignItems: "flex-start",
    gap: 4,
  },
  counterValue: {
    fontSize: 44,
    color: COLORS.text,
    fontWeight: "700",
    textAlign: "center",
    letterSpacing: 0.4,
  },
  plusSign: {
    fontSize: 54,
    lineHeight: 60,
    color: COLORS.accent,
    marginTop: 0,
  },
  helperText: {
    marginTop: 12,
    color: COLORS.muted,
    textAlign: "center",
    lineHeight: 18,
  },
  trackingHelperText: {
    textAlign: "center",
  },
  voiceRow: {
    marginTop: 16,
    alignItems: "center",
    width: "100%",
    gap: 8,
  },
  voiceButton: {
    width: "100%",
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "rgba(148, 163, 184, 0.3)",
    backgroundColor: "rgba(15, 23, 42, 0.65)",
    paddingVertical: 12,
    paddingHorizontal: 16,
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
  },
  voiceButtonActive: {
    borderColor: COLORS.accent,
    backgroundColor: COLORS.accent,
  },
  voiceButtonContent: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  voiceButtonIcon: {
    fontSize: 26,
  },
  voiceButtonLabel: {
    color: COLORS.text,
    fontSize: 16,
    fontWeight: "600",
  },
  voiceButtonLabelActive: {
    color: COLORS.white,
  },
  voiceButtonStatus: {
    marginTop: 4,
    color: COLORS.muted,
    fontSize: 13,
    textAlign: "center",
  },
  voiceButtonStatusError: {
    color: COLORS.danger,
  },
  voiceHint: {
    color: COLORS.muted,
    textAlign: "center",
    fontSize: 13,
    maxWidth: "70%",
    alignSelf: "center",
  },
  manualEntryContainer: {
    marginTop: 10,
    width: "100%",
    alignItems: "stretch",
    backgroundColor: "rgba(15, 23, 42, 0.55)",
    borderRadius: 14,
    padding: 10,
    borderWidth: 1,
    borderColor: "rgba(148, 163, 184, 0.2)",
  },
  manualEntryLabel: {
    color: COLORS.muted,
    fontSize: 11,
    fontWeight: "700",
    marginBottom: 8,
    textTransform: "uppercase",
    letterSpacing: 0.6,
  },
  manualEntryButton: {
    alignSelf: "stretch",
    marginTop: 6,
  },
  manualEntryActions: {
    flexDirection: "row",
    gap: 10,
    marginTop: 6,
    alignItems: "stretch",
  },
  manualEntryActionButton: {
    flex: 1,
    width: "auto",
    marginTop: 0,
  },
  manualTimeOpenButton: {
    marginTop: 18,
    alignSelf: "stretch",
    width: "100%",
  },
  manualEntryHelper: {
    marginTop: 6,
    color: COLORS.muted,
    fontSize: 12,
    textAlign: "center",
    lineHeight: 16,
  },
  manualEntryPreview: {
    marginTop: 6,
    color: COLORS.text,
    fontSize: 13,
    textAlign: "center",
    fontWeight: "600",
  },
  manualRepsInput: {
    textAlign: "center",
  },
  manualTimeInputsRow: {
    flexDirection: "row",
    gap: 12,
  },
  manualTimeInputWrap: {
    flex: 1,
  },
  manualTimeInputLabel: {
    color: COLORS.muted,
    fontSize: 11,
    fontWeight: "700",
    marginBottom: 4,
    textTransform: "uppercase",
    letterSpacing: 0.4,
  },
  manualTimeInput: {
    marginBottom: 0,
    textAlign: "center",
  },
  timerRow: {
    flexDirection: "row",
    marginTop: 14,
    width: "100%",
    justifyContent: "center",
    alignItems: "center",
  },
  timePrimaryActionButton: {
    alignSelf: "center",
    minWidth: 180,
  },
  sportCard: {
    backgroundColor: "rgba(30, 41, 59, 0.9)",
    borderRadius: 12,
    padding: 8,
    marginBottom: 4,
    position: "relative",
    borderWidth: 1,
    borderColor: "rgba(148, 163, 184, 0.35)",
    borderTopWidth: 2,
    borderTopColor: COLORS.accent,
    shadowColor: "#000",
    shadowOpacity: 0.2,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 8 },
    elevation: 7,
  },
  hiddenCard: {
    backgroundColor: "rgba(148, 163, 184, 0.12)",
    borderColor: "rgba(148, 163, 184, 0.2)",
    marginTop: 8,
    opacity: 0.72,
  },
  sportInfo: {
    marginBottom: 6,
    alignItems: "stretch",
  },
  sportBodyPressable: {
    flexGrow: 1,
  },
  sportName: {
    fontSize: 20,
    fontWeight: "700",
    color: COLORS.text,
    textAlign: "center",
    paddingHorizontal: 6,
    flexWrap: "wrap",
    flexShrink: 1,
    width: "100%",
  },
  sportNameMatchedHint: {
    fontSize: 11,
    color: COLORS.amber,
    textAlign: "center",
    marginTop: -2,
  },
  sportBadges: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
  },
  sportBadge: {
    backgroundColor: COLORS.cardAlt,
    borderRadius: 999,
    paddingVertical: 2,
    paddingHorizontal: 6,
  },
  sportBadgeText: {
    color: COLORS.text,
    fontSize: 10,
    fontWeight: "700",
  },
  sportGridContent: {
    width: "100%",
    gap: 6,
  },
  sportGridRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 2,
  },
  sportGridColumnLeft: {
    width: "25%",
    alignItems: "flex-start",
    justifyContent: "center",
  },
  sportGridColumnCenter: {
    width: "45%",
    alignItems: "center",
    justifyContent: "center",
  },
  sportGridColumnRight: {
    width: "30%",
    alignItems: "flex-end",
    justifyContent: "center",
  },
  sportCounterCenter: {
    alignItems: "center",
    justifyContent: "center",
  },
  sportIcon: {
    fontSize: 18,
  },
  sportMeta: {
    marginTop: 4,
    color: COLORS.muted,
  },
  counterRow: {
    flexDirection: "row",
    gap: 8,
    marginBottom: 0,
    justifyContent: "center",
  },
  counterBlock: {
    flex: 1,
    backgroundColor: COLORS.white,
    borderRadius: 6,
    paddingVertical: 6,
    alignItems: "center",
  },
  statsCounterBlock: {
    maxWidth: 220,
    borderRadius: 12,
    paddingVertical: 10,
    paddingHorizontal: 16,
    backgroundColor: "rgba(255, 255, 255, 0.96)",
  },
  counterLabel: {
    color: "#1f1b16",
    fontSize: 10,
    textTransform: "uppercase",
    letterSpacing: 0.6,
  },
  statsCounterLabel: {
    fontSize: 11,
    letterSpacing: 0.8,
  },
  counterValueSmall: {
    color: "#14110c",
    fontSize: 18,
    fontWeight: "700",
    marginTop: 2,
  },
  statsCounterValueSmall: {
    fontSize: 22,
  },
  counterUnit: {
    color: "#3a332a",
    fontSize: 10,
    marginTop: 2,
  },
  statsCounterUnit: {
    fontSize: 11,
  },
  rateLabel: {
    color: COLORS.muted,
    marginBottom: 6,
  },
  statsCard: {
    marginTop: 8,
    backgroundColor: COLORS.card,
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: "rgba(148, 163, 184, 0.25)",
  },
  statsActionsRow: {
    flexDirection: "row",
    justifyContent: "flex-end",
    gap: 10,
    marginBottom: 10,
  },
  statsActionButton: {
    backgroundColor: COLORS.cardAlt,
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 8,
  },
  statsActionButtonDanger: {
    backgroundColor: "rgba(239, 68, 68, 0.12)",
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 8,
  },
  editEntriesText: {
    color: COLORS.text,
    fontWeight: "600",
    fontSize: 12,
  },
  deleteAllButton: {
    position: "absolute",
    bottom: 24,
    right: 16,
    backgroundColor: COLORS.danger,
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 8,
    zIndex: 20,
  },
  resetDataButton: {
    backgroundColor: COLORS.danger,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 8,
    alignItems: "center",
    marginTop: 10,
  },
  deleteAllText: {
    color: COLORS.white,
    fontWeight: "700",
    fontSize: 12,
  },
  calendarMonth: {
    marginTop: 16,
    backgroundColor: COLORS.surface,
    borderRadius: 10,
    padding: 12,
  },
  calendarMonthTitle: {
    color: COLORS.text,
    fontSize: 14,
    fontWeight: "700",
    marginBottom: 8,
  },
  calendarHeaderRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 6,
  },
  calendarWeekLabel: {
    width: "14.28%",
    textAlign: "center",
    color: COLORS.muted,
    fontSize: 10,
  },
  calendarGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
  },
  calendarSpacer: {
    width: "14.28%",
    height: 46,
  },
  calendarCell: {
    width: "14.28%",
    height: 46,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 6,
    backgroundColor: COLORS.card,
    marginBottom: 6,
  },
  overallMonth: {
    marginTop: 16,
    backgroundColor: COLORS.surface,
    borderRadius: 10,
    padding: 12,
  },
  overallWeekRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 6,
  },
  overallDayCell: {
    width: "14.28%",
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 6,
    backgroundColor: COLORS.card,
    paddingVertical: 6,
  },
  overallDayCellToday: {
    borderWidth: 1,
    borderColor: COLORS.accent,
  },
  overallDayCellOut: {
    opacity: 0.4,
  },
  overallWeekday: {
    color: COLORS.muted,
    fontSize: 9,
    textTransform: "uppercase",
  },
  overallDayNumber: {
    color: COLORS.text,
    fontSize: 14,
    fontWeight: "700",
  },
  overallDayValue: {
    color: COLORS.white,
    fontSize: 9,
    marginTop: 2,
  },
  calendarDayText: {
    color: COLORS.text,
    fontSize: 11,
    fontWeight: "700",
  },
  calendarValueText: {
    color: COLORS.white,
    fontSize: 10,
  },
  calendarEditOverlay: {
    ...StyleSheet.absoluteFillObject,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(239, 68, 68, 0.18)",
    borderRadius: 6,
  },
  calendarEditMinus: {
    color: "rgba(239, 68, 68, 0.85)",
    fontSize: 18,
    fontWeight: "800",
  },
  modalOverlay: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: COLORS.overlay,
    alignItems: "center",
    justifyContent: "center",
    padding: 16,
    zIndex: 30,
  },
  modalCard: {
    backgroundColor: COLORS.modalSurface,
    borderRadius: 12,
    padding: 16,
    width: "100%",
  },
  modalHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 8,
  },
  colorBadgeButton: {
    padding: 6,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "rgba(248, 250, 252, 0.3)",
  },
  colorBadge: {
    width: 20,
    height: 20,
    borderRadius: 6,
    backgroundColor: COLORS.accent,
  },
  colorPickerCard: {
    maxWidth: 480,
    width: "100%",
  },
  manualTimeModalCard: {
    maxWidth: 520,
    width: "100%",
  },
  manualTimeModalBody: {
    marginTop: 4,
  },
  colorPickerGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "flex-start",
    marginBottom: 10,
    marginTop: 6,
  },
  colorPickerSwatch: {
    width: 48,
    height: 48,
    borderRadius: 14,
    borderWidth: 2,
    borderColor: "transparent",
    marginBottom: 8,
    marginRight: 8,
  },
  colorPickerSwatchActive: {
    borderColor: COLORS.white,
  },
  tutorialPortal: {
    ...StyleSheet.absoluteFillObject,
    pointerEvents: "box-none",
    zIndex: 50,
  },
  modalTitle: {
    color: COLORS.text,
    fontSize: 16,
    fontWeight: "700",
    marginBottom: 4,
  },
  modalSubtitle: {
    color: COLORS.muted,
    marginBottom: 10,
  },
  categoryListScroll: {
    maxHeight: 320,
    marginBottom: 12,
  },
  categoryRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(148, 163, 184, 0.15)",
    gap: 10,
  },
  categoryRowNameButton: {
    flex: 1,
  },
  categoryRowName: {
    color: COLORS.text,
    fontSize: 15,
    fontWeight: "700",
  },
  categoryRowCount: {
    color: COLORS.muted,
    fontSize: 12,
    marginTop: 2,
  },
  categoryRowActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  categoryRowConfirm: {
    color: COLORS.olive,
    fontSize: 18,
    fontWeight: "800",
  },
  categoryRenameInput: {
    flex: 1,
    marginBottom: 0,
  },
  categoryAddRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 12,
  },
  categoryAddInput: {
    flex: 1,
    marginBottom: 0,
  },
  categoryAddButton: {
    paddingHorizontal: 18,
  },
  categoryDeleteWarningTitle: {
    color: COLORS.ember,
  },
  categoryDeleteChoiceRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginTop: 8,
  },
  categoryDeleteButtonDisabled: {
    opacity: 0.5,
  },
  difficultyFormulaList: {
    marginTop: 4,
    gap: 8,
  },
  difficultyFormulaRow: {
    backgroundColor: COLORS.cardAlt,
    borderRadius: 10,
    paddingVertical: 6,
    paddingHorizontal: 8,
    borderWidth: 1,
    borderColor: "rgba(148, 163, 184, 0.3)",
  },
  difficultyFormulaLabel: {
    color: COLORS.muted,
    fontSize: 10,
    fontWeight: "700",
    textTransform: "uppercase",
    letterSpacing: 0.6,
    marginBottom: 4,
    textAlign: "center",
  },
  difficultyFormulaValue: {
    color: COLORS.text,
    fontSize: 12,
    fontWeight: "700",
    textAlign: "center",
  },
  modalUnit: {
    color: COLORS.muted,
    marginTop: -6,
    marginBottom: 6,
  },
  modalActions: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 10,
    marginTop: 10,
  },
  tipsCard: {
    backgroundColor: COLORS.card,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.accentDark,
    marginBottom: 20,
    overflow: "hidden",
  },
  tipsHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 12,
    paddingHorizontal: 14,
  },
  tipsIconBubble: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: "rgba(245, 158, 11, 0.18)",
    alignItems: "center",
    justifyContent: "center",
  },
  tipsIcon: {
    fontSize: 18,
  },
  tipsHeaderTextColumn: {
    flex: 1,
  },
  tipsEyebrow: {
    color: COLORS.accent,
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 0.4,
    textTransform: "uppercase",
  },
  tipsHeaderTitle: {
    color: COLORS.text,
    fontSize: 15,
    fontWeight: "700",
    marginTop: 2,
  },
  tipsChevron: {
    color: COLORS.text,
    fontSize: 20,
    fontWeight: "700",
    width: 20,
    textAlign: "center",
  },
  tipsBody: {
    paddingHorizontal: 14,
    paddingBottom: 14,
    gap: 10,
  },
  tipsText: {
    color: COLORS.muted,
    fontSize: 14,
    lineHeight: 20,
  },

  creditStatsBar: {
    flexDirection: "row",
    height: 6,
    borderRadius: 3,
    overflow: "hidden",
    backgroundColor: COLORS.cardAlt,
  },
  creditStatsBarSport: {
    backgroundColor: "#4ade80",
  },
  creditStatsBarCredit: {
    backgroundColor: COLORS.accent,
  },
  creditStatsLegend: {
    flexDirection: "row",
    justifyContent: "space-between",
    flexWrap: "wrap",
    gap: 6,
  },
  creditStatsSport: {
    color: "#4ade80",
    fontSize: 11,
    fontWeight: "700",
  },
  creditStatsCredit: {
    color: COLORS.accent,
    fontSize: 11,
    fontWeight: "700",
  },
  creditSettingRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
    marginTop: 8,
  },
  creditStepper: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  creditStepperButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: COLORS.cardAlt,
    alignItems: "center",
    justifyContent: "center",
  },
  creditStepperButtonText: {
    color: COLORS.text,
    fontSize: 18,
    fontWeight: "700",
  },
  creditStepperValue: {
    color: COLORS.text,
    fontWeight: "700",
    minWidth: 52,
    textAlign: "center",
  },
  creditGoalTitle: {
    marginTop: 10,
    marginBottom: 4,
  },
  creditGoalOption: {
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.cardAlt,
    padding: 10,
    marginTop: 6,
    gap: 2,
  },
  creditGoalOptionActive: {
    borderColor: COLORS.accent,
    backgroundColor: "rgba(245, 158, 11, 0.12)",
  },
  creditGoalOptionTitle: {
    color: COLORS.text,
    fontWeight: "700",
  },
  creditGoalOptionTitleActive: {
    color: COLORS.accent,
  },
  creditGoalOptionText: {
    color: COLORS.muted,
    fontSize: 12,
  },
  tipsSection: {
    gap: 8,
  },
  tipsSectionTitle: {
    color: COLORS.text,
    fontSize: 13,
    fontWeight: "700",
  },
  tipsProgressRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  tipsProgressLabel: {
    color: COLORS.text,
    fontSize: 14,
    flexShrink: 1,
  },
  tipsProgressValue: {
    color: "#4ade80",
    fontSize: 13,
    fontWeight: "700",
  },
  tipsHint: {
    color: COLORS.muted,
    fontSize: 11,
  },
  tipsFact: {
    backgroundColor: COLORS.cardAlt,
    borderRadius: 12,
    padding: 10,
    gap: 2,
  },
  tipsFactTitle: {
    color: COLORS.text,
    fontSize: 12,
    fontWeight: "700",
  },
  tipsFactText: {
    color: COLORS.muted,
    fontSize: 13,
    lineHeight: 18,
  },
  tipsActions: {
    flexDirection: "row",
    gap: 8,
  },
  tipsPrimaryButton: {
    flex: 1,
    backgroundColor: COLORS.accent,
    borderRadius: 12,
    paddingVertical: 10,
    paddingHorizontal: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  tipsButtonDisabled: {
    opacity: 0.5,
  },
  tipsPrimaryButtonText: {
    color: COLORS.background,
    fontWeight: "700",
    textAlign: "center",
  },
  tipsSecondaryButton: {
    borderRadius: 12,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: "rgba(148, 163, 184, 0.3)",
    alignItems: "center",
    justifyContent: "center",
  },
  tipsSecondaryButtonText: {
    color: COLORS.muted,
    fontWeight: "600",
    fontSize: 12,
  },
  aiInfoWrapper: {
    marginTop: 12,
  },
  inlineInfoPopup: {
    marginTop: 8,
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: COLORS.cardAlt,
    backgroundColor: COLORS.card,
    shadowColor: "#000",
    shadowOpacity: 0.1,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 3 },
    elevation: 3,
  },
  inlineInfoPopupTitle: {
    color: COLORS.text,
    fontWeight: "700",
    marginBottom: 6,
  },
  inlineInfoPopupText: {
    color: COLORS.muted,
    fontSize: 13,
    marginBottom: 10,
  },
  statsTitle: {
    color: COLORS.muted,
    marginBottom: 6,
  },
  statsValue: {
    color: COLORS.text,
    fontSize: 22,
    fontWeight: "700",
  },
  statsMeta: {
    marginTop: 6,
    color: COLORS.muted,
  },
  sportTopRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 8,
  },
  sportTopIconsLeft: {
    flexDirection: "row",
    gap: 6,
    width: 64,
    justifyContent: "flex-start",
    alignItems: "center",
  },
  sportTopTitleCenter: {
    flex: 1,
    alignItems: "center",
  },
  sportTopIconsRight: {
    flexDirection: "row",
    gap: 6,
    width: 64,
    justifyContent: "flex-end",
    alignItems: "center",
  },
  sportTitleCenterRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    justifyContent: "center",
  },
  sportTitleTextColumn: {
    flex: 1,
    minWidth: 0,
    alignItems: "center",
    justifyContent: "center",
    width: "100%",
  },
  sportTitleTextRow: {
    flexDirection: "row",
    alignItems: "baseline",
    justifyContent: "center",
    minWidth: 0,
    flexWrap: "wrap",
    width: "100%",
  },
  sportCategory: {
    color: COLORS.muted,
    fontSize: 12,
    textTransform: "capitalize",
    marginLeft: 6,
    flexShrink: 0,
  },
  titleSideSlot: {
    alignItems: "center",
    justifyContent: "center",
    minWidth: 0,
  },
  iconAction: {
    backgroundColor: COLORS.cardAlt,
    borderRadius: 4,
    paddingHorizontal: 4,
    paddingVertical: 3,
    minWidth: 22,
    alignItems: "center",
  },
  iconActionWithLabel: {
    flexDirection: "row",
    gap: 4,
    paddingHorizontal: 6,
  },
  iconActionText: {
    color: COLORS.text,
    fontSize: 11,
    fontWeight: "700",
  },
  iconActionLabel: {
    color: COLORS.text,
    fontSize: 10,
    fontWeight: "700",
  },
  sportCounterBlock: {
    flex: 0,
    minWidth: 90,
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 12,
    backgroundColor: COLORS.white,
  },
  widgetButton: {
    minWidth: 70,
    borderRadius: 999,
    paddingVertical: 4,
    paddingHorizontal: 10,
    marginBottom: 0,
    alignItems: "center",
    justifyContent: "center",
  },
  widgetButtonContent: {
    alignItems: "center",
  },
  widgetGlyphGrid: {
    width: 18,
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "center",
  },
  widgetGlyphSquare: {
    width: 6,
    height: 6,
    margin: 1,
    borderRadius: 1,
  },
  moveButtonColumn: {
    justifyContent: "flex-end",
    alignItems: "flex-end",
    gap: 2,
  },
  moveButtonArrow: {
    marginTop: 2,
  },
  moveActionsRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 6,
    width: "100%",
  },
  earnedTimeTextRight: {
    color: COLORS.muted,
    fontSize: 12,
    marginTop: 0,
    textAlign: "left",
    flex: 1,
    flexWrap: "wrap",
    flexShrink: 1,
  },
  primaryButton: {
    backgroundColor: COLORS.ember,
    paddingVertical: 5,
    paddingHorizontal: 8,
    borderRadius: 5,
    alignItems: "center",
  },
  detailPrimaryButton: {
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 12,
  },
  detailSecondaryButton: {
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 12,
  },
  detailAccentButton: {
    backgroundColor: COLORS.teal,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: COLORS.tealDark,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.45,
    shadowRadius: 16,
    elevation: 6,
  },
  detailAccentButtonText: {
    color: COLORS.white,
    fontSize: 14,
    fontWeight: "700",
    letterSpacing: 0.5,
    textAlign: "center",
  },
  trackButtonTop: {
    alignSelf: "stretch",
    width: "100%",
    marginBottom: 8,
  },
  fullWidthButton: {
    alignSelf: "stretch",
    width: "100%",
  },
  primaryButtonText: {
    color: COLORS.white,
    fontWeight: "600",
    fontSize: 11,
  },
  detailPrimaryButtonText: {
    fontSize: 14,
    letterSpacing: 0.2,
    textAlign: "center",
    lineHeight: 18,
  },
  detailSecondaryButtonText: {
    fontSize: 14,
    letterSpacing: 0.2,
    textAlign: "center",
    lineHeight: 18,
  },
  secondaryButton: {
    backgroundColor: COLORS.cardAlt,
    paddingVertical: 5,
    paddingHorizontal: 8,
    borderRadius: 5,
    alignItems: "center",
  },
  secondaryButtonText: {
    color: COLORS.text,
    fontWeight: "600",
    fontSize: 11,
  },
  editSportButton: {
    alignSelf: "center",
    paddingVertical: 7,
    paddingHorizontal: 14,
    borderRadius: 999,
    backgroundColor: "rgba(30, 41, 59, 0.85)",
    borderWidth: 1,
    borderColor: "rgba(148, 163, 184, 0.25)",
  },
  editSportButtonContent: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  editSportButtonText: {
    color: COLORS.text,
    fontWeight: "600",
    fontSize: 12,
    letterSpacing: 0.2,
  },
  widgetButtonText: {
    textAlign: "center",
    fontSize: 11,
    lineHeight: 14,
  },
  dangerButton: {
    backgroundColor: COLORS.danger,
    paddingVertical: 5,
    paddingHorizontal: 8,
    borderRadius: 5,
  },
  detailDangerButton: {
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 10,
  },
  detailDangerAccentButton: {
    backgroundColor: COLORS.danger,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "rgba(239, 68, 68, 0.4)",
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.4,
    shadowRadius: 12,
    elevation: 5,
  },
  resumeActionRow: {
    flexDirection: "row",
    gap: 10,
    alignItems: "stretch",
    justifyContent: "space-between",
    width: "100%",
    alignSelf: "stretch",
  },
  resumeButton: {
    flex: 1,
    justifyContent: "center",
    minHeight: 44,
  },
  addCard: {
    backgroundColor: COLORS.cardAlt,
    borderRadius: 8,
    padding: 12,
    marginTop: 16,
  },
  addTitle: {
    fontSize: 16,
    color: COLORS.text,
    marginBottom: 12,
    fontWeight: "600",
  },
  input: {
    backgroundColor: COLORS.surface,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: COLORS.text,
    marginBottom: 10,
  },
  searchInput: {
    backgroundColor: COLORS.surface,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: COLORS.text,
    marginBottom: 10,
  },
  searchInputWrapper: {
    position: "relative",
    justifyContent: "center",
  },
  searchInputWithClear: {
    paddingRight: 40,
  },
  searchInputClearButton: {
    position: "absolute",
    right: 10,
    top: 0,
    bottom: 10,
    width: 24,
    alignItems: "center",
    justifyContent: "center",
  },
  iconRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 10,
  },
  iconPreview: {
    fontSize: 20,
  },
  standardSuggestionWindow: {
    marginBottom: 12,
    height: 150,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "rgba(148, 163, 184, 0.4)",
    padding: 12,
    backgroundColor: COLORS.card,
  },
  suggestionsHeader: {
    marginBottom: 6,
    color: COLORS.muted,
    fontSize: 12,
    fontWeight: "600",
  },
  suggestionListContainer: {
    flex: 1,
  },
  suggestionList: {
    gap: 6,
  },
  suggestionItem: {
    backgroundColor: COLORS.surface,
    borderRadius: 10,
    padding: 10,
  },
  suggestionItemActive: {
    borderWidth: 1,
    borderColor: COLORS.accent,
  },
  suggestionMain: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  suggestionIcon: {
    fontSize: 18,
  },
  suggestionLabel: {
    color: COLORS.text,
    fontWeight: "600",
  },
  suggestionMeta: {
    color: COLORS.muted,
    fontSize: 11,
  },
  customSuggestionButton: {
    marginTop: 6,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: COLORS.cardAlt,
    paddingVertical: 8,
    alignItems: "center",
  },
  customSuggestionButtonText: {
    color: COLORS.accent,
    fontWeight: "700",
    letterSpacing: 0.3,
  },
  customSuggestionButtonActive: {
    backgroundColor: COLORS.success,
    borderColor: COLORS.success,
  },
  customSuggestionButtonTextActive: {
    color: COLORS.background,
  },
  typeRow: {
    flexDirection: "row",
    gap: 8,
    marginBottom: 12,
  },
  typeHeaderRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 6,
  },
  typeHeaderTitle: {
    color: COLORS.text,
    fontWeight: "600",
  },
  infoButton: {
    width: 30,
    height: 30,
    borderRadius: 15,
    borderWidth: 1,
    borderColor: COLORS.cardAlt,
    alignItems: "center",
    justifyContent: "center",
  },
  infoButtonText: {
    color: COLORS.text,
    fontWeight: "700",
  },
  typeButton: {
    flex: 1,
    backgroundColor: COLORS.surface,
    paddingVertical: 10,
    borderRadius: 10,
    alignItems: "center",
  },
  typeButtonActive: {
    backgroundColor: COLORS.accent,
  },
  typeButtonText: {
    color: COLORS.text,
    fontWeight: "600",
  },
  typeButtonTextActive: {
    color: COLORS.white,
  },
  weightToggleRow: {
    marginBottom: 8,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  weightToggleButton: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderColor: COLORS.cardAlt,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 10,
  },
  weightToggleButtonActive: {
    borderColor: COLORS.accent,
    backgroundColor: "rgba(245, 158, 11, 0.12)",
  },
  weightToggleIcon: {
    width: 18,
    height: 18,
    borderRadius: 4,
    borderWidth: 1,
    borderColor: "rgba(148, 163, 184, 0.6)",
    alignItems: "center",
    justifyContent: "center",
  },
  weightToggleIconActive: {
    borderColor: COLORS.accent,
    backgroundColor: COLORS.accent,
  },
  weightToggleIconText: {
    color: COLORS.white,
    fontSize: 12,
    fontWeight: "700",
  },
  weightToggleLabel: {
    color: COLORS.text,
    fontWeight: "600",
  },
  sliderSection: {
    marginBottom: 12,
    marginTop: 10,
  },
  difficultyHeaderRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 6,
  },
  difficultyHeaderActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  difficultyHeaderValue: {
    color: COLORS.text,
    fontWeight: "700",
    fontSize: 16,
  },
  difficultyBarWrapper: {
    marginTop: 10,
    marginBottom: 4,
  },
  difficultyBarTrack: {
    height: 8,
    borderRadius: 999,
    backgroundColor: "rgba(148, 163, 184, 0.2)",
    overflow: "hidden",
  },
  difficultyBarFill: {
    height: "100%",
    borderRadius: 999,
    backgroundColor: COLORS.accent,
  },
  difficultyButtonsRow: {
    flexDirection: "row",
    gap: 8,
    marginTop: 6,
  },
  difficultyButton: {
    flex: 1,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: COLORS.cardAlt,
    paddingVertical: 10,
    alignItems: "center",
  },
  difficultyButtonText: {
    color: COLORS.text,
    fontWeight: "700",
    fontSize: 18,
  },
  difficultyButtonDisabled: {
    borderColor: "rgba(148, 163, 184, 0.35)",
    backgroundColor: "rgba(148, 163, 184, 0.08)",
  },
  difficultyButtonTextDisabled: {
    color: "rgba(148, 163, 184, 0.65)",
  },
  lockNotice: {
    marginTop: 6,
  },
  feedbackButtonBelowNav: {
    marginTop: 0,
    marginBottom: 12,
  },
  feedbackButton: {
    marginTop: 16,
    marginBottom: 4,
    alignSelf: "center",
    paddingVertical: 10,
    paddingHorizontal: 18,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: "rgba(148, 163, 184, 0.3)",
    backgroundColor: "transparent",
  },
  feedbackButtonText: {
    color: COLORS.muted,
    fontSize: 13,
    fontWeight: "600",
  },
  lockNoticeText: {
    fontSize: 12,
    color: COLORS.muted,
  },
  hiddenSection: {
    marginTop: 20,
  },
  hiddenToggle: {
    paddingVertical: 10,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  hiddenToggleText: {
    color: COLORS.muted,
    fontWeight: "600",
  },
  hiddenToggleIcon: {
    color: COLORS.muted,
    fontWeight: "700",
    fontSize: 14,
  },
  permissionCard: {
    backgroundColor: COLORS.card,
    borderRadius: 10,
    padding: 16,
    marginBottom: 16,
  },
  permissionCardLarge: {
    backgroundColor: "rgba(245, 158, 11, 0.12)",
    borderRadius: 14,
    padding: 20,
    marginBottom: 20,
    minHeight: 200,
    borderWidth: 1,
    borderColor: COLORS.accentDark,
  },
  permissionCardCollapsed: {
    justifyContent: "center",
    minHeight: 48,
    paddingVertical: 6,
  },
  permissionHeaderRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 12,
  },
  permissionTitle: {
    color: COLORS.text,
    fontSize: 24,
    fontWeight: "700",
  },
  permissionSubtitle: {
    color: COLORS.muted,
    marginTop: 6,
    fontSize: 14,
  },
  permissionCollapsedText: {
    color: COLORS.text,
    fontSize: 16,
    fontWeight: "600",
  },
  permissionHint: {
    color: COLORS.text,
    marginTop: 8,
    fontSize: 16,
    fontWeight: "600",
  },
  permissionToggle: {
    color: COLORS.text,
    fontSize: 20,
    fontWeight: "700",
    marginLeft: 12,
  },
  permissionList: {
    marginTop: 6,
    gap: 4,
  },
  permissionItem: {
    backgroundColor: COLORS.cardAlt,
    borderRadius: 12,
    padding: 10,
  },
  permissionItemGranted: {
    backgroundColor: "rgba(34, 197, 94, 0.22)",
    borderWidth: 1,
    borderColor: "rgba(34, 197, 94, 0.6)",
  },
  permissionItemTitle: {
    color: COLORS.text,
    fontWeight: "700",
    marginBottom: 4,
  },
  permissionItemHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 4,
  },
  permissionOptionalBadge: {
    color: COLORS.muted,
    fontSize: 11,
    textTransform: "uppercase",
    letterSpacing: 0.6,
  },
  permissionItemText: {
    color: COLORS.muted,
    marginBottom: 6,
  },
  permissionItemSteps: {
    color: COLORS.muted,
    fontSize: 12,
    marginBottom: 10,
  },
  permissionItemActions: {
    alignItems: "flex-start",
  },
  permissionActionButton: {
    backgroundColor: COLORS.danger,
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 8,
    alignItems: "center",
  },
  serviceIssueCard: {
    backgroundColor: "rgba(239, 68, 68, 0.12)",
    borderRadius: 14,
    padding: 16,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: COLORS.danger,
    gap: 8,
  },
  iosSetupCard: {
    backgroundColor: "rgba(245, 158, 11, 0.12)",
    borderColor: COLORS.accentDark,
  },
  serviceIssueTitle: {
    color: COLORS.text,
    fontSize: 18,
    fontWeight: "700",
  },
  serviceIssueText: {
    color: COLORS.text,
    fontSize: 14,
  },
  serviceIssueSteps: {
    color: COLORS.muted,
    fontSize: 13,
  },
  serviceIssueDetail: {
    color: COLORS.muted,
    fontSize: 11,
  },
  serviceIssueActions: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: 8,
    marginTop: 4,
  },
  permissionActionButtonText: {
    color: COLORS.white,
    fontWeight: "700",
    fontSize: 12,
  },
  accessibilityDisclosureOverlay: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: "rgba(0, 0, 0, 0.7)",
    justifyContent: "center",
    alignItems: "center",
    padding: 24,
  },
  accessibilityDisclosureModal: {
    width: "100%",
    maxWidth: 420,
    backgroundColor: COLORS.card,
    borderRadius: 18,
    padding: 24,
    borderWidth: 1,
    borderColor: COLORS.cardAlt,
  },
  accessibilityDisclosureTitle: {
    fontSize: 20,
    fontWeight: "700",
    color: COLORS.text,
    marginBottom: 12,
  },
  accessibilityDisclosureBody: {
    color: COLORS.muted,
    lineHeight: 20,
    marginBottom: 20,
  },
  accessibilityDisclosureActions: {
    flexDirection: "row",
    gap: 12,
  },
  accessibilityDisclosureButton: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
  },
  accessibilityDisclosurePrimary: {
    backgroundColor: COLORS.accent,
    borderColor: COLORS.accent,
  },
  accessibilityDisclosureSecondary: {
    backgroundColor: "transparent",
    borderColor: COLORS.cardAlt,
  },
  accessibilityDisclosureButtonText: {
    fontWeight: "700",
    fontSize: 14,
  },
  accessibilityDisclosurePrimaryText: {
    color: COLORS.ink,
  },
  accessibilityDisclosureSecondaryText: {
    color: COLORS.text,
  },
  infoCard: {
    backgroundColor: COLORS.card,
    borderRadius: 10,
    padding: 12,
    marginBottom: 12,
  },
  infoCardNoAlpha: {
    backgroundColor: COLORS.cardSolid,
  },
  infoCardMain: {
    position: "relative",
  },
  workoutNotification: {
    marginBottom: 12,
    borderRadius: 10,
    backgroundColor: "rgba(59, 130, 246, 0.15)",
    paddingVertical: 10,
    paddingHorizontal: 14,
  },
  workoutNotificationText: {
    color: COLORS.accent,
    fontWeight: "600",
    textAlign: "center",
  },
  workoutTimerCard: {
    alignItems: "center",
    marginBottom: 18,
    justifyContent: "center",
  },
  workoutTimerValue: {
    fontSize: 40,
    fontWeight: "700",
    color: COLORS.text,
    marginVertical: 6,
    textAlign: "center",
  },
  workoutTimerTitle: {
    textAlign: "center",
  },
  workoutTimerContent: {
    width: "100%",
    alignItems: "center",
    justifyContent: "center",
  },
  workoutTimerButton: {
    alignSelf: "stretch",
    marginTop: 8,
  },
  workoutList: {
    marginBottom: 12,
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
  },
  workoutListItem: {
    borderRadius: 10,
    backgroundColor: COLORS.cardAlt,
    paddingVertical: 12,
    paddingHorizontal: 10,
    borderWidth: 1,
    borderColor: COLORS.accent,
    alignItems: "center",
    justifyContent: "center",
    flexGrow: 1,
    flexBasis: "31%",
    minWidth: 140,
  },
  workoutListItemDisabled: {
    opacity: 0.4,
  },
  workoutListItemMain: {
    color: COLORS.text,
    fontSize: 14,
    fontWeight: "600",
    textAlign: "center",
  },
  workoutListItemMeta: {
    color: COLORS.muted,
    fontSize: 12,
    marginTop: 4,
    textAlign: "center",
  },
  workoutHistoryList: {
    marginBottom: 12,
    gap: 8,
  },
  workoutHistoryListItem: {
    backgroundColor: COLORS.card,
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: "rgba(148, 163, 184, 0.3)",
    shadowColor: "#000",
    shadowOpacity: 0.2,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 3 },
    elevation: 3,
  },
  workoutHistoryRowWrapper: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: 8,
  },
  workoutHistoryRow: {
    flex: 1,
    borderRadius: 10,
    padding: 6,
  },
  workoutHistoryRowPressed: {
    opacity: 0.6,
  },
  workoutHistoryRowTitle: {
    color: COLORS.text,
    fontWeight: "700",
  },
  workoutHistoryRowMeta: {
    color: COLORS.muted,
    fontSize: 12,
    marginTop: 2,
  },
  workoutHistoryRowStats: {
    color: COLORS.muted,
    fontSize: 12,
    marginTop: 6,
  },
  workoutHistoryContinueButton: {
    marginTop: 8,
    borderRadius: 999,
    paddingVertical: 8,
    paddingHorizontal: 14,
    alignItems: "center",
    backgroundColor: COLORS.accent,
  },
  workoutHistoryContinueButtonDisabled: {
    opacity: 0.6,
  },
  workoutHistoryContinueButtonText: {
    color: COLORS.white,
    fontWeight: "700",
    fontSize: 12,
  },
  workoutHistoryRowMain: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  workoutHistoryRowArrow: {
    color: COLORS.accent,
    fontSize: 20,
    fontWeight: "700",
  },
  workoutHistoryDelete: {
    padding: 6,
  },
  workoutDetailCard: {
    borderRadius: 12,
    backgroundColor: COLORS.card,
    padding: 12,
    marginTop: 12,
  },
  workoutDetailText: {
    color: COLORS.muted,
    marginBottom: 8,
  },
  workoutDetailRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 6,
  },
  workoutDetailLabel: {
    color: COLORS.text,
    fontWeight: "600",
  },
  workoutDetailValue: {
    color: COLORS.accent,
    fontWeight: "600",
  },
  workoutDetailModalOverlay: {
    flex: 1,
    backgroundColor: COLORS.background,
    justifyContent: "center",
    padding: 24,
  },
  workoutDetailModalCard: {
    backgroundColor: COLORS.card,
    borderRadius: 18,
    padding: 18,
  },
  workoutDetailModalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    marginBottom: 8,
  },
  detailTopRow: {
    position: "relative",
    alignItems: "center",
    justifyContent: "center",
    minHeight: 36,
    marginTop: 4,
  },
  formulaBadge: {
    position: "absolute",
    right: 0,
    top: 0,
    bottom: 0,
    maxWidth: "30%",
    justifyContent: "center",
    alignItems: "flex-end",
  },
  formulaBadgeTitle: {
    color: COLORS.muted,
    fontSize: 9,
    fontWeight: "700",
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  formulaBadgeValue: {
    color: COLORS.muted,
    fontSize: 10,
    fontWeight: "600",
  },
  formulaRateRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "center",
    marginBottom: 4,
  },
  formulaRateText: {
    color: COLORS.muted,
    fontSize: 12,
  },
  formulaRateItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginHorizontal: 4,
  },
  formulaModalOverlay: {
    flex: 1,
    backgroundColor: COLORS.background,
    justifyContent: "center",
    padding: 24,
  },
  formulaModalCard: {
    backgroundColor: COLORS.card,
    borderRadius: 18,
    padding: 18,
  },
  formulaModalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    marginBottom: 8,
  },
  formulaEquation: {
    color: COLORS.text,
    fontSize: 16,
    fontWeight: "700",
    marginBottom: 12,
  },
  formulaDetailText: {
    color: COLORS.muted,
    marginBottom: 10,
  },
  formulaFactorsRow: {
    flexDirection: "row",
    gap: 10,
    marginBottom: 12,
  },
  formulaFactorCard: {
    flex: 1,
    backgroundColor: COLORS.cardAlt,
    borderRadius: 12,
    padding: 12,
  },
  formulaFactorLabel: {
    color: COLORS.muted,
    fontSize: 11,
    fontWeight: "600",
    marginBottom: 4,
  },
  formulaFactorValue: {
    color: COLORS.accent,
    fontSize: 16,
    fontWeight: "700",
  },
  fixedTimers: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 10,
    backgroundColor: "#24324f",
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderTopWidth: 2,
    borderLeftWidth: 1,
    borderRightWidth: 1,
    borderTopColor: COLORS.accent,
    borderLeftColor: "rgba(245, 158, 11, 0.35)",
    borderRightColor: "rgba(245, 158, 11, 0.35)",
    shadowColor: "#000",
    shadowOpacity: 0.35,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: -4 },
    elevation: 16,
  },
  dockContent: {
    position: "relative",
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 12,
    gap: 8,
  },
  dockHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  dockTitle: {
    color: COLORS.accent,
    fontSize: 11,
    fontWeight: "800",
    letterSpacing: 0.6,
    textTransform: "uppercase",
  },
  dockHeaderMeta: {
    color: "#4ade80",
    fontSize: 11,
    fontWeight: "700",
  },
  dockStat: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: "rgba(15, 23, 42, 0.55)",
    borderRadius: 12,
    paddingVertical: 7,
    paddingHorizontal: 10,
  },
  dockStatText: {
    flex: 1,
  },
  dockStatValue: {
    color: COLORS.text,
    fontSize: 17,
    fontWeight: "800",
  },
  dockStatLabel: {
    color: COLORS.muted,
    fontSize: 10,
    fontWeight: "600",
  },
  dockStatSub: {
    color: COLORS.muted,
    fontSize: 9,
  },
  dockSection: {
    gap: 5,
  },
  dockMessageRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  dockMessage: {
    flex: 1,
    color: COLORS.muted,
    fontSize: 11,
    lineHeight: 15,
  },
  dockActionButton: {
    backgroundColor: COLORS.accent,
    borderRadius: 10,
    paddingVertical: 5,
    paddingHorizontal: 10,
  },
  dockActionText: {
    color: COLORS.background,
    fontSize: 11,
    fontWeight: "800",
  },
  dockProgressRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  dockProgressIcon: {
    fontSize: 13,
  },
  dockProgressText: {
    flex: 1,
    color: "#4ade80",
    fontSize: 12,
    fontWeight: "700",
  },
  dockProgressHint: {
    color: COLORS.muted,
    fontSize: 10,
    fontWeight: "600",
  },
  infoRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 10,
  },
  infoItem: {
    flex: 1,
    alignItems: "center",
    backgroundColor: COLORS.cardAlt,
    borderRadius: 10,
    paddingVertical: 8,
    paddingHorizontal: 6,
  },
  infoGlyph: {
    width: 24,
    height: 24,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 4,
  },
  infoGlyphStopwatch: {
    width: 16,
    height: 16,
    borderWidth: 2,
    borderRadius: 8,
  },
  infoGlyphStopwatchKnob: {
    position: "absolute",
    width: 6,
    height: 3,
    top: -4,
    borderRadius: 1,
  },
  infoGlyphHourglassWrapper: {
    position: "relative",
    width: 16,
    height: 20,
    justifyContent: "center",
    alignItems: "center",
  },
  infoGlyphHourglassTop: {
    position: "absolute",
    width: 0,
    height: 0,
    borderLeftWidth: 6,
    borderRightWidth: 6,
    borderBottomWidth: 8,
    borderStyle: "solid",
    borderLeftColor: "transparent",
    borderRightColor: "transparent",
    borderBottomColor: "transparent",
  },
  infoGlyphHourglassBottom: {
    position: "absolute",
    width: 0,
    height: 0,
    borderLeftWidth: 6,
    borderRightWidth: 6,
    borderTopWidth: 8,
    borderStyle: "solid",
    borderLeftColor: "transparent",
    borderRightColor: "transparent",
    borderTopColor: "transparent",
    bottom: 0,
  },
  infoGlyphCarryoverCircle: {
    position: "absolute",
    width: 18,
    height: 18,
    borderWidth: 2,
    borderRadius: 9,
  },
  infoGlyphCarryoverArrow: {
    position: "absolute",
    width: 10,
    height: 10,
    borderTopWidth: 2,
    borderRightWidth: 2,
    top: 4,
  },
  infoValue: {
    fontSize: 16,
    color: COLORS.text,
    fontWeight: "700",
  },
  infoLabel: {
    marginTop: 4,
    color: COLORS.muted,
    fontSize: 11,
    fontWeight: "600",
  },
  infoSubLabel: {
    marginTop: 2,
    color: COLORS.muted,
    fontSize: 10,
  },
  infoTooltip: {
    position: "absolute",
    backgroundColor: COLORS.cardDark,
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.accentDark,
    shadowColor: "#000",
    shadowOpacity: 0.2,
    shadowRadius: 6,
    elevation: 4,
  },
  infoTooltipTitle: {
    color: COLORS.white,
    fontWeight: "700",
    marginBottom: 4,
    fontSize: 12,
  },
  infoTooltipText: {
    color: COLORS.muted,
    fontSize: 11,
    lineHeight: 16,
    textAlign: "center",
    flexWrap: "wrap",
  },
  infoTooltipLink: {
    marginTop: 8,
    color: COLORS.accent,
    fontSize: 11,
    fontWeight: "700",
    textAlign: "center",
  },
  cardTitle: {
    color: COLORS.muted,
    marginBottom: 8,
  },
  cardValue: {
    fontSize: 28,
    color: COLORS.text,
    fontWeight: "700",
  },
  cardMeta: {
    marginTop: 6,
    color: COLORS.muted,
  },
  detailRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 6,
  },
  detailLabel: {
    color: COLORS.muted,
    fontSize: 12,
    fontWeight: "600",
  },
  detailValue: {
    color: COLORS.text,
    fontSize: 12,
    fontWeight: "700",
  },
  detailValueStrong: {
    color: COLORS.accent,
  },
  detailListItem: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 6,
  },
  detailListLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  detailListIcon: {
    fontSize: 14,
  },
  detailListLabel: {
    color: COLORS.text,
    fontSize: 12,
    fontWeight: "600",
  },
  detailListMeta: {
    color: COLORS.muted,
    fontSize: 10,
    marginTop: 4,
    lineHeight: 14,
  },
  detailListValue: {
    color: COLORS.muted,
    fontSize: 12,
    fontWeight: "600",
  },
  detailListStatusBadge: {
    marginTop: 4,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
    borderWidth: 1,
    alignSelf: "flex-start",
  },
  detailListStatusFull: {
    borderColor: "rgba(34, 197, 94, 0.8)",
    backgroundColor: "rgba(34, 197, 94, 0.12)",
  },
  detailListStatusPartial: {
    borderColor: "rgba(245, 158, 11, 0.9)",
    backgroundColor: "rgba(245, 158, 11, 0.16)",
  },
  detailListStatusEmpty: {
    borderColor: "rgba(148, 163, 184, 0.8)",
    backgroundColor: "rgba(148, 163, 184, 0.12)",
  },
  detailListStatusText: {
    color: COLORS.text,
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 0.3,
    textTransform: "uppercase",
  },
  detailEntryRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 8,
  },
  detailEntryLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    flex: 1,
  },
  detailEntryRight: {
    alignItems: "flex-end",
  },
  detailEntryMeta: {
    color: COLORS.muted,
    fontSize: 11,
    marginTop: 2,
  },
  detailEntryValue: {
    color: COLORS.text,
    fontSize: 12,
    fontWeight: "700",
  },
  detailEntrySubValue: {
    color: COLORS.muted,
    fontSize: 10,
    marginTop: 2,
  },
  sectionTitle: {
    fontSize: 16,
    color: COLORS.text,
    marginBottom: 8,
    fontWeight: "600",
  },
  sportsHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  sportsHeaderActions: {
    flexDirection: "row",
    alignItems: "center",
    flexShrink: 1,
    gap: 4,
  },
  addSportHeaderButton: {
    backgroundColor: "rgba(245, 158, 11, 0.18)",
    borderRadius: 12,
    paddingVertical: 7,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: COLORS.accent,
  },
  addSportHeaderButtonText: {
    color: COLORS.accent,
    fontWeight: "800",
    fontSize: 13,
    letterSpacing: 0.2,
  },
  categoryFilterRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginTop: 10,
    marginBottom: 10,
  },
  categoryFilterChip: {
    borderRadius: 999,
    borderWidth: 1,
    borderColor: COLORS.cardAlt,
    backgroundColor: COLORS.sportCard,
    paddingVertical: 6,
    paddingHorizontal: 12,
  },
  categoryFilterChipActive: {
    borderColor: COLORS.accent,
    backgroundColor: COLORS.accentDark,
  },
  categoryFilterChipText: {
    color: COLORS.text,
    fontSize: 13,
    fontWeight: "700",
  },
  categoryFilterChipTextActive: {
    color: COLORS.ink,
  },
  categoryFilterChipAdd: {
    borderStyle: "dashed",
    borderColor: COLORS.accent,
    backgroundColor: "transparent",
  },
  categoryFilterChipAddText: {
    color: COLORS.accent,
    fontSize: 13,
    fontWeight: "700",
  },
  manageCategoriesLink: {
    paddingVertical: 4,
    paddingHorizontal: 8,
  },
  manageCategoriesLinkText: {
    color: COLORS.accent,
    fontSize: 12,
    fontWeight: "700",
  },
  warningText: {
    marginTop: 10,
    color: COLORS.warning,
    fontWeight: "600",
  },
  successText: {
    marginTop: 10,
    color: COLORS.success,
    fontWeight: "600",
  },
  permissionAlertCard: {
    backgroundColor: "rgba(239, 68, 68, 0.18)",
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: "rgba(239, 68, 68, 0.7)",
  },
  permissionAlertTitle: {
    color: COLORS.white,
    fontSize: 16,
    fontWeight: "700",
    marginBottom: 6,
  },
  permissionAlertText: {
    color: COLORS.text,
    marginBottom: 10,
    fontWeight: "600",
  },
  permissionReminder: {
    marginTop: 10,
    padding: 10,
    borderRadius: 10,
    backgroundColor: "rgba(59, 130, 246, 0.08)",
  },
  permissionReminderText: {
    color: COLORS.text,
    fontSize: 13,
    lineHeight: 18,
  },
  appRow: {
    backgroundColor: COLORS.surface,
    borderRadius: 12,
    padding: 12,
    marginTop: 10,
  },
  appRowDisabled: {
    opacity: 0.6,
  },
  appRowActive: {
    borderWidth: 1,
    borderColor: COLORS.accentDark,
  },
  appRowGrayscale: {
    backgroundColor: "rgba(148, 163, 184, 0.06)",
  },
  grayscaleText: {
    color: COLORS.muted,
  },
  appLabel: {
    color: COLORS.text,
    fontWeight: "600",
  },
  appPackage: {
    color: COLORS.muted,
    marginTop: 4,
    fontSize: 12,
  },
  appUsageText: {
    color: COLORS.muted,
    marginTop: 4,
    fontSize: 12,
  },
  appToggle: {
    marginTop: 8,
    color: COLORS.muted,
    fontWeight: "600",
  },
  appToggleSpinner: {
    marginTop: 8,
  },
  appToggleActive: {
    color: COLORS.success,
  },
  appsStatusRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginTop: 10,
  },
  appsStatusText: {
    color: COLORS.muted,
    fontSize: 12,
  },
  appsHeaderWrap: {
    paddingTop: 68,
    paddingHorizontal: 16,
  },
  appsHeaderIosFallback: {
    marginTop: 12,
  },
  appsHeaderFallbackButton: {
    alignSelf: "flex-start",
    marginTop: 6,
  },
  appsLoadingOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(2, 6, 23, 0.55)",
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
  },
  appsLoadingOverlayText: {
    color: COLORS.white,
    marginTop: 12,
    fontWeight: "600",
    textAlign: "center",
  },
  appsInitialLoader: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
  },
  appsInitialLoaderText: {
    color: COLORS.text,
    marginTop: 12,
    fontWeight: "600",
    textAlign: "center",
  },
  statRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.cardAlt,
  },
  statRowActions: {
    flexDirection: "row",
    alignItems: "center",
  },
  statLabel: {
    color: COLORS.muted,
    fontWeight: "600",
  },
  statValue: {
    color: COLORS.text,
    fontWeight: "600",
  },
  statMinusButton: {
    marginLeft: 12,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
    backgroundColor: COLORS.cardAlt,
  },
  statMinusText: {
    color: COLORS.text,
    fontWeight: "700",
    fontSize: 12,
  },
  statDeleteButton: {
    marginLeft: 12,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
    backgroundColor: "rgba(239, 68, 68, 0.18)",
  },
  statDeleteText: {
    color: COLORS.danger,
    fontWeight: "700",
    fontSize: 12,
  },
  breakdownSection: {
    marginTop: 16,
  },
  languageWrap: {
    alignItems: "flex-start",
  },
  languageButton: {
    backgroundColor: COLORS.cardAlt,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
    shadowColor: "#000",
    shadowOpacity: 0.08,
    shadowRadius: 6,
    elevation: 3,
  },
  languageButtonText: {
    color: COLORS.text,
    fontWeight: "700",
  },
  languageMenu: {
    backgroundColor: COLORS.menuSurface,
    borderRadius: 12,
    padding: 10,
    marginBottom: 8,
    minWidth: 160,
    shadowColor: "#000",
    shadowOpacity: 0.08,
    shadowRadius: 6,
    elevation: 3,
  },
  languageTitle: {
    color: COLORS.muted,
    marginBottom: 6,
    fontWeight: "600",
  },
  languageOption: {
    paddingVertical: 8,
  },
  languageOptionActive: {
    backgroundColor: "rgba(34, 197, 94, 0.18)",
    borderRadius: 8,
    paddingHorizontal: 8,
  },
  languageOptionText: {
    color: COLORS.text,
    fontWeight: "600",
  },
  languageOptionTextActive: {
    color: COLORS.olive,
  },
  tutorialOverlay: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 40,
  },
  tutorialBackdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(2, 6, 23, 0.72)",
  },
  tutorialBlockingLayer: {
    position: "absolute",
    backgroundColor: "transparent",
  },
  tutorialExitButton: {
    position: "absolute",
    top: 72,
    right: 12,
    backgroundColor: COLORS.cardDark,
    borderRadius: 12,
    paddingVertical: 10,
    alignItems: "center",
    borderWidth: 1,
    borderColor: "rgba(148, 163, 184, 0.35)",
  },
  tutorialExitText: {
    color: COLORS.muted,
    fontWeight: "700",
    fontSize: 12,
    letterSpacing: 0.3,
  },
  tutorialHighlight: {
    position: "absolute",
    borderWidth: 2,
    borderColor: COLORS.accent,
    backgroundColor: "transparent",
    borderRadius: 8,
  },
  tutorialPointer: {
    position: "absolute",
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: "rgba(249, 115, 22, 0.12)",
    borderWidth: 1,
    borderColor: COLORS.accent,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#000",
    shadowOpacity: 0.2,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 4,
  },
  tutorialPointerText: {
    fontSize: 28,
  },
  tutorialCard: {
    position: "absolute",
    backgroundColor: COLORS.cardDark,
    borderRadius: 18,
    padding: 18,
    borderWidth: 1,
    borderColor: "rgba(249, 115, 22, 0.35)",
    shadowColor: "#f97316",
    shadowOpacity: 0.18,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
    elevation: 8,
  },
  tutorialTitle: {
    color: COLORS.accent,
    fontSize: 16,
    fontWeight: "700",
    marginBottom: 6,
  },
  tutorialBody: {
    color: COLORS.text,
    fontSize: 14,
    lineHeight: 20,
  },
  tutorialActions: {
    flexDirection: "row",
    justifyContent: "flex-end",
    gap: 8,
    marginTop: 12,
  },
  tutorialActionButton: {
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 8,
    backgroundColor: COLORS.cardAlt,
  },
  tutorialActionPrimary: {
    backgroundColor: COLORS.accent,
  },
  tutorialActionText: {
    color: COLORS.text,
    fontWeight: "600",
    fontSize: 12,
  },
  tutorialActionPrimaryText: {
    color: COLORS.ink,
    fontWeight: "700",
    fontSize: 12,
  },
  tutorialTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  tutorialTitleRowInline: {
    gap: 8,
  },
  tutorialInlineActionButton: {
    marginLeft: 12,
  },
});

const errorStyles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: 24,
    backgroundColor: COLORS.cardDark,
  },
  title: {
    color: COLORS.accent,
    fontSize: 18,
    fontWeight: "700",
    marginBottom: 12,
  },
  message: {
    color: COLORS.text,
    textAlign: "center",
  },
  retryButton: {
    marginTop: 20,
    paddingVertical: 12,
    paddingHorizontal: 24,
    borderRadius: 10,
    backgroundColor: COLORS.ember,
  },
  retryButtonText: {
    color: COLORS.ink,
    fontWeight: "700",
  },
});

const ERROR_BOUNDARY_STRINGS = {
  de: { title: "App konnte nicht geladen werden", retry: "Erneut versuchen" },
  en: { title: "The app failed to load", retry: "Try again" },
  es: { title: "La app no se pudo cargar", retry: "Reintentar" },
  fr: { title: "L'app n'a pas pu se charger", retry: "Réessayer" },
};

const getErrorBoundaryStrings = () => {
  const locale = Localization.locale?.toLowerCase().split("-")[0];
  return ERROR_BOUNDARY_STRINGS[locale] || ERROR_BOUNDARY_STRINGS.en;
};

class AppErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
    this.handleRetry = this.handleRetry.bind(this);
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    console.error("App initialization failed", error, info?.componentStack);
  }

  handleRetry() {
    this.setState({ error: null });
  }

  render() {
    const { error } = this.state;
    if (error) {
      const strings = getErrorBoundaryStrings();
      return (
        <SafeAreaView style={errorStyles.container}>
          <Text style={errorStyles.title}>{strings.title}</Text>
          <Text style={errorStyles.message}>{error.message}</Text>
          <Pressable style={errorStyles.retryButton} onPress={this.handleRetry}>
            <Text style={errorStyles.retryButtonText}>{strings.retry}</Text>
          </Pressable>
        </SafeAreaView>
      );
    }
    return this.props.children;
  }
}

export default function App() {
  return (
    <SafeAreaProvider>
      <AppErrorBoundary>
        <AppContent />
      </AppErrorBoundary>
    </SafeAreaProvider>
  );
}
