import { createDemoDeck } from '../data/demoDeck';
import type { ProcessedSlice, SliceSizeOption } from './textProcessor';

export const STORAGE_KEY = 'saif_daily_drip_v1';
export const BACKUP_VERSION = 1;

export const SLOT_XP = {
  morningRead: 50,
  middayCue: 30,
  eveningReflection: 40,
} as const;

export type RankId = 'bronze' | 'silver' | 'gold' | 'obsidian' | 'master';

export interface RankDefinition {
  id: RankId;
  label: string;
  minXp: number;
  maxXp: number | null;
  tagline: string;
}

export const RANK_TIERS: readonly RankDefinition[] = [
  { id: 'bronze', label: 'Bronze', minXp: 0, maxXp: 300, tagline: 'Building the daily rhythm' },
  { id: 'silver', label: 'Silver', minXp: 300, maxXp: 800, tagline: 'Consistent page execution' },
  { id: 'gold', label: 'Gold', minXp: 800, maxXp: 1800, tagline: 'Momentum compounds daily' },
  { id: 'obsidian', label: 'Obsidian', minXp: 1800, maxXp: 3500, tagline: 'Relentless signal over noise' },
  { id: 'master', label: 'Master', minXp: 3500, maxXp: null, tagline: 'Autonomous reading discipline' },
];

export interface DeckCleanupSummary {
  dehyphenatedCount: number;
  pageLinesRemoved: number;
  paragraphsCount: number;
}

export interface Deck {
  id: string;
  title: string;
  isDemo?: boolean;
  createdAt: string;
  sliceSize: SliceSizeOption | number;
  currentSliceIndex: number;
  completedSliceIndices: number[];
  slices: ProcessedSlice[];
  totalWords: number;
  cleanupSummary?: DeckCleanupSummary;
}

export type ReflectionOutcome = 'win' | 'slip';

export interface DailyCheckIn {
  dateKey: string; // YYYY-MM-DD local date
  morningReadDone: boolean;
  morningReadAt?: string;
  deckId?: string;
  sliceIndex?: number;
  wordsRead?: number;
  middayCueText: string;
  middayCueDone: boolean;
  middayCueAt?: string;
  eveningText: string;
  eveningOutcome: ReflectionOutcome | null;
  eveningDone: boolean;
  eveningAt?: string;
}

export interface ReaderPreferences {
  fontSizePx: number;
  focusTimerMinutes: number;
}

export interface AppState {
  version: number;
  decks: Deck[];
  activeDeckId: string | null;
  checkIns: Record<string, DailyCheckIn>;
  preferences: ReaderPreferences;
  demoRemoved: boolean;
  lastUpdatedAt: string;
}

export interface RankProgress {
  current: RankDefinition;
  next: RankDefinition | null;
  totalXp: number;
  xpIntoTier: number;
  xpNeededForNext: number | null;
  progressPercent: number;
}

export interface StreakReport {
  currentStreak: number;
  longestStreak: number;
  shieldActive: boolean;
  shieldConsumedDate: string | null;
  fastestRecoveryDays: number | null;
  activeDaysCount: number;
  perfectDaysCount: number;
}

export interface HeatmapCell {
  dateKey: string;
  label: string;
  shortLabel: string;
  slotsCompleted: number;
  xpEarned: number;
  baseXp: number;
  multiplier: number;
  wordsRead: number;
  outcome: ReflectionOutcome | null;
  isToday: boolean;
  shieldUsed: boolean;
}

export interface WeekMetrics {
  weekStartKey: string;
  weekEndKey: string;
  slicesCompleted: number;
  wordsRead: number;
  slotsCompleted: number;
  consistencyPct: number;
  fastestRecoveryDays: number | null;
}

export interface GhostRunReport {
  currentWeek: WeekMetrics;
  bestWeek: WeekMetrics | null;
  hasHistoricalBest: boolean;
}

export interface ExportPayload {
  app: typeof STORAGE_KEY;
  version: number;
  exportedAt: string;
  state: AppState;
}

export function getLocalDateKey(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function parseDateKey(dateKey: string): Date {
  const [y, m, d] = dateKey.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1, 12, 0, 0, 0);
}

export function addDays(dateKey: string, delta: number): string {
  const dt = parseDateKey(dateKey);
  dt.setDate(dt.getDate() + delta);
  return getLocalDateKey(dt);
}

export function diffDays(fromKey: string, toKey: string): number {
  const a = parseDateKey(fromKey).getTime();
  const b = parseDateKey(toKey).getTime();
  return Math.round((b - a) / 86_400_000);
}

