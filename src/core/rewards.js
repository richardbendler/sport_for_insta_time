import { ADMIN_FACTOR_REPS, ADMIN_FACTOR_TIME, ADMIN_FACTOR_WEIGHTED, CREDIT_FACTOR_STRICT_MULTIPLIER, DEFAULT_DIFFICULTY, DEFAULT_DIFFICULTY_INDEX, DEFAULT_ICON, DEFAULT_INCREMENTAL_TIME_FACTOR, DEFAULT_REPS_RATE, DEFAULT_TIME_RATE, DEFAULT_WEIGHT_RATE, INCREMENTAL_TIME_FACTOR_OPTIONS, INCREMENTAL_TIME_SCALING_SECONDS, MAX_INCREMENTAL_TIME_FACTOR, USER_FACTOR_OPTIONS, applyCreditPenaltyMultiplier } from "./config";
import { LEGACY_DIFFICULTY_MAX, PRESET_KEYS, STANDARD_SPORT_BY_ID, STANDARD_SPORT_IDS, STANDARD_SPORT_LABEL_MAP, isSystemSport, mapLegacyDifficultyToNewScale, normalizeTextForSearch, resolveStandardSportTemplate } from "./sports";
import { dateKeyFromDate, getWeekKeys } from "./format";
import { flattenSportEntries } from "./charts";

