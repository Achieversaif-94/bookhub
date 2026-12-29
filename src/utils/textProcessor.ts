export type SliceSizeOption = 500 | 750 | 1000;

export interface ProcessedSlice {
  index: number;
  title: string;
  content: string;
  wordCount: number;
  estimatedMinutes: number;
}

export interface CleanupStats {
  originalChars: number;
  cleanedChars: number;
  dehyphenatedCount: number;
  pageLinesRemoved: number;
  runningHeadersRemoved: number;
  paragraphsCount: number;
  totalWords: number;
}

export interface ProcessTextResult {
  cleanedText: string;
  slices: ProcessedSlice[];
  stats: CleanupStats;
}

const STANDALONE_PAGE_LINE_PATTERNS: RegExp[] = [
  /^\s*[-—–•*·]\s*\d{1,4}\s*[-—–•*·]\s*$/,
  /^\s*(?:page|pg\.?|p\.?)\s*\d{1,5}(?:\s*(?:of|\/)\s*\d{1,5})?\s*$/i,
  /^\s*\[\s*\d{1,4}\s*\]\s*$/,
  /^\s*\(\s*\d{1,4}\s*\)\s*$/,
  /^\s*\d{1,4}\s*\/\s*\d{1,4}\s*$/,
  /^\s*[-_=*]{3,}\s*$/,
  // Lowercase Roman numeral page numbers only (avoid stripping prose word "I" or uppercase abbreviations)
  /^\s*(?:v|x|iv|vi|vii|viii|ix|xi|xii|xiii|xiv|xv|xvi|xvii|xviii|xix|xx|xxi|xxii|xxiii|xxiv|xxv)\s*$/,
];

const BARE_NUMBER_LINE_RE = /^\s*\d{1,4}\s*$/;

const FRONT_MATTER_HEADER_TITLES = new Set([
  'contents',
  'table of contents',
  'introduction',
  'preface',
  'foreword',
  'acknowledgments',
  'acknowledgements',
  'index',
  'appendix',
  'notes',
  'bibliography',
  'glossary',
  'about the author',
]);

const LOWER_ROMAN_TOKEN =
  '(?:iv|vi{1,3}|ix|xi{1,3}|xiv|xvi{1,3}|xix|xx(?:i{1,3}|iv|v)?|v|x)';
const LEAD_HEADER_RE = new RegExp(`^(${LOWER_ROMAN_TOKEN}|\\d{1,4})\\s+(.{3,90})$`);
const TRAIL_HEADER_RE = new RegExp(`^(.{3,90})\\s+(${LOWER_ROMAN_TOKEN}|\\d{1,4})$`);

function normalizeHeaderKey(rawTitle: string): string {
  return rawTitle.replace(/\s+/g, ' ').trim().toLowerCase();
}

function isFrontMatterRomanHeader(numToken: string, title: string): boolean {
  if (/^\d+$/.test(numToken)) return false;
  return FRONT_MATTER_HEADER_TITLES.has(normalizeHeaderKey(title));
}