export function formatShortDate(dateKey: string): string {
  return parseDateKey(dateKey).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
  });
}

export function formatFullDate(dateKey: string): string {
  return parseDateKey(dateKey).toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });
}

export function createEmptyCheckIn(dateKey: string): DailyCheckIn {
  return {
    dateKey,
    morningReadDone: false,
    middayCueText: '',
    middayCueDone: false,
    eveningText: '',
    eveningOutcome: null,
    eveningDone: false,
  };
}

export function countSlotsCompleted(checkIn?: DailyCheckIn | null): number {
  if (!checkIn) return 0;
  let count = 0;
  if (checkIn.morningReadDone) count += 1;
  if (checkIn.middayCueDone) count += 1;
  if (checkIn.eveningDone) count += 1;
  return count;
}

export function getComboMultiplier(slotsCompleted: number): number {
  if (slotsCompleted >= 3) return 2.0;
  if (slotsCompleted === 2) return 1.5;
  return 1.0;
}

export function computeDayXp(checkIn?: DailyCheckIn | null): {
  baseXp: number;
  multiplier: number;
  totalXp: number;
  slotsCompleted: number;
} {
  if (!checkIn) {
    return { baseXp: 0, multiplier: 1.0, totalXp: 0, slotsCompleted: 0 };
  }
  const baseXp =
    (checkIn.morningReadDone ? SLOT_XP.morningRead : 0) +
    (checkIn.middayCueDone ? SLOT_XP.middayCue : 0) +
    (checkIn.eveningDone ? SLOT_XP.eveningReflection : 0);
  const slotsCompleted = countSlotsCompleted(checkIn);
  const multiplier = getComboMultiplier(slotsCompleted);
  const totalXp = Math.round(baseXp * multiplier);
  return { baseXp, multiplier, totalXp, slotsCompleted };
}

export function computeTotalXp(checkIns: Record<string, DailyCheckIn>): number {
  return Object.values(checkIns).reduce((sum, entry) => sum + computeDayXp(entry).totalXp, 0);
}

export function getRankProgress(totalXp: number): RankProgress {
  const safeXp = Math.max(0, Math.round(totalXp));
  let currentIndex = 0;
  for (let i = 0; i < RANK_TIERS.length; i += 1) {
    if (safeXp >= RANK_TIERS[i].minXp) {
      currentIndex = i;
    }
  }
  const current = RANK_TIERS[currentIndex];
  const next = currentIndex < RANK_TIERS.length - 1 ? RANK_TIERS[currentIndex + 1] : null;
  if (!next) {
    return {
      current,
      next: null,
      totalXp: safeXp,
      xpIntoTier: safeXp - current.minXp,
      xpNeededForNext: null,
      progressPercent: 100,
    };
  }
  const span = next.minXp - current.minXp;
  const xpIntoTier = safeXp - current.minXp;
  const xpNeededForNext = Math.max(0, next.minXp - safeXp);
  const progressPercent = Math.min(100, Math.max(0, Math.round((xpIntoTier / span) * 100)));
  return {
    current,
    next,
    totalXp: safeXp,
    xpIntoTier,
    xpNeededForNext,
    progressPercent,
  };
}

export function evaluateStreaksAndShield(
  checkIns: Record<string, DailyCheckIn>,
  todayKey: string = getLocalDateKey()
): { report: StreakReport; shieldUsedDates: Set<string> } {
  const activeDates = Object.keys(checkIns)
    .filter((key) => countSlotsCompleted(checkIns[key]) > 0 && key <= todayKey)
    .sort();

  const shieldUsedDates = new Set<string>();

  if (activeDates.length === 0) {
    return {
      report: {
        currentStreak: 0,
        longestStreak: 0,
        shieldActive: true,
        shieldConsumedDate: null,
        fastestRecoveryDays: null,
        activeDaysCount: 0,
        perfectDaysCount: 0,
      },
      shieldUsedDates,
    };
  }

  let streak = 0;
  let longestStreak = 0;
  let shieldActive = true;
  let shieldConsumedDate: string | null = null;
  let missRunLength = 0;
  let fastestRecoveryDays: number | null = null;
  let activeDaysCount = 0;
  let perfectDaysCount = 0;

  const firstKey = activeDates[0];
  let cursor = firstKey;

  while (cursor <= todayKey) {
    const entry = checkIns[cursor];
    const slots = countSlotsCompleted(entry);

    if (slots > 0) {
      activeDaysCount += 1;
      if (slots === 3) {
        perfectDaysCount += 1;
      }
      if (missRunLength > 0) {
        if (fastestRecoveryDays === null || missRunLength < fastestRecoveryDays) {
          fastestRecoveryDays = missRunLength;
        }
        missRunLength = 0;
      }
      streak += 1;
      if (streak > longestStreak) {
        longestStreak = streak;
      }
      // Completing all 3 daily check-in slots recharges the shield
      if (slots === 3) {
        shieldActive = true;
        shieldConsumedDate = null;
      }
    } else if (cursor < todayKey) {
      // Past missed day: "Never Miss Twice" shield absorbs the first miss
      missRunLength += 1;
      if (shieldActive) {
        shieldActive = false;
        shieldConsumedDate = cursor;
        shieldUsedDates.add(cursor);
      } else {
        streak = 0;
      }
    }

    cursor = addDays(cursor, 1);
  }

  return {
    report: {
      currentStreak: streak,
      longestStreak,
      shieldActive,
      shieldConsumedDate,
      fastestRecoveryDays,
      activeDaysCount,
      perfectDaysCount,
    },
    shieldUsedDates,
  };
}

