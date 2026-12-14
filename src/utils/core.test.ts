import test from 'node:test';
import assert from 'node:assert/strict';
import bcrypt from 'bcryptjs';

import {
  hashPasswordScrypt,
  verifyPasswordCrossCompatible,
  isScryptHash,
  isPhpBcryptHash,
} from './passwordHash';
import {
  resolveEffectiveCampusId,
  filterRecordsByCampus,
  enforceCampusPayloadStamp,
  filterRecordsStrictlyByTenant,
  filterIncomingPayloadByTenant,
  assertTenantAccess,
} from './campusScope';
import { dbStore } from '../services/dbStore';
import {
  mergeCollectionByKey,
  mergeStateCollectionsRecordLevel,
  enqueueMutationDeduped,
  type OfflineMutation,
} from './syncMerge';
import {
  stripExamAnswersForStudent,
  gradeCbtSubmissionServerSide,
  isExamSubmissionWithinWindow,
} from './cbtServerGrading';
import {
  computeAdjustedFeeAmount,
  evaluateInstallmentSchedule,
  parseBankStatementCsv,
  reconcileBankStatementLines,
  computeDoubleEntryLedger,
} from './financeLedger';
import {
  detectTimetableConflicts,
  autoScheduleClassConflictFree,
} from './timetableSolver';
import {
  convertPercentTo150,
  convert150ToPercent,
  getEczGradeDescriptor,
} from '../services/marksCriteria';
import {
  resolveApplicantGradeBand,
  getFullEntranceExamPaper,
  stripEntranceExamPaper,
  validateCompulsoryExamAnswers,
  gradeEntranceExamSubmission,
} from './entranceExam';
import {
  computeZraTaxBreakdown,
  matchStudentByIdentifier,
  normalizePhoneDigits,
  processUssdParentMenu,
} from './zraAndUssd';

test('passwordHash: verifies Node scrypt hashes and PHP $2y$ bcrypt hashes cleanly', () => {
  const scrypt = hashPasswordScrypt('MyStrongPass#2026');
  assert.equal(isScryptHash(scrypt), true);
  assert.deepEqual(verifyPasswordCrossCompatible('MyStrongPass#2026', scrypt), {
    valid: true,
    needsUpgradeToScrypt: false,
  });
  assert.equal(verifyPasswordCrossCompatible('WrongPass', scrypt).valid, false);

  // Simulate PHP password_hash(..., PASSWORD_BCRYPT) which emits $2y$
  const standardBcrypt = bcrypt.hashSync('ZambiaBursar!99', 6);
  const php2yHash = '$2y$' + standardBcrypt.slice(4);
  assert.equal(isPhpBcryptHash(php2yHash), true);
  assert.deepEqual(verifyPasswordCrossCompatible('ZambiaBursar!99', php2yHash), {
    valid: true,
    needsUpgradeToScrypt: true,
  });
  assert.equal(verifyPasswordCrossCompatible('bad-pass', php2yHash).valid, false);
});

test('campusScope: pins non-superadmin staff to assigned campus and allows superadmin override', () => {
  const campusAdmin = { role: 'admin', campus_id: 'campus_pri', privileges: { can_manage_all_schools: false } };
  const superAdmin = { role: 'superadmin', campus_id: 'campus_main', privileges: { can_manage_all_schools: true } };

  assert.equal(resolveEffectiveCampusId(campusAdmin, 'campus_sec'), 'campus_pri');
  assert.equal(resolveEffectiveCampusId(superAdmin, 'campus_sec'), 'campus_sec');
  assert.equal(resolveEffectiveCampusId(superAdmin, ''), 'ALL');

  const records = [
    { id: 1, campus_id: 'campus_pri', name: 'A' },
    { id: 2, campus_id: 'campus_sec', name: 'B' },
    { id: 3, name: 'Shared' },
    { id: 4, campus_id: 'all', name: 'AllCampuses' },
  ];

  const scoped = filterRecordsByCampus(records, resolveEffectiveCampusId(campusAdmin, 'campus_sec'));
  assert.deepEqual(scoped.map((r) => r.id), [1, 3, 4]);

  const stamped = enforceCampusPayloadStamp(records, 'campus_pri');
  assert.equal(stamped[1].campus_id, 'campus_pri');
  assert.equal(stamped[2].campus_id, 'campus_pri');
});

