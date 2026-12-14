import {
  LearningMaterial,
  OnlineExamQuestion,
  QuestionType,
  SyllabusInterpretation,
  SyllabusInterpretedUnit,
  ZambiaPublicationItem,
} from '../types';
import { normalizeQuestionCorrectAnswer } from './dbStore';

const MAX_SYLLABUS_FILE_BYTES = 15 * 1024 * 1024; // 15 MB

export type SyllabusQuestionMix = 'mixed' | 'mcq_only' | 'objective_and_theory';
export type SyllabusDifficulty = 'foundation' | 'standard' | 'ecz_exam';

export interface SyllabusExtractionResult {
  text: string;
  dataUrl: string;
  fileName: string;
  fileSizeLabel: string;
  detectedSubject?: string;
  needsVisualAiRead?: boolean;
  warning?: string;
}

export interface GeneratedSyllabusTest {
  title: string;
  instructions: string;
  suggestedDurationMinutes: number;
  detectedTopics: string[];
  questions: OnlineExamQuestion[];
  sourceLabel: string;
}

function cleanLine(value: string): string {
  return value
    .replace(/\u00a0/g, ' ')
    .replace(/[\t\r]+/g, ' ')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 KB';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Failed to read uploaded file.'));
    reader.readAsDataURL(file);
  });
}

function dataUrlToArrayBuffer(dataUrl: string): ArrayBuffer | null {
  try {
    const commaIdx = dataUrl.indexOf(',');
    if (commaIdx === -1) return null;
    const meta = dataUrl.slice(0, commaIdx);
    const payload = dataUrl.slice(commaIdx + 1);
    if (meta.includes(';base64')) {
      const binary = atob(payload);
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i++) {
        bytes[i] = binary.charCodeAt(i);
      }
      return bytes.buffer;
    }
    const decoded = decodeURIComponent(payload);
    return new TextEncoder().encode(decoded).buffer;
  } catch {
    return null;
  }
}

async function extractTextFromDocxBuffer(arrayBuffer: ArrayBuffer): Promise<string> {
  const header = new Uint8Array(arrayBuffer.slice(0, 4));
  const isZip = header[0] === 0x50 && header[1] === 0x4b;
  if (!isZip) {
    const isOle =
      header[0] === 0xd0 && header[1] === 0xcf && header[2] === 0x11 && header[3] === 0xe0;
    if (isOle) {
      throw new Error(
        'Legacy binary ".doc" files (Word 97–2003) cannot be parsed directly in the browser. Please save as ".docx" or ".pdf".'
      );
    }
    throw new Error('The uploaded Word file is not a valid .docx document.');
  }

  const mammothMod: any = await import('mammoth');
  const mammoth = mammothMod.default || mammothMod;

  try {
    const htmlRes = await mammoth.convertToHtml({ arrayBuffer });
    const parser = new DOMParser();
    const doc = parser.parseFromString(htmlRes.value || '', 'text/html');
    const lines: string[] = [];
    doc.body.querySelectorAll('h1, h2, h3, h4, h5, h6, p, li, tr').forEach((el) => {
      if (el.tagName.toLowerCase() === 'tr') {
        const cells = Array.from(el.querySelectorAll('th, td'))
          .map((c) => cleanLine(c.textContent || ''))
          .filter(Boolean);
        if (cells.length > 0) lines.push(cells.join(' | '));
      } else {
        const txt = cleanLine(el.textContent || '');
        if (txt) lines.push(txt);
      }
    });
    if (lines.length > 0) return lines.join('\n');
  } catch {
    // Fall back to raw text extraction
  }

  const rawRes = await mammoth.extractRawText({ arrayBuffer });
  return (rawRes.value || '')
    .split(/\r?\n/)
    .map((l: string) => cleanLine(l))
    .filter(Boolean)
    .join('\n');
}

