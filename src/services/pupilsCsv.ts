import { SchoolClass, Student, User } from '../types';
import { dbStore } from './dbStore';
import { buildCsvString, CsvCell, safeFileSlug, triggerCsvDownload } from './resultsSpreadsheetExport';

export const CANONICAL_PUPILS_CSV_HEADERS = [
  'Admission No',
  'First Name',
  'Last Name',
  'Gender',
  'Date of Birth',
  'Section',
  'Class',
  'Guardian Name',
  'Guardian Phone',
  'Email',
  'Phone / Address',
] as const;

export function detectDelimiter(lines: string[]): ',' | '\t' | ';' {
  const sample = lines[0] || '';
  if (sample.includes('\t')) return '\t';
  if (sample.includes(';') && !sample.includes(',')) return ';';
  return ',';
}

/**
 * Quote-aware RFC-4180 delimited row parser supporting comma, tab, or semicolon.
 */
export function parseDelimitedLine(line: string, delimiter: ',' | '\t' | ';' = ','): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === delimiter && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result.map((cell) => {
    const cleaned = cell.trim();
    // Strip formula-injection leading apostrophe if re-importing an exported CSV
    if (/^'[=+\-@\t\r]/.test(cleaned)) {
      return cleaned.slice(1);
    }
    return cleaned;
  });
}

export function normalizeCsvHeader(raw: string): string {
  return String(raw || '')
    .replace(/^\uFEFF/, '')
    .toUpperCase()
    .replace(/\(.*?\)/g, '')
    .replace(/[^A-Z0-9]+/g, ' ')
    .trim();
}

export function formatClassLabelForCsv(cls: SchoolClass | undefined | null): string {
  if (!cls) return '';
  return cls.section ? `${cls.class_name} (${cls.section})` : cls.class_name;
}

