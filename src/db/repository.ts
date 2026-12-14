import { desc, eq } from 'drizzle-orm';
import { db, isPostgresConfigured } from './index.ts';
import {
  admissionInquiries,
  campuses,
  fees,
  feeTransactions,
  marks,
  mobileMoneyPayments,
  onlineExams,
  onlineExamSubmissions,
  schoolClasses,
  schoolExpenses,
  schoolSnapshots,
  students,
  termRolloverLogs,
  users,
} from './schema.ts';

const PRIMARY_SNAPSHOT_KEY = 'primary';

export async function getOrCreateSqlUser(params: {
  uid: string;
  email: string;
  username?: string;
  role?: string;
  campusId?: string;
  appUserId?: number;
}) {
  if (!isPostgresConfigured()) return null;
  try {
    const result = await db
      .insert(users)
      .values({
        uid: params.uid,
        email: params.email,
        username: params.username || params.email.split('@')[0] || 'user',
        role: params.role || 'parent',
        campusId: params.campusId || 'campus_main',
        appUserId: params.appUserId ?? null,
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: users.uid,
        set: {
          email: params.email,
          ...(params.username ? { username: params.username } : {}),
          ...(params.role ? { role: params.role } : {}),
          ...(params.campusId ? { campusId: params.campusId } : {}),
          ...(params.appUserId !== undefined ? { appUserId: params.appUserId } : {}),
          updatedAt: new Date(),
        },
      })
      .returning();
    return result[0] || null;
  } catch (error) {
    console.error('Database query failed (getOrCreateSqlUser):', error);
    throw new Error('Database query failed. Please try again later.', { cause: error });
  }
}

export async function loadPrimarySchoolSnapshot(): Promise<{
  initialized: boolean;
  updated_at: string;
  state: Record<string, any>;
} | null> {
  if (!isPostgresConfigured()) return null;
  try {
    const rows = await db
      .select()
      .from(schoolSnapshots)
      .where(eq(schoolSnapshots.snapshotKey, PRIMARY_SNAPSHOT_KEY))
      .limit(1);
    const row = rows[0];
    if (!row) return null;
    return {
      initialized: Boolean(row.initialized),
      updated_at: row.updatedAt ? row.updatedAt.toISOString() : new Date().toISOString(),
      state: (row.stateJson || {}) as Record<string, any>,
    };
  } catch (error) {
    console.error('Database query failed (loadPrimarySchoolSnapshot):', error);
    throw new Error('Database query failed. Please try again later.', { cause: error });
  }
}

function resolveRepoCampusId(explicit?: string | null, state?: Record<string, any>): string {
  const clean = String(explicit || '').trim();
  if (clean && clean.toUpperCase() !== 'ALL') return clean;
  const firstCampus = Array.isArray(state?.campuses) ? state.campuses[0]?.campus_id : undefined;
  return String(firstCampus || 'campus_sec');
}

