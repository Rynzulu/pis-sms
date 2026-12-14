import React, { useMemo, useState } from 'react';
import {
  Mail,
  MessageSquareText,
  Send,
  Users,
  AlertCircle,
  CheckCircle2,
  Clock,
  Copy,
  Check,
  Search,
  RefreshCw,
  MessageCircle,
  Hash,
  BellRing,
} from 'lucide-react';
import { dbStore } from '../../services/dbStore';
import { apiClient } from '../../services/apiClient';
import {
  AutoAlertLogRecord,
  CommunicationAudienceScope,
  EmailAlertRecord,
  SmsCampaignRecord,
  User,
  UssdSessionLogRecord,
  WhatsAppCampaignRecord,
} from '../../types';

interface BulkSmsAndEmailPanelProps {
  mode: 'sms_management' | 'email_notifications';
  currentUser: User;
  onDataChanged?: () => void;
}

const SMS_TEMPLATES = [
  {
    label: 'Fee Reminder',
    title: 'School Fee Balance Reminder',
    message:
      'Dear Parent/Guardian, this is a polite reminder to clear your child’s outstanding school fee balance before the end of this month. Contact the Accounts Office for receipts or payment plans.',
  },
  {
    label: 'PTM Notice',
    title: 'Parent-Teacher Consultation Meeting',
    message:
      'Dear Parents, you are invited to attend our upcoming Parent-Teacher Consultation Day this Friday from 08:30 hrs to 14:00 hrs at the main campus hall.',
  },
  {
    label: 'Exam Timetable',
    title: 'End-of-Term Examinations Notice',
    message:
      'Dear Parents & Learners, end-of-term assessments begin next Monday at 08:00 hrs. Learners should arrive by 07:30 hrs in full school uniform with required stationery.',
  },
  {
    label: 'Emergency Closure',
    title: 'Urgent School Schedule Update',
    message:
      'URGENT NOTICE: Please check the school portal for an important update regarding today’s school operations and transport pick-up times.',
  },
];

const EMAIL_TEMPLATES: Array<{
  label: string;
  category: EmailAlertRecord['category'];
  subject: string;
  body: string;
}> = [
  {
    label: 'Term Academic Circular',
    category: 'Academic Update',
    subject: 'Mid-Term Academic Progress & Assessment Schedule',
    body:
      'Dear Parents, Guardians, and Staff,\n\nPlease be advised that continuous assessment marks are now being compiled for the current term. Teachers will hold review sessions with learners next week.\n\nKindly log into the school portal to review upcoming calendar dates and homework submissions.\n\nWarm regards,\nSchool Administration',
  },
  {
    label: 'Fee Clearance Alert',
    category: 'Fee Notice',
    subject: 'Important Notice: Tuition Fee Statements & Clearance',
    body:
      'Dear Parent/Guardian,\n\nTermly tuition statements have been updated in the Financial Management module. Please settle any remaining balance prior to examination week to avoid report card locks.\n\nAccounts Office',
  },
  {
    label: 'School Event Invite',
    category: 'Event Invitation',
    subject: 'Invitation: Annual Open Day & Prize Giving Ceremony',
    body:
      'Dear School Community,\n\nWe warmly invite families, learners, and staff to our upcoming Open Day & Academic Excellence Awards at the school assembly grounds.\n\nPlease RSVP via the Polls tab in your portal.\n\nAdministration',
  },
];