test('syncMerge: preserves newer concurrent edits and tombstones instead of last-write-wins overwrite', () => {
  const serverMarks: Array<{
    mark_id: number;
    student_id: number;
    subject: string;
    term: string;
    total: number;
    updated_at: string;
    _deleted?: boolean;
  }> = [
    { mark_id: 1, student_id: 10, subject: 'MATH', term: 'T1', total: 82, updated_at: '2026-05-01T10:05:00.000Z' },
    { mark_id: 2, student_id: 11, subject: 'ENG', term: 'T1', total: 70, updated_at: '2026-05-01T10:00:00.000Z' },
  ];
  const staleClientMarks = [
    { mark_id: 1, student_id: 10, subject: 'MATH', term: 'T1', total: 60, updated_at: '2026-05-01T09:50:00.000Z' },
    { mark_id: 3, student_id: 12, subject: 'SCI', term: 'T1', total: 91, updated_at: '2026-05-01T10:06:00.000Z' },
    { mark_id: 2, student_id: 11, subject: 'ENG', term: 'T1', total: 70, _deleted: true, updated_at: '2026-05-01T10:07:00.000Z' },
  ];

  const merged = mergeCollectionByKey(serverMarks, staleClientMarks, (m) => String(m.mark_id));
  const mark1 = merged.find((m) => m.mark_id === 1);
  const mark2 = merged.find((m) => m.mark_id === 2);
  const mark3 = merged.find((m) => m.mark_id === 3);

  assert.equal(mark1?.total, 82, 'Newer server score must not be overwritten by older client snapshot');
  assert.equal(mark2?._deleted, true, 'Newer tombstone deletion must win');
  assert.equal(mark3?.total, 91, 'New client record must be added');

  const mergedState = mergeStateCollectionsRecordLevel(
    { marks: serverMarks, notices: [{ notice_id: 'n1', title: 'Old' }] },
    { marks: staleClientMarks }
  );
  assert.equal(mergedState.notices.length, 1);
  assert.equal(mergedState.marks.length, 3);

  let queue: OfflineMutation[] = [];
  queue = enqueueMutationDeduped(queue, {
    entity_type: 'marks',
    action: 'upsert',
    record_id: '101',
    payload: { score: 50 },
    timestamp: '2026-05-01T10:00:00Z',
  });
  queue = enqueueMutationDeduped(queue, {
    entity_type: 'marks',
    action: 'upsert',
    record_id: '101',
    payload: { score: 75 },
    timestamp: '2026-05-01T10:01:00Z',
  });
  assert.equal(queue.length, 1);
  assert.equal(queue[0].payload.score, 75);
});

test('cbtServerGrading: strips answers for student pull, grades objective items server-side, enforces timer', () => {
  const rawExam = {
    exam_id: 'cbt_1',
    title: 'Civics Midterm',
    duration_minutes: 30,
    questions: [
      {
        question_id: 'q1',
        question_type: 'mcq',
        prompt: 'Capital of Zambia?',
        options: ['Lusaka', 'Ndola'],
        correct_answer: 'Lusaka',
        explanation: 'Lusaka has been the capital since 1935.',
        marks: 5,
      },
      {
        question_id: 'q2',
        question_type: 'short_answer',
        prompt: 'Independence year?',
        correct_answer: '1964',
        marks: 5,
      },
      {
        question_id: 'q3',
        question_type: 'essay',
        prompt: 'Describe civic duty.',
        marks: 10,
      },
    ],
  };

  const stripped = stripExamAnswersForStudent([rawExam]);
  assert.equal('correct_answer' in stripped[0].questions[0], false);
  assert.equal('explanation' in stripped[0].questions[0], false);

  const graded = gradeCbtSubmissionServerSide(rawExam, [
    { question_id: 'q1', answer_text: ' lusaka ' },
    { question_id: 'q2', answer_text: '1964' },
    { question_id: 'q3', answer_text: 'Citizens vote and uphold law.' },
  ]);

  assert.equal(graded.total_possible, 20);
  assert.equal(graded.auto_graded_score, 10);
  assert.equal(graded.grading_status, 'awaiting_teacher_review');
  assert.equal(graded.graded_answers[0].is_correct, true);

  const onTime = isExamSubmissionWithinWindow('2026-05-01T08:00:00Z', 30, '2026-05-01T08:29:00Z');
  const expired = isExamSubmissionWithinWindow('2026-05-01T08:00:00Z', 30, '2026-05-01T08:35:00Z', 30);
  assert.equal(onTime.allowed, true);
  assert.equal(expired.allowed, false);
});

