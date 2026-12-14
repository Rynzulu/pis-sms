import { relations } from 'drizzle-orm';
import {
  boolean,
  doublePrecision,
  integer,
  jsonb,
  pgTable,
  serial,
  text,
  timestamp,
} from 'drizzle-orm/pg-core';

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  appUserId: integer('app_user_id').unique(),
  username: text('username').notNull().default(''),
  email: text('email').notNull(),
  role: text('role').notNull().default('parent'),
  campusId: text('campus_id').default('campus_main'),
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
});

export const schoolSnapshots = pgTable('school_snapshots', {
  id: serial('id').primaryKey(),
  snapshotKey: text('snapshot_key').notNull().unique(),
  userId: integer('user_id').references(() => users.id),
  initialized: boolean('initialized').notNull().default(false),
  stateJson: jsonb('state_json').$type<Record<string, unknown>>().notNull(),
  updatedAt: timestamp('updated_at').defaultNow(),
});

export const campuses = pgTable('campuses', {
  id: serial('id').primaryKey(),
  campusId: text('campus_id').notNull().unique(),
  name: text('name').notNull(),
  code: text('code').notNull().default('MAIN'),
  campusType: text('campus_type').notNull().default('Secondary'),
  curriculumSystem: text('curriculum_system').notNull().default('National_9_Point'),
  status: text('status').notNull().default('active'),
  subscriptionPlan: text('subscription_plan').default('standard'),
  ownerUserId: integer('owner_user_id'),
  settingsJson: jsonb('settings_json').$type<Record<string, unknown>>(),
  updatedAt: timestamp('updated_at').defaultNow(),
});

export const schoolClasses = pgTable('school_classes', {
  id: serial('id').primaryKey(),
  classId: integer('class_id').notNull().unique(),
  className: text('class_name').notNull(),
  section: text('section').notNull().default('A'),
  campusId: text('campus_id').default('campus_main'),
  academicYear: text('academic_year').default('2026'),
  capacity: integer('capacity').notNull().default(40),
  updatedAt: timestamp('updated_at').defaultNow(),
});

export const students = pgTable('students', {
  id: serial('id').primaryKey(),
  studentId: integer('student_id').notNull().unique(),
  userId: integer('user_id'),
  parentId: integer('parent_id'),
  classId: integer('class_id'),
  campusId: text('campus_id').default('campus_main'),
  admissionNo: text('admission_no').notNull(),
  firstName: text('first_name').notNull(),
  lastName: text('last_name').notNull(),
  status: text('status').notNull().default('active'),
  updatedAt: timestamp('updated_at').defaultNow(),
});

export const marks = pgTable('marks', {
  id: serial('id').primaryKey(),
  markKey: text('mark_key').notNull().unique(),
  studentId: integer('student_id').notNull(),
  campusId: text('campus_id').default('campus_main'),
  subject: text('subject').notNull(),
  term: text('term').notNull(),
  score: doublePrecision('score').notNull().default(0),
  maxScore: doublePrecision('max_score').notNull().default(100),
  updatedAt: timestamp('updated_at').defaultNow(),
});

export const fees = pgTable('fees', {
  id: serial('id').primaryKey(),
  feeId: integer('fee_id').notNull().unique(),
  studentId: integer('student_id').notNull(),
  campusId: text('campus_id').default('campus_main'),
  title: text('title').notNull(),
  totalAmount: doublePrecision('total_amount').notNull().default(0),
  paidAmount: doublePrecision('paid_amount').notNull().default(0),
  status: text('status').notNull().default('unpaid'),
  dueDate: text('due_date'),
  updatedAt: timestamp('updated_at').defaultNow(),
});

export const feeTransactions = pgTable('fee_transactions', {
  id: serial('id').primaryKey(),
  transactionId: text('transaction_id').notNull().unique(),
  feeId: integer('fee_id').notNull(),
  studentId: integer('student_id').notNull(),
  campusId: text('campus_id').default('campus_main'),
  amount: doublePrecision('amount').notNull(),
  paymentChannel: text('payment_channel').notNull(),
  referenceNo: text('reference_no').notNull(),
  isVoided: boolean('is_voided').notNull().default(false),
  recordedAt: timestamp('recorded_at').defaultNow(),
});

export const onlineExams = pgTable('online_exams', {
  id: serial('id').primaryKey(),
  examId: text('exam_id').notNull().unique(),
  classId: integer('class_id'),
  campusId: text('campus_id').default('campus_main'),
  title: text('title').notNull(),
  subject: text('subject').notNull(),
  durationMinutes: integer('duration_minutes').notNull().default(30),
  status: text('status').notNull().default('draft'),
  updatedAt: timestamp('updated_at').defaultNow(),
});