async function mirrorNormalizedEntitiesToSql(state: Record<string, any>) {
  if (!isPostgresConfigured() || !state || typeof state !== 'object') return;
  try {
    const campusList = Array.isArray(state.campuses) ? state.campuses.slice(0, 50) : [];
    for (const c of campusList) {
      if (!c?.campus_id || !c?.name) continue;
      const settingsPayload = {
        motto: c.motto,
        center_no: c.center_no,
        website: c.website,
        logo_url: c.logo_url,
        address: c.address,
        phone: c.phone,
        email: c.email,
        principal_name: c.principal_name,
        principal_title: c.principal_title,
        exam_officer_name: c.exam_officer_name,
        has_boarding_service: c.has_boarding_service,
        has_meal_card_service: c.has_meal_card_service,
        has_transport_service: c.has_transport_service,
        academic_year: c.academic_year,
        current_term: c.current_term,
        next_term_begins: c.next_term_begins,
        currency_symbol: c.currency_symbol,
        currency_code: c.currency_code,
        report_font_scale: c.report_font_scale,
        report_layout_config: c.report_layout_config,
        class_report_layouts: c.class_report_layouts,
        marks_calculation_criteria: c.marks_calculation_criteria,
        class_marks_calculation_criteria: c.class_marks_calculation_criteria,
        grading_policies: c.grading_policies,
        grading_scales: c.grading_scales,
        assessment_columns: c.assessment_columns,
        term_assessment_columns: c.term_assessment_columns,
        term_report_columns: c.term_report_columns,
        class_term_report_columns: c.class_term_report_columns,
        term_secondary_columns: c.term_secondary_columns,
        class_term_secondary_columns: c.class_term_secondary_columns,
        term_report_rows_config: c.term_report_rows_config,
        class_term_report_rows_config: c.class_term_report_rows_config,
        result_lock: c.result_lock,
        finance_settings: c.finance_settings,
        timetable_slots: c.timetable_slots,
        class_timetable_slots: c.class_timetable_slots,
        shared_whiteboard: c.shared_whiteboard,
        auto_sms_rules: c.auto_sms_rules,
      };
      await db
        .insert(campuses)
        .values({
          campusId: String(c.campus_id),
          name: String(c.name),
          code: String(c.code || 'MAIN'),
          campusType: String(c.campus_type || 'Secondary'),
          curriculumSystem: String(c.curriculum_system || 'National_9_Point'),
          status: String(c.status || 'active'),
          subscriptionPlan: String(c.subscription_plan || 'standard'),
          ownerUserId: c.owner_user_id ? Number(c.owner_user_id) : null,
          settingsJson: settingsPayload,
          updatedAt: new Date(),
        })
        .onConflictDoUpdate({
          target: campuses.campusId,
          set: {
            name: String(c.name),
            code: String(c.code || 'MAIN'),
            campusType: String(c.campus_type || 'Secondary'),
            curriculumSystem: String(c.curriculum_system || 'National_9_Point'),
            status: String(c.status || 'active'),
            subscriptionPlan: String(c.subscription_plan || 'standard'),
            ...(c.owner_user_id ? { ownerUserId: Number(c.owner_user_id) } : {}),
            settingsJson: settingsPayload,
            updatedAt: new Date(),
          },
        });
    }

    const classList = Array.isArray(state.classes) ? state.classes.slice(0, 200) : [];
    for (const cls of classList) {
      if (!cls?.class_id || !cls?.class_name) continue;
      const clsCampus = resolveRepoCampusId(cls.campus_id, state);
      await db
        .insert(schoolClasses)
        .values({
          classId: Number(cls.class_id),
          className: String(cls.class_name),
          section: String(cls.section || 'A'),
          campusId: clsCampus,
          academicYear: String(cls.academic_year || '2026'),
          capacity: Number(cls.capacity || 40),
          updatedAt: new Date(),
        })
        .onConflictDoUpdate({
          target: schoolClasses.classId,
          set: {
            className: String(cls.class_name),
            section: String(cls.section || 'A'),
            campusId: clsCampus,
            capacity: Number(cls.capacity || 40),
            updatedAt: new Date(),
          },
        });
    }

    const studentList = Array.isArray(state.students) ? state.students.slice(0, 500) : [];
    for (const s of studentList) {
      if (!s?.student_id || !s?.first_name) continue;
      const stuCampus = resolveRepoCampusId(s.campus_id, state);
      await db
        .insert(students)
        .values({
          studentId: Number(s.student_id),
          userId: s.user_id ? Number(s.user_id) : null,
          parentId: s.parent_id ? Number(s.parent_id) : null,
          classId: s.class_id ? Number(s.class_id) : null,
          campusId: stuCampus,
          admissionNo: String(s.admission_no || `ADM-${s.student_id}`),
          firstName: String(s.first_name),
          lastName: String(s.last_name || ''),
          status: String(s.status || 'active'),
          updatedAt: new Date(),
        })
        .onConflictDoUpdate({
          target: students.studentId,
          set: {
            parentId: s.parent_id ? Number(s.parent_id) : null,
            classId: s.class_id ? Number(s.class_id) : null,
            campusId: stuCampus,
            firstName: String(s.first_name),
            lastName: String(s.last_name || ''),
            status: String(s.status || 'active'),
            updatedAt: new Date(),
          },
        });
    }

    const markList = Array.isArray(state.marks) ? state.marks.slice(0, 500) : [];
    for (const m of markList) {
      if (!m?.student_id || !m?.subject) continue;
      const mKey = String(m.mark_id || `${m.student_id}::${m.subject}::${m.term || 'TERM'}`);
      const mCampus = resolveRepoCampusId(m.campus_id, state);
      await db
        .insert(marks)
        .values({
          markKey: mKey,
          studentId: Number(m.student_id),
          campusId: mCampus,
          subject: String(m.subject),
          term: String(m.term || 'Current Term'),
          score: Number(m.score ?? 0),
          maxScore: Number(m.max_score ?? 100),
          updatedAt: new Date(),
        })
        .onConflictDoUpdate({
          target: marks.markKey,
          set: {
            campusId: mCampus,
            score: Number(m.score ?? 0),
            maxScore: Number(m.max_score ?? 100),
            updatedAt: new Date(),
          },
        });
    }

    const feeList = Array.isArray(state.fees) ? state.fees.slice(0, 500) : [];
    for (const f of feeList) {
      if (!f?.fee_id || !f?.student_id) continue;
      const fCampus = resolveRepoCampusId(f.campus_id, state);
      await db
        .insert(fees)
        .values({
          feeId: Number(f.fee_id),
          studentId: Number(f.student_id),
          campusId: fCampus,
          title: String(f.title || 'Tuition Fee'),
          totalAmount: Number(f.total_amount ?? 0),
          paidAmount: Number(f.paid_amount ?? 0),
          status: String(f.status || 'unpaid'),
          dueDate: f.due_date ? String(f.due_date) : null,
          updatedAt: new Date(),
        })
        .onConflictDoUpdate({
          target: fees.feeId,
          set: {
            campusId: fCampus,
            totalAmount: Number(f.total_amount ?? 0),
            paidAmount: Number(f.paid_amount ?? 0),
            status: String(f.status || 'unpaid'),
            updatedAt: new Date(),
          },
        });
    }

    const txList = Array.isArray(state.fee_transactions) ? state.fee_transactions.slice(0, 400) : [];
    for (const tx of txList) {
      if (!tx?.transaction_id) continue;
      const txCampus = resolveRepoCampusId(tx.campus_id, state);
      await db
        .insert(feeTransactions)
        .values({
          transactionId: String(tx.transaction_id),
          feeId: Number(tx.fee_id || 0),
          studentId: Number(tx.student_id || 0),
          campusId: txCampus,
          amount: Number(tx.amount || 0),
          paymentChannel: String(tx.payment_channel || 'Cash'),
          referenceNo: String(tx.reference_no || ''),
          isVoided: Boolean(tx.is_voided),
        })
        .onConflictDoUpdate({
          target: feeTransactions.transactionId,
          set: {
            campusId: txCampus,
            isVoided: Boolean(tx.is_voided),
          },
        });
    }

    const examList = Array.isArray(state.online_exams) ? state.online_exams.slice(0, 200) : [];
    for (const ex of examList) {
      if (!ex?.exam_id) continue;
      const exCampus = resolveRepoCampusId(ex.campus_id, state);
      await db
        .insert(onlineExams)
        .values({
          examId: String(ex.exam_id),
          classId: ex.class_id ? Number(ex.class_id) : null,
          campusId: exCampus,
          title: String(ex.title || 'Online Exam'),
          subject: String(ex.subject || 'General'),
          durationMinutes: Number(ex.duration_minutes || 30),
          status: String(ex.status || 'published'),
          updatedAt: new Date(),
        })
        .onConflictDoUpdate({
          target: onlineExams.examId,
          set: {
            campusId: exCampus,
            title: String(ex.title || 'Online Exam'),
            durationMinutes: Number(ex.duration_minutes || 30),
            status: String(ex.status || 'published'),
            updatedAt: new Date(),
          },
        });
    }

    const subList = Array.isArray(state.online_exam_submissions) ? state.online_exam_submissions.slice(0, 400) : [];
    for (const sub of subList) {
      if (!sub?.exam_id || !sub?.student_id) continue;
      const subKey = String(sub.submission_id || `${sub.exam_id}::${sub.student_id}`);
      const subCampus = resolveRepoCampusId(sub.campus_id, state);
      await db
        .insert(onlineExamSubmissions)
        .values({
          submissionKey: subKey,
          examId: String(sub.exam_id),
          studentId: Number(sub.student_id),
          campusId: subCampus,
          score: Number(sub.total_score ?? sub.auto_graded_score ?? 0),
          totalPossible: Number(sub.total_possible ?? 0),
          gradingStatus: String(sub.grading_status || 'auto_graded'),
        })
        .onConflictDoUpdate({
          target: onlineExamSubmissions.submissionKey,
          set: {
            campusId: subCampus,
            score: Number(sub.total_score ?? sub.auto_graded_score ?? 0),
            gradingStatus: String(sub.grading_status || 'auto_graded'),
          },
        });
    }

    const admList = Array.isArray(state.student_admissions) ? state.student_admissions.slice(0, 200) : [];
    for (const adm of admList) {
      if (!adm?.admission_id || !adm?.application_no) continue;
      const admCampus = resolveRepoCampusId(adm.campus_id, state);
      await db
        .insert(admissionInquiries)
        .values({
          admissionId: String(adm.admission_id),
          applicationNo: String(adm.application_no),
          campusId: admCampus,
          firstName: String(adm.first_name || ''),
          lastName: String(adm.last_name || ''),
          applyingClassId: Number(adm.applying_class_id || 1),
          guardianName: String(adm.guardian_name || ''),
          guardianPhone: String(adm.guardian_phone || ''),
          status: String(adm.status || 'pending'),
          applicationDate: String(adm.application_date || new Date().toISOString().slice(0, 10)),
          updatedAt: new Date(),
        })
        .onConflictDoUpdate({
          target: admissionInquiries.admissionId,
          set: {
            campusId: admCampus,
            status: String(adm.status || 'pending'),
            updatedAt: new Date(),
          },
        });
    }
  } catch (err) {
    console.warn('Normalized SQL entity mirror deferred:', err);
  }
}