export const getRollingStats = (logs, sportId, sport) => {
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

export const getRollingWeightTotal = (logs, sportId) => {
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

export const getWeeklyStats = (stats, sportId) => {
  const weekKeys = getWeekKeys();
  return weekKeys.map(({ key, label }) => ({
    key,
    label,
    dayStats: (stats[sportId] || {})[key] || { reps: 0, seconds: 0, km: 0 },
  }));
};

export const parseRateMinutes = (value, fallback) => {
  const parsed = Number.parseFloat(String(value).replace(",", "."));
  if (Number.isNaN(parsed) || parsed <= 0) {
    return fallback;
  }
  return parsed;
};

export const parsePositiveNumber = (value) => {
  const parsed = Number.parseFloat(String(value).replace(",", "."));
  if (Number.isNaN(parsed)) {
    return 0;
  }
  return Math.max(0, parsed);
};

export const scaleKmForSeconds = (km, fromSeconds, toSeconds) => {
  if (!Number.isFinite(km) || km <= 0) {
    return 0;
  }
  if (!Number.isFinite(fromSeconds) || fromSeconds <= 0) {
    return km;
  }
  const ratio = Math.max(0, toSeconds) / fromSeconds;
  return Math.max(0, km * ratio);
};

export const parsePositiveInteger = (value) => {
  const parsed = Number.parseInt(String(value).replace(",", "."), 10);
  if (Number.isNaN(parsed)) {
    return 0;
  }
  return Math.max(0, parsed);
};

export const parseTimeUnitWithFraction = (value) => {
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

export const manualTimeSecondsFromParts = (hoursValue, minutesValue, secondsValue) => {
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

export const getDifficultyOptionIndex = (value) => {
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

export const clampDifficultyIndex = (index) =>
  Math.max(0, Math.min(USER_FACTOR_OPTIONS.length - 1, index));

export const clampDifficultyLevel = (value) =>
  USER_FACTOR_OPTIONS[getDifficultyOptionIndex(value)];

export const stricterCreditDifficultyLevel = (value) =>
  clampDifficultyLevel(
    Math.max(USER_FACTOR_OPTIONS[0], Number(value) * CREDIT_FACTOR_STRICT_MULTIPLIER)
  );

export const getIncrementalTimeFactorIndex = (value) => {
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

export const clampIncrementalTimeFactor = (value) =>
  INCREMENTAL_TIME_FACTOR_OPTIONS[getIncrementalTimeFactorIndex(value)];

export const isIncrementalTimeSport = (sport) =>
  !!sport &&
  sport.type === "time" &&
  Boolean(
    sport.incrementalTimeEnabled ??
      resolveStandardSportTemplate(sport)?.incrementalTimeEnabled
  );

export const incrementalTimeFactorForSport = (sport) =>
  clampIncrementalTimeFactor(
    sport?.incrementalTimeFactor ??
      resolveStandardSportTemplate(sport)?.incrementalTimeFactor ??
      DEFAULT_INCREMENTAL_TIME_FACTOR
  );

export const effectiveSecondsForIncrementalTime = (seconds, factor) => {
  const safeSeconds = parsePositiveNumber(seconds);
  if (safeSeconds <= 0) {
    return 0;
  }
  const k = Math.max(0, Math.min(MAX_INCREMENTAL_TIME_FACTOR, Number(factor)));
  return safeSeconds *
    (1 + k * (safeSeconds / INCREMENTAL_TIME_SCALING_SECONDS));
};

export const difficultyLevelForSport = (sport) => {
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

export const defaultCategoryForSport = (sport) => {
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

export const deriveSportCategory = (sport) => {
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

export const getDefaultRateMinutes = (sportType) => {
  if (sportType === "reps") {
    return 1;
  }
  return 1;
};

export const generateLogId = () =>
  `log_${Date.now()}_${Math.floor(Math.random() * 10000)}`;

export const screenSecondsForStats = (sport, dayStats) => {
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

export const screenSecondsForEntry = (sport, entry, options = {}) => {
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

export const SET_FACTOR_DEFAULT_TARGET_SECONDS = 5 * 60;

export const SET_FACTOR_CHECK_SETS = 12;

export const SET_FACTOR_MIN_REFERENCE_SETS = 10;

export const SET_FACTOR_REFERENCE_SETS_PER_SPORT = 20;

export const SET_FACTOR_TOLERANCE = 0.35;

export const PROGRESS_RECENT_MS = 7 * 24 * 60 * 60 * 1000;

export const PROGRESS_PREVIOUS_MS = 35 * 24 * 60 * 60 * 1000;

export const PROGRESS_MIN_SETS = 3;

export const PROGRESS_MIN_CHANGE = 0.1;

export const getRecentSportSets = (logs, sportId, limit = Infinity) =>
  flattenSportEntries(logs, sportId)
    .filter((entry) => entry && entry.ts)
    .sort((a, b) => (b.ts || 0) - (a.ts || 0))
    .slice(0, limit);

export const isFactorRelevantSport = (sport) =>
  !!sport && !sport.system && !sport.hidden;

export const computeSetScreenAverage = (logs, sports, excludeSportId = null) => {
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

export const resolveSetTargetSeconds = (customTargetSeconds, reference) => {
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

export const evaluateSetFactor = (sport, sets, targetSeconds) => {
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

export const setProgressMetric = (sport, entry) => {
  if (sport.type === "time") {
    return Number(entry.seconds) || 0;
  }
  if (sport.weightExercise) {
    return (Number(entry.weight) || 0) * (Number(entry.reps) || 0);
  }
  return Number(entry.reps) || 0;
};

// Average per set of the last 7 days compared with the 4 weeks before.

export const computeSportProgress = (sport, entries, now) => {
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

export const BALANCE_WINDOW_MS = 30 * 60 * 1000;

export const BALANCE_RATIO_THRESHOLD = 2.5;

export const BALANCE_COOLDOWN_MS = 10 * 60 * 1000;

export const BALANCE_MIN_REPS = 3;

export const BALANCE_MIN_SECONDS = 30;

export const detectBalanceSuggestion = (logs, sports, now = Date.now()) => {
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

export const resolveEntryScreenSeconds = (sport, entry) => {
  if (!entry) {
    return 0;
  }
  if (Number.isFinite(entry.screenSeconds) && entry.screenSeconds >= 0) {
    return entry.screenSeconds;
  }
  return screenSecondsForEntry(sport, entry);
};

export const widgetValueForStats = (sport, dayStats) => {
  if (!sport) {
    return "0";
  }
  if (sport.type === "reps") {
    return String(dayStats.reps || 0);
  }
  return String(Math.floor((dayStats.seconds || 0) / 60));
};

export const rollingScreenSecondsTotal = (logs, sports) => {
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

export const migrateLogsForSportIds = (logs, mapping = {}) => {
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

export const normalizeLogs = (logs, sports) => {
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

export const buildStatsFromLogs = (logs, sports = []) => {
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

export const groupEntriesByWindow = (entries, sportOrType, weightMode = false) => {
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

export const weeklyScreenSeconds = (stats, sport) => {
  const weekEntries = getWeeklyStats(stats, sport.id);
  return weekEntries.reduce(
    (sum, entry) => sum + screenSecondsForStats(sport, entry.dayStats),
    0
  );
};

export const normalizeIcon = (value) => {
  const trimmed = value.trim();
  if (!trimmed) {
    return "";
  }
  return Array.from(trimmed)[0];
};

export const defaultIconForSport = (sport) => {
  if (sport.id === "pushups") return "💪";
  if (sport.id === "situps") return "🧘";
  if (sport.id === "pullups") return "🏋️";
  if (sport.id === "pushups_alt") return "🧘";
  if (sport.id === "jogging") return "🏃";
  return DEFAULT_ICON;
};

export const defaultScreenSecondsPerUnit = (sport) => {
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

export const normalizeSports = (sportList) => {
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

export const computeWeeklyTotal = (stats, sport) => {
  const weekEntries = getWeeklyStats(stats, sport.id);
  if (sport.type === "reps") {
    return weekEntries.reduce((sum, entry) => sum + entry.dayStats.reps, 0);
  }
  return weekEntries.reduce(
    (sum, entry) => sum + (entry.dayStats.seconds || 0),
    0
  );
};
