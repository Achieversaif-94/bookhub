import { useState, useMemo, useRef, useEffect } from 'react';
import {
  UploadCloud,
  FileText,
  Layers,
  Trash2,
  Eye,
  Check,
  X,
  ArrowRight,
  ChevronDown,
  ChevronUp,
  AlertTriangle,
} from 'lucide-react';
import {
  endsWithoutTerminalPunctuation,
  processRawText,
  type SliceSizeOption,
} from '../utils/textProcessor';
import type { Deck } from '../utils/storage';

interface DecksViewProps {
  decks: Deck[];
  activeDeckId: string | null;
  onCreateDeck: (deck: Deck) => void;
  onSetActiveDeck: (deckId: string) => void;
  onJumpToSlice: (deckId: string, sliceIndex: number) => void;
  onToggleSliceComplete: (deckId: string, sliceIndex: number) => void;
  onDeleteDeck: (deckId: string) => void;
  onRemoveDemoDeck: () => void;
}

const SLICE_SIZES: SliceSizeOption[] = [500, 750, 1000];

export function DecksView({
  decks,
  activeDeckId,
  onCreateDeck,
  onSetActiveDeck,
  onJumpToSlice,
  onToggleSliceComplete,
  onDeleteDeck,
  onRemoveDemoDeck,
}: DecksViewProps) {
  const [pasteOpen, setPasteOpen] = useState(false);
  const [deckTitle, setDeckTitle] = useState('');
  const [rawText, setRawText] = useState('');
  const [sliceSize, setSliceSize] = useState<SliceSizeOption>(750);
  const [isDragOver, setIsDragOver] = useState(false);
  const [importError, setImportError] = useState<string | null>(null);
  const [importNotice, setImportNotice] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [previewDeckId, setPreviewDeckId] = useState<string | null>(null);
  const [jumpTargetIndex, setJumpTargetIndex] = useState<number>(0);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const previewListRef = useRef<HTMLDivElement | null>(null);

  const hasDemoDeck = decks.some((d) => d.isDemo);
  const previewDeck = useMemo(
    () => decks.find((d) => d.id === previewDeckId) ?? null,
    [decks, previewDeckId]
  );

  // Sync jump selector to deck's current slice when opening preview modal
  useEffect(() => {
    if (previewDeck) {
      setJumpTargetIndex(previewDeck.currentSliceIndex);
    }
  }, [previewDeck?.id]);

  // Close modal on Escape
  useEffect(() => {
    if (!previewDeck) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setPreviewDeckId(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [previewDeck]);

  const previewResult = useMemo(() => {
    if (!rawText.trim()) return null;
    return processRawText(rawText, sliceSize);
  }, [rawText, sliceSize]);

  const handleFileRead = (file: File) => {
    if (!file.name.toLowerCase().endsWith('.txt') && file.type && !file.type.startsWith('text/')) {
      setImportError('Please drop a plain text (.txt) file.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const content = typeof reader.result === 'string' ? reader.result : '';
      if (!content.trim()) {
        setImportError('That file appears to be empty.');
        return;
      }
      setRawText(content);
      if (!deckTitle.trim()) {
        const cleanedName = file.name.replace(/\.txt$/i, '').replace(/[-_]+/g, ' ').trim();
        setDeckTitle(cleanedName || 'Imported Deck');
      }
      setPasteOpen(true);
      setImportError(null);
      setImportNotice(`Loaded "${file.name}". Review cleanup stats below, then click Create Deck.`);
    };
    reader.onerror = () => {
      setImportError('Unable to read that file. Try pasting the text directly.');
    };
    reader.readAsText(file);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragOver(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      handleFileRead(file);
    }
  };

  const handleBuildDeck = (e: React.FormEvent) => {
    e.preventDefault();
    if (!rawText.trim()) {
      setImportError('Drop a .txt file or paste text before creating a deck.');
      return;
    }
    const title = deckTitle.trim();
    if (!title) {
      setImportError('Give your deck a title (for example, "Mindset Deck").');
      return;
    }
    const processed = processRawText(rawText, sliceSize);
    if (processed.slices.length === 0) {
      setImportError('Could not find readable text after OCR cleanup.');
      return;
    }

    const newDeck: Deck = {
      id: `deck-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      title,
      isDemo: false,
      createdAt: new Date().toISOString(),
      sliceSize,
      currentSliceIndex: 0,
      completedSliceIndices: [],
      slices: processed.slices,
      totalWords: processed.stats.totalWords,
      cleanupSummary: {
        dehyphenatedCount: processed.stats.dehyphenatedCount,
        pageLinesRemoved: processed.stats.pageLinesRemoved,
        paragraphsCount: processed.stats.paragraphsCount,
      },
    };

    onCreateDeck(newDeck);
    setDeckTitle('');
    setRawText('');
    setPasteOpen(false);
    setImportError(null);
    setImportNotice(
      `Created "${newDeck.title}" with ${newDeck.slices.length} ${
        newDeck.slices.length === 1 ? 'slice' : 'slices'
      }.`
    );
  };

  return (
    <div className="space-y-8 animate-view-in">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-[28px] sm:text-[32px] font-semibold tracking-tight text-[#edf2f7] leading-tight">
            Decks &amp; Import
          </h1>
          <p className="text-[14px] text-[#8594a8] mt-1">
            Drop any plain text file or paste raw notes. OCR noise is cleaned locally in your browser before slicing.
          </p>
        </div>
        {hasDemoDeck && (
          <button
            type="button"
            onClick={onRemoveDemoDeck}
            className="self-start sm:self-auto inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-white/[0.12] text-[13px] font-medium text-[#8594a8] hover:text-[#edf2f7] hover:border-white/[0.2] transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3b82f6]"
          >
            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
            Remove Demo Deck
          </button>
        )}
      </div>

      {/* Import Card: Dropzone + Raw Text Paste Drawer */}
      <section aria-label="Import plain text deck" className="matte-card rounded-2xl p-5 sm:p-6 space-y-5">
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragOver(true);
          }}
          onDragLeave={() => setIsDragOver(false)}
          onDrop={handleDrop}
          className={`rounded-xl border border-dashed p-6 sm:p-8 text-center transition-colors ${
            isDragOver
              ? 'border-[#3b82f6] bg-[#3b82f6]/[0.08]'
              : 'border-white/[0.14] bg-[#070a0f]/70 hover:border-white/[0.24]'
          }`}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept=".txt,text/plain"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) handleFileRead(file);
              e.target.value = '';
            }}
          />
          <UploadCloud className="w-7 h-7 text-[#3b82f6] mx-auto mb-3" aria-hidden="true" />
          <h2 className="text-[16px] font-semibold text-[#edf2f7]">
            Drop a <span className="font-mono">.txt</span> file here
          </h2>
          <p className="text-[13px] text-[#8594a8] mt-1">
            Fixes broken hyphens, collapses stray line wraps, and strips page numbers locally.
          </p>
          <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="min-h-[40px] px-4 rounded-lg bg-[#3b82f6] hover:bg-[#2563eb] text-[#edf2f7] text-[13px] font-medium transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3b82f6]"
            >
              Choose .txt File
            </button>
            <button
              type="button"
              onClick={() => setPasteOpen((prev) => !prev)}
              aria-expanded={pasteOpen}
              className="min-h-[40px] px-4 rounded-lg border border-white/[0.12] bg-[#0c1017] hover:bg-white/[0.05] text-[#edf2f7] text-[13px] font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3b82f6]"
            >
              <FileText className="w-3.5 h-3.5" aria-hidden="true" />
              {pasteOpen ? 'Hide Paste Drawer' : 'Paste Raw Text'}
              {pasteOpen ? (
                <ChevronUp className="w-3.5 h-3.5 text-[#8594a8]" aria-hidden="true" />
              ) : (
                <ChevronDown className="w-3.5 h-3.5 text-[#8594a8]" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>

        {importNotice && (
          <div className="px-4 py-2.5 rounded-lg bg-[#10b981]/10 border border-[#10b981]/30 text-[13px] text-[#10b981]">
            {importNotice}
          </div>
        )}
        {importError && (
          <div className="px-4 py-2.5 rounded-lg bg-[#f59e0b]/10 border border-[#f59e0b]/35 text-[13px] text-[#f59e0b]" role="alert">
            {importError}
          </div>
        )}

        {/* Raw Text Paste Drawer */}
        {pasteOpen && (
          <form onSubmit={handleBuildDeck} className="space-y-4 pt-2 border-t border-white/[0.08]">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label htmlFor="deck-title-input" className="text-[13px] font-medium text-[#edf2f7]">
                  Deck Title
                </label>
                <input
                  id="deck-title-input"
                  type="text"
                  value={deckTitle}
                  onChange={(e) => {
                    setDeckTitle(e.target.value);
                    if (importError) setImportError(null);
                  }}
                  placeholder="e.g., Mindset Deck, Habits Notes..."
                  maxLength={80}
                  className="w-full min-h-[42px] px-3 rounded-lg bg-[#05070a] border border-white/[0.12] text-[14px] text-[#edf2f7] placeholder:text-[#6e7b8e] focus:outline-none focus:border-[#3b82f6] focus:ring-1 focus:ring-[#3b82f6]"
                />
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[13px]">
                  <span className="font-medium text-[#edf2f7]">Slice Size</span>
                  <span className="font-mono text-[12px] text-[#8594a8] tabular-nums">
                    {sliceSize} words / card
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <div className="flex-1 grid grid-cols-3 gap-1 p-1 rounded-lg bg-[#05070a] border border-white/[0.1]">
                    {SLICE_SIZES.map((size) => (
                      <button
                        key={size}
                        type="button"
                        onClick={() => setSliceSize(size)}
                        aria-pressed={sliceSize === size}
                        className={`min-h-[34px] rounded-md font-mono text-[12px] tabular-nums transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3b82f6] ${
                          sliceSize === size
                            ? 'bg-[#3b82f6] text-[#edf2f7] font-medium'
                            : 'text-[#8594a8] hover:text-[#edf2f7]'
                        }`}
                      >
                        {size}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="raw-text-input" className="text-[13px] font-medium text-[#edf2f7]">
                Raw Text Content
              </label>
              <textarea
                id="raw-text-input"
                value={rawText}
                onChange={(e) => {
                  setRawText(e.target.value);
                  if (importError) setImportError(null);
                }}
                rows={7}
                placeholder="Paste raw chapters, essays, or messy PDF notes here..."
                className="w-full p-3.5 rounded-lg bg-[#05070a] border border-white/[0.12] text-[13px] text-[#edf2f7] placeholder:text-[#6e7b8e] font-mono leading-relaxed focus:outline-none focus:border-[#3b82f6] focus:ring-1 focus:ring-[#3b82f6]"
              />
            </div>

            {previewResult && (
              <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-[12px] font-mono text-[#8594a8] tabular-nums px-1">
                <span>
                  Words: <strong className="text-[#edf2f7]">{previewResult.stats.totalWords.toLocaleString()}</strong>
                </span>
                <span>
                  Slices: <strong className="text-[#3b82f6]">{previewResult.slices.length}</strong>
                </span>
                <span>
                  Hyphens fixed: <strong className="text-[#10b981]">{previewResult.stats.dehyphenatedCount}</strong>
                </span>
                <span>
                  Clutter lines removed:{' '}
                  <strong className="text-[#10b981]">{previewResult.stats.pageLinesRemoved}</strong>
                  {previewResult.stats.runningHeadersRemoved > 0 && (
                    <span className="text-[#6e7b8e]">
                      {' '}
                      ({previewResult.stats.runningHeadersRemoved} headers)
                    </span>
                  )}
                </span>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-end gap-3 pt-1">
              <button
                type="button"
                onClick={() => {
                  setRawText('');
                  setDeckTitle('');
                  setImportError(null);
                }}
                className="min-h-[40px] px-4 rounded-lg border border-white/[0.1] text-[#8594a8] hover:text-[#edf2f7] text-[13px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3b82f6]"
              >
                Clear
              </button>
              <button
                type="submit"
                className="min-h-[40px] px-5 rounded-lg bg-[#10b981] hover:bg-[#059669] text-[#05070a] text-[13px] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#10b981]"
              >
                Clean &amp; Create Deck
              </button>
            </div>
          </form>
        )}
      </section>

      {/* Deck Library Grid */}
      <section aria-label="Deck library" className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-[18px] font-semibold text-[#edf2f7]">
            Library <span className="font-mono text-[13px] font-normal text-[#8594a8] ml-1.5 tabular-nums">{decks.length}</span>
          </h2>
        </div>

        {decks.length === 0 ? (
          <div className="matte-card rounded-2xl p-10 text-center space-y-2">
            <Layers className="w-7 h-7 text-[#6e7b8e] mx-auto" aria-hidden="true" />
            <h3 className="text-[16px] font-semibold text-[#edf2f7]">Your library is empty</h3>
            <p className="text-[13px] text-[#8594a8]">
              Drop a <span className="font-mono">.txt</span> file or open the paste drawer above to build your first reading deck.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {decks.map((deck) => {
              const isActive = deck.id === activeDeckId;
              const completedCount = deck.completedSliceIndices.length;
              const totalCount = deck.slices.length;
              const pct = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;
              const isFinalSliceTruncated =
                totalCount > 0 &&
                endsWithoutTerminalPunctuation(deck.slices[totalCount - 1].content);

              return (
                <article
                  key={deck.id}
                  className={`matte-card matte-card-hover rounded-xl p-5 flex flex-col justify-between gap-5 ${
                    isActive ? 'border-[#3b82f6]/50' : ''
                  }`}
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="text-[12px] text-[#8594a8] flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
                          <span>{deck.isDemo ? 'Sample guide' : 'Personal deck'}</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">{deck.sliceSize}w target</span>
                          {isFinalSliceTruncated && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="text-[#f59e0b] font-mono text-[11px]">
                                Ends mid-sentence
                              </span>
                            </>
                          )}
                        </div>
                        <h3 className="text-[17px] font-semibold text-[#edf2f7] mt-1 leading-snug truncate">
                          {deck.title}
                        </h3>
                      </div>
                      {isActive && (
                        <span className="text-[11px] font-mono text-[#3b82f6] shrink-0 pt-0.5">
                          Active
                        </span>
                      )}
                    </div>

                    <div className="space-y-2">
                      <div className="flex items-center justify-between text-[12px] font-mono tabular-nums">
                        <span className="text-[#8594a8]">
                          {completedCount} / {totalCount} slices · {deck.totalWords.toLocaleString()} words
                        </span>
                        <span className={pct === 100 ? 'text-[#10b981]' : 'text-[#edf2f7]'}>{pct}%</span>
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-white/[0.07] overflow-hidden">
                        <div
                          className={`h-full rounded-full ${pct === 100 ? 'bg-[#10b981]' : 'bg-[#3b82f6]'}`}
                          style={{
                            width: `${pct}%`,
                            transition: 'width 350ms cubic-bezier(0.16, 1, 0.3, 1)',
                          }}
                        />
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 pt-3 border-t border-white/[0.06]">
                    {isActive ? (
                      <button
                        type="button"
                        onClick={() => onJumpToSlice(deck.id, deck.currentSliceIndex)}
                        className="flex-1 min-h-[38px] px-3 rounded-lg bg-[#3b82f6]/15 border border-[#3b82f6]/40 text-[#60a5fa] text-[13px] font-medium inline-flex items-center justify-center gap-1.5 hover:bg-[#3b82f6]/20 transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3b82f6]"
                      >
                        Read Now
                        <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onSetActiveDeck(deck.id)}
                        className="flex-1 min-h-[38px] px-3 rounded-lg bg-[#111722] border border-white/[0.12] hover:bg-white/[0.08] text-[#edf2f7] text-[13px] font-medium transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3b82f6]"
                      >
                        Set Active
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => setPreviewDeckId(deck.id)}
                      aria-label={`Preview slices for ${deck.title}`}
                      className="min-h-[38px] px-3 rounded-lg border border-white/[0.1] text-[#8594a8] hover:text-[#edf2f7] hover:bg-white/[0.05] text-[13px] inline-flex items-center gap-1.5 transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3b82f6]"
                    >
                      <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                      Preview
                    </button>

                    {confirmDeleteId === deck.id ? (
                      <button
                        type="button"
                        onClick={() => {
                          onDeleteDeck(deck.id);
                          setConfirmDeleteId(null);
                        }}
                        aria-label={`Confirm delete ${deck.title}`}
                        className="min-h-[38px] px-2.5 rounded-lg bg-[#f59e0b]/20 border border-[#f59e0b]/50 text-[#f59e0b] text-[12px] font-medium whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f59e0b]"
                      >
                        Confirm
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(deck.id)}
                        aria-label={`Delete ${deck.title}`}
                        className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg border border-white/[0.1] text-[#8594a8] hover:text-[#f59e0b] hover:border-[#f59e0b]/40 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f59e0b]"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Preview Slices Modal */}
      {previewDeck && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="preview-modal-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setPreviewDeckId(null);
          }}
        >
          <div className="w-full max-w-2xl max-h-[82vh] flex flex-col rounded-2xl bg-[#0c1017] border border-white/[0.12] overflow-hidden animate-modal-in">
            <div className="px-4 sm:px-6 py-4 border-b border-white/[0.08] space-y-3">
              <div className="flex items-center justify-between gap-4">
                <div className="min-w-0">
                  <h3 id="preview-modal-title" className="text-[18px] font-semibold text-[#edf2f7] truncate">
                    {previewDeck.title}
                  </h3>
                  <p className="text-[12px] font-mono text-[#8594a8] tabular-nums mt-0.5">
                    {previewDeck.slices.length} slices · {previewDeck.totalWords.toLocaleString()} total words
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setPreviewDeckId(null)}
                  aria-label="Close slice preview modal"
                  className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg border border-white/[0.1] text-[#8594a8] hover:text-[#edf2f7] hover:bg-white/[0.06] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3b82f6]"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <label
                  htmlFor="preview-jump-select"
                  className="text-[12px] font-mono text-[#8594a8] whitespace-nowrap"
                >
                  Jump to Slice
                </label>
                <select
                  id="preview-jump-select"
                  value={jumpTargetIndex}
                  onChange={(e) => {
                    const idx = Number(e.target.value);
                    setJumpTargetIndex(idx);
                    const row = previewListRef.current?.querySelector(
                      `[data-slice-index="${idx}"]`
                    );
                    if (row) {
                      row.scrollIntoView({ behavior: 'auto', block: 'center' });
                    }
                  }}
                  className="flex-1 min-w-[160px] min-h-[36px] px-2.5 rounded-lg bg-[#05070a] border border-white/[0.12] text-[12px] font-mono text-[#edf2f7] focus:outline-none focus:border-[#3b82f6] focus:ring-1 focus:ring-[#3b82f6]"
                >
                  {previewDeck.slices.map((s) => (
                    <option key={s.index} value={s.index}>
                      Slice {String(s.index + 1).padStart(2, '0')} — {s.title.slice(0, 44)}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => {
                    onJumpToSlice(previewDeck.id, jumpTargetIndex);
                    setPreviewDeckId(null);
                  }}
                  className="min-h-[36px] px-3 rounded-lg bg-[#3b82f6]/15 border border-[#3b82f6]/40 text-[#60a5fa] hover:bg-[#3b82f6]/25 text-[12px] font-medium whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3b82f6]"
                >
                  Open Slice
                </button>
              </div>
            </div>

            <div ref={previewListRef} className="flex-1 overflow-y-auto divide-y divide-white/[0.06]">
              {previewDeck.slices.map((slice) => {
                const isDone = previewDeck.completedSliceIndices.includes(slice.index);
                const isCurrent =
                  previewDeck.id === activeDeckId && previewDeck.currentSliceIndex === slice.index;
                const isJumpHighlighted = jumpTargetIndex === slice.index;
                const isLastSlice = slice.index === previewDeck.slices.length - 1;
                const isTruncated =
                  isLastSlice && endsWithoutTerminalPunctuation(slice.content);

                return (
                  <div
                    key={slice.index}
                    data-slice-index={slice.index}
                    className={`px-4 sm:px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors ${
                      isJumpHighlighted ? 'bg-[#3b82f6]/[0.07]' : 'hover:bg-white/[0.02]'
                    }`}
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[12px] font-mono tabular-nums">
                        <span className={isCurrent ? 'text-[#3b82f6]' : 'text-[#8594a8]'}>
                          Slice {String(slice.index + 1).padStart(2, '0')}
                        </span>
                        <span className="text-[#6e7b8e]" aria-hidden="true">·</span>
                        <span className="text-[#8594a8]">{slice.wordCount} words</span>
                        <span className="text-[#6e7b8e]" aria-hidden="true">·</span>
                        <span className="text-[#8594a8]">~{slice.estimatedMinutes} min</span>
                        {isDone && (
                          <>
                            <span className="text-[#6e7b8e]" aria-hidden="true">·</span>
                            <span className="text-[#10b981]">Read</span>
                          </>
                        )}
                        {isTruncated && (
                          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#f59e0b]/12 border border-[#f59e0b]/35 text-[11px] text-[#f59e0b]">
                            <AlertTriangle className="w-3 h-3 shrink-0" aria-hidden="true" />
                            Truncated / Ends Mid-Sentence
                          </span>
                        )}
                      </div>
                      <div className="text-[14px] font-medium text-[#edf2f7] truncate">{slice.title}</div>
                      <p className="text-[12px] text-[#8594a8] line-clamp-2 font-serif break-words">
                        {slice.content.slice(0, 160)}...
                      </p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => onToggleSliceComplete(previewDeck.id, slice.index)}
                        aria-label={isDone ? `Mark slice ${slice.index + 1} unread` : `Mark slice ${slice.index + 1} read`}
                        className={`min-h-[34px] px-2.5 rounded-lg border text-[12px] inline-flex items-center gap-1 transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3b82f6] ${
                          isDone
                            ? 'bg-[#10b981]/15 border-[#10b981]/40 text-[#10b981]'
                            : 'border-white/[0.1] text-[#8594a8] hover:text-[#edf2f7]'
                        }`}
                      >
                        <Check className="w-3 h-3" aria-hidden="true" />
                        {isDone ? 'Done' : 'Skip'}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onJumpToSlice(previewDeck.id, slice.index);
                          setPreviewDeckId(null);
                        }}
                        className="min-h-[34px] px-3 rounded-lg bg-[#3b82f6] hover:bg-[#2563eb] text-[#edf2f7] text-[12px] font-medium transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3b82f6]"
                      >
                        Jump Here
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
