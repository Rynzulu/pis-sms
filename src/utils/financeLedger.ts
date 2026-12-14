export type FeeAdjustmentKind = 'waiver' | 'scholarship' | 'bursary' | 'sibling_discount' | 'credit_note' | 'opening_balance';

export interface FeeAdjustmentInput {
  adjustment_id: string;
  student_id: number;
  fee_id?: number | null;
  term?: string;
  kind: FeeAdjustmentKind;
  title: string;
  amount: number;
  campus_id?: string;
  is_voided?: boolean;
}

export interface InstallmentItemInput {
  installment_no: number;
  due_date: string;
  amount: number;
}

export interface InstallmentPlanInput {
  plan_id: string;
  fee_id: number;
  student_id: number;
  installments: InstallmentItemInput[];
}

export interface InstallmentScheduleStatus {
  installment_no: number;
  due_date: string;
  amount: number;
  covered_amount: number;
  remaining_amount: number;
  status: 'paid' | 'partial' | 'overdue' | 'upcoming';
}

export interface BankStatementLine {
  line_id: string;
  date: string;
  reference: string;
  description: string;
  amount: number;
  matched_transaction_id?: string | null;
  status: 'matched' | 'unmatched';
}

export interface LedgerTransactionInput {
  transaction_id: string;
  student_name: string;
  payment_channel: string;
  reference_no: string;
  amount: number;
  timestamp: string;
  is_voided?: boolean;
  campus_id?: string;
}

export interface LedgerExpenseInput {
  expense_id: string;
  title: string;
  category: string;
  amount: number;
  payment_method: string;
  expense_date: string;
  reference_no?: string;
  campus_id?: string;
}

export interface LedgerPayslipInput {
  payslip_id: string;
  employee_name: string;
  pay_period: string;
  gross_pay: number;
  net_pay: number;
  napsa_deduction: number;
  nhima_deduction: number;
  paye_tax: number;
  status: string;
  created_at: string;
  campus_id?: string;
}

export interface DoubleEntryLedgerRow {
  entry_id: string;
  date: string;
  account_code: string;
  account_name: string;
  account_type: 'Asset' | 'Liability' | 'Income' | 'Expense' | 'Contra-Income';
  description: string;
  reference: string;
  debit: number;
  credit: number;
  campus_id?: string;
}

export interface TrialBalanceAccountSummary {
  account_code: string;
  account_name: string;
  account_type: DoubleEntryLedgerRow['account_type'];
  total_debit: number;
  total_credit: number;
  net_balance: number;
}

export function roundMoney(n: number): number {
  return Math.round((Number(n) || 0) * 100) / 100;
}

/**
 * Computes net payable fee amount after applying scholarships, waivers, sibling discounts,
 * credit notes (all reducing balance) and opening balance carry-forwards (increasing balance).
 */
export function computeAdjustedFeeAmount(
  grossAmount: number,
  adjustments: FeeAdjustmentInput[],
  studentId: number,
  feeId?: number | null,
  term?: string
): { netAmount: number; totalCredits: number; totalAdditions: number } {
  let totalCredits = 0;
  let totalAdditions = 0;

  for (const adj of adjustments || []) {
    if (!adj || adj.is_voided) continue;
    if (Number(adj.student_id) !== Number(studentId)) continue;
    if (adj.fee_id != null && feeId != null && Number(adj.fee_id) !== Number(feeId)) continue;
    if (adj.fee_id == null && term && adj.term && adj.term !== term) continue;

    const amt = Math.max(0, Number(adj.amount) || 0);
    if (adj.kind === 'opening_balance') {
      totalAdditions += amt;
    } else {
      totalCredits += amt;
    }
  }

  const netAmount = Math.max(0, roundMoney(Number(grossAmount || 0) + totalAdditions - totalCredits));
  return {
    netAmount,
    totalCredits: roundMoney(totalCredits),
    totalAdditions: roundMoney(totalAdditions),
  };
}