export async function savePrimarySchoolSnapshot(params: {
  initialized: boolean;
  updated_at: string;
  state: Record<string, any>;
  sqlUserId?: number | null;
}) {
  if (!isPostgresConfigured()) return null;
  try {
    const updatedDate = params.updated_at ? new Date(params.updated_at) : new Date();
    const rows = await db
      .insert(schoolSnapshots)
      .values({
        snapshotKey: PRIMARY_SNAPSHOT_KEY,
        userId: params.sqlUserId ?? null,
        initialized: params.initialized,
        stateJson: params.state,
        updatedAt: updatedDate,
      })
      .onConflictDoUpdate({
        target: schoolSnapshots.snapshotKey,
        set: {
          ...(params.sqlUserId !== undefined ? { userId: params.sqlUserId } : {}),
          initialized: params.initialized,
          stateJson: params.state,
          updatedAt: updatedDate,
        },
      })
      .returning();

    const expensesList = Array.isArray(params.state?.school_expenses) ? params.state.school_expenses : [];
    for (const exp of expensesList.slice(0, 200)) {
      if (!exp || !exp.expense_id || !exp.title) continue;
      const expCampus = resolveRepoCampusId(exp.campus_id, params.state);
      await db
        .insert(schoolExpenses)
        .values({
          expenseKey: String(exp.expense_id),
          campusId: expCampus,
          title: String(exp.title),
          category: String(exp.category || 'Operations'),
          amount: Number(exp.amount || 0),
          expenseDate: String(exp.expense_date || new Date().toISOString().split('T')[0]),
          paymentMethod: String(exp.payment_method || 'Cash'),
          vendorName: exp.vendor_name ? String(exp.vendor_name) : null,
          referenceNo: exp.reference_no ? String(exp.reference_no) : null,
          term: exp.term ? String(exp.term) : null,
          academicYear: exp.academic_year ? String(exp.academic_year) : null,
          recordedByName: exp.recorded_by ? String(exp.recorded_by) : null,
          notes: exp.notes ? String(exp.notes) : null,
        })
        .onConflictDoUpdate({
          target: schoolExpenses.expenseKey,
          set: {
            campusId: expCampus,
            title: String(exp.title),
            category: String(exp.category || 'Operations'),
            amount: Number(exp.amount || 0),
            expenseDate: String(exp.expense_date || new Date().toISOString().split('T')[0]),
            paymentMethod: String(exp.payment_method || 'Cash'),
            vendorName: exp.vendor_name ? String(exp.vendor_name) : null,
            referenceNo: exp.reference_no ? String(exp.reference_no) : null,
            term: exp.term ? String(exp.term) : null,
            academicYear: exp.academic_year ? String(exp.academic_year) : null,
            notes: exp.notes ? String(exp.notes) : null,
          },
        });
    }

    await mirrorNormalizedEntitiesToSql(params.state);

    return rows[0] || null;
  } catch (error) {
    console.error('Database query failed (savePrimarySchoolSnapshot):', error);
    throw new Error('Database query failed. Please try again later.', { cause: error });
  }
}