async function extractTextFromPdfBuffer(arrayBuffer: ArrayBuffer): Promise<string> {
  const [pdfjsLib, workerMod] = await Promise.all([
    import('pdfjs-dist/legacy/build/pdf.mjs'),
    import('pdfjs-dist/legacy/build/pdf.worker.min.mjs?url'),
  ]);
  if (pdfjsLib.GlobalWorkerOptions) {
    pdfjsLib.GlobalWorkerOptions.workerSrc = workerMod.default;
  }

  const loadingTask = pdfjsLib.getDocument({ data: new Uint8Array(arrayBuffer) });
  const pdf = await loadingTask.promise;
  const lines: string[] = [];

  for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
    const page = await pdf.getPage(pageNum);
    const textContent = await page.getTextContent();
    const rowBuckets = new Map<number, Array<{ x: number; w: number; str: string }>>();

    for (const item of textContent.items as any[]) {
      if (!item || typeof item.str !== 'string') continue;
      const str = item.str;
      if (!str.trim()) continue;
      const tx = Array.isArray(item.transform) ? item.transform : [1, 0, 0, 1, 0, 0];
      const yBucket = Math.round(Number(tx[5] || 0) / 3) * 3;
      const xPos = Number(tx[4] || 0);
      const width = Number(item.width || 0);
      const bucket = rowBuckets.get(yBucket) || [];
      bucket.push({ x: xPos, w: width, str });
      rowBuckets.set(yBucket, bucket);
    }

    const sortedYs = Array.from(rowBuckets.keys()).sort((a, b) => b - a);
    for (const y of sortedYs) {
      const cells = (rowBuckets.get(y) || []).sort((a, b) => a.x - b.x);
      let line = '';
      let prevEnd = -1;
      for (const cell of cells) {
        if (prevEnd >= 0) {
          const gap = cell.x - prevEnd;
          if (gap > 26) {
            line += ' | ';
          } else if (gap > 2) {
            line += ' ';
          }
        }
        line += cell.str;
        prevEnd = cell.x + Math.max(cell.w, cell.str.length * 3.5);
      }
      const cleaned = cleanLine(line);
      if (cleaned) lines.push(cleaned);
    }
  }

  return lines.join('\n');
}

export async function extractTextFromArrayBuffer(
  arrayBuffer: ArrayBuffer,
  fileName: string
): Promise<string> {
  const lower = (fileName || '').toLowerCase();
  if (lower.endsWith('.docx') || lower.endsWith('.doc')) {
    return extractTextFromDocxBuffer(arrayBuffer);
  }
  if (lower.endsWith('.pdf')) {
    return extractTextFromPdfBuffer(arrayBuffer);
  }
  if (lower.endsWith('.png') || lower.endsWith('.jpg') || lower.endsWith('.jpeg') || lower.endsWith('.webp')) {
    return '';
  }
  if (lower.endsWith('.txt') || lower.endsWith('.md') || lower.endsWith('.csv')) {
    const text = new TextDecoder('utf-8', { fatal: false }).decode(arrayBuffer);
    return text
      .split(/\r?\n/)
      .map((l) => cleanLine(l))
      .filter(Boolean)
      .join('\n');
  }
  throw new Error(
    'Unsupported syllabus format. Please upload a PDF (.pdf), Word (.docx), Text (.txt/.md), or image (.png/.jpg) syllabus.'
  );
}

export function detectSubjectFromText(text: string, knownSubjects: string[]): string | undefined {
  const upper = text.slice(0, 4000).toUpperCase();
  const sorted = [...knownSubjects].sort((a, b) => b.length - a.length);
  for (const subj of sorted) {
    const norm = subj.trim().toUpperCase();
    if (norm.length < 3) continue;
    if (upper.includes(norm)) return subj;
  }
  return undefined;
}