test('financeLedger: applies waivers/installments, reconciles bank CSV, balances double-entry GL', () => {
  const adjusted = computeAdjustedFeeAmount(
    5000,
    [
      { adjustment_id: 'a1', student_id: 1, fee_id: 10, kind: 'scholarship', title: 'Merit 20%', amount: 1000 },
      { adjustment_id: 'a2', student_id: 1, fee_id: 10, kind: 'opening_balance', title: 'Prior Arrears', amount: 400 },
      { adjustment_id: 'a3', student_id: 1, fee_id: 10, kind: 'waiver', title: 'Voided', amount: 500, is_voided: true },
    ],
    1,
    10
  );
  assert.equal(adjusted.netAmount, 4400);

  const schedule = evaluateInstallmentSchedule(
    [
      { installment_no: 1, due_date: '2026-01-15', amount: 2000 },
      { installment_no: 2, due_date: '2026-03-15', amount: 2000 },
      { installment_no: 3, due_date: '2026-09-15', amount: 1000 },
    ],
    2500,
    '2026-05-01'
  );
  assert.equal(schedule[0].status, 'paid');
  assert.equal(schedule[1].status, 'partial');
  assert.equal(schedule[1].remaining_amount, 1500);
  assert.equal(schedule[2].status, 'upcoming');

  const csvRows = parseBankStatementCsv('Date,Reference,Description,Amount\n2026-05-01,EFT-991,Tuition Banda,1500\n2026-05-02,EFT-000,Unknown,900');
  assert.equal(csvRows.length, 2);
  const reconciled = reconcileBankStatementLines(csvRows, [
    {
      transaction_id: 'tx1',
      student_name: 'Chanda Banda',
      payment_channel: 'Bank Transfer / EFT',
      reference_no: 'EFT-991',
      amount: 1500,
      timestamp: '2026-05-01T09:00:00Z',
    },
  ]);
  assert.equal(reconciled[0].status, 'matched');
  assert.equal(reconciled[0].matched_transaction_id, 'tx1');
  assert.equal(reconciled[1].status, 'unmatched');

  const gl = computeDoubleEntryLedger({
    transactions: [
      {
        transaction_id: 'tx1',
        student_name: 'Chanda Banda',
        payment_channel: 'MTN Mobile Money',
        reference_no: 'MOMO-1',
        amount: 2000,
        timestamp: '2026-05-01T10:00:00Z',
      },
    ],
    adjustments: [
      { adjustment_id: 'adj1', student_id: 1, kind: 'waiver', title: 'Sibling 10%', amount: 200 },
    ],
    expenses: [
      {
        expense_id: 'exp1',
        title: 'ZESCO Power',
        category: 'Utilities & Internet',
        amount: 600,
        payment_method: 'Cash',
        expense_date: '2026-05-02',
      },
    ],
    payslips: [
      {
        payslip_id: 'ps1',
        employee_name: 'Mr. Phiri',
        pay_period: 'May 2026',
        gross_pay: 4000,
        net_pay: 3200,
        napsa_deduction: 200,
        nhima_deduction: 40,
        paye_tax: 560,
        status: 'paid',
        created_at: '2026-05-03',
      },
    ],
  });
  assert.equal(gl.isBalanced, true);
  assert.equal(gl.totalDebit, gl.totalCredit);
  assert.equal(gl.totalDebit, 6800);
});

