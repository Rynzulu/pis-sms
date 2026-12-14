import React, { useEffect, useState } from 'react';
import {
  Archive,
  Building2,
  CalendarCheck2,
  CalendarClock,
  FileSpreadsheet,
  Link2,
  UserCheck,
  UserPlus,
  Wallet,
} from 'lucide-react';
import { dbStore } from '../../services/dbStore';
import { useAuth } from '../../context/AuthContext';
import { HrModuleKey } from '../../types';
import { lazyWithRetry } from '../../utils/lazyWithRetry';
import { LazyModuleBoundary } from '../common/ModuleLoadingFallback';

const HrDirectoryAndDeptsPanel = lazyWithRetry(
  () => import('./HrDirectoryAndDeptsPanel').then((m) => ({ default: m.HrDirectoryAndDeptsPanel })),
  { moduleName: 'HR Directory & Departments' }
);
const HrAttendanceLeavePayrollPanel = lazyWithRetry(
  () => import('./HrAttendanceLeavePayrollPanel').then((m) => ({ default: m.HrAttendanceLeavePayrollPanel })),
  { moduleName: 'HR Attendance, Leave & Payroll' }
);
const HrSubjectsAndFormerPanel = lazyWithRetry(
  () => import('./HrSubjectsAndFormerPanel').then((m) => ({ default: m.HrSubjectsAndFormerPanel })),
  { moduleName: 'HR Subject Assignments & Former Staff' }
);

interface HumanResourceManagementModuleProps {
  initialModule?: HrModuleKey;
  hideSubNav?: boolean;
  selfServiceOnly?: boolean;
  onDataChanged?: () => void;
}

const ADMIN_HR_MODULES: Array<{ id: HrModuleKey; label: string; icon: React.ReactNode }> = [
  { id: 'hr_registration', label: 'Employee Registration', icon: <UserPlus className="w-3.5 h-3.5" /> },
  { id: 'hr_profiles', label: 'Employee Profiles', icon: <UserCheck className="w-3.5 h-3.5" /> },
  { id: 'hr_attendance', label: 'Employee Attendance', icon: <CalendarCheck2 className="w-3.5 h-3.5" /> },
  { id: 'hr_leave', label: 'Leave Management', icon: <CalendarClock className="w-3.5 h-3.5" /> },
  { id: 'hr_payroll', label: 'Payroll Management', icon: <Wallet className="w-3.5 h-3.5" /> },
  { id: 'hr_payslips', label: 'Payslip Management', icon: <FileSpreadsheet className="w-3.5 h-3.5" /> },
  { id: 'hr_departments', label: 'Employee Departments', icon: <Building2 className="w-3.5 h-3.5" /> },
  { id: 'hr_subject_association', label: 'Subject Association', icon: <Link2 className="w-3.5 h-3.5" /> },
  { id: 'hr_former_employees', label: 'Former Employees', icon: <Archive className="w-3.5 h-3.5" /> },
];

const TEACHER_HR_MODULES: Array<{ id: HrModuleKey; label: string; icon: React.ReactNode }> = [
  { id: 'hr_leave', label: 'Leave Requests', icon: <CalendarClock className="w-3.5 h-3.5" /> },
  { id: 'hr_payslips', label: 'My Payslips', icon: <FileSpreadsheet className="w-3.5 h-3.5" /> },
  { id: 'hr_attendance', label: 'My Attendance', icon: <CalendarCheck2 className="w-3.5 h-3.5" /> },
  { id: 'hr_profiles', label: 'My HR Profile', icon: <UserCheck className="w-3.5 h-3.5" /> },
  { id: 'hr_subject_association', label: 'Assigned Subjects', icon: <Link2 className="w-3.5 h-3.5" /> },
];