export async function extractTextFromSyllabusFile(
  file: File,
  knownSubjects: string[] = []
): Promise<SyllabusExtractionResult> {
  if (!file) {
    throw new Error('Please select a syllabus file.');
  }
  if (file.size > MAX_SYLLABUS_FILE_BYTES) {
    throw new Error('Syllabus file exceeds the 15 MB limit.');
  }

  const lower = file.name.toLowerCase();
  const isPdf = lower.endsWith('.pdf');
  const isImage =
    lower.endsWith('.png') ||
    lower.endsWith('.jpg') ||
    lower.endsWith('.jpeg') ||
    lower.endsWith('.webp');

  const [arrayBuffer, dataUrl] = await Promise.all([
    file.arrayBuffer(),
    file.size <= 7 * 1024 * 1024 ? fileToDataUrl(file) : Promise.resolve(''),
  ]);

  let text = '';
  try {
    text = await extractTextFromArrayBuffer(arrayBuffer, file.name);
  } catch (err: any) {
    if (!isPdf && !isImage) throw err;
  }

  const needsVisualAiRead = (isPdf || isImage) && text.trim().length < 120;

  if (!text.trim() && !needsVisualAiRead) {
    throw new Error(
      'No readable text could be extracted from this file. Please upload a text-based PDF, Word (.docx), or paste the syllabus text directly.'
    );
  }

  if (needsVisualAiRead && !dataUrl) {
    throw new Error(
      'This scanned PDF/image exceeds 7 MB and contains no embedded text layer. Please upload a smaller PDF/image or a text-based PDF/Word (.docx) syllabus.'
    );
  }

  return {
    text,
    dataUrl,
    fileName: file.name,
    fileSizeLabel: formatFileSize(file.size),
    detectedSubject: detectSubjectFromText(`${file.name}\n${text}`, knownSubjects),
    needsVisualAiRead,
    warning: needsVisualAiRead
      ? isImage
        ? 'Image uploaded: paste syllabus outline text below if no embedded text was detected.'
        : 'Scanned or graphical PDF detected without an embedded text layer: paste the syllabus text below or upload a text-based PDF/Word (.docx) file.'
      : file.size > 7 * 1024 * 1024
      ? 'File is over 7 MB: test building works normally, though saving the file copy to the local library is skipped.'
      : undefined,
  };
}

export async function extractTextFromAttachmentDataUrl(
  dataUrl: string | undefined,
  fileName: string,
  fallbackText: string
): Promise<string> {
  if (!dataUrl || !dataUrl.startsWith('data:')) {
    return fallbackText;
  }
  const buffer = dataUrlToArrayBuffer(dataUrl);
  if (!buffer) return fallbackText;

  try {
    const inferredName =
      fileName ||
      (dataUrl.includes('application/pdf')
        ? 'syllabus.pdf'
        : dataUrl.includes('wordprocessingml')
        ? 'syllabus.docx'
        : 'syllabus.txt');
    const extracted = await extractTextFromArrayBuffer(buffer, inferredName);
    if (extracted.trim().length > 40) {
      return fallbackText
        ? `${fallbackText}\n\n--- EXTRACTED DOCUMENT CONTENT ---\n${extracted}`
        : extracted;
    }
  } catch {
    // Fall back gracefully to metadata/outline text
  }
  return fallbackText;
}

export async function buildPublicationSyllabusText(pub: ZambiaPublicationItem): Promise<string> {
  const parts: string[] = [
    `Title: ${pub.title}`,
    `Subject: ${pub.subject}`,
    `Grades / Levels: ${pub.grade_levels.join(', ')}`,
    pub.official_code ? `Official Code: ${pub.official_code}` : '',
    `Publisher: ${pub.publisher} (${pub.publication_year})`,
    `Description: ${pub.description}`,
  ];

  if (pub.table_of_contents && pub.table_of_contents.length > 0) {
    parts.push('Table of Contents / Syllabus Units:');
    pub.table_of_contents.forEach((u, i) => parts.push(`${i + 1}. ${u}`));
  }
  if (pub.key_competencies_covered && pub.key_competencies_covered.length > 0) {
    parts.push('Key Competencies:');
    pub.key_competencies_covered.forEach((c) => parts.push(`- ${c}`));
  }
  if (pub.sample_extract) {
    parts.push(`Sample Extract (${pub.sample_extract.chapter_or_article}):`);
    parts.push(pub.sample_extract.content);
    if (pub.sample_extract.key_takeaways?.length) {
      parts.push('Key Takeaways:');
      pub.sample_extract.key_takeaways.forEach((t) => parts.push(`- ${t}`));
    }
  }

  const structuredText = parts.filter(Boolean).join('\n');
  return extractTextFromAttachmentDataUrl(
    pub.attachment_data,
    pub.attachment_name || `${pub.title}.pdf`,
    structuredText
  );
}

