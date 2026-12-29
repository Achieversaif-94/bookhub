import { useState } from 'react';
import type { HeatmapCell } from '../utils/storage';

interface HeatmapProps {
  cells: HeatmapCell[];
}

export function Heatmap({ cells }: HeatmapProps) {
  const [selectedCell, setSelectedCell] = useState<HeatmapCell | null>(
    cells.find((c) => c.isToday) ?? cells[cells.length - 1] ?? null
  );

  const getCellStyle = (cell: HeatmapCell): string => {
    if (cell.slotsCompleted === 3) {
      return 'bg-[#10b981] border-[#34d399]/70 shadow-[0_0_14px_rgba(16,185,129,0.4)]';
    }
    if (cell.slotsCompleted === 2) {
      return 'bg-[#10b981]/55 border-[#10b981]/50';
    }
    if (cell.slotsCompleted === 1) {
      return 'bg-[#10b981]/28 border-[#10b981]/35';
    }
    if (cell.shieldUsed) {
      return 'bg-[#f59e0b]/12 border-[#f59e0b]/45';
    }
    return 'bg-[#121822] border-white/[0.06]';
  };

  return (
    <div className="space-y-4">
      <div
        className="grid grid-cols-6 sm:grid-cols-10 md:grid-cols-[repeat(15,minmax(0,1fr))] gap-2"
        role="list"
        aria-label="Last 30 days reading activity"
      >
        {cells.map((cell) => {
          const isFocused = selectedCell?.dateKey === cell.dateKey;
          return (
            <button
              key={cell.dateKey}
              type="button"
              role="listitem"
              onMouseEnter={() => setSelectedCell(cell)}
              onFocus={() => setSelectedCell(cell)}
              onClick={() => setSelectedCell(cell)}
              aria-label={`${cell.label}: ${cell.slotsCompleted} of 3 check-ins, ${cell.xpEarned} XP${
                cell.shieldUsed ? ', shield protected this day' : ''
              }`}
              className={`relative h-10 sm:h-11 md:h-12 w-full rounded-lg border transition-transform duration-150 hover:scale-[1.06] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3b82f6] ${getCellStyle(
                cell
              )} ${isFocused ? 'ring-1 ring-[#edf2f7]/65' : ''}`}
            >
              <span className="sr-only">{cell.shortLabel}</span>
              {cell.isToday && (
                <span
                  aria-hidden="true"
                  className="absolute inset-x-2.5 bottom-1.5 h-[2px] rounded-full bg-[#3b82f6]"
                />
              )}
            </button>
          );
        })}
      </div>

      {/* Live Tooltip / Readout Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-3 border-t border-white/[0.08] text-[13px]">
        {selectedCell ? (
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="font-medium text-[#edf2f7]">{selectedCell.label}</span>
            <span className="text-[#6e7b8e]" aria-hidden="true">·</span>
            <span className="font-mono text-[12px] text-[#edf2f7] tabular-nums">
              {selectedCell.slotsCompleted}/3 slots
            </span>
            <span className="text-[#6e7b8e]" aria-hidden="true">·</span>
            <span className="font-mono text-[12px] text-[#f59e0b] tabular-nums">
              {selectedCell.xpEarned} XP
              {selectedCell.multiplier > 1 ? ` (${selectedCell.multiplier.toFixed(1)}x)` : ''}
            </span>
            {selectedCell.wordsRead > 0 && (
              <>
                <span className="text-[#6e7b8e]" aria-hidden="true">·</span>
                <span className="font-mono text-[12px] text-[#8594a8] tabular-nums">
                  {selectedCell.wordsRead.toLocaleString()} words
                </span>
              </>
            )}
            {selectedCell.shieldUsed && (
              <>
                <span className="text-[#6e7b8e]" aria-hidden="true">·</span>
                <span className="text-[12px] text-[#f59e0b]">Shield absorbed miss</span>
              </>
            )}
            {selectedCell.outcome && (
              <>
                <span className="text-[#6e7b8e]" aria-hidden="true">·</span>
                <span
                  className={`text-[12px] ${
                    selectedCell.outcome === 'win' ? 'text-[#10b981]' : 'text-[#f59e0b]'
                  }`}
                >
                  {selectedCell.outcome === 'win' ? 'Win' : 'Slip'}
                </span>
              </>
            )}
          </div>
        ) : (
          <span className="text-[#8594a8]">Hover or select any day to inspect check-in XP.</span>
        )}

        <div className="flex items-center gap-2 text-[11px] text-[#8594a8] shrink-0">
          <span>Less</span>
          <span className="w-3 h-3 rounded bg-[#121822] border border-white/[0.08]" aria-hidden="true" />
          <span className="w-3 h-3 rounded bg-[#10b981]/28 border border-[#10b981]/35" aria-hidden="true" />
          <span className="w-3 h-3 rounded bg-[#10b981]/55 border border-[#10b981]/50" aria-hidden="true" />
          <span className="w-3 h-3 rounded bg-[#10b981] border border-[#34d399]/70" aria-hidden="true" />
          <span>3/3</span>
        </div>
      </div>
    </div>
  );
}
