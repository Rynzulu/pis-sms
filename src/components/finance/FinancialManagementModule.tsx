import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Lock,
  Plus,
  Printer,
  Search,
  Send,
  Trash2,
  Unlock,
  Wallet,
  X,
} from 'lucide-react';
import { dbStore } from '../../services/dbStore';
import { apiClient } from '../../services/apiClient';
import { evaluateInstallmentSchedule } from '../../utils/financeLedger';
import { useAuth } from '../../context/AuthContext';
import {
  BankStatementLine,
  FeeAdjustmentKind,
  FeeAdjustmentRecord,
  FeeInstallmentPlan,
  FeeRecord,
  FeeRefundRecord,
  FeeReminderRecord,
  FeeStructure,
  FeeStructureItem,
  FeeTransaction,
  FinanceGatewaySettings,
  MobileMoneyVerification,
  PaymentChannel,
  PayslipRecord,
  QuickBooksSyncLog,
  SchoolClass,
  SchoolExpenseCategory,
  SchoolExpenseRecord,
  StaffPayrollProfile,
  Student,
  Teacher,
  ZraFiscalInvoiceRecord,
} from '../../types';
import { YearTermSelector } from '../common/YearTermSelector';
import { lazyWithRetry } from '../../utils/lazyWithRetry';
import { LazyModuleBoundary } from '../common/ModuleLoadingFallback';

const RecordPaymentModal = lazyWithRetry(
  () => import('../modals/RecordPaymentModal').then((m) => ({ default: m.RecordPaymentModal })),
  { moduleName: 'Record Payment' }
);
const PrintableFeeReceiptModal = lazyWithRetry(
  () => import('../modals/PrintableFeeReceiptModal').then((m) => ({ default: m.PrintableFeeReceiptModal })),
  { moduleName: 'Printable Fee Receipt' }
);

export type FinanceSectionKey =
  | 'finance'
  | 'fee_structure'
  | 'fee_collection'
  | 'fee_transactions'
  | 'student_fee_accounts'
  | 'fee_defaulters'
  | 'fee_invoices'
  | 'fee_reminders'
  | 'payroll'
  | 'payslips'
  | 'financial_reports'
  | 'quickbooks'
  | 'zra_smart_invoice';

interface FinancialManagementModuleProps {
  section: FinanceSectionKey;
  onSelectSection: (section: FinanceSectionKey) => void;
}