test('timetableSolver: detects teacher & room clashes and auto-schedules conflict-free lessons', () => {
  const entries = [
    {
      timetable_id: 1,
      class_id: 10,
      day_of_week: 'Monday',
      period_number: 1,
      start_time: '07:30',
      end_time: '08:10',
      subject: 'MATHEMATICS',
      room: 'Room 1A',
      teacher_id: 7,
    },
    {
      timetable_id: 2,
      class_id: 11,
      day_of_week: 'Monday',
      period_number: 1,
      start_time: '07:30',
      end_time: '08:10',
      subject: 'PHYSICS',
      room: 'Room 1A',
      teacher_id: 7,
    },
  ];
  const conflicts = detectTimetableConflicts(entries);
  assert.equal(conflicts.some((c) => c.type === 'teacher_double_booking'), true);
  assert.equal(conflicts.some((c) => c.type === 'room_double_booking'), true);

  const scheduled = autoScheduleClassConflictFree({
    classId: 12,
    existingAllEntries: entries,
    days: ['Monday', 'Tuesday'],
    slots: [
      { period_number: 1, start_time: '07:30', end_time: '08:10' },
      { period_number: 2, start_time: '08:10', end_time: '08:50' },
    ],
    subjectsNeeded: [
      { subject: 'MATHEMATICS', teacher_id: 7, room: 'Room 1A', periods_per_week: 2 },
    ],
  });
  assert.equal(scheduled.unplacedCount, 0);
  assert.equal(
    scheduled.scheduledEntries.some((s) => s.day_of_week === 'Monday' && s.period_number === 1),
    false,
    'Auto-scheduler must skip Monday Period 1 where Teacher #7 / Room 1A are busy'
  );
});

test('marksCriteria: converts ECZ percentages and 150-scale bounds accurately', () => {
  assert.equal(convertPercentTo150(100), 150);
  assert.equal(convertPercentTo150(50), 75);
  assert.equal(convert150ToPercent(150), 100);
  assert.equal(getEczGradeDescriptor(85).grade, '1');
  assert.equal(getEczGradeDescriptor(30).grade, '9');
});

test('entranceExam: maps grade bands, enforces compulsory Reading & Calculation, strips keys, and grades accurately', () => {
  assert.equal(resolveApplicantGradeBand('Reception (ECE Pre-School)', 'ECE'), 'ECE');
  assert.equal(resolveApplicantGradeBand('Baby Class', 'ECE'), 'ECE');
  assert.equal(resolveApplicantGradeBand('Grade 3', 'PRIMARY'), 'LOWER_PRIMARY');
  assert.equal(resolveApplicantGradeBand('Grade 7', 'PRIMARY'), 'UPPER_PRIMARY');
  assert.equal(resolveApplicantGradeBand('Grade 9', 'SECONDARY'), 'JUNIOR_SECONDARY');
  assert.equal(resolveApplicantGradeBand('Grade 12', 'SECONDARY'), 'SENIOR_SECONDARY');
  assert.equal(resolveApplicantGradeBand('Diploma in Nursing', 'COLLEGE'), 'COLLEGE');

  const g9Paper = getFullEntranceExamPaper({ applyingClassName: 'Grade 9', sectionDivision: 'SECONDARY' });
  const g2Paper = getFullEntranceExamPaper({ applyingClassName: 'Grade 2', sectionDivision: 'PRIMARY' });
  assert.notEqual(g9Paper.exam_code, g2Paper.exam_code, 'Exam content must match applicant grade band');
  assert.deepEqual(g9Paper.compulsory_sections, ['reading', 'calculation']);

  const stripped = stripEntranceExamPaper(g9Paper);
  for (const sec of stripped.sections) {
    assert.equal(sec.compulsory, true);
    for (const q of sec.questions) {
      assert.equal('correct_answer' in q, false, 'Public paper must never leak correct_answer');
    }
  }

  // Incomplete Reading only
  const calcOnlyAnswers = g9Paper.sections
    .find((s) => s.section === 'calculation')!
    .questions.map((q) => ({ question_id: q.question_id, answer: q.correct_answer }));
  const missingRead = validateCompulsoryExamAnswers(stripped, calcOnlyAnswers);
  assert.equal(missingRead.valid, false);
  assert.equal(missingRead.missingReadingIds.length, 4);
  assert.equal(missingRead.missingCalculationIds.length, 0);

  // Incomplete Calculation only
  const readOnlyAnswers = g9Paper.sections
    .find((s) => s.section === 'reading')!
    .questions.map((q) => ({ question_id: q.question_id, answer: q.correct_answer }));
  const missingCalc = validateCompulsoryExamAnswers(stripped, readOnlyAnswers);
  assert.equal(missingCalc.valid, false);
  assert.equal(missingCalc.missingReadingIds.length, 0);
  assert.equal(missingCalc.missingCalculationIds.length, 4);

  // Complete both compulsory sections -> 100% score
  const allCorrect = [...readOnlyAnswers, ...calcOnlyAnswers];
  assert.equal(validateCompulsoryExamAnswers(stripped, allCorrect).valid, true);
  const perfect = gradeEntranceExamSubmission(g9Paper, allCorrect);
  assert.equal(perfect.reading_score, 20);
  assert.equal(perfect.calculation_score, 20);
  assert.equal(perfect.overall_percentage, 100);
  assert.equal(perfect.passed, true);

  // Reading perfect, Calculation zero -> must not pass overall due to compulsory Calculation minimum
  const calcWrongAnswers = g9Paper.sections
    .find((s) => s.section === 'calculation')!
    .questions.map((q) => ({
      question_id: q.question_id,
      answer: q.options.find((o) => o !== q.correct_answer) || 'WRONG',
    }));
  const imbalanced = gradeEntranceExamSubmission(g9Paper, [...readOnlyAnswers, ...calcWrongAnswers]);
  assert.equal(imbalanced.reading_percentage, 100);
  assert.equal(imbalanced.calculation_percentage, 0);
  assert.equal(imbalanced.overall_percentage, 50);
  assert.equal(imbalanced.passed, false);
});

