import { dateKeyFromDate } from "./format";

export const CHART_RANGE_DAYS = {
  today: 7,
  week: 7,
  month: 30,
};

export const CHART_BALANCE = {
  reps: 1,
  timeSeconds: 1 / 60,
  weightRep: 1 / 100,
};

export const CHART_SCALE_MODE = {
  overallSummary: "sqrt",
  overallLines: "sqrt",
  sport: "sqrt",
};

export const RESUME_WINDOW_MS = 5 * 60 * 1000;

export const scaleChartValue = (value, mode) => {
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

export const getRecentDayKeys = (days) => {
  const result = [];
  for (let index = days - 1; index >= 0; index -= 1) {
    const date = new Date();
    date.setDate(date.getDate() - index);
    result.push(dateKeyFromDate(date));
  }
  return result;
};

export const formatChartDayLabel = (dayKey) => {
  if (!dayKey) {
    return "";
  }
  return dayKey.slice(5);
};

export const sparseLabels = (labels, maxCount = 8) => {
  if (labels.length <= maxCount) {
    return labels;
  }
  const step = Math.ceil(labels.length / maxCount);
  return labels.map((label, index) => (index % step === 0 ? label : ""));
};

export const flattenSportEntries = (logs, sportId) => {
  const sportLog = (logs || {})[sportId] || {};
  return Object.values(sportLog || {}).flatMap((dayEntries) => dayEntries || []);
};

export const getRecentWeightEntriesForSport = (logs, sportId, limit = 5) => {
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

export const getRecentTimeEntriesForSport = (logs, sportId, limit = 5) => {
  if (!sportId) {
    return [];
  }
  const allEntries = flattenSportEntries(logs, sportId);
  return allEntries
    .filter((entry) => entry && entry.seconds > 0)
    .sort((a, b) => (b.ts || 0) - (a.ts || 0))
    .slice(0, limit);
};

export const getRecentRepsEntriesForSport = (logs, sportId, limit = 20) => {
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

export const SESSION_ACROSS_MIDNIGHT_GAP_MS = 20 * 60 * 1000;

// Groups entries (newest first) by day. Sets that continue a session from
// before midnight (at most 20 minutes apart) stay with the day it started.
// Each entry keeps its own storage day in logDayKey.

export const groupEntriesByDay = (entries = []) => {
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

export const getDayTotalTrend = (groups, index, metricKey) => {
  const current = Number(groups[index]?.[metricKey]) || 0;
  const previous = Number(groups[index + 1]?.[metricKey]) || 0;
  if (!groups[index + 1] || current === previous) {
    return null;
  }
  return current > previous ? "up" : "down";
};

// Percent change of a day's total against the previous (older) day.

export const getDayTotalChangeLabel = (groups, index, metricKey) => {
  const current = Number(groups[index]?.[metricKey]) || 0;
  const previous = Number(groups[index + 1]?.[metricKey]) || 0;
  if (!groups[index + 1] || previous <= 0) {
    return "";
  }
  const percent = Math.round((current / previous - 1) * 100);
  return ` (${percent > 0 ? "+" : ""}${percent} %)`;
};

export const sumSportEntryMetric = (sport, entries) => {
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

export const sumBalancedMetric = (sport, entries) => {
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

export const normalizeChartSeries = (seriesValues, mode) => {
  const scaled = seriesValues.map((value) => scaleChartValue(value, mode));
  const max = Math.max(1, ...scaled);
  return scaled.map((value) => value / max);
};

export const buildChartYAxisTicks = (maxValue, scaleMode, formatLabel) => {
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