const fmtZmw = (amount: number): string =>
  `K ${(Number(amount) || 0).toLocaleString('en-ZM', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

const escapeCsv = (val: unknown): string => {
  const raw = String(val ?? '');
  const isSignedNumeric = /^-?\d+(?:\.\d+)?$/.test(raw.trim());
  const str = !isSignedNumeric && /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
};

const triggerFileDownload = (filename: string, content: string, mimeType = 'text/csv;charset=utf-8;') => {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
};

export const FinancialManagementModule: React.FC<FinancialManagementModuleProps> = ({
  section,
  onSelectSection,
}) => {
  const { currentUser } = useAuth();
  const actorName = currentUser?.privileges?.full_name || currentUser?.username || 'Accounts Office';

  const [students, setStudents] = useState<Student[]>(() => dbStore.getActiveStudents());
  const [teachers, setTeachers] = useState<Teacher[]>(() => dbStore.getTeachers());
  const [classes, setClasses] = useState<SchoolClass[]>(() => dbStore.getClasses());
  const [fees, setFees] = useState<FeeRecord[]>(() => dbStore.getFees());
  const [structures, setStructures] = useState<FeeStructure[]>(() => dbStore.getFeeStructures());
  const [transactions, setTransactions] = useState<FeeTransaction[]>(() => dbStore.getFeeTransactions());
  const [refunds, setRefunds] = useState<FeeRefundRecord[]>(() => dbStore.getFeeRefunds());
  const [reminders, setReminders] = useState<FeeReminderRecord[]>(() => dbStore.getFeeReminders());
  const [payrollProfiles, setPayrollProfiles] = useState<StaffPayrollProfile[]>(() =>
    dbStore.getStaffPayrollProfiles()
  );
  const [payslips, setPayslips] = useState<PayslipRecord[]>(() => dbStore.getPayslips());
  const [gateway, setGateway] = useState<FinanceGatewaySettings>(() => dbStore.getFinanceGatewaySettings());
  const [qbLogs, setQbLogs] = useState<QuickBooksSyncLog[]>(() => dbStore.getQuickBooksSyncLogs());
  const [expenses, setExpenses] = useState<SchoolExpenseRecord[]>(() => dbStore.getSchoolExpenses());
  const [momoVerifications, setMomoVerifications] = useState<MobileMoneyVerification[]>(() =>
    dbStore.getMobileMoneyVerifications()
  );
  const [feeAdjustments, setFeeAdjustments] = useState<FeeAdjustmentRecord[]>(() => dbStore.getFeeAdjustments());
  const [installmentPlans, setInstallmentPlans] = useState<FeeInstallmentPlan[]>(() => dbStore.getInstallmentPlans());
  const [bankLines, setBankLines] = useState<BankStatementLine[]>(() => dbStore.getBankReconciliationLines());
  const [zraInvoices, setZraInvoices] = useState<ZraFiscalInvoiceRecord[]>(() => dbStore.getZraFiscalInvoices());
  const [systemInfo, setSystemInfo] = useState(() => dbStore.getSystemInfo());

  const [notice, setNotice] = useState<string | null>(null);
  const [selectedFeeForPayment, setSelectedFeeForPayment] = useState<FeeRecord | null>(null);
  const [selectedFeeForReceipt, setSelectedFeeForReceipt] = useState<FeeRecord | null>(null);
  const [invoiceToPrint, setInvoiceToPrint] = useState<FeeRecord | null>(null);
  const [payslipToPrint, setPayslipToPrint] = useState<PayslipRecord | null>(null);

  const refresh = () => {
    setStudents(dbStore.getActiveStudents());
    setTeachers(dbStore.getTeachers());
    setClasses(dbStore.getClasses());
    setFees(dbStore.getFees());
    setStructures(dbStore.getFeeStructures());
    setTransactions(dbStore.getFeeTransactions());
    setRefunds(dbStore.getFeeRefunds());
    setReminders(dbStore.getFeeReminders());
    setPayrollProfiles(dbStore.getStaffPayrollProfiles());
    setPayslips(dbStore.getPayslips());
    setGateway(dbStore.getFinanceGatewaySettings());
    setQbLogs(dbStore.getQuickBooksSyncLogs());
    setExpenses(dbStore.getSchoolExpenses());
    setMomoVerifications(dbStore.getMobileMoneyVerifications());
    setFeeAdjustments(dbStore.getFeeAdjustments());
    setInstallmentPlans(dbStore.getInstallmentPlans());
    setBankLines(dbStore.getBankReconciliationLines());
    setZraInvoices(dbStore.getZraFiscalInvoices());
    setSystemInfo(dbStore.getSystemInfo());
  };

  useEffect(() => {
    return dbStore.subscribe(refresh);
  }, []);

  const flashNotice = (msg: string) => {
    setNotice(msg);
    window.setTimeout(() => setNotice(null), 4500);
  };

  // --- Shared Filters ---
  const [classFilter, setClassFilter] = useState<string>('all');
  const [termFilter, setTermFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [channelFilter, setChannelFilter] = useState<string>('all');

  // --- Gateway Settings Form ---
  const [gwForm, setGwForm] = useState<FinanceGatewaySettings>(gateway);
  useEffect(() => {
    setGwForm(gateway);
  }, [gateway]);

  // --- Fee Structure Form ---
  const [showStructureModal, setShowStructureModal] = useState(false);
  const [strName, setStrName] = useState('');
  const [strClassId, setStrClassId] = useState<string>('all');
  const [strTerm, setStrTerm] = useState<string>(() => dbStore.getCurrentTerm());
  const [strDueDate, setStrDueDate] = useState<string>(() => new Date().toISOString().split('T')[0]);
  const [strItems, setStrItems] = useState<FeeStructureItem[]>([
    { item_name: 'Tuition Fee', amount: 1850 },
    { item_name: 'Examination & Assessment Fee', amount: 250 },
  ]);
  const [confirmDeleteStructureId, setConfirmDeleteStructureId] = useState<string | null>(null);

  // --- Create Single / Batch Invoice Form ---
  const [showInvoiceModal, setShowInvoiceModal] = useState(false);
  const [invStudentId, setInvStudentId] = useState<string>('');
  const [invTitle, setInvTitle] = useState('');
  const [invAmount, setInvAmount] = useState('1500');
  const [invDueDate, setInvDueDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [invTerm, setInvTerm] = useState(() => dbStore.getCurrentTerm());
  const [invNotes, setInvNotes] = useState('');
  const [confirmDeleteFeeId, setConfirmDeleteFeeId] = useState<number | null>(null);

  // --- Student Fee Account Selected Student ---
  const [accountStudentId, setAccountStudentId] = useState<number>(() => students[0]?.student_id || 0);
  useEffect(() => {
    if (students.length > 0 && !students.some((s) => s.student_id === accountStudentId)) {
      setAccountStudentId(students[0].student_id);
    }
  }, [students, accountStudentId]);

  // --- Fee Reminders Form ---
  const [remStudentId, setRemStudentId] = useState<string>('');
  const [remChannel, setRemChannel] = useState<FeeReminderRecord['channel']>('Portal Notice');
  const [remMessage, setRemMessage] = useState(
    'Dear Parent/Guardian, kindly settle the outstanding school fee balance via MTN MoMo, Airtel Money, Zamtel Kwacha, or Bank Transfer to avoid report card restrictions.'
  );

  // --- Payroll & Payslips State ---
  const [showPayrollModal, setShowPayrollModal] = useState(false);
  const [editingProfileId, setEditingProfileId] = useState<string | undefined>(undefined);
  const [profTeacherId, setProfTeacherId] = useState<string>('');
  const [profName, setProfName] = useState('');
  const [profCode, setProfCode] = useState('');
  const [profRole, setProfRole] = useState('Teacher');
  const [profNrc, setProfNrc] = useState('');
  const [profTpin, setProfTpin] = useState('');
  const [profPayMethod, setProfPayMethod] = useState<StaffPayrollProfile['payment_method']>('Bank Transfer');
  const [profAccount, setProfAccount] = useState('');
  const [profBasic, setProfBasic] = useState('6500');
  const [profHousing, setProfHousing] = useState('1200');
  const [profTransport, setProfTransport] = useState('600');
  const [profResp, setProfResp] = useState('0');
  const [profPaye, setProfPaye] = useState('450');
  const [profOtherDed, setProfOtherDed] = useState('0');
  const [confirmDeleteProfId, setConfirmDeleteProfId] = useState<string | null>(null);

  const defaultPayPeriod = new Date().toISOString().slice(0, 7);
  const [payPeriod, setPayPeriod] = useState(defaultPayPeriod);

  // --- Fee Refunds Form ---
  const [showRefundForm, setShowRefundForm] = useState(false);
  const [refundFeeId, setRefundFeeId] = useState<string>('');
  const [refundAmount, setRefundAmount] = useState<string>('250');
  const [refundMethod, setRefundMethod] = useState<PaymentChannel | 'Bank Transfer' | 'Cashier Office'>('Bank Transfer');
  const [refundReason, setRefundReason] = useState<string>('Tuition overpayment / withdrawal adjustment');

  // --- Operating Expenses & Petty Cash Form ---
  const [showExpenseForm, setShowExpenseForm] = useState(false);
  const [expTitle, setExpTitle] = useState('');
  const [expCategory, setExpCategory] = useState<SchoolExpenseCategory>('Utilities & Internet');
  const [expAmount, setExpAmount] = useState('');
  const [expDate, setExpDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [expTerm] = useState(() => dbStore.getCurrentTerm());
  const [expMethod, setExpMethod] = useState<SchoolExpenseRecord['payment_method']>('Cash');
  const [expVendor, setExpVendor] = useState('');
  const [expRef, setExpRef] = useState('');
  const [expNotes, setExpNotes] = useState('');
  const [expenseCategoryFilter, setExpenseCategoryFilter] = useState<string>('all');

  // --- Fee Adjustments (Waivers, Scholarships, Bursaries, Credit Notes, Opening Balances) ---
  const [adjFeeId, setAdjFeeId] = useState<string>('');
  const [adjKind, setAdjKind] = useState<FeeAdjustmentKind>('waiver');
  const [adjMode, setAdjMode] = useState<'fixed' | 'percent'>('fixed');
  const [adjAmount, setAdjAmount] = useState<string>('200');
  const [adjPercent, setAdjPercent] = useState<string>('10');
  const [adjReason, setAdjReason] = useState<string>('Academic merit / bursary support');

  // --- Installment Plans ---
  const [planFeeId, setPlanFeeId] = useState<string>('');
  const [planFrequency, setPlanFrequency] = useState<FeeInstallmentPlan['frequency']>('Monthly');
  const [planTranches, setPlanTranches] = useState<string>('3');
  const [planStartDate, setPlanStartDate] = useState<string>(() => new Date().toISOString().slice(0, 10));

  // --- Transaction Voiding & MoMo Queue ---
  const [voidTargetTxId, setVoidTargetTxId] = useState<string | null>(null);
  const [voidReason, setVoidReason] = useState<string>('');
  const [processingMomoId, setProcessingMomoId] = useState<string | null>(null);

  // --- Bank CSV Reconciliation & Double-Entry GL ---
  const [bankCsvText, setBankCsvText] = useState<string>(
    'Date,Reference,Description,Amount\n2026-07-02,EFT-88421,Tuition Deposit,1500.00'
  );
  const [showJournalPreview, setShowJournalPreview] = useState<boolean>(false);

  // --- QuickBooks OAuth2 & ZRA VSDC Status ---
  const [qbStatus, setQbStatus] = useState<{
    configured: boolean;
    mode: 'oauth2_api_ready' | 'journal_export_mode';
    realm_id_masked?: string | null;
  } | null>(null);
  const [qbConnectInfo, setQbConnectInfo] = useState<{
    configured: boolean;
    connected: boolean;
    authorize_url?: string;
    realm_id?: string;
    message?: string;
  } | null>(null);
  const [qbPushBusy, setQbPushBusy] = useState(false);

  const [zraStatus, setZraStatus] = useState<{
    configured: boolean;
    tpin: string;
    branch_id: string;
    device_serial: string;
    mode: 'live_vsdc' | 'sandbox_preview';
  } | null>(null);
  const [zraCustName, setZraCustName] = useState('');
  const [zraCustTpin, setZraCustTpin] = useState('');
  const [zraLineDesc, setZraLineDesc] = useState('Tuition & Boarding Fees');
  const [zraLineAmount, setZraLineAmount] = useState('1500');
  const [zraTaxCat, setZraTaxCat] = useState<'exempt' | 'standard_vat' | 'zero_rated'>('exempt');
  const [zraBusyId, setZraBusyId] = useState<string | null>(null);

  useEffect(() => {
    if (section === 'quickbooks') {
      apiClient.fetchQuickBooksStatus().then((res) => {
        setQbStatus({ configured: res.configured, mode: res.mode, realm_id_masked: res.realm_id_masked });
      });
      apiClient.initQuickBooksConnect().then((res) => {
        setQbConnectInfo({
          configured: res.configured,
          connected: Boolean(res.connected),
          authorize_url: res.authorize_url,
          realm_id: res.realm_id,
          message: res.message,
        });
      });
    }
    if (section === 'zra_smart_invoice') {
      apiClient.fetchZraStatus().then((res) => {
        setZraStatus({
          configured: res.configured,
          tpin: res.tpin,
          branch_id: res.branch_id,
          device_serial: res.device_serial,
          mode: res.mode,
        });
      });
    }
  }, [section]);

  useEffect(() => {
    const onMsg = (ev: MessageEvent) => {
      if (ev.origin !== window.location.origin) return;
      if (ev.data && ev.data.type === 'qb_oauth_connected') {
        apiClient.initQuickBooksConnect().then((res) => {
          setQbConnectInfo({
            configured: res.configured,
            connected: Boolean(res.connected),
            authorize_url: res.authorize_url,
            realm_id: res.realm_id,
            message: res.message,
          });
        });
        refresh();
        flashNotice('QuickBooks Online OAuth 2.0 connection completed.');
      }
    };
    window.addEventListener('message', onMsg);
    return () => window.removeEventListener('message', onMsg);
  }, []);

  const refundableFees = useMemo(
    () => fees.filter((f) => (Number(f.paid_amount) || 0) > 0),
    [fees]
  );

  useEffect(() => {
    if (!refundFeeId && refundableFees.length > 0) {
      setRefundFeeId(String(refundableFees[0].fee_id));
    }
  }, [refundableFees, refundFeeId]);

  const handleRecordRefund = (e: React.FormEvent) => {
    e.preventDefault();
    const fid = Number(refundFeeId);
    const amt = Number(refundAmount);
    if (!fid || !amt || amt <= 0) return;
    const rec = dbStore.recordFeeRefund({
      fee_id: fid,
      amount: amt,
      reason: refundReason,
      method: refundMethod,
      refunded_by: actorName,
      status: 'processed',
    });
    if (rec) {
      setShowRefundForm(false);
      refresh();
      flashNotice(`Processed ${fmtZmw(rec.amount)} refund for ${rec.student_name} (${rec.reference}).`);
    }
  };

  const handleRecordExpense = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = parseFloat(expAmount);
    if (!expTitle.trim() || !expVendor.trim() || isNaN(amt) || amt <= 0) return;
    const rec = dbStore.addSchoolExpense({
      title: expTitle.trim(),
      category: expCategory,
      amount: amt,
      expense_date: expDate,
      term: expTerm,
      payment_method: expMethod,
      vendor_name: expVendor.trim(),
      reference_no: expRef.trim() || undefined,
      notes: expNotes.trim() || undefined,
      recorded_by: actorName,
    });
    setExpTitle('');
    setExpAmount('');
    setExpVendor('');
    setExpRef('');
    setExpNotes('');
    setShowExpenseForm(false);
    refresh();
    flashNotice(`Recorded operating expense "${rec.title}" (${fmtZmw(rec.amount)}).`);
  };

  // --- Computed Metrics ---
  const totalBilled = useMemo(() => fees.reduce((s, f) => s + (Number(f.total_amount) || 0), 0), [fees]);
  const totalCollected = useMemo(() => fees.reduce((s, f) => s + (Number(f.paid_amount) || 0), 0), [fees]);
  const totalOutstanding = Math.max(0, totalBilled - totalCollected);
  const collectionRate = totalBilled > 0 ? Math.round((totalCollected / totalBilled) * 100) : 0;

  const pnlSummary = useMemo(
    () => dbStore.getIncomeVsExpenditureSummary(termFilter === 'all' ? undefined : termFilter),
    [fees, payslips, expenses, refunds, termFilter]
  );

  const pendingMomoVerifications = useMemo(
    () => momoVerifications.filter((m) => m.status === 'pending_verification'),
    [momoVerifications]
  );

  const ledgerSummary = useMemo(
    () => dbStore.getDoubleEntryLedgerSummary(),
    [transactions, fees, expenses, payslips, feeAdjustments]
  );

  const mobileMoneyCollected = useMemo(
    () =>
      transactions
        .filter(
          (t) =>
            !t.is_voided &&
            ['MTN Mobile Money', 'Airtel Money', 'Zamtel Kwacha', 'Online Card Checkout'].includes(t.payment_channel)
        )
        .reduce((s, t) => s + (Number(t.amount) || 0), 0),
    [transactions]
  );

  const filteredFees = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return fees.filter((f) => {
      if (statusFilter !== 'all' && f.status !== statusFilter) return false;
      const feeTerm = f.term || dbStore.getCurrentTerm();
      if (termFilter !== 'all' && dbStore.normalizeTermKey(feeTerm) !== dbStore.normalizeTermKey(termFilter)) {
        return false;
      }
      const stu = students.find((s) => s.student_id === f.student_id);
      if (classFilter !== 'all' && String(stu?.class_id ?? '') !== classFilter) return false;
      if (q) {
        const hay = `${f.first_name || ''} ${f.last_name || ''} ${f.admission_no || ''} ${f.title || ''} ${f.receipt_no || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [fees, statusFilter, termFilter, classFilter, searchQuery, students]);

  const studentAccountsSummary = useMemo(() => {
    return students
      .map((st) => {
        const cls = classes.find((c) => c.class_id === st.class_id);
        const stFees = fees.filter((f) => Number(f.student_id) === Number(st.student_id));
        const billed = stFees.reduce((sum, f) => sum + (Number(f.total_amount) || 0), 0);
        const paid = stFees.reduce((sum, f) => sum + (Number(f.paid_amount) || 0), 0);
        const balance = Math.max(0, billed - paid);
        return {
          student: st,
          className: cls ? `${cls.class_name} (${cls.section})` : 'Unassigned',
          invoicesCount: stFees.length,
          billed,
          paid,
          balance,
        };
      })
      .filter((row) => {
        if (classFilter !== 'all' && String(row.student.class_id ?? '') !== classFilter) return false;
        const q = searchQuery.trim().toLowerCase();
        if (!q) return true;
        return (
          `${row.student.first_name} ${row.student.last_name}`.toLowerCase().includes(q) ||
          row.student.admission_no.toLowerCase().includes(q)
        );
      });
  }, [students, classes, fees, classFilter, searchQuery]);

  const defaultersList = useMemo(
    () => studentAccountsSummary.filter((row) => row.balance > 0).sort((a, b) => b.balance - a.balance),
    [studentAccountsSummary]
  );

  // --- Handlers ---
  const handleSaveGateway = (e: React.FormEvent) => {
    e.preventDefault();
    dbStore.updateFinanceGatewaySettings(gwForm);
    refresh();
    flashNotice('Zambian Kwacha (ZMW), Mobile Money & QuickBooks configuration saved.');
  };

  const handleSaveFeeStructure = (e: React.FormEvent) => {
    e.preventDefault();
    if (!strName.trim()) return;
    dbStore.addFeeStructure({
      name: strName.trim(),
      class_id: strClassId === 'all' ? 'all' : Number(strClassId),
      term: strTerm,
      due_date: strDueDate,
      items: strItems,
    });
    setStrName('');
    setShowStructureModal(false);
    refresh();
    flashNotice(`Fee structure "${strName.trim()}" created in ZMW.`);
  };

  const handleApplyStructure = (structureId: string) => {
    const res = dbStore.applyFeeStructureToClass(structureId);
    refresh();
    flashNotice(
      `Generated ${res.createdCount} student invoice${res.createdCount === 1 ? '' : 's'} (${res.skippedCount} already billed).`
    );
  };

  const handleCreateSingleInvoice = (e: React.FormEvent) => {
    e.preventDefault();
    if (!invStudentId || !invTitle.trim()) return;
    const amt = parseFloat(invAmount);
    if (isNaN(amt) || amt <= 0) return;
    dbStore.createFeeInvoice({
      student_id: Number(invStudentId),
      title: invTitle.trim(),
      total_amount: amt,
      due_date: invDueDate,
      term: invTerm,
      notes: invNotes.trim() || undefined,
    });
    setShowInvoiceModal(false);
    setInvTitle('');
    setInvNotes('');
    refresh();
    flashNotice('ZMW invoice issued to student ledger.');
  };

  const handleSendReminder = (e: React.FormEvent) => {
    e.preventDefault();
    if (!remMessage.trim()) return;
    if (remStudentId === '__ALL_DEFAULTERS__') {
      let count = 0;
      defaultersList.forEach((d) => {
        dbStore.sendFeeReminder({
          studentId: d.student.student_id,
          channel: remChannel,
          message: remMessage,
          sentBy: actorName,
          term: dbStore.getCurrentTerm(),
        });
        count += 1;
      });
      refresh();
      flashNotice(`Dispatched ${count} fee reminder${count === 1 ? '' : 's'} via ${remChannel}.`);
      return;
    }
    const sid = Number(remStudentId);
    if (!sid) return;
    dbStore.sendFeeReminder({
      studentId: sid,
      channel: remChannel,
      message: remMessage,
      sentBy: actorName,
      term: dbStore.getCurrentTerm(),
    });
    refresh();
    flashNotice(`Fee reminder sent via ${remChannel} and logged.`);
  };

  const handleApplyAdjustment = (e: React.FormEvent) => {
    e.preventDefault();
    const fid = Number(adjFeeId || fees[0]?.fee_id || 0);
    if (!fid) return;
    const res = dbStore.applyFeeAdjustment({
      fee_id: fid,
      kind: adjKind,
      amount: adjMode === 'fixed' ? Number(adjAmount) || 0 : 0,
      percentage: adjMode === 'percent' ? Number(adjPercent) || 0 : undefined,
      reason: adjReason,
      applied_by: actorName,
    });
    if (res.success) {
      refresh();
      flashNotice(res.message);
    } else {
      flashNotice(res.message || 'Unable to apply fee adjustment.');
    }
  };

  const handleCreateInstallmentPlan = (e: React.FormEvent) => {
    e.preventDefault();
    const unpaid = fees.filter((f) => (Number(f.total_amount) || 0) - (Number(f.paid_amount) || 0) > 0.01);
    const fid = Number(planFeeId || unpaid[0]?.fee_id || 0);
    if (!fid) return;
    const res = dbStore.createInstallmentPlan({
      fee_id: fid,
      frequency: planFrequency,
      tranches_count: Number(planTranches) || 3,
      first_due_date: planStartDate,
      created_by: actorName,
    });
    if (res.success) {
      refresh();
      flashNotice(res.message);
    } else {
      flashNotice(res.message || 'Unable to create installment plan.');
    }
  };

  const handleConfirmPendingMomo = async (verificationId: string, decision: 'approve' | 'reject') => {
    setProcessingMomoId(verificationId);
    try {
      const res = await apiClient.confirmPendingMobileMoney(verificationId, decision);
      dbStore.confirmPendingMoMoLocal({
        verification_id: verificationId,
        decision,
        fee: res.fee,
        transaction: res.transaction,
        verification: res.verification,
      });
      refresh();
      flashNotice(
        res.message ||
          (decision === 'approve'
            ? 'Mobile Money reference approved and receipt issued.'
            : 'Mobile Money reference rejected.')
      );
    } finally {
      setProcessingMomoId(null);
    }
  };

  const openPayrollEditor = (existing?: StaffPayrollProfile) => {
    if (existing) {
      setEditingProfileId(existing.profile_id);
      setProfTeacherId(existing.teacher_id ? String(existing.teacher_id) : '');
      setProfName(existing.employee_name);
      setProfCode(existing.employee_code);
      setProfRole(existing.role_title);
      setProfNrc(existing.nrc_number || '');
      setProfTpin(existing.tpin_number || '');
      setProfPayMethod(existing.payment_method);
      setProfAccount(existing.account_or_mobile);
      setProfBasic(String(existing.basic_salary));
      setProfHousing(String(existing.housing_allowance));
      setProfTransport(String(existing.transport_allowance));
      setProfResp(String(existing.responsibility_allowance));
      setProfPaye(String(existing.paye_tax));
      setProfOtherDed(String(existing.other_deductions));
    } else {
      setEditingProfileId(undefined);
      const firstUnassignedTeacher = teachers.find(
        (t) => !payrollProfiles.some((p) => Number(p.teacher_id) === Number(t.teacher_id))
      );
      if (firstUnassignedTeacher) {
        setProfTeacherId(String(firstUnassignedTeacher.teacher_id));
        setProfName(`${firstUnassignedTeacher.first_name} ${firstUnassignedTeacher.last_name}`);
        setProfCode(`EMP-${String(firstUnassignedTeacher.teacher_id).padStart(3, '0')}`);
        setProfRole(`${firstUnassignedTeacher.subject} Teacher`);
        setProfAccount(firstUnassignedTeacher.phone || '');
      } else {
        setProfTeacherId('');
        setProfName('');
        setProfCode(`EMP-${String(payrollProfiles.length + 1).padStart(3, '0')}`);
        setProfRole('Staff Member');
        setProfAccount('');
      }
      setProfNrc('');
      setProfTpin('');
      setProfPayMethod('Bank Transfer');
      setProfBasic('6500');
      setProfHousing('1200');
      setProfTransport('600');
      setProfResp('0');
      setProfPaye('450');
      setProfOtherDed('0');
    }
    setShowPayrollModal(true);
  };

  const handleSavePayrollProfile = (e: React.FormEvent) => {
    e.preventDefault();
    if (!profName.trim()) return;
    const basic = parseFloat(profBasic) || 0;
    const napsa = Number((basic * 0.05).toFixed(2));
    const nhima = Number((basic * 0.01).toFixed(2));
    dbStore.upsertStaffPayrollProfile({
      profile_id: editingProfileId,
      teacher_id: profTeacherId ? Number(profTeacherId) : undefined,
      employee_name: profName.trim(),
      employee_code: profCode.trim() || `EMP-${Date.now().toString().slice(-4)}`,
      role_title: profRole.trim() || 'Teacher',
      nrc_number: profNrc.trim() || undefined,
      tpin_number: profTpin.trim() || undefined,
      payment_method: profPayMethod,
      account_or_mobile: profAccount.trim() || 'N/A',
      basic_salary: basic,
      housing_allowance: parseFloat(profHousing) || 0,
      transport_allowance: parseFloat(profTransport) || 0,
      responsibility_allowance: parseFloat(profResp) || 0,
      napsa_deduction: napsa,
      nhima_deduction: nhima,
      paye_tax: parseFloat(profPaye) || 0,
      other_deductions: parseFloat(profOtherDed) || 0,
    });
    setShowPayrollModal(false);
    refresh();
    flashNotice(`Payroll salary structure saved for ${profName.trim()}.`);
  };

  const handleImportTeachersToPayroll = () => {
    let added = 0;
    teachers.forEach((t) => {
      if (!payrollProfiles.some((p) => Number(p.teacher_id) === Number(t.teacher_id))) {
        const basic = 6500;
        dbStore.upsertStaffPayrollProfile({
          teacher_id: t.teacher_id,
          user_id: t.user_id,
          employee_name: `${t.first_name} ${t.last_name}`.trim(),
          employee_code: `EMP-${String(t.teacher_id).padStart(3, '0')}`,
          role_title: `${t.subject || 'Subject'} Teacher`,
          payment_method: 'Bank Transfer',
          account_or_mobile: t.phone || 'Update Account',
          basic_salary: basic,
          housing_allowance: 1000,
          transport_allowance: 500,
          responsibility_allowance: 0,
          napsa_deduction: Number((basic * 0.05).toFixed(2)),
          nhima_deduction: Number((basic * 0.01).toFixed(2)),
          paye_tax: 350,
          other_deductions: 0,
        });
        added += 1;
      }
    });
    refresh();
    flashNotice(
      added > 0
        ? `Added ${added} employee${added === 1 ? '' : 's'} to payroll profiles.`
        : 'All registered employees already have payroll profiles.'
    );
  };

  const handleExportQuickBooksCsv = () => {
    const header = ['JournalNo', 'JournalDate', 'Currency', 'AccountName', 'Debits', 'Credits', 'Description', 'Name'].join(',');
    const rows: string[] = [header];
    transactions
      .filter((tx) => !tx.is_voided)
      .forEach((tx, i) => {
      const dateStr = tx.timestamp.slice(0, 10);
      const jNo = `FEE-${i + 1}`;
      const assetAcct = ['MTN Mobile Money', 'Airtel Money', 'Zamtel Kwacha', 'Online Card Checkout'].includes(tx.payment_channel)
        ? gwForm.quickbooks_mobile_money_account
        : gwForm.quickbooks_cash_bank_account;
      rows.push(
        [jNo, dateStr, 'ZMW', assetAcct, tx.amount.toFixed(2), '0.00', `${tx.invoice_title} (${tx.payment_channel})`, tx.student_name]
          .map(escapeCsv)
          .join(',')
      );
      rows.push(
        [jNo, dateStr, 'ZMW', gwForm.quickbooks_tuition_income_account, '0.00', tx.amount.toFixed(2), `${tx.invoice_title} Ref ${tx.reference_no}`, tx.student_name]
          .map(escapeCsv)
          .join(',')
      );
    });
    payslips
      .filter((p) => p.status === 'paid')
      .forEach((ps, i) => {
        const dateStr = (ps.paid_at || ps.created_at).slice(0, 10);
        const jNo = `PAY-${i + 1}`;
        rows.push(
          [jNo, dateStr, 'ZMW', gwForm.quickbooks_payroll_expense_account, ps.gross_pay.toFixed(2), '0.00', `Payroll ${ps.pay_period}`, ps.employee_name]
            .map(escapeCsv)
            .join(',')
        );
        rows.push(
          [jNo, dateStr, 'ZMW', gwForm.quickbooks_cash_bank_account, '0.00', ps.net_pay.toFixed(2), `Net Salary ${ps.pay_period}`, ps.employee_name]
            .map(escapeCsv)
            .join(',')
        );
        if (ps.total_deductions > 0) {
          rows.push(
            [jNo, dateStr, 'ZMW', gwForm.quickbooks_napsa_liability_account, '0.00', ps.total_deductions.toFixed(2), `NAPSA/NHIMA/PAYE ${ps.pay_period}`, ps.employee_name]
              .map(escapeCsv)
              .join(',')
          );
        }
      });

    triggerFileDownload(`QuickBooks_ZMW_Journal_${new Date().toISOString().slice(0, 10)}.csv`, rows.join('\n'));
    dbStore.recordQuickBooksSync({ format: 'QuickBooks Online CSV', syncedBy: actorName });
    refresh();
    flashNotice('QuickBooks Online CSV journal exported & sync logged.');
  };

  const handleExportQuickBooksIif = () => {
    const lines = [
      '!TRNS\tTRNSTYPE\tDATE\tACCNT\tNAME\tAMOUNT\tMEMO',
      '!SPL\tTRNSTYPE\tDATE\tACCNT\tNAME\tAMOUNT\tMEMO',
      '!ENDTRNS',
    ];
    transactions
      .filter((tx) => !tx.is_voided)
      .forEach((tx) => {
      const dt = tx.timestamp.slice(0, 10);
      const assetAcct = ['MTN Mobile Money', 'Airtel Money', 'Zamtel Kwacha', 'Online Card Checkout'].includes(tx.payment_channel)
        ? gwForm.quickbooks_mobile_money_account
        : gwForm.quickbooks_cash_bank_account;
      lines.push(`TRNS\tGENERAL JOURNAL\t${dt}\t${assetAcct}\t${tx.student_name}\t${tx.amount.toFixed(2)}\t${tx.invoice_title} (${tx.payment_channel})`);
      lines.push(`SPL\tGENERAL JOURNAL\t${dt}\t${gwForm.quickbooks_tuition_income_account}\t${tx.student_name}\t-${tx.amount.toFixed(2)}\tRef ${tx.reference_no}`);
      lines.push('ENDTRNS');
    });
    triggerFileDownload(`QuickBooks_Desktop_ZMW_${new Date().toISOString().slice(0, 10)}.iif`, lines.join('\n'), 'text/plain;charset=utf-8;');
    dbStore.recordQuickBooksSync({ format: 'QuickBooks Desktop IIF', syncedBy: actorName });
    refresh();
    flashNotice('QuickBooks Desktop (.IIF) batch exported & logged.');
  };

  const handlePushQuickBooksLive = async () => {
    const activeTxs = transactions.filter((tx) => !tx.is_voided).slice(0, 25);
    if (activeTxs.length === 0) {
      flashNotice('No posted fee transactions available to push to QuickBooks.');
      return;
    }
    const lines = activeTxs.flatMap((tx) => {
      const assetAcct = ['MTN Mobile Money', 'Airtel Money', 'Zamtel Kwacha', 'Online Card Checkout'].includes(tx.payment_channel)
        ? gwForm.quickbooks_mobile_money_account
        : gwForm.quickbooks_cash_bank_account;
      return [
        {
          description: `${tx.student_name} - ${tx.invoice_title} (${tx.reference_no})`,
          amount: tx.amount,
          posting_type: 'Debit' as const,
          account_name: assetAcct,
        },
        {
          description: `${tx.student_name} - Tuition Income`,
          amount: tx.amount,
          posting_type: 'Credit' as const,
          account_name: gwForm.quickbooks_tuition_income_account,
        },
      ];
    });
    setQbPushBusy(true);
    try {
      const res = await apiClient.pushQuickBooksJournal({
        lines,
        txn_date: new Date().toISOString().split('T')[0],
        private_note: `Synced by ${actorName} (${activeTxs.length} fee settlements)`,
      });
      if (res.success) {
        dbStore.recordQuickBooksSync({ format: 'QuickBooks Journal Sync', syncedBy: actorName });
        refresh();
      }
      flashNotice(res.message || 'QuickBooks journal sync completed.');
    } finally {
      setQbPushBusy(false);
    }
  };

  const handleFiscalizeFeeTransaction = async (tx: FeeTransaction) => {
    setZraBusyId(tx.transaction_id);
    try {
      const res = await apiClient.fiscalizeZraInvoice({
        source_type: 'fee_transaction',
        source_id: tx.transaction_id,
        customer_name: tx.student_name,
        tpin: gwForm.zra_tpin,
        branch_id: gwForm.zra_branch_id,
        device_serial: gwForm.zra_device_serial,
        lines: [
          {
            description: `${tx.invoice_title} (${tx.term})`,
            amount_zmw: tx.amount,
            tax_category: 'exempt',
          },
        ],
      });
      if (res.success && res.invoice) {
        dbStore.recordZraFiscalInvoice(res.invoice);
        refresh();
      }
      flashNotice(res.message || 'ZRA Smart Invoice request processed.');
    } finally {
      setZraBusyId(null);
    }
  };

  const handleIssueManualZraInvoice = async (e: React.FormEvent) => {
    e.preventDefault();
    const amt = parseFloat(zraLineAmount);
    if (!zraCustName.trim() || !zraLineDesc.trim() || isNaN(amt) || amt <= 0) {
      flashNotice('Enter customer name, description, and positive ZMW amount.');
      return;
    }
    setZraBusyId('manual');
    try {
      const res = await apiClient.fiscalizeZraInvoice({
        source_type: 'manual_invoice',
        source_id: `man_${Date.now()}`,
        customer_name: zraCustName.trim(),
        customer_tpin: zraCustTpin.trim() || undefined,
        tpin: gwForm.zra_tpin,
        branch_id: gwForm.zra_branch_id,
        device_serial: gwForm.zra_device_serial,
        lines: [{ description: zraLineDesc.trim(), amount_zmw: amt, tax_category: zraTaxCat }],
      });
      if (res.success && res.invoice) {
        dbStore.recordZraFiscalInvoice(res.invoice);
        setZraCustName('');
        setZraCustTpin('');
        refresh();
      }
      flashNotice(res.message || 'Issued ZRA Smart Invoice.');
    } finally {
      setZraBusyId(null);
    }
  };

  const sectionTabs: { id: FinanceSectionKey; label: string }[] = [
    { id: 'finance', label: 'Finance' },
    { id: 'fee_structure', label: 'Fee structure' },
    { id: 'fee_collection', label: 'Fee collection' },
    { id: 'fee_transactions', label: 'Fee transactions' },
    { id: 'student_fee_accounts', label: 'Student fee accounts' },
    { id: 'fee_defaulters', label: 'Fee defaulters' },
    { id: 'fee_invoices', label: 'Fee invoices' },
    { id: 'fee_reminders', label: 'Fee reminders' },
    { id: 'payroll', label: 'Payroll' },
    { id: 'payslips', label: 'Payslip processing' },
    { id: 'financial_reports', label: 'Financial reports' },
    { id: 'quickbooks', label: 'QuickBooks integration' },
    { id: 'zra_smart_invoice', label: 'ZRA Smart Invoice' },
  ];

  return (
    <div className="space-y-5">
      {notice && (
        <div className="px-4 py-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-medium flex items-center justify-between">
          <span className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{notice}</span>
          </span>
          <button type="button" onClick={() => setNotice(null)} className="text-slate-400 hover:text-slate-700 cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Horizontal Module Bar for Quick Switching Within Accounts & Finance */}
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-2xs">
        <div className="h-1 bg-gradient-to-r from-emerald-600 via-teal-500 to-emerald-500" />
        <div className="px-4 py-3 bg-gradient-to-r from-emerald-50/75 via-white to-white flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-emerald-600 text-white flex items-center justify-center shadow-xs shrink-0">
              <Wallet className="w-4 h-4" />
            </div>
            <div>
              <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-700">
                Accounts &amp; Financial Management (ZMW)
              </div>
              <h2 className="text-base font-bold text-slate-900">
                {sectionTabs.find((s) => s.id === section)?.label || 'Finance & Tuition Ledger'}
              </h2>
            </div>
          </div>
          <div className="text-xs font-mono font-semibold text-emerald-800 tabular-nums">
            Collection Rate: {collectionRate}%
          </div>
        </div>
        <div className="border-t border-slate-200/80 px-3 py-2 flex flex-wrap items-center gap-1.5 bg-white">
          {sectionTabs.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => onSelectSection(t.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold border whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                section === t.id
                  ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
                  : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-emerald-50 hover:text-emerald-900'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {/* 1. FINANCE OVERVIEW & ZMW MOBILE MONEY SETTINGS */}
      {section === 'finance' && (
        <div className="space-y-5">
          <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
            <div className="p-4 bg-gradient-to-br from-slate-50 to-white rounded-xl border border-slate-200">
              <div className="text-xs text-slate-600 font-medium">Total Billed (ZMW)</div>
              <div className="text-xl font-bold text-slate-900 font-mono tabular-nums mt-1">{fmtZmw(totalBilled)}</div>
              <div className="text-[11px] text-slate-500 mt-1">{fees.length} invoices</div>
            </div>
            <div className="p-4 bg-gradient-to-br from-emerald-50/70 to-white rounded-xl border border-emerald-200/80">
              <div className="text-xs text-emerald-800 font-medium">Fees Collected</div>
              <div className="text-xl font-bold text-emerald-700 font-mono tabular-nums mt-1">{fmtZmw(totalCollected)}</div>
              <div className="text-[11px] text-emerald-700 mt-1">{collectionRate}% collected</div>
            </div>
            <div className="p-4 bg-gradient-to-br from-rose-50/70 to-white rounded-xl border border-rose-200/80">
              <div className="text-xs text-rose-800 font-medium">Outstanding Balance</div>
              <div className="text-xl font-bold text-rose-700 font-mono tabular-nums mt-1">{fmtZmw(totalOutstanding)}</div>
              <div className="text-[11px] text-rose-600 mt-1">{defaultersList.length} defaulters</div>
            </div>
            <div className="p-4 bg-gradient-to-br from-indigo-50/70 to-white rounded-xl border border-indigo-200/80">
              <div className="text-xs text-indigo-800 font-medium">Mobile &amp; Online Receipts</div>
              <div className="text-xl font-bold text-indigo-700 font-mono tabular-nums mt-1">{fmtZmw(mobileMoneyCollected)}</div>
              <div className="text-[11px] text-indigo-600 mt-1">MoMo / Airtel / Zamtel / Card</div>
            </div>
            <div className="p-4 bg-gradient-to-br from-amber-50/70 to-white rounded-xl border border-amber-200/80">
              <div className="text-xs text-amber-900 font-medium">Expenditure &amp; Payroll</div>
              <div className="text-xl font-bold text-amber-800 font-mono tabular-nums mt-1">{fmtZmw(pnlSummary.total_expenditure)}</div>
              <div className="text-[11px] mt-1 font-mono font-semibold text-slate-600">
                Net: <span className={pnlSummary.net_surplus_deficit >= 0 ? 'text-emerald-700' : 'text-rose-700'}>{fmtZmw(pnlSummary.net_surplus_deficit)}</span>
              </div>
            </div>
          </div>

          <form onSubmit={handleSaveGateway} className="bg-white rounded-xl border border-slate-200 p-5 space-y-4 text-xs">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900">Zambian Kwacha (ZMW), Mobile Money &amp; Online Payments Setup</h3>
                <p className="text-xs text-slate-500">
                  Configure MTN Mobile Money, Airtel Money, Zamtel Kwacha, Online Card Checkout, and Bank details shown on invoices and parent portals.
                </p>
              </div>
              <button
                type="submit"
                className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white font-semibold rounded-lg cursor-pointer whitespace-nowrap shrink-0"
              >
                Save Payment Channels
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="p-3.5 rounded-lg border border-slate-200 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-900">MTN Mobile Money (MoMo)</span>
                  <input
                    type="checkbox"
                    checked={gwForm.mtn_momo_enabled}
                    onChange={(e) => setGwForm({ ...gwForm, mtn_momo_enabled: e.target.checked })}
                  />
                </div>
                <input
                  type="text"
                  placeholder="Merchant / Till Code"
                  value={gwForm.mtn_momo_merchant_code}
                  onChange={(e) => setGwForm({ ...gwForm, mtn_momo_merchant_code: e.target.value })}
                  className="w-full px-3 py-1.5 border border-slate-200 rounded-lg font-mono"
                />
                <input
                  type="text"
                  placeholder="Registered Account Name"
                  value={gwForm.mtn_momo_account_name}
                  onChange={(e) => setGwForm({ ...gwForm, mtn_momo_account_name: e.target.value })}
                  className="w-full px-3 py-1.5 border border-slate-200 rounded-lg"
                />
              </div>

              <div className="p-3.5 rounded-lg border border-slate-200 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-900">Airtel Money</span>
                  <input
                    type="checkbox"
                    checked={gwForm.airtel_money_enabled}
                    onChange={(e) => setGwForm({ ...gwForm, airtel_money_enabled: e.target.checked })}
                  />
                </div>
                <input
                  type="text"
                  placeholder="Merchant / Till Code"
                  value={gwForm.airtel_money_merchant_code}
                  onChange={(e) => setGwForm({ ...gwForm, airtel_money_merchant_code: e.target.value })}
                  className="w-full px-3 py-1.5 border border-slate-200 rounded-lg font-mono"
                />
                <input
                  type="text"
                  placeholder="Registered Account Name"
                  value={gwForm.airtel_money_account_name}
                  onChange={(e) => setGwForm({ ...gwForm, airtel_money_account_name: e.target.value })}
                  className="w-full px-3 py-1.5 border border-slate-200 rounded-lg"
                />
              </div>

              <div className="p-3.5 rounded-lg border border-slate-200 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-900">Zamtel Kwacha &amp; Online Card</span>
                  <input
                    type="checkbox"
                    checked={gwForm.zamtel_kwacha_enabled}
                    onChange={(e) => setGwForm({ ...gwForm, zamtel_kwacha_enabled: e.target.checked })}
                  />
                </div>
                <input
                  type="text"
                  placeholder="Zamtel Kwacha Code"
                  value={gwForm.zamtel_kwacha_merchant_code}
                  onChange={(e) => setGwForm({ ...gwForm, zamtel_kwacha_merchant_code: e.target.value })}
                  className="w-full px-3 py-1.5 border border-slate-200 rounded-lg font-mono"
                />
                <input
                  type="text"
                  placeholder="Online Checkout Label"
                  value={gwForm.online_checkout_label}
                  onChange={(e) => setGwForm({ ...gwForm, online_checkout_label: e.target.value })}
                  className="w-full px-3 py-1.5 border border-slate-200 rounded-lg"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
              <div>
                <label className="block font-medium text-slate-700 mb-1">Bank Name</label>
                <input
                  type="text"
                  value={gwForm.bank_name}
                  onChange={(e) => setGwForm({ ...gwForm, bank_name: e.target.value })}
                  className="w-full px-3 py-1.5 border border-slate-200 rounded-lg"
                />
              </div>
              <div>
                <label className="block font-medium text-slate-700 mb-1">Bank Account Number (ZMW)</label>
                <input
                  type="text"
                  value={gwForm.bank_account_number}
                  onChange={(e) => setGwForm({ ...gwForm, bank_account_number: e.target.value })}
                  className="w-full px-3 py-1.5 border border-slate-200 rounded-lg font-mono"
                />
              </div>
              <div>
                <label className="block font-medium text-slate-700 mb-1">Bank Branch</label>
                <input
                  type="text"
                  value={gwForm.bank_branch}
                  onChange={(e) => setGwForm({ ...gwForm, bank_branch: e.target.value })}
                  className="w-full px-3 py-1.5 border border-slate-200 rounded-lg"
                />
              </div>
            </div>
          </form>
        </div>
      )}

      {/* 2. FEE STRUCTURE */}
      {section === 'fee_structure' && (
        <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-bold text-slate-900">Class Fee Structures (ZMW)</h3>
              <p className="text-xs text-slate-500">
                Define tuition, exam, PTA, and laboratory fee schedules per class and generate invoices in bulk.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowStructureModal(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold rounded-lg cursor-pointer whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4" />
              <span>Create Fee Structure</span>
            </button>
          </div>

          {structures.length === 0 ? (
            <div className="p-8 text-center border border-dashed border-slate-200 rounded-xl text-xs text-slate-500 space-y-2">
              <p>No class fee structures configured yet.</p>
              <button
                type="button"
                onClick={() => setShowStructureModal(true)}
                className="px-3.5 py-1.5 bg-slate-900 text-white font-semibold rounded-lg cursor-pointer"
              >
                Create First Fee Structure
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {structures.map((st) => (
                <div key={st.structure_id} className="p-4 rounded-xl border border-slate-200 space-y-3 text-xs">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="font-bold text-slate-900 text-sm">{st.name}</div>
                      <div className="text-[11px] text-slate-500 mt-0.5">
                        {st.class_name} · {st.term} · Due {st.due_date}
                      </div>
                    </div>
                    <div className="text-right font-mono tabular-nums font-bold text-sm text-emerald-700">
                      {fmtZmw(st.total_amount)}
                    </div>
                  </div>
                  <div className="divide-y divide-slate-100 border-t border-b border-slate-100 py-1">
                    {st.items.map((it, idx) => (
                      <div key={idx} className="py-1 flex justify-between text-slate-700">
                        <span>{it.item_name}</span>
                        <span className="font-mono tabular-nums">{fmtZmw(it.amount)}</span>
                      </div>
                    ))}
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => handleApplyStructure(st.structure_id)}
                      className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white font-semibold rounded-lg cursor-pointer"
                    >
                      Apply &amp; Bill Class Pupils
                    </button>
                    {confirmDeleteStructureId === st.structure_id ? (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            dbStore.deleteFeeStructure(st.structure_id);
                            setConfirmDeleteStructureId(null);
                            refresh();
                          }}
                          className="px-2.5 py-1 bg-rose-600 text-white rounded font-semibold cursor-pointer"
                        >
                          Confirm Delete
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteStructureId(null)}
                          className="px-2 py-1 border border-slate-200 rounded cursor-pointer"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteStructureId(st.structure_id)}
                        className="p-1.5 text-slate-400 hover:text-rose-600 cursor-pointer"
                        title="Delete fee structure"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* 3. FEE COLLECTION & 7. FEE INVOICES */}
      {(section === 'fee_collection' || section === 'fee_invoices') && (
        <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-bold text-slate-900">
                {section === 'fee_collection' ? 'Fee Collection & ZMW Payments' : 'Student Fee Invoices (ZMW)'}
              </h3>
              <p className="text-xs text-slate-500">
                {section === 'fee_collection'
                  ? 'Collect tuition via Cash, MTN Mobile Money, Airtel Money, Zamtel Kwacha, Online Card, or Bank EFT.'
                  : 'Issue individual or class payment invoices, inspect ZMW fee breakdowns, and print official invoices.'}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <button
                type="button"
                onClick={() => {
                  setInvStudentId(students[0]?.student_id ? String(students[0].student_id) : '');
                  setShowInvoiceModal(true);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-900 hover:bg-slate-800 text-white font-semibold rounded-lg cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Issue ZMW Invoice</span>
              </button>
              <button
                type="button"
                onClick={() => onSelectSection('fee_structure')}
                className="px-3 py-1.5 border border-slate-200 hover:bg-slate-50 text-slate-700 font-medium rounded-lg cursor-pointer"
              >
                Batch Bill via Fee Structure
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                placeholder="Search student, admission no, invoice, receipt..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-8 pr-3 py-1.5 border border-slate-200 rounded-lg"
              />
            </div>
            <select
              value={classFilter}
              onChange={(e) => setClassFilter(e.target.value)}
              className="px-3 py-1.5 border border-slate-200 rounded-lg font-medium"
            >
              <option value="all">All Classes</option>
              {classes.map((c) => (
                <option key={c.class_id} value={String(c.class_id)}>
                  {c.class_name} ({c.section})
                </option>
              ))}
            </select>
            <YearTermSelector
              value={termFilter}
              onChange={setTermFilter}
              allowAll
              allLabel="All Terms"
              compact
              selectClassName="px-3 py-1.5 border border-slate-200 rounded-lg font-medium bg-white"
            />
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-3 py-1.5 border border-slate-200 rounded-lg"
            >
              <option value="all">All Statuses</option>
              <option value="paid">Paid</option>
              <option value="partial">Partial</option>
              <option value="unpaid">Unpaid</option>
            </select>
          </div>

          <div className="overflow-x-auto border border-slate-200 rounded-lg">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold uppercase tracking-wider text-[10px]">
                  <th className="py-2.5 px-3">Student &amp; Class</th>
                  <th className="py-2.5 px-3">Invoice &amp; Term</th>
                  <th className="py-2.5 px-3 text-right">Billed (K)</th>
                  <th className="py-2.5 px-3 text-right">Paid (K)</th>
                  <th className="py-2.5 px-3 text-right">Balance (K)</th>
                  <th className="py-2.5 px-3 text-center">Status</th>
                  <th className="py-2.5 px-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredFees.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-8 text-center text-slate-500">
                      No matching fee invoices found.
                    </td>
                  </tr>
                ) : (
                  filteredFees.map((f) => {
                    const feeStu = students.find((s) => s.student_id === f.student_id);
                    const feeCls = feeStu ? classes.find((c) => c.class_id === feeStu.class_id) : undefined;
                    const bal = Math.max(0, (Number(f.total_amount) || 0) - (Number(f.paid_amount) || 0));
                    return (
                      <tr key={f.fee_id} className="hover:bg-slate-50/60">
                        <td className="py-2.5 px-3">
                          <div className="font-semibold text-slate-900">
                            {f.first_name} {f.last_name}
                          </div>
                          <div className="text-[11px] text-slate-500 font-mono">
                            {f.admission_no}
                            {feeCls ? ` · ${feeCls.class_name} (${feeCls.section})` : ''}
                          </div>
                        </td>
                        <td className="py-2.5 px-3">
                          <div className="font-medium text-slate-800">{f.title}</div>
                          <div className="text-[10px] font-mono text-slate-500">
                            {f.term || dbStore.getCurrentTerm()} · Due {f.due_date}
                          </div>
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums font-semibold">
                          {fmtZmw(f.total_amount)}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums font-bold text-emerald-700">
                          {fmtZmw(f.paid_amount)}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums font-semibold text-rose-700">
                          {fmtZmw(bal)}
                        </td>
                        <td className="py-2.5 px-3 text-center">
                          <span
                            className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                              f.status === 'paid'
                                ? 'bg-emerald-100 text-emerald-800'
                                : f.status === 'partial'
                                ? 'bg-amber-100 text-amber-800'
                                : 'bg-rose-100 text-rose-800'
                            }`}
                          >
                            {f.status}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 text-right space-x-1 whitespace-nowrap">
                          {f.status !== 'paid' && (
                            <button
                              type="button"
                              onClick={() => setSelectedFeeForPayment(f)}
                              className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-500 text-white rounded font-semibold text-[11px] cursor-pointer"
                            >
                              Collect Pay
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => setInvoiceToPrint(f)}
                            className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded font-medium text-[11px] cursor-pointer"
                          >
                            Invoice
                          </button>
                          {Number(f.paid_amount || 0) > 0 && (
                            <button
                              type="button"
                              onClick={() => setSelectedFeeForReceipt(f)}
                              className="px-2.5 py-1 bg-indigo-50 hover:bg-indigo-100 text-indigo-800 rounded font-medium text-[11px] cursor-pointer"
                            >
                              Receipt
                            </button>
                          )}
                          {section === 'fee_invoices' && Number(f.paid_amount || 0) === 0 && (
                            confirmDeleteFeeId === f.fee_id ? (
                              <button
                                type="button"
                                onClick={() => {
                                  dbStore.deleteFeeInvoice(f.fee_id);
                                  setConfirmDeleteFeeId(null);
                                  refresh();
                                }}
                                className="px-2 py-1 bg-rose-600 text-white rounded font-semibold text-[11px] cursor-pointer"
                              >
                                Confirm
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteFeeId(f.fee_id)}
                                className="p-1 text-slate-400 hover:text-rose-600 cursor-pointer align-middle"
                                title="Void unpaid invoice"
                              >
                                <Trash2 className="w-3.5 h-3.5 inline" />
                              </button>
                            )
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 4. FEE TRANSACTIONS */}
      {section === 'fee_transactions' && (
        <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-bold text-slate-900">ZMW Fee Transactions Ledger</h3>
              <p className="text-xs text-slate-500">
                Complete audit trail of Cash, MTN Mobile Money, Airtel Money, Zamtel Kwacha, Bank, and Card settlements.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <select
                value={channelFilter}
                onChange={(e) => setChannelFilter(e.target.value)}
                className="px-3 py-1.5 border border-slate-200 rounded-lg font-medium"
              >
                <option value="all">All Channels</option>
                <option value="MTN Mobile Money">MTN Mobile Money</option>
                <option value="Airtel Money">Airtel Money</option>
                <option value="Zamtel Kwacha">Zamtel Kwacha</option>
                <option value="Online Card Checkout">Online Card Checkout</option>
                <option value="Bank Transfer / EFT">Bank Transfer / EFT</option>
                <option value="Cash">Cash</option>
                <option value="Cheque">Cheque</option>
              </select>
              <button
                type="button"
                onClick={() => {
                  const rows = [
                    ['Date', 'Reference', 'Student', 'Admission No', 'Invoice', 'Channel', 'Amount (ZMW)', 'Recorded By'].join(','),
                    ...transactions.map((t) =>
                      [t.timestamp.slice(0, 16), t.reference_no, t.student_name, t.admission_no, t.invoice_title, t.payment_channel, t.amount.toFixed(2), t.recorded_by]
                        .map(escapeCsv)
                        .join(',')
                    ),
                  ];
                  triggerFileDownload(`Fee_Transactions_ZMW_${new Date().toISOString().slice(0, 10)}.csv`, rows.join('\n'));
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-slate-200 hover:bg-slate-50 rounded-lg font-semibold cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Export CSV</span>
              </button>
            </div>
          </div>

          <div className="overflow-x-auto border border-slate-200 rounded-lg">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold uppercase tracking-wider text-[10px]">
                  <th className="py-2.5 px-3">Date &amp; Ref</th>
                  <th className="py-2.5 px-3">Student</th>
                  <th className="py-2.5 px-3">Invoice / Term</th>
                  <th className="py-2.5 px-3">Channel &amp; Payer</th>
                  <th className="py-2.5 px-3 text-right">Amount (ZMW)</th>
                  <th className="py-2.5 px-3">Recorded By</th>
                  <th className="py-2.5 px-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {transactions
                  .filter((t) => channelFilter === 'all' || t.payment_channel === channelFilter)
                  .map((tx) => (
                    <tr key={tx.transaction_id} className={`hover:bg-slate-50/60 ${tx.is_voided ? 'opacity-65 bg-rose-50/40' : ''}`}>
                      <td className="py-2.5 px-3 font-mono text-[11px] text-slate-700">
                        <div className={`font-semibold ${tx.is_voided ? 'line-through' : ''}`}>{tx.reference_no}</div>
                        <div className="text-slate-500">{tx.timestamp.slice(0, 16).replace('T', ' ')}</div>
                      </td>
                      <td className="py-2.5 px-3">
                        <div className="font-semibold text-slate-900">{tx.student_name}</div>
                        <div className="text-[11px] text-slate-500 font-mono">{tx.admission_no}</div>
                      </td>
                      <td className="py-2.5 px-3">
                        <div className="text-slate-800 font-medium">{tx.invoice_title}</div>
                        <div className="text-[10px] text-slate-500">{tx.term}</div>
                      </td>
                      <td className="py-2.5 px-3">
                        <div className="font-semibold text-indigo-800">{tx.payment_channel}</div>
                        {tx.payer_phone_or_account && (
                          <div className="text-[10px] font-mono text-slate-500">{tx.payer_phone_or_account}</div>
                        )}
                      </td>
                      <td className={`py-2.5 px-3 text-right font-mono tabular-nums font-bold ${tx.is_voided ? 'line-through text-rose-600' : 'text-emerald-700'}`}>
                        {fmtZmw(tx.amount)}
                      </td>
                      <td className="py-2.5 px-3 text-slate-600">
                        <div>{tx.recorded_by}</div>
                        {tx.is_voided && (
                          <div className="text-[10px] font-bold text-rose-700 uppercase">
                            VOIDED{tx.void_reason ? `: ${tx.void_reason}` : ''}
                          </div>
                        )}
                      </td>
                      <td className="py-2.5 px-3 text-right whitespace-nowrap">
                        {tx.is_voided ? (
                          <span className="px-2 py-0.5 rounded bg-rose-100 text-rose-800 text-[10px] font-bold uppercase">
                            Reversed
                          </span>
                        ) : voidTargetTxId === tx.transaction_id ? (
                          <div className="flex items-center justify-end gap-1">
                            <input
                              type="text"
                              value={voidReason}
                              onChange={(e) => setVoidReason(e.target.value)}
                              placeholder="Void reason..."
                              className="w-28 px-2 py-1 border border-slate-300 rounded text-[11px]"
                            />
                            <button
                              type="button"
                              onClick={() => {
                                const res = dbStore.voidFeeTransaction({
                                  transaction_id: tx.transaction_id,
                                  reason: voidReason || 'Bursar reversal',
                                  voided_by: actorName,
                                });
                                setVoidTargetTxId(null);
                                setVoidReason('');
                                refresh();
                                flashNotice(res.message);
                              }}
                              className="px-2 py-1 bg-rose-600 text-white rounded text-[10px] font-bold cursor-pointer"
                            >
                              Confirm
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setVoidTargetTxId(null);
                                setVoidReason('');
                              }}
                              className="px-1.5 py-1 border border-slate-200 rounded text-[10px] cursor-pointer"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <div className="inline-flex items-center gap-1.5">
                            {zraInvoices.some((z) => z.source_type === 'fee_transaction' && z.source_id === tx.transaction_id) ? (
                              <span className="px-2 py-0.5 rounded bg-emerald-50 border border-emerald-200 text-emerald-800 text-[10px] font-bold">
                                ZRA Issued
                              </span>
                            ) : (
                              <button
                                type="button"
                                disabled={zraBusyId === tx.transaction_id}
                                onClick={() => handleFiscalizeFeeTransaction(tx)}
                                className="px-2 py-1 border border-slate-200 text-slate-700 hover:bg-slate-50 rounded text-[11px] font-semibold cursor-pointer disabled:opacity-50"
                              >
                                {zraBusyId === tx.transaction_id ? '...' : 'ZRA'}
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => {
                                setVoidTargetTxId(tx.transaction_id);
                                setVoidReason('');
                              }}
                              className="px-2.5 py-1 border border-rose-200 text-rose-700 hover:bg-rose-50 rounded text-[11px] font-semibold cursor-pointer"
                            >
                              Void
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  ))}
                {transactions.length === 0 && (
                  <tr>
                    <td colSpan={7} className="py-8 text-center text-slate-500">
                      No payment transactions recorded yet. Post a fee payment in Fee Collection to populate the ledger.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {/* Fee Refunds Management Panel */}
          <div className="pt-4 border-t border-slate-200 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h4 className="text-sm font-bold text-slate-900">Fee Refunds &amp; Credit Reversals</h4>
                <p className="text-xs text-slate-500">
                  Issue ZMW tuition/fee refunds for overpayments or withdrawals and sync balances on learner &amp; parent portals.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowRefundForm((v) => !v)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold cursor-pointer shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{showRefundForm ? 'Close Refund Form' : 'Issue Fee Refund'}</span>
              </button>
            </div>

            {showRefundForm && (
              <form onSubmit={handleRecordRefund} className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-3 text-xs">
                <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">Paid Invoice</label>
                    <select
                      value={refundFeeId}
                      onChange={(e) => setRefundFeeId(e.target.value)}
                      required
                      className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white"
                    >
                      {refundableFees.length === 0 && <option value="">No paid invoices available</option>}
                      {refundableFees.map((f) => (
                        <option key={f.fee_id} value={String(f.fee_id)}>
                          {f.first_name} {f.last_name} — {f.title} (Paid {fmtZmw(f.paid_amount)})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">Refund Amount (ZMW)</label>
                    <input
                      type="number"
                      min={1}
                      step="0.01"
                      required
                      value={refundAmount}
                      onChange={(e) => setRefundAmount(e.target.value)}
                      className="w-full px-3 py-2 border border-slate-200 rounded-lg font-mono bg-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">Refund Method</label>
                    <select
                      value={refundMethod}
                      onChange={(e) => setRefundMethod(e.target.value as PaymentChannel | 'Bank Transfer' | 'Cashier Office')}
                      className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white"
                    >
                      <option value="Bank Transfer">Bank Transfer</option>
                      <option value="MTN Mobile Money">MTN Mobile Money</option>
                      <option value="Airtel Money">Airtel Money</option>
                      <option value="Zamtel Kwacha">Zamtel Kwacha</option>
                      <option value="Cashier Office">Cashier Office</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">Reason</label>
                    <input
                      type="text"
                      required
                      value={refundReason}
                      onChange={(e) => setRefundReason(e.target.value)}
                      className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white"
                    />
                  </div>
                </div>
                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={refundableFees.length === 0}
                    className="px-4 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white font-semibold cursor-pointer"
                  >
                    Record Refund
                  </button>
                </div>
              </form>
            )}

            <div className="overflow-x-auto border border-slate-200 rounded-lg">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold uppercase tracking-wider text-[10px]">
                    <th className="py-2.5 px-3">Date &amp; Ref</th>
                    <th className="py-2.5 px-3">Student</th>
                    <th className="py-2.5 px-3">Method &amp; Reason</th>
                    <th className="py-2.5 px-3 text-right">Amount (ZMW)</th>
                    <th className="py-2.5 px-3">Status</th>
                    <th className="py-2.5 px-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {refunds.map((rf) => (
                    <tr key={rf.refund_id} className="hover:bg-slate-50/60">
                      <td className="py-2.5 px-3 font-mono text-[11px] text-slate-700">
                        <div className="font-semibold">{rf.reference}</div>
                        <div className="text-slate-500">{rf.refunded_at.slice(0, 10)}</div>
                      </td>
                      <td className="py-2.5 px-3">
                        <div className="font-semibold text-slate-900">{rf.student_name}</div>
                        <div className="text-[11px] font-mono text-slate-500">{rf.admission_no}</div>
                      </td>
                      <td className="py-2.5 px-3">
                        <div className="font-medium text-slate-800">{rf.method}</div>
                        <div className="text-[11px] text-slate-500">{rf.reason}</div>
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums font-bold text-rose-700">
                        -{fmtZmw(rf.amount)}
                      </td>
                      <td className="py-2.5 px-3">
                        <span
                          className={`px-2 py-0.5 rounded-md border text-[10px] font-bold uppercase ${
                            rf.status === 'processed'
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              : rf.status === 'pending'
                              ? 'bg-amber-50 text-amber-800 border-amber-200'
                              : 'bg-slate-100 text-slate-600 border-slate-200'
                          }`}
                        >
                          {rf.status}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-right">
                        {rf.status === 'pending' ? (
                          <button
                            type="button"
                            onClick={() => {
                              dbStore.updateFeeRefundStatus(rf.refund_id, 'processed');
                              refresh();
                              flashNotice(`Marked refund ${rf.reference} as processed.`);
                            }}
                            className="px-2.5 py-1 rounded bg-emerald-600 text-white text-[11px] font-semibold cursor-pointer"
                          >
                            Approve
                          </button>
                        ) : rf.status === 'processed' ? (
                          <span className="text-[11px] text-slate-400">Settled by {rf.refunded_by}</span>
                        ) : (
                          <span className="text-[11px] text-slate-400">Cancelled</span>
                        )}
                      </td>
                    </tr>
                  ))}
                  {refunds.length === 0 && (
                    <tr>
                      <td colSpan={6} className="py-6 text-center text-slate-500">
                        No fee refunds issued yet.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Pending Mobile Money Approval Queue + Audit Log */}
          <div className="pt-4 border-t border-slate-200 space-y-4">
            {pendingMomoVerifications.length > 0 && (
              <div className="p-4 rounded-xl border border-amber-300 bg-amber-50/70 space-y-3" data-testid="pending-momo-queue">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h4 className="text-sm font-bold text-amber-950 flex items-center gap-2">
                      <AlertTriangle className="w-4 h-4 text-amber-600" />
                      <span>Pending Mobile Money Approval Queue ({pendingMomoVerifications.length})</span>
                    </h4>
                    <p className="text-xs text-amber-800">
                      Self-submitted references awaiting Bursar confirmation against MTN/Airtel/Zamtel statements before issuing receipts or lifting fee locks.
                    </p>
                  </div>
                </div>
                <div className="space-y-2">
                  {pendingMomoVerifications.map((mv) => {
                    const stu = students.find((s) => Number(s.student_id) === Number(mv.student_id));
                    const isBusy = processingMomoId === mv.verification_id;
                    return (
                      <div
                        key={mv.verification_id}
                        className="p-3 bg-white rounded-lg border border-amber-200 flex flex-wrap items-center justify-between gap-3 text-xs"
                      >
                        <div className="space-y-0.5">
                          <div className="font-bold text-slate-900">
                            {mv.channel} · <span className="font-mono text-indigo-700">{mv.reference_no}</span>
                          </div>
                          <div className="text-[11px] text-slate-600">
                            {stu ? `${stu.first_name} ${stu.last_name} (${stu.admission_no})` : `Student #${mv.student_id}`} · Payer:{' '}
                            <span className="font-mono">{mv.payer_phone}</span> ·{' '}
                            <strong className="font-mono text-emerald-700">{fmtZmw(mv.amount)}</strong>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handleConfirmPendingMomo(mv.verification_id, 'approve')}
                            className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold disabled:opacity-50 cursor-pointer"
                          >
                            {isBusy ? 'Processing...' : 'Approve & Issue Receipt'}
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handleConfirmPendingMomo(mv.verification_id, 'reject')}
                            className="px-3 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 font-semibold disabled:opacity-50 cursor-pointer"
                          >
                            Reject
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="flex items-center justify-between gap-2">
              <div>
                <h4 className="text-sm font-bold text-slate-900">Mobile Money Verification Audit ({momoVerifications.length})</h4>
                <p className="text-xs text-slate-500">
                  Server-verified &amp; Bursar-reviewed MTN MoMo, Airtel Money &amp; Zamtel Kwacha references with automatic result-lock clearance.
                </p>
              </div>
            </div>
            <div className="overflow-x-auto border border-slate-200 rounded-lg">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold uppercase tracking-wider text-[10px]">
                    <th className="py-2.5 px-3">Channel &amp; Ref</th>
                    <th className="py-2.5 px-3">Payer Phone</th>
                    <th className="py-2.5 px-3 text-right">Amount (ZMW)</th>
                    <th className="py-2.5 px-3">Status &amp; Result Clearance</th>
                    <th className="py-2.5 px-3">Timestamp</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {momoVerifications.map((mv) => {
                    const stu = students.find((s) => Number(s.student_id) === Number(mv.student_id));
                    const statusLabel = mv.status || 'verified';
                    return (
                      <tr key={mv.verification_id} className="hover:bg-slate-50/60">
                        <td className="py-2.5 px-3">
                          <div className="font-semibold text-slate-900">{mv.channel}</div>
                          <div className="font-mono text-[11px] text-indigo-700">{mv.reference_no}</div>
                        </td>
                        <td className="py-2.5 px-3 font-mono text-slate-700">
                          <div>{mv.payer_phone}</div>
                          {stu && <div className="text-[11px] font-sans text-slate-500">{stu.first_name} {stu.last_name}</div>}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums font-bold text-emerald-700">
                          {fmtZmw(mv.amount)}
                        </td>
                        <td className="py-2.5 px-3">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span
                              className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold uppercase border ${
                                statusLabel === 'pending_verification'
                                  ? 'bg-amber-50 text-amber-800 border-amber-200'
                                  : statusLabel === 'rejected'
                                  ? 'bg-rose-50 text-rose-800 border-rose-200'
                                  : 'bg-emerald-50 text-emerald-800 border-emerald-200'
                              }`}
                            >
                              {statusLabel === 'pending_verification' ? 'Pending Review' : statusLabel}
                            </span>
                            {mv.auto_unlocked_results && (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-50 text-emerald-800 border border-emerald-200 text-[10px] font-bold">
                                <Unlock className="w-3 h-3" /> Result Unlocked
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="py-2.5 px-3 font-mono text-[11px] text-slate-500">
                          {String(mv.verified_at || '').slice(0, 16).replace('T', ' ')}
                        </td>
                      </tr>
                    );
                  })}
                  {momoVerifications.length === 0 && (
                    <tr>
                      <td colSpan={5} className="py-6 text-center text-slate-500">
                        No online Mobile Money verifications recorded yet.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            {/* Fee Waivers, Scholarships, Bursaries, Credit Notes & Installment Plans */}
            <div className="pt-4 border-t border-slate-200 grid grid-cols-1 lg:grid-cols-2 gap-5 text-xs">
              <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/70 space-y-3">
                <div>
                  <h4 className="text-sm font-bold text-slate-900">
                    Scholarships, Waivers, Sibling Discounts &amp; Opening Balances
                  </h4>
                  <p className="text-[11px] text-slate-500">
                    Adjust student fee invoices with bursaries, fee waivers, credit notes, or carried-forward opening balances.
                  </p>
                </div>
                <form onSubmit={handleApplyAdjustment} className="space-y-2.5">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <select
                      value={adjFeeId || String(fees[0]?.fee_id || '')}
                      onChange={(e) => setAdjFeeId(e.target.value)}
                      className="px-2.5 py-2 border border-slate-200 rounded-lg bg-white"
                    >
                      {fees.length === 0 && <option value="">No invoices available</option>}
                      {fees.map((f) => (
                        <option key={f.fee_id} value={String(f.fee_id)}>
                          {f.first_name} {f.last_name} — {f.title} ({fmtZmw(f.total_amount)})
                        </option>
                      ))}
                    </select>
                    <select
                      value={adjKind}
                      onChange={(e) => setAdjKind(e.target.value as FeeAdjustmentKind)}
                      className="px-2.5 py-2 border border-slate-200 rounded-lg bg-white font-medium"
                    >
                      <option value="waiver">Fee Waiver (-)</option>
                      <option value="scholarship">Scholarship Grant (-)</option>
                      <option value="bursary">Bursary Support (-)</option>
                      <option value="sibling_discount">Sibling Discount (-)</option>
                      <option value="credit_note">Credit Note (-)</option>
                      <option value="opening_balance">Opening Balance Carry-Forward (+)</option>
                    </select>
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    <select
                      value={adjMode}
                      onChange={(e) => setAdjMode(e.target.value as 'fixed' | 'percent')}
                      className="px-2.5 py-2 border border-slate-200 rounded-lg bg-white"
                    >
                      <option value="fixed">Fixed (ZMW)</option>
                      <option value="percent">Percentage (%)</option>
                    </select>
                    {adjMode === 'fixed' ? (
                      <input
                        type="number"
                        step="0.01"
                        min="1"
                        value={adjAmount}
                        onChange={(e) => setAdjAmount(e.target.value)}
                        placeholder="Amount K"
                        className="px-2.5 py-2 border border-slate-200 rounded-lg bg-white font-mono"
                      />
                    ) : (
                      <input
                        type="number"
                        step="1"
                        min="1"
                        max="100"
                        value={adjPercent}
                        onChange={(e) => setAdjPercent(e.target.value)}
                        placeholder="% Off"
                        className="px-2.5 py-2 border border-slate-200 rounded-lg bg-white font-mono"
                      />
                    )}
                    <input
                      type="text"
                      value={adjReason}
                      onChange={(e) => setAdjReason(e.target.value)}
                      placeholder="Adjustment reason"
                      className="px-2.5 py-2 border border-slate-200 rounded-lg bg-white"
                    />
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] text-slate-500">
                      {feeAdjustments.length} adjustment(s) posted
                    </span>
                    <button
                      type="submit"
                      disabled={fees.length === 0}
                      className="px-3.5 py-1.5 bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white font-semibold rounded-lg cursor-pointer"
                    >
                      Apply Fee Adjustment
                    </button>
                  </div>
                </form>
                {feeAdjustments.length > 0 && (
                  <div className="max-h-36 overflow-y-auto border border-slate-200 rounded-lg bg-white divide-y divide-slate-100">
                    {feeAdjustments.slice(0, 6).map((adj) => (
                      <div key={adj.adjustment_id} className="px-3 py-2 flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <div className="font-semibold text-slate-800 truncate">
                            {adj.student_name} · <span className="uppercase text-[10px] text-indigo-700">{adj.kind.replace(/_/g, ' ')}</span>
                          </div>
                          <div className="text-[11px] text-slate-500 truncate">{adj.reason}</div>
                        </div>
                        <span className={`font-mono font-bold shrink-0 ${adj.kind === 'opening_balance' ? 'text-amber-700' : 'text-emerald-700'}`}>
                          {adj.kind === 'opening_balance' ? '+' : '-'}{fmtZmw(adj.amount)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/70 space-y-3">
                <div>
                  <h4 className="text-sm font-bold text-slate-900">Installment Payment Plans</h4>
                  <p className="text-[11px] text-slate-500">
                    Split remaining ZMW invoice balances into scheduled monthly, weekly, or mid-term tranches with live overdue alerts.
                  </p>
                </div>
                <form onSubmit={handleCreateInstallmentPlan} className="space-y-2.5">
                  <select
                    value={planFeeId || String(fees.find((f) => (Number(f.total_amount) || 0) - (Number(f.paid_amount) || 0) > 0.01)?.fee_id || '')}
                    onChange={(e) => setPlanFeeId(e.target.value)}
                    className="w-full px-2.5 py-2 border border-slate-200 rounded-lg bg-white"
                  >
                    {fees.filter((f) => (Number(f.total_amount) || 0) - (Number(f.paid_amount) || 0) > 0.01).length === 0 && (
                      <option value="">No unpaid invoices available</option>
                    )}
                    {fees
                      .filter((f) => (Number(f.total_amount) || 0) - (Number(f.paid_amount) || 0) > 0.01)
                      .map((f) => (
                        <option key={f.fee_id} value={String(f.fee_id)}>
                          {f.first_name} {f.last_name} — Bal {fmtZmw((Number(f.total_amount) || 0) - (Number(f.paid_amount) || 0))}
                        </option>
                      ))}
                  </select>
                  <div className="grid grid-cols-3 gap-2">
                    <select
                      value={planFrequency}
                      onChange={(e) => setPlanFrequency(e.target.value as FeeInstallmentPlan['frequency'])}
                      className="px-2.5 py-2 border border-slate-200 rounded-lg bg-white"
                    >
                      <option value="Monthly">Monthly</option>
                      <option value="Weekly">Weekly</option>
                      <option value="Mid-Term Split">Mid-Term Split</option>
                    </select>
                    <input
                      type="number"
                      min="2"
                      max="12"
                      value={planTranches}
                      onChange={(e) => setPlanTranches(e.target.value)}
                      className="px-2.5 py-2 border border-slate-200 rounded-lg bg-white font-mono"
                      title="Number of tranches"
                    />
                    <input
                      type="date"
                      value={planStartDate}
                      onChange={(e) => setPlanStartDate(e.target.value)}
                      className="px-2.5 py-2 border border-slate-200 rounded-lg bg-white font-mono"
                    />
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] text-slate-500">
                      {installmentPlans.length} active schedule(s)
                    </span>
                    <button
                      type="submit"
                      className="px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white font-semibold rounded-lg cursor-pointer"
                    >
                      Create Installment Plan
                    </button>
                  </div>
                </form>
                {installmentPlans.length > 0 && (
                  <div className="max-h-36 overflow-y-auto space-y-2">
                    {installmentPlans.slice(0, 4).map((plan) => {
                      const matchedFee = fees.find((f) => Number(f.fee_id) === Number(plan.fee_id));
                      const sched = evaluateInstallmentSchedule(
                        plan.tranches.map((tr, i) => ({
                          installment_no: i + 1,
                          due_date: tr.due_date,
                          amount: tr.amount,
                        })),
                        Number(matchedFee?.paid_amount || 0)
                      );
                      return (
                        <div key={plan.plan_id} className="p-2.5 rounded-lg bg-white border border-slate-200 space-y-1">
                          <div className="flex justify-between font-semibold text-slate-900">
                            <span>{plan.student_name} ({plan.frequency})</span>
                            <span className="font-mono">{fmtZmw(plan.total_amount)}</span>
                          </div>
                          <div className="flex flex-wrap gap-1.5">
                            {sched.map((st) => (
                              <span
                                key={st.installment_no}
                                className={`px-1.5 py-0.5 rounded text-[10px] font-mono font-semibold ${
                                  st.status === 'paid'
                                    ? 'bg-emerald-100 text-emerald-800'
                                    : st.status === 'overdue'
                                    ? 'bg-rose-100 text-rose-800'
                                    : st.status === 'partial'
                                    ? 'bg-amber-100 text-amber-800'
                                    : 'bg-slate-100 text-slate-700'
                                }`}
                              >
                                #{st.installment_no} {st.due_date}: {fmtZmw(st.amount)} ({st.status})
                              </span>
                            ))}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 5. STUDENT FEE ACCOUNTS */}
      {section === 'student_fee_accounts' && (
        <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-bold text-slate-900">Student Fee Accounts (Individual Balances)</h3>
              <p className="text-xs text-slate-500">
                Inspect each learner&apos;s cumulative ZMW billed total, payments received, and remaining balance.
              </p>
            </div>
            <div className="flex items-center gap-2 text-xs">
              <select
                value={accountStudentId}
                onChange={(e) => setAccountStudentId(Number(e.target.value))}
                className="px-3 py-1.5 border border-slate-200 rounded-lg font-medium max-w-xs"
              >
                {students.map((st) => (
                  <option key={st.student_id} value={st.student_id}>
                    {st.first_name} {st.last_name} ({st.admission_no})
                  </option>
                ))}
              </select>
            </div>
          </div>

          {(() => {
            const selectedAccount = studentAccountsSummary.find((r) => r.student.student_id === accountStudentId);
            const stFees = fees.filter((f) => Number(f.student_id) === Number(accountStudentId));
            const stTxns = transactions.filter((t) => Number(t.student_id) === Number(accountStudentId));
            if (!selectedAccount) return null;
            return (
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="text-sm font-bold text-slate-900">
                      {selectedAccount.student.first_name} {selectedAccount.student.last_name}
                    </div>
                    <div className="text-xs text-slate-500 font-mono">
                      {selectedAccount.student.admission_no} · {selectedAccount.className}
                    </div>
                  </div>
                  <div className="flex items-center gap-5 text-xs font-mono tabular-nums">
                    <div>
                      <span className="text-slate-500 block text-[10px] uppercase">Total Billed</span>
                      <span className="font-bold text-slate-900">{fmtZmw(selectedAccount.billed)}</span>
                    </div>
                    <div>
                      <span className="text-slate-500 block text-[10px] uppercase">Total Paid</span>
                      <span className="font-bold text-emerald-700">{fmtZmw(selectedAccount.paid)}</span>
                    </div>
                    <div>
                      <span className="text-slate-500 block text-[10px] uppercase">Balance Due</span>
                      <span className="font-bold text-rose-700">{fmtZmw(selectedAccount.balance)}</span>
                    </div>
                  </div>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                  <div className="bg-white rounded-lg border border-slate-200 p-3 space-y-1.5">
                    <div className="font-semibold text-slate-800">Invoices ({stFees.length})</div>
                    {stFees.length === 0 ? (
                      <p className="text-slate-400">No invoices billed.</p>
                    ) : (
                      stFees.map((f) => (
                        <div key={f.fee_id} className="flex items-center justify-between py-1 border-b border-slate-100 last:border-0">
                          <span className="truncate pr-2">{f.title} ({f.term})</span>
                          <span className="font-mono tabular-nums font-semibold shrink-0">
                            {fmtZmw(f.paid_amount)} / {fmtZmw(f.total_amount)}
                          </span>
                        </div>
                      ))
                    )}
                  </div>
                  <div className="bg-white rounded-lg border border-slate-200 p-3 space-y-1.5">
                    <div className="font-semibold text-slate-800">Recent Payments ({stTxns.length})</div>
                    {stTxns.length === 0 ? (
                      <p className="text-slate-400">No payments recorded yet.</p>
                    ) : (
                      stTxns.slice(0, 6).map((t) => (
                        <div key={t.transaction_id} className="flex items-center justify-between py-1 border-b border-slate-100 last:border-0">
                          <span className="truncate pr-2">{t.payment_channel} · {t.reference_no}</span>
                          <span className="font-mono tabular-nums font-bold text-emerald-700 shrink-0">{fmtZmw(t.amount)}</span>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>
            );
          })()}

          <div className="overflow-x-auto border border-slate-200 rounded-lg">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold uppercase tracking-wider text-[10px]">
                  <th className="py-2.5 px-3">Learner</th>
                  <th className="py-2.5 px-3">Class</th>
                  <th className="py-2.5 px-3 text-right">Billed (K)</th>
                  <th className="py-2.5 px-3 text-right">Paid (K)</th>
                  <th className="py-2.5 px-3 text-right">Balance (K)</th>
                  <th className="py-2.5 px-3 text-right">Inspect</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {studentAccountsSummary.map((row) => (
                  <tr key={row.student.student_id} className="hover:bg-slate-50/60">
                    <td className="py-2 px-3">
                      <span className="font-semibold text-slate-900">{row.student.first_name} {row.student.last_name}</span>{' '}
                      <span className="font-mono text-[11px] text-slate-500">({row.student.admission_no})</span>
                    </td>
                    <td className="py-2 px-3 text-slate-600">{row.className}</td>
                    <td className="py-2 px-3 text-right font-mono tabular-nums">{fmtZmw(row.billed)}</td>
                    <td className="py-2 px-3 text-right font-mono tabular-nums text-emerald-700">{fmtZmw(row.paid)}</td>
                    <td className="py-2 px-3 text-right font-mono tabular-nums font-bold text-rose-700">{fmtZmw(row.balance)}</td>
                    <td className="py-2 px-3 text-right">
                      <button
                        type="button"
                        onClick={() => setAccountStudentId(row.student.student_id)}
                        className="px-2.5 py-1 border border-slate-200 hover:bg-slate-100 rounded text-[11px] font-medium cursor-pointer"
                      >
                        Statement
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 6. FEE DEFAULTERS */}
      {section === 'fee_defaulters' && (
        <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-bold text-slate-900">Fee Defaulters Register (ZMW)</h3>
              <p className="text-xs text-slate-500">
                Learners with unpaid or partial balances. Send reminders or toggle term result clearance locks directly.
              </p>
            </div>
            <div className="flex items-center gap-2 text-xs">
              <button
                type="button"
                onClick={() => {
                  setRemStudentId('__ALL_DEFAULTERS__');
                  onSelectSection('fee_reminders');
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-900 hover:bg-slate-800 text-white font-semibold rounded-lg cursor-pointer"
              >
                <Bell className="w-3.5 h-3.5" />
                <span>Remind All Defaulters</span>
              </button>
            </div>
          </div>

          <div className="overflow-x-auto border border-slate-200 rounded-lg">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold uppercase tracking-wider text-[10px]">
                  <th className="py-2.5 px-3">Student &amp; Class</th>
                  <th className="py-2.5 px-3 text-right">Billed (K)</th>
                  <th className="py-2.5 px-3 text-right">Paid (K)</th>
                  <th className="py-2.5 px-3 text-right">Outstanding (K)</th>
                  <th className="py-2.5 px-3 text-center">Results Lock</th>
                  <th className="py-2.5 px-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {defaultersList.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-slate-500">
                      No learners have outstanding fee balances.
                    </td>
                  </tr>
                ) : (
                  defaultersList.map((row) => {
                    const activeTerm = dbStore.getCurrentTerm();
                    const isLocked = !!dbStore.getStudentResultLock(row.student.student_id, activeTerm)?.locked;
                    return (
                      <tr key={row.student.student_id} className="hover:bg-slate-50/60">
                        <td className="py-2.5 px-3">
                          <div className="font-semibold text-slate-900">
                            {row.student.first_name} {row.student.last_name}
                          </div>
                          <div className="text-[11px] text-slate-500 font-mono">
                            {row.student.admission_no} · {row.className}
                          </div>
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums">{fmtZmw(row.billed)}</td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums text-emerald-700">{fmtZmw(row.paid)}</td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums font-bold text-rose-700">
                          {fmtZmw(row.balance)}
                        </td>
                        <td className="py-2.5 px-3 text-center">
                          <button
                            type="button"
                            onClick={() => {
                              dbStore.setStudentResultLock({
                                studentId: row.student.student_id,
                                locked: !isLocked,
                                reason: 'Outstanding Fee Balance — Clear with Accounts Office to view results.',
                                category: 'fee_balance',
                                term: activeTerm,
                                lockedBy: actorName,
                              });
                              refresh();
                              flashNotice(
                                `${!isLocked ? 'Locked' : 'Unlocked'} ${activeTerm} results for ${row.student.first_name} ${row.student.last_name}.`
                              );
                            }}
                            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded text-[11px] font-semibold cursor-pointer ${
                              isLocked
                                ? 'bg-rose-100 text-rose-800 hover:bg-rose-200'
                                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                            }`}
                          >
                            {isLocked ? <Lock className="w-3 h-3" /> : <Unlock className="w-3 h-3" />}
                            <span>{isLocked ? 'Locked' : 'Lock Results'}</span>
                          </button>
                        </td>
                        <td className="py-2.5 px-3 text-right space-x-1">
                          <button
                            type="button"
                            onClick={() => {
                              setRemStudentId(String(row.student.student_id));
                              onSelectSection('fee_reminders');
                            }}
                            className="px-2.5 py-1 bg-amber-50 hover:bg-amber-100 text-amber-800 rounded font-semibold text-[11px] cursor-pointer"
                          >
                            Remind Parent
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 8. FEE REMINDERS */}
      {section === 'fee_reminders' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <form onSubmit={handleSendReminder} className="bg-white rounded-xl border border-slate-200 p-5 space-y-3 text-xs">
            <h3 className="text-sm font-bold text-slate-900">Send Fee Reminder to Parent</h3>
            <p className="text-slate-500">
              Posts directly to the linked Parent Portal notice feed and records a reminder log.
            </p>
            <div>
              <label className="block font-medium text-slate-700 mb-1">Target Student / Scope *</label>
              <select
                required
                value={remStudentId}
                onChange={(e) => setRemStudentId(e.target.value)}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg font-medium"
              >
                <option value="">-- Select Student --</option>
                <option value="__ALL_DEFAULTERS__">All Fee Defaulters ({defaultersList.length} pupils)</option>
                {defaultersList.map((d) => (
                  <option key={d.student.student_id} value={String(d.student.student_id)}>
                    {d.student.first_name} {d.student.last_name} — Due {fmtZmw(d.balance)}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">Delivery Channel</label>
              <select
                value={remChannel}
                onChange={(e) => setRemChannel(e.target.value as FeeReminderRecord['channel'])}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg"
              >
                <option value="Portal Notice">Parent Portal Personal Notice</option>
                <option value="SMS">SMS Gateway Log</option>
                <option value="WhatsApp">WhatsApp Broadcast Log</option>
                <option value="Email">Email Reminder Log</option>
              </select>
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">Reminder Message *</label>
              <textarea
                rows={4}
                required
                value={remMessage}
                onChange={(e) => setRemMessage(e.target.value)}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg"
              />
            </div>
            <button
              type="submit"
              className="w-full py-2 bg-slate-900 hover:bg-slate-800 text-white font-semibold rounded-lg flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
              <span>Send Fee Reminder</span>
            </button>
          </form>

          <div className="lg:col-span-2 bg-white rounded-xl border border-slate-200 p-5 space-y-3">
            <h3 className="text-sm font-bold text-slate-900">Dispatched Fee Reminders ({reminders.length})</h3>
            <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg overflow-hidden text-xs">
              {reminders.length === 0 ? (
                <div className="p-8 text-center text-slate-500">No reminders dispatched yet.</div>
              ) : (
                reminders.map((r) => (
                  <div key={r.reminder_id} className="p-3.5 space-y-1">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-semibold text-slate-900">
                        {r.student_name} <span className="font-mono text-slate-500">({r.admission_no})</span>
                      </span>
                      <span className="font-mono text-[11px] text-rose-700 font-semibold">
                        Bal: {fmtZmw(r.outstanding_amount)} · {r.channel}
                      </span>
                    </div>
                    <p className="text-slate-600">{r.message}</p>
                    <div className="text-[10px] text-slate-400">
                      To: {r.parent_name} · Sent by {r.sent_by} · {r.sent_at.slice(0, 16).replace('T', ' ')}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* 9. PAYROLL */}
      {section === 'payroll' && (
        <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-bold text-slate-900">Staff Payroll Setup (ZMW / NAPSA / NHIMA / PAYE)</h3>
              <p className="text-xs text-slate-500">
                Manage employee salary structures, statutory deductions (NAPSA 5%, NHIMA 1%, PAYE), and Bank/Mobile Money payout accounts.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <button
                type="button"
                onClick={handleImportTeachersToPayroll}
                className="px-3 py-1.5 border border-slate-200 hover:bg-slate-50 text-slate-700 font-semibold rounded-lg cursor-pointer"
              >
                Sync Registered Teachers
              </button>
              <button
                type="button"
                onClick={() => openPayrollEditor()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-900 hover:bg-slate-800 text-white font-semibold rounded-lg cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Staff Salary Profile</span>
              </button>
            </div>
          </div>

          <div className="overflow-x-auto border border-slate-200 rounded-lg">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold uppercase tracking-wider text-[10px]">
                  <th className="py-2.5 px-3">Employee</th>
                  <th className="py-2.5 px-3 text-right">Basic (K)</th>
                  <th className="py-2.5 px-3 text-right">Allowances (K)</th>
                  <th className="py-2.5 px-3 text-right">Deductions (K)</th>
                  <th className="py-2.5 px-3 text-right">Net Pay (K)</th>
                  <th className="py-2.5 px-3">Payout Method</th>
                  <th className="py-2.5 px-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {payrollProfiles.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-8 text-center text-slate-500">
                      No staff salary profiles yet. Click &quot;Sync Registered Teachers&quot; or add a salary profile.
                    </td>
                  </tr>
                ) : (
                  payrollProfiles.map((p) => {
                    const allowances =
                      (Number(p.housing_allowance) || 0) +
                      (Number(p.transport_allowance) || 0) +
                      (Number(p.responsibility_allowance) || 0);
                    const deductions =
                      (Number(p.napsa_deduction) || 0) +
                      (Number(p.nhima_deduction) || 0) +
                      (Number(p.paye_tax) || 0) +
                      (Number(p.other_deductions) || 0);
                    const net = Math.max(0, (Number(p.basic_salary) || 0) + allowances - deductions);
                    return (
                      <tr key={p.profile_id} className="hover:bg-slate-50/60">
                        <td className="py-2.5 px-3">
                          <div className="font-semibold text-slate-900">{p.employee_name}</div>
                          <div className="text-[11px] text-slate-500">
                            {p.employee_code} · {p.role_title}
                          </div>
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums">{fmtZmw(p.basic_salary)}</td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-700">{fmtZmw(allowances)}</td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums text-rose-700">{fmtZmw(deductions)}</td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums font-bold text-emerald-700">
                          {fmtZmw(net)}
                        </td>
                        <td className="py-2.5 px-3 text-slate-600">
                          <div>{p.payment_method}</div>
                          <div className="text-[10px] font-mono text-slate-400">{p.account_or_mobile}</div>
                        </td>
                        <td className="py-2.5 px-3 text-right space-x-1">
                          <button
                            type="button"
                            onClick={() => openPayrollEditor(p)}
                            className="px-2.5 py-1 border border-slate-200 hover:bg-slate-100 rounded text-[11px] font-medium cursor-pointer"
                          >
                            Edit
                          </button>
                          {confirmDeleteProfId === p.profile_id ? (
                            <button
                              type="button"
                              onClick={() => {
                                dbStore.deleteStaffPayrollProfile(p.profile_id);
                                setConfirmDeleteProfId(null);
                                refresh();
                              }}
                              className="px-2 py-1 bg-rose-600 text-white rounded text-[11px] font-semibold cursor-pointer"
                            >
                              Confirm
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteProfId(p.profile_id)}
                              className="p-1 text-slate-400 hover:text-rose-600 cursor-pointer"
                              title="Remove profile"
                            >
                              <Trash2 className="w-3.5 h-3.5 inline" />
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 10. PAYSLIP PROCESSING */}
      {section === 'payslips' && (
        <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-bold text-slate-900">Monthly Payslip Processing (ZMW)</h3>
              <p className="text-xs text-slate-500">
                Generate monthly payslips from active staff salary profiles, disburse via Bank or Mobile Money, and print payslips.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <input
                type="month"
                value={payPeriod}
                onChange={(e) => setPayPeriod(e.target.value)}
                className="px-3 py-1.5 border border-slate-200 rounded-lg font-mono"
              />
              <button
                type="button"
                onClick={() => {
                  const res = dbStore.generateMonthlyPayrollBatch(payPeriod, actorName);
                  refresh();
                  flashNotice(
                    `Generated ${res.createdCount} payslip${res.createdCount === 1 ? '' : 's'} for ${payPeriod} (${res.skippedCount} skipped).`
                  );
                }}
                className="px-3.5 py-1.5 bg-slate-900 hover:bg-slate-800 text-white font-semibold rounded-lg cursor-pointer"
              >
                Run {payPeriod} Payslips
              </button>
            </div>
          </div>

          <div className="overflow-x-auto border border-slate-200 rounded-lg">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold uppercase tracking-wider text-[10px]">
                  <th className="py-2.5 px-3">Period &amp; Staff</th>
                  <th className="py-2.5 px-3 text-right">Gross (K)</th>
                  <th className="py-2.5 px-3 text-right">Deductions (K)</th>
                  <th className="py-2.5 px-3 text-right">Net Pay (K)</th>
                  <th className="py-2.5 px-3 text-center">Status</th>
                  <th className="py-2.5 px-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {payslips.filter((ps) => ps.pay_period === payPeriod).length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-slate-500">
                      No payslips generated for {payPeriod}. Ensure staff salary profiles exist in Payroll, then click Run {payPeriod} Payslips.
                    </td>
                  </tr>
                ) : (
                  payslips
                    .filter((ps) => ps.pay_period === payPeriod)
                    .map((ps) => (
                      <tr key={ps.payslip_id} className="hover:bg-slate-50/60">
                        <td className="py-2.5 px-3">
                          <div className="font-semibold text-slate-900">{ps.employee_name}</div>
                          <div className="text-[11px] text-slate-500">
                            {ps.employee_code} · {ps.role_title} · {ps.payment_method}
                          </div>
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums">{fmtZmw(ps.gross_pay)}</td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums text-rose-700">{fmtZmw(ps.total_deductions)}</td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums font-bold text-emerald-700">
                          {fmtZmw(ps.net_pay)}
                        </td>
                        <td className="py-2.5 px-3 text-center">
                          <span
                            className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                              ps.status === 'paid'
                                ? 'bg-emerald-100 text-emerald-800'
                                : 'bg-amber-100 text-amber-800'
                            }`}
                          >
                            {ps.status}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 text-right space-x-1">
                          {ps.status !== 'paid' && (
                            <button
                              type="button"
                              onClick={() => {
                                dbStore.updatePayslipStatus(ps.payslip_id, 'paid');
                                refresh();
                                flashNotice(`Marked payslip paid for ${ps.employee_name}.`);
                              }}
                              className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-500 text-white rounded text-[11px] font-semibold cursor-pointer"
                            >
                              Mark Paid
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => setPayslipToPrint(ps)}
                            className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded text-[11px] font-medium cursor-pointer"
                          >
                            Print Slip
                          </button>
                        </td>
                      </tr>
                    ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 11. FINANCIAL REPORTS, EXPENSES LEDGER & P&L */}
      {section === 'financial_reports' && (
        <div className="space-y-5">
          {/* P&L Executive Summary */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="p-4 bg-white rounded-xl border border-slate-200">
              <div className="text-xs text-slate-600 font-medium">Tuition &amp; Fee Income</div>
              <div className="text-xl font-bold text-emerald-700 font-mono tabular-nums mt-1">
                {fmtZmw(pnlSummary.total_fee_collections)}
              </div>
              <div className="text-[11px] text-slate-500 mt-1">
                Billed: {fmtZmw(pnlSummary.total_billed_fees)}
              </div>
            </div>
            <div className="p-4 bg-white rounded-xl border border-slate-200">
              <div className="text-xs text-slate-600 font-medium">Operating Expenses</div>
              <div className="text-xl font-bold text-amber-800 font-mono tabular-nums mt-1">
                {fmtZmw(pnlSummary.total_operating_expenses)}
              </div>
              <div className="text-[11px] text-slate-500 mt-1">
                {expenses.length} recorded voucher(s)
              </div>
            </div>
            <div className="p-4 bg-white rounded-xl border border-slate-200">
              <div className="text-xs text-slate-600 font-medium">Payroll &amp; Refunds Out</div>
              <div className="text-xl font-bold text-slate-900 font-mono tabular-nums mt-1">
                {fmtZmw(pnlSummary.total_payroll_paid + pnlSummary.total_refunds_paid)}
              </div>
              <div className="text-[11px] text-slate-500 mt-1">
                Payroll {fmtZmw(pnlSummary.total_payroll_paid)} · Refunds {fmtZmw(pnlSummary.total_refunds_paid)}
              </div>
            </div>
            <div
              className={`p-4 rounded-xl border ${
                pnlSummary.net_surplus_deficit >= 0
                  ? 'bg-emerald-50/70 border-emerald-200'
                  : 'bg-rose-50/70 border-rose-200'
              }`}
            >
              <div className="text-xs font-semibold text-slate-700">
                Net {pnlSummary.net_surplus_deficit >= 0 ? 'Operating Surplus' : 'Operating Deficit'}
              </div>
              <div
                className={`text-xl font-bold font-mono tabular-nums mt-1 ${
                  pnlSummary.net_surplus_deficit >= 0 ? 'text-emerald-700' : 'text-rose-700'
                }`}
              >
                {fmtZmw(pnlSummary.net_surplus_deficit)}
              </div>
              <div className="text-[11px] text-slate-600 mt-1">
                Collections minus all expenditure
              </div>
            </div>
          </div>

          {/* School Expenses & Petty Cash Ledger */}
          <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4 text-xs">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-bold text-slate-900">School Expenses &amp; Petty Cash Ledger (ZMW)</h3>
                <p className="text-xs text-slate-500">
                  Track utilities (ZESCO, water), classroom supplies, fuel, maintenance, and boarding provisions for accurate P&amp;L reporting.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <select
                  value={expenseCategoryFilter}
                  onChange={(e) => setExpenseCategoryFilter(e.target.value)}
                  className="px-3 py-1.5 border border-slate-200 rounded-lg bg-slate-50 font-medium"
                >
                  <option value="all">All Categories</option>
                  {(
                    [
                      'Salaries & Allowances',
                      'Utilities & Internet',
                      'Maintenance & Repairs',
                      'Stationery & Exam Printing',
                      'Fuel & Transport',
                      'Feeding & Boarding',
                      'ICT & Lab Supplies',
                      'Petty Cash & General',
                    ] as SchoolExpenseCategory[]
                  ).map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => setShowExpenseForm((v) => !v)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-semibold rounded-lg cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{showExpenseForm ? 'Close Form' : 'Record Expense'}</span>
                </button>
              </div>
            </div>

            {showExpenseForm && (
              <form onSubmit={handleRecordExpense} className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-3">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Expense Description *</label>
                    <input
                      type="text"
                      required
                      value={expTitle}
                      onChange={(e) => setExpTitle(e.target.value)}
                      placeholder="e.g. ZESCO Prepaid Electricity Units"
                      className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Category *</label>
                    <select
                      value={expCategory}
                      onChange={(e) => setExpCategory(e.target.value as SchoolExpenseCategory)}
                      className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white"
                    >
                      {(
                        [
                          'Salaries & Allowances',
                          'Utilities & Internet',
                          'Maintenance & Repairs',
                          'Stationery & Exam Printing',
                          'Fuel & Transport',
                          'Feeding & Boarding',
                          'ICT & Lab Supplies',
                          'Petty Cash & General',
                        ] as SchoolExpenseCategory[]
                      ).map((cat) => (
                        <option key={cat} value={cat}>
                          {cat}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Amount (ZMW) *</label>
                    <input
                      type="number"
                      step="0.01"
                      min="0.01"
                      required
                      value={expAmount}
                      onChange={(e) => setExpAmount(e.target.value)}
                      placeholder="0.00"
                      className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white font-mono"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Vendor / Payee *</label>
                    <input
                      type="text"
                      required
                      value={expVendor}
                      onChange={(e) => setExpVendor(e.target.value)}
                      placeholder="e.g. ZESCO Limited / Lusaka Stationery"
                      className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Payment Method</label>
                    <select
                      value={expMethod}
                      onChange={(e) => setExpMethod(e.target.value as SchoolExpenseRecord['payment_method'])}
                      className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white"
                    >
                      <option value="Cash">Cash (Bursary Counter)</option>
                      <option value="Petty Cash">Petty Cash Float</option>
                      <option value="Bank Transfer / EFT">Bank Transfer / EFT</option>
                      <option value="MTN Mobile Money">MTN Mobile Money</option>
                      <option value="Airtel Money">Airtel Money</option>
                      <option value="Zamtel Kwacha">Zamtel Kwacha</option>
                      <option value="Cheque">Cheque</option>
                    </select>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">Date</label>
                      <input
                        type="date"
                        value={expDate}
                        onChange={(e) => setExpDate(e.target.value)}
                        className="w-full px-2.5 py-2 border border-slate-200 rounded-lg bg-white font-mono"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">Voucher / Ref</label>
                      <input
                        type="text"
                        value={expRef}
                        onChange={(e) => setExpRef(e.target.value)}
                        placeholder="PV-104"
                        className="w-full px-2.5 py-2 border border-slate-200 rounded-lg bg-white font-mono"
                      />
                    </div>
                  </div>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <input
                    type="text"
                    value={expNotes}
                    onChange={(e) => setExpNotes(e.target.value)}
                    placeholder="Optional voucher notes..."
                    className="flex-1 min-w-[220px] px-3 py-2 border border-slate-200 rounded-lg bg-white"
                  />
                  <button
                    type="submit"
                    className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white font-semibold rounded-lg cursor-pointer"
                  >
                    Save Expense Entry
                  </button>
                </div>
              </form>
            )}

            <div className="overflow-x-auto border border-slate-200 rounded-lg">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold uppercase tracking-wider text-[10px]">
                    <th className="py-2.5 px-3">Date &amp; Voucher</th>
                    <th className="py-2.5 px-3">Description &amp; Vendor</th>
                    <th className="py-2.5 px-3">Category</th>
                    <th className="py-2.5 px-3">Channel</th>
                    <th className="py-2.5 px-3 text-right">Amount (ZMW)</th>
                    <th className="py-2.5 px-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {expenses
                    .filter((e) => expenseCategoryFilter === 'all' || e.category === expenseCategoryFilter)
                    .map((exp) => (
                      <tr key={exp.expense_id} className="hover:bg-slate-50/60">
                        <td className="py-2.5 px-3 font-mono text-[11px] text-slate-600">
                          <div className="font-semibold text-slate-900">{exp.expense_date}</div>
                          {exp.reference_no && <div className="text-slate-500">Ref: {exp.reference_no}</div>}
                        </td>
                        <td className="py-2.5 px-3">
                          <div className="font-semibold text-slate-900">{exp.title}</div>
                          <div className="text-[11px] text-slate-500">
                            Payee: {exp.vendor_name || 'School Supplier'} · {exp.term}
                          </div>
                        </td>
                        <td className="py-2.5 px-3 text-slate-700">{exp.category}</td>
                        <td className="py-2.5 px-3 text-slate-600">{exp.payment_method}</td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums font-bold text-rose-700">
                          -{fmtZmw(exp.amount)}
                        </td>
                        <td className="py-2.5 px-3 text-right">
                          <button
                            type="button"
                            onClick={() => {
                              dbStore.deleteSchoolExpense(exp.expense_id);
                              refresh();
                              flashNotice(`Removed expense "${exp.title}".`);
                            }}
                            className="p-1.5 text-slate-400 hover:text-rose-600 rounded cursor-pointer"
                            title="Delete expense"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  {expenses.filter((e) => expenseCategoryFilter === 'all' || e.category === expenseCategoryFilter).length === 0 && (
                    <tr>
                      <td colSpan={6} className="py-6 text-center text-slate-500">
                        No operating expenses recorded for this filter yet.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-bold text-slate-900">ZMW Financial Summaries &amp; P&amp;L Breakdown</h3>
                <p className="text-xs text-slate-500">
                  Real-time revenue by payment channel, expenditure breakdown, and fee collection by class.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  const rows: string[] = [
                    ['Section', 'Item', 'Billed (ZMW)', 'Collected / Amount (ZMW)', 'Outstanding / Notes'].map(escapeCsv).join(','),
                    ['P&L Summary', 'Total Fee Collections (Income)', pnlSummary.total_billed_fees.toFixed(2), pnlSummary.total_fee_collections.toFixed(2), 'Gross Tuition & Fee Receipts'].map(escapeCsv).join(','),
                    ['P&L Summary', 'Staff Payroll Disbursed', '0.00', (-pnlSummary.total_payroll_paid).toFixed(2), 'Paid Payslips'].map(escapeCsv).join(','),
                    ['P&L Summary', 'Operating & Petty Cash Expenses', '0.00', (-pnlSummary.total_operating_expenses).toFixed(2), `${expenses.length} vouchers`].map(escapeCsv).join(','),
                    ['P&L Summary', 'Student Fee Refunds', '0.00', (-pnlSummary.total_refunds_paid).toFixed(2), 'Processed refunds'].map(escapeCsv).join(','),
                    ['P&L Summary', 'Net Surplus / Deficit', '0.00', pnlSummary.net_surplus_deficit.toFixed(2), pnlSummary.net_surplus_deficit >= 0 ? 'SURPLUS' : 'DEFICIT'].map(escapeCsv).join(','),
                    ...classes.map((c) => {
                      const clsStus = students.filter((s) => s.class_id === c.class_id);
                      const ids = new Set(clsStus.map((s) => s.student_id));
                      const clsFees = fees.filter((f) => ids.has(f.student_id));
                      const b = clsFees.reduce((s, f) => s + (Number(f.total_amount) || 0), 0);
                      const p = clsFees.reduce((s, f) => s + (Number(f.paid_amount) || 0), 0);
                      return ['Class Collection', `${c.class_name} (${c.section})`, b.toFixed(2), p.toFixed(2), `Outstanding K ${Math.max(0, b - p).toFixed(2)}`]
                        .map(escapeCsv)
                        .join(',');
                    }),
                  ];
                  triggerFileDownload(`Financial_PnL_Summary_ZMW_${new Date().toISOString().slice(0, 10)}.csv`, rows.join('\n'));
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold rounded-lg cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Export P&amp;L &amp; Class CSV</span>
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
              <div className="border border-slate-200 rounded-lg overflow-hidden">
                <div className="px-3.5 py-2.5 bg-slate-50 border-b border-slate-200 font-bold text-slate-800">
                  Collections by Payment Channel
                </div>
                <div className="divide-y divide-slate-100">
                  {(
                    [
                      'MTN Mobile Money',
                      'Airtel Money',
                      'Zamtel Kwacha',
                      'Online Card Checkout',
                      'Bank Transfer / EFT',
                      'Cash',
                      'Cheque',
                    ] as PaymentChannel[]
                  ).map((ch) => {
                    const chTx = transactions.filter((t) => !t.is_voided && t.payment_channel === ch);
                    const total = chTx.reduce((s, t) => s + (Number(t.amount) || 0), 0);
                    return (
                      <div key={ch} className="px-3.5 py-2.5 flex items-center justify-between">
                        <span className="font-medium text-slate-700">{ch} ({chTx.length})</span>
                        <span className="font-mono tabular-nums font-bold text-slate-900">{fmtZmw(total)}</span>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="border border-slate-200 rounded-lg overflow-hidden">
                <div className="px-3.5 py-2.5 bg-slate-50 border-b border-slate-200 font-bold text-slate-800">
                  Expenditure by Category
                </div>
                <div className="divide-y divide-slate-100 max-h-72 overflow-y-auto">
                  {pnlSummary.expense_breakdown.map((eb) => (
                    <div key={eb.category} className="px-3.5 py-2.5 flex items-center justify-between gap-2">
                      <span className="font-medium text-slate-700 truncate">{eb.category}</span>
                      <span className="font-mono tabular-nums font-bold text-rose-700 shrink-0">{fmtZmw(eb.amount)}</span>
                    </div>
                  ))}
                  {pnlSummary.expense_breakdown.length === 0 && (
                    <div className="p-6 text-center text-slate-500">No expenditure entries yet.</div>
                  )}
                </div>
              </div>

              <div className="border border-slate-200 rounded-lg overflow-hidden">
                <div className="px-3.5 py-2.5 bg-slate-50 border-b border-slate-200 font-bold text-slate-800">
                  Class Collection Performance
                </div>
                <div className="divide-y divide-slate-100 max-h-72 overflow-y-auto">
                  {classes.map((c) => {
                    const clsStus = students.filter((s) => s.class_id === c.class_id);
                    const ids = new Set(clsStus.map((s) => s.student_id));
                    const clsFees = fees.filter((f) => ids.has(f.student_id));
                    const b = clsFees.reduce((s, f) => s + (Number(f.total_amount) || 0), 0);
                    const p = clsFees.reduce((s, f) => s + (Number(f.paid_amount) || 0), 0);
                    return (
                      <div key={c.class_id} className="px-3.5 py-2.5 flex items-center justify-between gap-2">
                        <span className="font-medium text-slate-700 truncate">
                          {c.class_name} ({c.section})
                        </span>
                        <span className="font-mono tabular-nums text-slate-900 shrink-0">
                          <strong className="text-emerald-700">{fmtZmw(p)}</strong> / {fmtZmw(b)}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>

          {/* Bank Statement CSV Reconciliation */}
          <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4 text-xs">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-bold text-slate-900">Bank Statement CSV Reconciliation</h3>
                <p className="text-xs text-slate-500">
                  Import or paste bank statement lines (<span className="font-mono">Date,Reference,Description,Amount</span>) to auto-match against posted fee receipts.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <label className="px-3 py-1.5 border border-slate-200 hover:bg-slate-50 rounded-lg font-semibold cursor-pointer text-slate-700">
                  Upload CSV File
                  <input
                    type="file"
                    accept=".csv,text/csv"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (!f) return;
                      f.text().then((txt) => setBankCsvText(txt));
                    }}
                  />
                </label>
                <button
                  type="button"
                  onClick={() => {
                    const res = dbStore.runBankCsvReconciliation(bankCsvText);
                    refresh();
                    flashNotice(
                      `Bank CSV reconciled: ${res.matchedCount} matched, ${res.unmatchedCount} unmatched line(s).`
                    );
                  }}
                  className="px-3.5 py-1.5 bg-slate-900 hover:bg-slate-800 text-white font-semibold rounded-lg cursor-pointer"
                >
                  Reconcile Bank CSV
                </button>
              </div>
            </div>
            <textarea
              rows={3}
              value={bankCsvText}
              onChange={(e) => setBankCsvText(e.target.value)}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg font-mono text-[11px] bg-slate-50"
            />
            {bankLines.length > 0 && (
              <div className="space-y-2">
                <div className="flex flex-wrap items-center gap-3 text-[11px] font-semibold">
                  <span className="px-2.5 py-1 rounded bg-emerald-50 text-emerald-800 border border-emerald-200">
                    Matched: {bankLines.filter((l) => l.status === 'matched').length}
                  </span>
                  <span className="px-2.5 py-1 rounded bg-amber-50 text-amber-800 border border-amber-200">
                    Unmatched: {bankLines.filter((l) => l.status === 'unmatched').length}
                  </span>
                </div>
                <div className="overflow-x-auto border border-slate-200 rounded-lg">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold uppercase text-[10px]">
                        <th className="py-2 px-3">Date &amp; Ref</th>
                        <th className="py-2 px-3">Description</th>
                        <th className="py-2 px-3 text-right">Amount (K)</th>
                        <th className="py-2 px-3">Reconciliation Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {bankLines.map((ln) => (
                        <tr key={ln.line_id}>
                          <td className="py-2 px-3 font-mono text-[11px]">
                            <div>{ln.date}</div>
                            <div className="text-indigo-700 font-semibold">{ln.reference}</div>
                          </td>
                          <td className="py-2 px-3 text-slate-700">{ln.description}</td>
                          <td className="py-2 px-3 text-right font-mono font-bold">{fmtZmw(ln.amount)}</td>
                          <td className="py-2 px-3">
                            {ln.status === 'matched' ? (
                              <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[10px] font-bold uppercase">
                                Matched {ln.matched_student_name ? `(${ln.matched_student_name})` : ''}
                              </span>
                            ) : (
                              <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-800 text-[10px] font-bold uppercase">
                                Unmatched
                              </span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>

          {/* Double-Entry General Ledger & Trial Balance */}
          <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4 text-xs">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-bold text-slate-900">Double-Entry General Ledger &amp; Trial Balance (ZMW)</h3>
                <p className="text-xs text-slate-500">
                  Real-time balanced Chart of Accounts across fee receipts, waivers, payroll, and operating expenditure.
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <span
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded font-bold text-[11px] ${
                    ledgerSummary.isBalanced
                      ? 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                      : 'bg-rose-100 text-rose-800 border border-rose-200'
                  }`}
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>{ledgerSummary.isBalanced ? 'Debits = Credits (Balanced)' : 'Out of Balance'}</span>
                </span>
                <button
                  type="button"
                  onClick={() => setShowJournalPreview((v) => !v)}
                  className="px-3 py-1.5 border border-slate-200 hover:bg-slate-50 rounded-lg font-semibold cursor-pointer"
                >
                  {showJournalPreview ? 'Hide Journal Lines' : `View Journal (${ledgerSummary.entries.length})`}
                </button>
              </div>
            </div>

            <div className="overflow-x-auto border border-slate-200 rounded-lg">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold uppercase text-[10px]">
                    <th className="py-2.5 px-3">Account Code</th>
                    <th className="py-2.5 px-3">Account Name</th>
                    <th className="py-2.5 px-3">Class</th>
                    <th className="py-2.5 px-3 text-right">Debit (K)</th>
                    <th className="py-2.5 px-3 text-right">Credit (K)</th>
                    <th className="py-2.5 px-3 text-right">Net Balance (K)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {ledgerSummary.trialBalance.map((acct) => (
                    <tr key={acct.account_code} className="hover:bg-slate-50/60">
                      <td className="py-2 px-3 font-mono font-bold text-slate-800">{acct.account_code}</td>
                      <td className="py-2 px-3 font-medium text-slate-900">{acct.account_name}</td>
                      <td className="py-2 px-3 text-slate-600">{acct.account_type}</td>
                      <td className="py-2 px-3 text-right font-mono tabular-nums">{fmtZmw(acct.total_debit)}</td>
                      <td className="py-2 px-3 text-right font-mono tabular-nums">{fmtZmw(acct.total_credit)}</td>
                      <td className="py-2 px-3 text-right font-mono tabular-nums font-semibold text-slate-900">
                        {fmtZmw(acct.net_balance)}
                      </td>
                    </tr>
                  ))}
                  <tr className="bg-slate-50 border-t-2 border-slate-300 font-bold text-slate-900">
                    <td colSpan={3} className="py-2.5 px-3 uppercase text-[11px]">Trial Balance Totals</td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums">{fmtZmw(ledgerSummary.totalDebit)}</td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums">{fmtZmw(ledgerSummary.totalCredit)}</td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-emerald-700">
                      {fmtZmw(Math.abs(ledgerSummary.totalDebit - ledgerSummary.totalCredit))}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            {showJournalPreview && (
              <div className="max-h-60 overflow-y-auto border border-slate-200 rounded-lg divide-y divide-slate-100">
                {ledgerSummary.entries.slice(0, 25).map((e) => (
                  <div key={e.entry_id} className="px-3 py-2 flex items-center justify-between gap-2 text-[11px]">
                    <div className="min-w-0">
                      <span className="font-mono text-slate-500 mr-2">{e.date}</span>
                      <span className="font-semibold text-slate-900">{e.account_code} {e.account_name}</span>
                      <span className="text-slate-500 ml-2 truncate">{e.description}</span>
                    </div>
                    <div className="font-mono font-semibold shrink-0">
                      {e.debit > 0 ? <span className="text-slate-800">DR {fmtZmw(e.debit)}</span> : <span className="text-emerald-700">CR {fmtZmw(e.credit)}</span>}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* 12. QUICKBOOKS INTEGRATION */}
      {section === 'quickbooks' && (
        <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-5 text-xs">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-base font-bold text-slate-900">QuickBooks Integration &amp; Accounting Sync (ZMW)</h3>
                <span
                  className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                    qbConnectInfo?.connected || qbStatus?.configured
                      ? 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                      : 'bg-slate-100 text-slate-700 border border-slate-200'
                  }`}
                >
                  {qbConnectInfo?.connected
                    ? `Connected Live (Realm ${qbConnectInfo.realm_id || gwForm.quickbooks_connected_realm_id || 'Active'})`
                    : qbStatus?.configured
                    ? `OAuth2 Ready${qbStatus.realm_id_masked ? ` (${qbStatus.realm_id_masked})` : ''}`
                    : 'CSV & IIF Journal Export Mode'}
                </span>
              </div>
              <p className="text-slate-500 mt-0.5">
                Connect Intuit QuickBooks Online via OAuth 2.0 to push balanced journal entries live, or export QuickBooks Online CSV and Desktop IIF batches.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {qbConnectInfo?.authorize_url && (
                <a
                  href={qbConnectInfo.authorize_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-indigo-600 hover:bg-indigo-500 text-white font-semibold rounded-lg"
                >
                  <span>{qbConnectInfo.connected ? 'Reconnect QuickBooks' : 'Connect QuickBooks OAuth'}</span>
                </a>
              )}
              <button
                type="button"
                disabled={qbPushBusy}
                onClick={handlePushQuickBooksLive}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white font-semibold rounded-lg cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" />
                <span>{qbPushBusy ? 'Pushing...' : 'Push Journal to QuickBooks'}</span>
              </button>
              <button
                type="button"
                onClick={handleExportQuickBooksCsv}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-semibold rounded-lg cursor-pointer"
              >
                <FileSpreadsheet className="w-4 h-4" />
                <span>Export CSV</span>
              </button>
              <button
                type="button"
                onClick={handleExportQuickBooksIif}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 border border-slate-300 hover:bg-slate-50 text-slate-800 font-semibold rounded-lg cursor-pointer"
              >
                <Download className="w-4 h-4" />
                <span>Export .IIF</span>
              </button>
            </div>
          </div>

          <form onSubmit={handleSaveGateway} className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block font-medium text-slate-700 mb-1">QuickBooks Company Profile</label>
              <input
                type="text"
                value={gwForm.quickbooks_company_name}
                onChange={(e) => setGwForm({ ...gwForm, quickbooks_company_name: e.target.value })}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">Tuition Income Account</label>
              <input
                type="text"
                value={gwForm.quickbooks_tuition_income_account}
                onChange={(e) => setGwForm({ ...gwForm, quickbooks_tuition_income_account: e.target.value })}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">Cash &amp; Bank Asset Account</label>
              <input
                type="text"
                value={gwForm.quickbooks_cash_bank_account}
                onChange={(e) => setGwForm({ ...gwForm, quickbooks_cash_bank_account: e.target.value })}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">Mobile Money Clearing Account</label>
              <input
                type="text"
                value={gwForm.quickbooks_mobile_money_account}
                onChange={(e) => setGwForm({ ...gwForm, quickbooks_mobile_money_account: e.target.value })}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">Payroll Salary Expense Account</label>
              <input
                type="text"
                value={gwForm.quickbooks_payroll_expense_account}
                onChange={(e) => setGwForm({ ...gwForm, quickbooks_payroll_expense_account: e.target.value })}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">NAPSA / NHIMA / PAYE Liability Account</label>
              <input
                type="text"
                value={gwForm.quickbooks_napsa_liability_account}
                onChange={(e) => setGwForm({ ...gwForm, quickbooks_napsa_liability_account: e.target.value })}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg"
              />
            </div>
            <div className="md:col-span-2 flex items-center justify-between pt-2">
              <span className="text-slate-500">
                Last Synced: {gateway.last_qb_sync_at ? gateway.last_qb_sync_at.slice(0, 16).replace('T', ' ') : 'Never'}
              </span>
              <button
                type="submit"
                className="px-4 py-2 border border-slate-300 hover:bg-slate-50 text-slate-800 font-semibold rounded-lg cursor-pointer"
              >
                Save Account Mapping
              </button>
            </div>
          </form>

          <div className="border border-slate-200 rounded-lg overflow-hidden">
            <div className="px-3.5 py-2 bg-slate-50 border-b border-slate-200 font-bold text-slate-800">
              QuickBooks Export &amp; Sync History ({qbLogs.length})
            </div>
            <div className="divide-y divide-slate-100">
              {qbLogs.length === 0 ? (
                <div className="p-6 text-center text-slate-500">
                  No QuickBooks export batches run yet. Click an export or push button above to generate a journal batch.
                </div>
              ) : (
                qbLogs.map((log) => (
                  <div key={log.sync_id} className="px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="font-semibold text-slate-900">{log.format}</span>
                      <span className="text-slate-500 ml-2">
                        {log.transactions_count} fee txns · {log.payslips_count} paid payslips · by {log.synced_by}
                      </span>
                    </div>
                    <div className="font-mono tabular-nums font-bold text-slate-900">
                      {fmtZmw(log.total_amount_zmw)} · {log.timestamp.slice(0, 16).replace('T', ' ')}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* 13. ZRA SMART INVOICE (VSDC TAX FISCALIZATION) */}
      {section === 'zra_smart_invoice' && (
        <div className="space-y-5 text-xs">
          <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-base font-bold text-slate-900">Zambia Revenue Authority (ZRA) Smart Invoice VSDC</h3>
                  <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase border border-slate-200 bg-slate-50 text-slate-800">
                    {zraStatus?.mode === 'live_vsdc' ? 'Live VSDC Connected' : 'Signed Preview Mode'}
                  </span>
                </div>
                <p className="text-slate-500 mt-0.5">
                  Configure institutional TPIN, VSDC Branch ID &amp; Device Serial, and fiscalize Tuition (Exempt) or Uniform/Bookshop (16% VAT) invoices.
                </p>
              </div>
              <div className="font-mono text-slate-700 tabular-nums">
                {zraInvoices.length} Fiscal Invoice(s)
              </div>
            </div>

            <form onSubmit={handleSaveGateway} className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">School TPIN</label>
                <input
                  type="text"
                  value={gwForm.zra_tpin || ''}
                  onChange={(e) => setGwForm({ ...gwForm, zra_tpin: e.target.value })}
                  placeholder="e.g. 1002345678"
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg font-mono"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Branch ID</label>
                <input
                  type="text"
                  value={gwForm.zra_branch_id || ''}
                  onChange={(e) => setGwForm({ ...gwForm, zra_branch_id: e.target.value })}
                  placeholder="000"
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg font-mono"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">VSDC Device Serial</label>
                <input
                  type="text"
                  value={gwForm.zra_device_serial || ''}
                  onChange={(e) => setGwForm({ ...gwForm, zra_device_serial: e.target.value })}
                  placeholder="VSDC-RYN-001"
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg font-mono"
                />
              </div>
              <div className="flex items-center justify-between gap-2">
                <label className="flex items-center gap-2 text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(gwForm.zra_auto_fiscalize_pos)}
                    onChange={(e) => setGwForm({ ...gwForm, zra_auto_fiscalize_pos: e.target.checked })}
                  />
                  <span>Auto-flag POS</span>
                </label>
                <button
                  type="submit"
                  className="px-3.5 py-2 bg-slate-900 hover:bg-slate-800 text-white font-semibold rounded-lg cursor-pointer whitespace-nowrap"
                >
                  Save VSDC
                </button>
              </div>
            </form>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <form
              onSubmit={handleIssueManualZraInvoice}
              className="lg:col-span-4 bg-white rounded-xl border border-slate-200 p-5 space-y-3"
            >
              <h4 className="text-sm font-bold text-slate-900 border-b border-slate-100 pb-2.5">
                Issue ZRA Fiscal Tax Invoice
              </h4>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Customer / Parent / Sponsor *</label>
                <input
                  type="text"
                  required
                  value={zraCustName}
                  onChange={(e) => setZraCustName(e.target.value)}
                  placeholder="e.g. Zambia National Commercial Bank"
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Buyer TPIN (Optional for B2B)</label>
                <input
                  type="text"
                  value={zraCustTpin}
                  onChange={(e) => setZraCustTpin(e.target.value)}
                  placeholder="10-digit TPIN"
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg font-mono"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Item / Fee Description *</label>
                <input
                  type="text"
                  required
                  value={zraLineDesc}
                  onChange={(e) => setZraLineDesc(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                />
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Tax-Inclusive Amount (ZMW)</label>
                  <input
                    type="number"
                    min="0.01"
                    step="0.01"
                    required
                    value={zraLineAmount}
                    onChange={(e) => setZraLineAmount(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg font-mono tabular-nums"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">ZRA Tax Category</label>
                  <select
                    value={zraTaxCat}
                    onChange={(e) => setZraTaxCat(e.target.value as any)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                  >
                    <option value="exempt">Exempt (Tuition)</option>
                    <option value="standard_vat">Standard VAT (16%)</option>
                    <option value="zero_rated">Zero Rated (0%)</option>
                  </select>
                </div>
              </div>
              <button
                type="submit"
                disabled={zraBusyId === 'manual'}
                className="w-full px-4 py-2 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white font-semibold rounded-lg cursor-pointer"
              >
                {zraBusyId === 'manual' ? 'Fiscalizing...' : 'Generate Fiscal Receipt'}
              </button>
            </form>

            <div className="lg:col-span-8 bg-white rounded-xl border border-slate-200 p-5 space-y-3">
              <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
                <h4 className="text-sm font-bold text-slate-900">Fiscalized Smart Invoice Ledger</h4>
                <span className="text-slate-500">Tax-exempt education &amp; 16% taxable store receipts</span>
              </div>
              {zraInvoices.length === 0 ? (
                <div className="py-10 text-center text-slate-500">
                  No ZRA fiscal invoices issued yet. Issue one on the left, click &ldquo;ZRA&rdquo; on any Fee Transaction, or fiscalize a Tuckshop/Uniform POS sale.
                </div>
              ) : (
                <div className="overflow-x-auto border border-slate-200 rounded-lg">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-200 text-[10px] uppercase tracking-wider text-slate-600">
                        <th className="py-2 px-3">ZRA Receipt &amp; Signature</th>
                        <th className="py-2 px-3">Customer / Source</th>
                        <th className="py-2 px-3 text-right">Subtotal</th>
                        <th className="py-2 px-3 text-right">VAT (16%)</th>
                        <th className="py-2 px-3 text-right">Total ZMW</th>
                        <th className="py-2 px-3 text-right">Verify</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {zraInvoices.map((inv) => (
                        <tr key={inv.fiscal_id} className="hover:bg-slate-50/70">
                          <td className="py-2.5 px-3 font-mono">
                            <div className="font-bold text-slate-900">{inv.zra_receipt_no}</div>
                            <div className="text-[10px] text-slate-500">{inv.fiscal_signature.slice(0, 16)}...</div>
                          </td>
                          <td className="py-2.5 px-3">
                            <div className="font-semibold text-slate-900">{inv.customer_name}</div>
                            <div className="text-[10px] text-slate-500 uppercase">
                              {inv.source_type.replace(/_/g, ' ')} · {inv.transmission_mode === 'live_vsdc' ? 'VSDC Live' : 'Preview'}
                            </div>
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-700">
                            {fmtZmw(inv.subtotal_zmw)}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-700">
                            {fmtZmw(inv.vat_amount_zmw)}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono tabular-nums font-bold text-emerald-700">
                            {fmtZmw(inv.total_zmw)}
                          </td>
                          <td className="py-2.5 px-3 text-right">
                            <a
                              href={inv.qr_verification_url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-indigo-600 hover:underline font-semibold"
                            >
                              Verify QR
                            </a>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* MODALS */}
      {selectedFeeForPayment && (
        <LazyModuleBoundary name="Record Payment" modal>
          <RecordPaymentModal
            fee={selectedFeeForPayment}
            onClose={() => setSelectedFeeForPayment(null)}
            onSuccess={(_updatedFee, meta) => {
              refresh();
              flashNotice(
                meta?.autoUnlocked
                  ? 'Mobile money verified and fee-balance result lock automatically unlocked!'
                  : meta?.verifiedOnline
                  ? 'Mobile money payment verified and Kwacha receipt issued.'
                  : 'ZMW fee payment recorded and transaction posted.'
              );
            }}
          />
        </LazyModuleBoundary>
      )}

      {selectedFeeForReceipt && (
        <LazyModuleBoundary name="Fee Receipt" modal>
          <PrintableFeeReceiptModal fee={selectedFeeForReceipt} onClose={() => setSelectedFeeForReceipt(null)} />
        </LazyModuleBoundary>
      )}

      {/* Printable Invoice Modal */}
      {invoiceToPrint && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs overflow-y-auto">
          <div className="bg-white rounded-xl border border-slate-200 shadow-2xl w-full max-w-xl p-6 space-y-4 text-xs">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <div>
                <h4 className="font-bold text-slate-900 text-base uppercase">{systemInfo.school_name}</h4>
                <p className="text-slate-500">Official Student Fee Invoice (ZMW)</p>
              </div>
              <button type="button" onClick={() => setInvoiceToPrint(null)} className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3 p-3 bg-slate-50 rounded-lg border border-slate-200">
              <div>
                <div className="text-slate-500 uppercase text-[10px]">Student</div>
                <div className="font-bold text-slate-900">{invoiceToPrint.first_name} {invoiceToPrint.last_name}</div>
                <div className="font-mono text-slate-600">{invoiceToPrint.admission_no}</div>
              </div>
              <div className="text-right">
                <div className="text-slate-500 uppercase text-[10px]">Invoice Ref</div>
                <div className="font-mono font-bold text-slate-900">INV-{String(invoiceToPrint.fee_id).padStart(4, '0')}</div>
                <div className="text-slate-600">Due: {invoiceToPrint.due_date}</div>
              </div>
            </div>
            <div className="border border-slate-200 rounded-lg p-3 space-y-2">
              <div className="flex justify-between font-bold text-slate-900">
                <span>{invoiceToPrint.title} ({invoiceToPrint.term || dbStore.getCurrentTerm()})</span>
                <span className="font-mono tabular-nums">{fmtZmw(invoiceToPrint.total_amount)}</span>
              </div>
              {invoiceToPrint.notes && <p className="text-slate-500">{invoiceToPrint.notes}</p>}
              <div className="flex justify-between text-emerald-700 border-t border-slate-100 pt-2">
                <span>Paid To Date</span>
                <span className="font-mono tabular-nums font-semibold">{fmtZmw(invoiceToPrint.paid_amount)}</span>
              </div>
              <div className="flex justify-between font-bold text-rose-700 text-sm border-t border-slate-200 pt-2">
                <span>Balance Due (ZMW)</span>
                <span className="font-mono tabular-nums">
                  {fmtZmw(Math.max(0, (Number(invoiceToPrint.total_amount) || 0) - (Number(invoiceToPrint.paid_amount) || 0)))}
                </span>
              </div>
            </div>
            <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg space-y-1 text-[11px] text-slate-700">
              <div className="font-bold text-slate-900">Accepted ZMW Payment Channels</div>
              <div>MTN MoMo: {gateway.mtn_momo_merchant_code} · Airtel Money: {gateway.airtel_money_merchant_code} · Zamtel Kwacha: {gateway.zamtel_kwacha_merchant_code}</div>
              <div>Bank: {gateway.bank_name} · Acc {gateway.bank_account_number} ({gateway.bank_branch})</div>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-slate-900 text-white font-semibold rounded-lg cursor-pointer"
              >
                <Printer className="w-4 h-4" />
                <span>Print Invoice</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Printable Payslip Modal */}
      {payslipToPrint && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs overflow-y-auto">
          <div className="bg-white rounded-xl border border-slate-200 shadow-2xl w-full max-w-lg p-6 space-y-4 text-xs">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <div>
                <h4 className="font-bold text-slate-900 text-base uppercase">{systemInfo.school_name}</h4>
                <p className="text-slate-500">Employee Payslip · Period {payslipToPrint.pay_period} (ZMW)</p>
              </div>
              <button type="button" onClick={() => setPayslipToPrint(null)} className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3 p-3 bg-slate-50 rounded-lg border border-slate-200">
              <div>
                <div className="font-bold text-slate-900">{payslipToPrint.employee_name}</div>
                <div className="text-slate-600">{payslipToPrint.role_title}</div>
              </div>
              <div className="text-right font-mono">
                <div className="font-semibold text-slate-900">{payslipToPrint.employee_code}</div>
                <div className="text-slate-600">{payslipToPrint.payment_method}</div>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="border border-slate-200 rounded-lg p-3 space-y-1.5">
                <div className="font-bold text-slate-900 border-b border-slate-100 pb-1">Earnings (ZMW)</div>
                <div className="flex justify-between"><span>Basic Salary</span><span className="font-mono tabular-nums">{fmtZmw(payslipToPrint.basic_salary)}</span></div>
                <div className="flex justify-between"><span>Housing Allowance</span><span className="font-mono tabular-nums">{fmtZmw(payslipToPrint.housing_allowance)}</span></div>
                <div className="flex justify-between"><span>Transport Allowance</span><span className="font-mono tabular-nums">{fmtZmw(payslipToPrint.transport_allowance)}</span></div>
                <div className="flex justify-between"><span>Responsibility</span><span className="font-mono tabular-nums">{fmtZmw(payslipToPrint.responsibility_allowance)}</span></div>
                <div className="flex justify-between font-bold border-t border-slate-100 pt-1"><span>Gross Pay</span><span className="font-mono tabular-nums">{fmtZmw(payslipToPrint.gross_pay)}</span></div>
              </div>
              <div className="border border-slate-200 rounded-lg p-3 space-y-1.5">
                <div className="font-bold text-slate-900 border-b border-slate-100 pb-1">Deductions (ZMW)</div>
                <div className="flex justify-between"><span>NAPSA (5%)</span><span className="font-mono tabular-nums">{fmtZmw(payslipToPrint.napsa_deduction)}</span></div>
                <div className="flex justify-between"><span>NHIMA (1%)</span><span className="font-mono tabular-nums">{fmtZmw(payslipToPrint.nhima_deduction)}</span></div>
                <div className="flex justify-between"><span>PAYE Tax</span><span className="font-mono tabular-nums">{fmtZmw(payslipToPrint.paye_tax)}</span></div>
                <div className="flex justify-between"><span>Other</span><span className="font-mono tabular-nums">{fmtZmw(payslipToPrint.other_deductions)}</span></div>
                <div className="flex justify-between font-bold text-rose-700 border-t border-slate-100 pt-1"><span>Total Deductions</span><span className="font-mono tabular-nums">{fmtZmw(payslipToPrint.total_deductions)}</span></div>
              </div>
            </div>
            <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-lg flex items-center justify-between font-bold text-emerald-900 text-sm">
              <span>Net Salary Payable (ZMW)</span>
              <span className="font-mono tabular-nums">{fmtZmw(payslipToPrint.net_pay)}</span>
            </div>
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-slate-900 text-white font-semibold rounded-lg cursor-pointer"
              >
                <Printer className="w-4 h-4" />
                <span>Print Payslip</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Create Fee Structure Modal */}
      {showStructureModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs overflow-y-auto">
          <form
            onSubmit={handleSaveFeeStructure}
            className="bg-white rounded-xl border border-slate-200 shadow-2xl w-full max-w-lg p-6 space-y-4 text-xs"
          >
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h4 className="font-bold text-slate-900 text-sm">Create Class Fee Structure (ZMW)</h4>
              <button type="button" onClick={() => setShowStructureModal(false)} className="text-slate-400 hover:text-slate-700 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="sm:col-span-2">
                <label className="block font-medium text-slate-700 mb-1">Fee Package Title *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Grade 10 Term 1 Tuition & Lab Package"
                  value={strName}
                  onChange={(e) => setStrName(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                />
              </div>
              <div>
                <label className="block font-medium text-slate-700 mb-1">Target Class</label>
                <select
                  value={strClassId}
                  onChange={(e) => setStrClassId(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                >
                  <option value="all">All Classes</option>
                  {classes.map((c) => (
                    <option key={c.class_id} value={String(c.class_id)}>
                      {c.class_name} ({c.section})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-medium text-slate-700 mb-1">Academic Year, Term &amp; Due Date</label>
                <div className="flex flex-wrap gap-2">
                  <YearTermSelector
                    value={strTerm}
                    onChange={setStrTerm}
                    compact
                    selectClassName="px-2 py-2 border border-slate-200 rounded-lg bg-white"
                  />
                  <input
                    type="date"
                    value={strDueDate}
                    onChange={(e) => setStrDueDate(e.target.value)}
                    className="flex-1 min-w-[130px] px-2 py-2 border border-slate-200 rounded-lg"
                  />
                </div>
              </div>
            </div>
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-slate-700">Fee Line Items (ZMW)</span>
                <button
                  type="button"
                  onClick={() => setStrItems([...strItems, { item_name: '', amount: 0 }])}
                  className="text-indigo-600 font-semibold cursor-pointer"
                >
                  + Add Line
                </button>
              </div>
              {strItems.map((it, idx) => (
                <div key={idx} className="flex items-center gap-2">
                  <input
                    type="text"
                    placeholder="Item name (e.g. PTA Levy)"
                    value={it.item_name}
                    onChange={(e) => {
                      const next = [...strItems];
                      next[idx] = { ...next[idx], item_name: e.target.value };
                      setStrItems(next);
                    }}
                    className="flex-1 px-3 py-1.5 border border-slate-200 rounded-lg"
                  />
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={it.amount}
                    onChange={(e) => {
                      const next = [...strItems];
                      next[idx] = { ...next[idx], amount: parseFloat(e.target.value) || 0 };
                      setStrItems(next);
                    }}
                    className="w-28 px-3 py-1.5 border border-slate-200 rounded-lg font-mono text-right"
                  />
                </div>
              ))}
            </div>
            <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
              <button type="button" onClick={() => setShowStructureModal(false)} className="px-4 py-2 border border-slate-200 rounded-lg cursor-pointer">
                Cancel
              </button>
              <button type="submit" className="px-4 py-2 bg-slate-900 text-white font-semibold rounded-lg cursor-pointer">
                Save Structure ({fmtZmw(strItems.reduce((s, i) => s + (Number(i.amount) || 0), 0))})
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Issue Individual Invoice Modal */}
      {showInvoiceModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs overflow-y-auto">
          <form
            onSubmit={handleCreateSingleInvoice}
            className="bg-white rounded-xl border border-slate-200 shadow-2xl w-full max-w-md p-6 space-y-4 text-xs"
          >
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h4 className="font-bold text-slate-900 text-sm">Issue Student ZMW Invoice</h4>
              <button type="button" onClick={() => setShowInvoiceModal(false)} className="text-slate-400 hover:text-slate-700 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">Student *</label>
              <select
                required
                value={invStudentId}
                onChange={(e) => setInvStudentId(e.target.value)}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg"
              >
                <option value="">-- Select Learner --</option>
                {students.map((s) => (
                  <option key={s.student_id} value={String(s.student_id)}>
                    {s.first_name} {s.last_name} ({s.admission_no})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">Invoice Description *</label>
              <input
                type="text"
                required
                placeholder="e.g. Term 1 Tuition & Lab Fee"
                value={invTitle}
                onChange={(e) => setInvTitle(e.target.value)}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-medium text-slate-700 mb-1">Amount (ZMW / K) *</label>
                <input
                  type="number"
                  step="0.01"
                  min="1"
                  required
                  value={invAmount}
                  onChange={(e) => setInvAmount(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg font-mono"
                />
              </div>
              <div>
                <label className="block font-medium text-slate-700 mb-1">Due Date</label>
                <input
                  type="date"
                  value={invDueDate}
                  onChange={(e) => setInvDueDate(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                />
              </div>
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">Academic Year &amp; Term</label>
              <YearTermSelector
                value={invTerm}
                onChange={setInvTerm}
                compact
                selectClassName="px-3 py-2 border border-slate-200 rounded-lg bg-white"
              />
            </div>
            <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
              <button type="button" onClick={() => setShowInvoiceModal(false)} className="px-4 py-2 border border-slate-200 rounded-lg cursor-pointer">
                Cancel
              </button>
              <button type="submit" className="px-4 py-2 bg-slate-900 text-white font-semibold rounded-lg cursor-pointer">
                Issue Invoice
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Add / Edit Staff Payroll Modal */}
      {showPayrollModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs overflow-y-auto">
          <form
            onSubmit={handleSavePayrollProfile}
            className="bg-white rounded-xl border border-slate-200 shadow-2xl w-full max-w-lg p-6 space-y-3 text-xs my-8"
          >
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h4 className="font-bold text-slate-900 text-sm">Staff Payroll Profile (ZMW)</h4>
              <button type="button" onClick={() => setShowPayrollModal(false)} className="text-slate-400 hover:text-slate-700 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-medium text-slate-700 mb-1">Employee Name *</label>
                <input type="text" required value={profName} onChange={(e) => setProfName(e.target.value)} className="w-full px-3 py-1.5 border border-slate-200 rounded-lg" />
              </div>
              <div>
                <label className="block font-medium text-slate-700 mb-1">Employee Code *</label>
                <input type="text" required value={profCode} onChange={(e) => setProfCode(e.target.value)} className="w-full px-3 py-1.5 border border-slate-200 rounded-lg font-mono" />
              </div>
              <div>
                <label className="block font-medium text-slate-700 mb-1">Role / Designation</label>
                <input type="text" value={profRole} onChange={(e) => setProfRole(e.target.value)} className="w-full px-3 py-1.5 border border-slate-200 rounded-lg" />
              </div>
              <div>
                <label className="block font-medium text-slate-700 mb-1">Payout Method</label>
                <select value={profPayMethod} onChange={(e) => setProfPayMethod(e.target.value as StaffPayrollProfile['payment_method'])} className="w-full px-3 py-1.5 border border-slate-200 rounded-lg">
                  <option value="Bank Transfer">Bank Transfer</option>
                  <option value="MTN Mobile Money">MTN Mobile Money</option>
                  <option value="Airtel Money">Airtel Money</option>
                  <option value="Zamtel Kwacha">Zamtel Kwacha</option>
                  <option value="Cash">Cash</option>
                </select>
              </div>
              <div className="col-span-2">
                <label className="block font-medium text-slate-700 mb-1">Bank Account / Mobile Number *</label>
                <input type="text" required value={profAccount} onChange={(e) => setProfAccount(e.target.value)} className="w-full px-3 py-1.5 border border-slate-200 rounded-lg font-mono" />
              </div>
              <div>
                <label className="block font-medium text-slate-700 mb-1">Basic Salary (K) *</label>
                <input type="number" step="0.01" min="0" required value={profBasic} onChange={(e) => setProfBasic(e.target.value)} className="w-full px-3 py-1.5 border border-slate-200 rounded-lg font-mono" />
              </div>
              <div>
                <label className="block font-medium text-slate-700 mb-1">Housing Allowance (K)</label>
                <input type="number" step="0.01" min="0" value={profHousing} onChange={(e) => setProfHousing(e.target.value)} className="w-full px-3 py-1.5 border border-slate-200 rounded-lg font-mono" />
              </div>
              <div>
                <label className="block font-medium text-slate-700 mb-1">Transport Allowance (K)</label>
                <input type="number" step="0.01" min="0" value={profTransport} onChange={(e) => setProfTransport(e.target.value)} className="w-full px-3 py-1.5 border border-slate-200 rounded-lg font-mono" />
              </div>
              <div>
                <label className="block font-medium text-slate-700 mb-1">PAYE Tax (K)</label>
                <input type="number" step="0.01" min="0" value={profPaye} onChange={(e) => setProfPaye(e.target.value)} className="w-full px-3 py-1.5 border border-slate-200 rounded-lg font-mono" />
              </div>
            </div>
            <div className="p-2.5 bg-slate-50 border border-slate-200 rounded-lg text-[11px] text-slate-600">
              Auto-calculated statutory deductions: NAPSA (5% = {fmtZmw((parseFloat(profBasic) || 0) * 0.05)}) · NHIMA (1% = {fmtZmw((parseFloat(profBasic) || 0) * 0.01)})
            </div>
            <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
              <button type="button" onClick={() => setShowPayrollModal(false)} className="px-4 py-2 border border-slate-200 rounded-lg cursor-pointer">
                Cancel
              </button>
              <button type="submit" className="px-4 py-2 bg-slate-900 text-white font-semibold rounded-lg cursor-pointer">
                Save Salary Profile
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