export const onlineExamSubmissions = pgTable('online_exam_submissions', {
  id: serial('id').primaryKey(),
  submissionKey: text('submission_key').notNull().unique(),
  examId: text('exam_id').notNull(),
  studentId: integer('student_id').notNull(),
  campusId: text('campus_id').default('campus_main'),
  score: doublePrecision('score').notNull().default(0),
  totalPossible: doublePrecision('total_possible').notNull().default(0),
  gradingStatus: text('grading_status').notNull().default('auto_graded'),
  submittedAt: timestamp('submitted_at').defaultNow(),
});

export const admissionInquiries = pgTable('admission_inquiries', {
  id: serial('id').primaryKey(),
  admissionId: text('admission_id').notNull().unique(),
  applicationNo: text('application_no').notNull(),
  campusId: text('campus_id').default('campus_main'),
  firstName: text('first_name').notNull(),
  lastName: text('last_name').notNull(),
  applyingClassId: integer('applying_class_id').notNull(),
  guardianName: text('guardian_name').notNull(),
  guardianPhone: text('guardian_phone').notNull(),
  status: text('status').notNull().default('pending'),
  applicationDate: text('application_date').notNull(),
  updatedAt: timestamp('updated_at').defaultNow(),
});

export const schoolExpenses = pgTable('school_expenses', {
  id: serial('id').primaryKey(),
  expenseKey: text('expense_key').notNull().unique(),
  campusId: text('campus_id').default('campus_main'),
  title: text('title').notNull(),
  category: text('category').notNull(),
  amount: doublePrecision('amount').notNull(),
  expenseDate: text('expense_date').notNull(),
  paymentMethod: text('payment_method').notNull(),
  vendorName: text('vendor_name'),
  referenceNo: text('reference_no'),
  term: text('term'),
  academicYear: text('academic_year'),
  recordedByUserId: integer('recorded_by_user_id').references(() => users.id),
  recordedByName: text('recorded_by_name'),
  notes: text('notes'),
  createdAt: timestamp('created_at').defaultNow(),
});

export const mobileMoneyPayments = pgTable('mobile_money_payments', {
  id: serial('id').primaryKey(),
  verificationKey: text('verification_key').notNull().unique(),
  campusId: text('campus_id').default('campus_main'),
  feeId: integer('fee_id').notNull(),
  studentId: integer('student_id').notNull(),
  channel: text('channel').notNull(),
  referenceNo: text('reference_no').notNull(),
  payerPhone: text('payer_phone').notNull(),
  amount: doublePrecision('amount').notNull(),
  status: text('status').notNull().default('pending_verification'),
  verifiedByUserId: integer('verified_by_user_id').references(() => users.id),
  verifiedAt: timestamp('verified_at').defaultNow(),
});

export const termRolloverLogs = pgTable('term_rollover_logs', {
  id: serial('id').primaryKey(),
  rolloverKey: text('rollover_key').notNull().unique(),
  campusId: text('campus_id').default('campus_main'),
  fromAcademicYear: text('from_academic_year').notNull(),
  fromTerm: text('from_term').notNull(),
  toAcademicYear: text('to_academic_year').notNull(),
  toTerm: text('to_term').notNull(),
  promotedCount: integer('promoted_count').notNull().default(0),
  graduatedCount: integer('graduated_count').notNull().default(0),
  arrearsCarriedCount: integer('arrears_carried_count').notNull().default(0),
  invoicesGeneratedCount: integer('invoices_generated_count').notNull().default(0),
  performedByUserId: integer('performed_by_user_id').references(() => users.id),
  performedByName: text('performed_by_name'),
  createdAt: timestamp('created_at').defaultNow(),
});

export const usersRelations = relations(users, ({ many }) => ({
  snapshots: many(schoolSnapshots),
  expenses: many(schoolExpenses),
  mobileMoneyPayments: many(mobileMoneyPayments),
  rollovers: many(termRolloverLogs),
}));

export const schoolSnapshotsRelations = relations(schoolSnapshots, ({ one }) => ({
  author: one(users, {
    fields: [schoolSnapshots.userId],
    references: [users.id],
  }),
}));

export const schoolExpensesRelations = relations(schoolExpenses, ({ one }) => ({
  recordedBy: one(users, {
    fields: [schoolExpenses.recordedByUserId],
    references: [users.id],
  }),
}));

export const mobileMoneyPaymentsRelations = relations(mobileMoneyPayments, ({ one }) => ({
  verifiedBy: one(users, {
    fields: [mobileMoneyPayments.verifiedByUserId],
    references: [users.id],
  }),
}));

export const termRolloverLogsRelations = relations(termRolloverLogs, ({ one }) => ({
  performedBy: one(users, {
    fields: [termRolloverLogs.performedByUserId],
    references: [users.id],
  }),
}));