export async function buildMaterialSyllabusText(mat: LearningMaterial): Promise<string> {
  const parts: string[] = [
    `Title: ${mat.title}`,
    `Subject: ${mat.subject}`,
    mat.class_name ? `Class / Grade: ${mat.class_name}` : '',
    mat.moe_zambia_curriculum_code ? `Curriculum Code: ${mat.moe_zambia_curriculum_code}` : '',
    mat.moe_zambia_textbook_ref ? `Reference: ${mat.moe_zambia_textbook_ref}` : '',
    mat.description ? `Overview / Syllabus Scope:\n${mat.description}` : '',
  ];
  const baseText = parts.filter(Boolean).join('\n');
  return extractTextFromAttachmentDataUrl(
    mat.attachment_data,
    mat.attachment_name || `${mat.title}.pdf`,
    baseText
  );
}

export function interpretSyllabusOffline(params: {
  syllabusText: string;
  syllabusTitle?: string;
  subjectHint?: string;
  gradeHint?: string;
  knownSubjects?: string[];
}): SyllabusInterpretation {
  const { syllabusText, syllabusTitle, subjectHint, gradeHint, knownSubjects = [] } = params;
  const rawLines = syllabusText
    .split(/\r?\n/)
    .map((l) => cleanLine(l))
    .filter((l) => l.length >= 3);

  const detectedSubject =
    detectSubjectFromText(`${syllabusTitle || ''}\n${syllabusText}`, knownSubjects) ||
    subjectHint?.toUpperCase() ||
    'GENERAL';

  const gradeMatch = syllabusText.match(/(?:Grade|Form|Class)\s*(?:\d+(?:\s*[-–to]+\s*\d+)?)/i);
  const detectedGrade = gradeMatch ? gradeMatch[0] : gradeHint || 'Secondary';

  const codeMatch = syllabusText.match(/\b(?:ECZ|CDC|MOE)[-\s]?(?:[A-Z]{2,5}[-\s]?)?\d{3,4}\b/i);
  const curriculumCode = codeMatch ? codeMatch[0].toUpperCase() : undefined;

  const isHeadingLine = (line: string): boolean => {
    if (line.length > 110) return false;
    if (/^(?:unit|topic|chapter|module|section|theme)\s*[\d.:a-z-]+/i.test(line)) return true;
    if (/^\d+(?:\.\d+)?[.)]\s+[A-Z]/.test(line) && !line.endsWith('.')) return true;
    if (/^[A-Z][A-Z0-9\s,&/-]{4,65}$/.test(line) && !line.includes('|')) return true;
    return false;
  };

  const cleanHeading = (line: string): string =>
    line
      .replace(/^(?:unit|topic|chapter|module|section|theme)\s*[\d.:a-z-]*\s*[:.-]?\s*/i, '')
      .replace(/^\d+(?:\.\d+)*[.):-]?\s+/, '')
      .trim();

  const units: SyllabusInterpretedUnit[] = [];
  let currentUnit: SyllabusInterpretedUnit | null = null;

  const ensureUnit = (fallbackTitle: string): SyllabusInterpretedUnit => {
    if (!currentUnit) {
      currentUnit = {
        unit_title: fallbackTitle,
        sub_topics: [],
        learning_outcomes: [],
        core_competencies: [],
        key_terms: [],
        cognitive_focus: 'application',
        suggested_question_count: 4,
      };
      units.push(currentUnit);
    }
    return currentUnit;
  };

  const outcomeVerbRegex =
    /^(?:learners?|pupils?|students?)\s+(?:should|will|must|can)|^(?:define|explain|describe|calculate|identify|analyze|analyse|state|compare|contrast|demonstrate|solve|evaluate|apply|list|illustrate|classify|interpret|derive|construct)\b/i;

  for (const line of rawLines) {
    if (
      /^(?:title|subject|grades?|levels?|publisher|description|author|extracted document|---)\b/i.test(
        line
      )
    ) {
      continue;
    }

    // Handle piped table rows (e.g., CDC syllabus: Topic | Sub-topic | Specific Outcomes | Knowledge/Skills)
    if (line.includes('|')) {
      const cells = line
        .split('|')
        .map((c) => c.trim())
        .filter(Boolean);
      if (
        cells.length >= 2 &&
        !/^(?:topic|sub[-\s]?topic|specific outcomes?|outcomes?|content|knowledge)/i.test(cells[0])
      ) {
        const unitName = cleanHeading(cells[0]);
        if (unitName.length >= 4 && unitName.length <= 90) {
          let existing = units.find((u) => u.unit_title.toLowerCase() === unitName.toLowerCase());
          if (!existing) {
            existing = {
              unit_title: unitName,
              sub_topics: [],
              learning_outcomes: [],
              core_competencies: [],
              key_terms: [],
              cognitive_focus: 'application',
              suggested_question_count: 4,
            };
            units.push(existing);
          }
          currentUnit = existing;
          if (cells[1] && cells[1].length >= 4 && !existing.sub_topics.includes(cells[1])) {
            existing.sub_topics.push(cells[1]);
          }
          if (cells[2] && cells[2].length >= 8) {
            existing.learning_outcomes.push(cells[2].replace(/^[-*•\d.)]+\s*/, ''));
          }
          if (cells[3] && cells[3].length >= 5) {
            existing.core_competencies.push(cells[3]);
          }
          continue;
        }
      }
    }

    if (isHeadingLine(line)) {
      const title = cleanHeading(line);
      if (title.length >= 4 && !units.some((u) => u.unit_title.toLowerCase() === title.toLowerCase())) {
        currentUnit = {
          unit_title: title,
          sub_topics: [],
          learning_outcomes: [],
          core_competencies: [],
          key_terms: [],
          cognitive_focus: 'understanding',
          suggested_question_count: 4,
        };
        units.push(currentUnit);
        continue;
      }
    }

    const stripped = line.replace(/^[-*•]+\s*/, '').trim();
    const targetUnit = ensureUnit(syllabusTitle || `${detectedSubject} Core Syllabus`);

    const defMatch = stripped.match(/^([A-Za-z][A-Za-z0-9\s/()-]{2,42})\s*[:\-–]\s+(.{10,220})$/);
    if (defMatch && !/^(?:note|example|tip|page)/i.test(defMatch[1])) {
      targetUnit.key_terms.push(`${defMatch[1].trim()}: ${defMatch[2].trim()}`);
      if (targetUnit.learning_outcomes.length < 100) {
        targetUnit.learning_outcomes.push(`Define and apply ${defMatch[1].trim()}`);
      }
      continue;
    }

    if (outcomeVerbRegex.test(stripped)) {
      targetUnit.learning_outcomes.push(stripped.replace(/\.$/, ''));
      if (/\b(?:calculate|solve|derive|apply|construct|analyze|evaluate)\b/i.test(stripped)) {
        targetUnit.cognitive_focus = 'application';
      }
    } else if (stripped.length >= 12 && stripped.length <= 160) {
      targetUnit.sub_topics.push(stripped.replace(/\.$/, ''));
    }
  }

  const finalUnits =
    units.length > 0
      ? units.map((u) => ({
          ...u,
          learning_outcomes:
            u.learning_outcomes.length > 0
              ? u.learning_outcomes
              : [`Demonstrate understanding of ${u.unit_title}`],
          core_competencies:
            u.core_competencies.length > 0
              ? u.core_competencies
              : [`Conceptual mastery of ${u.unit_title}`],
        }))
      : [
          {
            unit_title: syllabusTitle || `${detectedSubject} Syllabus Scope`,
            sub_topics: [],
            learning_outcomes: [`Assess core principles of ${syllabusTitle || detectedSubject}`],
            core_competencies: [`Subject mastery in ${detectedSubject}`],
            key_terms: [],
            cognitive_focus: 'understanding' as const,
            suggested_question_count: 5,
          },
        ];

  const totalSuggested = Math.max(
    5,
    finalUnits.reduce((sum, u) => sum + Math.max(2, u.learning_outcomes.length), 0)
  );

  return {
    detected_title: syllabusTitle?.trim() || `${detectedSubject} Curriculum Syllabus`,
    detected_subject: detectedSubject,
    detected_grade_level: detectedGrade,
    curriculum_code: curriculumCode,
    executive_summary: `Interpreted ${finalUnits.length} syllabus unit(s) covering ${finalUnits
      .slice(0, 4)
      .map((u) => u.unit_title)
      .join(', ')}${finalUnits.length > 4 ? ', and more' : ''}. Ready to generate outcome-aligned CBT questions.`,
    units: finalUnits,
    recommended_assessment: {
      suggested_test_title: `${syllabusTitle?.trim() || detectedSubject} (${detectedGrade}) Assessment`,
      suggested_duration_minutes: Math.max(15, totalSuggested * 2),
      recommended_mix: 'mixed',
      recommended_difficulty: curriculumCode?.includes('ECZ') ? 'ecz_exam' : 'standard',
      teaching_notes:
        'Structural reading extracted units, learning outcomes, and key definitions. Review and customize questions as needed.',
    },
    source_label: 'Structural Syllabus Analyzer',
  };
}

