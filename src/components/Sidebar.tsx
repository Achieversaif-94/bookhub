import { BookOpen, Layers, BarChart3, Flame, ShieldCheck, ShieldAlert } from 'lucide-react';
import type { RankProgress, StreakReport } from '../utils/storage';

export type NavTab = 'today' | 'decks' | 'stats';

interface SidebarProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  rank: RankProgress;
  streak: StreakReport;
  todaySlots: number;
}

const NAV_ITEMS: { id: NavTab; label: string; shortLabel: string; icon: typeof BookOpen }[] = [
  { id: 'today', label: 'Today', shortLabel: 'Today', icon: BookOpen },
  { id: 'decks', label: 'Decks & Import', shortLabel: 'Decks', icon: Layers },
  { id: 'stats', label: 'Stats & Backup', shortLabel: 'Stats', icon: BarChart3 },
];

export function Sidebar({ activeTab, onSelectTab, rank, streak, todaySlots }: SidebarProps) {
  const ringRadius = 22;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference * (1 - rank.progressPercent / 100);

  return (
    <>
      {/* Desktop Compact 240px Sidebar */}
      <aside className="hidden lg:flex lg:w-[240px] lg:shrink-0 lg:flex-col lg:sticky lg:top-0 lg:h-screen border-r border-white/[0.08] bg-[#070a0f]/95 px-4 py-6 justify-between z-20">
        <div className="space-y-6">
          {/* Brand Wordmark */}
          <button
            type="button"
            onClick={() => onSelectTab('today')}
            className="flex items-center gap-2.5 text-left w-full px-2 py-1 rounded-lg hover:bg-white/[0.03] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3b82f6]"
            aria-label="Daily Drip Saif Home"
          >
            <svg
              width="24"
              height="24"
              viewBox="0 0 24 24"
              fill="none"
              aria-hidden="true"
              className="shrink-0"
            >
              <rect
                x="2"
                y="2"
                width="20"
                height="20"
                rx="6"
                fill="#0c1017"
                stroke="rgba(255,255,255,0.14)"
              />
              <path
                d="M12 6.2C12 6.2 7.8 11 7.8 13.9C7.8 16.22 9.68 18.1 12 18.1C14.32 18.1 16.2 16.22 16.2 13.9C16.2 11 12 6.2 12 6.2Z"
                fill="#10b981"
                fillOpacity="0.22"
                stroke="#10b981"
                strokeWidth="1.4"
                strokeLinejoin="round"
              />
              <circle cx="12" cy="14.2" r="1.4" fill="#edf2f7" />
            </svg>
            <span className="font-semibold tracking-tight text-[14px] text-[#edf2f7] whitespace-nowrap">
              DAILY DRIP <span className="text-[#6e7b8e] font-normal">//</span> SAIF
            </span>
          </button>

          {/* Saif's Rank Card */}
          <div className="matte-card rounded-xl p-4 space-y-4">
            <div className="flex items-center gap-3">
              <div className="relative w-14 h-14 shrink-0 flex items-center justify-center">
                <svg className="w-14 h-14 -rotate-90" viewBox="0 0 56 56" aria-hidden="true">
                  <circle
                    cx="28"
                    cy="28"
                    r={ringRadius}
                    fill="none"
                    stroke="rgba(255,255,255,0.08)"
                    strokeWidth="3.5"
                  />
                  <circle
                    cx="28"
                    cy="28"
                    r={ringRadius}
                    fill="none"
                    stroke="#f59e0b"
                    strokeWidth="3.5"
                    strokeLinecap="round"
                    strokeDasharray={ringCircumference}
                    strokeDashoffset={ringOffset}
                    style={{ transition: 'stroke-dashoffset 400ms cubic-bezier(0.16, 1, 0.3, 1)' }}
                  />
                </svg>
                <span className="absolute font-mono text-[11px] font-semibold text-[#edf2f7] tabular-nums">
                  {rank.progressPercent}%
                </span>
              </div>
              <div className="min-w-0">
                <div className="text-[11px] text-[#8594a8] leading-tight">Rank Tier</div>
                <div className="text-[16px] font-semibold text-[#f59e0b] truncate leading-snug">
                  {rank.current.label}
                </div>
                <div className="font-mono text-[12px] text-[#edf2f7] tabular-nums">
                  {rank.totalXp.toLocaleString()} XP
                </div>
              </div>
            </div>

            {/* Linear XP Bar */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-[11px] text-[#8594a8]">
                <span>{rank.next ? `Next: ${rank.next.label}` : 'Top Tier Reached'}</span>
                <span className="font-mono tabular-nums">
                  {rank.next ? `${rank.xpNeededForNext} left` : 'Max'}
                </span>
              </div>
              <div className="h-1.5 w-full rounded-full bg-white/[0.07] overflow-hidden">
                <div
                  className="h-full rounded-full bg-[#f59e0b]"
                  style={{
                    width: `${Math.max(4, rank.progressPercent)}%`,
                    transition: 'width 400ms cubic-bezier(0.16, 1, 0.3, 1)',
                  }}
                />
              </div>
            </div>

            {/* Streak & Shield Summary */}
            <div className="pt-3 border-t border-white/[0.08] flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <Flame
                  className={`w-4 h-4 shrink-0 ${
                    streak.currentStreak > 0 ? 'text-[#10b981]' : 'text-[#6e7b8e]'
                  }`}
                  aria-hidden="true"
                />
                <span className="font-mono text-[13px] font-medium text-[#edf2f7] tabular-nums">
                  {streak.currentStreak}d
                </span>
                <span className="text-[11px] text-[#8594a8]">streak</span>
              </div>
              <div
                className="flex items-center gap-1 text-[11px]"
                title="Never Miss Twice Shield"
              >
                {streak.shieldActive ? (
                  <>
                    <ShieldCheck className="w-3.5 h-3.5 text-[#10b981]" aria-hidden="true" />
                    <span className="text-[#10b981] font-medium">Shield</span>
                  </>
                ) : (
                  <>
                    <ShieldAlert className="w-3.5 h-3.5 text-[#f59e0b]" aria-hidden="true" />
                    <span className="text-[#f59e0b] font-medium">Used</span>
                  </>
                )}
              </div>
            </div>
          </div>

          {/* Primary Navigation */}
          <nav aria-label="Main navigation" className="space-y-1">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectTab(item.id)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-lg text-[14px] font-medium transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3b82f6] ${
                    isActive
                      ? 'bg-[#111722] text-[#edf2f7] border border-white/[0.12]'
                      : 'text-[#8594a8] hover:text-[#edf2f7] hover:bg-white/[0.04] border border-transparent'
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <Icon
                      className={`w-4 h-4 shrink-0 ${
                        isActive ? 'text-[#3b82f6]' : 'text-[#6e7b8e]'
                      }`}
                      aria-hidden="true"
                    />
                    {item.label}
                  </span>
                  {item.id === 'today' && (
                    <span
                      className={`font-mono text-[11px] tabular-nums ${
                        todaySlots === 3 ? 'text-[#10b981]' : 'text-[#8594a8]'
                      }`}
                    >
                      {todaySlots}/3
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Minimal Footer */}
        <div className="px-2 pt-4 border-t border-white/[0.06] text-[12px] text-[#6e7b8e] space-y-1">
          <div className="text-[#8594a8]">Local-only vault</div>
          <div className="font-mono text-[11px] text-[#6e7b8e] truncate">saif_daily_drip_v1</div>
        </div>
      </aside>

      {/* Mobile Sticky Top Bar (52px) */}
      <header className="lg:hidden sticky top-0 z-30 h-[52px] px-4 flex items-center justify-between border-b border-white/[0.08] bg-[#05070a]/90 backdrop-blur-md">
        <button
          type="button"
          onClick={() => onSelectTab('today')}
          className="text-[13px] font-semibold tracking-tight text-[#edf2f7] whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3b82f6] rounded"
        >
          DAILY DRIP <span className="text-[#6e7b8e] font-normal">//</span> SAIF
        </button>
        <div className="flex items-center gap-3 font-mono text-[12px] tabular-nums shrink-0">
          <span className="text-[#f59e0b] font-medium whitespace-nowrap">
            {rank.current.label} · {rank.totalXp} XP
          </span>
          <span className="flex items-center gap-1 text-[#10b981] whitespace-nowrap">
            <Flame className="w-3.5 h-3.5" aria-hidden="true" />
            {streak.currentStreak}d
          </span>
        </div>
      </header>

      {/* Mobile Fixed Glass Bottom Nav (64px) — combined sticky = 116px < 15% of 844px */}
      <nav
        aria-label="Mobile navigation"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 h-[64px] pb-safe grid grid-cols-3 border-t border-white/[0.1] bg-[#070a0f]/90 backdrop-blur-md"
      >
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectTab(item.id)}
              aria-current={isActive ? 'page' : undefined}
              className={`min-h-[44px] flex flex-col items-center justify-center gap-1 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#3b82f6] ${
                isActive ? 'text-[#3b82f6]' : 'text-[#8594a8] hover:text-[#edf2f7]'
              }`}
            >
              <Icon className="w-5 h-5" aria-hidden="true" />
              <span className="text-[11px] font-medium whitespace-nowrap">{item.shortLabel}</span>
            </button>
          );
        })}
      </nav>
    </>
  );
}