export function buildHeatmapDays(
  checkIns: Record<string, DailyCheckIn>,
  days: number = 30,
  todayKey: string = getLocalDateKey()
): HeatmapCell[] {
  const { shieldUsedDates } = evaluateStreaksAndShield(checkIns, todayKey);
  const cells: HeatmapCell[] = [];
  for (let offset = days - 1; offset >= 0; offset -= 1) {
    const dateKey = addDays(todayKey, -offset);
    const entry = checkIns[dateKey];
    const xp = computeDayXp(entry);
    cells.push({
      dateKey,
      label: formatFullDate(dateKey),
      shortLabel: formatShortDate(dateKey),
      slotsCompleted: xp.slotsCompleted,
      xpEarned: xp.totalXp,
      baseXp: xp.baseXp,
      multiplier: xp.multiplier,
      wordsRead: entry?.wordsRead ?? 0,
      outcome: entry?.eveningOutcome ?? null,
      isToday: dateKey === todayKey,
      shieldUsed: shieldUsedDates.has(dateKey),
    });
  }
  return cells;
}

function getMondayStartKey(dateKey: string): string {
  const dt = parseDateKey(dateKey);
  const day = dt.getDay(); // 0=Sun..6=Sat
  const diffToMonday = day === 0 ? -6 : 1 - day;
  dt.setDate(dt.getDate() + diffToMonday);
  return getLocalDateKey(dt);
}

function computeFastestRecoveryInRange(
  checkIns: Record<string, DailyCheckIn>,
  startKey: string,
  endKey: string,
  todayKey: string
): number | null {
  const limit = endKey < todayKey ? endKey : todayKey;
  let seenActive = false;
  let gap = 0;
  let best: number | null = null;
  let cursor = startKey;

  while (cursor <= limit) {
    const slots = countSlotsCompleted(checkIns[cursor]);
    if (slots > 0) {
      if (seenActive && gap > 0) {
        if (best === null || gap < best) {
          best = gap;
        }
      }
      seenActive = true;
      gap = 0;
    } else if (seenActive && cursor < todayKey) {
      gap += 1;
    }
    cursor = addDays(cursor, 1);
  }
  return best;
}

function computeWeekMetrics(
  checkIns: Record<string, DailyCheckIn>,
  mondayKey: string,
  todayKey: string
): WeekMetrics {
  const weekEndKey = addDays(mondayKey, 6);
  let slicesCompleted = 0;
  let wordsRead = 0;
  let slotsCompleted = 0;
  let elapsedDays = 0;

  for (let i = 0; i < 7; i += 1) {
    const key = addDays(mondayKey, i);
    if (key <= todayKey) {
      elapsedDays += 1;
    }
    const entry = checkIns[key];
    if (entry) {
      if (entry.morningReadDone) slicesCompleted += 1;
      wordsRead += entry.wordsRead ?? 0;
      slotsCompleted += countSlotsCompleted(entry);
    }
  }

  const denominator = Math.max(3, elapsedDays * 3);
  const consistencyPct = Math.min(100, Math.round((slotsCompleted / denominator) * 100));
  const fastestRecoveryDays = computeFastestRecoveryInRange(
    checkIns,
    mondayKey,
    weekEndKey,
    todayKey
  );

  return {
    weekStartKey: mondayKey,
    weekEndKey,
    slicesCompleted,
    wordsRead,
    slotsCompleted,
    consistencyPct,
    fastestRecoveryDays,
  };
}

