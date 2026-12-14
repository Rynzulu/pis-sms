import { OnlineExamQuestion } from '../types';

export interface ParsedExamDocumentResult {
  title: string;
  subject?: string;
  durationMinutes: number;
  passingPercentage: number;
  instructions: string;
  questions: OnlineExamQuestion[];
  warnings: string[];
  rawText: string;
}

const MAX_FILE_SIZE_BYTES = 15 * 1024 * 1024; // 15 MB

interface ExtractedLine {
  text: string;
  boldOptionHint?: boolean;
}

function cleanText(value: string): string {
  return value
    .replace(/\u00a0/g, ' ')
    .replace(/[\t\r]+/g, ' ')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

function isElementBoldOnly(el: Element): boolean {
  const full = cleanText(el.textContent || '');
  if (!full) return false;
  const boldNodes = el.querySelectorAll('strong, b');
  if (boldNodes.length === 0) return false;
  const boldText = Array.from(boldNodes)
    .map((n) => cleanText(n.textContent || ''))
    .join(' ')
    .trim();
  return boldText.length > 0 && boldText.length >= full.length * 0.85;
}

function extractLinesFromWordHtml(html: string): ExtractedLine[] {
  const parser = new DOMParser();
  const doc = parser.parseFromString(html, 'text/html');
  const lines: ExtractedLine[] = [];

  const getDirectText = (el: Element): string => {
    const clone = el.cloneNode(true) as Element;
    clone.querySelectorAll('ol, ul').forEach((sub) => sub.remove());
    return cleanText(clone.textContent || '');
  };

  const processList = (listEl: Element, depth: number) => {
    const isOrdered = listEl.tagName.toLowerCase() === 'ol';
    const items = Array.from(listEl.children).filter((c) => c.tagName.toLowerCase() === 'li');

    items.forEach((li, idx) => {
      const ownText = getDirectText(li);
      if (ownText) {
        let formatted = ownText;
        const alreadyHasQPrefix = /^(?:Q\s*\d+|\d+\s*[.)]|Question\s+\d+)/i.test(ownText);
        const alreadyHasOptPrefix = /^(?:\([A-Da-d]\)|[A-Da-d]\s*[.):-])\s+/.test(ownText);

        if (isOrdered && !alreadyHasQPrefix && !alreadyHasOptPrefix) {
          if (depth === 0) {
            formatted = `${idx + 1}. ${ownText}`;
          } else if (depth === 1 && idx < 4) {
            formatted = `${String.fromCharCode(65 + idx)}) ${ownText}`;
          }
        }

        lines.push({
          text: formatted,
          boldOptionHint: isElementBoldOnly(li),
        });
      }

      Array.from(li.children).forEach((child) => {
        const tag = child.tagName.toLowerCase();
        if (tag === 'ol' || tag === 'ul') {
          processList(child, depth + 1);
        }
      });
    });
  };

  const walk = (root: Element) => {
    Array.from(root.children).forEach((child) => {
      const tag = child.tagName.toLowerCase();
      if (tag === 'ol' || tag === 'ul') {
        processList(child, 0);
      } else if (tag === 'table') {
        const rows = Array.from(child.querySelectorAll('tr'));
        rows.forEach((tr) => {
          const cells = Array.from(tr.querySelectorAll('th, td'))
            .map((td) => cleanText(td.textContent || ''))
            .filter(Boolean);
          if (cells.length > 0) {
            lines.push({ text: cells.join(' | ') });
          }
        });
      } else if (['p', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'blockquote'].includes(tag)) {
        const txt = cleanText(child.textContent || '');
        if (txt) {
          lines.push({
            text: txt,
            boldOptionHint: isElementBoldOnly(child),
          });
        }
      } else {
        walk(child);
      }
    });
  };

  walk(doc.body);
  return lines;
}

