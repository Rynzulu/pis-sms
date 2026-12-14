import React, { useMemo, useState } from 'react';
import {
  Building2,
  Check,
  Edit3,
  Mail,
  Phone,
  Plus,
  Search,
  Trash2,
  UserMinus,
  UserPlus,
  X,
} from 'lucide-react';
import { dbStore } from '../../services/dbStore';
import {
  HrEmployee,
  HrEmploymentType,
  HrExitReason,
  HrModuleKey,
  HrStaffCategory,
  SectionDivision,
  UserRole,
} from '../../types';

interface HrDirectoryAndDeptsPanelProps {
  activeModule: Extract<HrModuleKey, 'hr_registration' | 'hr_profiles' | 'hr_departments'>;
  currentUserId?: number;
  selfServiceOnly?: boolean;
  onDataChanged: () => void;
  onNavigateModule: (mod: HrModuleKey) => void;
}

const EXIT_REASONS: HrExitReason[] = ['Resigned', 'Retired', 'Contract Ended', 'Transferred', 'Terminated'];

export const HrDirectoryAndDeptsPanel: React.FC<HrDirectoryAndDeptsPanelProps> = ({
  activeModule,
  currentUserId,
  selfServiceOnly = false,
  onDataChanged,
  onNavigateModule,
}) => {
  const [notice, setNotice] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);
  const employees = dbStore.getHrEmployees(false);
  const departments = dbStore.getHrDepartments();
  const subjects = dbStore.getSubjects();

  // ---------------- Registration State ----------------
  const [regForm, setRegForm] = useState({
    first_name: '',
    last_name: '',
    staff_category: 'Teaching' as HrStaffCategory,
    role_title: 'Subject Teacher',
    department_id: departments[0]?.department_id || '',
    employment_type: 'Full-Time' as HrEmploymentType,
    section_division: 'SECONDARY' as SectionDivision | 'ALL',
    primary_subject: subjects[0]?.name || 'MATHEMATICS',
    qualification: 'B.Ed / Degree in Education',
    gender: 'Female' as 'Male' | 'Female' | 'Other',
    dob: '',
    nrc_number: '',
    tpin_number: '',
    napsa_number: '',
    nhima_number: '',
    phone: '',
    email: '',
    address: '',
    emergency_contact_name: '',
    emergency_contact_phone: '',
    hire_date: new Date().toISOString().split('T')[0],
    bank_name: '',
    account_or_mobile: '',
    create_portal_login: true,
    portal_username: '',
    portal_role: 'teacher' as UserRole,
    setup_payroll: true,
    basic_salary: '6800',
    housing_allowance: '1400',
    transport_allowance: '700',
    responsibility_allowance: '0',
  });

  // ---------------- Profiles State ----------------
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'all' | HrStaffCategory>('all');
  const [deptFilter, setDeptFilter] = useState<string>('all');
  const [selectedEmployeeId, setSelectedEmployeeId] = useState<string | null>(
    selfServiceOnly
      ? employees.find((e) => Number(e.user_id) === Number(currentUserId))?.employee_id || employees[0]?.employee_id || null
      : employees[0]?.employee_id || null
  );
  const [editingEmployee, setEditingEmployee] = useState<HrEmployee | null>(null);
  const [offboardingEmployee, setOffboardingEmployee] = useState<HrEmployee | null>(null);
  const [offboardForm, setOffboardForm] = useState<{
    exit_date: string;
    exit_reason: HrExitReason;
    clearance_status: 'Cleared' | 'Pending Handover';
    exit_notes: string;
  }>({
    exit_date: new Date().toISOString().split('T')[0],
    exit_reason: 'Resigned',
    clearance_status: 'Cleared',
    exit_notes: '',
  });

  // ---------------- Departments State ----------------
  const [showDeptForm, setShowDeptForm] = useState(false);
  const [editingDeptId, setEditingDeptId] = useState<string | null>(null);
  const [confirmDeleteDeptId, setConfirmDeleteDeptId] = useState<string | null>(null);
  const [deptForm, setDeptForm] = useState({
    name: '',
    code: '',
    category: 'Academic' as 'Academic' | 'Administrative' | 'Support',
    head_employee_id: '',
    office_location: '',
    budget_code: '',
    description: '',
  });
  const [assignTargetDeptId, setAssignTargetDeptId] = useState<string>(departments[0]?.department_id || '');
  const [assignEmployeeId, setAssignEmployeeId] = useState<string>('');

  const scopedEmployees = useMemo(() => {
    if (selfServiceOnly && currentUserId) {
      return employees.filter((e) => Number(e.user_id) === Number(currentUserId));
    }
    return employees.filter((e) => {
      if (categoryFilter !== 'all' && e.staff_category !== categoryFilter) return false;
      if (deptFilter !== 'all' && e.department_id !== deptFilter) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const text = `${e.first_name} ${e.last_name} ${e.employee_code} ${e.role_title} ${e.department_name || ''} ${e.nrc_number || ''} ${e.email}`.toLowerCase();
        if (!text.includes(q)) return false;
      }
      return true;
    });
  }, [employees, selfServiceOnly, currentUserId, categoryFilter, deptFilter, searchQuery]);

  const selectedEmployee =
    scopedEmployees.find((e) => e.employee_id === selectedEmployeeId) || scopedEmployees[0] || null;

  const handleRegisterSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!regForm.first_name.trim() || !regForm.last_name.trim() || !regForm.phone.trim()) {
      setNotice({ tone: 'error', text: 'First name, last name, and contact phone number are required.' });
      return;
    }
    const created = dbStore.registerHrEmployee({
      first_name: regForm.first_name,
      last_name: regForm.last_name,
      staff_category: regForm.staff_category,
      role_title: regForm.role_title,
      department_id: regForm.department_id || undefined,
      employment_type: regForm.employment_type,
      section_division: regForm.staff_category === 'Teaching' ? regForm.section_division : undefined,
      primary_subject: regForm.staff_category === 'Teaching' ? regForm.primary_subject : undefined,
      qualification: regForm.qualification,
      gender: regForm.gender,
      dob: regForm.dob || undefined,
      nrc_number: regForm.nrc_number,
      tpin_number: regForm.tpin_number,
      napsa_number: regForm.napsa_number,
      nhima_number: regForm.nhima_number,
      phone: regForm.phone,
      email:
        regForm.email.trim() ||
        `${regForm.first_name.trim().toLowerCase()}.${regForm.last_name.trim().toLowerCase()}@ryn.edu`,
      address: regForm.address,
      emergency_contact_name: regForm.emergency_contact_name,
      emergency_contact_phone: regForm.emergency_contact_phone,
      hire_date: regForm.hire_date,
      bank_name: regForm.bank_name,
      account_or_mobile: regForm.account_or_mobile,
      create_portal_login: regForm.create_portal_login,
      portal_username: regForm.portal_username,
      portal_role: regForm.staff_category === 'Teaching' ? 'teacher' : regForm.portal_role,
      setup_payroll: regForm.setup_payroll,
      basic_salary: Number(regForm.basic_salary) || 0,
      housing_allowance: Number(regForm.housing_allowance) || 0,
      transport_allowance: Number(regForm.transport_allowance) || 0,
      responsibility_allowance: Number(regForm.responsibility_allowance) || 0,
    });

    setSelectedEmployeeId(created.employee_id);
    onDataChanged();
    setNotice({
      tone: 'success',
      text: `Registered ${created.first_name} ${created.last_name} (${created.employee_code}) into HR directory${regForm.setup_payroll ? ' and payroll' : ''}.`,
    });
    setRegForm((prev) => ({
      ...prev,
      first_name: '',
      last_name: '',
      nrc_number: '',
      tpin_number: '',
      napsa_number: '',
      nhima_number: '',
      phone: '',
      email: '',
      address: '',
      emergency_contact_name: '',
      emergency_contact_phone: '',
      bank_name: '',
      account_or_mobile: '',
      portal_username: '',
    }));
  };

  const handleSaveEmployeeEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingEmployee) return;
    dbStore.updateHrEmployee(editingEmployee.employee_id, editingEmployee);
    setEditingEmployee(null);
    onDataChanged();
    setNotice({ tone: 'success', text: `Updated profile for ${editingEmployee.first_name} ${editingEmployee.last_name}.` });
  };

  const handleConfirmOffboard = (e: React.FormEvent) => {
    e.preventDefault();
    if (!offboardingEmployee) return;
    dbStore.offboardHrEmployee(offboardingEmployee.employee_id, offboardForm);
    setOffboardingEmployee(null);
    setSelectedEmployeeId(null);
    onDataChanged();
    setNotice({
      tone: 'success',
      text: `Moved ${offboardingEmployee.first_name} ${offboardingEmployee.last_name} to Former Employees archive.`,
    });
  };

  const handleSaveDepartment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!deptForm.name.trim() || !deptForm.code.trim()) {
      setNotice({ tone: 'error', text: 'Department name and code are required.' });
      return;
    }
    const hod = employees.find((emp) => emp.employee_id === deptForm.head_employee_id);
    const payload = {
      name: deptForm.name.trim(),
      code: deptForm.code.trim().toUpperCase(),
      category: deptForm.category,
      head_employee_id: hod?.employee_id || undefined,
      head_name: hod ? `${hod.first_name} ${hod.last_name}` : undefined,
      office_location: deptForm.office_location.trim(),
      budget_code: deptForm.budget_code.trim(),
      description: deptForm.description.trim(),
    };
    if (editingDeptId) {
      dbStore.updateHrDepartment(editingDeptId, payload);
      setNotice({ tone: 'success', text: `Department "${payload.name}" updated.` });
    } else {
      dbStore.addHrDepartment(payload);
      setNotice({ tone: 'success', text: `Department "${payload.name}" created.` });
    }
    setShowDeptForm(false);
    setEditingDeptId(null);
    setDeptForm({
      name: '',
      code: '',
      category: 'Academic',
      head_employee_id: '',
      office_location: '',
      budget_code: '',
      description: '',
    });
    onDataChanged();
  };

  const handleAssignStaffToDept = () => {
    if (!assignEmployeeId || !assignTargetDeptId) return;
    const dept = departments.find((d) => d.department_id === assignTargetDeptId);
    const emp = employees.find((e) => e.employee_id === assignEmployeeId);
    if (!dept || !emp) return;
    dbStore.updateHrEmployee(emp.employee_id, {
      department_id: dept.department_id,
      department_name: dept.name,
    });
    setAssignEmployeeId('');
    onDataChanged();
    setNotice({
      tone: 'success',
      text: `Assigned ${emp.first_name} ${emp.last_name} to ${dept.name}.`,
    });
  };

  return (
    <div className="space-y-5">
      {notice && (
        <div
          className={`flex items-center justify-between gap-3 rounded-lg border px-4 py-3 text-sm ${
            notice.tone === 'success'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
              : 'border-rose-200 bg-rose-50 text-rose-900'
          }`}
        >
          <span>{notice.text}</span>
          <button
            type="button"
            onClick={() => setNotice(null)}
            className="text-xs font-semibold underline shrink-0"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* =================================================================== */}
      {/* 1. EMPLOYEE REGISTRATION                                            */}
      {/* =================================================================== */}
      {activeModule === 'hr_registration' && !selfServiceOnly && (
        <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
          <form
            onSubmit={handleRegisterSubmit}
            className="xl:col-span-2 bg-white border border-slate-200 rounded-xl shadow-xs p-5 space-y-5"
          >
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
              <div>
                <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                  <UserPlus className="w-4 h-4 text-blue-600" />
                  Register New Employee (Teaching, Administrative or Support)
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Onboard staff with Zambian statutory records (NRC, TPIN, NAPSA, NHIMA), department placement, and optional portal & payroll setup.
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigateModule('hr_profiles')}
                className="px-3 py-1.5 text-xs font-semibold border border-slate-300 rounded-lg text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
              >
                View Directory ({employees.length})
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">First Name *</label>
                <input
                  type="text"
                  required
                  value={regForm.first_name}
                  onChange={(e) => setRegForm({ ...regForm, first_name: e.target.value })}
                  placeholder="e.g. Chanda"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white text-slate-900"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Last Name *</label>
                <input
                  type="text"
                  required
                  value={regForm.last_name}
                  onChange={(e) => setRegForm({ ...regForm, last_name: e.target.value })}
                  placeholder="e.g. Mulenga"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white text-slate-900"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Staff Category *</label>
                <select
                  value={regForm.staff_category}
                  onChange={(e) => {
                    const cat = e.target.value as HrStaffCategory;
                    setRegForm({
                      ...regForm,
                      staff_category: cat,
                      role_title:
                        cat === 'Teaching'
                          ? 'Subject Teacher'
                          : cat === 'Administrative'
                          ? 'Accounts / Registry Officer'
                          : 'Operations Support Staff',
                      portal_role: cat === 'Teaching' ? 'teacher' : 'admin',
                    });
                  }}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white text-slate-900"
                >
                  <option value="Teaching">Teaching Faculty</option>
                  <option value="Administrative">Administrative / Bursary</option>
                  <option value="Support">Support & Operations</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Role / Job Title *</label>
                <input
                  type="text"
                  required
                  value={regForm.role_title}
                  onChange={(e) => setRegForm({ ...regForm, role_title: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white text-slate-900"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Department</label>
                <select
                  value={regForm.department_id}
                  onChange={(e) => setRegForm({ ...regForm, department_id: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white text-slate-900"
                >
                  <option value="">Unassigned</option>
                  {departments.map((d) => (
                    <option key={d.department_id} value={d.department_id}>
                      {d.name} ({d.code})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Contract Type</label>
                <select
                  value={regForm.employment_type}
                  onChange={(e) => setRegForm({ ...regForm, employment_type: e.target.value as HrEmploymentType })}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white text-slate-900"
                >
                  <option value="Full-Time">Full-Time Permanent</option>
                  <option value="Part-Time">Part-Time</option>
                  <option value="Contract">Fixed-Term Contract</option>
                  <option value="Probation">Probation</option>
                </select>
              </div>

              {regForm.staff_category === 'Teaching' && (
                <>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">School Division</label>
                    <select
                      value={regForm.section_division}
                      onChange={(e) =>
                        setRegForm({ ...regForm, section_division: e.target.value as SectionDivision | 'ALL' })
                      }
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white text-slate-900"
                    >
                      <option value="ECE">ECE (Nursery / Reception)</option>
                      <option value="PRIMARY">Primary (Grades 1-7)</option>
                      <option value="SECONDARY">Secondary (Grades 8-12)</option>
                      <option value="ALL">All School Divisions</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Primary Subject</label>
                    <input
                      type="text"
                      value={regForm.primary_subject}
                      onChange={(e) => setRegForm({ ...regForm, primary_subject: e.target.value })}
                      placeholder="e.g. MATHEMATICS"
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white text-slate-900"
                    />
                  </div>
                </>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Academic Qualification</label>
                <input
                  type="text"
                  value={regForm.qualification}
                  onChange={(e) => setRegForm({ ...regForm, qualification: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white text-slate-900"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Phone Number *</label>
                <input
                  type="tel"
                  required
                  value={regForm.phone}
                  onChange={(e) => setRegForm({ ...regForm, phone: e.target.value })}
                  placeholder="+260 97 ..."
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white text-slate-900"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Work Email</label>
                <input
                  type="email"
                  value={regForm.email}
                  onChange={(e) => setRegForm({ ...regForm, email: e.target.value })}
                  placeholder="name@school.edu.zm"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white text-slate-900"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Date Hired</label>
                <input
                  type="date"
                  value={regForm.hire_date}
                  onChange={(e) => setRegForm({ ...regForm, hire_date: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white text-slate-900 font-mono"
                />
              </div>
            </div>

            <div className="border-t border-slate-100 pt-4">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-3">
                Statutory Identifiers, Banking & Emergency Contact
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <input
                  type="text"
                  value={regForm.nrc_number}
                  onChange={(e) => setRegForm({ ...regForm, nrc_number: e.target.value })}
                  placeholder="NRC No. (e.g. 245112/10/1)"
                  className="px-3 py-2 text-xs border border-slate-300 rounded-lg font-mono"
                />
                <input
                  type="text"
                  value={regForm.tpin_number}
                  onChange={(e) => setRegForm({ ...regForm, tpin_number: e.target.value })}
                  placeholder="ZRA TPIN"
                  className="px-3 py-2 text-xs border border-slate-300 rounded-lg font-mono"
                />
                <input
                  type="text"
                  value={regForm.napsa_number}
                  onChange={(e) => setRegForm({ ...regForm, napsa_number: e.target.value })}
                  placeholder="NAPSA SSN"
                  className="px-3 py-2 text-xs border border-slate-300 rounded-lg font-mono"
                />
                <input
                  type="text"
                  value={regForm.nhima_number}
                  onChange={(e) => setRegForm({ ...regForm, nhima_number: e.target.value })}
                  placeholder="NHIMA ID"
                  className="px-3 py-2 text-xs border border-slate-300 rounded-lg font-mono"
                />
                <input
                  type="text"
                  value={regForm.bank_name}
                  onChange={(e) => setRegForm({ ...regForm, bank_name: e.target.value })}
                  placeholder="Bank Name (Zanaco / FNB / Absa)"
                  className="px-3 py-2 text-xs border border-slate-300 rounded-lg"
                />
                <input
                  type="text"
                  value={regForm.account_or_mobile}
                  onChange={(e) => setRegForm({ ...regForm, account_or_mobile: e.target.value })}
                  placeholder="Bank Acc / Mobile Money No."
                  className="px-3 py-2 text-xs border border-slate-300 rounded-lg font-mono"
                />
                <input
                  type="text"
                  value={regForm.emergency_contact_name}
                  onChange={(e) => setRegForm({ ...regForm, emergency_contact_name: e.target.value })}
                  placeholder="Next of Kin Name"
                  className="px-3 py-2 text-xs border border-slate-300 rounded-lg"
                />
                <input
                  type="tel"
                  value={regForm.emergency_contact_phone}
                  onChange={(e) => setRegForm({ ...regForm, emergency_contact_phone: e.target.value })}
                  placeholder="Next of Kin Phone"
                  className="px-3 py-2 text-xs border border-slate-300 rounded-lg font-mono"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 border-t border-slate-100 pt-4">
              <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3.5 space-y-2.5">
                <label className="flex items-center gap-2 text-xs font-semibold text-slate-800 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={regForm.create_portal_login}
                    onChange={(e) => setRegForm({ ...regForm, create_portal_login: e.target.checked })}
                  />
                  Provision Portal Login Account (default password: password123)
                </label>
                {regForm.create_portal_login && (
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      value={regForm.portal_username}
                      onChange={(e) => setRegForm({ ...regForm, portal_username: e.target.value })}
                      placeholder="Username (auto if blank)"
                      className="px-2.5 py-1.5 text-xs border border-slate-300 rounded bg-white font-mono"
                    />
                    <select
                      value={regForm.staff_category === 'Teaching' ? 'teacher' : regForm.portal_role}
                      onChange={(e) => setRegForm({ ...regForm, portal_role: e.target.value as UserRole })}
                      disabled={regForm.staff_category === 'Teaching'}
                      className="px-2.5 py-1.5 text-xs border border-slate-300 rounded bg-white"
                    >
                      <option value="teacher">Teacher Role</option>
                      <option value="senior_teacher">Senior Teacher</option>
                      <option value="deputy_headteacher">Deputy Headteacher</option>
                      <option value="admin">Admin / Bursar</option>
                    </select>
                  </div>
                )}
              </div>

              <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3.5 space-y-2.5">
                <label className="flex items-center gap-2 text-xs font-semibold text-slate-800 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={regForm.setup_payroll}
                    onChange={(e) => setRegForm({ ...regForm, setup_payroll: e.target.checked })}
                  />
                  Initialize ZMW Payroll Profile (auto-calculates 5% NAPSA & 1% NHIMA)
                </label>
                {regForm.setup_payroll && (
                  <div className="grid grid-cols-3 gap-2">
                    <div>
                      <span className="block text-[10px] text-slate-500">Basic (K)</span>
                      <input
                        type="number"
                        min={0}
                        value={regForm.basic_salary}
                        onChange={(e) => setRegForm({ ...regForm, basic_salary: e.target.value })}
                        className="w-full px-2 py-1 text-xs border border-slate-300 rounded bg-white tabular-nums"
                      />
                    </div>
                    <div>
                      <span className="block text-[10px] text-slate-500">Housing (K)</span>
                      <input
                        type="number"
                        min={0}
                        value={regForm.housing_allowance}
                        onChange={(e) => setRegForm({ ...regForm, housing_allowance: e.target.value })}
                        className="w-full px-2 py-1 text-xs border border-slate-300 rounded bg-white tabular-nums"
                      />
                    </div>
                    <div>
                      <span className="block text-[10px] text-slate-500">Transport (K)</span>
                      <input
                        type="number"
                        min={0}
                        value={regForm.transport_allowance}
                        onChange={(e) => setRegForm({ ...regForm, transport_allowance: e.target.value })}
                        className="w-full px-2 py-1 text-xs border border-slate-300 rounded bg-white tabular-nums"
                      />
                    </div>
                  </div>
                )}
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="submit"
                className="inline-flex items-center gap-2 px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold rounded-lg shadow-xs whitespace-nowrap shrink-0"
              >
                <Check className="w-4 h-4" />
                Register Employee
              </button>
            </div>
          </form>

          {/* Recently Registered Staff Summary */}
          <div className="bg-white border border-slate-200 rounded-xl shadow-xs p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h4 className="text-sm font-bold text-slate-900">Active Workforce Summary</h4>
              <span className="text-xs font-mono font-semibold text-slate-600 tabular-nums">
                {employees.length} Active
              </span>
            </div>
            <div className="grid grid-cols-3 gap-2 text-center">
              {(['Teaching', 'Administrative', 'Support'] as HrStaffCategory[]).map((cat) => (
                <div key={cat} className="rounded-lg border border-slate-200 bg-slate-50 p-2.5">
                  <p className="text-lg font-bold text-slate-900 tabular-nums">
                    {employees.filter((e) => e.staff_category === cat).length}
                  </p>
                  <p className="text-[11px] font-medium text-slate-600">{cat}</p>
                </div>
              ))}
            </div>
            <div className="space-y-2 max-h-96 overflow-y-auto pr-1">
              {employees.slice(0, 8).map((emp) => (
                <div
                  key={emp.employee_id}
                  onClick={() => {
                    setSelectedEmployeeId(emp.employee_id);
                    onNavigateModule('hr_profiles');
                  }}
                  className="p-2.5 rounded-lg border border-slate-200 hover:border-blue-300 hover:bg-blue-50/40 cursor-pointer transition-colors"
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-bold text-slate-900 truncate">
                      {emp.first_name} {emp.last_name}
                    </p>
                    <span className="text-[10px] font-mono font-semibold text-slate-500 shrink-0">
                      {emp.employee_code}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-600 truncate">
                    {emp.role_title} · {emp.department_name || 'Unassigned Dept'}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* 2. EMPLOYEE PROFILES                                                */}
      {/* =================================================================== */}
      {activeModule === 'hr_profiles' && (
        <div className="space-y-4">
          {!selfServiceOnly && (
            <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2.5 flex-1 min-w-[260px]">
                <div className="relative flex-1 min-w-[200px] max-w-sm">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search name, code, NRC, role..."
                    className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                  />
                </div>
                <select
                  value={categoryFilter}
                  onChange={(e) => setCategoryFilter(e.target.value as 'all' | HrStaffCategory)}
                  className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                >
                  <option value="all">All Categories</option>
                  <option value="Teaching">Teaching</option>
                  <option value="Administrative">Administrative</option>
                  <option value="Support">Support</option>
                </select>
                <select
                  value={deptFilter}
                  onChange={(e) => setDeptFilter(e.target.value)}
                  className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                >
                  <option value="all">All Departments</option>
                  {departments.map((d) => (
                    <option key={d.department_id} value={d.department_id}>
                      {d.name}
                    </option>
                  ))}
                </select>
              </div>
              <button
                type="button"
                onClick={() => onNavigateModule('hr_registration')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-lg whitespace-nowrap shrink-0"
              >
                <UserPlus className="w-3.5 h-3.5" />
                Add Employee
              </button>
            </div>
          )}

          <div className={`grid grid-cols-1 ${selfServiceOnly ? '' : 'lg:grid-cols-12'} gap-5`}>
            {!selfServiceOnly && (
              <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl overflow-hidden">
                <div className="px-4 py-3 border-b border-slate-100 bg-slate-50 flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-600">
                    Staff Directory ({scopedEmployees.length})
                  </span>
                </div>
                <div className="divide-y divide-slate-100 max-h-[540px] overflow-y-auto">
                  {scopedEmployees.length === 0 ? (
                    <div className="p-8 text-center text-sm text-slate-500">No employees match the filter.</div>
                  ) : (
                    scopedEmployees.map((emp) => {
                      const active = selectedEmployee?.employee_id === emp.employee_id;
                      return (
                        <button
                          key={emp.employee_id}
                          type="button"
                          onClick={() => setSelectedEmployeeId(emp.employee_id)}
                          className={`w-full text-left px-4 py-3 transition-colors flex items-start justify-between gap-3 ${
                            active ? 'bg-blue-50/70' : 'hover:bg-slate-50'
                          }`}
                        >
                          <div className="min-w-0">
                            <p className="text-sm font-bold text-slate-900 truncate">
                              {emp.first_name} {emp.last_name}
                            </p>
                            <p className="text-xs text-slate-600 truncate">
                              {emp.role_title} · {emp.department_name || 'No Department'}
                            </p>
                            <div className="flex items-center gap-2 mt-1 text-[11px] text-slate-500 font-mono">
                              <span>{emp.employee_code}</span>
                              <span>·</span>
                              <span>{emp.staff_category}</span>
                            </div>
                          </div>
                          <span className="px-2 py-0.5 text-[11px] font-medium border border-slate-200 rounded bg-white text-slate-700 shrink-0">
                            {emp.employment_type}
                          </span>
                        </button>
                      );
                    })
                  )}
                </div>
              </div>
            )}

            <div className={selfServiceOnly ? '' : 'lg:col-span-7'}>
              {selectedEmployee ? (
                <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-5">
                  <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-4">
                    <div>
                      <div className="flex items-center gap-2.5 flex-wrap">
                        <h3 className="text-lg font-bold text-slate-900">
                          {selectedEmployee.first_name} {selectedEmployee.last_name}
                        </h3>
                        <span className="px-2 py-0.5 text-xs font-mono font-semibold border border-slate-200 bg-slate-50 text-slate-700 rounded">
                          {selectedEmployee.employee_code}
                        </span>
                        <span className="px-2 py-0.5 text-xs font-semibold border border-emerald-200 bg-emerald-50 text-emerald-800 rounded">
                          Active · {selectedEmployee.employment_type}
                        </span>
                      </div>
                      <p className="text-sm text-slate-600 mt-1">
                        {selectedEmployee.role_title} · {selectedEmployee.department_name || 'Unassigned Department'}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => setEditingEmployee({ ...selectedEmployee })}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold border border-slate-300 rounded-lg text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        Edit Profile
                      </button>
                      {!selfServiceOnly && (
                        <button
                          type="button"
                          onClick={() => {
                            setOffboardingEmployee(selectedEmployee);
                            setOffboardForm({
                              exit_date: new Date().toISOString().split('T')[0],
                              exit_reason: 'Resigned',
                              clearance_status: 'Cleared',
                              exit_notes: '',
                            });
                          }}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold border border-rose-200 bg-rose-50 text-rose-700 rounded-lg hover:bg-rose-100 whitespace-nowrap shrink-0"
                        >
                          <UserMinus className="w-3.5 h-3.5" />
                          Offboard Staff
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                    <div className="rounded-lg border border-slate-200 bg-slate-50/50 p-3.5 space-y-2">
                      <p className="text-xs font-bold uppercase tracking-wider text-slate-500">Employment & Contact</p>
                      <div className="space-y-1.5 text-xs text-slate-700">
                        <p className="flex items-center gap-2">
                          <Phone className="w-3.5 h-3.5 text-slate-400" />
                          <span className="font-mono">{selectedEmployee.phone || 'Not recorded'}</span>
                        </p>
                        <p className="flex items-center gap-2">
                          <Mail className="w-3.5 h-3.5 text-slate-400" />
                          <span>{selectedEmployee.email || 'Not recorded'}</span>
                        </p>
                        <p>
                          <span className="text-slate-500">Hire Date:</span>{' '}
                          <span className="font-mono font-semibold">{selectedEmployee.hire_date}</span>
                        </p>
                        <p>
                          <span className="text-slate-500">Qualification:</span>{' '}
                          <span className="font-medium">{selectedEmployee.qualification || '—'}</span>
                        </p>
                        {selectedEmployee.staff_category === 'Teaching' && (
                          <p>
                            <span className="text-slate-500">Division / Subject:</span>{' '}
                            <span className="font-medium">
                              {selectedEmployee.section_division || 'ALL'} · {selectedEmployee.primary_subject || 'General'}
                            </span>
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="rounded-lg border border-slate-200 bg-slate-50/50 p-3.5 space-y-2">
                      <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                        Statutory & Banking Records
                      </p>
                      <div className="grid grid-cols-2 gap-y-1.5 text-xs text-slate-700">
                        <span className="text-slate-500">NRC No.:</span>
                        <span className="font-mono font-medium">{selectedEmployee.nrc_number || '—'}</span>
                        <span className="text-slate-500">ZRA TPIN:</span>
                        <span className="font-mono font-medium">{selectedEmployee.tpin_number || '—'}</span>
                        <span className="text-slate-500">NAPSA SSN:</span>
                        <span className="font-mono font-medium">{selectedEmployee.napsa_number || '—'}</span>
                        <span className="text-slate-500">NHIMA ID:</span>
                        <span className="font-mono font-medium">{selectedEmployee.nhima_number || '—'}</span>
                        <span className="text-slate-500">Bank / Mobile:</span>
                        <span className="font-mono font-medium">
                          {selectedEmployee.bank_name ? `${selectedEmployee.bank_name} · ` : ''}
                          {selectedEmployee.account_or_mobile || '—'}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="rounded-lg border border-slate-200 p-3.5 flex flex-wrap items-center justify-between gap-3 text-xs">
                    <div>
                      <span className="font-semibold text-slate-500">Residential Address:</span>{' '}
                      <span className="text-slate-800">{selectedEmployee.address || 'Not recorded'}</span>
                    </div>
                    <div>
                      <span className="font-semibold text-slate-500">Emergency Next of Kin:</span>{' '}
                      <span className="text-slate-800">
                        {selectedEmployee.emergency_contact_name || '—'}{' '}
                        {selectedEmployee.emergency_contact_phone ? `(${selectedEmployee.emergency_contact_phone})` : ''}
                      </span>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-sm text-slate-500">
                  Select an employee profile to inspect full employment records.
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* 3. EMPLOYEE DEPARTMENTS                                             */}
      {/* =================================================================== */}
      {activeModule === 'hr_departments' && !selfServiceOnly && (
        <div className="space-y-5">
          <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <Building2 className="w-4 h-4 text-blue-600" />
                Departments & Organizational Units ({departments.length})
              </h3>
              <p className="text-xs text-slate-500">
                Organize academic, administrative, and support staff by department and assign Heads of Department (HOD).
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setEditingDeptId(null);
                setDeptForm({
                  name: '',
                  code: '',
                  category: 'Academic',
                  head_employee_id: '',
                  office_location: '',
                  budget_code: '',
                  description: '',
                });
                setShowDeptForm(true);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-lg whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              New Department
            </button>
          </div>

          {/* Quick Staff-to-Department Assignment Bar */}
          <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap items-end gap-3">
            <div className="flex-1 min-w-[200px]">
              <label className="block text-xs font-semibold text-slate-700 mb-1">Assign / Transfer Staff Member</label>
              <select
                value={assignEmployeeId}
                onChange={(e) => setAssignEmployeeId(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
              >
                <option value="">Select employee...</option>
                {employees.map((e) => (
                  <option key={e.employee_id} value={e.employee_id}>
                    {e.first_name} {e.last_name} ({e.department_name || 'Unassigned'})
                  </option>
                ))}
              </select>
            </div>
            <div className="flex-1 min-w-[200px]">
              <label className="block text-xs font-semibold text-slate-700 mb-1">Target Department</label>
              <select
                value={assignTargetDeptId}
                onChange={(e) => setAssignTargetDeptId(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
              >
                {departments.map((d) => (
                  <option key={d.department_id} value={d.department_id}>
                    {d.name} ({d.code})
                  </option>
                ))}
              </select>
            </div>
            <button
              type="button"
              onClick={handleAssignStaffToDept}
              disabled={!assignEmployeeId || !assignTargetDeptId}
              className="px-4 py-2 bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white text-xs font-semibold rounded-lg whitespace-nowrap shrink-0"
            >
              Assign to Department
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {departments.map((dept) => {
              const members = employees.filter((e) => e.department_id === dept.department_id);
              const isConfirmDelete = confirmDeleteDeptId === dept.department_id;
              return (
                <div
                  key={dept.department_id}
                  className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col justify-between gap-3"
                >
                  <div className="space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="text-[11px] font-mono font-semibold text-slate-500">
                          {dept.code} · {dept.category}
                        </span>
                        <h4 className="text-sm font-bold text-slate-900 mt-0.5">{dept.name}</h4>
                      </div>
                      <span className="px-2 py-0.5 text-xs font-semibold border border-slate-200 bg-slate-50 text-slate-700 rounded tabular-nums shrink-0">
                        {members.length} Staff
                      </span>
                    </div>
                    {dept.description && <p className="text-xs text-slate-600">{dept.description}</p>}
                    <div className="text-xs text-slate-600 space-y-1 pt-1">
                      <p>
                        <span className="text-slate-400">HOD:</span>{' '}
                        <span className="font-semibold text-slate-800">{dept.head_name || 'Not assigned'}</span>
                      </p>
                      <p>
                        <span className="text-slate-400">Location:</span>{' '}
                        <span>{dept.office_location || 'Main Campus'}</span>
                      </p>
                    </div>
                    {members.length > 0 && (
                      <div className="pt-2 border-t border-slate-100 flex flex-wrap gap-1.5">
                        {members.slice(0, 5).map((m) => (
                          <span
                            key={m.employee_id}
                            className="px-2 py-0.5 text-[11px] bg-slate-100 text-slate-700 rounded"
                          >
                            {m.first_name} {m.last_name}
                          </span>
                        ))}
                        {members.length > 5 && (
                          <span className="px-2 py-0.5 text-[11px] bg-slate-100 text-slate-500 rounded tabular-nums">
                            +{members.length - 5} more
                          </span>
                        )}
                      </div>
                    )}
                  </div>

                  <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingDeptId(dept.department_id);
                        setDeptForm({
                          name: dept.name,
                          code: dept.code,
                          category: dept.category,
                          head_employee_id: dept.head_employee_id || '',
                          office_location: dept.office_location || '',
                          budget_code: dept.budget_code || '',
                          description: dept.description || '',
                        });
                        setShowDeptForm(true);
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium border border-slate-200 rounded hover:bg-slate-50 text-slate-700"
                    >
                      <Edit3 className="w-3 h-3" />
                      Edit
                    </button>
                    {isConfirmDelete ? (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            dbStore.deleteHrDepartment(dept.department_id);
                            setConfirmDeleteDeptId(null);
                            onDataChanged();
                            setNotice({ tone: 'success', text: `Deleted department "${dept.name}".` });
                          }}
                          className="px-2 py-1 text-xs font-semibold bg-rose-600 text-white rounded"
                        >
                          Confirm Delete
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteDeptId(null)}
                          className="px-2 py-1 text-xs font-medium border border-slate-200 rounded"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteDeptId(dept.department_id)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium border border-rose-200 text-rose-700 rounded hover:bg-rose-50"
                      >
                        <Trash2 className="w-3 h-3" />
                        Remove
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ---------------- Edit Employee Modal ---------------- */}
      {editingEmployee && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveEmployeeEdit}
            className="bg-white rounded-xl border border-slate-200 shadow-xl w-full max-w-2xl max-h-[90vh] overflow-y-auto p-5 space-y-4"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h4 className="text-base font-bold text-slate-900">
                Edit Employee Record · {editingEmployee.employee_code}
              </h4>
              <button
                type="button"
                onClick={() => setEditingEmployee(null)}
                className="p-1 text-slate-400 hover:text-slate-700"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              {!selfServiceOnly && (
                <>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">First Name</label>
                    <input
                      type="text"
                      required
                      value={editingEmployee.first_name}
                      onChange={(e) => setEditingEmployee({ ...editingEmployee, first_name: e.target.value })}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Last Name</label>
                    <input
                      type="text"
                      required
                      value={editingEmployee.last_name}
                      onChange={(e) => setEditingEmployee({ ...editingEmployee, last_name: e.target.value })}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Role / Title</label>
                    <input
                      type="text"
                      value={editingEmployee.role_title}
                      onChange={(e) => setEditingEmployee({ ...editingEmployee, role_title: e.target.value })}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Department</label>
                    <select
                      value={editingEmployee.department_id || ''}
                      onChange={(e) => setEditingEmployee({ ...editingEmployee, department_id: e.target.value })}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white"
                    >
                      <option value="">Unassigned</option>
                      {departments.map((d) => (
                        <option key={d.department_id} value={d.department_id}>
                          {d.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </>
              )}
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Phone</label>
                <input
                  type="tel"
                  value={editingEmployee.phone}
                  onChange={(e) => setEditingEmployee({ ...editingEmployee, phone: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Email</label>
                <input
                  type="email"
                  value={editingEmployee.email}
                  onChange={(e) => setEditingEmployee({ ...editingEmployee, email: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Address</label>
                <input
                  type="text"
                  value={editingEmployee.address || ''}
                  onChange={(e) => setEditingEmployee({ ...editingEmployee, address: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Emergency Contact Name</label>
                <input
                  type="text"
                  value={editingEmployee.emergency_contact_name || ''}
                  onChange={(e) =>
                    setEditingEmployee({ ...editingEmployee, emergency_contact_name: e.target.value })
                  }
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Emergency Contact Phone</label>
                <input
                  type="tel"
                  value={editingEmployee.emergency_contact_phone || ''}
                  onChange={(e) =>
                    setEditingEmployee({ ...editingEmployee, emergency_contact_phone: e.target.value })
                  }
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </div>
              {!selfServiceOnly && (
                <>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">NRC Number</label>
                    <input
                      type="text"
                      value={editingEmployee.nrc_number || ''}
                      onChange={(e) => setEditingEmployee({ ...editingEmployee, nrc_number: e.target.value })}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">TPIN</label>
                    <input
                      type="text"
                      value={editingEmployee.tpin_number || ''}
                      onChange={(e) => setEditingEmployee({ ...editingEmployee, tpin_number: e.target.value })}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">NAPSA SSN</label>
                    <input
                      type="text"
                      value={editingEmployee.napsa_number || ''}
                      onChange={(e) => setEditingEmployee({ ...editingEmployee, napsa_number: e.target.value })}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono"
                    />
                  </div>
                </>
              )}
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setEditingEmployee(null)}
                className="px-4 py-2 text-xs font-semibold border border-slate-300 rounded-lg"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 text-xs font-semibold bg-blue-600 text-white rounded-lg hover:bg-blue-700"
              >
                Save Changes
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ---------------- Offboard / Former Employee Modal ---------------- */}
      {offboardingEmployee && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <form
            onSubmit={handleConfirmOffboard}
            className="bg-white rounded-xl border border-slate-200 shadow-xl w-full max-w-md p-5 space-y-4"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h4 className="text-base font-bold text-slate-900">
                Offboard {offboardingEmployee.first_name} {offboardingEmployee.last_name}
              </h4>
              <button
                type="button"
                onClick={() => setOffboardingEmployee(null)}
                className="p-1 text-slate-400 hover:text-slate-700"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-slate-600">
              Historical attendance, leave, and payslip records are preserved in Former Employees. Teaching assignments
              remain archived and can be restored anytime if reinstated.
            </p>
            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Exit Date</label>
                <input
                  type="date"
                  required
                  value={offboardForm.exit_date}
                  onChange={(e) => setOffboardForm({ ...offboardForm, exit_date: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Separation Reason</label>
                <select
                  value={offboardForm.exit_reason}
                  onChange={(e) => setOffboardForm({ ...offboardForm, exit_reason: e.target.value as HrExitReason })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white"
                >
                  {EXIT_REASONS.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Handover Clearance Status</label>
                <select
                  value={offboardForm.clearance_status}
                  onChange={(e) =>
                    setOffboardForm({
                      ...offboardForm,
                      clearance_status: e.target.value as 'Cleared' | 'Pending Handover',
                    })
                  }
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white"
                >
                  <option value="Cleared">Cleared (All school property returned)</option>
                  <option value="Pending Handover">Pending Handover</option>
                </select>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Exit Notes</label>
                <textarea
                  rows={2}
                  value={offboardForm.exit_notes}
                  onChange={(e) => setOffboardForm({ ...offboardForm, exit_notes: e.target.value })}
                  placeholder="Optional handover or remarks..."
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setOffboardingEmployee(null)}
                className="px-4 py-2 text-xs font-semibold border border-slate-300 rounded-lg"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 text-xs font-semibold bg-rose-600 text-white rounded-lg hover:bg-rose-700"
              >
                Move to Former Employees
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ---------------- Create / Edit Department Modal ---------------- */}
      {showDeptForm && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveDepartment}
            className="bg-white rounded-xl border border-slate-200 shadow-xl w-full max-w-lg p-5 space-y-4"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h4 className="text-base font-bold text-slate-900">
                {editingDeptId ? 'Edit Department' : 'Create Department'}
              </h4>
              <button
                type="button"
                onClick={() => setShowDeptForm(false)}
                className="p-1 text-slate-400 hover:text-slate-700"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Department Name *</label>
                <input
                  type="text"
                  required
                  value={deptForm.name}
                  onChange={(e) => setDeptForm({ ...deptForm, name: e.target.value })}
                  placeholder="e.g. ICT & STEM Studies"
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Code *</label>
                <input
                  type="text"
                  required
                  value={deptForm.code}
                  onChange={(e) => setDeptForm({ ...deptForm, code: e.target.value })}
                  placeholder="e.g. DEPT-ICT"
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Category</label>
                <select
                  value={deptForm.category}
                  onChange={(e) =>
                    setDeptForm({
                      ...deptForm,
                      category: e.target.value as 'Academic' | 'Administrative' | 'Support',
                    })
                  }
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white"
                >
                  <option value="Academic">Academic</option>
                  <option value="Administrative">Administrative</option>
                  <option value="Support">Support</option>
                </select>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Head of Department (HOD)</label>
                <select
                  value={deptForm.head_employee_id}
                  onChange={(e) => setDeptForm({ ...deptForm, head_employee_id: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white"
                >
                  <option value="">None Assigned</option>
                  {employees.map((e) => (
                    <option key={e.employee_id} value={e.employee_id}>
                      {e.first_name} {e.last_name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Office Location</label>
                <input
                  type="text"
                  value={deptForm.office_location}
                  onChange={(e) => setDeptForm({ ...deptForm, office_location: e.target.value })}
                  placeholder="Block / Room"
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Cost / Budget Code</label>
                <input
                  type="text"
                  value={deptForm.budget_code}
                  onChange={(e) => setDeptForm({ ...deptForm, budget_code: e.target.value })}
                  placeholder="e.g. AC-104"
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block font-semibold text-slate-700 mb-1">Description</label>
                <textarea
                  rows={2}
                  value={deptForm.description}
                  onChange={(e) => setDeptForm({ ...deptForm, description: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowDeptForm(false)}
                className="px-4 py-2 text-xs font-semibold border border-slate-300 rounded-lg"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 text-xs font-semibold bg-blue-600 text-white rounded-lg hover:bg-blue-700"
              >
                {editingDeptId ? 'Save Department' : 'Create Department'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