export const HumanResourceManagementModule: React.FC<HumanResourceManagementModuleProps> = ({
  initialModule,
  hideSubNav = false,
  selfServiceOnly = false,
  onDataChanged,
}) => {
  const { currentUser, currentRole } = useAuth();
  const canViewSelfPayslips =
    currentRole === 'superadmin' ||
    currentRole === 'admin' ||
    dbStore.isUserAuthorized(currentUser, 'can_view_payslips') ||
    dbStore.isUserAuthorized(currentUser, 'can_manage_finance');
  const availableTabs = selfServiceOnly
    ? TEACHER_HR_MODULES.filter((t) => t.id !== 'hr_payslips' || canViewSelfPayslips)
    : ADMIN_HR_MODULES;
  const resolveValidModule = (mod?: HrModuleKey): HrModuleKey => {
    if (mod && availableTabs.some((t) => t.id === mod)) return mod;
    return availableTabs[0].id;
  };

  const [activeModule, setActiveModule] = useState<HrModuleKey>(resolveValidModule(initialModule));
  const [, setTick] = useState(0);

  useEffect(() => {
    if (initialModule) {
      setActiveModule(resolveValidModule(initialModule));
    }
  }, [initialModule, selfServiceOnly]);

  const handleRefresh = () => {
    setTick((t) => t + 1);
    if (onDataChanged) onDataChanged();
  };

  const activeEmployees = dbStore.getHrEmployees(false);
  const formerEmployees = dbStore.getFormerEmployees();
  const departments = dbStore.getHrDepartments();
  const pendingLeaves = dbStore
    .getHrLeaveRequests({
      userId: selfServiceOnly ? currentUser?.id : undefined,
      status: 'pending',
    })
    .length;

  const actorName =
    (currentUser?.privileges as any)?.full_name || currentUser?.username || 'HR Administrator';

  return (
    <div className="space-y-5">
      {/* Compact Header & Key HR Metrics */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-2xs">
        <div className="h-1 bg-gradient-to-r from-blue-600 via-indigo-600 to-sky-500" />
        <div className="p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4 bg-gradient-to-r from-blue-50/70 via-white to-white">
          <div>
            <span className="text-[10px] font-bold uppercase tracking-wider text-blue-700">
              {selfServiceOnly ? 'Staff Self-Service Portal' : 'Human Resource Management'}
            </span>
            <h2 className="text-lg font-bold text-slate-900 mt-0.5">
              {availableTabs.find((t) => t.id === activeModule)?.label || 'Human Resource Management'}
            </h2>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-center">
            {!selfServiceOnly && (
              <div className="px-3.5 py-2 rounded-lg border border-blue-200/80 bg-blue-50/50">
                <p className="text-base font-bold text-blue-900 tabular-nums">{activeEmployees.length}</p>
                <p className="text-[11px] text-blue-700 font-medium">Active Staff</p>
              </div>
            )}
            <div className="px-3.5 py-2 rounded-lg border border-indigo-200/80 bg-indigo-50/50">
              <p className="text-base font-bold text-indigo-900 tabular-nums">{departments.length}</p>
              <p className="text-[11px] text-indigo-700 font-medium">Departments</p>
            </div>
            <div className="px-3.5 py-2 rounded-lg border border-amber-200/80 bg-amber-50/50">
              <p className="text-base font-bold text-amber-800 tabular-nums">{pendingLeaves}</p>
              <p className="text-[11px] text-amber-700 font-medium">Pending Leave</p>
            </div>
            {!selfServiceOnly && (
              <div className="px-3.5 py-2 rounded-lg border border-slate-200 bg-slate-50">
                <p className="text-base font-bold text-slate-700 tabular-nums">{formerEmployees.length}</p>
                <p className="text-[11px] text-slate-500 font-medium">Former Staff</p>
              </div>
            )}
          </div>
        </div>

        {/* Sub-Navigation Tabs */}
        {!hideSubNav && (
          <div className="flex flex-wrap items-center gap-1.5 border-t border-slate-200/80 px-4 py-2.5 bg-white">
            {availableTabs.map((tab) => {
              const isActive = activeModule === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveModule(tab.id)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    isActive
                      ? 'bg-blue-600 text-white border-blue-600 shadow-xs'
                      : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-blue-50 hover:text-blue-900'
                  }`}
                >
                  {tab.icon}
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Module Workspace */}
      <LazyModuleBoundary name="HR Module">
        {(activeModule === 'hr_registration' ||
          activeModule === 'hr_profiles' ||
          activeModule === 'hr_departments') && (
          <HrDirectoryAndDeptsPanel
            activeModule={activeModule}
            currentUserId={currentUser?.id}
            selfServiceOnly={selfServiceOnly}
            onDataChanged={handleRefresh}
            onNavigateModule={(mod) => setActiveModule(resolveValidModule(mod))}
          />
        )}

        {(activeModule === 'hr_attendance' ||
          activeModule === 'hr_leave' ||
          activeModule === 'hr_payroll' ||
          activeModule === 'hr_payslips') && (
          <HrAttendanceLeavePayrollPanel
            activeModule={activeModule}
            currentUserId={currentUser?.id}
            actorName={actorName}
            selfServiceOnly={selfServiceOnly}
            onDataChanged={handleRefresh}
          />
        )}

        {(activeModule === 'hr_subject_association' || activeModule === 'hr_former_employees') && (
          <HrSubjectsAndFormerPanel
            activeModule={activeModule}
            currentUserId={currentUser?.id}
            selfServiceOnly={selfServiceOnly}
            onDataChanged={handleRefresh}
          />
        )}
      </LazyModuleBoundary>
    </div>
  );
};
