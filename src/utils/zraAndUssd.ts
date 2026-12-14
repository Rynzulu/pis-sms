import type {
  AttendanceRecord,
  Exam,
  ExamMark,
  FeeRecord,
  Student,
} from '../types';

export type ZraTaxCategory = 'exempt' | 'standard_vat' | 'zero_rated';

export interface ZraTaxLineInput {
  amount_zmw: number;
  tax_category?: ZraTaxCategory;
}

export interface ZraTaxBreakdown {
  subtotal_zmw: number;
  vat_amount_zmw: number;
  total_zmw: number;
  tax_summary: Array<{
    tax_category: ZraTaxCategory;
    taxable_zmw: number;
    vat_zmw: number;
  }>;
}

const STANDARD_ZRA_VAT_RATE = 0.16;

/**
 * Computes ZRA Smart Invoice (VSDC) tax breakdown assuming line amounts are VAT-inclusive
 * for `standard_vat` (16% Zambia VAT -> 16/116 fraction) and 0% for `exempt` / `zero_rated`.
 */
export function computeZraTaxBreakdown(lines: ZraTaxLineInput[]): ZraTaxBreakdown {
  const buckets: Record<ZraTaxCategory, { taxable_zmw: number; vat_zmw: number }> = {
    exempt: { taxable_zmw: 0, vat_zmw: 0 },
    standard_vat: { taxable_zmw: 0, vat_zmw: 0 },
    zero_rated: { taxable_zmw: 0, vat_zmw: 0 },
  };

  let total = 0;
  let vatTotal = 0;

  for (const line of lines) {
    const gross = Math.max(0, Number(line?.amount_zmw) || 0);
    if (gross <= 0) continue;
    const cat: ZraTaxCategory =
      line.tax_category === 'standard_vat' || line.tax_category === 'zero_rated'
        ? line.tax_category
        : 'exempt';

    let vat = 0;
    let net = gross;
    if (cat === 'standard_vat') {
      vat = Number(((gross * STANDARD_ZRA_VAT_RATE) / (1 + STANDARD_ZRA_VAT_RATE)).toFixed(2));
      net = Number((gross - vat).toFixed(2));
    }
    buckets[cat].taxable_zmw = Number((buckets[cat].taxable_zmw + net).toFixed(2));
    buckets[cat].vat_zmw = Number((buckets[cat].vat_zmw + vat).toFixed(2));
    total = Number((total + gross).toFixed(2));
    vatTotal = Number((vatTotal + vat).toFixed(2));
  }

  const tax_summary = (Object.entries(buckets) as Array<[ZraTaxCategory, { taxable_zmw: number; vat_zmw: number }]>)
    .filter(([, v]) => v.taxable_zmw > 0 || v.vat_zmw > 0)
    .map(([tax_category, v]) => ({
      tax_category,
      taxable_zmw: v.taxable_zmw,
      vat_zmw: v.vat_zmw,
    }));

  if (tax_summary.length === 0) {
    tax_summary.push({ tax_category: 'exempt', taxable_zmw: 0, vat_zmw: 0 });
  }

  return {
    subtotal_zmw: Number((total - vatTotal).toFixed(2)),
    vat_amount_zmw: vatTotal,
    total_zmw: total,
    tax_summary,
  };
}

export function normalizePhoneDigits(raw?: string): string {
  const digits = String(raw || '').replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('260') && digits.length >= 12) return `0${digits.slice(3)}`;
  if (digits.length === 9 && (digits.startsWith('9') || digits.startsWith('7'))) return `0${digits}`;
  return digits;
}

export function matchStudentByIdentifier(
  students: Student[],
  rawIdentifier: string
): Student | null {
  const cleaned = String(rawIdentifier || '').trim();
  if (!cleaned) return null;

  // Support QR card strings like "RYN-STU:ADM-2026-001|..." or plain admission/RFID
  let candidate = cleaned;
  if (candidate.toUpperCase().startsWith('RYN-STU:')) {
    candidate = candidate.slice(8).split('|')[0].trim();
  }
  const upper = candidate.toUpperCase();

  const byRfid = students.find(
    (s) => s.rfid_card_uid && String(s.rfid_card_uid).trim().toUpperCase() === upper
  );
  if (byRfid) return byRfid;

  const byAdm = students.find(
    (s) => String(s.admission_no || '').trim().toUpperCase() === upper
  );
  if (byAdm) return byAdm;

  return null;
}

export interface UssdMenuContext {
  schoolName: string;
  currencySymbol?: string;
  students: Student[];
  fees: FeeRecord[];
  exams?: Exam[];
  examMarks?: ExamMark[];
  attendance?: AttendanceRecord[];
}

