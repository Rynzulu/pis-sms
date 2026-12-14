import React, { useState } from 'react';
import {
  X,
  CreditCard,
  Smartphone,
  ShieldCheck,
  CheckCircle2,
  AlertCircle,
  Unlock,
} from 'lucide-react';
import { dbStore } from '../../services/dbStore';
import { apiClient } from '../../services/apiClient';
import { FeeRecord, PaymentChannel } from '../../types';
import { useAuth } from '../../context/AuthContext';

interface RecordPaymentModalProps {
  fee: FeeRecord;
  onClose: () => void;
  onSuccess: (updatedFee: FeeRecord, meta?: { autoUnlocked?: boolean; verifiedOnline?: boolean }) => void;
}

type MobileMoneyChannel = 'MTN Mobile Money' | 'Airtel Money' | 'Zamtel Kwacha';

const isMobileMoneyChannel = (ch: PaymentChannel): ch is MobileMoneyChannel =>
  ch === 'MTN Mobile Money' || ch === 'Airtel Money' || ch === 'Zamtel Kwacha';

export const RecordPaymentModal: React.FC<RecordPaymentModalProps> = ({ fee, onClose, onSuccess }) => {
  const { currentUser } = useAuth();
  const gateway = dbStore.getFinanceGatewaySettings();
  const totalAmount = Number(fee.total_amount) || 0;
  const paidAmount = Number(fee.paid_amount) || 0;
  const remaining = Math.max(0, totalAmount - paidAmount);

  const isGuardianOrLearner = currentUser?.role === 'parent' || currentUser?.role === 'student';

  const [amount, setAmount] = useState(remaining.toFixed(2));
  const [paymentChannel, setPaymentChannel] = useState<PaymentChannel>('MTN Mobile Money');
  const [referenceNo, setReferenceNo] = useState('');
  const [payerAccount, setPayerAccount] = useState(() => {
    const stu = dbStore.getStudents().find((s) => Number(s.student_id) === Number(fee.student_id));
    return dbStore.extractGuardianPhone(stu) || '';
  });
  const [notes, setNotes] = useState('');
  const [verifyLive, setVerifyLive] = useState<boolean>(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [verifiedSuccess, setVerifiedSuccess] = useState<{
    fee: FeeRecord;
    receiptNo: string;
    referenceNo: string;
    autoUnlocked: boolean;
    message: string;
  } | null>(null);
  const [pendingSubmission, setPendingSubmission] = useState<{
    referenceNo: string;
    channel: string;
    amount: number;
    message: string;
  } | null>(null);
  const [stkBusy, setStkBusy] = useState(false);
  const [stkFeedback, setStkFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  const isMobileMoney = isMobileMoneyChannel(paymentChannel);
  const shouldUseLiveVerification = isGuardianOrLearner || (isMobileMoney && verifyLive);

  const handleSendStkPush = async () => {
    setErrorMsg(null);
    setStkFeedback(null);
    if (!isMobileMoneyChannel(paymentChannel)) return;
    const payNum = parseFloat(amount);
    if (isNaN(payNum) || payNum <= 0) {
      setErrorMsg('Enter a valid positive ZMW amount before sending a Mobile Money prompt.');
      return;
    }
    const cleanPhone = payerAccount.replace(/\s+/g, '').trim();
    if (!/^(\+?260|0)?[579]\d{7,8}$/.test(cleanPhone)) {
      setErrorMsg('Enter a valid Zambian Mobile Money number (e.g. 0977123456) to receive the PIN prompt.');
      return;
    }
    setStkBusy(true);
    try {
      const res = await apiClient.initiateMomoStkPush({
        channel: paymentChannel,
        phone_number: cleanPhone,
        amount: payNum,
        fee_id: fee.fee_id,
        student_id: fee.student_id,
        student_name: `${fee.first_name || ''} ${fee.last_name || ''}`.trim(),
      });
      if (res.success && res.reference_no && !referenceNo.trim()) {
        setReferenceNo(res.reference_no);
      }
      setStkFeedback({
        ok: Boolean(res.success),
        text:
          res.message ||
          (res.reachable
            ? 'Mobile Money prompt could not be queued.'
            : 'Server offline: enter the Transaction ID manually from your SMS receipt.'),
      });
    } finally {
      setStkBusy(false);
    }
  };

  const merchantHint =
    paymentChannel === 'MTN Mobile Money'
      ? `MTN MoMo Merchant: ${gateway.mtn_momo_merchant_code} (${gateway.mtn_momo_account_name})`
      : paymentChannel === 'Airtel Money'
      ? `Airtel Money Merchant: ${gateway.airtel_money_merchant_code} (${gateway.airtel_money_account_name})`
      : paymentChannel === 'Zamtel Kwacha'
      ? `Zamtel Kwacha Code: ${gateway.zamtel_kwacha_merchant_code}`
      : paymentChannel === 'Bank Transfer / EFT'
      ? `${gateway.bank_name} · Acc ${gateway.bank_account_number} (${gateway.bank_branch})`
      : paymentChannel === 'Online Card Checkout'
      ? gateway.online_checkout_label
      : 'Bursary Cash / Institutional Counter';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    const payNum = parseFloat(amount);
    if (isNaN(payNum) || payNum <= 0) {
      setErrorMsg('Enter a valid positive ZMW payment amount.');
      return;
    }

    if (shouldUseLiveVerification) {
      if (!isMobileMoneyChannel(paymentChannel)) {
        setErrorMsg('Select MTN Mobile Money, Airtel Money, or Zamtel Kwacha to verify online.');
        return;
      }
      const cleanPhone = payerAccount.replace(/\s+/g, '').trim();
      const cleanRef = referenceNo.trim().toUpperCase();
      if (!/^(\+?260|0)?[579]\d{7,8}$/.test(cleanPhone)) {
        setErrorMsg('Enter a valid Zambian Mobile Money number (e.g. 0977123456 or +260966123456).');
        return;
      }
      if (!/^[A-Z0-9-]{6,40}$/.test(cleanRef)) {
        setErrorMsg('Enter the 6–40 character Mobile Money Transaction ID from your SMS confirmation.');
        return;
      }

      setIsSubmitting(true);
      try {
        if (!isGuardianOrLearner) {
          await apiClient.pushStateToMysql(dbStore.getState()).catch(() => {});
        }
        const res = await apiClient.verifyMobileMoneyPayment({
          fee_id: fee.fee_id,
          channel: paymentChannel,
          reference_no: cleanRef,
          payer_phone: cleanPhone,
          amount: payNum,
        });

        if (!res.reachable) {
          setErrorMsg(res.message);
          return;
        }
        if (!res.success || !res.verification) {
          setErrorMsg(res.message || 'Mobile money verification failed. Check the Reference ID and retry.');
          return;
        }

        if (res.pending_verification || res.verification.status === 'pending_verification') {
          dbStore.confirmPendingMoMoLocal({
            verification_id: res.verification.verification_id,
            decision: 'reject',
            verification: res.verification,
          });
          onSuccess(fee, { autoUnlocked: false, verifiedOnline: false });
          setPendingSubmission({
            referenceNo: cleanRef,
            channel: paymentChannel,
            amount: payNum,
            message:
              res.message ||
              'Reference queued for Bursar approval. Invoice balance and result locks will clear once Finance confirms the Mobile Money transaction.',
          });
          return;
        }

        const localSync = dbStore.applyVerifiedMobileMoneyResult({
          fee: res.fee,
          transaction: res.transaction,
          verification: res.verification,
        });

        const updatedFee: FeeRecord = res.fee || fee;
        const unlocked = Boolean(res.auto_unlocked_results || localSync.autoUnlocked);
        onSuccess(updatedFee, { autoUnlocked: unlocked, verifiedOnline: true });
        setVerifiedSuccess({
          fee: updatedFee,
          receiptNo: updatedFee.receipt_no || 'Verified',
          referenceNo: cleanRef,
          autoUnlocked: unlocked,
          message: res.message,
        });
      } finally {
        setIsSubmitting(false);
      }
      return;
    }

    // Manual Bursary Counter Entry (Admin / Accounts only)
    const updated = dbStore.recordFeePayment(fee.fee_id, payNum, {
      payment_channel: paymentChannel,
      reference_no: referenceNo.trim() || undefined,
      payer_phone_or_account: payerAccount.trim() || undefined,
      notes: notes.trim() || `Paid via ${paymentChannel}`,
      recorded_by: currentUser?.privileges?.full_name || currentUser?.username || 'Bursar / Admin',
    });
    if (updated) {
      onSuccess(updated, { verifiedOnline: false });
      onClose();
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs overflow-y-auto">
      <div className="relative w-full max-w-md my-8 bg-white rounded-xl shadow-2xl border border-slate-200 overflow-hidden text-slate-800">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 bg-slate-50">
          <div className="flex items-center gap-2">
            {shouldUseLiveVerification ? (
              <ShieldCheck className="w-5 h-5 text-emerald-600" />
            ) : (
              <CreditCard className="w-5 h-5 text-emerald-600" />
            )}
            <div>
              <h3 className="font-semibold text-slate-900 text-base">
                {isGuardianOrLearner ? 'Verify & Pay Tuition (Mobile Money)' : 'Record Fee Payment (ZMW)'}
              </h3>
              <p className="text-[11px] text-slate-500">
                {shouldUseLiveVerification
                  ? 'Instant MoMo / Airtel / Zamtel Verification & Auto-Clearance'
                  : 'Kwacha, Mobile Money & Bursary Desk Receipts'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 text-slate-400 hover:text-slate-600 rounded cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {pendingSubmission ? (
          <div className="p-6 space-y-4 text-xs" data-testid="momo-pending-card">
            <div className="p-4 bg-amber-50 border border-amber-200 rounded-xl flex items-start gap-3">
              <AlertCircle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <div className="font-bold text-amber-950 text-sm">Submitted for Bursar Verification</div>
                <p className="text-amber-800 leading-relaxed">{pendingSubmission.message}</p>
              </div>
            </div>

            <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-lg space-y-1.5">
              <div className="flex justify-between">
                <span className="text-slate-500">Status:</span>
                <span className="font-bold uppercase text-amber-700">Pending Bursar Approval</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Channel:</span>
                <span className="font-semibold text-slate-900">{pendingSubmission.channel}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">MoMo Reference ID:</span>
                <span className="font-mono font-semibold text-indigo-700">{pendingSubmission.referenceNo}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Submitted Amount:</span>
                <span className="font-mono font-bold text-slate-900">K {pendingSubmission.amount.toFixed(2)}</span>
              </div>
            </div>

            <div className="flex justify-end pt-2">
              <button
                type="button"
                onClick={onClose}
                className="px-5 py-2 bg-slate-900 hover:bg-slate-800 text-white font-semibold rounded-lg cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        ) : verifiedSuccess ? (
          <div className="p-6 space-y-4 text-xs">
            <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-xl flex items-start gap-3">
              <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <div className="font-bold text-emerald-950 text-sm">Mobile Money Payment Verified</div>
                <p className="text-emerald-800 leading-relaxed">{verifiedSuccess.message}</p>
              </div>
            </div>

            <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-lg space-y-1.5">
              <div className="flex justify-between">
                <span className="text-slate-500">Official Receipt No:</span>
                <span className="font-mono font-bold text-slate-900">{verifiedSuccess.receiptNo}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">MoMo Reference ID:</span>
                <span className="font-mono font-semibold text-indigo-700">{verifiedSuccess.referenceNo}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Remaining Invoice Balance:</span>
                <span className="font-mono font-bold text-emerald-700">
                  K {Math.max(0, Number(verifiedSuccess.fee.total_amount) - Number(verifiedSuccess.fee.paid_amount)).toFixed(2)}
                </span>
              </div>
            </div>

            {verifiedSuccess.autoUnlocked && (
              <div className="p-3.5 bg-indigo-50 border border-indigo-200 rounded-xl flex items-center gap-2.5 text-indigo-900 font-semibold">
                <Unlock className="w-4 h-4 text-indigo-600 shrink-0" />
                <span>Tuition balance cleared — fee-balance result lock automatically lifted!</span>
              </div>
            )}

            <div className="flex justify-end pt-2">
              <button
                type="button"
                onClick={onClose}
                className="px-5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-semibold rounded-lg cursor-pointer"
              >
                Done
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="p-6 space-y-4 text-xs">
            {errorMsg && (
              <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 flex items-start gap-2">
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                <span>{errorMsg}</span>
              </div>
            )}

            <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg space-y-1">
              <div className="flex justify-between">
                <span className="text-slate-500">Student:</span>
                <span className="font-semibold text-slate-900">
                  {fee.first_name} {fee.last_name}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Invoice:</span>
                <span className="text-slate-800">{fee.title}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Total Billed:</span>
                <span className="font-mono tabular-nums font-semibold">K {totalAmount.toFixed(2)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Already Paid:</span>
                <span className="font-mono tabular-nums text-emerald-700">K {paidAmount.toFixed(2)}</span>
              </div>
              <div className="flex justify-between border-t border-slate-200 pt-1">
                <span className="font-semibold text-slate-700">Remaining Due:</span>
                <span className="font-mono tabular-nums font-bold text-rose-700">K {remaining.toFixed(2)}</span>
              </div>
            </div>

            <div>
              <label className="block font-medium text-slate-700 mb-1">Payment Amount (ZMW / K) *</label>
              <div className="relative">
                <span className="absolute left-3 top-2.5 font-bold font-mono text-xs text-slate-500">K</span>
                <input
                  type="number"
                  step="0.01"
                  min="0.01"
                  max={remaining > 0 ? remaining : undefined}
                  required
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  className="w-full pl-8 pr-3 py-2 border border-slate-200 rounded-lg text-slate-900 font-mono tabular-nums text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>
            </div>

            <div>
              <label className="block font-medium text-slate-700 mb-1">Payment Channel *</label>
              <select
                value={paymentChannel}
                onChange={(e) => setPaymentChannel(e.target.value as PaymentChannel)}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg text-slate-900 font-medium focus:outline-none focus:ring-2 focus:ring-emerald-500"
              >
                <option value="MTN Mobile Money">MTN Mobile Money (MoMo)</option>
                <option value="Airtel Money">Airtel Money</option>
                <option value="Zamtel Kwacha">Zamtel Kwacha</option>
                {!isGuardianOrLearner && (
                  <>
                    <option value="Online Card Checkout">Online Card / Bank Checkout</option>
                    <option value="Bank Transfer / EFT">Bank Transfer / EFT</option>
                    <option value="Cash">Cash at Bursar Counter</option>
                    <option value="Cheque">Institutional Cheque</option>
                  </>
                )}
              </select>
              <div className="mt-1.5 px-2.5 py-1.5 rounded-lg bg-slate-50 border border-slate-200 text-[11px] text-slate-600 flex items-center gap-1.5">
                <Smartphone className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                <span className="truncate">{merchantHint}</span>
              </div>
            </div>

            {isMobileMoney && !isGuardianOrLearner && (
              <label className="flex items-center gap-2 p-2.5 rounded-lg bg-emerald-50/70 border border-emerald-200 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={verifyLive}
                  onChange={(e) => setVerifyLive(e.target.checked)}
                  className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                />
                <span className="text-[11px] font-medium text-emerald-950">
                  Verify Reference ID online &amp; auto-unlock cleared fee result locks
                </span>
              </label>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-medium text-slate-700 mb-1">
                  {isMobileMoney ? 'Mobile Number Paid From *' : 'Payer Account / Phone'}
                </label>
                <input
                  type="text"
                  required={shouldUseLiveVerification}
                  placeholder={isMobileMoney ? 'e.g. 0977123456' : 'Account / Name'}
                  value={payerAccount}
                  onChange={(e) => setPayerAccount(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg text-slate-900 font-mono focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>
              <div>
                <label className="block font-medium text-slate-700 mb-1">
                  {isMobileMoney ? 'MoMo / Airtel Transaction ID *' : 'Bank / Receipt Ref No.'}
                </label>
                <input
                  type="text"
                  required={shouldUseLiveVerification}
                  placeholder={shouldUseLiveVerification ? 'e.g. MP260412-9914' : 'Auto if blank'}
                  value={referenceNo}
                  onChange={(e) => setReferenceNo(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg text-slate-900 font-mono uppercase focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>
            </div>

            {isMobileMoney && (
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] text-slate-500">
                    Trigger an instant USSD PIN prompt to the guardian&apos;s phone:
                  </span>
                  <button
                    type="button"
                    disabled={stkBusy}
                    onClick={handleSendStkPush}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white text-[11px] font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Smartphone className="w-3.5 h-3.5" />
                    <span>{stkBusy ? 'Sending Prompt...' : 'Send MoMo STK Push Prompt'}</span>
                  </button>
                </div>
                {stkFeedback && (
                  <div
                    className={`p-2.5 rounded-lg border text-[11px] leading-relaxed ${
                      stkFeedback.ok
                        ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                        : 'bg-amber-50 border-amber-200 text-amber-900'
                    }`}
                  >
                    {stkFeedback.text}
                  </div>
                )}
              </div>
            )}

            {!shouldUseLiveVerification && (
              <div>
                <label className="block font-medium text-slate-700 mb-1">Receipt Remarks</label>
                <input
                  type="text"
                  placeholder="Optional payment note..."
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>
            )}

            <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-200">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 border border-slate-300 rounded-lg text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSubmitting}
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-emerald-600 hover:bg-emerald-500 disabled:bg-slate-300 text-white font-semibold rounded-lg shadow-sm cursor-pointer"
              >
                <ShieldCheck className="w-4 h-4" />
                <span>
                  {isSubmitting
                    ? 'Verifying...'
                    : shouldUseLiveVerification
                    ? 'Verify & Post ZMW Payment'
                    : 'Post ZMW Payment'}
                </span>
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