test('zraAndUssd: calculates 16% VAT split, matches RFID/QR cards, and serves parent USSD menu', () => {
  const tax = computeZraTaxBreakdown([
    { amount_zmw: 2000, tax_category: 'exempt' },
    { amount_zmw: 116, tax_category: 'standard_vat' },
    { amount_zmw: 50, tax_category: 'zero_rated' },
  ]);
  assert.equal(tax.total_zmw, 2166);
  assert.equal(tax.vat_amount_zmw, 16);
  assert.equal(tax.subtotal_zmw, 2150);
  assert.equal(tax.tax_summary.length, 3);

  const students: any[] = [
    {
      student_id: 1,
      admission_no: 'ADM-2026-001',
      first_name: 'Mwamba',
      last_name: 'Phiri',
      parent_phone: '+260977111222',
      rfid_card_uid: 'RFID-998811',
    },
  ];
  assert.equal(normalizePhoneDigits('+260977111222'), '0977111222');
  assert.equal(matchStudentByIdentifier(students, 'rfid-998811')?.student_id, 1);
  assert.equal(matchStudentByIdentifier(students, 'RYN-STU:ADM-2026-001|Grade7')?.student_id, 1);
  assert.equal(matchStudentByIdentifier(students, 'UNKNOWN'), null);

  const rootMenu = processUssdParentMenu(
    { phoneNumber: '0977111222', text: '' },
    { schoolName: 'Lusaka Academy', students, fees: [] }
  );
  assert.equal(rootMenu.responseText.startsWith('CON Lusaka Academy Parent Portal (Mwamba Phiri)'), true);

  const feeReply = processUssdParentMenu(
    { phoneNumber: '+260977111222', text: '1' },
    {
      schoolName: 'Lusaka Academy',
      currencySymbol: 'K',
      students,
      fees: [{ fee_id: 10, student_id: 1, title: 'Term 1', total_amount: 3000, paid_amount: 1200, status: 'partial', due_date: '2026-02-01' }],
    }
  );
  assert.equal(feeReply.matchedAdmissionNo, 'ADM-2026-001');
  assert.equal(feeReply.responseText.includes('Balance Due: K1,800'), true);

  const unknownCallerPrompt = processUssdParentMenu(
    { phoneNumber: '0960000000', text: '1' },
    { schoolName: 'Lusaka Academy', students, fees: [] }
  );
  assert.equal(unknownCallerPrompt.responseText.startsWith('CON Enter pupil Admission Number'), true);
});

