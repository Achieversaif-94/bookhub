import { useState, useRef } from 'react';
import {
  Download,
  Upload,
  RotateCcw,
  Award,
  TrendingUp,
  Check,
  AlertTriangle,
} from 'lucide-react';
import { Heatmap } from './Heatmap';
import {
  RANK_TIERS,
  parseBackupJson,
  triggerJsonDownload,
  type AppState,
  type GhostRunReport,
  type HeatmapCell,
  type RankProgress,
  type StreakReport,
} from '../utils/storage';

interface StatsViewProps {
  state: AppState;
  heatmapDays: HeatmapCell[];
  ghostRun: GhostRunReport;
  rank: RankProgress;
  streak: StreakReport;
  onImportState: (nextState: AppState) => void;
  onResetAllData: () => void;
}

export function StatsView({
  state,
  heatmapDays,
  ghostRun,
  rank,
  streak,
  onImportState,
  onResetAllData,
}: StatsViewProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [backupNotice, setBackupNotice] = useState<{ kind: 'success' | 'error'; text: string } | null>(
    null
  );
  const [resetArmed, setResetArmed] = useState(false);

  const handleExport = () => {
    triggerJsonDownload(state);
    setBackupNotice({
      kind: 'success',
      text: 'Backup downloaded as JSON. Store it anywhere safe for zero-loss recovery.',
    });
  };

  const handleImportFile = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      const text = typeof reader.result === 'string' ? reader.result : '';
      const result = parseBackupJson(text);
      if (result.error || !result.state) {
        setBackupNotice({ kind: 'error', text: result.error ?? 'Invalid backup file.' });
        return;
      }
      onImportState(result.state);
      setBackupNotice({
        kind: 'success',
        text: `Restored ${result.state.decks.length} ${
          result.state.decks.length === 1 ? 'deck' : 'decks'
        } and ${Object.keys(result.state.checkIns).length} daily check-in records.`,
      });
    };
    reader.onerror = () => {
      setBackupNotice({ kind: 'error', text: 'Failed to read the selected JSON file.' });
    };
    reader.readAsText(file);
  };

  const formatRecovery = (days: number | null) => {
    if (days === null) return 'No miss';
    return `${days} ${days === 1 ? 'day' : 'days'}`;
  };

  const ghostRows = [
    {
      label: 'Slices Completed',
      current: String(ghostRun.currentWeek.slicesCompleted),
      best: ghostRun.bestWeek ? String(ghostRun.bestWeek.slicesCompleted) : '—',
      ahead:
        ghostRun.bestWeek !== null &&
        ghostRun.currentWeek.slicesCompleted >= ghostRun.bestWeek.slicesCompleted,
    },
    {
      label: 'Total Words Read',
      current: ghostRun.currentWeek.wordsRead.toLocaleString(),
      best: ghostRun.bestWeek ? ghostRun.bestWeek.wordsRead.toLocaleString() : '—',
      ahead:
        ghostRun.bestWeek !== null &&
        ghostRun.currentWeek.wordsRead >= ghostRun.bestWeek.wordsRead,
    },
    {
      label: 'Check-In Consistency',
      current: `${ghostRun.currentWeek.consistencyPct}%`,
      best: ghostRun.bestWeek ? `${ghostRun.bestWeek.consistencyPct}%` : '—',
      ahead:
        ghostRun.bestWeek !== null &&
        ghostRun.currentWeek.consistencyPct >= ghostRun.bestWeek.consistencyPct,
    },
    {
      label: 'Fastest Recovery',
      current: formatRecovery(ghostRun.currentWeek.fastestRecoveryDays),
      best: ghostRun.bestWeek ? formatRecovery(ghostRun.bestWeek.fastestRecoveryDays) : '—',
      ahead:
        ghostRun.bestWeek !== null &&
        ghostRun.currentWeek.fastestRecoveryDays !== null &&
        (ghostRun.bestWeek.fastestRecoveryDays === null ||
          ghostRun.currentWeek.fastestRecoveryDays <= ghostRun.bestWeek.fastestRecoveryDays),
    },
  ];

  return (
    <div className="space-y-8 animate-view-in">
      {/* Header */}
      <div>
        <h1 className="text-[28px] sm:text-[32px] font-semibold tracking-tight text-[#edf2f7] leading-tight">
          Stats &amp; Backup
        </h1>
        <p className="text-[14px] text-[#8594a8] mt-1">
          Measure yourself against your own best weeks. Export or restore your entire local vault anytime.
        </p>
      </div>

      {/* 30-Day Activity Heatmap */}
      <section aria-label="30-day activity heatmap" className="matte-card rounded-2xl p-5 sm:p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <h2 className="text-[18px] font-semibold text-[#edf2f7]">30-Day Activity Heatmap</h2>
            <p className="text-[13px] text-[#8594a8]">
              Color intensity reflects completed daily check-in slots (0 to 3/3).
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-4 text-[12px] font-mono tabular-nums text-[#8594a8]">
            <span>
              Active: <strong className="text-[#edf2f7]">{streak.activeDaysCount}d</strong>
            </span>
            <span>
              3/3 Days: <strong className="text-[#10b981]">{streak.perfectDaysCount}d</strong>
            </span>
            <span>
              Best Streak: <strong className="text-[#f59e0b]">{streak.longestStreak}d</strong>
            </span>
          </div>
        </div>

        <Heatmap cells={heatmapDays} />
      </section>

      {/* Ghost-Run Comparison & Rank Ladder */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6 items-stretch">
        {/* Personal Best / Ghost-Run Card */}
        <section
          aria-label="Current week versus personal best week"
          className="matte-card rounded-2xl p-5 sm:p-6 flex flex-col gap-5"
        >
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-[18px] font-semibold text-[#edf2f7]">Ghost-Run Comparison</h2>
              <TrendingUp className="w-4 h-4 text-[#3b82f6]" aria-hidden="true" />
            </div>
            <p className="text-[13px] text-[#8594a8]">
              {ghostRun.hasHistoricalBest
                ? 'Current week paced directly against your strongest prior week.'
                : 'Log across multiple weeks to unlock your personal best ghost comparison.'}
            </p>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-white/[0.08] text-[12px] text-[#8594a8]">
                  <th className="pb-2.5 font-medium">Metric</th>
                  <th className="pb-2.5 font-medium text-right">Current Week</th>
                  <th className="pb-2.5 font-medium text-right">Personal Best</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06] text-[14px]">
                {ghostRows.map((row) => (
                  <tr key={row.label}>
                    <td className="py-3 text-[#edf2f7]">{row.label}</td>
                    <td
                      className={`py-3 text-right font-mono tabular-nums font-medium ${
                        row.ahead ? 'text-[#10b981]' : 'text-[#edf2f7]'
                      }`}
                    >
                      {row.current}
                    </td>
                    <td className="py-3 text-right font-mono tabular-nums text-[#8594a8]">
                      {row.best}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {!ghostRun.hasHistoricalBest && (
            <div className="mt-auto pt-3 border-t border-white/[0.06] text-[12px] text-[#8594a8]">
              No fabricated leaderboards here — this week becomes your baseline ghost starting next Monday.
            </div>
          )}
        </section>

        {/* Rank Progression Ladder */}
        <section
          aria-label="Rank progression ladder"
          className="matte-card rounded-2xl p-5 sm:p-6 flex flex-col justify-between gap-5"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="space-y-1">
              <h2 className="text-[18px] font-semibold text-[#edf2f7]">Rank Progression Ladder</h2>
              <p className="text-[13px] text-[#8594a8]">
                {rank.next
                  ? `${rank.xpNeededForNext?.toLocaleString()} XP to reach ${rank.next.label}.`
                  : 'You have reached the highest tier.'}
              </p>
            </div>
            <Award className="w-4 h-4 text-[#f59e0b] shrink-0 mt-1" aria-hidden="true" />
          </div>

          <ol className="space-y-2.5">
            {RANK_TIERS.map((tier) => {
              const unlocked = rank.totalXp >= tier.minXp;
              const isCurrent = rank.current.id === tier.id;
              return (
                <li
                  key={tier.id}
                  className={`px-3.5 py-3 rounded-xl border flex items-center justify-between gap-3 ${
                    isCurrent
                      ? 'bg-[#f59e0b]/[0.08] border-[#f59e0b]/45'
                      : unlocked
                      ? 'bg-[#10b981]/[0.05] border-[#10b981]/25'
                      : 'bg-[#070a0f] border-white/[0.06]'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className={`w-6 h-6 rounded-full flex items-center justify-center text-[11px] font-mono shrink-0 ${
                        isCurrent
                          ? 'bg-[#f59e0b] text-[#05070a] font-semibold'
                          : unlocked
                          ? 'bg-[#10b981]/25 text-[#10b981]'
                          : 'bg-white/[0.06] text-[#6e7b8e]'
                      }`}
                    >
                      {unlocked && !isCurrent ? <Check className="w-3.5 h-3.5" aria-hidden="true" /> : tier.label[0]}
                    </span>
                    <div className="min-w-0">
                      <div
                        className={`text-[14px] font-semibold ${
                          isCurrent ? 'text-[#f59e0b]' : unlocked ? 'text-[#edf2f7]' : 'text-[#8594a8]'
                        }`}
                      >
                        {tier.label}
                      </div>
                      <div className="text-[12px] text-[#8594a8] truncate">{tier.tagline}</div>
                    </div>
                  </div>

                  <span className="font-mono text-[12px] tabular-nums text-[#8594a8] shrink-0">
                    {tier.minXp.toLocaleString()} XP
                  </span>
                </li>
              );
            })}
          </ol>
        </section>
      </div>

      {/* Data & Zero-Loss Backup Panel */}
      <section aria-label="Data and zero-loss backup" className="matte-card rounded-2xl p-5 sm:p-6 space-y-5">
        <div>
          <h2 className="text-[18px] font-semibold text-[#edf2f7]">Data &amp; Zero-Loss Backup</h2>
          <p className="text-[13px] text-[#8594a8] mt-1">
            Everything is stored locally under <span className="font-mono text-[#edf2f7]">saif_daily_drip_v1</span>. Export snapshots to move between browsers safely.
          </p>
        </div>

        <input
          ref={fileInputRef}
          type="file"
          accept=".json,application/json"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) handleImportFile(file);
            e.target.value = '';
          }}
        />

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={handleExport}
            className="min-h-[42px] px-4 rounded-lg bg-[#3b82f6] hover:bg-[#2563eb] text-[#edf2f7] text-[13px] font-medium inline-flex items-center gap-2 transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3b82f6]"
          >
            <Download className="w-4 h-4" aria-hidden="true" />
            Export Backup (.json)
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="min-h-[42px] px-4 rounded-lg bg-[#111722] border border-white/[0.14] hover:bg-white/[0.08] text-[#edf2f7] text-[13px] font-medium inline-flex items-center gap-2 transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3b82f6]"
          >
            <Upload className="w-4 h-4" aria-hidden="true" />
            Import Backup (.json)
          </button>

          <div className="flex-1 hidden sm:block" />

          {!resetArmed ? (
            <button
              type="button"
              onClick={() => setResetArmed(true)}
              className="min-h-[42px] px-4 rounded-lg border border-white/[0.12] text-[#8594a8] hover:text-[#f59e0b] hover:border-[#f59e0b]/45 text-[13px] font-medium inline-flex items-center gap-2 transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f59e0b]"
            >
              <RotateCcw className="w-4 h-4" aria-hidden="true" />
              Reset All Data
            </button>
          ) : (
            <div className="flex flex-wrap items-center gap-2 px-3 py-1.5 rounded-lg bg-[#f59e0b]/10 border border-[#f59e0b]/40">
              <AlertTriangle className="w-4 h-4 text-[#f59e0b] shrink-0" aria-hidden="true" />
              <span className="text-[12px] text-[#edf2f7]">Erase all decks and history?</span>
              <button
                type="button"
                onClick={() => {
                  onResetAllData();
                  setResetArmed(false);
                  setBackupNotice({
                    kind: 'success',
                    text: 'Workspace reset to a fresh state.',
                  });
                }}
                className="min-h-[32px] px-3 rounded-md bg-[#f59e0b] text-[#05070a] text-[12px] font-semibold hover:bg-[#d97706] transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f59e0b]"
              >
                Confirm Reset
              </button>
              <button
                type="button"
                onClick={() => setResetArmed(false)}
                className="min-h-[32px] px-2.5 rounded-md border border-white/[0.14] text-[#edf2f7] text-[12px] hover:bg-white/[0.06] transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3b82f6]"
              >
                Cancel
              </button>
            </div>
          )}
        </div>

        {backupNotice && (
          <div
            role={backupNotice.kind === 'error' ? 'alert' : 'status'}
            className={`px-4 py-2.5 rounded-lg border text-[13px] ${
              backupNotice.kind === 'success'
                ? 'bg-[#10b981]/10 border-[#10b981]/30 text-[#10b981]'
                : 'bg-[#f59e0b]/10 border-[#f59e0b]/35 text-[#f59e0b]'
            }`}
          >
            {backupNotice.text}
          </div>
        )}
      </section>
    </div>
  );
}