function isEligibleRunningHeaderTitle(title: string): boolean {
  const normalized = normalizeHeaderKey(title);
  // Preserve structural headings like "CHAPTER 1", "PART 2", "STEP 3", "LESSON 4"
  if (/^(?:chapter|part|section|step|lesson|law|rule|figure|table|phase|exercise|appendix)$/i.test(normalized)) {
    return false;
  }
  // Never treat lines ending in sentence punctuation or dialogue quotes as running headers
  if (/[.!?;,]["”’')]*$/.test(title.trim())) {
    return false;
  }
  return title.trim().length >= 3 && title.trim().length <= 90;
}

export function isPageNumberClutterLine(line: string): boolean {
  const trimmed = line.trim();
  if (!trimmed) return false;
  if (BARE_NUMBER_LINE_RE.test(trimmed)) return true;
  return STANDALONE_PAGE_LINE_PATTERNS.some((pattern) => pattern.test(trimmed));
}

export function endsWithoutTerminalPunctuation(text: string): boolean {
  const trimmed = text.trim();
  if (!trimmed) return false;
  // Ignore trailing closing quotes, parentheses, brackets, asterisks, or underscores
  const withoutClosers = trimmed.replace(/["'”’»)\]}*_]+$/g, '').trim();
  if (!withoutClosers) return true;
  return !/[.!?…]$/.test(withoutClosers);
}

export function cleanOcrText(raw: string): { cleanedText: string; stats: CleanupStats } {
  const originalChars = raw.length;
  if (!raw || !raw.trim()) {
    return {
      cleanedText: '',
      stats: {
        originalChars,
        cleanedChars: 0,
        dehyphenatedCount: 0,
        pageLinesRemoved: 0,
        runningHeadersRemoved: 0,
        paragraphsCount: 0,
        totalWords: 0,
      },
    };
  }

  // Normalize line endings and remove form feeds / zero-width chars
  let text = raw
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .replace(/\f/g, '\n\n')
    .replace(/\u200B|\u200C|\u200D|\uFEFF/g, '')
    .replace(/\u00A0/g, ' ');

  // Fix soft hyphens (including OCR wraps across blank lines or stray OCR dot like "famil\u00AD\n\n. iar")
  let dehyphenatedCount = 0;
  text = text.replace(
    /([A-Za-zÀ-ÖØ-öø-ÿ])\u00AD[ \t]*\n{1,2}[ \t]*(?:\.[ \t]+)?([A-Za-zÀ-ÖØ-öø-ÿ])/g,
    (_match, left, right) => {
      dehyphenatedCount += 1;
      return `${left}${right}`;
    }
  );
  // Fix remaining inline soft hyphens cleanly
  text = text.replace(/([A-Za-zÀ-ÖØ-öø-ÿ])\u00AD([A-Za-zÀ-ÖØ-öø-ÿ])/g, (_match, left, right) => {
    dehyphenatedCount += 1;
    return `${left}${right}`;
  });
  text = text.replace(/\u00AD/g, '');

  // Fix broken ASCII line-wrap hyphenations: exer-\ncise -> exercise (lowercase continuation preserves compounds/em-dashes)
  text = text.replace(/([A-Za-zÀ-ÖØ-öø-ÿ])-[ \t]*\n[ \t]*([a-zà-öø-ÿ])/g, (_match, left, right) => {
    dehyphenatedCount += 1;
    return `${left}${right}`;
  });

  const lines = text.split('\n');

  // Pass 1: count candidate running header titles ("12 Chapter One" / "Chapter One 13")
  const headerCounts = new Map<string, number>();
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.length > 96) continue;
    const lead = trimmed.match(LEAD_HEADER_RE);
    if (lead && isEligibleRunningHeaderTitle(lead[2])) {
      const key = normalizeHeaderKey(lead[2]);
      headerCounts.set(key, (headerCounts.get(key) ?? 0) + 1);
      continue;
    }
    const trail = trimmed.match(TRAIL_HEADER_RE);
    if (trail && isEligibleRunningHeaderTitle(trail[1])) {
      const key = normalizeHeaderKey(trail[1]);
      headerCounts.set(key, (headerCounts.get(key) ?? 0) + 1);
    }
  }

  // Pass 2: strip standalone page numbers, running headers, and consecutive duplicated short header lines
  let pageLinesRemoved = 0;
  let runningHeadersRemoved = 0;
  let prevNonEmptyLine = '';

  const filteredLines = lines.map((line, idx) => {
    const trimmed = line.trim();
    if (!trimmed) {
      return '';
    }

    // Check running page header / footer (repeated >= 3x or Roman numeral + front-matter title)
    if (trimmed.length <= 96) {
      const lead = trimmed.match(LEAD_HEADER_RE);
      if (lead && isEligibleRunningHeaderTitle(lead[2])) {
        const titleKey = normalizeHeaderKey(lead[2]);
        if (
          (headerCounts.get(titleKey) ?? 0) >= 3 ||
          isFrontMatterRomanHeader(lead[1], lead[2])
        ) {
          runningHeadersRemoved += 1;
          pageLinesRemoved += 1;
          return '';
        }
      }
      const trail = trimmed.match(TRAIL_HEADER_RE);
      if (trail && isEligibleRunningHeaderTitle(trail[1])) {
        const titleKey = normalizeHeaderKey(trail[1]);
        if (
          (headerCounts.get(titleKey) ?? 0) >= 3 ||
          isFrontMatterRomanHeader(trail[2], trail[1])
        ) {
          runningHeadersRemoved += 1;
          pageLinesRemoved += 1;
          return '';
        }
      }
    }

    // Check standalone page clutter (preserve bare 1-2 digit numbers sitting immediately above a title line)
    if (isPageNumberClutterLine(trimmed)) {
      if (BARE_NUMBER_LINE_RE.test(trimmed) && Number(trimmed) <= 99) {
        const nextLine = lines[idx + 1]?.trim() ?? '';
        const prevLine = lines[idx - 1]?.trim() ?? '';
        const looksLikeChapterNumber =
          !prevLine &&
          nextLine.length >= 4 &&
          nextLine.length <= 80 &&
          /^[A-Z]/.test(nextLine) &&
          !/[.!?]$/.test(nextLine);
        if (looksLikeChapterNumber) {
          prevNonEmptyLine = trimmed;
          return line;
        }
      }
      pageLinesRemoved += 1;
      return '';
    }

    // Collapse exact consecutive duplicated short lines (OCR duplicated headers)
    if (
      trimmed.length >= 4 &&
      trimmed.length <= 90 &&
      trimmed === prevNonEmptyLine &&
      !/[.!?]$/.test(trimmed)
    ) {
      runningHeadersRemoved += 1;
      pageLinesRemoved += 1;
      return '';
    }

    prevNonEmptyLine = trimmed;
    return line;
  });

  // Re-split into paragraph blocks on blank lines (2+ newlines)
  const rawBlocks = filteredLines
    .join('\n')
    .split(/\n\s*\n+/)
    .map((block) => block.trim())
    .filter(Boolean);

  // Collapse stray single newlines inside each paragraph and normalize spaces
  const paragraphs = rawBlocks
    .map((block) => {
      const joined = block
        .split('\n')
        .map((l) => l.trim())
        .filter(Boolean)
        .join(' ')
        .replace(/[ \t]{2,}/g, ' ')
        .replace(/\s+([,.;:!?])/g, '$1')
        .trim();
      return joined;
    })
    .filter(Boolean);

  const cleanedText = paragraphs.join('\n\n');
  const totalWords = countWords(cleanedText);

  return {
    cleanedText,
    stats: {
      originalChars,
      cleanedChars: cleanedText.length,
      dehyphenatedCount,
      pageLinesRemoved,
      runningHeadersRemoved,
      paragraphsCount: paragraphs.length,
      totalWords,
    },
  };
}

export function countWords(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).length;
}

