import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  HeartPulse,
  Pill,
  Plus,
  Printer,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { dbStore } from '../../services/dbStore';
import { useAuth } from '../../context/AuthContext';
import {
  ClinicMedicationItem,
  ClinicVisitRecord,
  Student,
} from '../../types';

interface ClinicSickbayModuleProps {
  userRole?: 'admin' | 'teacher' | 'student' | 'parent';
}

export const ClinicSickbayModule: React.FC<ClinicSickbayModuleProps> = ({
  userRole = 'admin',
}) => {
  const { currentUser } = useAuth();
  const canEdit = userRole === 'admin' || userRole === 'teacher';
  const actorName = currentUser?.privileges?.full_name || currentUser?.username || 'School Matron / Nurse';

  const [activeTab, setActiveTab] = useState<'visits' | 'dispensary' | 'alerts'>('visits');
  const [students, setStudents] = useState<Student[]>(() => dbStore.getStudents());
  const [medications, setMedications] = useState<ClinicMedicationItem[]>(() => dbStore.getClinicMedications());
  const [visits, setVisits] = useState<ClinicVisitRecord[]>(() => dbStore.getClinicVisits());
  const [searchQuery, setSearchQuery] = useState('');
  const [dispositionFilter, setDispositionFilter] = useState<string>('all');
  const [notice, setNotice] = useState<string | null>(null);

  // Visit Form State
  const [showVisitForm, setShowVisitForm] = useState(false);
  const [vStudentId, setVStudentId] = useState<string>('');
  const [vDate, setVDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [vTime, setVTime] = useState(() => new Date().toTimeString().slice(0, 5));
  const [vSymptoms, setVSymptoms] = useState('');
  const [vTemp, setVTemp] = useState('37.0');
  const [vBp, setVBp] = useState('');
  const [vDiagnosis, setVDiagnosis] = useState('');
  const [vMedId, setVMedId] = useState('');
  const [vQty, setVQty] = useState('2');
  const [vDosage, setVDosage] = useState('');
  const [vDisposition, setVDisposition] = useState<ClinicVisitRecord['disposition']>('Treated & Returned to Class');
  const [vNotifyParent, setVNotifyParent] = useState(true);
  const [vNotes, setVNotes] = useState('');

  // Medication Form State
  const [showMedForm, setShowMedForm] = useState(false);
  const [editingMedId, setEditingMedId] = useState<string | undefined>(undefined);
  const [mName, setMName] = useState('');
  const [mForm, setMForm] = useState<ClinicMedicationItem['dosage_form']>('Tablet');
  const [mUnit, setMUnit] = useState('tablets');
  const [mStock, setMStock] = useState('100');
  const [mReorder, setMReorder] = useState('20');
  const [mExpiry, setMExpiry] = useState('');
  const [mNotes, setMNotes] = useState('');

  // Health Profile Edit State
  const [editingHealthStudent, setEditingHealthStudent] = useState<Student | null>(null);
  const [hBloodGroup, setHBloodGroup] = useState('');
  const [hAllergies, setHAllergies] = useState('');
  const [hImmunization, setHImmunization] = useState('');
  const [hMedicalNotes, setHMedicalNotes] = useState('');

  // Printable Pass Modal
  const [selectedPass, setSelectedPass] = useState<ClinicVisitRecord | null>(null);

  const reload = () => {
    setStudents(dbStore.getStudents());
    setMedications(dbStore.getClinicMedications());
    setVisits(dbStore.getClinicVisits());
  };

  useEffect(() => {
    reload();
    return dbStore.subscribe(reload);
  }, []);

  useEffect(() => {
    if (!vStudentId && students.length > 0) {
      setVStudentId(String(students[0].student_id));
    }
  }, [students, vStudentId]);

  const flashNotice = (msg: string) => {
    setNotice(msg);
    window.setTimeout(() => setNotice(null), 4500);
  };

  const selectedFormStudent = useMemo(
    () => students.find((s) => String(s.student_id) === vStudentId) || null,
    [students, vStudentId]
  );

  const stats = useMemo(() => {
    const today = new Date().toISOString().split('T')[0];
    const restingNow = visits.filter((v) => v.disposition === 'Resting in Sickbay').length;
    const todayVisits = visits.filter((v) => v.visit_date === today).length;
    const lowStockMeds = medications.filter((m) => m.stock_quantity <= m.reorder_level).length;
    const learnersWithAlerts = students.filter(
      (s) => Boolean(s.allergies?.trim() || s.medical_notes?.trim())
    ).length;
    return { restingNow, todayVisits, lowStockMeds, learnersWithAlerts };
  }, [visits, medications, students]);

  const filteredVisits = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return visits.filter((v) => {
      if (dispositionFilter !== 'all' && v.disposition !== dispositionFilter) return false;
      if (!q) return true;
      return (
        v.student_name.toLowerCase().includes(q) ||
        v.admission_no.toLowerCase().includes(q) ||
        v.pass_number.toLowerCase().includes(q) ||
        v.symptoms.toLowerCase().includes(q)
      );
    });
  }, [visits, searchQuery, dispositionFilter]);

  const filteredStudentsHealth = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return students
      .filter((s) => {
        if (!q) return true;
        return (
          `${s.first_name} ${s.last_name}`.toLowerCase().includes(q) ||
          s.admission_no.toLowerCase().includes(q) ||
          (s.allergies || '').toLowerCase().includes(q) ||
          (s.medical_notes || '').toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        const aFlag = a.allergies || a.medical_notes ? 0 : 1;
        const bFlag = b.allergies || b.medical_notes ? 0 : 1;
        if (aFlag !== bFlag) return aFlag - bFlag;
        return a.first_name.localeCompare(b.first_name);
      });
  }, [students, searchQuery]);

  const handleSubmitVisit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!vStudentId || !vSymptoms.trim()) return;
    const tempParsed = vTemp.trim() ? Number(vTemp) : undefined;
    const created = dbStore.recordClinicVisit({
      student_id: Number(vStudentId),
      visit_date: vDate,
      check_in_time: vTime,
      symptoms: vSymptoms,
      temperature_c: tempParsed && Number.isFinite(tempParsed) ? tempParsed : undefined,
      blood_pressure: vBp || undefined,
      diagnosis: vDiagnosis || undefined,
      medication_id: vMedId || undefined,
      quantity_dispensed: vMedId ? Math.max(0, Number(vQty) || 0) : undefined,
      dosage_instructions: vMedId ? vDosage : undefined,
      disposition: vDisposition,
      notify_parent: vNotifyParent,
      attended_by: actorName,
      notes: vNotes || undefined,
    });
    if (created) {
      setShowVisitForm(false);
      setVSymptoms('');
      setVDiagnosis('');
      setVMedId('');
      setVDosage('');
      setVNotes('');
      setSelectedPass(created);
      flashNotice(
        `Sickbay pass ${created.pass_number} recorded for ${created.student_name}.${
          created.parent_notified ? ' Guardian alert logged.' : ''
        }`
      );
    }
  };

  const handleSaveMedication = (e: React.FormEvent) => {
    e.preventDefault();
    if (!mName.trim()) return;
    dbStore.upsertClinicMedication({
      medication_id: editingMedId,
      name: mName,
      dosage_form: mForm,
      unit: mUnit,
      stock_quantity: Math.max(0, Number(mStock) || 0),
      reorder_level: Math.max(0, Number(mReorder) || 10),
      expiry_date: mExpiry || undefined,
      notes: mNotes || undefined,
    });
    setShowMedForm(false);
    setEditingMedId(undefined);
    setMName('');
    setMNotes('');
    flashNotice('Dispensary medication stock updated.');
  };

  const openEditMedication = (med: ClinicMedicationItem) => {
    setEditingMedId(med.medication_id);
    setMName(med.name);
    setMForm(med.dosage_form);
    setMUnit(med.unit);
    setMStock(String(med.stock_quantity));
    setMReorder(String(med.reorder_level));
    setMExpiry(med.expiry_date || '');
    setMNotes(med.notes || '');
    setShowMedForm(true);
  };

  const openHealthEditor = (stu: Student) => {
    setEditingHealthStudent(stu);
    setHBloodGroup(stu.blood_group || '');
    setHAllergies(stu.allergies || '');
    setHImmunization(stu.immunization_notes || '');
    setHMedicalNotes(stu.medical_notes || '');
  };

  const handleSaveHealthProfile = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingHealthStudent) return;
    dbStore.updateStudent(editingHealthStudent.student_id, {
      blood_group: hBloodGroup.trim() || undefined,
      allergies: hAllergies.trim() || undefined,
      immunization_notes: hImmunization.trim() || undefined,
      medical_notes: hMedicalNotes.trim() || undefined,
    });
    flashNotice(`Updated health & allergy chart for ${editingHealthStudent.first_name} ${editingHealthStudent.last_name}.`);
    setEditingHealthStudent(null);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-slate-200 pb-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900 tracking-tight flex items-center gap-2">
            <HeartPulse className="w-5 h-5 text-rose-600 shrink-0" />
            School Clinic &amp; Sickbay Dispensary
          </h2>
          <p className="text-sm text-slate-500 mt-0.5">
            Clinical intake log, dispensary inventory control, student allergy alerts, and printable guardian passes.
          </p>
        </div>
        {canEdit && (
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                setActiveTab('visits');
                setShowVisitForm((v) => !v);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 whitespace-nowrap"
            >
              <Plus className="w-4 h-4" /> Record Clinic Visit
            </button>
          </div>
        )}
      </div>

      {notice && (
        <div className="flex items-center justify-between gap-3 px-4 py-2.5 rounded-lg border border-emerald-200 bg-emerald-50 text-emerald-900 text-xs font-medium">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{notice}</span>
          </div>
          <button type="button" onClick={() => setNotice(null)} className="text-emerald-700 hover:text-emerald-900">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* KPI Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs font-medium text-slate-500">Visits Today</p>
          <p className="text-2xl font-bold text-slate-900 tabular-nums mt-1">{stats.todayVisits}</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs font-medium text-slate-500">Resting in Sickbay</p>
          <p className="text-2xl font-bold text-amber-700 tabular-nums mt-1">{stats.restingNow}</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs font-medium text-slate-500">Low-Stock Medicines</p>
          <p className={`text-2xl font-bold tabular-nums mt-1 ${stats.lowStockMeds > 0 ? 'text-rose-700' : 'text-slate-900'}`}>
            {stats.lowStockMeds}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs font-medium text-slate-500">Learners with Medical Alerts</p>
          <p className="text-2xl font-bold text-slate-900 tabular-nums mt-1">{stats.learnersWithAlerts}</p>
        </div>
      </div>

      {/* Sub-Tabs & Search */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
        <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-1">
          {(
            [
              { id: 'visits', label: 'Sickbay Visit Log' },
              { id: 'dispensary', label: 'Dispensary Stock' },
              { id: 'alerts', label: 'Allergies & Health Alerts' },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTab(t.id)}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold whitespace-nowrap transition-colors ${
                activeTab === t.id
                  ? 'bg-white text-slate-900 shadow-xs border border-slate-200'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search pupil, admission no, symptoms..."
              className="pl-8 pr-3 py-1.5 text-xs border border-slate-200 rounded-lg bg-white text-slate-800 w-64 focus:outline-none focus:ring-2 focus:ring-slate-900/10"
            />
          </div>
          {activeTab === 'visits' && (
            <select
              value={dispositionFilter}
              onChange={(e) => setDispositionFilter(e.target.value)}
              className="px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg bg-white text-slate-700"
            >
              <option value="all">All Dispositions</option>
              <option value="Resting in Sickbay">Resting in Sickbay</option>
              <option value="Treated & Returned to Class">Returned to Class</option>
              <option value="Sent Home (Guardian Pickup)">Sent Home</option>
              <option value="Referred to Hospital / Clinic">Referred to Hospital</option>
            </select>
          )}
        </div>
      </div>

      {/* Record Clinic Visit Form */}
      {showVisitForm && activeTab === 'visits' && canEdit && (
        <form onSubmit={handleSubmitVisit} className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <h3 className="text-sm font-bold text-slate-900">New Clinical Intake &amp; Dispensary Log</h3>
            <button type="button" onClick={() => setShowVisitForm(false)} className="text-slate-400 hover:text-slate-700">
              <X className="w-4 h-4" />
            </button>
          </div>

          {selectedFormStudent && (selectedFormStudent.allergies || selectedFormStudent.medical_notes) && (
            <div className="flex items-start gap-2.5 px-3.5 py-2.5 rounded-lg border border-rose-200 bg-rose-50 text-rose-900 text-xs">
              <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              <div>
                <span className="font-bold">Medical Alert for {selectedFormStudent.first_name}: </span>
                {selectedFormStudent.allergies && <span>Allergies: {selectedFormStudent.allergies}. </span>}
                {selectedFormStudent.medical_notes && <span>Notes: {selectedFormStudent.medical_notes}</span>}
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Learner</label>
              <select
                value={vStudentId}
                onChange={(e) => setVStudentId(e.target.value)}
                required
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white text-slate-900"
              >
                {students.map((s) => (
                  <option key={s.student_id} value={s.student_id}>
                    {s.first_name} {s.last_name} ({s.admission_no})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Visit Date</label>
              <input
                type="date"
                value={vDate}
                onChange={(e) => setVDate(e.target.value)}
                required
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white text-slate-900 tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Check-In Time</label>
              <input
                type="time"
                value={vTime}
                onChange={(e) => setVTime(e.target.value)}
                required
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white text-slate-900 tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Temp (°C) / BP</label>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="number"
                  step="0.1"
                  value={vTemp}
                  onChange={(e) => setVTemp(e.target.value)}
                  placeholder="37.0"
                  className="w-full px-2.5 py-2 text-xs border border-slate-200 rounded-lg bg-white text-slate-900 tabular-nums"
                />
                <input
                  type="text"
                  value={vBp}
                  onChange={(e) => setVBp(e.target.value)}
                  placeholder="110/70"
                  className="w-full px-2.5 py-2 text-xs border border-slate-200 rounded-lg bg-white text-slate-900 tabular-nums"
                />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Symptoms / Complaint *</label>
              <input
                type="text"
                value={vSymptoms}
                onChange={(e) => setVSymptoms(e.target.value)}
                required
                placeholder="e.g. Fever, headache, minor playground abrasion"
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white text-slate-900"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Preliminary Assessment / Diagnosis</label>
              <input
                type="text"
                value={vDiagnosis}
                onChange={(e) => setVDiagnosis(e.target.value)}
                placeholder="e.g. Mild pyrexia, dehydration"
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white text-slate-900"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Dispense Medication (Optional)</label>
              <select
                value={vMedId}
                onChange={(e) => setVMedId(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white text-slate-900"
              >
                <option value="">None / Observation Only</option>
                {medications.map((m) => (
                  <option key={m.medication_id} value={m.medication_id}>
                    {m.name} ({m.stock_quantity} {m.unit} left)
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Qty Dispensed &amp; Dosage</label>
              <div className="grid grid-cols-3 gap-2">
                <input
                  type="number"
                  min={0}
                  value={vQty}
                  onChange={(e) => setVQty(e.target.value)}
                  disabled={!vMedId}
                  className="px-2.5 py-2 text-xs border border-slate-200 rounded-lg bg-white text-slate-900 tabular-nums disabled:opacity-50"
                />
                <input
                  type="text"
                  value={vDosage}
                  onChange={(e) => setVDosage(e.target.value)}
                  disabled={!vMedId}
                  placeholder="1 tab after meal"
                  className="col-span-2 px-2.5 py-2 text-xs border border-slate-200 rounded-lg bg-white text-slate-900 disabled:opacity-50"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Disposition</label>
              <select
                value={vDisposition}
                onChange={(e) => setVDisposition(e.target.value as ClinicVisitRecord['disposition'])}
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white text-slate-900"
              >
                <option value="Treated & Returned to Class">Treated &amp; Returned to Class</option>
                <option value="Resting in Sickbay">Resting in Sickbay</option>
                <option value="Sent Home (Guardian Pickup)">Sent Home (Guardian Pickup)</option>
                <option value="Referred to Hospital / Clinic">Referred to Hospital / Clinic</option>
              </select>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pt-2 border-t border-slate-100">
            <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={vNotifyParent}
                onChange={(e) => setVNotifyParent(e.target.checked)}
                className="rounded border-slate-300"
              />
              Send automated Sickbay Notice to parent inbox &amp; alert log
            </label>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowVisitForm(false)}
                className="px-3.5 py-2 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800"
              >
                Save Clinical Visit
              </button>
            </div>
          </div>
        </form>
      )}

      {/* TAB 1: VISITS */}
      {activeTab === 'visits' && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          {filteredVisits.length === 0 ? (
            <div className="p-10 text-center space-y-2">
              <Activity className="w-8 h-8 text-slate-300 mx-auto" />
              <p className="text-sm font-semibold text-slate-800">No clinic visits match the current filter</p>
              <p className="text-xs text-slate-500">
                Record sickbay admissions, dispensary treatments, and parent notifications from this register.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    <th className="py-2.5 px-4">Pass / Time</th>
                    <th className="py-2.5 px-4">Learner</th>
                    <th className="py-2.5 px-4">Vitals &amp; Symptoms</th>
                    <th className="py-2.5 px-4">Medication Dispensed</th>
                    <th className="py-2.5 px-4">Disposition</th>
                    <th className="py-2.5 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {filteredVisits.map((v) => (
                    <tr key={v.visit_id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4 whitespace-nowrap">
                        <div className="font-mono font-semibold text-slate-900 tabular-nums">{v.pass_number}</div>
                        <div className="text-slate-500 tabular-nums">
                          {v.visit_date} · {v.check_in_time}
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-semibold text-slate-900">{v.student_name}</div>
                        <div className="text-slate-500 font-mono">
                          {v.admission_no} · {v.class_name}
                        </div>
                      </td>
                      <td className="py-3 px-4 max-w-xs">
                        <div className="text-slate-800 font-medium">{v.symptoms}</div>
                        <div className="text-slate-500 tabular-nums">
                          {v.temperature_c ? `Temp ${v.temperature_c}°C` : 'No temp'}
                          {v.blood_pressure ? ` · BP ${v.blood_pressure}` : ''}
                          {v.diagnosis ? ` · ${v.diagnosis}` : ''}
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        {v.medication_name ? (
                          <div>
                            <span className="font-medium text-slate-900">{v.medication_name}</span>
                            {v.quantity_dispensed ? (
                              <span className="text-slate-500 tabular-nums"> · Qty {v.quantity_dispensed}</span>
                            ) : null}
                            {v.dosage_instructions && (
                              <div className="text-slate-500">{v.dosage_instructions}</div>
                            )}
                          </div>
                        ) : (
                          <span className="text-slate-400">Observation only</span>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-medium text-slate-800">{v.disposition}</div>
                        <div className="text-[11px] text-slate-500">
                          {v.parent_notified ? 'Guardian alerted' : 'No alert'} · {v.attended_by}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          {canEdit && v.disposition === 'Resting in Sickbay' && (
                            <button
                              type="button"
                              onClick={() => {
                                dbStore.updateClinicVisitDisposition(v.visit_id, 'Treated & Returned to Class');
                                flashNotice(`${v.student_name} discharged back to class.`);
                              }}
                              className="px-2.5 py-1 rounded border border-slate-200 text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
                            >
                              Discharge
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => setSelectedPass(v)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-slate-200 text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
                          >
                            <Printer className="w-3 h-3" /> Pass
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: DISPENSARY */}
      {activeTab === 'dispensary' && (
        <div className="space-y-4">
          {canEdit && (
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => {
                  setEditingMedId(undefined);
                  setMName('');
                  setMStock('100');
                  setMReorder('20');
                  setShowMedForm((s) => !s);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-800 hover:bg-slate-50"
              >
                <Plus className="w-3.5 h-3.5" /> Add Medication / First-Aid Supply
              </button>
            </div>
          )}

          {showMedForm && canEdit && (
            <form onSubmit={handleSaveMedication} className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">Medication / Supply Name *</label>
                  <input
                    type="text"
                    value={mName}
                    onChange={(e) => setMName(e.target.value)}
                    required
                    placeholder="e.g. Ibuprofen 200mg"
                    className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">Dosage Form</label>
                  <select
                    value={mForm}
                    onChange={(e) => setMForm(e.target.value as ClinicMedicationItem['dosage_form'])}
                    className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white"
                  >
                    <option value="Tablet">Tablet</option>
                    <option value="Syrup">Syrup</option>
                    <option value="Ointment">Ointment</option>
                    <option value="Bandage / Dressing">Bandage / Dressing</option>
                    <option value="Inhaler / Emergency">Inhaler / Emergency</option>
                    <option value="Drops">Drops / Sachet</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">Unit Label</label>
                  <input
                    type="text"
                    value={mUnit}
                    onChange={(e) => setMUnit(e.target.value)}
                    placeholder="tablets, bottles, packs"
                    className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">Stock Quantity</label>
                  <input
                    type="number"
                    min={0}
                    value={mStock}
                    onChange={(e) => setMStock(e.target.value)}
                    className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">Reorder Alert Level</label>
                  <input
                    type="number"
                    min={0}
                    value={mReorder}
                    onChange={(e) => setMReorder(e.target.value)}
                    className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">Expiry Date</label>
                  <input
                    type="date"
                    value={mExpiry}
                    onChange={(e) => setMExpiry(e.target.value)}
                    className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg tabular-nums"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowMedForm(false)}
                  className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-semibold"
                >
                  Save Supply
                </button>
              </div>
            </form>
          )}

          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    <th className="py-2.5 px-4">Medication / Supply</th>
                    <th className="py-2.5 px-4">Form</th>
                    <th className="py-2.5 px-4 text-right">Stock</th>
                    <th className="py-2.5 px-4 text-right">Reorder Level</th>
                    <th className="py-2.5 px-4">Expiry</th>
                    {canEdit && <th className="py-2.5 px-4 text-right">Manage</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {medications.map((m) => {
                    const low = m.stock_quantity <= m.reorder_level;
                    return (
                      <tr key={m.medication_id} className="hover:bg-slate-50/70">
                        <td className="py-3 px-4">
                          <div className="font-semibold text-slate-900 flex items-center gap-1.5">
                            <Pill className="w-3.5 h-3.5 text-slate-400" />
                            {m.name}
                          </div>
                          {m.notes && <div className="text-slate-500 mt-0.5">{m.notes}</div>}
                        </td>
                        <td className="py-3 px-4 text-slate-600">{m.dosage_form}</td>
                        <td className={`py-3 px-4 text-right font-mono font-semibold tabular-nums ${low ? 'text-rose-700' : 'text-slate-900'}`}>
                          {m.stock_quantity} {m.unit}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-500">
                          {m.reorder_level} {m.unit}
                        </td>
                        <td className="py-3 px-4 font-mono tabular-nums text-slate-600">
                          {m.expiry_date || '—'}
                        </td>
                        {canEdit && (
                          <td className="py-3 px-4 text-right whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => openEditMedication(m)}
                              className="px-2.5 py-1 rounded border border-slate-200 text-[11px] font-semibold text-slate-700 hover:bg-slate-100 mr-1.5"
                            >
                              Restock / Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                dbStore.deleteClinicMedication(m.medication_id);
                                flashNotice(`Removed ${m.name} from dispensary list.`);
                              }}
                              className="p-1 text-slate-400 hover:text-rose-600"
                              aria-label="Delete medication"
                            >
                              <Trash2 className="w-3.5 h-3.5 inline" />
                            </button>
                          </td>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: ALLERGY & HEALTH ALERTS */}
      {activeTab === 'alerts' && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          {filteredStudentsHealth.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-500">No enrolled pupils match this search.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    <th className="py-2.5 px-4">Learner</th>
                    <th className="py-2.5 px-4">Blood Group</th>
                    <th className="py-2.5 px-4">Allergies</th>
                    <th className="py-2.5 px-4">Immunizations / Chronic Notes</th>
                    {canEdit && <th className="py-2.5 px-4 text-right">Update</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {filteredStudentsHealth.slice(0, 60).map((s) => (
                    <tr key={s.student_id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4">
                        <div className="font-semibold text-slate-900">
                          {s.first_name} {s.last_name}
                        </div>
                        <div className="text-slate-500 font-mono">{s.admission_no}</div>
                      </td>
                      <td className="py-3 px-4 font-mono text-slate-700">{s.blood_group || '—'}</td>
                      <td className="py-3 px-4">
                        {s.allergies ? (
                          <span className="font-semibold text-rose-700">{s.allergies}</span>
                        ) : (
                          <span className="text-slate-400">None recorded</span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-slate-600">
                        {s.immunization_notes || s.medical_notes ? (
                          <div>
                            {s.immunization_notes && <div>{s.immunization_notes}</div>}
                            {s.medical_notes && <div className="text-slate-500">{s.medical_notes}</div>}
                          </div>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>
                      {canEdit && (
                        <td className="py-3 px-4 text-right">
                          <button
                            type="button"
                            onClick={() => openHealthEditor(s)}
                            className="px-2.5 py-1 rounded border border-slate-200 text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
                          >
                            Edit Chart
                          </button>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Health Chart Modal */}
      {editingHealthStudent && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
          <form
            onSubmit={handleSaveHealthProfile}
            className="bg-white border border-slate-200 rounded-xl w-full max-w-md p-5 space-y-4"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  Health Chart · {editingHealthStudent.first_name} {editingHealthStudent.last_name}
                </h3>
                <p className="text-xs text-slate-500 font-mono">{editingHealthStudent.admission_no}</p>
              </div>
              <button type="button" onClick={() => setEditingHealthStudent(null)} className="text-slate-400 hover:text-slate-700">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Blood Group</label>
                <input
                  type="text"
                  value={hBloodGroup}
                  onChange={(e) => setHBloodGroup(e.target.value)}
                  placeholder="e.g. O+, A-"
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Known Allergies</label>
                <input
                  type="text"
                  value={hAllergies}
                  onChange={(e) => setHAllergies(e.target.value)}
                  placeholder="e.g. Penicillin, Peanuts, Pollen"
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Immunization Record</label>
                <input
                  type="text"
                  value={hImmunization}
                  onChange={(e) => setHImmunization(e.target.value)}
                  placeholder="e.g. Tetanus booster 2025, BCG complete"
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Medical Conditions / Emergency Instructions</label>
                <textarea
                  rows={3}
                  value={hMedicalNotes}
                  onChange={(e) => setHMedicalNotes(e.target.value)}
                  placeholder="Asthma inhaler in bag, sickle-cell precautions, etc."
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setEditingHealthStudent(null)}
                className="px-3.5 py-2 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700"
              >
                Cancel
              </button>
              <button type="submit" className="px-4 py-2 rounded-lg bg-slate-900 text-white text-xs font-semibold">
                Save Health Chart
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Printable Sickbay Pass Modal */}
      {selectedPass && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
          <div className="bg-white border border-slate-200 rounded-xl w-full max-w-md p-6 space-y-4">
            <div className="flex items-start justify-between border-b border-slate-200 pb-3">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">School Clinic Sickbay Pass</p>
                <h3 className="text-base font-bold text-slate-900 font-mono tabular-nums">{selectedPass.pass_number}</h3>
              </div>
              <button type="button" onClick={() => setSelectedPass(null)} className="text-slate-400 hover:text-slate-700 print:hidden">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-2 text-xs text-slate-700">
              <div className="flex justify-between">
                <span className="text-slate-500">Learner</span>
                <span className="font-semibold text-slate-900">{selectedPass.student_name}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Admission / Class</span>
                <span className="font-mono">{selectedPass.admission_no} · {selectedPass.class_name}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Date &amp; Time</span>
                <span className="font-mono tabular-nums">{selectedPass.visit_date} · {selectedPass.check_in_time}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Symptoms</span>
                <span className="font-medium text-right">{selectedPass.symptoms}</span>
              </div>
              {selectedPass.medication_name && (
                <div className="flex justify-between">
                  <span className="text-slate-500">Medication</span>
                  <span className="font-medium text-right">
                    {selectedPass.medication_name} ({selectedPass.quantity_dispensed || 1})
                  </span>
                </div>
              )}
              <div className="flex justify-between border-t border-slate-100 pt-2">
                <span className="text-slate-500">Outcome</span>
                <span className="font-bold text-slate-900">{selectedPass.disposition}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Attended By</span>
                <span>{selectedPass.attended_by}</span>
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-3 border-t border-slate-100 print:hidden">
              <button
                type="button"
                onClick={() => setSelectedPass(null)}
                className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-semibold"
              >
                <Printer className="w-3.5 h-3.5" /> Print Pass
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