async function extractTextFromDocx(file: File): Promise<ExtractedLine[]> {
  const arrayBuffer = await file.arrayBuffer();
  const header = new Uint8Array(arrayBuffer.slice(0, 4));
  const isZip = header[0] === 0x50 && header[1] === 0x4b;

  if (!isZip) {
    // Check if legacy OLE .doc binary
    const isOle = header[0] === 0xd0 && header[1] === 0xcf && header[2] === 0x11 && header[3] === 0xe0;
    if (isOle) {
      throw new Error(
        'Legacy binary ".doc" files (Word 97–2003) cannot be parsed directly in the browser. Please save or export the document as ".docx" or ".pdf" and upload it again.'
      );
    }
    throw new Error('The uploaded Word file does not appear to be a valid .docx document.');
  }

  const mammothMod: any = await import('mammoth');
  const mammoth = mammothMod.default || mammothMod;

  try {
    const htmlRes = await mammoth.convertToHtml({ arrayBuffer });
    const structured = extractLinesFromWordHtml(htmlRes.value || '');
    if (structured.length > 0) {
      return structured;
    }
  } catch {
    // Fall back to raw text extraction
  }

  const rawRes = await mammoth.extractRawText({ arrayBuffer });
  return (rawRes.value || '')
    .split(/\r?\n/)
    .map((l: string) => ({ text: cleanText(l) }))
    .filter((l: ExtractedLine) => l.text.length > 0);
}

async function extractTextFromPdf(file: File): Promise<ExtractedLine[]> {
  const [pdfjsLib, workerMod] = await Promise.all([
    import('pdfjs-dist/legacy/build/pdf.mjs'),
    import('pdfjs-dist/legacy/build/pdf.worker.min.mjs?url'),
  ]);
  if (pdfjsLib.GlobalWorkerOptions) {
    pdfjsLib.GlobalWorkerOptions.workerSrc = workerMod.default;
  }

  const arrayBuffer = await file.arrayBuffer();
  const loadingTask = pdfjsLib.getDocument({ data: new Uint8Array(arrayBuffer) });
  const pdf = await loadingTask.promise;
  const allLines: ExtractedLine[] = [];

  for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
    const page = await pdf.getPage(pageNum);
    const textContent = await page.getTextContent();
    const rowBuckets = new Map<number, Array<{ x: number; str: string }>>();

    for (const item of textContent.items as any[]) {
      if (!item || typeof item.str !== 'string') continue;
      const str = item.str;
      if (!str.trim() && str !== ' ') continue;
      const x = Array.isArray(item.transform) ? Number(item.transform[4]) || 0 : 0;
      const y = Array.isArray(item.transform) ? Number(item.transform[5]) || 0 : 0;
      const bucketY = Math.round(y / 3) * 3;
      const bucket = rowBuckets.get(bucketY) || [];
      bucket.push({ x, str });
      rowBuckets.set(bucketY, bucket);
    }

    const sortedYs = Array.from(rowBuckets.keys()).sort((a, b) => b - a);
    for (const y of sortedYs) {
      const items = (rowBuckets.get(y) || []).sort((a, b) => a.x - b.x);
      let lineStr = '';
      let lastX: number | null = null;
      for (const part of items) {
        const chunk = part.str;
        if (lastX !== null && part.x - lastX > 12 && !lineStr.endsWith(' ') && !chunk.startsWith(' ')) {
          lineStr += ' ';
        }
        lineStr += chunk;
        lastX = part.x + chunk.length * 4;
      }
      const cleaned = cleanText(lineStr);
      if (cleaned) {
        allLines.push({ text: cleaned });
      }
    }
  }

  return allLines;
}

function splitInlineOptions(line: string): string[] {
  // Detects horizontal options like "A) 10   B) 20   C) 30   D) 40" or "(A) 10 (B) 20"
  const markerRegex = /(?:^|\s)(\*?\s*(?:\([A-Da-d]\)|[A-Da-d][.):]))\s+/g;
  const matches: Array<{ index: number; markerStart: number }> = [];
  let match: RegExpExecArray | null;

  while ((match = markerRegex.exec(line)) !== null) {
    const leadingSpaceLen = match[0].length - match[0].trimStart().length;
    matches.push({
      index: match.index + leadingSpaceLen,
      markerStart: match.index + leadingSpaceLen,
    });
  }

  if (matches.length >= 2 && matches[0].markerStart <= 2) {
    const parts: string[] = [];
    for (let i = 0; i < matches.length; i++) {
      const start = matches[i].markerStart;
      const end = i + 1 < matches.length ? matches[i + 1].markerStart : line.length;
      const piece = cleanText(line.slice(start, end));
      if (piece) parts.push(piece);
    }
    return parts;
  }

  return [line];
}