export function buildGhostRunReport(
  checkIns: Record<string, DailyCheckIn>,
  todayKey: string = getLocalDateKey()
): GhostRunReport {
  const currentMonday = getMondayStartKey(todayKey);
  const currentWeek = computeWeekMetrics(checkIns, currentMonday, todayKey);

  const weekKeys = new Set<string>();
  for (const key of Object.keys(checkIns)) {
    if (countSlotsCompleted(checkIns[key]) > 0 && key <= todayKey) {
      weekKeys.add(getMondayStartKey(key));
    }
  }

  const priorWeeks: WeekMetrics[] = [];
  for (const wk of weekKeys) {
    if (wk !== currentMonday) {
      priorWeeks.push(computeWeekMetrics(checkIns, wk, todayKey));
    }
  }

  if (priorWeeks.length === 0) {
    return {
      currentWeek,
      bestWeek: null,
      hasHistoricalBest: false,
    };
  }

  priorWeeks.sort((a, b) => {
    if (b.slotsCompleted !== a.slotsCompleted) return b.slotsCompleted - a.slotsCompleted;
    if (b.slicesCompleted !== a.slicesCompleted) return b.slicesCompleted - a.slicesCompleted;
    return b.wordsRead - a.wordsRead;
  });

  return {
    currentWeek,
    bestWeek: priorWeeks[0],
    hasHistoricalBest: true,
  };
}

export function createInitialState(nowIso: string = new Date().toISOString()): AppState {
  const demoDeck = createDemoDeck(nowIso);
  return {
    version: BACKUP_VERSION,
    decks: [demoDeck],
    activeDeckId: demoDeck.id,
    checkIns: {},
    preferences: {
      fontSizePx: 18,
      focusTimerMinutes: 3,
    },
    demoRemoved: false,
    lastUpdatedAt: nowIso,
  };
}

function normalizeDeck(raw: unknown): Deck | null {
  if (!raw || typeof raw !== 'object') return null;
  const candidate = raw as Partial<Deck>;
  if (typeof candidate.id !== 'string' || typeof candidate.title !== 'string') return null;
  if (!Array.isArray(candidate.slices)) return null;

  const slices: ProcessedSlice[] = candidate.slices
    .filter((s): s is ProcessedSlice => Boolean(s && typeof s === 'object' && typeof s.content === 'string'))
    .map((s, idx) => ({
      index: idx,
      title: typeof s.title === 'string' && s.title.trim() ? s.title : `Slice ${String(idx + 1).padStart(2, '0')}`,
      content: s.content,
      wordCount: typeof s.wordCount === 'number' && s.wordCount >= 0 ? Math.round(s.wordCount) : 0,
      estimatedMinutes: typeof s.estimatedMinutes === 'number' && s.estimatedMinutes >= 1 ? Math.round(s.estimatedMinutes) : 1,
    }));

  if (slices.length === 0) return null;

  const maxIndex = Math.max(0, slices.length - 1);
  const currentSliceIndex =
    typeof candidate.currentSliceIndex === 'number'
      ? Math.max(0, Math.min(maxIndex, Math.round(candidate.currentSliceIndex)))
      : 0;

  const completedSliceIndices = Array.isArray(candidate.completedSliceIndices)
    ? Array.from(
        new Set(
          candidate.completedSliceIndices.filter(
            (n): n is number => typeof n === 'number' && Number.isInteger(n) && n >= 0 && n <= maxIndex
          )
        )
      ).sort((a, b) => a - b)
    : [];

  return {
    id: candidate.id,
    title: candidate.title.trim() || 'Untitled Deck',
    isDemo: Boolean(candidate.isDemo),
    createdAt: typeof candidate.createdAt === 'string' ? candidate.createdAt : new Date().toISOString(),
    sliceSize:
      typeof candidate.sliceSize === 'number' && candidate.sliceSize >= 100
        ? Math.round(candidate.sliceSize)
        : 750,
    currentSliceIndex,
    completedSliceIndices,
    slices,
    totalWords:
      typeof candidate.totalWords === 'number' && candidate.totalWords >= 0
        ? Math.round(candidate.totalWords)
        : slices.reduce((sum, s) => sum + s.wordCount, 0),
    cleanupSummary:
      candidate.cleanupSummary && typeof candidate.cleanupSummary === 'object'
        ? {
            dehyphenatedCount: Number(candidate.cleanupSummary.dehyphenatedCount) || 0,
            pageLinesRemoved: Number(candidate.cleanupSummary.pageLinesRemoved) || 0,
            paragraphsCount: Number(candidate.cleanupSummary.paragraphsCount) || 0,
          }
        : undefined,
  };
}