export async function recordSqlMobileMoneyPayment(params: {
  verificationKey: string;
  campusId?: string;
  feeId: number;
  studentId: number;
  channel: string;
  referenceNo: string;
  payerPhone: string;
  amount: number;
  status?: string;
  verifiedByUserId?: number | null;
}) {
  if (!isPostgresConfigured()) return null;
  try {
    const rows = await db
      .insert(mobileMoneyPayments)
      .values({
        verificationKey: params.verificationKey,
        campusId: params.campusId || 'campus_main',
        feeId: params.feeId,
        studentId: params.studentId,
        channel: params.channel,
        referenceNo: params.referenceNo,
        payerPhone: params.payerPhone,
        amount: params.amount,
        status: params.status || 'pending_verification',
        verifiedByUserId: params.verifiedByUserId ?? null,
      })
      .onConflictDoUpdate({
        target: mobileMoneyPayments.verificationKey,
        set: {
          campusId: params.campusId || 'campus_main',
          status: params.status || 'verified',
          amount: params.amount,
          verifiedAt: new Date(),
        },
      })
      .returning();
    return rows[0] || null;
  } catch (error) {
    console.error('Database query failed (recordSqlMobileMoneyPayment):', error);
    throw new Error('Database query failed. Please try again later.', { cause: error });
  }
}

