import React, { useState, useEffect, useRef } from 'react';
import {
  School,
  Image,
  Upload,
  Save,
  RotateCcw,
  CheckCircle2,
  AlertCircle,
  Building2,
  Calendar,
  Award,
  Sliders,
  Bus,
  UtensilsCrossed,
  Bed,
  Crown,
  Database,
  Server,
  RefreshCw,
  ArrowUpFromLine,
  ArrowDownToLine,
  FileCode,
  FileJson,
  Download,
  Trash2,
  Play,
  CheckCircle,
  Lock,
  Shield,
} from 'lucide-react';
import { dbStore } from '../../services/dbStore';
import { apiClient, MysqlStatus } from '../../services/apiClient';
import { SchoolCampus, CurriculumSystem } from '../../types';
import { PRESET_LOGOS, DEFAULT_CREST_URL } from '../../data/initialData';
import { useAuth } from '../../context/AuthContext';
import { hasCrossCampusAuthority } from '../../utils/campusScope';
import { ReportCardLayoutControls } from '../exam/ReportCardLayoutControls';
import { AssessmentRowsAndCriteriaPanel } from '../exam/AssessmentRowsAndCriteriaPanel';
import { AdminPasswordConfirmModal } from '../modals/AdminPasswordConfirmModal';
import { GradingPoliciesModule } from './GradingPoliciesModule';

export type SettingsSectionTab = 'identity' | 'grading_policies' | 'report_layout' | 'mysql_backup';

interface SystemSettingsModuleProps {
  initialSection?: SettingsSectionTab;
  onDatabaseChanged?: () => void;
}

