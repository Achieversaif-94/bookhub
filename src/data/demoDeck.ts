import type { Deck } from '../utils/storage';

export function createDemoDeck(createdAtIso: string = new Date().toISOString()): Deck {
  const slices = [
    {
      index: 0,
      title: 'Start with Three Calm Pages',
      wordCount: 248,
      estimatedMinutes: 1,
      content: [
        'Welcome to your quiet reading bench, Saif. Big ambitions rarely collapse because of a lack of intelligence; they stall because the daily entry cost feels too heavy. Reading forty pages after a draining day invites negotiation. Reading three focused pages—roughly 750 words—bypasses resistance and keeps the flywheel spinning.',
        'Each day, this workspace unlocks a single bite-sized slice from your active deck. There is no infinite scroll, no feed competing for your attention, and no algorithmic summary stripping the texture out of an author’s reasoning. You sit with clean editorial serif type, read at a steady cadence, and turn the idea into a physical decision before the day speeds up.',
        'Notice the focus timer tucked in the toolbar above. Use it whenever you want a gentle three-minute boundary around your morning read. If the type feels tight or airy, step the reading scale down or up until your eyes relax.',
        'Down in the check-in dock, every day breaks into three short beats: Morning Read to lock in the slice, Midday Cue to name one concrete action you will run today, and Evening Reflection to mark the outcome honestly as a Win or a Slip. Completing all three elevates your daily combo multiplier to 2.0x and lights up today’s square on your thirty-day heatmap.',
      ].join('\n\n'),
    },
    {
      index: 1,
      title: 'Import Your Own Plain Text Library',
      wordCount: 236,
      estimatedMinutes: 1,
      content: [
        'Nothing here is locked inside a cloud server or tied to an external account. Every deck, note, streak, and reflection lives inside your browser under a single local storage key. When you open Decks & Import, you can drop any plain text file straight from your machine or paste raw notes from PDFs, essays, or personal journals.',
        'Raw extracts from documents are usually messy. Words break across lines with dangling hyphens, stray page numbers interrupt paragraphs, and copy-pasting leaves jagged single newlines inside every sentence. The built-in cleanup engine sweeps through your text locally before slicing it—repairing broken line wraps, collapsing awkward breaks, and stripping standalone page clutter lines.',
        'You control the slice rhythm. Choose 500 words for brisk two-minute mornings, 750 words for the classic three-page drip, or 1,000 words when you are working through denser technical essays. The slicer always prefers paragraph boundaries so a thought is never severed mid-sentence.',
        'Once a deck is created, you can preview every slice in sequence, jump ahead, revisit earlier cards, or switch your active deck with one click. Whenever you feel ready to clear this sample guide, hit Remove Demo Deck inside your library.',
      ].join('\n\n'),
    },
    {
      index: 2,
      title: 'Protect Momentum with Never Miss Twice',
      wordCount: 239,
      estimatedMinutes: 1,
      content: [
        'A streak breaks most people not on the first missed day, but on the second. Life interferes—late flights, family emergencies, depleted focus. Traditional habit apps treat one slip as total failure, tempting you to abandon the system entirely because the counter dropped to zero.',
        'Your Shield Status follows the Never Miss Twice rule. When your shield is active, a single missed day consumes the shield instead of wiping out your hard-won streak. Show up the next day and complete your three check-in slots to recharge the shield back to active status. Only two consecutive unlogged days break the chain.',
        'Over in Stats & Backup, you will not find fabricated leaderboards or strangers to chase. Instead, you race your own ghost: Current Week versus your Personal Best Week across slices completed, words read, check-in consistency, and fastest recovery time after a gap.',
        'Make exporting a JSON backup a light Sunday habit. One click downloads your entire workspace—every deck, slice, reflection, and heatmap day—so switching browsers or clearing cache never costs you a month of discipline. Now mark this slice read, write a sharp midday cue, and get back to real work.',
      ].join('\n\n'),
    },
  ];

  return {
    id: 'demo-onboarding-deck',
    title: 'Daily Drip Quickstart',
    isDemo: true,
    createdAt: createdAtIso,
    sliceSize: 750,
    currentSliceIndex: 0,
    completedSliceIndices: [],
    slices,
    totalWords: slices.reduce((sum, s) => sum + s.wordCount, 0),
    cleanupSummary: {
      dehyphenatedCount: 0,
      pageLinesRemoved: 0,
      paragraphsCount: 12,
    },
  };
}