function normalizeClassToken(raw: string): string {
  return String(raw || '')
    .toUpperCase()
    .replace(/[()\[\]·\-_]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function doesRowClassMatchTarget(rawClassCell: string, targetClass: SchoolClass | undefined): boolean {
  if (!rawClassCell.trim() || !targetClass) return true;
  const normRow = normalizeClassToken(rawClassCell);
  const fullWithParen = normalizeClassToken(`${targetClass.class_name} (${targetClass.section || ''})`);
  const fullPlain = normalizeClassToken(`${targetClass.class_name} ${targetClass.section || ''}`);
  const nameOnly = normalizeClassToken(targetClass.class_name);
  return normRow === fullWithParen || normRow === fullPlain || normRow === nameOnly;
}

export function buildCanonicalPupilsCsvRows(params: {
  students: Student[];
  classes: SchoolClass[];
  users?: User[];
}): CsvCell[][] {
  const { students, classes, users = [] } = params;
  const classMap = new Map<number, SchoolClass>();
  classes.forEach((c) => classMap.set(c.class_id, c));
  const userMap = new Map<number, User>();
  users.forEach((u) => userMap.set(u.id, u));

  const sorted = [...students].sort((a, b) => {
    const clsA = a.class_id ? formatClassLabelForCsv(classMap.get(a.class_id)) : a.class_name || '';
    const clsB = b.class_id ? formatClassLabelForCsv(classMap.get(b.class_id)) : b.class_name || '';
    const cmp = clsA.localeCompare(clsB);
    if (cmp !== 0) return cmp;
    return `${a.last_name || ''} ${a.first_name || ''}`.localeCompare(
      `${b.last_name || ''} ${b.first_name || ''}`
    );
  });

  const rows: CsvCell[][] = sorted.map((s) => {
    const cls = s.class_id ? classMap.get(s.class_id) : undefined;
    const division = cls ? dbStore.getClassDivision(cls) : dbStore.getClassDivision(s.class_id);
    const classLabel = cls
      ? formatClassLabelForCsv(cls)
      : [s.class_name, s.section ? `(${s.section})` : ''].filter(Boolean).join(' ');
    const email = s.email || userMap.get(s.user_id)?.email || '';
    return [
      s.admission_no || '',
      s.first_name || '',
      s.last_name || '',
      s.gender || 'Male',
      s.dob || '',
      division,
      classLabel,
      s.parent_name || '',
      dbStore.extractGuardianPhone(s) || '',
      email,
      s.address || '',
    ];
  });

  return [[...CANONICAL_PUPILS_CSV_HEADERS], ...rows];
}

export function exportPupilsCsv(params: {
  students: Student[];
  classes: SchoolClass[];
  users?: User[];
  classLabel: string;
}): { filename: string; rowCount: number } {
  const rows = buildCanonicalPupilsCsvRows(params);
  const filename = `Pupils_Directory_${safeFileSlug(params.classLabel)}.csv`;
  triggerCsvDownload(filename, rows);
  return { filename, rowCount: Math.max(0, rows.length - 1) };
}

export function generateCanonicalPupilsCsvTemplate(targetClass?: SchoolClass): string {
  const sectionLabel = targetClass ? dbStore.getClassDivision(targetClass) : 'SECONDARY';
  const classLabel = targetClass ? formatClassLabelForCsv(targetClass) : 'FORM 2 (Green)';
  const rows: CsvCell[][] = [
    [...CANONICAL_PUPILS_CSV_HEADERS],
    [
      'STU-2026-0201',
      'Mutale',
      'Mwamba',
      'Male',
      '2010-03-12',
      sectionLabel,
      classLabel,
      'Joseph Mwamba',
      '+260971234567',
      'mutale.mwamba@student.edu',
      'Downtown',
    ],
    [
      'STU-2026-0202',
      'Thandiwe',
      'Tembo',
      'Female',
      '2010-07-24',
      sectionLabel,
      classLabel,
      'Tembo Grace',
      '+260962345678',
      'thandiwe.tembo@student.edu',
      'North Wing',
    ],
    [
      'STU-2026-0203',
      'Mulenga',
      'Phiri',
      'Male',
      '2009-11-05',
      sectionLabel,
      classLabel,
      'Phiri Kenneth',
      '+260953456789',
      'mulenga.phiri@student.edu',
      'West Campus',
    ],
  ];
  return buildCsvString(rows);
}

export interface ParsedPupilCsvRow {
  first_name: string;
  last_name: string;
  admission_no: string;
  gender: 'Male' | 'Female' | 'Other';
  dob: string;
  class_id: number;
  class_name: string;
  section_name?: string;
  parent_name?: string;
  parent_phone?: string;
  email?: string;
  address?: string;
  isValid: boolean;
  message: string;
}

export function parsePupilsCsvImport(params: {
  rawText: string;
  targetClassId: number;
  classes: SchoolClass[];
  strictClassIsolation?: boolean;
}): ParsedPupilCsvRow[] {
  const { rawText, targetClassId, classes, strictClassIsolation = true } = params;
  const cleanedRaw = rawText.replace(/^\uFEFF/, '');
  const lines = cleanedRaw
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length === 0) return [];

  const delimiter = detectDelimiter(lines);
  const targetClassObj = classes.find((c) => c.class_id === targetClassId) || classes[0];
  const targetClassLabel = formatClassLabelForCsv(targetClassObj) || `Class #${targetClassId}`;
  const targetSectionLabel = targetClassObj ? dbStore.getClassDivision(targetClassObj) : '';

  const firstParts = parseDelimitedLine(lines[0], delimiter);
  const normHeaders = firstParts.map(normalizeCsvHeader);

  const hasHeader = normHeaders.some(
    (h) =>
      h.includes('FIRST NAME') ||
      h.includes('ADMISSION') ||
      h === 'GENDER' ||
      h.includes('STUDENT') ||
      h.includes('PUPIL') ||
      h === 'CLASS' ||
      h === 'LAST NAME'
  );

  const dataLines = hasHeader ? lines.slice(1) : lines;

  // Header-aware index resolution matching Canonical Pupils Export 1:1
  let admIdx = -1;
  let firstIdx = -1;
  let lastIdx = -1;
  let fullNameIdx = -1;
  let genderIdx = -1;
  let dobIdx = -1;
  let sectionIdx = -1;
  let classIdx = -1;
  let guardianIdx = -1;
  let guardianPhoneIdx = -1;
  let emailIdx = -1;
  let addressIdx = -1;

  if (hasHeader) {
    normHeaders.forEach((h, i) => {
      if (admIdx === -1 && (h.includes('ADMISSION') || h === 'ADM NO' || h === 'ADM')) admIdx = i;
      else if (firstIdx === -1 && (h === 'FIRST NAME' || h === 'FIRST')) firstIdx = i;
      else if (lastIdx === -1 && (h === 'LAST NAME' || h === 'SURNAME' || h === 'LAST')) lastIdx = i;
      else if (
        fullNameIdx === -1 &&
        (h === 'STUDENT FULL NAME' || h === 'PUPIL FULL NAME' || h === 'STUDENT NAME' || h === 'PUPIL NAME' || h === 'FULL NAME' || h === 'NAME')
      ) {
        fullNameIdx = i;
      } else if (genderIdx === -1 && (h === 'GENDER' || h === 'SEX')) genderIdx = i;
      else if (dobIdx === -1 && (h.includes('BIRTH') || h === 'DOB')) dobIdx = i;
      else if (sectionIdx === -1 && (h === 'SECTION' || h === 'DIVISION')) sectionIdx = i;
      else if (classIdx === -1 && (h === 'CLASS' || h === 'GRADE')) classIdx = i;
      else if (
        guardianPhoneIdx === -1 &&
        (h.includes('GUARDIAN PHONE') ||
          h.includes('PARENT PHONE') ||
          h === 'PHONE' ||
          h === 'MOBILE' ||
          h === 'TEL' ||
          h === 'TELEPHONE' ||
          h === 'SMS PHONE')
      ) {
        guardianPhoneIdx = i;
      } else if (guardianIdx === -1 && (h.includes('GUARDIAN') || h.includes('PARENT'))) guardianIdx = i;
      else if (emailIdx === -1 && h.includes('EMAIL')) emailIdx = i;
      else if (addressIdx === -1 && (h.includes('ADDRESS') || h.includes('PHONE'))) addressIdx = i;
    });
  }

  return dataLines.map((line, idx) => {
    const hasDelimiter = line.includes(',') || line.includes('\t') || line.includes(';');
    const parts = hasDelimiter ? parseDelimitedLine(line, delimiter) : [line];

    let firstName = '';
    let lastName = '';
    let genderRaw = '';
    let admGiven = '';
    let dob = '';
    let rowSection = targetSectionLabel;
    let rowClassRaw = '';
    let guardian = '';
    let guardianPhone = '';
    let email = '';
    let address = '';

    if (hasHeader && (firstIdx !== -1 || fullNameIdx !== -1 || admIdx !== -1)) {
      admGiven = admIdx !== -1 ? parts[admIdx] || '' : '';
      firstName = firstIdx !== -1 ? parts[firstIdx] || '' : '';
      lastName = lastIdx !== -1 ? parts[lastIdx] || '' : '';
      if (!firstName && fullNameIdx !== -1 && parts[fullNameIdx]) {
        const split = parts[fullNameIdx].trim().split(/\s+/);
        firstName = split[0] || '';
        lastName = split.slice(1).join(' ');
      }
      genderRaw = genderIdx !== -1 ? parts[genderIdx] || '' : '';
      dob = dobIdx !== -1 ? parts[dobIdx] || '' : '';
      rowSection = sectionIdx !== -1 && parts[sectionIdx] ? parts[sectionIdx] : targetSectionLabel;
      rowClassRaw = classIdx !== -1 ? parts[classIdx] || '' : '';
      guardian = guardianIdx !== -1 ? parts[guardianIdx] || '' : '';
      guardianPhone = guardianPhoneIdx !== -1 ? parts[guardianPhoneIdx] || '' : '';
      email = emailIdx !== -1 ? parts[emailIdx] || '' : '';
      address = addressIdx !== -1 ? parts[addressIdx] || '' : '';
    } else if (!hasDelimiter) {
      // Shorthand line like "Mutale Mwamba"
      const split = line.trim().split(/\s+/);
      firstName = split[0] || '';
      lastName = split.slice(1).join(' ') || 'Pupil';
    } else if (normHeaders.length >= 11 || firstParts.length >= 11) {
      // Positional fallback matching 11-column CANONICAL_PUPILS_CSV_HEADERS
      admGiven = parts[0] || '';
      firstName = parts[1] || '';
      lastName = parts[2] || '';
      genderRaw = parts[3] || '';
      dob = parts[4] || '';
      rowSection = parts[5] || targetSectionLabel;
      rowClassRaw = parts[6] || '';
      guardian = parts[7] || '';
      guardianPhone = parts[8] || '';
      email = parts[9] || '';
      address = parts[10] || '';
    } else if (normHeaders.length === 10 || firstParts.length === 10) {
      // Legacy 10-column positional fallback
      admGiven = parts[0] || '';
      firstName = parts[1] || '';
      lastName = parts[2] || '';
      genderRaw = parts[3] || '';
      dob = parts[4] || '';
      rowSection = parts[5] || targetSectionLabel;
      rowClassRaw = parts[6] || '';
      guardian = parts[7] || '';
      email = parts[8] || '';
      address = parts[9] || '';
    } else {
      // Legacy headerless fallback: First, Last, Gender, AdmNo, DOB, Guardian, Address
      firstName = parts[0] || '';
      lastName = parts[1] || '';
      genderRaw = parts[2] || '';
      admGiven = parts[3] || '';
      dob = parts[4] || '';
      guardian = parts[5] || '';
      address = parts[6] || '';
    }

    if (!guardianPhone.trim()) {
      const telMatch = `${guardian} ${address}`.match(/(?:\+?\d[\d\s-]{6,15}\d)/);
      if (telMatch) guardianPhone = telMatch[0].replace(/\s+/g, ' ').trim();
    }

    if (!lastName && firstName.includes(' ')) {
      const split = firstName.trim().split(/\s+/);
      firstName = split[0] || '';
      lastName = split.slice(1).join(' ');
    }
    if (!lastName) lastName = 'Pupil';

    const gLower = genderRaw.trim().toLowerCase();
    const gender: 'Male' | 'Female' | 'Other' =
      gLower.startsWith('f') ? 'Female' : gLower.startsWith('m') ? 'Male' : idx % 2 === 0 ? 'Male' : 'Female';

    const generatedAdm =
      admGiven.trim() || dbStore.generateAdmissionNumber(undefined, idx, targetClassObj?.campus_id);
    const cleanDob = dob.trim() || '2010-06-15';
    const cleanEmail =
      email.trim() ||
      `${firstName.toLowerCase().replace(/[^a-z0-9]/g, '') || 'pupil'}.${lastName.toLowerCase().replace(/[^a-z0-9]/g, '') || 'student'}@student.edu`;

    const classMatchesTarget = doesRowClassMatchTarget(rowClassRaw, targetClassObj);
    const normalizeSectionToken = (val: string) => {
      const upper = val.trim().toUpperCase();
      if (upper.includes('ECE') || upper.includes('EARLY') || upper.includes('PRE')) return 'ECE';
      if (upper.includes('PRIM')) return 'PRIMARY';
      if (upper.includes('SEC') || upper.includes('HIGH') || upper.includes('FORM')) return 'SECONDARY';
      return upper;
    };
    const explicitSection = sectionIdx !== -1 ? (parts[sectionIdx] || '').trim() : '';
    const sectionMatchesTarget =
      !explicitSection ||
      !targetSectionLabel ||
      normalizeSectionToken(explicitSection) === normalizeSectionToken(targetSectionLabel);

    let isValid = Boolean(firstName.trim());
    let message = isValid ? 'Ready to enroll' : 'Missing pupil name';

    if (isValid && strictClassIsolation && explicitSection && !sectionMatchesTarget) {
      isValid = false;
      message = `Section mismatch ("${explicitSection}" vs ${targetSectionLabel}) — blocked to keep sections partitioned`;
    } else if (isValid && strictClassIsolation && rowClassRaw.trim() && !classMatchesTarget) {
      isValid = false;
      message = `Class mismatch ("${rowClassRaw}" vs ${targetClassLabel}) — blocked to avoid mixing classes`;
    }

    return {
      first_name: firstName.trim(),
      last_name: lastName.trim(),
      admission_no: generatedAdm,
      gender,
      dob: cleanDob,
      class_id: targetClassObj?.class_id || targetClassId,
      class_name: targetClassLabel,
      section_name: rowSection,
      parent_name: guardian.trim() || undefined,
      parent_phone: guardianPhone.trim() || undefined,
      email: cleanEmail,
      address: address.trim() || undefined,
      isValid,
      message,
    };
  });
}