export const BulkSmsAndEmailPanel: React.FC<BulkSmsAndEmailPanelProps> = ({
  mode,
  currentUser,
  onDataChanged,
}) => {
  const classes = useMemo(() => dbStore.getClasses(), []);
  const teachers = useMemo(() => dbStore.getTeachers(), []);
  const users = useMemo(() => dbStore.getUsers(), []);
  const students = useMemo(() => dbStore.getStudents(), []);
  const currentTerm = useMemo(() => dbStore.getSystemInfo().current_term || 'Current Term', []);
  const defaulters = useMemo(() => dbStore.getStudentsWithFeeBalance(currentTerm), [currentTerm]);

  // Shared Audience Controls
  const [audienceScope, setAudienceScope] = useState<CommunicationAudienceScope>('everyone');
  const [targetClassId, setTargetClassId] = useState<number>(classes[0]?.class_id || 0);
  const [customInput, setCustomInput] = useState('');

  // SMS State
  const [smsTitle, setSmsTitle] = useState('');
  const [smsMessage, setSmsMessage] = useState('');
  const [smsHistory, setSmsHistory] = useState<SmsCampaignRecord[]>(() => dbStore.getSmsCampaigns());
  const [selectedCampaign, setSelectedCampaign] = useState<SmsCampaignRecord | null>(null);

  // Email State
  const [emailSubject, setEmailSubject] = useState('');
  const [emailBody, setEmailBody] = useState('');
  const [emailCategory, setEmailCategory] = useState<EmailAlertRecord['category']>('General Alert');
  const [emailHistory, setEmailHistory] = useState<EmailAlertRecord[]>(() => dbStore.getEmailAlerts());
  const [selectedAlert, setSelectedAlert] = useState<EmailAlertRecord | null>(null);

  // Dispatch Feedback
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'info' | 'error'; text: string } | null>(null);
  const [historyQuery, setHistoryQuery] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [autoSmsRules, setAutoSmsRules] = useState(() => dbStore.getAutoSmsRules());
  const [retryingId, setRetryingId] = useState<string | null>(null);
  const [smsSubChannel, setSmsSubChannel] = useState<'sms_broadcast' | 'whatsapp_cloud' | 'auto_alerts_ussd'>(
    'sms_broadcast'
  );

  // WhatsApp Business Cloud State
  const [waTitle, setWaTitle] = useState('');
  const [waTemplateName, setWaTemplateName] = useState('');
  const [waBody, setWaBody] = useState('');
  const [waHistory, setWaHistory] = useState<WhatsAppCampaignRecord[]>(() => dbStore.getWhatsAppCampaigns());

  // Auto Alerts & USSD Simulator State
  const [autoAlertLogs, setAutoAlertLogs] = useState<AutoAlertLogRecord[]>(() => dbStore.getAutoAlertLogs());
  const [ussdPhone, setUssdPhone] = useState('+260977100200');
  const [ussdInput, setUssdInput] = useState('');
  const [ussdScreen, setUssdScreen] = useState<string>('CON Dial *384*796# to check Fees, Results & Attendance.');
  const [ussdLogs, setUssdLogs] = useState<UssdSessionLogRecord[]>(() => dbStore.getUssdSessionLogs());
  const [ussdBusy, setUssdBusy] = useState(false);

  const selectedClassObj = classes.find((c) => Number(c.class_id) === Number(targetClassId));

  // Resolve SMS Recipients
  const resolvedSmsRecipients = useMemo(() => {
    const map = new Map<string, { name: string; phone: string; role: string }>();
    const addPhone = (name: string, rawPhone: string | undefined, role: string) => {
      const clean = String(rawPhone || '').replace(/[^\d+]/g, '');
      if (clean.replace(/\D/g, '').length >= 7) {
        map.set(clean, { name: name || 'Recipient', phone: clean, role });
      }
    };

    if (audienceScope === 'custom') {
      customInput
        .split(/[\n,;]+/)
        .map((s) => s.trim())
        .filter(Boolean)
        .forEach((raw, idx) => addPhone(`Custom Recipient ${idx + 1}`, raw, 'custom'));
      return Array.from(map.values());
    }

    if (audienceScope === 'everyone' || audienceScope === 'staff' || audienceScope === 'teachers') {
      teachers.forEach((t) => addPhone(`${t.first_name} ${t.last_name}`.trim(), t.phone, 'teacher'));
    }

    if (audienceScope === 'defaulters') {
      defaulters.forEach(({ student }) => {
        const parentUser = users.find((u) => Number(u.id) === Number(student.parent_id));
        const maybePhone = dbStore.extractGuardianPhone(student) || parentUser?.privileges?.phone || '';
        if (maybePhone) {
          addPhone(student.parent_name || parentUser?.privileges?.full_name || `${student.first_name} Guardian`, maybePhone, 'parent');
        }
      });
    } else if (audienceScope === 'class' && targetClassId) {
      const classTeachers = teachers.filter((t) =>
        classes.some((c) => Number(c.class_id) === Number(targetClassId) && Number(c.class_teacher_id) === Number(t.teacher_id))
      );
      classTeachers.forEach((t) => addPhone(`${t.first_name} ${t.last_name}`.trim(), t.phone, 'teacher'));
      students
        .filter((s) => Number(s.class_id) === Number(targetClassId))
        .forEach((s) => {
          const parentUser = users.find((u) => Number(u.id) === Number(s.parent_id));
          const maybePhone = dbStore.extractGuardianPhone(s) || parentUser?.privileges?.phone || '';
          if (maybePhone) {
            addPhone(s.parent_name || parentUser?.privileges?.full_name || `${s.first_name} Guardian`, maybePhone, 'parent');
          }
        });
    } else if (audienceScope === 'parents' || audienceScope === 'everyone') {
      students.forEach((s) => {
        const parentUser = users.find((u) => Number(u.id) === Number(s.parent_id));
        const maybePhone = dbStore.extractGuardianPhone(s) || parentUser?.privileges?.phone || '';
        if (maybePhone) {
          addPhone(s.parent_name || parentUser?.privileges?.full_name || `${s.first_name} Guardian`, maybePhone, 'parent');
        }
      });
    }

    // Also include optional manual extra numbers appended in customInput when in any audience
    if (customInput.trim()) {
      customInput
        .split(/[\n,;]+/)
        .map((s) => s.trim())
        .filter(Boolean)
        .forEach((raw, idx) => addPhone(`Added Contact ${idx + 1}`, raw, 'custom'));
    }

    return Array.from(map.values());
  }, [audienceScope, targetClassId, customInput, teachers, defaulters, users, students, classes]);

  // Resolve Email Recipients
  const resolvedEmailRecipients = useMemo(() => {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    const map = new Map<string, { name: string; email: string; role: string }>();
    const addEmail = (name: string, rawEmail: string | undefined, role: string) => {
      const clean = String(rawEmail || '').trim().toLowerCase();
      if (emailRegex.test(clean)) {
        map.set(clean, { name: name || clean, email: clean, role });
      }
    };

    if (audienceScope === 'custom') {
      customInput
        .split(/[\n,;]+/)
        .map((s) => s.trim())
        .filter(Boolean)
        .forEach((raw) => addEmail(raw.split('@')[0], raw, 'custom'));
      return Array.from(map.values());
    }

    const staffRoles = ['superadmin', 'admin', 'headteacher', 'deputy_headteacher', 'senior_teacher', 'teacher'];

    if (audienceScope === 'everyone') {
      users.forEach((u) => addEmail(u.privileges?.full_name || u.username, u.email, u.role));
      teachers.forEach((t) => addEmail(`${t.first_name} ${t.last_name}`.trim(), t.email, 'teacher'));
      students.forEach((s) => addEmail(`${s.first_name} ${s.last_name}`.trim(), s.email, 'student'));
    } else if (audienceScope === 'staff') {
      users
        .filter((u) => staffRoles.includes(u.role))
        .forEach((u) => addEmail(u.privileges?.full_name || u.username, u.email, u.role));
      teachers.forEach((t) => addEmail(`${t.first_name} ${t.last_name}`.trim(), t.email, 'teacher'));
    } else if (audienceScope === 'teachers') {
      users
        .filter((u) => u.role === 'teacher' || u.role === 'senior_teacher')
        .forEach((u) => addEmail(u.privileges?.full_name || u.username, u.email, u.role));
      teachers.forEach((t) => addEmail(`${t.first_name} ${t.last_name}`.trim(), t.email, 'teacher'));
    } else if (audienceScope === 'parents') {
      users
        .filter((u) => u.role === 'parent')
        .forEach((u) => addEmail(u.privileges?.full_name || u.username, u.email, 'parent'));
    } else if (audienceScope === 'students') {
      users
        .filter((u) => u.role === 'student')
        .forEach((u) => addEmail(u.privileges?.full_name || u.username, u.email, 'student'));
      students.forEach((s) => addEmail(`${s.first_name} ${s.last_name}`.trim(), s.email, 'student'));
    } else if (audienceScope === 'class' && targetClassId) {
      const classStudents = students.filter((s) => Number(s.class_id) === Number(targetClassId));
      classStudents.forEach((s) => {
        addEmail(`${s.first_name} ${s.last_name}`.trim(), s.email, 'student');
        const stuUser = users.find((u) => Number(u.id) === Number(s.user_id));
        if (stuUser) addEmail(`${s.first_name} ${s.last_name}`.trim(), stuUser.email, 'student');
        const parentUser = users.find((u) => Number(u.id) === Number(s.parent_id));
        if (parentUser) addEmail(parentUser.privileges?.full_name || parentUser.username, parentUser.email, 'parent');
      });
    } else if (audienceScope === 'defaulters') {
      defaulters.forEach(({ student }) => {
        const parentUser = users.find((u) => Number(u.id) === Number(student.parent_id));
        if (parentUser) addEmail(parentUser.privileges?.full_name || parentUser.username, parentUser.email, 'parent');
        const stuUser = users.find((u) => Number(u.id) === Number(student.user_id));
        if (stuUser) addEmail(`${student.first_name} ${student.last_name}`.trim(), stuUser.email, 'student');
        if (student.email) addEmail(`${student.first_name} ${student.last_name}`.trim(), student.email, 'student');
      });
    }

    if (customInput.trim()) {
      customInput
        .split(/[\n,;]+/)
        .map((s) => s.trim())
        .filter(Boolean)
        .forEach((raw) => addEmail(raw.split('@')[0], raw, 'custom'));
    }

    return Array.from(map.values());
  }, [audienceScope, targetClassId, customInput, users, teachers, students, defaulters]);

  const smsSegments = Math.max(1, Math.ceil(Math.max(1, smsMessage.length) / 160));
  const actorName =
    currentUser.privileges?.full_name || currentUser.username || 'School Staff';

  const handleSendSms = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    if (!smsTitle.trim() || !smsMessage.trim()) {
      setFeedback({ type: 'error', text: 'Enter both a campaign title and the SMS message body.' });
      return;
    }
    if (resolvedSmsRecipients.length === 0) {
      setFeedback({
        type: 'error',
        text: 'No valid phone numbers found for the selected audience. Add phone numbers in the extra recipients box or select teachers.',
      });
      return;
    }

    setSubmitting(true);
    try {
      const apiRes = await apiClient.sendBulkSms({
        title: smsTitle.trim(),
        message: smsMessage.trim(),
        audience: audienceScope,
        target_class_id: audienceScope === 'class' ? targetClassId : undefined,
        target_class_name: audienceScope === 'class' ? selectedClassObj?.class_name : undefined,
        recipients: resolvedSmsRecipients,
      });

      const record: SmsCampaignRecord = apiRes.campaign
        ? apiRes.campaign
        : {
            campaign_id: `sms_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            title: smsTitle.trim(),
            message: smsMessage.trim(),
            audience_scope: audienceScope,
            target_class_id: audienceScope === 'class' ? targetClassId : null,
            target_class_name: audienceScope === 'class' ? selectedClassObj?.class_name : undefined,
            recipient_phones: resolvedSmsRecipients.map((r) => r.phone),
            recipient_labels: resolvedSmsRecipients.map((r) => `${r.name} (${r.phone})`).slice(0, 50),
            recipient_count: resolvedSmsRecipients.length,
            sms_segments: smsSegments,
            provider_status: 'logged_locally',
            provider_detail: apiRes.message,
            sent_by_user_id: currentUser.id,
            sent_by_name: actorName,
            sent_at: new Date().toISOString(),
          };

      dbStore.addSmsCampaignRecord(record);
      setSmsHistory(dbStore.getSmsCampaigns());
      setSelectedCampaign(record);
      setSmsTitle('');
      setSmsMessage('');
      onDataChanged?.();
      setFeedback({
        type: record.provider_status === 'sent' ? 'success' : 'info',
        text:
          apiRes.message ||
          `SMS campaign saved for ${record.recipient_count} recipient(s) (${record.provider_status.replace(/_/g, ' ')}).`,
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleSendEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    if (!emailSubject.trim() || !emailBody.trim()) {
      setFeedback({ type: 'error', text: 'Enter both an email subject and alert message body.' });
      return;
    }
    if (resolvedEmailRecipients.length === 0) {
      setFeedback({
        type: 'error',
        text: 'No valid email addresses found for this audience. Add addresses in the extra recipients box if needed.',
      });
      return;
    }

    setSubmitting(true);
    try {
      const apiRes = await apiClient.sendEmailAlert({
        subject: emailSubject.trim(),
        body: emailBody.trim(),
        category: emailCategory,
        audience: audienceScope,
        target_class_id: audienceScope === 'class' ? targetClassId : undefined,
        target_class_name: audienceScope === 'class' ? selectedClassObj?.class_name : undefined,
        recipients: resolvedEmailRecipients,
      });

      const record: EmailAlertRecord = apiRes.alert
        ? apiRes.alert
        : {
            alert_id: `em_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            subject: emailSubject.trim(),
            body: emailBody.trim(),
            category: emailCategory,
            audience_scope: audienceScope,
            target_class_id: audienceScope === 'class' ? targetClassId : null,
            target_class_name: audienceScope === 'class' ? selectedClassObj?.class_name : undefined,
            recipient_emails: resolvedEmailRecipients.map((r) => r.email).slice(0, 100),
            recipient_count: resolvedEmailRecipients.length,
            delivery_status: 'logged_locally',
            delivery_detail: apiRes.message,
            sent_by_user_id: currentUser.id,
            sent_by_name: actorName,
            sent_at: new Date().toISOString(),
          };

      dbStore.addEmailAlertRecord(record);
      setEmailHistory(dbStore.getEmailAlerts());
      setSelectedAlert(record);
      setEmailSubject('');
      setEmailBody('');
      onDataChanged?.();
      setFeedback({
        type: record.delivery_status === 'sent' ? 'success' : 'info',
        text:
          apiRes.message ||
          `Email alert saved for ${record.recipient_count} recipient(s) (${record.delivery_status.replace(/_/g, ' ')}).`,
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleCopyList = (id: string, items: string[]) => {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(items.join(', ')).catch(() => {});
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1800);
    }
  };

  const statusTextColor = (status: string) => {
    if (status === 'sent') return 'text-emerald-700';
    if (status === 'partial') return 'text-amber-700';
    if (status === 'failed') return 'text-red-700';
    return 'text-slate-600';
  };

  const filteredSmsHistory = useMemo(() => {
    const q = historyQuery.trim().toLowerCase();
    if (!q) return smsHistory;
    return smsHistory.filter(
      (c) =>
        c.title.toLowerCase().includes(q) ||
        c.message.toLowerCase().includes(q) ||
        c.sent_by_name.toLowerCase().includes(q)
    );
  }, [smsHistory, historyQuery]);

  const filteredEmailHistory = useMemo(() => {
    const q = historyQuery.trim().toLowerCase();
    if (!q) return emailHistory;
    return emailHistory.filter(
      (a) =>
        a.subject.toLowerCase().includes(q) ||
        a.body.toLowerCase().includes(q) ||
        a.category.toLowerCase().includes(q)
    );
  }, [emailHistory, historyQuery]);

  const handleSendWhatsApp = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    if (!waTitle.trim() || !waBody.trim()) {
      setFeedback({ type: 'error', text: 'Enter a WhatsApp broadcast title and message body.' });
      return;
    }
    if (resolvedSmsRecipients.length === 0) {
      setFeedback({
        type: 'error',
        text: 'No valid WhatsApp/phone numbers resolved for the selected audience.',
      });
      return;
    }
    setSubmitting(true);
    try {
      const groupLabel =
        audienceScope === 'class' ? selectedClassObj?.class_name || 'Class' : audienceScope.replace(/_/g, ' ');
      const res = await apiClient.sendWhatsAppCampaign({
        title: waTitle.trim(),
        recipient_group: groupLabel,
        recipient_phones: resolvedSmsRecipients.map((r) => r.phone),
        message_body: waBody.trim(),
        template_name: waTemplateName.trim() || undefined,
      });
      const rec: WhatsAppCampaignRecord = res.campaign
        ? res.campaign
        : {
            campaign_id: `wa_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            title: waTitle.trim(),
            recipient_group: groupLabel,
            recipient_phones: resolvedSmsRecipients.map((r) => r.phone),
            recipient_count: resolvedSmsRecipients.length,
            message_body: waBody.trim(),
            template_name: waTemplateName.trim() || undefined,
            provider_mode: 'preview_queue',
            status: 'queued',
            delivered_count: 0,
            sent_by: actorName,
            sent_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
          };
      dbStore.addWhatsAppCampaign(rec);
      setWaHistory(dbStore.getWhatsAppCampaigns());
      setWaTitle('');
      setWaBody('');
      setWaTemplateName('');
      onDataChanged?.();
      setFeedback({
        type: rec.status === 'sent' ? 'success' : 'info',
        text:
          res.message ||
          `WhatsApp broadcast queued for ${rec.recipient_count} contact(s).`,
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleSimulateUssd = async (e?: React.FormEvent, overrideText?: string) => {
    if (e) e.preventDefault();
    const cleanPhone = ussdPhone.trim();
    if (!cleanPhone) {
      setFeedback({ type: 'error', text: 'Enter a guardian mobile number to test USSD lookup.' });
      return;
    }
    const menuInput = overrideText !== undefined ? overrideText : ussdInput;
    setUssdBusy(true);
    try {
      const res = await apiClient.simulateUssdRequest({
        phoneNumber: cleanPhone,
        text: menuInput,
        sessionId: `sim_${Date.now()}`,
      });
      if (res.success && res.responseText) {
        setUssdScreen(res.responseText);
        dbStore.recordUssdSessionLog({
          session_id: `sim_${Date.now()}`,
          phone_number: cleanPhone,
          service_code: '*384*796#',
          input_text: menuInput,
          response_text: res.responseText,
          student_admission_no: res.matchedAdmissionNo,
          created_at: new Date().toISOString(),
        });
        setUssdLogs(dbStore.getUssdSessionLogs());
      } else {
        setUssdScreen('END Unable to reach Node USSD endpoint; verify backend server status.');
      }
    } finally {
      setUssdBusy(false);
    }
  };

  const isSms = mode === 'sms_management';
  const activeRecipientsCount = isSms ? resolvedSmsRecipients.length : resolvedEmailRecipients.length;

  return (
    <div className="space-y-6">
      {isSms && (
        <div className="flex flex-wrap items-center gap-1.5 p-1 bg-slate-100 rounded-xl w-fit">
          <button
            type="button"
            onClick={() => setSmsSubChannel('sms_broadcast')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
              smsSubChannel === 'sms_broadcast' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <MessageSquareText className="w-3.5 h-3.5" />
            <span>Bulk SMS Campaigns ({smsHistory.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setSmsSubChannel('whatsapp_cloud')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
              smsSubChannel === 'whatsapp_cloud' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <MessageCircle className="w-3.5 h-3.5 text-emerald-600" />
            <span>WhatsApp Cloud ({waHistory.length})</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setSmsSubChannel('auto_alerts_ussd');
              setAutoAlertLogs(dbStore.getAutoAlertLogs());
              setUssdLogs(dbStore.getUssdSessionLogs());
            }}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
              smsSubChannel === 'auto_alerts_ussd' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Hash className="w-3.5 h-3.5 text-indigo-600" />
            <span>Auto Alerts &amp; USSD *384*796#</span>
          </button>
        </div>
      )}
      {feedback && (
        <div
          className={`flex items-start gap-3 p-4 rounded-xl border text-sm ${
            feedback.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : feedback.type === 'error'
              ? 'bg-red-50 border-red-200 text-red-900'
              : 'bg-slate-50 border-slate-300 text-slate-800'
          }`}
        >
          {feedback.type === 'error' ? (
            <AlertCircle className="w-5 h-5 shrink-0 mt-0.5 text-red-600" />
          ) : (
            <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5 text-emerald-600" />
          )}
          <div className="flex-1">{feedback.text}</div>
        </div>
      )}

      {(!isSms || smsSubChannel === 'sms_broadcast') && (
        <>
          {/* KPI Header Strip */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                {isSms ? 'Total SMS Campaigns' : 'Total Email Alerts'}
              </div>
              <div className="mt-1.5 text-2xl font-bold text-slate-900 tabular-nums">
                {isSms ? smsHistory.length : emailHistory.length}
              </div>
              <div className="mt-1 text-xs text-slate-500">
                Saved in school communication log
              </div>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Targeted Recipients Ready
              </div>
              <div className="mt-1.5 text-2xl font-bold text-slate-900 tabular-nums">
                {activeRecipientsCount}
              </div>
              <div className="mt-1 text-xs text-slate-500">
                Scope: {audienceScope === 'class' ? selectedClassObj?.class_name || 'Class' : audienceScope.replace(/_/g, ' ')}
              </div>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                {isSms ? 'Fee Defaulter Families' : 'Verified Directory Emails'}
              </div>
              <div className="mt-1.5 text-2xl font-bold text-slate-900 tabular-nums">
                {isSms
                  ? defaulters.length
                  : users.filter((u) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(u.email || ''))).length}
              </div>
              <div className="mt-1 text-xs text-slate-500">
                {isSms ? `Outstanding in ${currentTerm}` : 'Active school accounts'}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Composer Column */}
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-5 space-y-5">
          <div className="flex items-center justify-between gap-3 border-b border-slate-100 pb-4">
            <div className="flex items-center gap-2.5">
              {isSms ? (
                <MessageSquareText className="w-5 h-5 text-slate-800" />
              ) : (
                <Mail className="w-5 h-5 text-slate-800" />
              )}
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  {isSms ? 'Send Bulk SMS Campaign' : 'Send Email Alert'}
                </h3>
                <p className="text-xs text-slate-500">
                  {isSms
                    ? 'Dispatch SMS notices to teachers, parents, classes, or custom numbers.'
                    : 'Send formatted email alerts via school server gateway and delivery log.'}
                </p>
              </div>
            </div>
          </div>

          {/* Quick Templates */}
          <div>
            <div className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2">
              Quick Templates
            </div>
            <div className="flex flex-wrap gap-2">
              {(isSms ? SMS_TEMPLATES : EMAIL_TEMPLATES).map((tpl) => (
                <button
                  key={tpl.label}
                  type="button"
                  onClick={() => {
                    if (isSms) {
                      const sTpl = tpl as (typeof SMS_TEMPLATES)[number];
                      setSmsTitle(sTpl.title);
                      setSmsMessage(sTpl.message);
                    } else {
                      const eTpl = tpl as (typeof EMAIL_TEMPLATES)[number];
                      setEmailCategory(eTpl.category);
                      setEmailSubject(eTpl.subject);
                      setEmailBody(eTpl.body);
                    }
                  }}
                  className="px-3 py-1.5 text-xs font-medium bg-slate-50 hover:bg-slate-100 text-slate-700 border border-slate-200 rounded-lg whitespace-nowrap shrink-0 transition-colors"
                >
                  {tpl.label}
                </button>
              ))}
            </div>
          </div>

          {isSms && (
            <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5 space-y-2">
              <div className="text-xs font-bold uppercase tracking-wider text-slate-700">
                Automated Parent SMS Rules
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                <label className="flex items-center gap-2 cursor-pointer text-slate-700">
                  <input
                    type="checkbox"
                    checked={autoSmsRules.on_absent}
                    onChange={(e) => {
                      const next = { ...autoSmsRules, on_absent: e.target.checked };
                      dbStore.setAutoSmsRules(next);
                      setAutoSmsRules(next);
                      onDataChanged?.();
                      setFeedback({
                        type: 'info',
                        text: `Auto-SMS on pupil absence ${next.on_absent ? 'enabled' : 'disabled'}.`,
                      });
                    }}
                    className="rounded border-slate-300 text-slate-900 focus:ring-slate-900"
                  />
                  <span>Auto-SMS parents when pupil marked Absent</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer text-slate-700">
                  <input
                    type="checkbox"
                    checked={autoSmsRules.on_fee_receipt}
                    onChange={(e) => {
                      const next = { ...autoSmsRules, on_fee_receipt: e.target.checked };
                      dbStore.setAutoSmsRules(next);
                      setAutoSmsRules(next);
                      onDataChanged?.();
                      setFeedback({
                        type: 'info',
                        text: `Auto-SMS fee payment receipt confirmations ${next.on_fee_receipt ? 'enabled' : 'disabled'}.`,
                      });
                    }}
                    className="rounded border-slate-300 text-slate-900 focus:ring-slate-900"
                  />
                  <span>Auto-SMS confirmation on fee receipt</span>
                </label>
              </div>
            </div>
          )}

          {/* Audience Targeting */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Target Audience
              </label>
              <select
                value={audienceScope}
                onChange={(e) => setAudienceScope(e.target.value as CommunicationAudienceScope)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-slate-900"
              >
                <option value="everyone">Everyone (School-Wide)</option>
                <option value="staff">All Staff & Leadership</option>
                <option value="teachers">Teachers Only</option>
                <option value="parents">All Parents / Guardians</option>
                {!isSms && <option value="students">All Learners / Students</option>}
                <option value="class">Specific Class</option>
                <option value="defaulters">Fee Defaulters ({defaulters.length})</option>
                <option value="custom">Custom List Only</option>
              </select>
            </div>

            {audienceScope === 'class' ? (
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Select Class
                </label>
                <select
                  value={targetClassId}
                  onChange={(e) => setTargetClassId(Number(e.target.value))}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-slate-900"
                >
                  {classes.map((c) => (
                    <option key={c.class_id} value={c.class_id}>
                      {c.class_name}
                    </option>
                  ))}
                </select>
              </div>
            ) : !isSms ? (
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Alert Category
                </label>
                <select
                  value={emailCategory}
                  onChange={(e) => setEmailCategory(e.target.value as EmailAlertRecord['category'])}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-slate-900"
                >
                  <option value="General Alert">General Alert</option>
                  <option value="Academic Update">Academic Update</option>
                  <option value="Fee Notice">Fee Notice</option>
                  <option value="Emergency">Emergency</option>
                  <option value="Event Invitation">Event Invitation</option>
                </select>
              </div>
            ) : (
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Resolved Phone Numbers
                </label>
                <div className="px-3 py-2 text-sm border border-slate-200 bg-slate-50 rounded-lg text-slate-700 font-mono tabular-nums">
                  {resolvedSmsRecipients.length} number(s) ready
                </div>
              </div>
            )}
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              {audienceScope === 'custom'
                ? isSms
                  ? 'Enter Phone Numbers (comma or newline separated)'
                  : 'Enter Email Addresses (comma or newline separated)'
                : isSms
                ? 'Additional Phone Numbers (optional, comma separated)'
                : 'Additional Email Addresses (optional, comma separated)'}
            </label>
            <textarea
              rows={2}
              value={customInput}
              onChange={(e) => setCustomInput(e.target.value)}
              placeholder={
                isSms
                  ? '+260971234567, +260961234568'
                  : 'parent@example.com, bursar@school.edu'
              }
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900 font-mono"
            />
          </div>

          {/* Form Body */}
          {isSms ? (
            <form onSubmit={handleSendSms} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Campaign Title
                </label>
                <input
                  type="text"
                  value={smsTitle}
                  onChange={(e) => setSmsTitle(e.target.value)}
                  maxLength={140}
                  placeholder="e.g. Term 2 Closing Day Announcement"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
                />
              </div>
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-semibold text-slate-700">
                    SMS Message Body
                  </label>
                  <span className="text-xs font-mono text-slate-500 tabular-nums">
                    {smsMessage.length} chars · {smsSegments} SMS segment(s)
                  </span>
                </div>
                <textarea
                  rows={5}
                  value={smsMessage}
                  onChange={(e) => setSmsMessage(e.target.value)}
                  maxLength={1600}
                  placeholder="Write concise SMS message (160 characters per standard GSM segment)..."
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
                />
              </div>

              {resolvedSmsRecipients.length > 0 && (
                <div className="bg-slate-50 border border-slate-200 rounded-lg p-3">
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <span className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
                      <Users className="w-3.5 h-3.5" />
                      Preview Recipients ({resolvedSmsRecipients.length})
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        handleCopyList(
                          'sms-preview',
                          resolvedSmsRecipients.map((r) => r.phone)
                        )
                      }
                      className="text-xs text-slate-600 hover:text-slate-900 flex items-center gap-1 whitespace-nowrap shrink-0"
                    >
                      {copiedId === 'sms-preview' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                      Copy Numbers
                    </button>
                  </div>
                  <div className="text-xs text-slate-600 font-mono leading-relaxed max-h-20 overflow-y-auto">
                    {resolvedSmsRecipients
                      .slice(0, 18)
                      .map((r) => `${r.name} (${r.phone})`)
                      .join(' · ')}
                    {resolvedSmsRecipients.length > 18 && ` · +${resolvedSmsRecipients.length - 18} more`}
                  </div>
                </div>
              )}

              <div className="flex items-center justify-end pt-1">
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex items-center gap-2 px-5 py-2.5 bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white text-sm font-semibold rounded-lg whitespace-nowrap shrink-0 transition-colors"
                >
                  <Send className="w-4 h-4" />
                  {submitting ? 'Processing SMS...' : `Send Bulk SMS (${resolvedSmsRecipients.length})`}
                </button>
              </div>
            </form>
          ) : (
            <form onSubmit={handleSendEmail} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Email Subject
                </label>
                <input
                  type="text"
                  value={emailSubject}
                  onChange={(e) => setEmailSubject(e.target.value)}
                  maxLength={200}
                  placeholder="e.g. Official Term 2 Calendar & Fee Clearance Reminder"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
                />
              </div>
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-semibold text-slate-700">
                    Email Body
                  </label>
                  <span className="text-xs font-mono text-slate-500 tabular-nums">
                    {emailBody.length} characters
                  </span>
                </div>
                <textarea
                  rows={7}
                  value={emailBody}
                  onChange={(e) => setEmailBody(e.target.value)}
                  maxLength={8000}
                  placeholder="Write detailed email notification..."
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
                />
              </div>

              {resolvedEmailRecipients.length > 0 && (
                <div className="bg-slate-50 border border-slate-200 rounded-lg p-3">
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <span className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
                      <Users className="w-3.5 h-3.5" />
                      Resolved Email Addresses ({resolvedEmailRecipients.length})
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        handleCopyList(
                          'email-preview',
                          resolvedEmailRecipients.map((r) => r.email)
                        )
                      }
                      className="text-xs text-slate-600 hover:text-slate-900 flex items-center gap-1 whitespace-nowrap shrink-0"
                    >
                      {copiedId === 'email-preview' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                      Copy Emails
                    </button>
                  </div>
                  <div className="text-xs text-slate-600 font-mono leading-relaxed max-h-20 overflow-y-auto">
                    {resolvedEmailRecipients
                      .slice(0, 18)
                      .map((r) => r.email)
                      .join(' · ')}
                    {resolvedEmailRecipients.length > 18 && ` · +${resolvedEmailRecipients.length - 18} more`}
                  </div>
                </div>
              )}

              <div className="flex items-center justify-end pt-1">
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex items-center gap-2 px-5 py-2.5 bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white text-sm font-semibold rounded-lg whitespace-nowrap shrink-0 transition-colors"
                >
                  <Send className="w-4 h-4" />
                  {submitting ? 'Sending Alerts...' : `Send Email Alert (${resolvedEmailRecipients.length})`}
                </button>
              </div>
            </form>
          )}
        </div>

        {/* History Log Column */}
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 flex flex-col">
          <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3 mb-4">
            <div>
              <h4 className="text-sm font-bold text-slate-900">
                {isSms ? 'SMS Dispatch History' : 'Email Alert History'}
              </h4>
              <p className="text-xs text-slate-500">
                Select any record to inspect recipient details
              </p>
            </div>
          </div>

          <div className="relative mb-3">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={historyQuery}
              onChange={(e) => setHistoryQuery(e.target.value)}
              placeholder="Search history..."
              className="w-full pl-9 pr-3 py-1.5 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
            />
          </div>

          <div className="divide-y divide-slate-100 max-h-[380px] overflow-y-auto flex-1">
            {isSms ? (
              filteredSmsHistory.length === 0 ? (
                <div className="py-12 text-center text-sm text-slate-500">
                  No bulk SMS campaigns recorded yet.
                </div>
              ) : (
                filteredSmsHistory.map((item) => (
                  <button
                    key={item.campaign_id}
                    type="button"
                    onClick={() => setSelectedCampaign(item)}
                    className={`w-full text-left py-3 px-2 rounded-lg transition-colors ${
                      selectedCampaign?.campaign_id === item.campaign_id ? 'bg-slate-100' : 'hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="text-sm font-semibold text-slate-900 line-clamp-1">
                        {item.title}
                      </span>
                      <span className={`text-xs font-semibold whitespace-nowrap shrink-0 ${statusTextColor(item.provider_status)}`}>
                        {item.provider_status.replace(/_/g, ' ')}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 line-clamp-2 mt-1">{item.message}</p>
                    <div className="mt-1.5 text-xs text-slate-500 font-mono tabular-nums">
                      {item.recipient_count} recipients · {item.sms_segments} seg · {new Date(item.sent_at).toLocaleString()}
                    </div>
                  </button>
                ))
              )
            ) : filteredEmailHistory.length === 0 ? (
              <div className="py-12 text-center text-sm text-slate-500">
                No email alerts recorded yet.
              </div>
            ) : (
              filteredEmailHistory.map((item) => (
                <button
                  key={item.alert_id}
                  type="button"
                  onClick={() => setSelectedAlert(item)}
                  className={`w-full text-left py-3 px-2 rounded-lg transition-colors ${
                    selectedAlert?.alert_id === item.alert_id ? 'bg-slate-100' : 'hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-sm font-semibold text-slate-900 line-clamp-1">
                      {item.subject}
                    </span>
                    <span className={`text-xs font-semibold whitespace-nowrap shrink-0 ${statusTextColor(item.delivery_status)}`}>
                      {item.delivery_status.replace(/_/g, ' ')}
                    </span>
                  </div>
                  <div className="text-xs font-medium text-slate-700 mt-0.5">{item.category}</div>
                  <div className="mt-1 text-xs text-slate-500 font-mono tabular-nums">
                    {item.recipient_count} emails · {item.sent_by_name} · {new Date(item.sent_at).toLocaleString()}
                  </div>
                </button>
              ))
            )}
          </div>

          {/* Detail Inspector */}
          {isSms && selectedCampaign && (
            <div className="mt-4 pt-3 border-t border-slate-200 text-xs space-y-1.5">
              <div className="font-bold text-slate-900 flex items-center justify-between">
                <span>Campaign Detail</span>
                <span className="font-mono text-slate-500">{selectedCampaign.audience_scope}</span>
              </div>
              <div className="text-slate-700">{selectedCampaign.message}</div>
              {selectedCampaign.provider_detail && (
                <div className="text-slate-500 flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 shrink-0" />
                  <span>{selectedCampaign.provider_detail}</span>
                </div>
              )}
              <div className="text-slate-500 font-mono truncate">
                Phones: {selectedCampaign.recipient_phones.slice(0, 8).join(', ')}
                {selectedCampaign.recipient_phones.length > 8 && ` (+${selectedCampaign.recipient_phones.length - 8})`}
              </div>
              {selectedCampaign.provider_status !== 'sent' && (
                <button
                  type="button"
                  disabled={retryingId === selectedCampaign.campaign_id}
                  onClick={async () => {
                    setRetryingId(selectedCampaign.campaign_id);
                    try {
                      const res = await apiClient.retrySmsCampaign(selectedCampaign.campaign_id);
                      if (res.campaign) {
                        dbStore.addSmsCampaignRecord(res.campaign);
                        setSmsHistory(dbStore.getSmsCampaigns());
                        setSelectedCampaign(res.campaign);
                      }
                      setFeedback({
                        type: res.success && res.campaign?.provider_status === 'sent' ? 'success' : 'info',
                        text: res.message || 'Retry dispatch check completed.',
                      });
                    } finally {
                      setRetryingId(null);
                    }
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white rounded-lg font-semibold cursor-pointer mt-1"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${retryingId === selectedCampaign.campaign_id ? 'animate-spin' : ''}`} />
                  <span>{retryingId === selectedCampaign.campaign_id ? 'Retrying...' : 'Retry Dispatch'}</span>
                </button>
              )}
            </div>
          )}

          {!isSms && selectedAlert && (
            <div className="mt-4 pt-3 border-t border-slate-200 text-xs space-y-1.5">
              <div className="font-bold text-slate-900 flex items-center justify-between">
                <span>Alert Detail</span>
                <span className="font-mono text-slate-500">{selectedAlert.category}</span>
              </div>
              <div className="text-slate-700 whitespace-pre-wrap max-h-28 overflow-y-auto">
                {selectedAlert.body}
              </div>
              {selectedAlert.delivery_detail && (
                <div className="text-slate-500 flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 shrink-0" />
                  <span>{selectedAlert.delivery_detail}</span>
                </div>
              )}
              <div className="text-slate-500 font-mono truncate">
                Emails: {selectedAlert.recipient_emails.slice(0, 6).join(', ')}
                {selectedAlert.recipient_emails.length > 6 && ` (+${selectedAlert.recipient_emails.length - 6})`}
              </div>
              {selectedAlert.delivery_status !== 'sent' && (
                <button
                  type="button"
                  disabled={retryingId === selectedAlert.alert_id}
                  onClick={async () => {
                    setRetryingId(selectedAlert.alert_id);
                    try {
                      const res = await apiClient.retryEmailAlert(selectedAlert.alert_id);
                      if (res.alert) {
                        dbStore.addEmailAlertRecord(res.alert);
                        setEmailHistory(dbStore.getEmailAlerts());
                        setSelectedAlert(res.alert);
                      }
                      setFeedback({
                        type: res.success && res.alert?.delivery_status === 'sent' ? 'success' : 'info',
                        text: res.message || 'Retry dispatch check completed.',
                      });
                    } finally {
                      setRetryingId(null);
                    }
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white rounded-lg font-semibold cursor-pointer mt-1"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${retryingId === selectedAlert.alert_id ? 'animate-spin' : ''}`} />
                  <span>{retryingId === selectedAlert.alert_id ? 'Retrying...' : 'Retry Dispatch'}</span>
                </button>
              )}
            </div>
          )}
        </div>
      </div>
        </>
      )}

      {/* WhatsApp Cloud Panel & Auto-Alerts + USSD Panel when selected in SMS Mode */}
      {isSms && smsSubChannel === 'whatsapp_cloud' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form
            onSubmit={handleSendWhatsApp}
            className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-5 space-y-4 text-xs"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                  <MessageCircle className="w-4 h-4 text-emerald-600" />
                  <span>WhatsApp Business Cloud Broadcast</span>
                </h3>
                <p className="text-slate-500 mt-0.5">
                  Uses the selected audience ({resolvedSmsRecipients.length} numbers ready) via Meta WhatsApp Cloud API.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Broadcast Title *</label>
                <input
                  type="text"
                  value={waTitle}
                  onChange={(e) => setWaTitle(e.target.value)}
                  placeholder="e.g. Term 2 Fee Receipt & Circular"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Approved Template Name (Optional)</label>
                <input
                  type="text"
                  value={waTemplateName}
                  onChange={(e) => setWaTemplateName(e.target.value)}
                  placeholder="e.g. fee_balance_notice"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono"
                />
              </div>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">WhatsApp Message Body *</label>
              <textarea
                rows={5}
                value={waBody}
                onChange={(e) => setWaBody(e.target.value)}
                placeholder="Write parent WhatsApp update..."
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>

            <div className="flex items-center justify-between pt-1">
              <span className="text-slate-500">
                Requires <span className="font-mono">WHATSAPP_ACCESS_TOKEN</span> &amp; <span className="font-mono">WHATSAPP_PHONE_NUMBER_ID</span> for live Cloud dispatch.
              </span>
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center gap-2 px-4 py-2 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-sm font-semibold rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Send className="w-4 h-4" />
                <span>{submitting ? 'Sending...' : `Send WhatsApp (${resolvedSmsRecipients.length})`}</span>
              </button>
            </div>
          </form>

          <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 space-y-3 text-xs">
            <h4 className="text-sm font-bold text-slate-900 border-b border-slate-100 pb-2.5">
              WhatsApp Broadcast Log ({waHistory.length})
            </h4>
            {waHistory.length === 0 ? (
              <div className="py-10 text-center text-slate-500">
                No WhatsApp broadcasts sent yet.
              </div>
            ) : (
              <div className="divide-y divide-slate-100 max-h-80 overflow-y-auto">
                {waHistory.map((w) => (
                  <div key={w.campaign_id} className="py-3 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-slate-900">{w.title}</span>
                      <span className="font-semibold text-emerald-700 uppercase text-[11px]">{w.status}</span>
                    </div>
                    <p className="text-slate-600 line-clamp-2">{w.message_body}</p>
                    <div className="text-slate-500 font-mono tabular-nums">
                      {w.recipient_count} contacts · {w.provider_mode === 'meta_cloud_api' ? `${w.delivered_count} delivered` : 'Queued'} · {new Date(w.sent_at).toLocaleString()}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {isSms && smsSubChannel === 'auto_alerts_ussd' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 text-xs">
          <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-5 space-y-3">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <BellRing className="w-4 h-4 text-amber-600" />
                  <span>Automated Absence, Fee Receipt &amp; Clinic Alerts ({autoAlertLogs.length})</span>
                </h3>
                <p className="text-slate-500">
                  Fired automatically by attendance roll call, bursary receipts, and school clinic visits.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setAutoAlertLogs(dbStore.getAutoAlertLogs())}
                className="px-2.5 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 font-semibold cursor-pointer"
              >
                Refresh
              </button>
            </div>
            {autoAlertLogs.length === 0 ? (
              <div className="py-10 text-center text-slate-500">
                No automated alerts triggered yet. Enable the Auto-SMS checkboxes above and mark a pupil Absent or record a Fee Receipt to test.
              </div>
            ) : (
              <div className="divide-y divide-slate-100 max-h-96 overflow-y-auto">
                {autoAlertLogs.slice(0, 40).map((al) => (
                  <div key={al.alert_id} className="py-3 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-slate-900">
                        {al.student_name} · {al.trigger.replace(/_/g, ' ').toUpperCase()}
                      </span>
                      <span className="font-mono text-slate-600">{al.recipient_phone || 'Portal Inbox'}</span>
                    </div>
                    <p className="text-slate-700">{al.message}</p>
                    <div className="text-slate-400 font-mono">
                      {al.status} · {new Date(al.created_at).toLocaleString()}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 space-y-4">
            <div className="border-b border-slate-100 pb-3">
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <Hash className="w-4 h-4 text-indigo-600" />
                <span>Parent USSD Gateway (*384*796#) Simulator</span>
              </h3>
              <p className="text-slate-500 mt-0.5">
                Africa&apos;s Talking / MTN / Airtel USSD webhook (<span className="font-mono">POST /api/node-ussd/callback</span>).
              </p>
            </div>

            <form onSubmit={(e) => handleSimulateUssd(e)} className="space-y-3">
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Guardian Phone</label>
                  <input
                    type="text"
                    value={ussdPhone}
                    onChange={(e) => setUssdPhone(e.target.value)}
                    placeholder="+260977100200"
                    className="w-full px-3 py-1.5 border border-slate-300 rounded-lg font-mono"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Menu Input Text</label>
                  <input
                    type="text"
                    value={ussdInput}
                    onChange={(e) => setUssdInput(e.target.value)}
                    placeholder='e.g. "", "1", "2", "3"'
                    className="w-full px-3 py-1.5 border border-slate-300 rounded-lg font-mono"
                  />
                </div>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {[
                  { label: 'Main Menu', val: '' },
                  { label: '1 · Fee Balance', val: '1' },
                  { label: '2 · Latest Exam', val: '2' },
                  { label: '3 · Attendance', val: '3' },
                ].map((q) => (
                  <button
                    key={q.label}
                    type="button"
                    onClick={() => {
                      setUssdInput(q.val);
                      handleSimulateUssd(undefined, q.val);
                    }}
                    className="px-2.5 py-1 rounded border border-slate-200 bg-slate-50 hover:bg-slate-100 font-semibold text-slate-700 cursor-pointer"
                  >
                    {q.label}
                  </button>
                ))}
              </div>

              <button
                type="submit"
                disabled={ussdBusy}
                className="w-full px-4 py-2 bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white font-semibold rounded-lg cursor-pointer"
              >
                {ussdBusy ? 'Running USSD...' : 'Test USSD Session'}
              </button>
            </form>

            <pre className="p-3.5 rounded-lg bg-slate-900 text-emerald-300 font-mono text-xs whitespace-pre-wrap leading-relaxed">
              {ussdScreen}
            </pre>

            {ussdLogs.length > 0 && (
              <div className="space-y-1.5 pt-2 border-t border-slate-100">
                <div className="font-semibold text-slate-700">Recent USSD Lookups ({ussdLogs.length})</div>
                <div className="max-h-32 overflow-y-auto divide-y divide-slate-100">
                  {ussdLogs.slice(0, 6).map((u) => (
                    <div key={`${u.session_id}_${u.created_at}`} className="py-1.5 flex items-center justify-between text-[11px]">
                      <span className="font-mono text-slate-700">{u.phone_number} ({u.input_text || 'root'})</span>
                      <span className="text-slate-500">{u.student_admission_no || 'No match'}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