function extractPointsFromText(text: string): { cleaned: string; points: number | null } {
  const patterns = [
    /\[\s*(\d+)\s*(?:marks?|pts?|points?)\s*\]/i,
    /\(\s*(\d+)\s*(?:marks?|pts?|points?)\s*\)/i,
    /[-–—]\s*(\d+)\s*(?:marks?|pts?|points?)\s*$/i,
    /\[\s*(\d+)\s*\]\s*$/,
  ];

  for (const re of patterns) {
    const m = text.match(re);
    if (m) {
      const pts = Number(m[1]);
      if (pts > 0 && pts <= 100) {
        return {
          cleaned: cleanText(text.replace(re, '')),
          points: pts,
        };
      }
    }
  }
  return { cleaned: text, points: null };
}

function parseAnswerKeyLines(lines: ExtractedLine[]): Map<number, string> {
  const keyMap = new Map<number, string>();
  const combined = lines.map((l) => l.text).join('\n');

  // Support compact lists like "1. B  2. C  3. A  4. True" or table rows "1 | B | 2 | A"
  const pairRegex = /(?:^|[\s|;,])(?:Q\s*)?(\d{1,3})\s*(?:[.):\-|])\s*([A-Da-d]\b|True\b|False\b|[^\n|;]{1,80})/gi;
  let m: RegExpExecArray | null;
  while ((m = pairRegex.exec(combined)) !== null) {
    const qNum = Number(m[1]);
    const ans = cleanText(m[2]);
    if (qNum > 0 && ans) {
      keyMap.set(qNum, ans);
    }
  }

  return keyMap;
}

function normalizeAnswerLetterOrText(rawAns: string, options: string[]): string {
  const trimmed = cleanText(rawAns).replace(/\*$/, '').trim();
  if (!trimmed) return '';

  // Match "B", "B.", "B)", "(B)", "Option B", "B - value"
  const letterMatch = trimmed.match(/^(?:option\s+)?\(?([A-Da-d])\)?(?:[.):\-\s]|$)/i);
  if (letterMatch) {
    const idx = letterMatch[1].toUpperCase().charCodeAt(0) - 65;
    if (idx >= 0 && idx < options.length && options[idx]?.trim()) {
      return options[idx].trim();
    }
    return letterMatch[1].toUpperCase();
  }

  // Exact or case-insensitive match against option text
  const exact = options.find((o) => cleanText(o).toLowerCase() === trimmed.toLowerCase());
  return exact ? cleanText(exact) : trimmed;
}