test('campusScope strict SaaS: enforces tenant boundaries and blocks cross-tenant overwrite or tombstone delete', () => {
  const schoolAAdmin = { role: 'admin', campus_id: 'campus_alpha', privileges: { can_manage_all_schools: false } };
  const superAdmin = { role: 'superadmin', campus_id: 'campus_alpha', privileges: { can_manage_all_schools: true } };

  assert.equal(assertTenantAccess(schoolAAdmin, 'campus_alpha'), true);
  assert.equal(assertTenantAccess(schoolAAdmin, 'campus_beta'), false);
  assert.equal(assertTenantAccess(schoolAAdmin, 'ALL'), false);
  assert.equal(assertTenantAccess(superAdmin, 'campus_beta'), true);
  assert.equal(assertTenantAccess(superAdmin, 'ALL'), true);

  const mixedRows = [
    { id: 1, campus_id: 'campus_alpha', name: 'Alpha Student' },
    { id: 2, campus_id: 'campus_beta', name: 'Beta Student' },
    { id: 3, name: 'Legacy Unassigned Row' },
    { id: 4, campus_id: 'ALL', name: 'Global Calendar Event' },
  ];

  const strictAlpha = filterRecordsStrictlyByTenant(mixedRows, 'campus_alpha', { allowUnassigned: false });
  assert.deepEqual(strictAlpha.map((r) => r.id), [1], 'Strict tenant view excludes other schools, unassigned, and ALL rows');

  const strictWithGlobal = filterRecordsStrictlyByTenant(mixedRows, 'campus_alpha', {
    allowUnassigned: false,
    allowGlobalMarker: true,
  });
  assert.deepEqual(strictWithGlobal.map((r) => r.id), [1, 4], 'Global marker allowed only when explicitly opted in');

  const incomingAttackerPayload = [
    { id: 2, campus_id: 'campus_alpha', name: 'Hijacked Beta Student', _deleted: true },
    { id: 1, campus_id: 'campus_beta', name: 'Updated Alpha Student' },
    { id: 99, name: 'New Alpha Student' },
  ];
  const sanitized = filterIncomingPayloadByTenant({
    serverRecords: mixedRows,
    incomingRecords: incomingAttackerPayload,
    keyFn: (r) => String(r.id),
    effectiveTenantId: 'campus_alpha',
  });
  assert.deepEqual(sanitized.map((r) => r.id), [1, 99], 'Cross-tenant overwrite & tombstone delete on Beta id=2 must be dropped');
  assert.equal(sanitized[0].campus_id, 'campus_alpha', 'Stamps valid record with sender assigned tenant');
  assert.equal(sanitized[1].campus_id, 'campus_alpha');
});

test('dbStore SaaS multi-tenant isolation: isolates schools, settings, users, and pins non-superadmin users', () => {
  dbStore.resetToDefaults();
  const superAdmin = dbStore.getUsers().find((u) => u.role === 'superadmin');
  assert.ok(superAdmin, 'Default superadmin must exist');

  dbStore.setActiveUserScope(superAdmin!);
  dbStore.setActiveCampusId('all');

  const primaryCampuses = dbStore.getCampuses();
  assert.ok(primaryCampuses.length >= 1);
  const primaryId = primaryCampuses[0].campus_id;
  dbStore.setActiveCampusId(primaryId);
  const primaryOriginalName = dbStore.getSystemInfo().school_name;

  // Onboard isolated School #2 as Superadmin
  const onboarded = dbStore.onboardSchoolTenant({
    campus_id: 'campus_horizon_test',
    name: 'Lusaka Horizon Academy',
    code: 'LHA-TEST',
    campus_type: 'Secondary',
    curriculum_system: 'Cambridge_IGCSE',
    principal_name: 'Mrs. Mwansa',
    phone: '+260977555666',
    email: 'admin@lusakahorizon.edu',
    address: 'Plot 42 Leopards Hill Rd',
    motto: 'Forward With Truth',
    academic_year: '2026',
    current_term: 'Term 2 2026',
    admin_username: 'lha_admin_test',
    admin_password: 'StrongPassword#2026',
    admin_full_name: 'Chanda Mwansa',
  });
  assert.equal(onboarded.campus.campus_id, 'campus_horizon_test');
  assert.equal(onboarded.adminUser.campus_id, 'campus_horizon_test');

  // Customize Horizon Academy system info and verify Primary School is NOT overwritten
  dbStore.setActiveCampusId('campus_horizon_test');
  dbStore.updateSystemInfo({ school_name: 'Lusaka Horizon Academy Updated', motto: 'Horizon Motto Only' });
  dbStore.setAutoSmsRules({ on_absent: false, on_fee_receipt: true });

  dbStore.setActiveCampusId(primaryId);
  assert.equal(dbStore.getSystemInfo().school_name, primaryOriginalName, 'Primary school name must stay isolated');

  // Switch active user scope to Horizon School Admin (pinned to campus_horizon_test)
  dbStore.setActiveUserScope(onboarded.adminUser);
  assert.equal(dbStore.getActiveCampusId(), 'campus_horizon_test');

  // Attempt cross-tenant escape & onboarding as regular School Admin
  dbStore.setActiveCampusId('all');
  assert.equal(dbStore.getActiveCampusId(), 'campus_horizon_test', 'School Admin cannot switch to ALL');
  dbStore.setActiveCampusId(primaryId);
  assert.equal(dbStore.getActiveCampusId(), 'campus_horizon_test', 'School Admin cannot switch to Primary school');
  assert.throws(() => {
    dbStore.onboardSchoolTenant({
      name: 'Unauthorized School',
      code: 'UNAUTH',
      campus_type: 'Primary',
      curriculum_system: 'National_9_Point',
      principal_name: 'Nobody',
      phone: '000',
      email: 'no@no.edu',
      address: 'None',
      admin_username: 'unauth_admin',
    });
  }, /Only Platform Superadmin/);

  // Verify data & users are strictly isolated to Horizon Academy
  assert.deepEqual(
    dbStore.getCampuses().map((c) => c.campus_id),
    ['campus_horizon_test']
  );
  assert.equal(dbStore.getStudents().length, 0, 'New tenant starts with 0 students from other schools');
  assert.equal(dbStore.getClasses().length, 0, 'New tenant starts with 0 classes from other schools');
  assert.equal(dbStore.getFees().length, 0, 'New tenant starts with 0 fee records from other schools');
  assert.equal(
    dbStore.getUsers().some((u) => u.role === 'superadmin'),
    false,
    'Non-superadmin tenant admin cannot enumerate superadmin accounts'
  );
  assert.equal(
    dbStore.getUsers().every((u) => u.campus_id === 'campus_horizon_test'),
    true,
    'Every visible user belongs exclusively to the pinned tenant'
  );
  assert.equal(dbStore.getSystemInfo().school_name, 'Lusaka Horizon Academy Updated');

  // Cleanup singleton state
  dbStore.setActiveUserScope(null);
  dbStore.resetToDefaults();
});

