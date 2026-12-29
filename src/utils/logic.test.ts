import test from 'node:test';
import assert from 'node:assert/strict';
import {
  cleanOcrText,
  countWords,
  endsWithoutTerminalPunctuation,
  sliceTextIntoCards,
  processRawText,
} from './textProcessor';
import {
  computeDayXp,
  computeTotalXp,
  createEmptyCheckIn,
  evaluateStreaksAndShield,
  getRankProgress,
  buildGhostRunReport,
  buildExportPayload,
  parseBackupJson,
  createInitialState,
} from './storage';

test('cleanOcrText repairs broken line-wrap hyphens and collapses stray newlines', () => {
  const messy = [
    'Consistent exer-',
    'cise of daily reading',
    'builds quiet disci-',
    'pline over time.',
    '',
    'Page 42',
    '- 43 -',
    '',
    'Second paragraph starts',
    'on a new line   with   extra spaces.',
  ].join('\n');

  const { cleanedText, stats } = cleanOcrText(messy);
  assert.ok(cleanedText.includes('exercise'));
  assert.ok(cleanedText.includes('discipline'));
  assert.ok(!cleanedText.includes('Page 42'));
  assert.ok(!cleanedText.includes('- 43 -'));
  assert.equal(stats.dehyphenatedCount, 2);
  assert.equal(stats.pageLinesRemoved, 2);
  assert.equal(stats.paragraphsCount, 2);
  assert.equal(
    cleanedText,
    'Consistent exercise of daily reading builds quiet discipline over time.\n\nSecond paragraph starts on a new line with extra spaces.'
  );
});

test('cleanOcrText strips soft hyphens, running headers, duplicate lines, and Roman numerals without mutating real headings', () => {
  const messy = [
    'v',
    '',
    'vi Contents',
    '',
    'Contents vii',
    '',
    '1',
    'The Surprising Power of Habits',
    '',
    '2 Chapter One',
    '',
    'We are intimately famil\u00AD',
    '',
    '. iar with Psy\u00ADcho-Cybernetics and self\u00ADimprovement.',
    '',
    'PRESCRIPTION',
    'PRESCRIPTION',
    '',
    '4 Chapter One',
    '',
    'CHAPTER 1',
    'Chapter Summary',
    '',
    '6 Chapter One',
    '',
    'CHAPTER 2',
    'Chapter Summary',
  ].join('\n');

  const { cleanedText, stats } = cleanOcrText(messy);
  assert.ok(!cleanedText.includes('\u00AD'));
  assert.ok(cleanedText.includes('familiar'));
  assert.ok(cleanedText.includes('Psycho-Cybernetics'));
  assert.ok(cleanedText.includes('selfimprovement'));
  assert.ok(!cleanedText.includes('vi Contents'));
  assert.ok(!cleanedText.includes('Contents vii'));
  assert.ok(!cleanedText.includes('2 Chapter One'));
  assert.ok(!cleanedText.includes('4 Chapter One'));
  assert.ok(!cleanedText.includes('6 Chapter One'));
  // Standalone chapter number immediately before title line preserved
  assert.ok(cleanedText.includes('1 The Surprising Power of Habits'));
  // Legitimate structural headings preserved (duplicate collapsed once)
  assert.equal((cleanedText.match(/PRESCRIPTION/g) || []).length, 1);
  assert.equal((cleanedText.match(/Chapter Summary/g) || []).length, 2);
  assert.ok(cleanedText.includes('CHAPTER 1'));
  assert.ok(cleanedText.includes('CHAPTER 2'));
  assert.ok(stats.runningHeadersRemoved >= 6);
  assert.ok(stats.dehyphenatedCount >= 3);
});

test('endsWithoutTerminalPunctuation distinguishes clean endings from truncated slices', () => {
  assert.equal(endsWithoutTerminalPunctuation('A complete sentence.'), false);
  assert.equal(endsWithoutTerminalPunctuation('Does this finish cleanly?'), false);
  assert.equal(endsWithoutTerminalPunctuation('Finished with emphasis!'), false);
  assert.equal(endsWithoutTerminalPunctuation('He closed with “keep going.”'), false);
  assert.equal(endsWithoutTerminalPunctuation('Wait for it…'), false);
  assert.equal(endsWithoutTerminalPunctuation('Vance, Michael, 28, 97'), true);
  assert.equal(endsWithoutTerminalPunctuation('And then the paragraph stopped mid'), true);
  assert.equal(endsWithoutTerminalPunctuation('   '), false);
});