export function parseExamTextToQuestions(
  rawLines: ExtractedLine[],
  fileName: string,
  knownSubjects: string[] = []
): ParsedExamDocumentResult {
  const warnings: string[] = [];

  // Expand inline horizontal options (e.g. "A) 10 B) 20 C) 30 D) 40")
  const expandedLines: ExtractedLine[] = [];
  for (const lineObj of rawLines) {
    const splitParts = splitInlineOptions(lineObj.text);
    if (splitParts.length > 1) {
      splitParts.forEach((part) => expandedLines.push({ text: part }));
    } else {
      expandedLines.push(lineObj);
    }
  }

  // Split off trailing Answer Key / Marking Scheme section if present
  let answerKeyStartIdx = -1;
  for (let i = 0; i < expandedLines.length; i++) {
    const txt = expandedLines[i].text;
    if (/^(?:answer\s*key|answers\s*(?:key|sheet)?|marking\s*scheme|solutions|correct\s*answers)\s*:?$/i.test(txt)) {
      answerKeyStartIdx = i;
      break;
    }
  }

  const bodyLines = answerKeyStartIdx >= 0 ? expandedLines.slice(0, answerKeyStartIdx) : expandedLines;
  const answerKeyLines = answerKeyStartIdx >= 0 ? expandedLines.slice(answerKeyStartIdx + 1) : [];
  const answerKeyMap = parseAnswerKeyLines(answerKeyLines);

  const qStartRegex = /^(?:Question\s+(\d+)\s*[:.)\-]?|Q\s*(\d+)\s*[:.)\-]|(\d{1,3})\s*[.)])\s*(.*)$/i;
  const optRegex = /^(\*?)\s*(?:\(([A-Da-d])\)|([A-Da-d])\s*[.):-])\s+(.+)$/;
  const ansLineRegex = /^(?:Correct\s*Answer|Model\s*Answer|Answer|Ans|Key)\s*[:\-]\s*(.+)$/i;
  const expLineRegex = /^(?:Explanation|Rationale|Feedback|Note)\s*[:\-]\s*(.+)$/i;

  const headerLines: string[] = [];
  const rawQuestions: Array<{
    qNum: number;
    stemLines: string[];
    options: Array<{ letter: string; text: string; isMarkedCorrect: boolean; isBoldHint: boolean }>;
    explicitAnswer: string;
    explanation: string;
    points: number | null;
  }> = [];

  let currentQ: (typeof rawQuestions)[number] | null = null;

  for (const lineObj of bodyLines) {
    const line = lineObj.text;
    if (!line) continue;

    // Option line check first when inside a question (prevents numbered-like sub-content collisions)
    const optMatch = currentQ ? line.match(optRegex) : null;
    if (currentQ && optMatch) {
      const hasLeadingStar = optMatch[1] === '*';
      const letter = (optMatch[2] || optMatch[3]).toUpperCase();
      let optText = cleanText(optMatch[4]);
      let hasCorrectMarker = hasLeadingStar;

      if (/\*\s*$/.test(optText)) {
        hasCorrectMarker = true;
        optText = cleanText(optText.replace(/\*\s*$/, ''));
      }
      if (/\((?:correct|answer|ans)\)|\[(?:correct|answer|ans)\]/i.test(optText)) {
        hasCorrectMarker = true;
        optText = cleanText(optText.replace(/\((?:correct|answer|ans)\)|\[(?:correct|answer|ans)\]/gi, ''));
      }

      currentQ.options.push({
        letter,
        text: optText,
        isMarkedCorrect: hasCorrectMarker,
        isBoldHint: !!lineObj.boldOptionHint,
      });
      continue;
    }

    const ansMatch = currentQ ? line.match(ansLineRegex) : null;
    if (currentQ && ansMatch) {
      currentQ.explicitAnswer = cleanText(ansMatch[1]);
      continue;
    }

    const expMatch = currentQ ? line.match(expLineRegex) : null;
    if (currentQ && expMatch) {
      currentQ.explanation = cleanText(expMatch[1]);
      continue;
    }

    const qMatch = line.match(qStartRegex);
    if (qMatch) {
      const parsedNum = Number(qMatch[1] || qMatch[2] || qMatch[3]);
      const restText = cleanText(qMatch[4] || '');
      const isSequential =
        rawQuestions.length === 0
          ? parsedNum >= 1 && parsedNum <= 5000
          : parsedNum >= 1 && parsedNum <= 5000;

      if (isSequential) {
        if (currentQ) rawQuestions.push(currentQ);
        const { cleaned, points } = extractPointsFromText(restText);
        currentQ = {
          qNum: parsedNum,
          stemLines: cleaned ? [cleaned] : [],
          options: [],
          explicitAnswer: '',
          explanation: '',
          points,
        };
        continue;
      }
    }

    if (!currentQ) {
      headerLines.push(line);
    } else if (currentQ.options.length === 0 && !currentQ.explicitAnswer) {
      const { cleaned, points } = extractPointsFromText(line);
      if (points && !currentQ.points) currentQ.points = points;
      if (cleaned) currentQ.stemLines.push(cleaned);
    } else if (currentQ.explicitAnswer && !currentQ.explanation) {
      currentQ.explicitAnswer = cleanText(`${currentQ.explicitAnswer} ${line}`);
    }
  }

  if (currentQ) rawQuestions.push(currentQ);

  // Extract metadata from top header lines + filename
  const headerBlob = headerLines.join('\n');
  const cleanFileBase = fileName.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim();

  let detectedTitle = cleanFileBase || 'Imported Online Assessment';
  const titleLine = headerLines.find(
    (l) =>
      !/^(?:subject|class|grade|form|duration|time|instructions|name|date|total\s*marks)\s*:/i.test(l) &&
      l.length >= 5 &&
      l.length <= 120
  );
  if (titleLine) detectedTitle = titleLine;

  let detectedSubject: string | undefined;
  const explicitSubj = headerBlob.match(/Subject\s*[:\-]\s*([^\n|]+)/i);
  if (explicitSubj) {
    const candidate = cleanText(explicitSubj[1]).toUpperCase();
    const matchedKnown = knownSubjects.find(
      (s) => candidate.includes(s.toUpperCase()) || s.toUpperCase().includes(candidate)
    );
    detectedSubject = matchedKnown || candidate;
  } else {
    const searchSpace = `${headerBlob}\n${cleanFileBase}`.toUpperCase();
    detectedSubject = knownSubjects.find((s) => searchSpace.includes(s.toUpperCase()));
  }

  let durationMinutes = 30;
  const hrMatch = headerBlob.match(/(?:Time|Duration)\s*[:\-]?\s*(\d+)\s*(?:hr|hour)s?(?:\s*(\d+)\s*min)?/i);
  const minMatch = headerBlob.match(/(?:Time|Duration)\s*[:\-]?\s*(\d+)\s*(?:mins?|minutes?)/i);
  if (hrMatch) {
    durationMinutes = Number(hrMatch[1]) * 60 + (Number(hrMatch[2]) || 0);
  } else if (minMatch) {
    durationMinutes = Number(minMatch[1]) || 30;
  }

  let passingPercentage = 50;
  const passMatch = headerBlob.match(/Pass(?:ing)?\s*(?:Score|Mark|Percentage)?\s*[:\-]?\s*(\d{1,3})\s*%/i);
  if (passMatch) {
    const pct = Number(passMatch[1]);
    if (pct >= 1 && pct <= 100) passingPercentage = pct;
  }

  const instrMatch = headerBlob.match(/Instructions?\s*[:\-]\s*([^\n]+(?:\n(?![A-Z][a-z]+\s*:)[^\n]+)*)/i);
  const instructions =
    (instrMatch ? cleanText(instrMatch[1]) : '') ||
    '1. Read each question carefully before answering.\n2. Timed assessment; answer all questions before time expires.\n3. Results are processed instantly for objective questions.';

  const timestamp = Date.now();
  const questions: OnlineExamQuestion[] = rawQuestions.map((rq, index) => {
    const stem = cleanText(rq.stemLines.join(' '));
    const keyOverride = answerKeyMap.get(rq.qNum) || answerKeyMap.get(index + 1) || '';
    const rawCorrect = rq.explicitAnswer || keyOverride;

    const hasTFOptions =
      rq.options.length === 2 &&
      rq.options.some((o) => /^true$/i.test(o.text)) &&
      rq.options.some((o) => /^false$/i.test(o.text));
    const isTFQuestion =
      hasTFOptions ||
      (rq.options.length === 0 &&
        (/\(\s*T\s*\/\s*F\s*\)|\[\s*T\s*\/\s*F\s*\]|true\s*(?:or|\/)\s*false/i.test(stem) ||
          /^(?:true|false)$/i.test(rawCorrect)));

    if (isTFQuestion) {
      let tfAnswer = '';
      if (/^true|t$/i.test(rawCorrect)) tfAnswer = 'True';
      else if (/^false|f$/i.test(rawCorrect)) tfAnswer = 'False';
      else {
        const starOpt = rq.options.find((o) => o.isMarkedCorrect) || rq.options.find((o) => o.isBoldHint);
        if (starOpt && /^true|false$/i.test(starOpt.text)) {
          tfAnswer = /^true$/i.test(starOpt.text) ? 'True' : 'False';
        }
      }

      if (!tfAnswer) {
        warnings.push(`Question #${index + 1} (True/False) has no answer key detected — please select True or False.`);
      }

      return {
        question_id: `q_${timestamp}_${index + 1}`,
        question_text: stem,
        question_type: 'true_false',
        points: rq.points || 5,
        options: ['True', 'False'],
        correct_answer: tfAnswer || 'True',
        explanation: rq.explanation || '',
      };
    }

    if (rq.options.length >= 2) {
      const optionTexts = rq.options.slice(0, 4).map((o) => o.text);
      while (optionTexts.length < 4) {
        optionTexts.push('');
      }

      let resolvedCorrect = '';
      if (rawCorrect) {
        resolvedCorrect = normalizeAnswerLetterOrText(rawCorrect, optionTexts);
      } else {
        const markedStar = rq.options.find((o) => o.isMarkedCorrect);
        if (markedStar) {
          resolvedCorrect = markedStar.text;
        } else {
          const boldOpts = rq.options.filter((o) => o.isBoldHint);
          if (boldOpts.length === 1) {
            resolvedCorrect = boldOpts[0].text;
          }
        }
      }

      if (!resolvedCorrect) {
        warnings.push(`Question #${index + 1} (Multiple Choice) needs its correct answer circle selected.`);
      }

      return {
        question_id: `q_${timestamp}_${index + 1}`,
        question_text: stem,
        question_type: 'multiple_choice',
        points: rq.points || 5,
        options: optionTexts,
        correct_answer: resolvedCorrect,
        explanation: rq.explanation || '',
      };
    }

    return {
      question_id: `q_${timestamp}_${index + 1}`,
      question_text: stem,
      question_type: 'short_answer',
      points: rq.points || 10,
      correct_answer: rawCorrect || '',
      explanation: rq.explanation || '',
    };
  });

  if (questions.length === 0) {
    warnings.push(
      'No numbered questions (e.g. "1. Question text") were detected. Verify the document uses numbered questions (1., 2., Q1., etc.) or edit the extracted text below.'
    );
  }

  return {
    title: detectedTitle,
    subject: detectedSubject,
    durationMinutes,
    passingPercentage,
    instructions,
    questions,
    warnings,
    rawText: rawLines.map((l) => l.text).join('\n'),
  };
}