export function processUssdParentMenu(
  params: {
    phoneNumber: string;
    text: string;
  },
  ctx: UssdMenuContext
): { responseText: string; matchedAdmissionNo?: string } {
  const sym = ctx.currencySymbol || 'K';
  const school = ctx.schoolName || 'RYN School';
  const parts = String(params.text || '')
    .split('*')
    .map((p) => p.trim())
    .filter((p, idx, arr) => !(p === '' && idx === 0 && arr.length === 1));

  const callerDigits = normalizePhoneDigits(params.phoneNumber);
  const phoneMatches = callerDigits
    ? (ctx.students || []).filter(
        (s) =>
          normalizePhoneDigits(s.parent_phone) === callerDigits ||
          normalizePhoneDigits(s.co_guardian_phone) === callerDigits
      )
    : [];

  if (parts.length === 0 || !parts[0]) {
    const header = phoneMatches.length
      ? `${school} Parent Portal (${phoneMatches[0].first_name} ${phoneMatches[0].last_name})`
      : `${school} Parent USSD`;
    return {
      responseText: `CON ${header}\n1. Check Fee Balance\n2. Latest Exam Results\n3. Attendance Summary`,
    };
  }

  const choice = parts[0];
  if (!['1', '2', '3'].includes(choice)) {
    return { responseText: 'END Invalid option. Dial again and choose 1, 2, or 3.' };
  }

  // Resolve target pupil either from registered guardian phone or step-2 admission number
  let targetStudent: Student | undefined = phoneMatches[0];
  if (!targetStudent && parts.length === 1) {
    return {
      responseText: 'CON Enter pupil Admission Number (e.g. ADM-2026-001):',
    };
  }

  if (parts.length >= 2 && parts[1]) {
    const admLookup = matchStudentByIdentifier(ctx.students || [], parts[1]);
    if (admLookup) {
      targetStudent = admLookup;
    } else if (!targetStudent) {
      return {
        responseText: `END No pupil found for Admission No "${parts[1]}". Please contact the school bursar.`,
      };
    }
  }

  if (!targetStudent) {
    return {
      responseText: 'END Guardian phone not linked. Please provide a valid Admission Number.',
    };
  }

  const sid = Number(targetStudent.student_id);
  const fullName = `${targetStudent.first_name} ${targetStudent.last_name}`.trim();

  if (choice === '1') {
    const stFees = (ctx.fees || []).filter((f) => Number(f.student_id) === sid);
    const totalBilled = stFees.reduce((s, f) => s + (Number(f.total_amount) || 0), 0);
    const totalPaid = stFees.reduce((s, f) => s + (Number(f.paid_amount) || 0), 0);
    const balance = Math.max(0, Number((totalBilled - totalPaid).toFixed(2)));
    return {
      matchedAdmissionNo: targetStudent.admission_no,
      responseText:
        `END Fee Summary: ${fullName} (${targetStudent.admission_no})\n` +
        `Billed: ${sym}${totalBilled.toLocaleString()}\n` +
        `Paid: ${sym}${totalPaid.toLocaleString()}\n` +
        `Balance Due: ${sym}${balance.toLocaleString()}`,
    };
  }

  if (choice === '2') {
    const marks = (ctx.examMarks || []).filter((m) => Number(m.student_id) === sid);
    if (marks.length === 0) {
      return {
        matchedAdmissionNo: targetStudent.admission_no,
        responseText: `END No published exam marks found yet for ${fullName} (${targetStudent.admission_no}).`,
      };
    }
    const examsById = new Map((ctx.exams || []).map((e) => [Number(e.exam_id), e]));
    const topLines = marks.slice(0, 4).map((m) => {
      const ex = examsById.get(Number(m.exam_id));
      const label = ex?.subject || `Exam #${m.exam_id}`;
      return `${label}: ${m.marks_obtained}/${ex?.total_marks || 100}`;
    });
    return {
      matchedAdmissionNo: targetStudent.admission_no,
      responseText: `END Results for ${fullName} (${targetStudent.admission_no}):\n${topLines.join('\n')}`,
    };
  }

  // choice === '3' Attendance Summary
  const records = (ctx.attendance || []).filter((a) => Number(a.student_id) === sid);
  const present = records.filter((a) => a.status === 'present').length;
  const late = records.filter((a) => a.status === 'late').length;
  const absent = records.filter((a) => a.status === 'absent').length;
  const latest = records[records.length - 1];
  return {
    matchedAdmissionNo: targetStudent.admission_no,
    responseText:
      `END Attendance: ${fullName} (${targetStudent.admission_no})\n` +
      `Present: ${present} | Late: ${late} | Absent: ${absent}\n` +
      (latest ? `Last Marked (${latest.date}): ${latest.status.toUpperCase()}` : 'No attendance logged yet.'),
  };
}