export function estimateReadingMinutes(wordCount: number): number {
  if (wordCount <= 0) return 1;
  return Math.max(1, Math.round(wordCount / 240));
}

function splitOversizedParagraph(paragraph: string, targetWords: number): string[] {
  const words = paragraph.split(/\s+/);
  if (words.length <= Math.ceil(targetWords * 1.25)) {
    return [paragraph];
  }

  // Prefer sentence boundaries first
  const sentences = paragraph.match(/[^.!?]+[.!?]+(?:\s|$)|[^.!?]+$/g) ?? [paragraph];
  const chunks: string[] = [];
  let current: string[] = [];
  let currentCount = 0;

  for (const rawSentence of sentences) {
    const sentence = rawSentence.trim();
    if (!sentence) continue;
    const sWords = countWords(sentence);

    if (sWords > Math.ceil(targetWords * 1.25)) {
      if (current.length > 0) {
        chunks.push(current.join(' '));
        current = [];
        currentCount = 0;
      }
      const tokens = sentence.split(/\s+/);
      for (let i = 0; i < tokens.length; i += targetWords) {
        chunks.push(tokens.slice(i, i + targetWords).join(' '));
      }
      continue;
    }

    if (currentCount > 0 && currentCount + sWords > targetWords) {
      chunks.push(current.join(' '));
      current = [sentence];
      currentCount = sWords;
    } else {
      current.push(sentence);
      currentCount += sWords;
    }
  }

  if (current.length > 0) {
    chunks.push(current.join(' '));
  }

  return chunks;
}

