import { useState, useEffect, useRef } from 'react';
import {
  Flame,
  Award,
  Zap,
  ShieldCheck,
  ShieldAlert,
  Play,
  Pause,
  RotateCcw,
  ChevronLeft,
  ChevronRight,
  Check,
  BookOpen,
  Sparkles,
  Clock,
  Minus,
  Plus,
  AlertTriangle,
} from 'lucide-react';
import { endsWithoutTerminalPunctuation } from '../utils/textProcessor';
import {
  SLOT_XP,
  computeDayXp,
  formatFullDate,
  type DailyCheckIn,
  type Deck,
  type RankProgress,
  type ReflectionOutcome,
  type StreakReport,
} from '../utils/storage';

interface TodayViewProps {
  todayKey: string;
  activeDeck: Deck | null;
  todayCheckIn: DailyCheckIn;
  rank: RankProgress;
  streak: StreakReport;
  fontSizePx: number;
  focusTimerMinutes: number;
  onChangeFontSize: (nextPx: number) => void;
  onSelectSliceIndex: (deckId: string, index: number) => void;
  onMarkMorningRead: (deckId: string, sliceIndex: number, wordsRead: number) => void;
  onUndoMorningRead: () => void;
  onDraftMiddayCue: (cueText: string) => void;
  onSaveMiddayCue: (cueText: string) => void;
  onDraftEveningReflection: (note: string, outcome: ReflectionOutcome) => void;
  onSaveEveningReflection: (note: string, outcome: ReflectionOutcome) => void;
  onOpenDecks: () => void;
}

