import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Camera,
  CheckCircle2,
  LogOut,
  Plus,
  ScanLine,
  ShieldCheck,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { dbStore } from '../../services/dbStore';
import { apiClient } from '../../services/apiClient';
import { useAuth } from '../../context/AuthContext';
import { QrScannerModal } from '../common/QrScannerModal';
import {
  GuardianPickupLog,
  HardwareAttendanceEvent,
  Student,
  VisitorLogRecord,
} from '../../types';

interface GateVisitorAndRfidModuleProps {
  userRole?: 'admin' | 'teacher' | 'student' | 'parent';
}

export const GateVisitorAndRfidModule: React.FC<GateVisitorAndRfidModuleProps> = ({
  userRole = 'admin',
}) => {
  const { currentUser } = useAuth();
  const canOperate = userRole === 'admin' || userRole === 'teacher';
  const actorName = currentUser?.privileges?.full_name || currentUser?.username || 'Gate Officer';

  const [activeTab, setActiveTab] = useState<'rfid_tap' | 'visitors' | 'pickup'>('rfid_tap');
  const [students, setStudents] = useState<Student[]>(() => dbStore.getStudents());
  const [visitors, setVisitors] = useState<VisitorLogRecord[]>(() => dbStore.getVisitorLogs());
  const [pickups, setPickups] = useState<GuardianPickupLog[]>(() => dbStore.getGuardianPickupLogs());
  const [tapEvents, setTapEvents] = useState<HardwareAttendanceEvent[]>(() => dbStore.getHardwareAttendanceEvents());
  const [notice, setNotice] = useState<string | null>(null);

  // RFID / QR Tap Terminal State
  const scanInputRef = useRef<HTMLInputElement | null>(null);
  const [scanIdentifier, setScanIdentifier] = useState('');
  const [tapStatus, setTapStatus] = useState<'present' | 'late'>('present');
  const [deviceId, setDeviceId] = useState('MAIN-GATE-USB-01');
  const [showQrModal, setShowQrModal] = useState(false);
  const [lastTapBanner, setLastTapBanner] = useState<HardwareAttendanceEvent | null>(null);

  // Quick RFID Tag Assigner
  const [bindStudentId, setBindStudentId] = useState('');
  const [bindRfidUid, setBindRfidUid] = useState('');

  // Visitor Check-In Form
  const [showVisitorForm, setShowVisitorForm] = useState(false);
  const [vName, setVName] = useState('');
  const [vNrc, setVNrc] = useState('');
  const [vPhone, setVPhone] = useState('');
  const [vPurpose, setVPurpose] = useState<VisitorLogRecord['purpose']>('Parent Consultation');
  const [vHost, setVHost] = useState('');
  const [vVehicle, setVVehicle] = useState('');
  const [visitorFilter, setVisitorFilter] = useState<'all' | 'checked_in' | 'checked_out'>('all');

  // Guardian Pickup Form
  const [pStudentId, setPStudentId] = useState('');
  const [pName, setPName] = useState('');
  const [pPhone, setPPhone] = useState('');
  const [pRelation, setPRelation] = useState<GuardianPickupLog['relationship']>('Primary Parent / Guardian');
  const [pMethod, setPMethod] = useState<GuardianPickupLog['verification_method']>('Guardian Registry Match');
  const [pNotes, setPNotes] = useState('');

  const reload = () => {
    setStudents(dbStore.getStudents());
    setVisitors(dbStore.getVisitorLogs());
    setPickups(dbStore.getGuardianPickupLogs());
    setTapEvents(dbStore.getHardwareAttendanceEvents());
  };

  useEffect(() => {
    reload();
    return dbStore.subscribe(reload);
  }, []);

  useEffect(() => {
    if (!pStudentId && students.length > 0) {
      setPStudentId(String(students[0].student_id));
      setBindStudentId(String(students[0].student_id));
    }
  }, [students, pStudentId]);

  const flashNotice = (msg: string) => {
    setNotice(msg);
    window.setTimeout(() => setNotice(null), 4500);
  };

  const selectedPickupStudent = useMemo(
    () => students.find((s) => String(s.student_id) === pStudentId) || null,
    [students, pStudentId]
  );

  const filteredVisitors = useMemo(() => {
    if (visitorFilter === 'all') return visitors;
    return visitors.filter((v) => v.status === visitorFilter);
  }, [visitors, visitorFilter]);

  const processTapIdentifier = async (rawCode: string, source: HardwareAttendanceEvent['source']) => {
    const cleaned = rawCode.trim();
    if (!cleaned) return;
    const result = dbStore.recordRfidTapAttendance({
      identifier: cleaned,
      source,
      device_id: deviceId,
      status: tapStatus,
    });
    setLastTapBanner(result.event);
    setScanIdentifier('');
    scanInputRef.current?.focus();

    // Forward to server telemetry endpoint asynchronously
    void apiClient.postHardwareAttendanceTap({
      identifier: cleaned,
      source,
      device_id: deviceId,
      status: tapStatus,
    });
  };

  const handleRfidFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void processTapIdentifier(scanIdentifier, 'USB RFID Reader');
  };

  const handleBindRfidCard = (e: React.FormEvent) => {
    e.preventDefault();
    if (!bindStudentId || !bindRfidUid.trim()) return;
    const stu = students.find((s) => String(s.student_id) === bindStudentId);
    if (!stu) return;
    dbStore.updateStudent(stu.student_id, { rfid_card_uid: bindRfidUid.trim() });
    flashNotice(`Assigned RFID card ${bindRfidUid.trim()} to ${stu.first_name} ${stu.last_name}.`);
    setBindRfidUid('');
  };

  const handleCheckInVisitor = (e: React.FormEvent) => {
    e.preventDefault();
    if (!vName.trim() || !vNrc.trim() || !vPhone.trim()) return;
    const rec = dbStore.checkInVisitor({
      full_name: vName,
      nrc_or_id_no: vNrc,
      phone: vPhone,
      purpose: vPurpose,
      host_person: vHost || undefined,
      vehicle_reg: vVehicle || undefined,
      logged_by: actorName,
    });
    setShowVisitorForm(false);
    setVName('');
    setVNrc('');
    setVPhone('');
    setVHost('');
    setVVehicle('');
    flashNotice(`Checked in ${rec.full_name} · Gate Badge ${rec.badge_no}.`);
  };

  const handleRecordPickup = (e: React.FormEvent) => {
    e.preventDefault();
    if (!pStudentId || !pName.trim() || !pPhone.trim()) return;
    const log = dbStore.recordGuardianPickup({
      student_id: Number(pStudentId),
      pickup_person_name: pName,
      pickup_person_phone: pPhone,
      relationship: pRelation,
      verification_method: pMethod,
      verified_by: actorName,
      notes: pNotes || undefined,
    });
    if (log) {
      setPName('');
      setPPhone('');
      setPNotes('');
      flashNotice(
        `Pickup logged for ${log.student_name} (${log.authorized_match ? 'Registry Matched' : 'Manual Override'}).`
      );
    }
  };

  const onCampusVisitors = visitors.filter((v) => v.status === 'checked_in').length;
  const todayStr = new Date().toISOString().split('T')[0];
  const tapsToday = tapEvents.filter((t) => t.timestamp.startsWith(todayStr) && t.matched).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-slate-200 pb-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900 tracking-tight flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-slate-800 shrink-0" />
            Gate Security, Visitor Log &amp; RFID Attendance
          </h2>
          <p className="text-sm text-slate-500 mt-0.5">
            USB RFID / QR gate check-in terminal, campus visitor register, and authorized guardian dismissal log.
          </p>
        </div>
        <div className="flex items-center gap-3 text-xs text-slate-600 tabular-nums shrink-0">
          <span>Active Visitors: <strong className="text-slate-900">{onCampusVisitors}</strong></span>
          <span>·</span>
          <span>Gate Taps Today: <strong className="text-slate-900">{tapsToday}</strong></span>
        </div>
      </div>

      {notice && (
        <div className="flex items-center justify-between gap-3 px-4 py-2.5 rounded-lg border border-emerald-200 bg-emerald-50 text-emerald-900 text-xs font-medium">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{notice}</span>
          </div>
          <button type="button" onClick={() => setNotice(null)} className="text-emerald-700">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Sub-Tabs */}
      <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-1">
        {(
          [
            { id: 'rfid_tap', label: 'RFID / QR Tap Terminal' },
            { id: 'visitors', label: `Visitor Gate Log (${onCampusVisitors} Active)` },
            { id: 'pickup', label: 'Guardian Pickup Verification' },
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

      {/* TAB 1: RFID / QR TAP ATTENDANCE */}
      {activeTab === 'rfid_tap' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-5 space-y-4">
            <form onSubmit={handleRfidFormSubmit} className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                  <ScanLine className="w-4 h-4 text-slate-700" /> Instant Gate Scan Terminal
                </h3>
                <span className="text-[11px] font-mono text-slate-500">{deviceId}</span>
              </div>

              <div className="space-y-3 text-xs">
                <div>
                  <label className="block font-medium text-slate-600 mb-1">
                    Tap RFID Card / Scan Barcode / Enter Admission No
                  </label>
                  <input
                    ref={scanInputRef}
                    type="text"
                    value={scanIdentifier}
                    onChange={(e) => setScanIdentifier(e.target.value)}
                    placeholder="Focus cursor here for USB RFID reader or type ADM-..."
                    autoFocus
                    className="w-full px-3 py-2.5 border border-slate-300 rounded-lg font-mono text-sm bg-white focus:outline-none focus:ring-2 focus:ring-slate-900/15"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block font-medium text-slate-600 mb-1">Mark As</label>
                    <select
                      value={tapStatus}
                      onChange={(e) => setTapStatus(e.target.value as 'present' | 'late')}
                      className="w-full px-2.5 py-2 border border-slate-200 rounded-lg bg-white"
                    >
                      <option value="present">Present (On Time)</option>
                      <option value="late">Late Arrival</option>
                    </select>
                  </div>
                  <div>
                    <label className="block font-medium text-slate-600 mb-1">Gate Terminal ID</label>
                    <input
                      type="text"
                      value={deviceId}
                      onChange={(e) => setDeviceId(e.target.value)}
                      className="w-full px-2.5 py-2 border border-slate-200 rounded-lg font-mono bg-white"
                    />
                  </div>
                </div>

                <div className="flex gap-2">
                  <button
                    type="submit"
                    disabled={!canOperate || !scanIdentifier.trim()}
                    className="flex-1 py-2 rounded-lg bg-slate-900 text-white font-semibold hover:bg-slate-800 disabled:opacity-40"
                  >
                    Record Gate Tap
                  </button>
                  <button
                    type="button"
                    disabled={!canOperate}
                    onClick={() => setShowQrModal(true)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 bg-white font-semibold text-slate-800 hover:bg-slate-50"
                  >
                    <Camera className="w-4 h-4" /> Scan QR
                  </button>
                </div>
              </div>

              {lastTapBanner && (
                <div
                  className={`p-3 rounded-lg border text-xs ${
                    lastTapBanner.matched
                      ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                      : 'border-amber-200 bg-amber-50 text-amber-900'
                  }`}
                >
                  {lastTapBanner.matched ? (
                    <div>
                      <div className="font-bold">
                        {lastTapBanner.student_name} ({lastTapBanner.admission_no})
                      </div>
                      <div className="mt-0.5 tabular-nums">
                        Marked {lastTapBanner.status_recorded.toUpperCase()} at {lastTapBanner.timestamp.slice(11, 19)}
                      </div>
                    </div>
                  ) : (
                    <div>
                      No learner matched RFID / ID <span className="font-mono font-semibold">{lastTapBanner.identifier}</span>. Link it below.
                    </div>
                  )}
                </div>
              )}
            </form>

            {canOperate && (
              <form onSubmit={handleBindRfidCard} className="bg-white border border-slate-200 rounded-xl p-4 space-y-3 text-xs">
                <h4 className="font-bold text-slate-900">Assign RFID Card UID to Learner</h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <select
                    value={bindStudentId}
                    onChange={(e) => setBindStudentId(e.target.value)}
                    className="px-2.5 py-2 border border-slate-200 rounded-lg bg-white"
                  >
                    {students.map((s) => (
                      <option key={s.student_id} value={s.student_id}>
                        {s.first_name} {s.last_name} ({s.rfid_card_uid ? `RFID: ${s.rfid_card_uid}` : s.admission_no})
                      </option>
                    ))}
                  </select>
                  <input
                    type="text"
                    value={bindRfidUid}
                    onChange={(e) => setBindRfidUid(e.target.value)}
                    placeholder="RFID Card UID (e.g. 04A1B2C3)"
                    className="px-2.5 py-2 border border-slate-200 rounded-lg font-mono"
                  />
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] text-slate-500 font-mono">
                    Webhook: POST /api/node-gate/hardware-attendance
                  </span>
                  <button
                    type="submit"
                    disabled={!bindRfidUid.trim()}
                    className="px-3 py-1.5 rounded-lg bg-slate-900 text-white font-semibold disabled:opacity-40"
                  >
                    Link RFID
                  </button>
                </div>
              </form>
            )}
          </div>

          <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-200 bg-slate-50 text-xs font-bold text-slate-800">
              Recent Hardware &amp; QR Check-In Feed
            </div>
            {tapEvents.length === 0 ? (
              <div className="p-10 text-center text-xs text-slate-500">
                No RFID or QR scans recorded yet. Tap an ID card or scan a learner QR pass to log gate entry.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                      <th className="py-2.5 px-4">Time</th>
                      <th className="py-2.5 px-4">Identifier</th>
                      <th className="py-2.5 px-4">Learner</th>
                      <th className="py-2.5 px-4">Source / Device</th>
                      <th className="py-2.5 px-4">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-xs">
                    {tapEvents.slice(0, 40).map((ev) => (
                      <tr key={ev.event_id} className="hover:bg-slate-50/70">
                        <td className="py-2.5 px-4 font-mono tabular-nums text-slate-600">
                          {ev.timestamp.slice(0, 16).replace('T', ' ')}
                        </td>
                        <td className="py-2.5 px-4 font-mono text-slate-900">{ev.identifier}</td>
                        <td className="py-2.5 px-4">
                          {ev.matched ? (
                            <span className="font-semibold text-slate-900">{ev.student_name}</span>
                          ) : (
                            <span className="text-amber-700">Unregistered UID</span>
                          )}
                        </td>
                        <td className="py-2.5 px-4 text-slate-600">
                          {ev.source} · <span className="font-mono">{ev.device_id}</span>
                        </td>
                        <td className="py-2.5 px-4 font-semibold uppercase text-[11px]">
                          {ev.matched ? (
                            <span className={ev.status_recorded === 'late' ? 'text-amber-700' : 'text-emerald-700'}>
                              {ev.status_recorded}
                            </span>
                          ) : (
                            <span className="text-slate-400">Ignored</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: VISITOR GATE LOG */}
      {activeTab === 'visitors' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <select
              value={visitorFilter}
              onChange={(e) => setVisitorFilter(e.target.value as 'all' | 'checked_in' | 'checked_out')}
              className="px-3 py-1.5 text-xs border border-slate-200 rounded-lg bg-white text-slate-700"
            >
              <option value="all">All Visitors</option>
              <option value="checked_in">Currently On Campus</option>
              <option value="checked_out">Signed Out</option>
            </select>
            {canOperate && (
              <button
                type="button"
                onClick={() => setShowVisitorForm((v) => !v)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800"
              >
                <Plus className="w-3.5 h-3.5" /> Sign In Visitor
              </button>
            )}
          </div>

          {showVisitorForm && canOperate && (
            <form onSubmit={handleCheckInVisitor} className="bg-white border border-slate-200 rounded-xl p-4 space-y-3 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <input
                  type="text"
                  value={vName}
                  onChange={(e) => setVName(e.target.value)}
                  required
                  placeholder="Visitor Full Name *"
                  className="px-3 py-2 border border-slate-200 rounded-lg"
                />
                <input
                  type="text"
                  value={vNrc}
                  onChange={(e) => setVNrc(e.target.value)}
                  required
                  placeholder="NRC / Passport No *"
                  className="px-3 py-2 border border-slate-200 rounded-lg font-mono"
                />
                <input
                  type="text"
                  value={vPhone}
                  onChange={(e) => setVPhone(e.target.value)}
                  required
                  placeholder="Phone Number *"
                  className="px-3 py-2 border border-slate-200 rounded-lg"
                />
                <select
                  value={vPurpose}
                  onChange={(e) => setVPurpose(e.target.value as VisitorLogRecord['purpose'])}
                  className="px-3 py-2 border border-slate-200 rounded-lg bg-white"
                >
                  <option value="Parent Consultation">Parent Consultation</option>
                  <option value="Fee Payment / Bursary">Fee Payment / Bursary</option>
                  <option value="Supplier / Delivery">Supplier / Delivery</option>
                  <option value="Ministry / Inspector">Ministry / Inspector</option>
                  <option value="Contractor">Contractor</option>
                  <option value="Other">Other</option>
                </select>
                <input
                  type="text"
                  value={vHost}
                  onChange={(e) => setVHost(e.target.value)}
                  placeholder="Meeting Whom (Host / Office)"
                  className="px-3 py-2 border border-slate-200 rounded-lg"
                />
                <input
                  type="text"
                  value={vVehicle}
                  onChange={(e) => setVVehicle(e.target.value)}
                  placeholder="Vehicle Reg (Optional)"
                  className="px-3 py-2 border border-slate-200 rounded-lg font-mono uppercase"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setShowVisitorForm(false)} className="px-3 py-1.5 border border-slate-200 rounded-lg">
                  Cancel
                </button>
                <button type="submit" className="px-4 py-1.5 rounded-lg bg-slate-900 text-white font-semibold">
                  Issue Badge &amp; Check In
                </button>
              </div>
            </form>
          )}

          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            {filteredVisitors.length === 0 ? (
              <div className="p-10 text-center space-y-2">
                <Users className="w-8 h-8 text-slate-300 mx-auto" />
                <p className="text-sm font-semibold text-slate-800">No visitor gate entries match this filter</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                      <th className="py-2.5 px-4">Badge / Time In</th>
                      <th className="py-2.5 px-4">Visitor</th>
                      <th className="py-2.5 px-4">Purpose &amp; Host</th>
                      <th className="py-2.5 px-4">Status / Time Out</th>
                      {canOperate && <th className="py-2.5 px-4 text-right">Action</th>}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-xs">
                    {filteredVisitors.map((v) => (
                      <tr key={v.visitor_id} className="hover:bg-slate-50/70">
                        <td className="py-3 px-4 font-mono tabular-nums whitespace-nowrap">
                          <div className="font-semibold text-slate-900">{v.badge_no}</div>
                          <div className="text-slate-500">{v.time_in.slice(0, 16).replace('T', ' ')}</div>
                        </td>
                        <td className="py-3 px-4">
                          <div className="font-semibold text-slate-900">{v.full_name}</div>
                          <div className="text-slate-500 font-mono">
                            NRC {v.nrc_or_id_no} · {v.phone}
                            {v.vehicle_reg ? ` · ${v.vehicle_reg}` : ''}
                          </div>
                        </td>
                        <td className="py-3 px-4 text-slate-700">
                          <div>{v.purpose}</div>
                          {v.host_person && <div className="text-slate-500">Host: {v.host_person}</div>}
                        </td>
                        <td className="py-3 px-4">
                          {v.status === 'checked_in' ? (
                            <span className="font-semibold text-emerald-700">On Campus</span>
                          ) : (
                            <span className="text-slate-500 font-mono tabular-nums">
                              Out {v.time_out?.slice(11, 16) || ''}
                            </span>
                          )}
                        </td>
                        {canOperate && (
                          <td className="py-3 px-4 text-right">
                            {v.status === 'checked_in' ? (
                              <button
                                type="button"
                                onClick={() => {
                                  dbStore.checkOutVisitor(v.visitor_id);
                                  flashNotice(`Signed out ${v.full_name} (${v.badge_no}).`);
                                }}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-slate-200 text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
                              >
                                <LogOut className="w-3 h-3" /> Sign Out
                              </button>
                            ) : (
                              <span className="text-slate-400">Closed</span>
                            )}
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: GUARDIAN PICKUP VERIFICATION */}
      {activeTab === 'pickup' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {canOperate && (
            <form onSubmit={handleRecordPickup} className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 space-y-4 h-fit text-xs">
              <div className="border-b border-slate-100 pb-3">
                <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                  <UserCheck className="w-4 h-4 text-slate-700" /> Verify &amp; Release Learner
                </h3>
              </div>

              <div>
                <label className="block font-medium text-slate-600 mb-1">Select Learner</label>
                <select
                  value={pStudentId}
                  onChange={(e) => setPStudentId(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white"
                >
                  {students.map((s) => (
                    <option key={s.student_id} value={s.student_id}>
                      {s.first_name} {s.last_name} ({s.admission_no})
                    </option>
                  ))}
                </select>
              </div>

              {selectedPickupStudent && (
                <div className="p-3 rounded-lg border border-slate-200 bg-slate-50 space-y-1.5">
                  <div className="font-semibold text-slate-800">Authorized Guardians on File</div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Primary:</span>
                    <span className="font-mono text-slate-900">
                      {selectedPickupStudent.parent_name || 'Not set'} · {selectedPickupStudent.parent_phone || '—'}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Co-Guardian:</span>
                    <span className="font-mono text-slate-900">
                      {selectedPickupStudent.co_guardian_name || 'None'} · {selectedPickupStudent.co_guardian_phone || '—'}
                    </span>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <input
                  type="text"
                  value={pName}
                  onChange={(e) => setPName(e.target.value)}
                  required
                  placeholder="Pickup Person Name *"
                  className="px-3 py-2 border border-slate-200 rounded-lg"
                />
                <input
                  type="text"
                  value={pPhone}
                  onChange={(e) => setPPhone(e.target.value)}
                  required
                  placeholder="Pickup Phone *"
                  className="px-3 py-2 border border-slate-200 rounded-lg font-mono"
                />
                <select
                  value={pRelation}
                  onChange={(e) => setPRelation(e.target.value as GuardianPickupLog['relationship'])}
                  className="px-2.5 py-2 border border-slate-200 rounded-lg bg-white"
                >
                  <option value="Primary Parent / Guardian">Primary Parent / Guardian</option>
                  <option value="Co-Guardian">Co-Guardian</option>
                  <option value="Authorized Escort">Authorized Escort</option>
                  <option value="School Bus">School Bus</option>
                </select>
                <select
                  value={pMethod}
                  onChange={(e) => setPMethod(e.target.value as GuardianPickupLog['verification_method'])}
                  className="px-2.5 py-2 border border-slate-200 rounded-lg bg-white"
                >
                  <option value="Guardian Registry Match">Guardian Registry Match</option>
                  <option value="NRC & Phone Verified">NRC &amp; Phone Verified</option>
                  <option value="Passcode / QR Match">Passcode / QR Match</option>
                  <option value="Admin Override">Admin Override</option>
                </select>
              </div>
              <input
                type="text"
                value={pNotes}
                onChange={(e) => setPNotes(e.target.value)}
                placeholder="Notes (e.g. Early medical dismissal)"
                className="w-full px-3 py-2 border border-slate-200 rounded-lg"
              />
              <button
                type="submit"
                className="w-full py-2 rounded-lg bg-slate-900 text-white font-semibold hover:bg-slate-800"
              >
                Confirm Verified Pickup
              </button>
            </form>
          )}

          <div className={`${canOperate ? 'lg:col-span-7' : 'lg:col-span-12'} bg-white border border-slate-200 rounded-xl overflow-hidden`}>
            <div className="px-4 py-3 border-b border-slate-200 bg-slate-50 text-xs font-bold text-slate-800">
              Dismissal &amp; Guardian Release Register
            </div>
            {pickups.length === 0 ? (
              <div className="p-10 text-center text-xs text-slate-500">No guardian pickups logged yet.</div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                      <th className="py-2.5 px-4">Timestamp</th>
                      <th className="py-2.5 px-4">Learner</th>
                      <th className="py-2.5 px-4">Picked Up By</th>
                      <th className="py-2.5 px-4">Verification</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-xs">
                    {pickups.map((pk) => (
                      <tr key={pk.pickup_id} className="hover:bg-slate-50/70">
                        <td className="py-2.5 px-4 font-mono tabular-nums text-slate-600">
                          {pk.picked_up_at.slice(0, 16).replace('T', ' ')}
                        </td>
                        <td className="py-2.5 px-4">
                          <div className="font-semibold text-slate-900">{pk.student_name}</div>
                          <div className="text-slate-500 font-mono">{pk.admission_no}</div>
                        </td>
                        <td className="py-2.5 px-4">
                          <div className="font-medium text-slate-900">{pk.pickup_person_name}</div>
                          <div className="text-slate-500 font-mono">{pk.relationship} · {pk.pickup_person_phone}</div>
                        </td>
                        <td className="py-2.5 px-4">
                          <span className={`font-semibold ${pk.authorized_match ? 'text-emerald-700' : 'text-amber-700'}`}>
                            {pk.verification_method}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      <QrScannerModal
        isOpen={showQrModal}
        title="Scan Learner Gate Pass QR"
        placeholder="RYN-STU:ADM-2026-001 or RFID UID"
        onClose={() => setShowQrModal(false)}
        onDetected={(code) => {
          void processTapIdentifier(code, 'QR Gate Pass');
        }}
      />
    </div>
  );
};