test('sliceTextIntoCards splits long text cleanly around target slice size without cutting paragraphs unnecessarily', () => {
  const makeParagraph = (wordCount: number, seed: string) =>
    Array.from({ length: wordCount }, (_, i) => `${seed}${i}`).join(' ') + '.';

  const text = [
    makeParagraph(260, 'alpha'),
    makeParagraph(260, 'beta'),
    makeParagraph(260, 'gamma'),
    makeParagraph(260, 'delta'),
  ].join('\n\n');

  const slices = sliceTextIntoCards(text, 500);
  assert.equal(slices.length, 2);
  assert.equal(slices[0].wordCount, 520);
  assert.equal(slices[1].wordCount, 520);
  assert.equal(countWords(slices[0].content), 520);
});

test('processRawText returns empty slices on blank input', () => {
  const result = processRawText('   \n\n  ', 750);
  assert.equal(result.cleanedText, '');
  assert.equal(result.slices.length, 0);
  assert.equal(result.stats.totalWords, 0);
});

test('computeDayXp applies 1.0x / 1.5x / 2.0x combo multipliers deterministically and never double-awards', () => {
  const day = createEmptyCheckIn('2026-12-28');
  assert.deepEqual(computeDayXp(day), {
    baseXp: 0,
    multiplier: 1.0,
    totalXp: 0,
    slotsCompleted: 0,
  });

  // Unsubmitted drafts award 0 XP
  day.middayCueText = 'Draft cue in progress';
  day.eveningText = 'Draft reflection';
  day.eveningOutcome = 'slip';
  assert.equal(computeDayXp(day).totalXp, 0);

  day.morningReadDone = true;
  assert.deepEqual(computeDayXp(day), {
    baseXp: 50,
    multiplier: 1.0,
    totalXp: 50,
    slotsCompleted: 1,
  });

  // Repeated completion of the same slot yields identical XP
  day.morningReadDone = true;
  assert.equal(computeDayXp(day).totalXp, 50);

  day.middayCueDone = true;
  assert.deepEqual(computeDayXp(day), {
    baseXp: 80,
    multiplier: 1.5,
    totalXp: 120,
    slotsCompleted: 2,
  });

  day.eveningDone = true;
  assert.deepEqual(computeDayXp(day), {
    baseXp: 120,
    multiplier: 2.0,
    totalXp: 240,
    slotsCompleted: 3,
  });

  // Editing an already-completed day cannot inflate total XP
  day.middayCueText = 'Updated cue';
  day.eveningText = 'Updated evening note';
  assert.equal(computeTotalXp({ '2026-12-28': day }), 240);
});

test('getRankProgress resolves exact tier boundaries', () => {
  assert.equal(getRankProgress(0).current.id, 'bronze');
  assert.equal(getRankProgress(299).current.id, 'bronze');
  assert.equal(getRankProgress(300).current.id, 'silver');
  assert.equal(getRankProgress(800).current.id, 'gold');
  assert.equal(getRankProgress(1800).current.id, 'obsidian');
  assert.equal(getRankProgress(3500).current.id, 'master');
  assert.equal(getRankProgress(4000).progressPercent, 100);
});

