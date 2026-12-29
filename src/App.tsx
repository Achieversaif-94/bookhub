import { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { Sidebar, type NavTab } from './components/Sidebar';
import { TodayView } from './components/TodayView';
import { DecksView } from './components/DecksView';
import { StatsView } from './components/StatsView';
import {
  buildGhostRunReport,
  buildHeatmapDays,
  computeDayXp,
  computeTotalXp,
  createEmptyCheckIn,
  createInitialState,
  evaluateStreaksAndShield,
  getLocalDateKey,
  getRankProgress,
  loadState,
  saveState,
  type AppState,
  type Deck,
  type ReflectionOutcome,
} from './utils/storage';

export default function App() {
  const [state, setState] = useState<AppState>(() => loadState());
  const [activeTab, setActiveTab] = useState<NavTab>('today');
  const [todayKey, setTodayKey] = useState<string>(() => getLocalDateKey());

  const latestStateRef = useRef<AppState>(state);
  const saveTimerRef = useRef<number | null>(null);
  const hasMountedRef = useRef(false);

  const flushSave = useCallback((nextState: AppState = latestStateRef.current) => {
    if (saveTimerRef.current !== null) {
      window.clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }
    saveState(nextState);
  }, []);

  // Sync changes to localStorage under saif_daily_drip_v1 (debounced so large decks stay lag-free while typing)
  useEffect(() => {
    latestStateRef.current = state;
    if (!hasMountedRef.current) {
      hasMountedRef.current = true;
      saveState(state);
      return;
    }
    if (saveTimerRef.current !== null) {
      window.clearTimeout(saveTimerRef.current);
    }
    saveTimerRef.current = window.setTimeout(() => {
      saveTimerRef.current = null;
      saveState(latestStateRef.current);
    }, 150);
  }, [state]);

  // Flush any pending draft write before tab reload, close, or backgrounding
  useEffect(() => {
    const handleFlush = () => flushSave(latestStateRef.current);
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        handleFlush();
      }
    };
    window.addEventListener('beforeunload', handleFlush);
    window.addEventListener('pagehide', handleFlush);
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      window.removeEventListener('beforeunload', handleFlush);
      window.removeEventListener('pagehide', handleFlush);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      handleFlush();
    };
  }, [flushSave]);

  // Refresh todayKey automatically if the tab remains open past midnight
  useEffect(() => {
    const id = window.setInterval(() => {
      const current = getLocalDateKey();
      setTodayKey((prev) => (prev === current ? prev : current));
    }, 60_000);
    return () => window.clearInterval(id);
  }, []);

  const activeDeck = useMemo(
    () => state.decks.find((d) => d.id === state.activeDeckId) ?? state.decks[0] ?? null,
    [state.decks, state.activeDeckId]
  );

  const todayCheckIn = useMemo(
    () => state.checkIns[todayKey] ?? createEmptyCheckIn(todayKey),
    [state.checkIns, todayKey]
  );

  const todayXp = useMemo(() => computeDayXp(todayCheckIn), [todayCheckIn]);
  const totalXp = useMemo(() => computeTotalXp(state.checkIns), [state.checkIns]);
  const rank = useMemo(() => getRankProgress(totalXp), [totalXp]);
  const streak = useMemo(
    () => evaluateStreaksAndShield(state.checkIns, todayKey).report,
    [state.checkIns, todayKey]
  );
  const heatmapDays = useMemo(
    () => buildHeatmapDays(state.checkIns, 30, todayKey),
    [state.checkIns, todayKey]
  );
  const ghostRun = useMemo(
    () => buildGhostRunReport(state.checkIns, todayKey),
    [state.checkIns, todayKey]
  );

  const handleChangeFontSize = (nextPx: number) => {
    setState((prev) => ({
      ...prev,
      preferences: { ...prev.preferences, fontSizePx: nextPx },
    }));
  };

  const handleSelectSliceIndex = (deckId: string, index: number) => {
    setState((prev) => ({
      ...prev,
      decks: prev.decks.map((d) =>
        d.id === deckId
          ? {
              ...d,
              currentSliceIndex: Math.max(0, Math.min(d.slices.length - 1, index)),
            }
          : d
      ),
    }));
  };

  const handleMarkMorningRead = (deckId: string, sliceIndex: number, wordsRead: number) => {
    setState((prev) => {
      const existingCheckIn = prev.checkIns[todayKey] ?? createEmptyCheckIn(todayKey);
      const nextCheckIn = {
        ...existingCheckIn,
        morningReadDone: true,
        morningReadAt: new Date().toISOString(),
        deckId,
        sliceIndex,
        wordsRead,
      };
      const nextDecks = prev.decks.map((d) => {
        if (d.id !== deckId) return d;
        const completedSet = new Set(d.completedSliceIndices);
        completedSet.add(sliceIndex);
        return {
          ...d,
          completedSliceIndices: Array.from(completedSet).sort((a, b) => a - b),
        };
      });
      return {
        ...prev,
        decks: nextDecks,
        checkIns: {
          ...prev.checkIns,
          [todayKey]: nextCheckIn,
        },
      };
    });
  };

  const handleUndoMorningRead = () => {
    setState((prev) => {
      const existing = prev.checkIns[todayKey];
      if (!existing) return prev;
      const targetDeckId = existing.deckId;
      const targetSliceIdx = existing.sliceIndex;
      const nextCheckIn = {
        ...existing,
        morningReadDone: false,
        morningReadAt: undefined,
        wordsRead: 0,
      };
      const nextDecks = prev.decks.map((d) => {
        if (d.id !== targetDeckId || typeof targetSliceIdx !== 'number') return d;
        return {
          ...d,
          completedSliceIndices: d.completedSliceIndices.filter((n) => n !== targetSliceIdx),
        };
      });
      return {
        ...prev,
        decks: nextDecks,
        checkIns: {
          ...prev.checkIns,
          [todayKey]: nextCheckIn,
        },
      };
    });
  };

  const handleDraftMiddayCue = (cueText: string) => {
    setState((prev) => {
      const existing = prev.checkIns[todayKey] ?? createEmptyCheckIn(todayKey);
      return {
        ...prev,
        checkIns: {
          ...prev.checkIns,
          [todayKey]: {
            ...existing,
            middayCueText: cueText,
          },
        },
      };
    });
  };

  const handleSaveMiddayCue = (cueText: string) => {
    setState((prev) => {
      const existing = prev.checkIns[todayKey] ?? createEmptyCheckIn(todayKey);
      const nextState: AppState = {
        ...prev,
        checkIns: {
          ...prev.checkIns,
          [todayKey]: {
            ...existing,
            middayCueText: cueText,
            middayCueDone: true,
            middayCueAt: existing.middayCueAt ?? new Date().toISOString(),
          },
        },
      };
      latestStateRef.current = nextState;
      flushSave(nextState);
      return nextState;
    });
  };

  const handleDraftEveningReflection = (note: string, outcome: ReflectionOutcome) => {
    setState((prev) => {
      const existing = prev.checkIns[todayKey] ?? createEmptyCheckIn(todayKey);
      return {
        ...prev,
        checkIns: {
          ...prev.checkIns,
          [todayKey]: {
            ...existing,
            eveningText: note,
            eveningOutcome: outcome,
          },
        },
      };
    });
  };

  const handleSaveEveningReflection = (note: string, outcome: ReflectionOutcome) => {
    setState((prev) => {
      const existing = prev.checkIns[todayKey] ?? createEmptyCheckIn(todayKey);
      const nextState: AppState = {
        ...prev,
        checkIns: {
          ...prev.checkIns,
          [todayKey]: {
            ...existing,
            eveningText: note,
            eveningOutcome: outcome,
            eveningDone: true,
            eveningAt: existing.eveningAt ?? new Date().toISOString(),
          },
        },
      };
      latestStateRef.current = nextState;
      flushSave(nextState);
      return nextState;
    });
  };

  const handleCreateDeck = (newDeck: Deck) => {
    setState((prev) => ({
      ...prev,
      decks: [newDeck, ...prev.decks],
      activeDeckId: newDeck.id,
    }));
  };

  const handleSetActiveDeck = (deckId: string) => {
    setState((prev) => ({
      ...prev,
      activeDeckId: deckId,
    }));
  };

  const handleJumpToSlice = (deckId: string, sliceIndex: number) => {
    setState((prev) => ({
      ...prev,
      activeDeckId: deckId,
      decks: prev.decks.map((d) =>
        d.id === deckId
          ? { ...d, currentSliceIndex: Math.max(0, Math.min(d.slices.length - 1, sliceIndex)) }
          : d
      ),
    }));
    setActiveTab('today');
  };

  const handleToggleSliceComplete = (deckId: string, sliceIndex: number) => {
    setState((prev) => ({
      ...prev,
      decks: prev.decks.map((d) => {
        if (d.id !== deckId) return d;
        const exists = d.completedSliceIndices.includes(sliceIndex);
        const nextCompleted = exists
          ? d.completedSliceIndices.filter((n) => n !== sliceIndex)
          : [...d.completedSliceIndices, sliceIndex].sort((a, b) => a - b);
        return { ...d, completedSliceIndices: nextCompleted };
      }),
    }));
  };

  const handleDeleteDeck = (deckId: string) => {
    setState((prev) => {
      const remaining = prev.decks.filter((d) => d.id !== deckId);
      const removed = prev.decks.find((d) => d.id === deckId);
      const nextActive =
        prev.activeDeckId === deckId ? remaining[0]?.id ?? null : prev.activeDeckId;
      return {
        ...prev,
        decks: remaining,
        activeDeckId: nextActive,
        demoRemoved: prev.demoRemoved || Boolean(removed?.isDemo),
      };
    });
  };

  const handleRemoveDemoDeck = () => {
    setState((prev) => {
      const remaining = prev.decks.filter((d) => !d.isDemo);
      const activeStillExists = remaining.some((d) => d.id === prev.activeDeckId);
      return {
        ...prev,
        decks: remaining,
        activeDeckId: activeStillExists ? prev.activeDeckId : remaining[0]?.id ?? null,
        demoRemoved: true,
      };
    });
  };

  const handleImportState = (nextState: AppState) => {
    setState(nextState);
  };

  const handleResetAllData = () => {
    const fresh = createInitialState();
    setState(fresh);
    setActiveTab('today');
  };

  return (
    <div className="min-h-screen bg-[#05070a] text-[#edf2f7] flex flex-col lg:flex-row">
      {/* Subtle 2% film-grain overlay */}
      <div className="film-grain" aria-hidden="true" />

      {/* Subtle top atmospheric ambient gradient */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-0 top-0 h-[560px] z-0"
        style={{
          background:
            'radial-gradient(ellipse 68% 60% at 55% -12%, rgba(59,130,246,0.08), rgba(16,185,129,0.028) 42%, transparent 72%)',
        }}
      />

      <Sidebar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        rank={rank}
        streak={streak}
        todaySlots={todayXp.slotsCompleted}
      />

      <main className="relative z-10 flex-1 min-w-0 px-4 sm:px-6 lg:px-10 py-6 lg:py-8 pb-[96px] lg:pb-12">
        <div className="mx-auto max-w-[1140px]">
          {activeTab === 'today' && (
            <TodayView
              todayKey={todayKey}
              activeDeck={activeDeck}
              todayCheckIn={todayCheckIn}
              rank={rank}
              streak={streak}
              fontSizePx={state.preferences.fontSizePx}
              focusTimerMinutes={state.preferences.focusTimerMinutes}
              onChangeFontSize={handleChangeFontSize}
              onSelectSliceIndex={handleSelectSliceIndex}
              onMarkMorningRead={handleMarkMorningRead}
              onUndoMorningRead={handleUndoMorningRead}
              onDraftMiddayCue={handleDraftMiddayCue}
              onSaveMiddayCue={handleSaveMiddayCue}
              onDraftEveningReflection={handleDraftEveningReflection}
              onSaveEveningReflection={handleSaveEveningReflection}
              onOpenDecks={() => setActiveTab('decks')}
            />
          )}

          {activeTab === 'decks' && (
            <DecksView
              decks={state.decks}
              activeDeckId={state.activeDeckId}
              onCreateDeck={handleCreateDeck}
              onSetActiveDeck={handleSetActiveDeck}
              onJumpToSlice={handleJumpToSlice}
              onToggleSliceComplete={handleToggleSliceComplete}
              onDeleteDeck={handleDeleteDeck}
              onRemoveDemoDeck={handleRemoveDemoDeck}
            />
          )}

          {activeTab === 'stats' && (
            <StatsView
              state={state}
              heatmapDays={heatmapDays}
              ghostRun={ghostRun}
              rank={rank}
              streak={streak}
              onImportState={handleImportState}
              onResetAllData={handleResetAllData}
            />
          )}
        </div>
      </main>
    </div>
  );
}