function formatTimer(totalSeconds: number): string {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function TodayView({
  todayKey,
  activeDeck,
  todayCheckIn,
  rank,
  streak,
  fontSizePx,
  focusTimerMinutes,
  onChangeFontSize,
  onSelectSliceIndex,
  onMarkMorningRead,
  onUndoMorningRead,
  onDraftMiddayCue,
  onSaveMiddayCue,
  onDraftEveningReflection,
  onSaveEveningReflection,
  onOpenDecks,
}: TodayViewProps) {
  const dayXp = computeDayXp(todayCheckIn);
  const allThreeDone = dayXp.slotsCompleted === 3;

  // Reading slice reference
  const currentSlice = activeDeck
    ? activeDeck.slices[Math.min(activeDeck.currentSliceIndex, activeDeck.slices.length - 1)]
    : null;
  const totalSlices = activeDeck?.slices.length ?? 0;
  const displaySliceNum = activeDeck ? String(activeDeck.currentSliceIndex + 1).padStart(2, '0') : '00';
  const displayTotalNum = String(totalSlices).padStart(2, '0');
  const isCurrentSliceCompleted = activeDeck
    ? activeDeck.completedSliceIndices.includes(activeDeck.currentSliceIndex)
    : false;
  const isFinalSliceTruncated = Boolean(
    activeDeck &&
      currentSlice &&
      activeDeck.currentSliceIndex === activeDeck.slices.length - 1 &&
      endsWithoutTerminalPunctuation(currentSlice.content)
  );

  // Focus Timer state
  const defaultTimerSeconds = focusTimerMinutes * 60;
  const [secondsLeft, setSecondsLeft] = useState(defaultTimerSeconds);
  const [timerRunning, setTimerRunning] = useState(false);

  useEffect(() => {
    setSecondsLeft(defaultTimerSeconds);
    setTimerRunning(false);
  }, [defaultTimerSeconds]);

  useEffect(() => {
    if (!timerRunning) return;
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setTimerRunning(false);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [timerRunning]);

  // Reading card scroll progress
  const readerRef = useRef<HTMLDivElement | null>(null);
  const [scrollProgress, setScrollProgress] = useState(0);

  useEffect(() => {
    setScrollProgress(0);
    if (readerRef.current) {
      readerRef.current.scrollTop = 0;
    }
  }, [activeDeck?.id, activeDeck?.currentSliceIndex]);

  const handleReaderScroll = () => {
    const el = readerRef.current;
    if (!el) return;
    const maxScroll = el.scrollHeight - el.clientHeight;
    if (maxScroll <= 10) {
      setScrollProgress(100);
      return;
    }
    setScrollProgress(Math.min(100, Math.max(0, Math.round((el.scrollTop / maxScroll) * 100))));
  };

  // Drafts flow directly through persisted app state so reloads never drop in-progress text
  const cueDraft = todayCheckIn.middayCueText;
  const [cueError, setCueError] = useState<string | null>(null);

  const eveningDraft = todayCheckIn.eveningText;
  const outcomeDraft: ReflectionOutcome = todayCheckIn.eveningOutcome ?? 'win';
  const [eveningError, setEveningError] = useState<string | null>(null);

  const handleCueSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = cueDraft.trim();
    if (!trimmed) {
      setCueError('Write one concrete action cue to lock in your midday slot.');
      return;
    }
    setCueError(null);
    onSaveMiddayCue(trimmed);
  };

  const handleEveningSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = eveningDraft.trim();
    if (!trimmed) {
      setEveningError('Add a short outcome line before locking your evening reflection.');
      return;
    }
    setEveningError(null);
    onSaveEveningReflection(trimmed, outcomeDraft);
  };

  const deckProgressPct =
    activeDeck && activeDeck.slices.length > 0
      ? Math.round((activeDeck.completedSliceIndices.length / activeDeck.slices.length) * 100)
      : 0;

  return (
    <div className="space-y-6 animate-view-in">
      {/* Hero Status Strip */}
      <section aria-label="Daily status summary" className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div>
            <h1 className="text-[28px] sm:text-[32px] font-semibold tracking-tight text-[#edf2f7] leading-tight">
              Welcome back, Saif
            </h1>
            <p className="text-[14px] text-[#8594a8] mt-1">
              {formatFullDate(todayKey)}
              <span className="mx-2 text-[#6e7b8e]" aria-hidden="true">·</span>
              <span className="font-mono text-[13px] tabular-nums text-[#edf2f7]">
                {dayXp.totalXp} XP
              </span>{' '}
              earned today
            </p>
          </div>
          <div className="text-[13px] text-[#8594a8] font-mono tabular-nums">
            Check-ins: <span className={allThreeDone ? 'text-[#10b981] font-semibold' : 'text-[#edf2f7]'}>{dayXp.slotsCompleted}/3</span>
          </div>
        </div>

        {/* 4 High-Contrast Metric Cards */}
        <div className="grid grid-cols-2 xl:grid-cols-4 gap-3 sm:gap-4">
          <div className="matte-card matte-card-hover rounded-xl p-4 flex flex-col justify-between gap-2 min-w-0">
            <div className="flex items-center justify-between gap-2 text-[12px] text-[#8594a8]">
              <span className="truncate">Current Streak</span>
              <Flame
                className={`w-4 h-4 shrink-0 ${streak.currentStreak > 0 ? 'text-[#10b981]' : 'text-[#6e7b8e]'}`}
                aria-hidden="true"
              />
            </div>
            <div className="flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-1">
              <div className="font-mono text-[22px] sm:text-[24px] font-semibold text-[#edf2f7] tabular-nums leading-none">
                {streak.currentStreak}
                <span className="text-[13px] font-normal text-[#8594a8] ml-1.5">
                  {streak.currentStreak === 1 ? 'day' : 'days'}
                </span>
              </div>
              <span className="text-[11px] text-[#8594a8] whitespace-nowrap">
                {streak.longestStreak > 0 ? `Best ${streak.longestStreak}d` : 'Day 1 starts'}
              </span>
            </div>
          </div>

          <div className="matte-card matte-card-hover rounded-xl p-4 flex flex-col justify-between gap-2 min-w-0">
            <div className="flex items-center justify-between gap-2 text-[12px] text-[#8594a8]">
              <span className="truncate">Rank Tier</span>
              <Award className="w-4 h-4 shrink-0 text-[#f59e0b]" aria-hidden="true" />
            </div>
            <div className="flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-1">
              <span className="text-[20px] sm:text-[22px] font-semibold text-[#f59e0b] leading-none">
                {rank.current.label}
              </span>
              <span className="font-mono text-[12px] text-[#8594a8] tabular-nums whitespace-nowrap">
                {rank.totalXp} XP
              </span>
            </div>
          </div>

          <div className="matte-card matte-card-hover rounded-xl p-4 flex flex-col justify-between gap-2 min-w-0">
            <div className="flex items-center justify-between gap-2 text-[12px] text-[#8594a8]">
              <span className="truncate">Combo Multiplier</span>
              <Zap
                className={`w-4 h-4 shrink-0 ${dayXp.multiplier > 1 ? 'text-[#f59e0b]' : 'text-[#6e7b8e]'}`}
                aria-hidden="true"
              />
            </div>
            <div className="flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-1">
              <span className="font-mono text-[22px] sm:text-[24px] font-semibold text-[#edf2f7] tabular-nums leading-none">
                {dayXp.multiplier.toFixed(1)}x
              </span>
              <span className="text-[11px] sm:text-[12px] text-[#8594a8] whitespace-nowrap">
                {dayXp.slotsCompleted === 3 ? 'Peak boost' : `${3 - dayXp.slotsCompleted} left`}
              </span>
            </div>
          </div>

          <div className="matte-card matte-card-hover rounded-xl p-4 flex flex-col justify-between gap-2 min-w-0">
            <div className="flex items-center justify-between gap-2 text-[12px] text-[#8594a8]">
              <span className="truncate">Shield Status</span>
              {streak.shieldActive ? (
                <ShieldCheck className="w-4 h-4 shrink-0 text-[#10b981]" aria-hidden="true" />
              ) : (
                <ShieldAlert className="w-4 h-4 shrink-0 text-[#f59e0b]" aria-hidden="true" />
              )}
            </div>
            <div className="flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-1">
              <span
                className={`text-[20px] font-semibold leading-none ${
                  streak.shieldActive ? 'text-[#10b981]' : 'text-[#f59e0b]'
                }`}
              >
                {streak.shieldActive ? 'Active' : 'Depleted'}
              </span>
              <span className="text-[11px] text-[#8594a8] whitespace-nowrap">
                Never Miss Twice
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Focus Reading Stage (Editorial Card) */}
      <section aria-label="Today's reading slice" className="matte-card rounded-2xl overflow-hidden">
        {/* Subtle Top Reading Progress Bar */}
        <div className="h-[3px] w-full bg-white/[0.05]">
          <div
            className={`h-full transition-transform duration-150 origin-left ${
              allThreeDone || isCurrentSliceCompleted ? 'bg-[#10b981]' : 'bg-[#3b82f6]'
            }`}
            style={{
              width: `${Math.max(activeDeck ? 4 : 0, scrollProgress || deckProgressPct)}%`,
              transition: 'width 220ms cubic-bezier(0.16, 1, 0.3, 1)',
            }}
          />
        </div>

        {activeDeck && currentSlice ? (
          <>
            {/* Reader Toolbar */}
            <div className="px-4 sm:px-6 py-3.5 border-b border-white/[0.08] flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 min-w-0 text-[13px]">
                <button
                  type="button"
                  onClick={onOpenDecks}
                  className="inline-flex items-center gap-1.5 font-medium text-[#3b82f6] hover:text-[#60a5fa] transition-colors truncate max-w-[200px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3b82f6] rounded"
                  title={`Manage deck: ${activeDeck.title}`}
                >
                  <BookOpen className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span className="truncate">{activeDeck.title}</span>
                </button>
                <span className="text-[#6e7b8e]" aria-hidden="true">·</span>
                <span className="font-mono text-[12px] text-[#edf2f7] tabular-nums whitespace-nowrap">
                  Slice {displaySliceNum} / {displayTotalNum}
                </span>
                <span className="text-[#6e7b8e]" aria-hidden="true">·</span>
                <span className="font-mono text-[12px] text-[#8594a8] tabular-nums whitespace-nowrap">
                  ~{currentSlice.estimatedMinutes} min ({currentSlice.wordCount} words)
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {/* Focus Timer */}
                <div className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[#070a0f] border border-white/[0.08]">
                  <Clock className="w-3.5 h-3.5 text-[#3b82f6] mr-0.5" aria-hidden="true" />
                  <span
                    data-testid="focus-timer-display"
                    className={`font-mono text-[12px] tabular-nums w-[42px] text-center ${
                      secondsLeft === 0 ? 'text-[#10b981]' : 'text-[#edf2f7]'
                    }`}
                  >
                    {formatTimer(secondsLeft)}
                  </span>
                  <button
                    type="button"
                    onClick={() => setTimerRunning((r) => !r)}
                    aria-label={timerRunning ? 'Pause focus timer' : 'Start focus timer'}
                    className="min-w-[28px] min-h-[28px] flex items-center justify-center rounded text-[#edf2f7] hover:bg-white/[0.08] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3b82f6]"
                  >
                    {timerRunning ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setTimerRunning(false);
                      setSecondsLeft(defaultTimerSeconds);
                    }}
                    aria-label="Reset focus timer"
                    className="min-w-[28px] min-h-[28px] flex items-center justify-center rounded text-[#8594a8] hover:text-[#edf2f7] hover:bg-white/[0.08] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3b82f6]"
                  >
                    <RotateCcw className="w-3 h-3" />
                  </button>
                </div>

                {/* Font Size Stepper */}
                <div className="inline-flex items-center gap-0.5 px-1.5 py-1 rounded-lg bg-[#070a0f] border border-white/[0.08]">
                  <button
                    type="button"
                    onClick={() => onChangeFontSize(Math.max(15, fontSizePx - 1))}
                    disabled={fontSizePx <= 15}
                    aria-label="Decrease reading font size"
                    className="min-w-[28px] min-h-[28px] px-1 flex items-center justify-center rounded text-[12px] font-medium text-[#edf2f7] hover:bg-white/[0.08] disabled:opacity-35 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3b82f6]"
                  >
                    A<Minus className="w-2.5 h-2.5 ml-0.5" aria-hidden="true" />
                  </button>
                  <span className="font-mono text-[11px] text-[#8594a8] tabular-nums w-8 text-center">
                    {fontSizePx}
                  </span>
                  <button
                    type="button"
                    onClick={() => onChangeFontSize(Math.min(24, fontSizePx + 1))}
                    disabled={fontSizePx >= 24}
                    aria-label="Increase reading font size"
                    className="min-w-[28px] min-h-[28px] px-1 flex items-center justify-center rounded text-[12px] font-medium text-[#edf2f7] hover:bg-white/[0.08] disabled:opacity-35 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3b82f6]"
                  >
                    A<Plus className="w-2.5 h-2.5 ml-0.5" aria-hidden="true" />
                  </button>
                </div>

                {/* Slice Stepper */}
                <div className="inline-flex items-center gap-0.5">
                  <button
                    type="button"
                    onClick={() => onSelectSliceIndex(activeDeck.id, Math.max(0, activeDeck.currentSliceIndex - 1))}
                    disabled={activeDeck.currentSliceIndex === 0}
                    aria-label="Previous slice"
                    className="min-w-[34px] min-h-[34px] flex items-center justify-center rounded-lg border border-white/[0.08] text-[#edf2f7] hover:bg-white/[0.06] disabled:opacity-30 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3b82f6]"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onSelectSliceIndex(
                        activeDeck.id,
                        Math.min(activeDeck.slices.length - 1, activeDeck.currentSliceIndex + 1)
                      )
                    }
                    disabled={activeDeck.currentSliceIndex >= activeDeck.slices.length - 1}
                    aria-label="Next slice"
                    className="min-w-[34px] min-h-[34px] flex items-center justify-center rounded-lg border border-white/[0.08] text-[#edf2f7] hover:bg-white/[0.06] disabled:opacity-30 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3b82f6]"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>

            {/* Editorial Serif Reading Body */}
            <div className="relative">
              <div
                ref={readerRef}
                onScroll={handleReaderScroll}
                className="px-5 sm:px-10 md:px-14 py-7 sm:py-9 pb-12 max-h-[420px] overflow-y-auto"
              >
                <article className="mx-auto max-w-[68ch] space-y-5">
                  <header className="space-y-2 pb-4 border-b border-white/[0.06]">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="font-mono text-[12px] text-[#8594a8] tabular-nums">
                        {isCurrentSliceCompleted ? 'Completed slice' : 'Today’s reading'}
                      </div>
                      {isFinalSliceTruncated && (
                        <span
                          data-testid="truncated-slice-badge"
                          className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded bg-[#f59e0b]/12 border border-[#f59e0b]/35 text-[11px] font-mono text-[#f59e0b]"
                        >
                          <AlertTriangle className="w-3 h-3 shrink-0" aria-hidden="true" />
                          Truncated / Ends Mid-Sentence
                        </span>
                      )}
                    </div>
                    <h2 className="font-serif text-[24px] sm:text-[28px] font-medium text-[#edf2f7] leading-snug text-balance break-words">
                      {currentSlice.title}
                    </h2>
                  </header>

                  <div
                    className="font-serif text-[#e2e8f0] space-y-5 leading-[1.78] tracking-[0.005em] break-words"
                    style={{ fontSize: `${fontSizePx}px` }}
                  >
                    {currentSlice.content.split(/\n{2,}/).map((para, idx) => (
                      <p key={idx}>{para}</p>
                    ))}
                  </div>
                </article>
              </div>
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 bottom-0 h-10 bg-gradient-to-t from-[#0c1017] to-transparent"
              />
            </div>
          </>
        ) : (
          <div className="px-6 py-16 text-center space-y-4">
            <BookOpen className="w-8 h-8 text-[#6e7b8e] mx-auto" aria-hidden="true" />
            <div className="space-y-1.5">
              <h2 className="text-[20px] font-semibold text-[#edf2f7]">No active deck selected</h2>
              <p className="text-[14px] text-[#8594a8] max-w-md mx-auto">
                Import any plain text file or paste raw notes in Decks &amp; Import to slice them into daily three-page readings.
              </p>
            </div>
            <button
              type="button"
              onClick={onOpenDecks}
              className="inline-flex items-center justify-center px-5 py-2.5 rounded-lg bg-[#3b82f6] hover:bg-[#2563eb] text-[#edf2f7] text-[14px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3b82f6] focus-visible:ring-offset-2 focus-visible:ring-offset-[#0c1017]"
            >
              Go to Decks &amp; Import
            </button>
          </div>
        )}
      </section>

      {/* 3-Step Daily Check-In Dock */}
      <section aria-label="Daily three-step check-in" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-[18px] font-semibold text-[#edf2f7]">Daily Check-In</h2>
            <p className="text-[13px] text-[#8594a8]">
              Complete all three slots today to unlock the 2.0x combo multiplier and lock the heatmap cell.
            </p>
          </div>
          {allThreeDone && (
            <div
              data-testid="daily-complete-banner"
              className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#10b981]/15 border border-[#10b981]/40 text-[#10b981] text-[13px] font-medium animate-celebrate"
            >
              <Sparkles className="w-4 h-4" aria-hidden="true" />
              <span>Day locked in · 2.0x · {dayXp.totalXp} XP</span>
            </div>
          )}
        </div>

        <div
          className={`grid grid-cols-1 lg:grid-cols-3 gap-4 rounded-2xl transition-all duration-300 ${
            allThreeDone ? 'p-1.5 bg-[#10b981]/[0.06] ring-1 ring-[#10b981]/35' : ''
          }`}
        >
          {/* Slot 1: Morning Read */}
          <div
            className={`matte-card rounded-xl p-5 flex flex-col justify-between gap-4 ${
              todayCheckIn.morningReadDone ? 'border-[#10b981]/40' : ''
            }`}
          >
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2 text-[12px]">
                <span className="font-mono font-medium text-[#edf2f7]">01 · Morning Read</span>
                <span className="font-mono text-[#f59e0b] tabular-nums">+{SLOT_XP.morningRead} XP</span>
              </div>
              <p className="text-[13px] text-[#8594a8]">
                {activeDeck && currentSlice
                  ? `Finish Slice ${displaySliceNum} (${currentSlice.wordCount} words) from ${activeDeck.title}.`
                  : 'Read today’s slice from an active deck.'}
              </p>
            </div>

            <div className="flex items-center gap-2">
              {todayCheckIn.morningReadDone ? (
                <>
                  <div className="flex-1 min-h-[42px] px-3.5 rounded-lg bg-[#10b981]/15 border border-[#10b981]/35 text-[#10b981] text-[13px] font-medium inline-flex items-center justify-center gap-1.5">
                    <Check className="w-4 h-4" aria-hidden="true" />
                    Slice marked read
                  </div>
                  <button
                    type="button"
                    onClick={onUndoMorningRead}
                    className="min-h-[42px] px-3 rounded-lg border border-white/[0.1] text-[#8594a8] hover:text-[#edf2f7] hover:bg-white/[0.04] text-[12px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3b82f6]"
                  >
                    Undo
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  disabled={!activeDeck || !currentSlice}
                  onClick={() => {
                    if (activeDeck && currentSlice) {
                      onMarkMorningRead(activeDeck.id, activeDeck.currentSliceIndex, currentSlice.wordCount);
                    }
                  }}
                  className="w-full min-h-[42px] px-4 rounded-lg bg-[#3b82f6] hover:bg-[#2563eb] disabled:opacity-40 disabled:cursor-not-allowed text-[#edf2f7] text-[13px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3b82f6]"
                >
                  Mark Slice Read
                </button>
              )}
            </div>
          </div>

          {/* Slot 2: Midday Cue */}
          <form
            onSubmit={handleCueSubmit}
            className={`matte-card rounded-xl p-5 flex flex-col justify-between gap-4 ${
              todayCheckIn.middayCueDone ? 'border-[#10b981]/40' : ''
            }`}
          >
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2 text-[12px]">
                <span className="font-mono font-medium text-[#edf2f7]">02 · Midday Cue</span>
                <span className="font-mono text-[#f59e0b] tabular-nums">+{SLOT_XP.middayCue} XP</span>
              </div>
              <div>
                <label htmlFor="midday-cue-input" className="sr-only">
                  Action cue you will apply today
                </label>
                <input
                  id="midday-cue-input"
                  type="text"
                  value={cueDraft}
                  onChange={(e) => {
                    onDraftMiddayCue(e.target.value);
                    if (cueError) setCueError(null);
                  }}
                  placeholder="One action you will apply today..."
                  maxLength={140}
                  className="w-full min-h-[42px] px-3 rounded-lg bg-[#05070a] border border-white/[0.1] text-[13px] text-[#edf2f7] placeholder:text-[#6e7b8e] focus:outline-none focus:border-[#3b82f6] focus:ring-1 focus:ring-[#3b82f6] transition-colors"
                />
                {cueError && (
                  <p className="text-[12px] text-[#f59e0b] mt-1.5" role="alert">
                    {cueError}
                  </p>
                )}
              </div>
            </div>

            <button
              type="submit"
              className={`w-full min-h-[42px] px-4 rounded-lg text-[13px] font-medium transition-colors inline-flex items-center justify-center gap-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3b82f6] ${
                todayCheckIn.middayCueDone
                  ? 'bg-[#10b981]/15 border border-[#10b981]/35 text-[#10b981] hover:bg-[#10b981]/20'
                  : 'bg-[#111722] border border-white/[0.14] text-[#edf2f7] hover:bg-white/[0.08]'
              }`}
            >
              {todayCheckIn.middayCueDone ? (
                <>
                  <Check className="w-4 h-4" aria-hidden="true" />
                  Update Cue
                </>
              ) : (
                'Save Action Cue'
              )}
            </button>
          </form>

          {/* Slot 3: Evening Reflection */}
          <form
            onSubmit={handleEveningSubmit}
            className={`matte-card rounded-xl p-5 flex flex-col justify-between gap-4 ${
              todayCheckIn.eveningDone ? 'border-[#10b981]/40' : ''
            }`}
          >
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2 text-[12px]">
                <span className="font-mono font-medium text-[#edf2f7]">03 · Evening Reflection</span>
                <span className="font-mono text-[#f59e0b] tabular-nums">+{SLOT_XP.eveningReflection} XP</span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => onDraftEveningReflection(eveningDraft, 'win')}
                  aria-pressed={outcomeDraft === 'win'}
                  className={`flex-1 min-h-[36px] rounded-lg text-[12px] font-medium border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3b82f6] ${
                    outcomeDraft === 'win'
                      ? 'bg-[#10b981]/15 border-[#10b981]/45 text-[#10b981]'
                      : 'bg-[#05070a] border-white/[0.08] text-[#8594a8] hover:text-[#edf2f7]'
                  }`}
                >
                  Win
                </button>
                <button
                  type="button"
                  onClick={() => onDraftEveningReflection(eveningDraft, 'slip')}
                  aria-pressed={outcomeDraft === 'slip'}
                  className={`flex-1 min-h-[36px] rounded-lg text-[12px] font-medium border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3b82f6] ${
                    outcomeDraft === 'slip'
                      ? 'bg-[#f59e0b]/15 border-[#f59e0b]/45 text-[#f59e0b]'
                      : 'bg-[#05070a] border-white/[0.08] text-[#8594a8] hover:text-[#edf2f7]'
                  }`}
                >
                  Slip
                </button>
              </div>
              <div>
                <label htmlFor="evening-reflection-input" className="sr-only">
                  Short evening outcome note
                </label>
                <input
                  id="evening-reflection-input"
                  type="text"
                  value={eveningDraft}
                  onChange={(e) => {
                    onDraftEveningReflection(e.target.value, outcomeDraft);
                    if (eveningError) setEveningError(null);
                  }}
                  placeholder="How did the cue play out?"
                  maxLength={160}
                  className="w-full min-h-[42px] px-3 rounded-lg bg-[#05070a] border border-white/[0.1] text-[13px] text-[#edf2f7] placeholder:text-[#6e7b8e] focus:outline-none focus:border-[#3b82f6] focus:ring-1 focus:ring-[#3b82f6] transition-colors"
                />
                {eveningError && (
                  <p className="text-[12px] text-[#f59e0b] mt-1.5" role="alert">
                    {eveningError}
                  </p>
                )}
              </div>
            </div>

            <button
              type="submit"
              className={`w-full min-h-[42px] px-4 rounded-lg text-[13px] font-medium transition-colors inline-flex items-center justify-center gap-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3b82f6] ${
                todayCheckIn.eveningDone
                  ? 'bg-[#10b981]/15 border border-[#10b981]/35 text-[#10b981] hover:bg-[#10b981]/20'
                  : 'bg-[#111722] border border-white/[0.14] text-[#edf2f7] hover:bg-white/[0.08]'
              }`}
            >
              {todayCheckIn.eveningDone ? (
                <>
                  <Check className="w-4 h-4" aria-hidden="true" />
                  Update Reflection
                </>
              ) : (
                'Lock Reflection'
              )}
            </button>
          </form>
        </div>
      </section>
    </div>
  );
}