export const SystemSettingsModule: React.FC<SystemSettingsModuleProps> = ({
  initialSection = 'identity',
  onDatabaseChanged,
}) => {
  const { currentUser, switchActiveTenant } = useAuth();
  const isSuperadmin = hasCrossCampusAuthority(currentUser);
  const canManageDb = isSuperadmin || currentUser?.role === 'admin';
  const canResetDemo = isSuperadmin;

  const [activeSection, setActiveSection] = useState<SettingsSectionTab>(initialSection);

  useEffect(() => {
    if (initialSection === 'mysql_backup' && !canManageDb) {
      setActiveSection('identity');
    } else {
      setActiveSection(initialSection);
    }
  }, [initialSection, canManageDb]);

  const [campuses, setCampuses] = useState<SchoolCampus[]>(() => dbStore.getCampuses());
  const [selectedCampusId, setSelectedCampusId] = useState<string>(() => {
    const active = dbStore.getActiveCampusId();
    if (active && active !== 'all') return active;
    const all = dbStore.getCampuses();
    return all.length > 0 ? all[0].campus_id : 'campus_sec';
  });

  const selectedCampus = campuses.find((c) => c.campus_id === selectedCampusId) || campuses[0];

  // Form State for the selected school
  const [schoolName, setSchoolName] = useState(selectedCampus?.name || '');
  const [schoolCode, setSchoolCode] = useState(selectedCampus?.code || '');
  const [campusType, setCampusType] = useState<SchoolCampus['campus_type']>(selectedCampus?.campus_type || 'Secondary');
  const [curriculumSystem, setCurriculumSystem] = useState<CurriculumSystem>(selectedCampus?.curriculum_system || 'National_9_Point');
  const [motto, setMotto] = useState(selectedCampus?.motto || '');
  const [centerNo, setCenterNo] = useState(selectedCampus?.center_no || '');
  const [address, setAddress] = useState(selectedCampus?.address || '');
  const [phone, setPhone] = useState(selectedCampus?.phone || '');
  const [email, setEmail] = useState(selectedCampus?.email || '');
  const [website, setWebsite] = useState(selectedCampus?.website || '');
  const [principalName, setPrincipalName] = useState(selectedCampus?.principal_name || '');
  const [principalTitle, setPrincipalTitle] = useState(selectedCampus?.principal_title || 'Head Teacher / Principal');
  const [examOfficerName, setExamOfficerName] = useState(selectedCampus?.exam_officer_name || '');
  const [logoPreview, setLogoPreview] = useState(selectedCampus?.logo_url || '');
  const [logoRemoved, setLogoRemoved] = useState<boolean>(Boolean(selectedCampus?.logo_removed));
  const [totalCapacity, setTotalCapacity] = useState(selectedCampus?.total_capacity || 300);

  // Admin Decisions on Services
  const [hasBoardingService, setHasBoardingService] = useState<boolean>(selectedCampus?.has_boarding_service !== false);
  const [hasMealCardService, setHasMealCardService] = useState<boolean>(selectedCampus?.has_meal_card_service !== false);
  const [hasTransportService, setHasTransportService] = useState<boolean>(selectedCampus?.has_transport_service !== false);

  // Academic Term & Year (per selected school)
  const [academicYear, setAcademicYear] = useState(
    selectedCampus?.academic_year || dbStore.getSystemInfo().academic_year || '2025-2026'
  );
  const [currentTerm, setCurrentTerm] = useState(
    selectedCampus?.current_term || dbStore.getCurrentTerm()
  );
  const [nextTermBegins, setNextTermBegins] = useState(
    selectedCampus?.next_term_begins || dbStore.getSystemInfo().next_term_begins || '2026-09-08'
  );

  const [notification, setNotification] = useState<string | null>(null);
  const [errorNotice, setErrorNotice] = useState<string | null>(null);
  const [showResetConfirmModal, setShowResetConfirmModal] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const lastActiveCampusRef = useRef<string>(dbStore.getActiveCampusId());

  // MySQL Backup & SQL Sandbox State (migrated into System Info)
  const jsonInputRef = useRef<HTMLInputElement>(null);
  const [sqlQuery, setSqlQuery] = useState('SELECT * FROM students LIMIT 10;');
  const [queryResult, setQueryResult] = useState<{
    columns: string[];
    rows: Record<string, unknown>[];
    rowCount: number;
    message?: string;
  } | null>(null);
  const [dbNotice, setDbNotice] = useState<string | null>(null);
  const [mysqlStatus, setMysqlStatus] = useState<MysqlStatus | null>(() => apiClient.getLastMysqlStatus());
  const [apiUrlInput, setApiUrlInput] = useState(apiClient.getBaseUrl());
  const [isTestingMysql, setIsTestingMysql] = useState(false);
  const [isSyncingMysql, setIsSyncingMysql] = useState(false);
  const [pendingDbAction, setPendingDbAction] = useState<{
    title: string;
    description: string;
    confirmLabel: string;
    action: () => void;
  } | null>(null);
  const [tableCounts, setTableCounts] = useState(() => ({
    academicYears: dbStore.getAcademicYears().length,
    sections: dbStore.getSchoolSections().length,
    classes: dbStore.getClasses().length,
    students: dbStore.getStudents().length,
    teachers: dbStore.getTeachers().length,
    attendance: dbStore.getAttendance().length,
    users: dbStore.getUsers().length,
  }));

  const checkMysql = async () => {
    setIsTestingMysql(true);
    const status = await apiClient.checkMysqlHealth();
    setMysqlStatus(status);
    setIsTestingMysql(false);
  };

  useEffect(() => {
    const unsub = apiClient.subscribeMysqlStatus((status) => {
      setMysqlStatus(status);
    });
    if (canManageDb && activeSection === 'mysql_backup') {
      void checkMysql();
    }
    return unsub;
  }, [canManageDb, activeSection]);

  const handleSaveApiUrl = () => {
    apiClient.setBaseUrl(apiUrlInput);
    void checkMysql();
    setDbNotice('MySQL API endpoint URL updated.');
    setTimeout(() => setDbNotice(null), 3000);
  };

  const handleSyncToMysql = async () => {
    setIsSyncingMysql(true);
    const state = dbStore.getState();
    const res = await apiClient.pushStateToMysql(state);
    setIsSyncingMysql(false);
    if (res.success) {
      setDbNotice('All current records synced to MySQL tables on hosting server!');
      void checkMysql();
    } else {
      setDbNotice(`MySQL Sync notice: ${res.message}`);
    }
    setTimeout(() => setDbNotice(null), 5000);
  };

  const handlePullFromMysql = async () => {
    setIsSyncingMysql(true);
    const res = await apiClient.pullStateFromMysql();
    setIsSyncingMysql(false);
    if (res.success && res.data) {
      dbStore.importFromMysqlData(res.data);
      onDatabaseChanged?.();
      setDbNotice('Successfully retrieved live data from MySQL server!');
      void checkMysql();
    } else {
      setDbNotice(`MySQL Pull notice: ${res.message}`);
    }
    setTimeout(() => setDbNotice(null), 5000);
  };

  const handleDownloadDump = () => {
    const dump = dbStore.generateSqlDump();
    const blob = new Blob([dump], { type: 'text/sql' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `school_management_backup_${new Date().toISOString().slice(0, 10)}.sql`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleExportJSON = () => {
    const jsonStr = dbStore.exportDatabaseJSON();
    const blob = new Blob([jsonStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ryn_school_backup_${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    setDbNotice('Complete school database exported to JSON file.');
    setTimeout(() => setDbNotice(null), 3500);
  };

  const handleImportJSON = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      const content = event.target?.result as string;
      if (content) {
        const res = dbStore.importDatabaseJSON(content);
        if (res.success) {
          onDatabaseChanged?.();
          setDbNotice(res.message);
        } else {
          setDbNotice(`Import Error: ${res.message}`);
        }
        setTimeout(() => setDbNotice(null), 4000);
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleClearSampleData = () => {
    setPendingDbAction({
      title: 'Clear All Demo Student & Exam Records',
      description:
        'This clears all sample learners, marks, and demo records so you have an empty school ready for real academic years, classes, and pupils.',
      confirmLabel: 'Clear All Demo Records',
      action: () => {
        dbStore.clearSampleData();
        onDatabaseChanged?.();
        setDbNotice('Sample data cleared! Database is clean and ready for your school records.');
        setTimeout(() => setDbNotice(null), 4000);
      },
    });
  };

  const handleLoadDemoData = () => {
    setPendingDbAction({
      title: 'Load Demonstration Sample Records',
      description:
        'This replaces current database tables with demonstration sample records for testing.',
      confirmLabel: 'Load Demo Data',
      action: () => {
        dbStore.loadDemoData();
        onDatabaseChanged?.();
        setDbNotice('Demonstration sample records loaded into database.');
        setTimeout(() => setDbNotice(null), 4000);
      },
    });
  };

  const handleResetAllDefaults = () => {
    setPendingDbAction({
      title: 'Reset All Tables to Factory Defaults',
      description:
        'This resets every table in the school database back to the initial factory seed data. Existing custom entries will be overwritten.',
      confirmLabel: 'Reset All Tables',
      action: () => {
        dbStore.resetToDefaults();
        onDatabaseChanged?.();
        setDbNotice('Database successfully restored to original demonstration seed data.');
        setTimeout(() => setDbNotice(null), 4000);
      },
    });
  };

  const handleExecuteQuery = async () => {
    if (!sqlQuery.trim()) return;
    if (mysqlStatus?.connected) {
      const res = await apiClient.executeMysqlQuery(sqlQuery);
      if (res.success) {
        if (res.is_select && res.rows) {
          setQueryResult({
            columns: res.columns || [],
            rows: res.rows as Record<string, unknown>[],
            rowCount: res.rows.length,
            message: `Executed on live MySQL server (${res.rows.length} rows returned)`,
          });
        } else {
          setQueryResult({
            columns: ['status', 'affected_rows'],
            rows: [{ status: 'SUCCESS', affected_rows: res.affected_rows ?? 0 }],
            rowCount: 1,
            message: res.message || 'Query executed on live MySQL server',
          });
        }
      } else {
        setQueryResult({
          columns: ['error'],
          rows: [{ error: res.message || 'Query execution failed on MySQL' }],
          rowCount: 0,
          message: res.message || 'Error executing query on MySQL',
        });
      }
    } else {
      const res = dbStore.executeCustomQuery(sqlQuery);
      setQueryResult(res);
    }
  };

  // Sync campuses & load selected campus values
  const syncWithCampus = (cId: string, campusList?: SchoolCampus[]) => {
    const list = campusList || dbStore.getCampuses();
    const c = list.find((item) => item.campus_id === cId) || list[0];
    const sys = dbStore.getSystemInfo();
    if (c) {
      setSchoolName(c.name || '');
      setSchoolCode(c.code || '');
      setCampusType(c.campus_type || 'Secondary');
      setCurriculumSystem(c.curriculum_system || 'National_9_Point');
      setMotto(c.motto || 'Strive for Excellence, Knowledge and Integrity');
      setCenterNo(c.center_no || 'CENTRE NO: RYN-001');
      setAddress(c.address || '');
      setPhone(c.phone || '');
      setEmail(c.email || '');
      setWebsite(c.website || 'www.rynsms.edu');
      setPrincipalName(c.principal_name || '');
      setPrincipalTitle(c.principal_title || 'Head Teacher / Principal');
      setExamOfficerName(c.exam_officer_name || 'M. K. Banda (Dean of Studies)');
      setLogoPreview(c.logo_url || '');
      setLogoRemoved(Boolean(c.logo_removed));
      setTotalCapacity(c.total_capacity || 300);
      setHasBoardingService(c.has_boarding_service !== false);
      setHasMealCardService(c.has_meal_card_service !== false);
      setHasTransportService(c.has_transport_service !== false);
      if (c.academic_year || sys.academic_year) setAcademicYear(c.academic_year || sys.academic_year || '');
      if (c.current_term || sys.current_term) setCurrentTerm(c.current_term || sys.current_term || '');
      if (c.next_term_begins || sys.next_term_begins) setNextTermBegins(c.next_term_begins || sys.next_term_begins || '');
    }
  };

  useEffect(() => {
    const handleUpdate = () => {
      const freshCampuses = dbStore.getCampuses();
      setCampuses(freshCampuses);
      const storeActive = dbStore.getActiveCampusId();
      if (!isSuperadmin && freshCampuses[0]?.campus_id) {
        const pinned = freshCampuses[0].campus_id;
        if (lastActiveCampusRef.current !== pinned) {
          lastActiveCampusRef.current = pinned;
          setSelectedCampusId(pinned);
          syncWithCampus(pinned, freshCampuses);
        }
      } else if (isSuperadmin && storeActive !== lastActiveCampusRef.current) {
        lastActiveCampusRef.current = storeActive;
        const target = storeActive !== 'all' ? storeActive : (freshCampuses[0]?.campus_id || 'campus_sec');
        setSelectedCampusId(target);
        syncWithCampus(target, freshCampuses);
      }
      const sys = dbStore.getSystemInfo();
      if (sys.academic_year) setAcademicYear(sys.academic_year);
      if (sys.current_term) setCurrentTerm(sys.current_term);
      if (sys.next_term_begins) setNextTermBegins(sys.next_term_begins);
      setTableCounts({
        academicYears: dbStore.getAcademicYears().length,
        sections: dbStore.getSchoolSections().length,
        classes: dbStore.getClasses().length,
        students: dbStore.getStudents().length,
        teachers: dbStore.getTeachers().length,
        attendance: dbStore.getAttendance().length,
        users: dbStore.getUsers().length,
      });
    };
    handleUpdate();
    return dbStore.subscribe(handleUpdate);
  }, [isSuperadmin]);

  const handleSelectCampusToManage = async (cId: string) => {
    if (!isSuperadmin) return;
    setSelectedCampusId(cId);
    await switchActiveTenant(cId);
    const freshCampuses = dbStore.getCampuses();
    setCampuses(freshCampuses);
    syncWithCampus(cId, freshCampuses);
    const target = freshCampuses.find((c) => c.campus_id === cId);
    if (target) {
      setNotification(`Switched settings & workspace to: ${target.name} (${target.code})`);
      setTimeout(() => setNotification(null), 2500);
    }
  };

  // Handle Image File Upload (converts to Base64 Data URL)
  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setErrorNotice('Please upload a valid image file (PNG, JPG, SVG, WebP).');
      return;
    }

    if (file.size > 3 * 1024 * 1024) {
      setErrorNotice('File is larger than 3MB. Please upload an image under 3MB.');
      return;
    }

    const reader = new FileReader();
    reader.onload = (event) => {
      const result = event.target?.result as string;
      if (result) {
        setLogoPreview(result);
        setLogoRemoved(false);
        setNotification('School logo uploaded successfully. Save settings to apply.');
        setTimeout(() => setNotification(null), 3000);
      }
    };
    reader.onerror = () => {
      setErrorNotice('Failed to read the selected image file. Please try again.');
    };
    reader.readAsDataURL(file);
  };

  // Handle Preset Logo Selection
  const handleSelectPreset = (url: string) => {
    setLogoPreview(url);
    setLogoRemoved(false);
    setNotification('Preset logo chosen. Save settings to apply.');
    setTimeout(() => setNotification(null), 3000);
  };

  // Save Settings for the Selected School
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!schoolName.trim()) {
      setErrorNotice('Official school name cannot be empty.');
      return;
    }

    const cleanLogoInput = logoPreview.trim();
    const preservedExistingLogo = !isSuperadmin && !cleanLogoInput && selectedCampus?.logo_url
      ? selectedCampus.logo_url
      : cleanLogoInput;
    const effectiveLogoUrl = isSuperadmin && logoRemoved ? '' : preservedExistingLogo;
    const effectiveLogoRemoved = isSuperadmin ? logoRemoved : Boolean(selectedCampus?.logo_removed);

    // 1. Update the campus record in dbStore (including per-school academic session fields)
    dbStore.updateCampus(selectedCampusId, {
      name: schoolName.trim(),
      code: schoolCode.trim().toUpperCase(),
      campus_type: campusType,
      curriculum_system: curriculumSystem,
      motto: motto.trim(),
      center_no: centerNo.trim(),
      address: address.trim(),
      phone: phone.trim(),
      email: email.trim(),
      website: website.trim(),
      principal_name: principalName.trim(),
      principal_title: principalTitle.trim(),
      exam_officer_name: examOfficerName.trim(),
      logo_url: effectiveLogoUrl,
      ...(isSuperadmin ? { logo_removed: effectiveLogoRemoved } : {}),
      total_capacity: Number(totalCapacity) || 300,
      academic_year: academicYear,
      current_term: currentTerm,
      next_term_begins: nextTermBegins,
      has_boarding_service: hasBoardingService,
      has_meal_card_service: hasMealCardService,
      has_transport_service: hasTransportService,
    });

    // 2. Also update active tenant system info when managing the active school
    const activeCId = dbStore.getActiveCampusId();
    if (!isSuperadmin || activeCId === selectedCampusId || activeCId === 'all') {
      dbStore.updateSystemInfo({
        school_name: schoolName.trim(),
        motto: motto.trim(),
        center_no: centerNo.trim(),
        address: address.trim(),
        phone: phone.trim(),
        email: email.trim(),
        website: website.trim(),
        principal_name: principalName.trim(),
        principal_title: principalTitle.trim(),
        exam_officer_name: examOfficerName.trim(),
        logo_url: effectiveLogoUrl,
        ...(isSuperadmin ? { logo_removed: effectiveLogoRemoved } : {}),
        academic_year: academicYear,
        current_term: currentTerm,
        next_term_begins: nextTermBegins,
        facilities: {
          has_transport: hasTransportService,
          has_meals: hasMealCardService,
          has_boarding: hasBoardingService,
        },
      });
    }

    setNotification(`Settings for "${schoolName}" successfully saved and applied to all official documents!`);
    setTimeout(() => setNotification(null), 4500);
  };

  return (
    <div className="space-y-6">
      {/* Toast Notification */}
      {notification && (
        <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl text-xs flex items-center justify-between shadow-2xs">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span className="font-semibold">{notification}</span>
          </div>
          <button onClick={() => setNotification(null)} className="text-emerald-600 hover:text-emerald-900 cursor-pointer">
            &times;
          </button>
        </div>
      )}

      {errorNotice && (
        <div className="p-3 bg-rose-50 border border-rose-200 text-rose-800 rounded-xl text-xs flex items-center justify-between shadow-2xs">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
            <span className="font-semibold">{errorNotice}</span>
          </div>
          <button onClick={() => setErrorNotice(null)} className="text-rose-600 hover:text-rose-900 cursor-pointer">
            &times;
          </button>
        </div>
      )}

      {/* Main Header Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-6 rounded-2xl border border-slate-200 shadow-2xs">
        <div className="flex items-center gap-3.5">
          <div className="p-3 bg-indigo-50 rounded-2xl border border-indigo-200 text-indigo-700">
            <Building2 className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-lg font-bold text-slate-900">System Info, Branding, Policies &amp; MySQL Backup</h2>
              <span className="px-2 py-0.5 text-[10px] font-mono font-bold bg-indigo-100 text-indigo-800 rounded">
                HEAD &amp; ADMIN MANAGEMENT
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Manage official school info, crest logo, grading policies, report layout, and MySQL database backups &amp; SQL console.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {canResetDemo && (
            <button
              type="button"
              onClick={() => setShowResetConfirmModal(true)}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs text-rose-700 hover:text-rose-900 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-lg cursor-pointer font-medium transition"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset Demo Data</span>
            </button>
          )}
        </div>
      </div>

      {/* Settings Section Sub-Navigation */}
      <div className="flex flex-wrap items-center gap-1.5 p-1.5 bg-slate-100 border border-slate-200 rounded-2xl">
        <button
          type="button"
          onClick={() => setActiveSection('identity')}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
            activeSection === 'identity'
              ? 'bg-white text-indigo-950 shadow-2xs ring-1 ring-slate-200'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <Building2 className="w-4 h-4 text-indigo-600" />
          <span>School Identity &amp; Services</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveSection('grading_policies')}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
            activeSection === 'grading_policies'
              ? 'bg-white text-indigo-950 shadow-2xs ring-1 ring-indigo-200'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <Award className="w-4 h-4 text-emerald-600" />
          <span>Grading Policies (ECZ Class Ranges)</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveSection('report_layout')}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
            activeSection === 'report_layout'
              ? 'bg-white text-indigo-950 shadow-2xs ring-1 ring-slate-200'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <Sliders className="w-4 h-4 text-purple-600" />
          <span>Report Layout &amp; Assessments</span>
        </button>
        {canManageDb && (
          <button
            type="button"
            onClick={() => setActiveSection('mysql_backup')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
              activeSection === 'mysql_backup'
                ? 'bg-white text-indigo-950 shadow-2xs ring-1 ring-indigo-200'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <span
              className={`w-2 h-2 rounded-full ${
                mysqlStatus?.connected ? 'bg-emerald-500' : 'bg-amber-400'
              }`}
            />
            <Database className="w-4 h-4 text-indigo-600" />
            <span>MySQL Backup &amp; SQL</span>
          </button>
        )}
      </div>

      {activeSection === 'grading_policies' && (
        <GradingPoliciesModule
          onPolicyChanged={(msg) => {
            if (msg) {
              setNotification(msg);
              setTimeout(() => setNotification(null), 3500);
            }
          }}
        />
      )}

      {activeSection === 'identity' && (
        <>
      {/* SCHOOL / TENANT SELECTOR (SUPERADMIN SWITCHER OR PINNED TENANT BADGE) */}
      <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            {isSuperadmin ? (
              <School className="w-4 h-4 text-emerald-600" />
            ) : (
              <Lock className="w-4 h-4 text-emerald-600" />
            )}
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700">
              {isSuperadmin
                ? 'Select School Tenant to Configure Isolated Settings'
                : 'Your Assigned School Tenant (Settings Isolated)'}
            </h3>
          </div>
          <span className="text-[11px] text-slate-500 font-mono tabular-nums">
            {isSuperadmin
              ? `${campuses.length} registered school tenants`
              : `${selectedCampus?.name || schoolName} (${selectedCampus?.code || schoolCode})`}
          </span>
        </div>

        {isSuperadmin ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
            {campuses.map((campus) => {
              const isSelected = campus.campus_id === selectedCampusId;
              return (
                <button
                  key={campus.campus_id}
                  type="button"
                  onClick={() => void handleSelectCampusToManage(campus.campus_id)}
                  className={`p-3.5 rounded-xl border text-left transition-all cursor-pointer relative ${
                    isSelected
                      ? 'border-indigo-600 bg-indigo-50/70 shadow-2xs ring-2 ring-indigo-200'
                      : 'border-slate-200 hover:border-slate-300 bg-slate-50/50 hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-start justify-between gap-1 mb-1">
                    <span className="font-bold text-xs text-slate-900 line-clamp-1">
                      {campus.name}
                    </span>
                    <span
                      className={`px-1.5 py-0.5 rounded text-[9.5px] font-mono font-bold shrink-0 ${
                        isSelected ? 'bg-indigo-600 text-white' : 'bg-slate-200 text-slate-700'
                      }`}
                    >
                      {campus.code}
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-500 line-clamp-1">
                    {campus.campus_type} · {campus.curriculum_system.replace(/_/g, ' ')}
                  </div>
                  <div className="flex items-center gap-2 mt-2 pt-2 border-t border-slate-200/60 text-[10px]">
                    <span
                      className={`px-1.5 py-0.5 rounded font-semibold ${
                        campus.has_boarding_service !== false
                          ? 'bg-blue-100 text-blue-800'
                          : 'bg-slate-100 text-slate-500'
                      }`}
                    >
                      {campus.has_boarding_service !== false ? 'Boarding' : 'Day Only'}
                    </span>
                    <span
                      className={`px-1.5 py-0.5 rounded font-semibold ${
                        campus.has_meal_card_service !== false
                          ? 'bg-amber-100 text-amber-800'
                          : 'bg-slate-100 text-slate-500'
                      }`}
                    >
                      {campus.has_meal_card_service !== false ? 'Meal Cards' : 'No Meals'}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        ) : (
          <div className="p-3.5 rounded-xl border border-emerald-200 bg-emerald-50/60 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2.5">
              <span className="px-2 py-0.5 rounded bg-slate-900 text-white font-mono font-bold text-[11px]">
                {selectedCampus?.code || schoolCode || 'TENANT'}
              </span>
              <span className="font-bold text-slate-900">{selectedCampus?.name || schoolName}</span>
              <span className="text-slate-400">·</span>
              <span className="text-slate-600">{campusType} · {curriculumSystem.replace(/_/g, ' ')}</span>
            </div>
            <span className="text-[11px] font-semibold text-emerald-800">
              Changes apply strictly to this school only
            </span>
          </div>
        )}
      </div>

      <form onSubmit={handleSubmit} noValidate className="space-y-6">
        {/* LOGO & BRAND CREST MANAGER */}
        <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-5 shadow-2xs">
          <div className="border-b border-slate-100 pb-3">
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <Image className="w-4 h-4 text-indigo-600" />
              <span>School Emblem &amp; Official Crest Logo</span>
            </h3>
            <p className="text-xs text-slate-500">
              This logo will be displayed on all official terminal report cards, fee receipts, exam preview documents, and exeat slips for <strong>{schoolName}</strong>.
            </p>
          </div>

          <div className="flex flex-col md:flex-row items-start gap-6">
            {/* Live Logo Preview Box */}
            <div className="flex flex-col items-center gap-3 p-4 bg-slate-50 rounded-2xl border border-slate-200 shrink-0 w-full md:w-56 text-center">
              <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                Official Crest Preview
              </span>
              <div className="w-28 h-28 bg-white rounded-2xl p-2 border border-slate-300 shadow-xs flex items-center justify-center overflow-hidden">
                {logoRemoved ? (
                  <div className="flex flex-col items-center justify-center text-slate-400 gap-1 text-center p-2">
                    <Shield className="w-7 h-7 text-slate-300" />
                    <span className="text-[10px] text-slate-400 font-medium">Removed by Superadmin</span>
                  </div>
                ) : (
                  <img
                    src={logoPreview || DEFAULT_CREST_URL}
                    alt="School Logo"
                    className="w-full h-full object-contain"
                    referrerPolicy="no-referrer"
                    onError={(e) => {
                      const img = e.currentTarget;
                      if (!img.dataset.fallbackApplied) {
                        img.dataset.fallbackApplied = '1';
                        img.src = DEFAULT_CREST_URL;
                      }
                    }}
                  />
                )}
              </div>
              <span className="text-[10px] text-slate-400">Printed on all official documents</span>
            </div>

            {/* Upload & Options */}
            <div className="flex-1 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Upload School Crest File from Device
                </label>
                <div className="flex flex-wrap items-center gap-2.5">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handleFileUpload}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="flex items-center gap-2 px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-semibold cursor-pointer shadow-2xs transition-colors"
                  >
                    <Upload className="w-4 h-4" />
                    <span>Choose Image File (PNG, JPG, SVG)</span>
                  </button>

                  {isSuperadmin && !logoRemoved && (
                    <button
                      type="button"
                      onClick={() => {
                        setLogoPreview('');
                        setLogoRemoved(true);
                        setNotification('School crest marked for removal. Save settings to remove it.');
                        setTimeout(() => setNotification(null), 3500);
                      }}
                      className="px-3 py-2 text-xs font-semibold text-rose-600 hover:text-rose-700 hover:bg-rose-50 border border-rose-200 rounded-xl transition-colors cursor-pointer"
                    >
                      Remove Logo Crest (Superadmin)
                    </button>
                  )}

                  {isSuperadmin && logoRemoved && (
                    <button
                      type="button"
                      onClick={() => {
                        setLogoRemoved(false);
                        setNotification('Default institutional crest restored. Save settings to apply.');
                        setTimeout(() => setNotification(null), 3500);
                      }}
                      className="px-3 py-2 text-xs font-semibold text-emerald-700 hover:text-emerald-800 hover:bg-emerald-50 border border-emerald-200 rounded-xl transition-colors cursor-pointer"
                    >
                      Restore Default Crest
                    </button>
                  )}

                  {!isSuperadmin && (
                    <span className="inline-flex items-center gap-1 text-[11px] text-slate-500">
                      <Lock className="w-3 h-3 text-slate-400" />
                      <span>Only Superadmin can remove the school crest</span>
                    </span>
                  )}

                  <span className="text-[11px] text-slate-500">
                    Supports PNG, JPG, WebP, SVG (Max 3MB)
                  </span>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Or Paste External Image URL (Optional)
                </label>
                <input
                  type="text"
                  placeholder="https://... school-crest.png"
                  value={logoPreview}
                  onChange={(e) => {
                    const val = e.target.value;
                    setLogoPreview(val);
                    if (val.trim()) setLogoRemoved(false);
                  }}
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 font-mono text-slate-800"
                />
              </div>

              {/* Preset Logos Selection */}
              {PRESET_LOGOS.length > 0 && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-2">
                    Or Select from Standard Crest Templates
                  </label>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    {PRESET_LOGOS.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => handleSelectPreset(p.url)}
                        className={`flex flex-col items-center gap-2 p-2.5 rounded-xl border text-center transition-all cursor-pointer ${
                          logoPreview === p.url
                            ? 'border-indigo-600 bg-indigo-50/70 ring-2 ring-indigo-200'
                            : 'border-slate-200 bg-white hover:bg-slate-50'
                        }`}
                      >
                        <img
                          src={p.url}
                          alt={p.title}
                          className="w-12 h-12 object-contain rounded"
                          referrerPolicy="no-referrer"
                        />
                        <span className="text-[10px] font-medium text-slate-700 line-clamp-1">
                          {p.title}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* SECTION: ADMIN DECISION ON BOARDING, MEALS & SERVICES */}
        <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4 shadow-2xs">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100">
            <div className="flex items-center gap-2.5">
              <div className="p-2.5 bg-amber-50 rounded-xl text-amber-600">
                <Crown className="w-5 h-5" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="font-bold text-slate-900 text-sm">
                    School Facilities &amp; Institutional Service Determination
                  </h3>
                  <span className="px-1.5 py-0.5 bg-amber-100 text-amber-800 text-[10px] rounded font-mono font-bold">
                    ADMIN DECISION
                  </span>
                </div>
                <p className="text-xs text-slate-500">
                  Admins and Headteachers decide whether <strong>{schoolName || 'this school'}</strong> operates boarding hostels, cafeteria meal card services, or bus transport.
                </p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
            {/* Boarding Service Decision */}
            <div className={`p-4 rounded-2xl border transition-all ${hasBoardingService ? 'border-blue-300 bg-blue-50/40 shadow-2xs' : 'border-slate-200 bg-slate-50 opacity-70'}`}>
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-2 font-bold text-slate-900">
                  <Bed className="w-4 h-4 text-blue-600" />
                  <span>Hostels &amp; Boarding Service</span>
                </div>
                <label className="relative inline-flex items-center cursor-pointer">
                  <input
                    type="checkbox"
                    checked={hasBoardingService}
                    onChange={(e) => setHasBoardingService(e.target.checked)}
                    className="sr-only peer"
                  />
                  <div className="w-9 h-5 bg-slate-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-blue-600"></div>
                </label>
              </div>
              <p className="text-[11px] text-slate-600 leading-relaxed">
                {hasBoardingService
                  ? 'Active: This school operates boarding halls, dorm room bed assignments, exeat gate passes, and matron supervision.'
                  : 'Deactivated: This school operates for Day Scholars only. Boarding hall allocations will be hidden.'}
              </p>
            </div>

            {/* Meal Cards Decision */}
            <div className={`p-4 rounded-2xl border transition-all ${hasMealCardService ? 'border-amber-300 bg-amber-50/40 shadow-2xs' : 'border-slate-200 bg-slate-50 opacity-70'}`}>
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-2 font-bold text-slate-900">
                  <UtensilsCrossed className="w-4 h-4 text-amber-600" />
                  <span>Cafeteria &amp; Meal Card Service</span>
                </div>
                <label className="relative inline-flex items-center cursor-pointer">
                  <input
                    type="checkbox"
                    checked={hasMealCardService}
                    onChange={(e) => setHasMealCardService(e.target.checked)}
                    className="sr-only peer"
                  />
                  <div className="w-9 h-5 bg-slate-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-amber-600"></div>
                </label>
              </div>
              <p className="text-[11px] text-slate-600 leading-relaxed">
                {hasMealCardService
                  ? 'Active: Enables meal card issuance, cafeteria barcode check-ins, dietary tracking, and weekly marking for paid learners.'
                  : 'Deactivated: No dining hall meal card service. Pupils bring packed lunches/snacks.'}
              </p>
            </div>

            {/* Transport Decision */}
            <div className={`p-4 rounded-2xl border transition-all ${hasTransportService ? 'border-emerald-300 bg-emerald-50/40 shadow-2xs' : 'border-slate-200 bg-slate-50 opacity-70'}`}>
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-2 font-bold text-slate-900">
                  <Bus className="w-4 h-4 text-emerald-600" />
                  <span>Bus Transit &amp; Fleet</span>
                </div>
                <label className="relative inline-flex items-center cursor-pointer">
                  <input
                    type="checkbox"
                    checked={hasTransportService}
                    onChange={(e) => setHasTransportService(e.target.checked)}
                    className="sr-only peer"
                  />
                  <div className="w-9 h-5 bg-slate-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-emerald-600"></div>
                </label>
              </div>
              <p className="text-[11px] text-slate-600 leading-relaxed">
                {hasTransportService
                  ? 'Active: Operates dedicated school buses, morning/evening routes, and learner stop allocations.'
                  : 'Deactivated: No bus transport fleet service operated for this campus.'}
              </p>
            </div>
          </div>
        </div>

        {/* INSTITUTION IDENTITY & ACCREDITATION */}
        <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4 shadow-2xs">
          <div className="border-b border-slate-100 pb-3">
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <School className="w-4 h-4 text-emerald-600" />
              <span>School Identity &amp; Government Registration</span>
            </h3>
            <p className="text-xs text-slate-500">
              Official naming printed on all documents, certificates, gradebooks, and ministry filings
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div className="sm:col-span-2">
              <label className="block font-semibold text-slate-700 mb-1">
                Official School Name (Printed on All Documents) *
              </label>
              <input
                type="text"
                required
                value={schoolName}
                onChange={(e) => setSchoolName(e.target.value)}
                placeholder="e.g. RYN ACADEMY"
                className="w-full px-3 py-2.5 text-xs border border-slate-200 rounded-xl uppercase font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                School / Campus Code *
              </label>
              <input
                type="text"
                required
                value={schoolCode}
                onChange={(e) => setSchoolCode(e.target.value)}
                placeholder="e.g. RYN-MAIN"
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl font-mono uppercase focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Campus Category / Division
              </label>
              <select
                value={campusType}
                onChange={(e) => setCampusType(e.target.value as any)}
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 font-semibold"
              >
                <option value="Secondary">Secondary School</option>
                <option value="Primary">Primary School</option>
                <option value="ECE">Early Childhood (ECE)</option>
                <option value="Technical / Vocational">Technical &amp; Vocational Academy</option>
                <option value="International">International Division</option>
              </select>
            </div>

            <div className="sm:col-span-2">
              <label className="block font-semibold text-slate-700 mb-1">
                School Motto / Tagline
              </label>
              <input
                type="text"
                value={motto}
                onChange={(e) => setMotto(e.target.value)}
                placeholder="e.g. Strive for Excellence, Knowledge and Integrity"
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl italic text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Examination Centre &amp; Registration No.
              </label>
              <input
                type="text"
                value={centerNo}
                onChange={(e) => setCenterNo(e.target.value)}
                placeholder="CENTRE NO: RYN-001"
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl font-mono focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Curriculum &amp; Grading Standard
              </label>
              <select
                value={curriculumSystem}
                onChange={(e) => setCurriculumSystem(e.target.value as any)}
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 font-semibold"
              >
                <option value="National_9_Point">National ECZ 9-Point Scale</option>
                <option value="Cambridge_IGCSE">Cambridge IGCSE / GCE (A*-G)</option>
                <option value="GPA_4_Scale">Standard 4.0 GPA Scale</option>
                <option value="CBC_Competency">Competency-Based CBC (Exceeding / Meeting)</option>
              </select>
            </div>

            <div className="sm:col-span-2">
              <label className="block font-semibold text-slate-700 mb-1">
                Physical Campus &amp; Postal Address
              </label>
              <input
                type="text"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="P.O. Box 30001, Lusaka, Zambia"
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">Official Telephone / Mobile</label>
              <input
                type="text"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+260 216 252 091 / +260 977 123 456"
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl font-mono focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">Official Email Address</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@school.edu"
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
          </div>
        </div>

        {/* LEADERSHIP & ACADEMIC SIGNATORIES */}
        <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4 shadow-2xs">
          <div className="border-b border-slate-100 pb-3">
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <Award className="w-4 h-4 text-purple-600" />
              <span>School Leadership &amp; Endorsement Signatories</span>
            </h3>
            <p className="text-xs text-slate-500">
              Printed on the official report card endorsement block and academic transcripts
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Principal / Head Teacher Official Title
              </label>
              <input
                type="text"
                value={principalTitle}
                onChange={(e) => setPrincipalTitle(e.target.value)}
                placeholder="Head Teacher / Principal"
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 font-semibold text-slate-800"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Principal / Head Teacher Full Name
              </label>
              <input
                type="text"
                value={principalName}
                onChange={(e) => setPrincipalName(e.target.value)}
                placeholder="e.g. Enter Principal Name"
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 font-semibold text-slate-900"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Exam Officer / Dean of Studies Name
              </label>
              <input
                type="text"
                value={examOfficerName}
                onChange={(e) => setExamOfficerName(e.target.value)}
                placeholder="M. K. Banda (Dean of Studies)"
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 text-slate-900"
              />
            </div>
          </div>
        </div>

        {/* ACADEMIC CALENDAR & TERM SETTINGS */}
        <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4 shadow-2xs">
          <div className="border-b border-slate-100 pb-3">
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <Calendar className="w-4 h-4 text-emerald-600" />
              <span>Academic Year &amp; Active Term Schedule</span>
            </h3>
            <p className="text-xs text-slate-500">
              Active academic term applied to report card compilation and marks entry
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Current Academic Year</label>
              <input
                type="text"
                value={academicYear}
                onChange={(e) => setAcademicYear(e.target.value)}
                placeholder="2025-2026"
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl font-mono focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">Active Term Label</label>
              <input
                type="text"
                value={currentTerm}
                onChange={(e) => setCurrentTerm(e.target.value)}
                placeholder="TERM 2 2026"
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl font-mono focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">Next Term Commencement</label>
              <input
                type="date"
                value={nextTermBegins}
                onChange={(e) => setNextTermBegins(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl font-mono focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
          </div>
        </div>

        {/* ACTION SAVE BUTTON BAR */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 bg-slate-100 rounded-2xl border border-slate-200">
          <div className="text-xs text-slate-600">
            Saving updates settings for <strong>{schoolName || 'this school'}</strong> and refreshes all printable cards, receipts, and headers instantly.
          </div>
          <button
            type="submit"
            className="flex items-center justify-center gap-2 px-6 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-bold cursor-pointer shadow-sm transition-colors shrink-0"
          >
            <Save className="w-4 h-4" />
            <span>Save School Settings &amp; Crest</span>
          </button>
        </div>
      </form>
        </>
      )}

      {activeSection === 'report_layout' && (
        <>
      {/* REPORT CARD FONT SIZES & TABLE DIMENSIONS */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4 shadow-2xs">
        <div className="border-b border-slate-100 pb-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <Sliders className="w-4 h-4 text-indigo-600" />
              <span>Report Card Component Font Sizes &amp; Table Dimensions</span>
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Customize individual font sizes, crest size, row padding, table widths, and page margins across all report card previews, prints, and PDFs.
            </p>
          </div>
          <span className="px-2.5 py-1 bg-emerald-50 text-emerald-700 border border-emerald-200 rounded-lg text-[10.5px] font-semibold shrink-0 self-start sm:self-auto">
            Applies Live Automatically
          </span>
        </div>

        <ReportCardLayoutControls
          variant="light"
          availableClasses={dbStore.getClasses()}
          onChange={() => {
            setNotification('Updated report card font sizes and table dimensions.');
            setTimeout(() => setNotification(null), 2500);
          }}
        />
      </div>

      {/* ASSESSMENT ROWS (TEST 1, TEST 2) & MARKS CALCULATION CRITERIA */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4 shadow-2xs">
        <AssessmentRowsAndCriteriaPanel
          variant="light"
          activeTerm={currentTerm}
          availableClasses={dbStore.getClasses()}
          onChanged={() => {
            setNotification('Updated assessment rows and marks calculation criteria.');
            setTimeout(() => setNotification(null), 2500);
          }}
        />
      </div>
        </>
      )}

      {activeSection === 'mysql_backup' && canManageDb && (
        <div className="space-y-6">
          {dbNotice && (
            <div className="p-4 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl text-xs flex items-center gap-2">
              <CheckCircle className="w-4 h-4 text-emerald-600" />
              <span>{dbNotice}</span>
            </div>
          )}

          {/* Hidden File Input for JSON Database Restore */}
          <input
            type="file"
            ref={jsonInputRef}
            accept=".json,application/json"
            onChange={handleImportJSON}
            className="hidden"
          />

          <div className="bg-indigo-50/70 border border-indigo-200 rounded-xl p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2.5">
              <Database className="w-5 h-5 text-indigo-700 shrink-0" />
              <div>
                <span className="font-bold text-indigo-950 block">
                  Persistent Dynamic Storage Architecture
                </span>
                <span className="text-slate-600">
                  Data is not static or stored in code. All academic sessions, sections, classes, teachers, and pupils are stored in the active database engine with instant export/import.
                </span>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <span
                className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold uppercase ${
                  tableCounts.students > 0 ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
                }`}
              >
                {tableCounts.students > 0 ? `${tableCounts.students} Learners Stored` : 'Clean Database (0 Pupils)'}
              </span>
            </div>
          </div>

          {/* Live MySQL Hosting Connection & Sync */}
          <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-2xs space-y-4">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-3 border-b border-slate-100">
              <div className="flex items-center gap-3">
                <div
                  className={`p-2 rounded-lg ${
                    mysqlStatus?.connected
                      ? 'bg-emerald-50 text-emerald-600 border border-emerald-100'
                      : 'bg-slate-100 text-slate-500'
                  }`}
                >
                  <Server className="w-5 h-5" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="font-bold text-slate-900 text-sm">
                      {mysqlStatus?.is_mysql === false ? 'Server Database & Sync Engine' : 'MySQL Hosting Connection'}
                    </h3>
                    {mysqlStatus?.connected ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-100 text-emerald-800">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                        Connected ({mysqlStatus.mysql_version || mysqlStatus.storage_engine || mysqlStatus.server || 'Server'})
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium bg-slate-100 text-slate-600">
                        {isTestingMysql ? 'Testing...' : 'Disconnected (Local Cache)'}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {mysqlStatus?.connected
                      ? `Store: "${mysqlStatus.database_name}" · Checked at ${mysqlStatus.lastChecked}`
                      : 'Connects to your MySQL 8.0 PHP backend (backend-php/config/Database.php) or Node server store.'}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
                <button
                  type="button"
                  onClick={() => void checkMysql()}
                  disabled={isTestingMysql}
                  className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded-lg transition cursor-pointer disabled:opacity-60"
                  title="Check connection to server database"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isTestingMysql ? 'animate-spin' : ''}`} />
                  <span>Test Connection</span>
                </button>

                <button
                  type="button"
                  onClick={() => void handleSyncToMysql()}
                  disabled={isSyncingMysql}
                  className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold rounded-lg shadow-2xs transition cursor-pointer disabled:opacity-60"
                  title="Push all current state into live server database"
                >
                  <ArrowUpFromLine className="w-3.5 h-3.5" />
                  <span>{isSyncingMysql ? 'Syncing...' : 'Sync to Server'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => void handlePullFromMysql()}
                  disabled={isSyncingMysql}
                  className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 px-3 py-1.5 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold rounded-lg shadow-2xs transition cursor-pointer disabled:opacity-60"
                  title="Pull live data from server database"
                >
                  <ArrowDownToLine className="w-3.5 h-3.5" />
                  <span>{isSyncingMysql ? 'Pulling...' : 'Pull from Server'}</span>
                </button>
              </div>
            </div>

            {/* API Endpoint & Host Status */}
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs text-slate-500">
              <div className="flex items-center gap-2 w-full sm:max-w-md">
                <span className="text-[11px] font-medium text-slate-600 shrink-0">PHP API URL:</span>
                <input
                  type="text"
                  value={apiUrlInput}
                  onChange={(e) => setApiUrlInput(e.target.value)}
                  placeholder="/backend-php/api"
                  className="w-full px-2.5 py-1 text-xs font-mono bg-slate-50 border border-slate-200 rounded-md focus:bg-white focus:outline-none focus:ring-1 focus:ring-indigo-500"
                />
                <button
                  type="button"
                  onClick={handleSaveApiUrl}
                  className="px-2 py-1 text-[11px] font-semibold text-indigo-600 hover:text-indigo-800 cursor-pointer shrink-0"
                >
                  Save URL
                </button>
              </div>

              {mysqlStatus?.error ? (
                <div className="text-[11px] text-amber-800 bg-amber-50 px-3 py-1.5 rounded-md border border-amber-200 max-w-xl">
                  <div className="font-semibold">{mysqlStatus.error}</div>
                  {mysqlStatus.hint && <div className="text-amber-700 mt-0.5">{mysqlStatus.hint}</div>}
                </div>
              ) : mysqlStatus?.connected ? (
                <div className="text-[11px] text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-md border border-emerald-200">
                  {mysqlStatus.is_mysql === false
                    ? 'Active Node server persistence — ready for cross-device sync'
                    : 'Ready for live multi-user MySQL read/write queries'}
                </div>
              ) : null}
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Backup, Import & Clean State Actions */}
            <div className="bg-white rounded-xl border border-slate-200 p-6 space-y-4 shadow-2xs">
              <div className="flex items-center gap-2 text-slate-900 font-bold text-sm">
                <FileCode className="w-4 h-4 text-indigo-600" />
                <span>Database &amp; Data Operations</span>
              </div>
              <p className="text-xs text-slate-500 leading-relaxed">
                Backup school state, restore from external JSON files, export MySQL 8.0 scripts, or clear sample records to start with a fresh school.
              </p>

              <div className="space-y-2 pt-1">
                {/* Export JSON */}
                <button
                  type="button"
                  onClick={handleExportJSON}
                  className="w-full flex items-center justify-center gap-2 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg text-xs font-semibold cursor-pointer shadow-2xs transition"
                >
                  <FileJson className="w-4 h-4" />
                  <span>Export JSON Database Backup</span>
                </button>

                {/* Import JSON */}
                <button
                  type="button"
                  onClick={() => jsonInputRef.current?.click()}
                  className="w-full flex items-center justify-center gap-2 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-lg text-xs font-semibold cursor-pointer border border-slate-200 transition"
                >
                  <Upload className="w-4 h-4 text-indigo-600" />
                  <span>Restore Database from JSON</span>
                </button>

                {/* Download SQL Dump */}
                <button
                  type="button"
                  onClick={handleDownloadDump}
                  className="w-full flex items-center justify-center gap-2 py-2 bg-slate-50 hover:bg-slate-100 text-slate-700 rounded-lg text-xs font-medium cursor-pointer border border-slate-200 transition"
                >
                  <Download className="w-4 h-4 text-slate-500" />
                  <span>Download MySQL 8.0 Script (.sql)</span>
                </button>

                {/* Clear / Demo / Reset Actions */}
                <div className="pt-2 border-t border-slate-100 space-y-2">
                  <button
                    type="button"
                    onClick={handleClearSampleData}
                    className="w-full flex items-center justify-center gap-2 py-2 bg-rose-50 hover:bg-rose-100 text-rose-700 rounded-lg text-xs font-semibold cursor-pointer border border-rose-200 transition"
                  >
                    <Trash2 className="w-4 h-4 text-rose-600" />
                    <span>Clear All Demo Records &amp; Crest</span>
                  </button>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={handleLoadDemoData}
                      className="flex items-center justify-center gap-1.5 py-1.5 bg-slate-50 hover:bg-slate-100 text-slate-700 rounded-lg text-[11px] font-semibold cursor-pointer border border-slate-200 transition"
                    >
                      <RotateCcw className="w-3 h-3 text-indigo-600" />
                      <span>Load Demo</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleResetAllDefaults}
                      className="flex items-center justify-center gap-1.5 py-1.5 bg-slate-50 hover:bg-slate-100 text-slate-700 rounded-lg text-[11px] font-semibold cursor-pointer border border-slate-200 transition"
                    >
                      <RotateCcw className="w-3 h-3 text-rose-600" />
                      <span>Factory Reset</span>
                    </button>
                  </div>
                </div>
              </div>

              <div className="border-t border-slate-100 pt-3">
                <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block mb-2">
                  Active Database Tables
                </span>
                <div className="space-y-1.5 text-xs">
                  <div className="flex justify-between py-1 border-b border-slate-50 text-slate-600">
                    <span className="font-mono text-slate-900">academic_years</span>
                    <span className="font-mono font-bold text-indigo-600">{tableCounts.academicYears} rows</span>
                  </div>
                  <div className="flex justify-between py-1 border-b border-slate-50 text-slate-600">
                    <span className="font-mono text-slate-900">school_sections</span>
                    <span className="font-mono font-bold text-pink-600">{tableCounts.sections} rows</span>
                  </div>
                  <div className="flex justify-between py-1 border-b border-slate-50 text-slate-600">
                    <span className="font-mono text-slate-900">classes</span>
                    <span className="font-mono">{tableCounts.classes} rows</span>
                  </div>
                  <div className="flex justify-between py-1 border-b border-slate-50 text-slate-600">
                    <span className="font-mono text-slate-900">students (pupils)</span>
                    <span className="font-mono font-bold text-emerald-700">{tableCounts.students} rows</span>
                  </div>
                  <div className="flex justify-between py-1 border-b border-slate-50 text-slate-600">
                    <span className="font-mono text-slate-900">teachers</span>
                    <span className="font-mono">{tableCounts.teachers} rows</span>
                  </div>
                  <div className="flex justify-between py-1 border-b border-slate-50 text-slate-600">
                    <span className="font-mono text-slate-900">attendance</span>
                    <span className="font-mono">{tableCounts.attendance} rows</span>
                  </div>
                  <div className="flex justify-between py-1 text-slate-600">
                    <span className="font-mono text-slate-900">users</span>
                    <span className="font-mono">{tableCounts.users} rows</span>
                  </div>
                </div>
              </div>
            </div>

            {/* SQL Query Console */}
            <div className="lg:col-span-2 bg-white rounded-xl border border-slate-200 p-6 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="font-bold text-slate-900 text-sm">Interactive SQL Query Sandbox</h3>
                  <p className="text-xs text-slate-500">Run queries against the live relational school database</p>
                </div>
                <button
                  type="button"
                  onClick={() => void handleExecuteQuery()}
                  className="flex items-center gap-1.5 px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-xs font-semibold cursor-pointer shadow-2xs"
                >
                  <Play className="w-3.5 h-3.5" />
                  <span>Execute Query</span>
                </button>
              </div>

              <textarea
                value={sqlQuery}
                onChange={(e) => setSqlQuery(e.target.value)}
                rows={4}
                className="w-full p-3 font-mono text-xs bg-slate-950 text-emerald-400 rounded-lg focus:outline-none border border-slate-800"
                placeholder="SELECT * FROM students; OR SHOW TABLES;"
              />

              {queryResult && (
                <div className="space-y-2">
                  <div className="text-xs font-medium text-slate-600">{queryResult.message}</div>
                  <div className="max-h-60 overflow-auto border border-slate-200 rounded-lg">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead>
                        <tr className="bg-slate-100 text-slate-700 font-mono text-[11px]">
                          {queryResult.columns.map((c) => (
                            <th key={c} className="py-2 px-3 border-b border-slate-200">
                              {c}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 font-mono text-[11px]">
                        {queryResult.rows.map((row, idx) => (
                          <tr key={idx} className="hover:bg-slate-50">
                            {queryResult.columns.map((col) => (
                              <td key={col} className="py-1.5 px-3 text-slate-800 whitespace-nowrap">
                                {String(row[col] ?? 'NULL')}
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      <AdminPasswordConfirmModal
        isOpen={showResetConfirmModal || pendingDbAction !== null}
        title={pendingDbAction ? pendingDbAction.title : 'Reset Demo Data to Clean State'}
        description={
          pendingDbAction
            ? pendingDbAction.description
            : 'This clears sample school learners, marks, and demo records so the school starts clean. Enter your administrator password to confirm.'
        }
        confirmLabel={pendingDbAction ? pendingDbAction.confirmLabel : 'Clear & Reset'}
        onClose={() => {
          setShowResetConfirmModal(false);
          setPendingDbAction(null);
        }}
        onVerified={() => {
          if (pendingDbAction) {
            pendingDbAction.action();
            setPendingDbAction(null);
          } else {
            dbStore.clearSampleData();
            onDatabaseChanged?.();
            setNotification('Institutional records wiped and reset.');
            setTimeout(() => setNotification(null), 4000);
          }
        }}
      />
    </div>
  );
};