test('evaluateStreaksAndShield protects streak on one missed day and breaks on two consecutive misses', () => {
  const checkIns = {
    '2026-12-24': { ...createEmptyCheckIn('2026-12-24'), morningReadDone: true, middayCueDone: true, eveningDone: true },
    // 2026-12-25 missed -> shield absorbs
    '2026-12-26': { ...createEmptyCheckIn('2026-12-26'), morningReadDone: true },
    '2026-12-27': { ...createEmptyCheckIn('2026-12-27'), morningReadDone: true, middayCueDone: true, eveningDone: true },
  };
  const { report } = evaluateStreaksAndShield(checkIns, '2026-12-27');
  assert.equal(report.currentStreak, 3);
  assert.equal(report.shieldActive, true); // recharged on 3/3 day (12-27)
  assert.equal(report.fastestRecoveryDays, 1);

  const twoMisses = {
    '2026-12-23': { ...createEmptyCheckIn('2026-12-23'), morningReadDone: true },
    // 12-24 shield absorbs
    // 12-25 breaks streak
    '2026-12-26': { ...createEmptyCheckIn('2026-12-26'), morningReadDone: true },
  };
  const broke = evaluateStreaksAndShield(twoMisses, '2026-12-26').report;
  assert.equal(broke.currentStreak, 1);
  assert.equal(broke.shieldActive, false);
  assert.equal(broke.fastestRecoveryDays, 2);
});

test('buildGhostRunReport compares current week against personal best historical week', () => {
  const checkIns = {
    // Prior week (Mon 2026-12-14 .. Sun 2026-12-20)
    '2026-12-14': { ...createEmptyCheckIn('2026-12-14'), morningReadDone: true, wordsRead: 750, middayCueDone: true, eveningDone: true },
    '2026-12-15': { ...createEmptyCheckIn('2026-12-15'), morningReadDone: true, wordsRead: 750, middayCueDone: true, eveningDone: true },
    // Current week (Mon 2026-12-28)
    '2026-12-28': { ...createEmptyCheckIn('2026-12-28'), morningReadDone: true, wordsRead: 500 },
  };
  const ghost = buildGhostRunReport(checkIns, '2026-12-28');
  assert.equal(ghost.hasHistoricalBest, true);
  assert.equal(ghost.currentWeek.slicesCompleted, 1);
  assert.equal(ghost.currentWeek.wordsRead, 500);
  assert.equal(ghost.bestWeek?.slicesCompleted, 2);
  assert.equal(ghost.bestWeek?.wordsRead, 1500);
});

test('JSON backup round-trips deck progress, drafts, streak, and shield state identically', () => {
  const initial = createInitialState('2026-12-28T10:00:00.000Z');
  initial.decks[0].currentSliceIndex = 1;
  initial.decks[0].completedSliceIndices = [0];
  initial.checkIns['2026-12-26'] = {
    ...createEmptyCheckIn('2026-12-26'),
    morningReadDone: true,
    wordsRead: 250,
  };
  // 2026-12-27 intentionally missed -> shield depleted on 2026-12-28
  initial.checkIns['2026-12-28'] = {
    ...createEmptyCheckIn('2026-12-28'),
    morningReadDone: true,
    wordsRead: 248,
    middayCueText: 'Draft cue before reload',
    middayCueDone: false,
    eveningText: 'Draft evening note',
    eveningOutcome: 'slip',
    eveningDone: false,
  };

  const json = JSON.stringify(buildExportPayload(initial));
  const parsed = parseBackupJson(json);
  assert.equal(parsed.error, null);
  assert.ok(parsed.state);
  assert.equal(parsed.state.decks.length, 1);
  assert.equal(parsed.state.decks[0].currentSliceIndex, 1);
  assert.deepEqual(parsed.state.decks[0].completedSliceIndices, [0]);
  assert.equal(parsed.state.checkIns['2026-12-28'].wordsRead, 248);
  assert.equal(parsed.state.checkIns['2026-12-28'].middayCueText, 'Draft cue before reload');
  assert.equal(parsed.state.checkIns['2026-12-28'].middayCueDone, false);
  assert.equal(parsed.state.checkIns['2026-12-28'].eveningText, 'Draft evening note');
  assert.equal(parsed.state.checkIns['2026-12-28'].eveningOutcome, 'slip');
  assert.equal(parsed.state.checkIns['2026-12-28'].eveningDone, false);

  const beforeStreak = evaluateStreaksAndShield(initial.checkIns, '2026-12-28').report;
  const afterStreak = evaluateStreaksAndShield(parsed.state.checkIns, '2026-12-28').report;
  assert.deepEqual(afterStreak, beforeStreak);
  assert.equal(afterStreak.shieldActive, false);

  const bad = parseBackupJson('{not valid json');
  assert.equal(bad.state, null);
  assert.ok(bad.error);
});