export async function recordSqlTermRolloverLog(params: {
  rolloverKey: string;
  campusId?: string;
  fromAcademicYear: string;
  fromTerm: string;
  toAcademicYear: string;
  toTerm: string;
  promotedCount: number;
  graduatedCount: number;
  arrearsCarriedCount: number;
  invoicesGeneratedCount: number;
  performedByName: string;
  performedByUserId?: number | null;
}) {
  if (!isPostgresConfigured()) return null;
  try {
    const rows = await db
      .insert(termRolloverLogs)
      .values({
        rolloverKey: params.rolloverKey,
        campusId: params.campusId || 'campus_main',
        fromAcademicYear: params.fromAcademicYear,
        fromTerm: params.fromTerm,
        toAcademicYear: params.toAcademicYear,
        toTerm: params.toTerm,
        promotedCount: params.promotedCount,
        graduatedCount: params.graduatedCount,
        arrearsCarriedCount: params.arrearsCarriedCount,
        invoicesGeneratedCount: params.invoicesGeneratedCount,
        performedByName: params.performedByName,
        performedByUserId: params.performedByUserId ?? null,
      })
      .onConflictDoNothing()
      .returning();
    return rows[0] || null;
  } catch (error) {
    console.error('Database query failed (recordSqlTermRolloverLog):', error);
    throw new Error('Database query failed. Please try again later.', { cause: error });
  }
}

export async function listSqlExpenses(campusId?: string) {
  if (!isPostgresConfigured()) return [];
  try {
    const normalized = String(campusId || '').trim();
    if (normalized && normalized.toUpperCase() !== 'ALL') {
      return await db
        .select()
        .from(schoolExpenses)
        .where(eq(schoolExpenses.campusId, normalized))
        .orderBy(desc(schoolExpenses.expenseDate));
    }
    return await db.select().from(schoolExpenses).orderBy(desc(schoolExpenses.expenseDate));
  } catch (error) {
    console.error('Database query failed (listSqlExpenses):', error);
    throw new Error('Database query failed. Please try again later.', { cause: error });
  }
}