function normalizeCheckIns(raw: unknown): Record<string, DailyCheckIn> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const result: Record<string, DailyCheckIn> = {};
  for (const [key, value] of Object.entries(raw as Record<string, unknown>)) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(key)) continue;
    if (!value || typeof value !== 'object') continue;
    const item = value as Partial<DailyCheckIn>;
    const eveningOutcome: ReflectionOutcome | null =
      item.eveningOutcome === 'win' || item.eveningOutcome === 'slip' ? item.eveningOutcome : null;
    result[key] = {
      dateKey: key,
      morningReadDone: Boolean(item.morningReadDone),
      morningReadAt: typeof item.morningReadAt === 'string' ? item.morningReadAt : undefined,
      deckId: typeof item.deckId === 'string' ? item.deckId : undefined,
      sliceIndex: typeof item.sliceIndex === 'number' ? item.sliceIndex : undefined,
      wordsRead: typeof item.wordsRead === 'number' && item.wordsRead >= 0 ? Math.round(item.wordsRead) : 0,
      middayCueText: typeof item.middayCueText === 'string' ? item.middayCueText : '',
      middayCueDone: Boolean(item.middayCueDone),
      middayCueAt: typeof item.middayCueAt === 'string' ? item.middayCueAt : undefined,
      eveningText: typeof item.eveningText === 'string' ? item.eveningText : '',
      eveningOutcome,
      eveningDone: Boolean(item.eveningDone),
      eveningAt: typeof item.eveningAt === 'string' ? item.eveningAt : undefined,
    };
  }
  return result;
}

export function normalizeAppState(raw: unknown): AppState | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const candidate = raw as Partial<AppState>;
  if (!Array.isArray(candidate.decks)) return null;

  const decks = candidate.decks.map(normalizeDeck).filter((d): d is Deck => d !== null);
  const activeDeckId =
    typeof candidate.activeDeckId === 'string' && decks.some((d) => d.id === candidate.activeDeckId)
      ? candidate.activeDeckId
      : decks[0]?.id ?? null;

  const prefs = candidate.preferences as Partial<ReaderPreferences> | undefined;
  const fontSizePx =
    prefs && typeof prefs.fontSizePx === 'number'
      ? Math.max(15, Math.min(24, Math.round(prefs.fontSizePx)))
      : 18;
  const focusTimerMinutes =
    prefs && typeof prefs.focusTimerMinutes === 'number'
      ? Math.max(1, Math.min(30, Math.round(prefs.focusTimerMinutes)))
      : 3;

  return {
    version: BACKUP_VERSION,
    decks,
    activeDeckId,
    checkIns: normalizeCheckIns(candidate.checkIns),
    preferences: { fontSizePx, focusTimerMinutes },
    demoRemoved: Boolean(candidate.demoRemoved),
    lastUpdatedAt:
      typeof candidate.lastUpdatedAt === 'string'
        ? candidate.lastUpdatedAt
        : new Date().toISOString(),
  };
}

export function loadState(): AppState {
  if (typeof window === 'undefined' || !window.localStorage) {
    return createInitialState();
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialState();
    const parsed = JSON.parse(raw);
    const normalized = normalizeAppState(parsed);
    return normalized ?? createInitialState();
  } catch {
    return createInitialState();
  }
}

export function saveState(state: AppState): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    const next: AppState = {
      ...state,
      lastUpdatedAt: new Date().toISOString(),
    };
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Gracefully ignore storage quota errors
  }
}

export function buildExportPayload(state: AppState): ExportPayload {
  return {
    app: STORAGE_KEY,
    version: BACKUP_VERSION,
    exportedAt: new Date().toISOString(),
    state,
  };
}

export function parseBackupJson(jsonText: string): { state: AppState | null; error: string | null } {
  if (!jsonText || !jsonText.trim()) {
    return { state: null, error: 'The backup file is empty.' };
  }
  try {
    const parsed = JSON.parse(jsonText);
    const candidateState =
      parsed && typeof parsed === 'object' && 'state' in parsed ? parsed.state : parsed;
    const normalized = normalizeAppState(candidateState);
    if (!normalized) {
      return {
        state: null,
        error: 'Unrecognized backup structure. Please choose a valid Daily Drip JSON export.',
      };
    }
    return { state: normalized, error: null };
  } catch {
    return { state: null, error: 'Could not parse JSON. Ensure the file is valid JSON text.' };
  }
}

export function triggerJsonDownload(state: AppState): void {
  const payload = buildExportPayload(state);
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `saif-daily-drip-backup-${getLocalDateKey()}.json`;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}