export function extractSyllabusTopicsFromText(text: string): string[] {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length >= 6 && l.length <= 140);

  const topics: string[] = [];
  const seen = new Set<string>();

  for (const line of lines) {
    const cleaned = line
      .replace(/^(?:unit|topic|chapter|module|section)\s*[\d.:a-z-]*\s*[:.-]?\s*/i, '')
      .replace(/^\d+(?:\.\d+)*[.):-]?\s+/, '')
      .replace(/^[-*•]+\s+/, '')
      .trim();

    if (cleaned.length < 6 || cleaned.length > 100) continue;
    const isLikelyHeading =
      /^(?:unit|topic|chapter|module|section)\s+\d+/i.test(line) ||
      /^\d+(?:\.\d+)?[.)]\s+[A-Z]/.test(line) ||
      (/^[A-Z][A-Za-z0-9\s,&/-]{5,70}$/.test(cleaned) && !cleaned.endsWith('.'));

    if (isLikelyHeading) {
      const key = cleaned.toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        topics.push(cleaned);
      }
    }
  }

  return topics;
}

export function extractOfflineQuestionsFromSyllabus(params: {
  syllabusText: string;
  syllabusTitle: string;
  subject: string;
  gradeLevel: string;
  focusTopic?: string;
  selectedUnitTitles?: string[];
  interpretation?: SyllabusInterpretation | null;
  questionCount: number;
  questionMix: SyllabusQuestionMix;
}): GeneratedSyllabusTest {
  const {
    syllabusText,
    syllabusTitle,
    subject,
    gradeLevel,
    focusTopic,
    selectedUnitTitles = [],
    interpretation,
    questionCount,
    questionMix,
  } = params;

  const activeInterpretation =
    interpretation ||
    interpretSyllabusOffline({
      syllabusText,
      syllabusTitle,
      subjectHint: subject,
      gradeHint: gradeLevel,
    });

  const targetCount = Math.max(1, Math.round(Number(questionCount) || 10));

  const filteredUnits =
    selectedUnitTitles.length > 0
      ? activeInterpretation.units.filter((u) =>
          selectedUnitTitles.some((t) => t.toLowerCase() === u.unit_title.toLowerCase())
        )
      : focusTopic?.trim()
      ? activeInterpretation.units.filter((u) =>
          u.unit_title.toLowerCase().includes(focusTopic.trim().toLowerCase())
        )
      : activeInterpretation.units;

  const activeUnits = filteredUnits.length > 0 ? filteredUnits : activeInterpretation.units;

  const definitionPairs: Array<{ term: string; def: string; unit: string }> = [];
  const outcomesPool: Array<{ outcome: string; unit: string }> = [];
  const subTopicsPool: Array<{ subTopic: string; unit: string }> = [];
  const competenciesPool: Array<{ comp: string; unit: string }> = [];

  for (const unit of activeUnits) {
    for (const kt of unit.key_terms || []) {
      const parts = kt.split(/\s*[:\-–]\s*/);
      if (parts.length >= 2 && parts[0].trim() && parts.slice(1).join(' ').trim()) {
        definitionPairs.push({
          term: parts[0].trim(),
          def: parts.slice(1).join(': ').trim(),
          unit: unit.unit_title,
        });
      }
    }
    for (const lo of unit.learning_outcomes || []) {
      outcomesPool.push({ outcome: lo, unit: unit.unit_title });
    }
    for (const st of unit.sub_topics || []) {
      subTopicsPool.push({ subTopic: st, unit: unit.unit_title });
    }
    for (const comp of unit.core_competencies || []) {
      competenciesPool.push({ comp, unit: unit.unit_title });
    }
  }

  const questions: OnlineExamQuestion[] = [];
  const now = Date.now();

  const pickQuestionType = (index: number): QuestionType => {
    if (questionMix === 'mcq_only') return 'multiple_choice';
    if (questionMix === 'objective_and_theory') {
      if (index % 4 === 3) return 'short_answer';
      if (index % 5 === 4) return 'true_false';
      return 'multiple_choice';
    }
    if (index % 5 === 4) return 'short_answer';
    if (index % 4 === 3) return 'true_false';
    return 'multiple_choice';
  };

  const mcqTemplates = [
    (unitTitle: string, subj: string, grade: string) =>
      `Which competency is required under "${unitTitle}" in the ${grade} ${subj} syllabus?`,
    (unitTitle: string, subj: string, grade: string) =>
      `According to the ${grade} ${subj} syllabus, what must a learner master in "${unitTitle}"?`,
    (unitTitle: string, subj: string, grade: string) =>
      `When assessed on "${unitTitle}" in ${subj} (${grade}), which objective is tested?`,
    (unitTitle: string, subj: string, grade: string) =>
      `Which syllabus outcome aligns directly with "${unitTitle}" for ${grade} ${subj}?`,
  ];

  const shortAnswerTemplates = [
    (unitTitle: string, loweredOutcome: string, cycle: number) =>
      `[Item ${cycle + 1}] Under "${unitTitle}", ${loweredOutcome}. Show clear step-by-step reasoning.`,
    (unitTitle: string, loweredOutcome: string, cycle: number) =>
      `[Application ${cycle + 1}] Provide a practical classroom or real-world example showing how to ${loweredOutcome} in "${unitTitle}".`,
    (unitTitle: string, loweredOutcome: string, cycle: number) =>
      `[Structured ${cycle + 1}] Explain the key steps required to ${loweredOutcome} as prescribed under "${unitTitle}".`,
  ];

  for (let i = 0; i < targetCount; i++) {
    const qType = pickQuestionType(i);
    const unit = activeUnits[i % activeUnits.length];
    const outcomeEntry = outcomesPool[i % Math.max(1, outcomesPool.length)];
    const defPair = definitionPairs.length > 0 ? definitionPairs[i % definitionPairs.length] : undefined;
    const subTopicEntry = subTopicsPool.length > 0 ? subTopicsPool[i % subTopicsPool.length] : undefined;
    const compEntry = competenciesPool.length > 0 ? competenciesPool[i % competenciesPool.length] : undefined;
    const unitTitle = defPair?.unit || outcomeEntry?.unit || subTopicEntry?.unit || unit.unit_title;
    const outcomeText =
      outcomeEntry?.outcome ||
      (subTopicEntry ? `Explain and apply ${subTopicEntry.subTopic}` : `Demonstrate syllabus mastery of ${unitTitle}`);
    const cycle = Math.floor(i / Math.max(1, outcomesPool.length, definitionPairs.length, activeUnits.length));

    if (qType === 'multiple_choice') {
      if (defPair && definitionPairs.length >= 2 && (i % 2 === 0 || i < definitionPairs.length * 2)) {
        const distractors = definitionPairs
          .filter((p) => p.term !== defPair.term)
          .slice(0, 3)
          .map((p) => p.term);
        while (distractors.length < 3) {
          distractors.push(`Unrelated ${subject} concept ${distractors.length + 1}`);
        }
        const options = [defPair.term, ...distractors];
        const rotateBy = i % 4;
        const rotated = [...options.slice(rotateBy), ...options.slice(0, rotateBy)];
        const stemPrefix = cycle > 0 ? `(${defPair.unit}) ` : '';
        questions.push(
          normalizeQuestionCorrectAnswer({
            question_id: `sq-off-${now}-${i + 1}`,
            question_text: `${stemPrefix}In ${subject} (${gradeLevel}), which term matches the syllabus description: "${defPair.def}"?`,
            question_type: 'multiple_choice',
            points: 2,
            options: rotated,
            correct_answer: defPair.term,
            explanation: `According to ${defPair.unit}, "${defPair.term}" is defined as: ${defPair.def}`,
            syllabus_unit: defPair.unit,
            learning_outcome: `Define and apply ${defPair.term}`,
          })
        );
      } else {
        const cleanedOutcome = outcomeText.charAt(0).toLowerCase() + outcomeText.slice(1);
        const correctOpt = `Demonstrating ability to ${cleanedOutcome}`;
        const distractors = activeUnits
          .filter((u) => u.unit_title !== unitTitle)
          .slice(0, 2)
          .map((u) => `Memorizing unrelated notes outside ${u.unit_title}`);
        while (distractors.length < 3) {
          distractors.push(
            distractors.length === 0
              ? 'Ignoring prescribed syllabus learning outcomes'
              : `Copying definitions without applying ${subject} principles`
          );
        }
        const options = [correctOpt, ...distractors.slice(0, 3)];
        const rotateBy = i % 4;
        const rotated = [...options.slice(rotateBy), ...options.slice(0, rotateBy)];
        const tmpl = mcqTemplates[i % mcqTemplates.length];
        const subHint = subTopicEntry && cycle > 0 ? ` (Focus: ${subTopicEntry.subTopic})` : '';
        questions.push(
          normalizeQuestionCorrectAnswer({
            question_id: `sq-off-${now}-${i + 1}`,
            question_text: `${tmpl(unitTitle, subject, gradeLevel)}${subHint}`,
            question_type: 'multiple_choice',
            points: 2,
            options: rotated,
            correct_answer: correctOpt,
            explanation: `The interpreted syllabus outcome explicitly requires learners to: ${outcomeText}.`,
            syllabus_unit: unitTitle,
            learning_outcome: outcomeText,
          })
        );
      }
    } else if (qType === 'true_false') {
      const lowered = outcomeText.charAt(0).toLowerCase() + outcomeText.slice(1).replace(/\.$/, '');
      const isInverted = i % 2 === 1;
      const statementText = isInverted
        ? `True or False: Under "${unitTitle}", learners are NOT required to ${lowered}.`
        : `True or False: Under "${unitTitle}", learners are expected to ${lowered}.`;
      questions.push({
        question_id: `sq-off-${now}-${i + 1}`,
        question_text: statementText,
        question_type: 'true_false',
        points: 2,
        options: ['True', 'False'],
        correct_answer: isInverted ? 'False' : 'True',
        explanation: `Directly aligned with the interpreted syllabus unit "${unitTitle}" (${outcomeText}).`,
        syllabus_unit: unitTitle,
        learning_outcome: outcomeText,
      });
    } else {
      const lowered = outcomeText.charAt(0).toLowerCase() + outcomeText.slice(1).replace(/\.$/, '');
      const promptBody =
        defPair && i % 2 === 0
          ? `Define "${defPair.term}" and explain one practical application in "${defPair.unit}".`
          : compEntry && cycle > 0
          ? `Apply the competency "${compEntry.comp}" under "${unitTitle}" to ${lowered}.`
          : shortAnswerTemplates[i % shortAnswerTemplates.length](unitTitle, lowered, cycle);
      const modelAns =
        defPair && i % 2 === 0
          ? defPair.def
          : `Accurate response fulfilling the syllabus outcome: ${outcomeText}`;
      questions.push({
        question_id: `sq-off-${now}-${i + 1}`,
        question_text: promptBody,
        question_type: 'short_answer',
        points: 5,
        correct_answer: modelAns,
        auto_mark_short_answer: false,
        explanation: `Teacher grading reference from syllabus: ${modelAns}`,
        syllabus_unit: unitTitle,
        learning_outcome: outcomeText,
      });
    }
  }

  return {
    title:
      selectedUnitTitles.length === 1
        ? `${selectedUnitTitles[0]} (${gradeLevel}) Test`
        : `${focusTopic?.trim() || syllabusTitle || subject} (${gradeLevel}) Syllabus Test`,
    instructions:
      'Answer all questions based on the prescribed syllabus units and learning outcomes. Review each answer carefully before submitting.',
    suggestedDurationMinutes: Math.max(15, questions.length * 2),
    detectedTopics: activeUnits.map((u) => u.unit_title),
    questions,
    sourceLabel: 'Syllabus Structural Extractor (Review & Edit Recommended)',
  };
}
