import { DEFAULT_WEEKDAY_LABELS, MONTH_LABELS } from "../../locales";
import i18n from "../../i18n";
import { DAY_MS, DEFAULT_CATEGORY_NAMES_BY_LANG, USAGE_SNAPSHOT_RETENTION_MS } from "./config";

export const todayKey = () => new Date().toISOString().slice(0, 10);

export const dateKeyFromDate = (date) => {
  return new Date(date).toISOString().slice(0, 10);
};

export const startOfWeek = (date) => {
  const current = new Date(date);
  const day = (current.getDay() + 6) % 7;
  current.setDate(current.getDate() - day);
  current.setHours(0, 0, 0, 0);
  return current;
};

export const getWeekKeys = () => {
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

export const parseDateKey = (key) => {
  const [year, month, day] = key.split("-").map(Number);
  return new Date(year, month - 1, day);
};

export const formatMonthLabel = (date, language) => {
  const labels = MONTH_LABELS[language] || MONTH_LABELS.en;
  return `${labels[date.getMonth()]} ${date.getFullYear()}`;
};

export const buildCalendarDays = (sportStats) => {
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

export const buildCalendarDaysFromKeys = (keys) => {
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

export const formatDateLabel = (key) => {
  const date = parseDateKey(key);
  const day = String(date.getDate()).padStart(2, "0");
  const month = String(date.getMonth() + 1).padStart(2, "0");
  return `${day}.${month}.${date.getFullYear()}`;
};

export const sanitizeUsageByAppMap = (value) => {
  if (!value || typeof value !== "object") {
    return {};
  }
  return Object.fromEntries(
    Object.entries(value)
      .map(([key, seconds]) => [key, Math.max(0, Number(seconds) || 0)])
      .filter(([key, seconds]) => key && seconds > 0)
  );
};

export const normalizeUsageSnapshots = (snapshots = [], now = Date.now()) => {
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

export const buildRollingUsageFromSnapshots = (snapshots = [], now = Date.now()) => {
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

export const formatLockExpiryLabel = (timestamp, languageCode) => {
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

export const getMonthsForCalendar = (keysSet) => {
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

export const buildWeeksForMonth = (monthDate) => {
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

export const formatSeconds = (totalSeconds) => {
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

export const formatSportValue = (sportType, dayStats, repsLabel = "Wdh.") => {
  if (sportType === "reps") {
    return `${dayStats.reps} ${repsLabel}`;
  }
  return formatSeconds(dayStats.seconds || 0);
};

export const TIME_UNITS_BY_LANG = {
  de: { sec: "Sek.", min: "Min.", hour: "Std." },
  en: { sec: "sec", min: "min", hour: "h" },
  es: { sec: "s", min: "min", hour: "h" },
  fr: { sec: "s", min: "min", hour: "h" },
};

// Bildschirmzeit lesbar: "45 Sek.", "4 Min.", "4:20 Min.", "1 Std. 5 Min."

export const formatScreenTime = (seconds) => {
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

export const displayCategoryName = (category) => {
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

export const formatTime = (timestamp) => {
  const date = new Date(timestamp);
  const hours = String(date.getHours()).padStart(2, "0");
  const minutes = String(date.getMinutes()).padStart(2, "0");
  return `${hours}:${minutes}`;
};

export const formatWeightValue = (value, maxDecimals = 2) => {
  if (!Number.isFinite(value)) {
    return "0";
  }
  const factor = Math.pow(10, maxDecimals);
  const rounded = Math.round(value * factor) / factor;
  const text = rounded.toFixed(maxDecimals);
  return text.replace(/\.0+$/, "").replace(/(\.\d*[1-9])0+$/, "$1");
};

export const formatDistanceValue = (value, maxDecimals = 2) => {
  if (!Number.isFinite(value)) {
    return "0";
  }
  const factor = Math.pow(10, maxDecimals);
  const rounded = Math.round(value * factor) / factor;
  const text = rounded.toFixed(maxDecimals);
  return text.replace(/\.0+$/, "").replace(/(\.\d*[1-9])0+$/, "$1");
};

export const computeKmPerHour = (km, seconds) => {
  if (!Number.isFinite(km) || km <= 0) {
    return 0;
  }
  if (!Number.isFinite(seconds) || seconds <= 0) {
    return 0;
  }
  return (km * 3600) / seconds;
};

export const formatKmPerHour = (km, seconds) =>
  formatDistanceValue(computeKmPerHour(km, seconds), 1);