export async function parseExamDocumentFile(
  file: File,
  knownSubjects: string[] = []
): Promise<ParsedExamDocumentResult> {
  if (!file) {
    throw new Error('Please select a Word (.docx) or PDF (.pdf) file.');
  }
  if (file.size > MAX_FILE_SIZE_BYTES) {
    throw new Error('File size exceeds the 15 MB limit.');
  }

  const lower = file.name.toLowerCase();
  let lines: ExtractedLine[] = [];

  if (lower.endsWith('.docx') || lower.endsWith('.doc')) {
    lines = await extractTextFromDocx(file);
  } else if (lower.endsWith('.pdf')) {
    lines = await extractTextFromPdf(file);
  } else if (lower.endsWith('.txt') || lower.endsWith('.md')) {
    const text = await file.text();
    lines = text
      .split(/\r?\n/)
      .map((l) => ({ text: cleanText(l) }))
      .filter((l) => l.text.length > 0);
  } else {
    throw new Error('Unsupported file format. Please upload a Word (.docx), PDF (.pdf), or text (.txt) exam document.');
  }

  if (lines.length === 0) {
    throw new Error('No readable text was found inside the uploaded document. If the PDF is a scanned image, please use a text-based PDF or Word (.docx) file.');
  }

  return parseExamTextToQuestions(lines, file.name, knownSubjects);
}