export function evaluateInstallmentSchedule(
  installments: InstallmentItemInput[],
  totalPaidAmount: number,
  todayIso: string = new Date().toISOString().slice(0, 10)
): InstallmentScheduleStatus[] {
  const sorted = [...(installments || [])].sort((a, b) => a.installment_no - b.installment_no);
  let remainingPaidPool = Math.max(0, Number(totalPaidAmount) || 0);

  return sorted.map((inst) => {
    const instAmount = Math.max(0, Number(inst.amount) || 0);
    const covered = Math.min(instAmount, remainingPaidPool);
    remainingPaidPool = Math.max(0, remainingPaidPool - covered);
    const remaining = roundMoney(instAmount - covered);

    let status: InstallmentScheduleStatus['status'] = 'upcoming';
    if (remaining <= 0.009) {
      status = 'paid';
    } else if (covered > 0) {
      status = 'partial';
    } else if (inst.due_date && inst.due_date < todayIso) {
      status = 'overdue';
    }

    return {
      installment_no: inst.installment_no,
      due_date: inst.due_date,
      amount: roundMoney(instAmount),
      covered_amount: roundMoney(covered),
      remaining_amount: remaining,
      status,
    };
  });
}

export function parseBankStatementCsv(csvText: string): Array<{ date: string; reference: string; description: string; amount: number }> {
  const lines = String(csvText || '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length === 0) return [];

  const rows: Array<{ date: string; reference: string; description: string; amount: number }> = [];
  for (let i = 0; i < lines.length; i++) {
    const cols = lines[i].split(',').map((c) => c.trim().replace(/^"|"$/g, ''));
    if (i === 0 && /date|amount|ref/i.test(lines[i])) continue;
    if (cols.length < 3) continue;
    const date = cols[0] || new Date().toISOString().slice(0, 10);
    const reference = cols[1] || '';
    const amountRaw = cols.length >= 4 ? cols[3] : cols[2];
    const description = cols.length >= 4 ? cols[2] : 'Bank Deposit';
    const amount = Number(String(amountRaw).replace(/[^0-9.-]/g, ''));
    if (!Number.isFinite(amount) || amount <= 0) continue;
    rows.push({ date, reference, description, amount: roundMoney(amount) });
  }
  return rows;
}

export function reconcileBankStatementLines(
  bankRows: Array<{ date: string; reference: string; description: string; amount: number }>,
  transactions: LedgerTransactionInput[]
): BankStatementLine[] {
  const activeTxs = (transactions || []).filter((t) => !t.is_voided);
  const usedTxIds = new Set<string>();

  return bankRows.map((row, idx) => {
    const rowRef = row.reference.trim().toLowerCase();
    // 1. Exact reference + exact amount match
    let matched = activeTxs.find(
      (tx) =>
        !usedTxIds.has(tx.transaction_id) &&
        rowRef &&
        String(tx.reference_no || '').trim().toLowerCase() === rowRef &&
        Math.abs(Number(tx.amount) - row.amount) < 0.01
    );
    // 2. Partial reference match + same amount
    if (!matched && rowRef.length >= 4) {
      matched = activeTxs.find(
        (tx) =>
          !usedTxIds.has(tx.transaction_id) &&
          (String(tx.reference_no || '').toLowerCase().includes(rowRef) ||
            row.description.toLowerCase().includes(String(tx.reference_no || '').toLowerCase())) &&
          Math.abs(Number(tx.amount) - row.amount) < 0.01
      );
    }
    if (matched) {
      usedTxIds.add(matched.transaction_id);
    }

    return {
      line_id: `bnk_${idx}_${row.reference || idx}`,
      date: row.date,
      reference: row.reference,
      description: row.description,
      amount: row.amount,
      matched_transaction_id: matched ? matched.transaction_id : null,
      status: matched ? 'matched' : 'unmatched',
    };
  });
}

function resolveChannelAssetAccount(channel: string): { code: string; name: string } {
  const c = String(channel || '').toLowerCase();
  if (c.includes('mtn') || c.includes('airtel') || c.includes('zamtel') || c.includes('mobile')) {
    return { code: '1020', name: 'Mobile Money Clearing Account' };
  }
  if (c.includes('bank') || c.includes('eft') || c.includes('card') || c.includes('cheque')) {
    return { code: '1010', name: 'School Bank Current Account' };
  }
  return { code: '1000', name: 'Cash on Hand / Bursar Safe' };
}

export function computeDoubleEntryLedger(params: {
  transactions: LedgerTransactionInput[];
  adjustments: FeeAdjustmentInput[];
  expenses: LedgerExpenseInput[];
  payslips: LedgerPayslipInput[];
}): {
  entries: DoubleEntryLedgerRow[];
  trialBalance: TrialBalanceAccountSummary[];
  totalDebit: number;
  totalCredit: number;
  isBalanced: boolean;
} {
  const entries: DoubleEntryLedgerRow[] = [];

  // 1. Fee Receipts (Debit Asset Cash/Bank/MoMo, Credit Tuition Fee Income 4000)
  for (const tx of params.transactions || []) {
    if (tx.is_voided) continue;
    const amt = roundMoney(tx.amount);
    if (amt <= 0) continue;
    const asset = resolveChannelAssetAccount(tx.payment_channel);
    const date = (tx.timestamp || '').slice(0, 10) || new Date().toISOString().slice(0, 10);

    entries.push({
      entry_id: `gl_tx_dr_${tx.transaction_id}`,
      date,
      account_code: asset.code,
      account_name: asset.name,
      account_type: 'Asset',
      description: `Fee Receipt — ${tx.student_name} (${tx.payment_channel})`,
      reference: tx.reference_no || tx.transaction_id,
      debit: amt,
      credit: 0,
      campus_id: tx.campus_id,
    });
    entries.push({
      entry_id: `gl_tx_cr_${tx.transaction_id}`,
      date,
      account_code: '4000',
      account_name: 'Tuition & Academic Fee Income',
      account_type: 'Income',
      description: `Fee Revenue — ${tx.student_name}`,
      reference: tx.reference_no || tx.transaction_id,
      debit: 0,
      credit: amt,
      campus_id: tx.campus_id,
    });
  }

  // 2. Fee Waivers / Scholarships / Credit Notes (Debit Contra-Income 4090, Credit Fee Receivable 1200)
  for (const adj of params.adjustments || []) {
    if (adj.is_voided || adj.kind === 'opening_balance') continue;
    const amt = roundMoney(adj.amount);
    if (amt <= 0) continue;
    const date = new Date().toISOString().slice(0, 10);

    entries.push({
      entry_id: `gl_adj_dr_${adj.adjustment_id}`,
      date,
      account_code: '4090',
      account_name: 'Scholarships, Waivers & Fee Discounts',
      account_type: 'Contra-Income',
      description: `${adj.kind.replace(/_/g, ' ')} — ${adj.title}`,
      reference: adj.adjustment_id,
      debit: amt,
      credit: 0,
      campus_id: adj.campus_id,
    });
    entries.push({
      entry_id: `gl_adj_cr_${adj.adjustment_id}`,
      date,
      account_code: '1200',
      account_name: 'Student Fees Receivable',
      account_type: 'Asset',
      description: `Fee Waiver Credit — ${adj.title}`,
      reference: adj.adjustment_id,
      debit: 0,
      credit: amt,
      campus_id: adj.campus_id,
    });
  }

  // 3. Operating Expenses (Debit Expense 5100, Credit Asset)
  for (const exp of params.expenses || []) {
    const amt = roundMoney(exp.amount);
    if (amt <= 0) continue;
    const asset = resolveChannelAssetAccount(exp.payment_method);
    const date = (exp.expense_date || '').slice(0, 10) || new Date().toISOString().slice(0, 10);

    entries.push({
      entry_id: `gl_exp_dr_${exp.expense_id}`,
      date,
      account_code: '5100',
      account_name: `Operating Expenses (${exp.category})`,
      account_type: 'Expense',
      description: exp.title,
      reference: exp.reference_no || exp.expense_id,
      debit: amt,
      credit: 0,
      campus_id: exp.campus_id,
    });
    entries.push({
      entry_id: `gl_exp_cr_${exp.expense_id}`,
      date,
      account_code: asset.code,
      account_name: asset.name,
      account_type: 'Asset',
      description: `Payment for ${exp.title}`,
      reference: exp.reference_no || exp.expense_id,
      debit: 0,
      credit: amt,
      campus_id: exp.campus_id,
    });
  }

  // 4. Paid/Processed Payroll (Debit Payroll Expense 5000, Credit Bank/Cash + Statutory Liabilities 2100)
  for (const ps of params.payslips || []) {
    if (ps.status === 'draft') continue;
    const gross = roundMoney(ps.gross_pay);
    if (gross <= 0) continue;
    const statutory = roundMoney((ps.napsa_deduction || 0) + (ps.nhima_deduction || 0) + (ps.paye_tax || 0));
    const netOutflow = roundMoney(Math.max(0, gross - statutory));
    const date = (ps.created_at || '').slice(0, 10) || new Date().toISOString().slice(0, 10);

    entries.push({
      entry_id: `gl_pay_dr_${ps.payslip_id}`,
      date,
      account_code: '5000',
      account_name: 'Staff Salaries & Allowances Expense',
      account_type: 'Expense',
      description: `Payroll (${ps.pay_period}) — ${ps.employee_name}`,
      reference: ps.payslip_id,
      debit: gross,
      credit: 0,
      campus_id: ps.campus_id,
    });
    if (netOutflow > 0) {
      entries.push({
        entry_id: `gl_pay_cr_bank_${ps.payslip_id}`,
        date,
        account_code: '1010',
        account_name: 'School Bank Current Account',
        account_type: 'Asset',
        description: `Net Salary Disbursement — ${ps.employee_name}`,
        reference: ps.payslip_id,
        debit: 0,
        credit: netOutflow,
        campus_id: ps.campus_id,
      });
    }
    if (statutory > 0) {
      entries.push({
        entry_id: `gl_pay_cr_stat_${ps.payslip_id}`,
        date,
        account_code: '2100',
        account_name: 'PAYE / NAPSA / NHIMA Liabilities',
        account_type: 'Liability',
        description: `Statutory Deductions — ${ps.employee_name}`,
        reference: ps.payslip_id,
        debit: 0,
        credit: statutory,
        campus_id: ps.campus_id,
      });
    }
  }

  const acctMap = new Map<string, TrialBalanceAccountSummary>();
  let totalDebit = 0;
  let totalCredit = 0;

  for (const row of entries) {
    totalDebit += row.debit;
    totalCredit += row.credit;
    const existing = acctMap.get(row.account_code) || {
      account_code: row.account_code,
      account_name: row.account_name,
      account_type: row.account_type,
      total_debit: 0,
      total_credit: 0,
      net_balance: 0,
    };
    existing.total_debit = roundMoney(existing.total_debit + row.debit);
    existing.total_credit = roundMoney(existing.total_credit + row.credit);
    existing.net_balance = roundMoney(existing.total_debit - existing.total_credit);
    acctMap.set(row.account_code, existing);
  }

  const trialBalance = Array.from(acctMap.values()).sort((a, b) => a.account_code.localeCompare(b.account_code));
  const roundedDebit = roundMoney(totalDebit);
  const roundedCredit = roundMoney(totalCredit);

  return {
    entries: entries.sort((a, b) => b.date.localeCompare(a.date)),
    trialBalance,
    totalDebit: roundedDebit,
    totalCredit: roundedCredit,
    isBalanced: Math.abs(roundedDebit - roundedCredit) < 0.02,
  };
}