function deriveSliceTitle(content: string, sliceNumber: number): string {
  const firstParagraph = content.split('\n\n')[0]?.trim() ?? '';
  if (!firstParagraph) return `Slice ${String(sliceNumber).padStart(2, '0')}`;

  // If the first paragraph is short and looks like a heading, use it cleanly
  const firstWords = firstParagraph.split(/\s+/);
  if (firstWords.length <= 8 && firstParagraph.length <= 60) {
    return firstParagraph.replace(/[:.]+$/, '');
  }

  // Otherwise use the first 5 words with an ellipsis
  const snippet = firstWords.slice(0, 6).join(' ').replace(/[,;:]+$/, '');
  return `${snippet}...`;
}

export function sliceTextIntoCards(
  cleanedText: string,
  targetWords: number = 750
): ProcessedSlice[] {
  const safeTarget = Math.max(100, Math.min(2000, Math.round(targetWords)));
  const rawParagraphs = cleanedText
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean);

  if (rawParagraphs.length === 0) return [];

  const normalizedUnits: string[] = [];
  for (const para of rawParagraphs) {
    normalizedUnits.push(...splitOversizedParagraph(para, safeTarget));
  }

  const slices: string[][] = [];
  let currentSlice: string[] = [];
  let currentWords = 0;

  for (const unit of normalizedUnits) {
    const unitWords = countWords(unit);
    if (currentSlice.length > 0 && currentWords + unitWords > safeTarget) {
      const overDistance = currentWords + unitWords - safeTarget;
      const underDistance = safeTarget - currentWords;
      const hardCeiling = Math.round(safeTarget * 1.2);
      if (currentWords + unitWords > hardCeiling || underDistance <= overDistance) {
        slices.push(currentSlice);
        currentSlice = [unit];
        currentWords = unitWords;
        continue;
      }
    }
    currentSlice.push(unit);
    currentWords += unitWords;
  }

  if (currentSlice.length > 0) {
    // Merge a tiny orphan tail into the previous slice when reasonable
    if (
      slices.length > 0 &&
      currentWords < Math.round(safeTarget * 0.22) &&
      countWords(slices[slices.length - 1].join('\n\n')) + currentWords <=
        Math.round(safeTarget * 1.3)
    ) {
      slices[slices.length - 1].push(...currentSlice);
    } else {
      slices.push(currentSlice);
    }
  }

  return slices.map((paragraphs, idx) => {
    const content = paragraphs.join('\n\n');
    const wordCount = countWords(content);
    return {
      index: idx,
      title: deriveSliceTitle(content, idx + 1),
      content,
      wordCount,
      estimatedMinutes: estimateReadingMinutes(wordCount),
    };
  });
}

export function processRawText(
  raw: string,
  sliceSize: SliceSizeOption | number = 750
): ProcessTextResult {
  const { cleanedText, stats } = cleanOcrText(raw);
  const slices = sliceTextIntoCards(cleanedText, sliceSize);
  return { cleanedText, slices, stats };
}