test('dbStore live video lessons enforce class customization and pupil join request workflow by default', () => {
  dbStore.resetToDefaults();
  dbStore.setActiveUserScope(null);

  const classes = dbStore.getClasses();
  assert.ok(classes.length >= 2, 'Seed state should include at least 2 classes');
  const classA = classes[0];
  const classB = classes[1];

  // Creating a class_lesson without explicitly specifying require_join_approval must default to true
  const created = dbStore.saveLiveLesson({
    title: 'Algebra Revision',
    subject: 'Mathematics',
    class_id: classA.class_id,
    class_name: `${classA.class_name} ${classA.section}`.trim(),
    meeting_type: 'class_lesson',
    teacher_id: 2,
    teacher_name: 'Mr. Banda',
    scheduled_date: '2026-12-15',
    start_time: '09:00',
    duration_minutes: 45,
    provider: 'built_in_webrtc',
  });
  assert.equal(created.require_join_approval, true, 'class_lesson must default require_join_approval to true');
  assert.equal(created.class_id, classA.class_id);

  // Explicit false is still respected when deliberately turned off
  const openLesson = dbStore.saveLiveLesson({
    title: 'Open Assembly',
    subject: 'General',
    class_id: 0,
    class_name: 'All Classes',
    meeting_type: 'all_school',
    teacher_id: 2,
    teacher_name: 'Mr. Banda',
    scheduled_date: '2026-12-15',
    start_time: '11:00',
    duration_minutes: 30,
    provider: 'built_in_webrtc',
  });
  assert.equal(openLesson.require_join_approval, false);

  // Class customization scope: student in classA sees Algebra Revision; student in classB does NOT
  const classAVisible = dbStore.getLiveLessons(classA.class_id, { viewerRole: 'student' });
  const classBVisible = dbStore.getLiveLessons(classB.class_id, { viewerRole: 'student' });
  assert.equal(classAVisible.some((l) => l.lesson_id === created.lesson_id), true);
  assert.equal(classBVisible.some((l) => l.lesson_id === created.lesson_id), false);

  // Pupil submits join request -> teacher approves -> status updates to approved
  const req = dbStore.requestJoinLiveLesson(created.lesson_id, {
    user_id: 501,
    student_id: 901,
    student_name: 'Mutale Chanda',
    admission_no: 'STU-901',
    class_id: classA.class_id,
  });
  assert.equal(req.status, 'pending');

  const reviewed = dbStore.reviewLiveLessonJoinRequest(created.lesson_id, 501, 'approved', 'Mr. Banda');
  assert.ok(reviewed);
  assert.equal(reviewed?.status, 'approved');

  dbStore.resetToDefaults();
});


