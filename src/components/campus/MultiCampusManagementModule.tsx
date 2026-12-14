import React, { useState, useEffect, useCallback } from 'react';
import {
  Building2,
  Plus,
  Edit,
  Trash2,
  CheckCircle2,
  AlertCircle,
  GraduationCap,
  Award,
  MapPin,
  Phone,
  X,
  Lock,
  ShieldCheck,
  UserPlus,
  KeyRound,
  RefreshCw,
  Copy,
  Check,
} from 'lucide-react';
import { dbStore } from '../../services/dbStore';
import { apiClient } from '../../services/apiClient';
import { SchoolCampus, CurriculumSystem, SchoolClass, Student } from '../../types';
import { useAuth } from '../../context/AuthContext';
import { hasCrossCampusAuthority } from '../../utils/campusScope';

interface RemoteTenantStats {
  student_count: number;
  teacher_count: number;
  class_count: number;
  user_count: number;
  admin_usernames?: string[];
}

export const MultiCampusManagementModule: React.FC = () => {
  const { currentUser, switchActiveTenant } = useAuth();
  const isSuperadmin = hasCrossCampusAuthority(currentUser);
  const canEditOwnCampus = isSuperadmin || currentUser?.role === 'admin';

  const [campuses, setCampuses] = useState<SchoolCampus[]>(() => dbStore.getCampuses());
  const [activeCampusId, setActiveCampusId] = useState<string>(() => dbStore.getActiveCampusId());
  const [classes, setClasses] = useState<SchoolClass[]>(() => dbStore.getClasses());
  const [students, setStudents] = useState<Student[]>(() => dbStore.getStudents());
  const [remoteStatsByCampus, setRemoteStatsByCampus] = useState<Record<string, RemoteTenantStats>>({});
  const [notification, setNotification] = useState<string | null>(null);
  const [errorNotice, setErrorNotice] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingCampusId, setDeletingCampusId] = useState<string | null>(null);
  const [switchingCampusId, setSwitchingCampusId] = useState<string | null>(null);
  const [onboardedCredentials, setOnboardedCredentials] = useState<{
    schoolName: string;
    schoolCode: string;
    username: string;
    password: string;
  } | null>(null);
  const [copiedCreds, setCopiedCreds] = useState(false);

  // Modal State
  const [showModal, setShowModal] = useState(false);
  const [editingCampus, setEditingCampus] = useState<SchoolCampus | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);

  // School / Campus Form Fields
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [campusType, setCampusType] = useState<SchoolCampus['campus_type']>('Secondary');
  const [curriculumSystem, setCurriculumSystem] = useState<CurriculumSystem>('National_9_Point');
  const [principalName, setPrincipalName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [address, setAddress] = useState('');
  const [totalCapacity, setTotalCapacity] = useState<number>(300);
  const [status, setStatus] = useState<'active' | 'inactive'>('active');
  const [description, setDescription] = useState('');
  const [motto, setMotto] = useState('');
  const [centerNo, setCenterNo] = useState('');
  const [academicYear, setAcademicYear] = useState('2026');
  const [currentTerm, setCurrentTerm] = useState('Term 1 2026');
  const [currencyCode, setCurrencyCode] = useState<'ZMW' | 'USD' | 'GBP' | 'ZAR' | 'KES'>('ZMW');
  const [subscriptionPlan, setSubscriptionPlan] = useState<'starter' | 'standard' | 'pro' | 'enterprise'>('standard');
  const [hasBoardingService, setHasBoardingService] = useState(true);
  const [hasMealCardService, setHasMealCardService] = useState(true);
  const [hasTransportService, setHasTransportService] = useState(true);

  // Initial School Administrator Account Fields (used during SaaS Tenant Onboarding)
  const [adminFullName, setAdminFullName] = useState('');
  const [adminUsername, setAdminUsername] = useState('');
  const [adminEmail, setAdminEmail] = useState('');
  const [adminPassword, setAdminPassword] = useState('');

  const refresh = useCallback(() => {
    setCampuses(dbStore.getCampuses());
    setActiveCampusId(dbStore.getActiveCampusId());
    setClasses(dbStore.getClasses());
    setStudents(dbStore.getStudents());
  }, []);

  const loadRemoteTenantStats = useCallback(async () => {
    const res = await apiClient.fetchTenants();
    if (res.reachable && res.success && Array.isArray(res.tenants)) {
      const statsMap: Record<string, RemoteTenantStats> = {};
      for (const t of res.tenants) {
        if (t && t.campus_id && t.stats) {
          statsMap[String(t.campus_id)] = t.stats;
        }
      }
      setRemoteStatsByCampus(statsMap);
    }
  }, []);

  useEffect(() => {
    const unsub = dbStore.subscribe(refresh);
    void loadRemoteTenantStats();
    return unsub;
  }, [refresh, loadRemoteTenantStats]);

  const handleSelectActiveCampus = async (campusId: string) => {
    if (!isSuperadmin) {
      setErrorNotice('Only Platform Superadmins can switch between school tenants.');
      setTimeout(() => setErrorNotice(null), 3500);
      return;
    }
    setSwitchingCampusId(campusId);
    setErrorNotice(null);
    try {
      await switchActiveTenant(campusId);
      refresh();
      await loadRemoteTenantStats();
      const c = dbStore.getCampuses().find((item) => item.campus_id === campusId);
      setNotification(
        c
          ? `Switched isolated workspace to: ${c.name} (${c.code})`
          : 'Switched to Enterprise Overview (All Schools)'
      );
      setTimeout(() => setNotification(null), 3500);
    } finally {
      setSwitchingCampusId(null);
    }
  };

  const handleOpenAdd = () => {
    if (!isSuperadmin) return;
    setEditingCampus(null);
    setModalError(null);
    setName('');
    setCode('');
    setCampusType('Secondary');
    setCurriculumSystem('National_9_Point');
    setPrincipalName('');
    setPhone('');
    setEmail('');
    setAddress('');
    setTotalCapacity(400);
    setStatus('active');
    setDescription('');
    setMotto('Strive for Excellence, Knowledge and Integrity');
    setCenterNo('');
    const sys = dbStore.getSystemInfo();
    setAcademicYear(sys.academic_year || String(new Date().getFullYear()));
    setCurrentTerm(sys.current_term || `Term 1 ${new Date().getFullYear()}`);
    setCurrencyCode('ZMW');
    setSubscriptionPlan('standard');
    setHasBoardingService(false);
    setHasMealCardService(true);
    setHasTransportService(true);
    setAdminFullName('');
    setAdminUsername('');
    setAdminEmail('');
    setAdminPassword('');
    setShowModal(true);
  };

  const handleOpenEdit = (c: SchoolCampus) => {
    if (!canEditOwnCampus) return;
    setEditingCampus(c);
    setModalError(null);
    setName(c.name);
    setCode(c.code);
    setCampusType(c.campus_type);
    setCurriculumSystem(c.curriculum_system);
    setPrincipalName(c.principal_name);
    setPhone(c.phone);
    setEmail(c.email);
    setAddress(c.address);
    setTotalCapacity(c.total_capacity);
    setStatus(c.status);
    setDescription(c.description || '');
    setMotto(c.motto || '');
    setCenterNo(c.center_no || '');
    setAcademicYear(c.academic_year || dbStore.getSystemInfo().academic_year || '2026');
    setCurrentTerm(c.current_term || dbStore.getSystemInfo().current_term || 'Term 1 2026');
    setHasBoardingService(c.has_boarding_service !== false);
    setHasMealCardService(c.has_meal_card_service !== false);
    setHasTransportService(c.has_transport_service !== false);
    setShowModal(true);
  };

  const getCurrencySymbol = (cCode: string): string => {
    if (cCode === 'USD') return '$';
    if (cCode === 'GBP') return '£';
    if (cCode === 'ZAR') return 'R';
    if (cCode === 'KES') return 'KSh';
    return 'K';
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setModalError(null);
    if (!name.trim() || !code.trim()) {
      setModalError('School name and unique school code are required.');
      return;
    }

    if (editingCampus) {
      setIsSubmitting(true);
      try {
        const updatePayload = {
          name: name.trim(),
          code: code.trim().toUpperCase(),
          campus_type: campusType,
          curriculum_system: curriculumSystem,
          principal_name: principalName.trim(),
          phone: phone.trim(),
          email: email.trim(),
          address: address.trim(),
          total_capacity: Number(totalCapacity) || 100,
          status,
          description: description.trim(),
          motto: motto.trim(),
          center_no: centerNo.trim(),
          has_boarding_service: hasBoardingService,
          has_meal_card_service: hasMealCardService,
          has_transport_service: hasTransportService,
        };
        if (isSuperadmin) {
          const remoteUpdate = await apiClient.updateSchoolTenant(editingCampus.campus_id, updatePayload);
          if (remoteUpdate.reachable && !remoteUpdate.success) {
            setModalError(remoteUpdate.message || 'Failed to update school profile on server.');
            return;
          }
        }
        dbStore.updateCampus(editingCampus.campus_id, updatePayload);
        refresh();
        await loadRemoteTenantStats();
        setShowModal(false);
        setNotification(`Updated school profile: ${name.trim()}`);
        setTimeout(() => setNotification(null), 3500);
      } finally {
        setIsSubmitting(false);
      }
      return;
    }

    // Onboarding new isolated school tenant (Superadmin-only)
    if (!isSuperadmin) {
      setModalError('Only Platform Superadmins can onboard a new school tenant.');
      return;
    }
    const cleanAdminUser = adminUsername.trim().toLowerCase();
    if (!/^[a-zA-Z0-9._-]{3,40}$/.test(cleanAdminUser)) {
      setModalError('School Admin username must be 3-40 characters (letters, numbers, dot, underscore, or hyphen).');
      return;
    }
    if (adminPassword.trim().length < 6) {
      setModalError('Initial School Admin password must be at least 6 characters.');
      return;
    }

    setIsSubmitting(true);
    try {
      const currencySymbol = getCurrencySymbol(currencyCode);
      const serverRes = await apiClient.onboardSchoolTenant({
        name: name.trim(),
        code: code.trim().toUpperCase(),
        campus_type: campusType,
        curriculum_system: curriculumSystem,
        motto: motto.trim() || 'Excellence & Integrity',
        center_no: centerNo.trim(),
        description: description.trim(),
        total_capacity: Number(totalCapacity) || 300,
        address: address.trim(),
        phone: phone.trim(),
        email: email.trim(),
        principal_name: principalName.trim() || adminFullName.trim(),
        academic_year: academicYear.trim() || '2026',
        current_term: currentTerm.trim() || 'Term 1 2026',
        currency_code: currencyCode,
        currency_symbol: currencySymbol,
        subscription_plan: subscriptionPlan,
        has_boarding_service: hasBoardingService,
        has_meal_card_service: hasMealCardService,
        has_transport_service: hasTransportService,
        admin_full_name: adminFullName.trim() || `${name.trim()} Administrator`,
        admin_username: cleanAdminUser,
        admin_email: adminEmail.trim() || undefined,
        admin_password: adminPassword.trim(),
      });

      if (serverRes.reachable) {
        if (!serverRes.success || !serverRes.campus) {
          setModalError(serverRes.message || 'Failed to onboard new school tenant.');
          return;
        }
        await switchActiveTenant(serverRes.campus.campus_id);
        refresh();
        await loadRemoteTenantStats();
        setOnboardedCredentials({
          schoolName: serverRes.campus.name,
          schoolCode: serverRes.campus.code,
          username: cleanAdminUser,
          password: adminPassword.trim(),
        });
        setCopiedCreds(false);
        setShowModal(false);
        setNotification(
          `Onboarded isolated tenant "${serverRes.campus.name}" (${serverRes.campus.code}) with admin "${cleanAdminUser}".`
        );
        setTimeout(() => setNotification(null), 5000);
        return;
      }

      // Offline / local fallback
      const onboarded = dbStore.onboardSchoolTenant({
        name: name.trim(),
        code: code.trim().toUpperCase(),
        campus_type: campusType,
        curriculum_system: curriculumSystem,
        principal_name: principalName.trim() || adminFullName.trim() || 'Principal',
        phone: phone.trim(),
        email: email.trim() || adminEmail.trim(),
        address: address.trim(),
        motto: motto.trim(),
        academic_year: academicYear.trim() || '2026',
        current_term: currentTerm.trim() || 'Term 1 2026',
        currency_code: currencyCode,
        currency_symbol: currencySymbol,
        subscription_plan: subscriptionPlan,
        has_boarding_service: hasBoardingService,
        has_meal_card_service: hasMealCardService,
        has_transport_service: hasTransportService,
        admin_username: cleanAdminUser,
        admin_password: adminPassword.trim(),
        admin_full_name: adminFullName.trim() || `${name.trim()} Administrator`,
        admin_email: adminEmail.trim() || undefined,
      });
      dbStore.setActiveCampusId(onboarded.campus.campus_id);
      refresh();
      setOnboardedCredentials({
        schoolName: onboarded.campus.name,
        schoolCode: onboarded.campus.code,
        username: onboarded.adminUser.username,
        password: adminPassword.trim(),
      });
      setCopiedCreds(false);
      setShowModal(false);
      setNotification(
        `Onboarded isolated tenant "${onboarded.campus.name}" (${onboarded.campus.code}) with admin "${onboarded.adminUser.username}".`
      );
      setTimeout(() => setNotification(null), 5000);
    } catch (err: any) {
      setModalError(err?.message || 'Unable to onboard school tenant.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async (c: SchoolCampus) => {
    if (!isSuperadmin) return;
    if (campuses.length <= 1 || campuses[0]?.campus_id === c.campus_id) {
      setErrorNotice('Cannot delete the primary platform school workspace.');
      setTimeout(() => setErrorNotice(null), 3500);
      return;
    }
    if (confirmDeleteId !== c.campus_id) {
      setConfirmDeleteId(c.campus_id);
      return;
    }
    setDeletingCampusId(c.campus_id);
    try {
      const remoteDel = await apiClient.deleteSchoolTenant(c.campus_id);
      if (remoteDel.reachable && !remoteDel.success) {
        setErrorNotice(remoteDel.message || 'Unable to remove school tenant.');
        setConfirmDeleteId(null);
        setTimeout(() => setErrorNotice(null), 4000);
        return;
      }
      const localRes = dbStore.deleteCampus(c.campus_id);
      setConfirmDeleteId(null);
      if (!localRes.success) {
        setErrorNotice(localRes.message);
        setTimeout(() => setErrorNotice(null), 4000);
        return;
      }
      refresh();
      await loadRemoteTenantStats();
      setNotification(`Removed school tenant: ${c.name}`);
      setTimeout(() => setNotification(null), 3500);
    } finally {
      setDeletingCampusId(null);
    }
  };

  const getCurriculumLabel = (sys: CurriculumSystem | string) => {
    switch (sys) {
      case 'National_9_Point':
      case 'ZAMBIAN_ECZ':
        return 'National ECZ (9-Point Scale)';
      case 'Cambridge_IGCSE':
      case 'CAMBRIDGE_IGCSE':
        return 'Cambridge IGCSE (A*-G)';
      case 'CBC_Competency':
        return 'CBC Competency-Based (EE-BE)';
      case 'GPA_4_Scale':
        return 'GPA Collegiate (4.0 Scale)';
      default:
        return sys;
    }
  };

  const getCurriculumColor = (sys: CurriculumSystem | string) => {
    switch (sys) {
      case 'National_9_Point':
      case 'ZAMBIAN_ECZ':
        return 'bg-indigo-50 text-indigo-700 border-indigo-200';
      case 'Cambridge_IGCSE':
      case 'CAMBRIDGE_IGCSE':
        return 'bg-purple-50 text-purple-700 border-purple-200';
      case 'CBC_Competency':
        return 'bg-emerald-50 text-emerald-700 border-emerald-200';
      case 'GPA_4_Scale':
        return 'bg-amber-50 text-amber-700 border-amber-200';
      default:
        return 'bg-slate-50 text-slate-700 border-slate-200';
    }
  };

  return (
    <div className="space-y-6">
      {/* Notifications */}
      {notification && (
        <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl text-xs flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span className="font-medium">{notification}</span>
        </div>
      )}

      {errorNotice && (
        <div className="p-3 bg-rose-50 border border-rose-200 text-rose-800 rounded-xl text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
          <span className="font-medium">{errorNotice}</span>
        </div>
      )}

      {onboardedCredentials && (
        <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-2xl text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="flex items-center gap-2 font-bold text-emerald-950">
              <KeyRound className="w-4 h-4 text-emerald-700 shrink-0" />
              <span>
                School Admin Handoff Credentials · {onboardedCredentials.schoolName} ({onboardedCredentials.schoolCode})
              </span>
            </div>
            <div className="font-mono text-emerald-900 flex flex-wrap gap-x-4 gap-y-1">
              <span>
                Username: <strong>{onboardedCredentials.username}</strong>
              </span>
              <span>
                Initial Password: <strong>{onboardedCredentials.password}</strong>
              </span>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                const text = `School: ${onboardedCredentials.schoolName} (${onboardedCredentials.schoolCode})\nUsername: ${onboardedCredentials.username}\nPassword: ${onboardedCredentials.password}`;
                void navigator.clipboard?.writeText(text);
                setCopiedCreds(true);
                setTimeout(() => setCopiedCreds(false), 2500);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white font-semibold cursor-pointer whitespace-nowrap"
            >
              {copiedCreds ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copiedCreds ? 'Copied' : 'Copy Credentials'}</span>
            </button>
            <button
              type="button"
              onClick={() => setOnboardedCredentials(null)}
              className="p-1.5 rounded-lg text-emerald-700 hover:bg-emerald-100 cursor-pointer"
              title="Dismiss"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Header Workspace Banner */}
      <div className="bg-slate-900 text-white rounded-2xl border border-slate-800 p-6 sm:p-8">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="flex items-center gap-2 text-xs font-mono text-emerald-300 uppercase tracking-wider">
              <Building2 className="w-4 h-4" />
              <span>Multi-Tenant SaaS School Isolation</span>
              <span>·</span>
              <span>{isSuperadmin ? 'Platform Superadmin Console' : 'Single-School Pinned Tenant'}</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-bold tracking-tight">
              {isSuperadmin
                ? 'Multi-School Tenant Directory & Workspace Switcher'
                : 'School Campus Profile & Isolated Workspace'}
            </h2>
            <p className="text-xs sm:text-sm text-slate-300 max-w-2xl leading-relaxed">
              {isSuperadmin
                ? 'Provision isolated school tenants with dedicated School Admin credentials, distinct grading scales, private financial ledgers, and per-school branding. Switch workspaces safely without data leakage.'
                : 'Your account is strictly scoped to your assigned school tenant. Academic records, student directories, settings, and ledgers are isolated from other schools on the platform.'}
            </p>
          </div>

          <div className="shrink-0">
            {isSuperadmin ? (
              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  disabled={switchingCampusId !== null}
                  onClick={() => void handleSelectActiveCampus('all')}
                  className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer border whitespace-nowrap shrink-0 ${
                    activeCampusId === 'all'
                      ? 'bg-emerald-600 text-white border-emerald-500'
                      : 'bg-slate-800 hover:bg-slate-700 text-white border-slate-700'
                  }`}
                >
                  {switchingCampusId === 'all' ? 'Switching...' : 'Enterprise Overview (All Schools)'}
                </button>
                <button
                  type="button"
                  onClick={handleOpenAdd}
                  className="flex items-center gap-2 px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Plus className="w-4 h-4" />
                  <span>Onboard New School</span>
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-2 px-3.5 py-2 bg-slate-800 border border-slate-700 rounded-xl text-slate-200 text-xs font-semibold whitespace-nowrap shrink-0">
                <Lock className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>Pinned Tenant Scope · Superadmin Required to Add Schools</span>
              </div>
            )}
          </div>
        </div>

        {/* Summary Metrics */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-6 pt-6 border-t border-slate-800 text-xs">
          <div className="p-3 bg-slate-800/70 rounded-xl border border-slate-700/80">
            <span className="text-slate-400 block text-[11px]">Visible Tenants</span>
            <span className="text-lg font-bold font-mono tabular-nums text-white mt-0.5 block">
              {campuses.length} {campuses.length === 1 ? 'School' : 'Schools'}
            </span>
          </div>
          <div className="p-3 bg-slate-800/70 rounded-xl border border-slate-700/80">
            <span className="text-slate-400 block text-[11px]">Active Workspace</span>
            <span className="text-xs font-bold font-mono text-emerald-300 mt-1 block truncate">
              {activeCampusId === 'all' && isSuperadmin
                ? 'All Campuses (Enterprise)'
                : campuses.find((c) => c.campus_id === activeCampusId)?.name || campuses[0]?.name || 'Primary School'}
            </span>
          </div>
          <div className="p-3 bg-slate-800/70 rounded-xl border border-slate-700/80">
            <span className="text-slate-400 block text-[11px]">Isolation Mode</span>
            <span className="text-xs font-bold font-mono text-indigo-300 mt-1 block">
              Strict Tenant Partitioning
            </span>
          </div>
          <div className="p-3 bg-slate-800/70 rounded-xl border border-slate-700/80">
            <span className="text-slate-400 block text-[11px]">Total Seat Capacity</span>
            <span className="text-lg font-bold font-mono tabular-nums text-white mt-0.5 block">
              {campuses.reduce((acc, c) => acc + (c.total_capacity || 0), 0)} Seats
            </span>
          </div>
        </div>
      </div>

      {/* Campuses Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {campuses.map((campus) => {
          const remoteStats = remoteStatsByCampus[campus.campus_id];
          const campusClasses = classes.filter((c) => c.campus_id === campus.campus_id);
          const campusStudents = students.filter(
            (s) => s.campus_id === campus.campus_id || campusClasses.some((c) => c.class_id === s.class_id)
          );
          const studentCount = remoteStats ? remoteStats.student_count : campusStudents.length;
          const classCount = remoteStats ? remoteStats.class_count : campusClasses.length;
          const isActiveScope = activeCampusId === campus.campus_id || (!isSuperadmin && campuses.length === 1);
          const capacityPct = campus.total_capacity
            ? Math.min(100, Math.round((studentCount / campus.total_capacity) * 100))
            : 0;
          const isSwitchingThis = switchingCampusId === campus.campus_id;

          return (
            <div
              key={campus.campus_id}
              className={`bg-white rounded-2xl border transition-all p-5 sm:p-6 space-y-4 flex flex-col justify-between ${
                isActiveScope
                  ? 'border-indigo-600 ring-2 ring-indigo-500/15'
                  : 'border-slate-200 hover:border-slate-300'
              }`}
            >
              <div className="space-y-3">
                {/* Top Strip */}
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs text-slate-600">
                    <span className="px-2 py-0.5 bg-slate-900 text-white rounded text-[11px] font-mono font-bold tracking-wider">
                      {campus.code}
                    </span>
                    <span className="font-semibold text-slate-700">{campus.campus_type}</span>
                    {campus.subscription_plan && (
                      <>
                        <span className="text-slate-300">·</span>
                        <span className="uppercase font-mono text-[10px] font-bold text-indigo-700">
                          {campus.subscription_plan}
                        </span>
                      </>
                    )}
                  </div>

                  {isActiveScope ? (
                    <span className="text-xs font-bold text-emerald-700 flex items-center gap-1 whitespace-nowrap">
                      <ShieldCheck className="w-3.5 h-3.5" />
                      <span>Active Tenant</span>
                    </span>
                  ) : isSuperadmin ? (
                    <button
                      type="button"
                      disabled={switchingCampusId !== null}
                      onClick={() => void handleSelectActiveCampus(campus.campus_id)}
                      className="px-2.5 py-1 text-xs font-semibold text-indigo-700 hover:bg-indigo-50 rounded-md transition-colors cursor-pointer border border-indigo-200 whitespace-nowrap shrink-0"
                    >
                      {isSwitchingThis ? 'Switching...' : 'Enter Workspace'}
                    </button>
                  ) : null}
                </div>

                {/* Title & Description */}
                <div>
                  <h3 className="text-base font-bold text-slate-900 leading-snug">{campus.name}</h3>
                  <p className="text-xs text-slate-500 mt-1 line-clamp-2">
                    {campus.description ||
                      campus.motto ||
                      'Isolated institutional school tenant with independent gradebooks, staff, and finance.'}
                  </p>
                </div>

                {/* Curriculum & Academic Track */}
                <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                  <span
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold border ${getCurriculumColor(
                      campus.curriculum_system
                    )}`}
                  >
                    <Award className="w-3.5 h-3.5 shrink-0" />
                    <span>{getCurriculumLabel(campus.curriculum_system)}</span>
                  </span>
                  {remoteStats?.admin_usernames && remoteStats.admin_usernames.length > 0 && (
                    <span className="text-[11px] text-slate-500 font-mono">
                      Admin: <strong className="text-slate-800">{remoteStats.admin_usernames[0]}</strong>
                    </span>
                  )}
                </div>

                {/* Contact & Leadership */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-slate-600 pt-2 border-t border-slate-100">
                  <div className="flex items-center gap-2">
                    <GraduationCap className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    <span className="truncate">
                      Head: <strong className="text-slate-800">{campus.principal_name || 'Principal'}</strong>
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Phone className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    <span className="font-mono tabular-nums text-slate-700">{campus.phone || 'Not set'}</span>
                  </div>
                  <div className="flex items-center gap-2 sm:col-span-2">
                    <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    <span className="truncate text-slate-600">{campus.address || 'Campus address not set'}</span>
                  </div>
                </div>

                {/* Enrollment Bar */}
                <div className="space-y-1.5 pt-2 border-t border-slate-100">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-500 tabular-nums">
                      Enrollment: <strong className="text-slate-900">{studentCount}</strong> learners ·{' '}
                      <strong className="text-slate-900">{classCount}</strong> classes
                    </span>
                    <span className="font-mono font-bold tabular-nums text-slate-700">
                      {studentCount} / {campus.total_capacity} ({capacityPct}%)
                    </span>
                  </div>
                  <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${
                        capacityPct > 90 ? 'bg-amber-500' : 'bg-indigo-600'
                      }`}
                      style={{ width: `${capacityPct}%` }}
                    />
                  </div>
                </div>
              </div>

              {/* Action Footer */}
              <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                {isSuperadmin ? (
                  <button
                    type="button"
                    disabled={switchingCampusId !== null}
                    onClick={() => void handleSelectActiveCampus(campus.campus_id)}
                    className={`flex-1 py-2 px-3 rounded-lg text-xs font-bold transition-colors cursor-pointer text-center whitespace-nowrap ${
                      isActiveScope
                        ? 'bg-indigo-50 text-indigo-700 border border-indigo-200'
                        : 'bg-slate-900 hover:bg-slate-800 text-white'
                    }`}
                  >
                    {isSwitchingThis
                      ? 'Loading School Data...'
                      : isActiveScope
                      ? 'Active Workspace'
                      : 'Switch To This School'}
                  </button>
                ) : (
                  <div className="flex-1 py-2 px-3 rounded-lg text-xs font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200 flex items-center justify-center gap-1.5">
                    <Lock className="w-3.5 h-3.5 shrink-0" />
                    <span>Your Assigned School</span>
                  </div>
                )}

                {canEditOwnCampus && (
                  <>
                    <button
                      type="button"
                      onClick={() => handleOpenEdit(campus)}
                      className="p-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-semibold transition-colors cursor-pointer shrink-0"
                      title="Edit School Profile"
                    >
                      <Edit className="w-3.5 h-3.5" />
                    </button>

                    {isSuperadmin && campuses.length > 1 && campuses[0]?.campus_id !== campus.campus_id && (
                      confirmDeleteId === campus.campus_id ? (
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            disabled={deletingCampusId === campus.campus_id}
                            onClick={() => void handleDelete(campus)}
                            className="px-2 py-1.5 bg-rose-600 hover:bg-rose-700 disabled:opacity-60 text-white rounded-lg text-[11px] font-bold cursor-pointer whitespace-nowrap"
                          >
                            {deletingCampusId === campus.campus_id ? 'Removing...' : 'Confirm'}
                          </button>
                          <button
                            type="button"
                            disabled={deletingCampusId === campus.campus_id}
                            onClick={() => setConfirmDeleteId(null)}
                            className="px-2 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-600 rounded-lg text-[11px] font-semibold cursor-pointer whitespace-nowrap"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => void handleDelete(campus)}
                          className="p-2 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer shrink-0"
                          title="Delete School Tenant"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )
                    )}
                  </>
                )}
              </div>
            </div>
          );
        })}

        {/* Superadmin Onboarding Card */}
        {isSuperadmin && (
          <button
            type="button"
            onClick={handleOpenAdd}
            className="bg-slate-50/70 hover:bg-indigo-50/50 rounded-2xl border-2 border-dashed border-slate-300 hover:border-indigo-400 transition-all p-6 flex flex-col items-center justify-center text-center gap-3 min-h-[260px] cursor-pointer group"
          >
            <div className="w-12 h-12 rounded-2xl bg-white border border-slate-200 group-hover:border-indigo-300 group-hover:bg-indigo-600 text-indigo-600 group-hover:text-white flex items-center justify-center transition-colors">
              <UserPlus className="w-6 h-6" />
            </div>
            <div className="space-y-1 max-w-xs">
              <h3 className="text-sm font-bold text-slate-900 group-hover:text-indigo-900">
                Onboard Another School Tenant
              </h3>
              <p className="text-xs text-slate-500">
                Provision a separate school workspace with its own admin login, academic calendar, grading scale, and private data partition.
              </p>
            </div>
            <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-indigo-600 group-hover:bg-indigo-500 text-white text-xs font-bold whitespace-nowrap">
              <Plus className="w-3.5 h-3.5" />
              <span>Onboard School</span>
            </span>
          </button>
        )}
      </div>

      {/* Multi-Curriculum Comparison Matrix */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-100">
          <div>
            <h3 className="font-bold text-slate-900 text-sm">Supported Academic Grading Standards</h3>
            <p className="text-xs text-slate-500">
              Each school tenant maintains its own isolated grading policy, columns, and curriculum track.
            </p>
          </div>
          <span className="px-2.5 py-1 bg-indigo-50 border border-indigo-200 text-indigo-700 text-xs font-bold rounded-lg font-mono tabular-nums whitespace-nowrap">
            4 TRACK PROFILES
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 text-xs">
          <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="font-bold text-indigo-900">National 9-Point</span>
              <span className="text-[10px] font-mono font-bold bg-indigo-100 text-indigo-800 px-1.5 py-0.5 rounded">ECZ</span>
            </div>
            <p className="text-[11px] text-slate-600 leading-relaxed">
              Standard 9-point scale used by secondary schools with best-6 subjects calculation.
            </p>
            <div className="space-y-1 font-mono tabular-nums text-[11px] text-slate-700 pt-1 border-t border-slate-200">
              <div className="flex justify-between"><span>75-100%</span><strong className="text-emerald-700">1 (Distinction)</strong></div>
              <div className="flex justify-between"><span>65-69%</span><strong className="text-blue-700">3 (Merit)</strong></div>
              <div className="flex justify-between"><span>50-54%</span><strong className="text-indigo-700">6 (Credit)</strong></div>
              <div className="flex justify-between"><span>40-44%</span><strong className="text-amber-700">8 (Pass)</strong></div>
              <div className="flex justify-between"><span>0-39%</span><strong className="text-rose-700">9 (Unsat.)</strong></div>
            </div>
          </div>

          <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="font-bold text-purple-900">Cambridge IGCSE</span>
              <span className="text-[10px] font-mono font-bold bg-purple-100 text-purple-800 px-1.5 py-0.5 rounded">GCE</span>
            </div>
            <p className="text-[11px] text-slate-600 leading-relaxed">
              International letter scales with A* honors and ungraded floor thresholds.
            </p>
            <div className="space-y-1 font-mono tabular-nums text-[11px] text-slate-700 pt-1 border-t border-slate-200">
              <div className="flex justify-between"><span>90-100%</span><strong className="text-emerald-700">A* (Outstanding)</strong></div>
              <div className="flex justify-between"><span>80-89%</span><strong className="text-emerald-700">A (Excellent)</strong></div>
              <div className="flex justify-between"><span>60-69%</span><strong className="text-blue-700">C (Good Pass)</strong></div>
              <div className="flex justify-between"><span>40-49%</span><strong className="text-amber-700">E (Adequate)</strong></div>
              <div className="flex justify-between"><span>0-19%</span><strong className="text-rose-700">U (Ungraded)</strong></div>
            </div>
          </div>

          <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="font-bold text-emerald-900">CBC Competency</span>
              <span className="text-[10px] font-mono font-bold bg-emerald-100 text-emerald-800 px-1.5 py-0.5 rounded">PRIMARY</span>
            </div>
            <p className="text-[11px] text-slate-600 leading-relaxed">
              Competency descriptors for holistic primary and early childhood evaluation.
            </p>
            <div className="space-y-1 font-mono tabular-nums text-[11px] text-slate-700 pt-1 border-t border-slate-200">
              <div className="flex justify-between"><span>80-100%</span><strong className="text-emerald-700">EE (Exceeding)</strong></div>
              <div className="flex justify-between"><span>65-79%</span><strong className="text-blue-700">ME (Meeting)</strong></div>
              <div className="flex justify-between"><span>50-64%</span><strong className="text-amber-700">AE (Approaching)</strong></div>
              <div className="flex justify-between"><span>0-49%</span><strong className="text-rose-700">BE (Below Expect.)</strong></div>
            </div>
          </div>

          <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="font-bold text-amber-900">GPA 4.0 Scale</span>
              <span className="text-[10px] font-mono font-bold bg-amber-100 text-amber-800 px-1.5 py-0.5 rounded">HONORS</span>
            </div>
            <p className="text-[11px] text-slate-600 leading-relaxed">
              Collegiate 4.0 grade-point scale for senior secondary and academy tracks.
            </p>
            <div className="space-y-1 font-mono tabular-nums text-[11px] text-slate-700 pt-1 border-t border-slate-200">
              <div className="flex justify-between"><span>95-100%</span><strong className="text-emerald-700">A+ (4.00)</strong></div>
              <div className="flex justify-between"><span>80-84%</span><strong className="text-blue-700">B (3.00)</strong></div>
              <div className="flex justify-between"><span>70-74%</span><strong className="text-indigo-700">C (2.00)</strong></div>
              <div className="flex justify-between"><span>60-69%</span><strong className="text-amber-700">D (1.00)</strong></div>
              <div className="flex justify-between"><span>0-59%</span><strong className="text-rose-700">F (0.00)</strong></div>
            </div>
          </div>
        </div>
      </div>

      {/* Add / Onboard / Edit School Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-xl border border-slate-200 max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                {editingCampus ? (
                  <Building2 className="w-5 h-5 text-indigo-600" />
                ) : (
                  <UserPlus className="w-5 h-5 text-indigo-600" />
                )}
                <h3 className="font-bold text-slate-900 text-sm">
                  {editingCampus ? 'Edit School Profile' : 'Onboard New Isolated School Tenant'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {modalError && (
              <div className="p-3 bg-rose-50 border border-rose-200 text-rose-800 rounded-xl text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                <span>{modalError}</span>
              </div>
            )}

            <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-slate-700 font-medium mb-1">Official School Name *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Lusaka Horizon Academy"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-slate-800 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                  />
                </div>

                <div>
                  <label className="block text-slate-700 font-medium mb-1">Unique School Code *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. LHA-01"
                    value={code}
                    onChange={(e) => setCode(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-slate-800 font-mono uppercase focus:outline-none focus:ring-1 focus:ring-indigo-500"
                  />
                </div>

                <div>
                  <label className="block text-slate-700 font-medium mb-1">School Level / Division *</label>
                  <select
                    value={campusType}
                    onChange={(e) => setCampusType(e.target.value as any)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-slate-800 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                  >
                    <option value="Secondary">Secondary School</option>
                    <option value="Primary">Primary School</option>
                    <option value="ECE">ECE / Early Childhood</option>
                    <option value="Technical / Vocational">Technical / STEM</option>
                    <option value="International">International Wing</option>
                  </select>
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-slate-700 font-medium mb-1">Curriculum Standard *</label>
                  <select
                    value={curriculumSystem}
                    onChange={(e) => setCurriculumSystem(e.target.value as any)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-slate-800 font-semibold focus:outline-none focus:ring-1 focus:ring-indigo-500"
                  >
                    <option value="National_9_Point">National ECZ (9-Point Scale · Grades 1-9)</option>
                    <option value="Cambridge_IGCSE">Cambridge IGCSE (A*, A, B, C, D, E, F, G, U)</option>
                    <option value="CBC_Competency">CBC Competency-Based (EE, ME, AE, BE)</option>
                    <option value="GPA_4_Scale">Collegiate GPA 4.0 Scale (Honors)</option>
                  </select>
                </div>

                {!editingCampus && (
                  <>
                    <div>
                      <label className="block text-slate-700 font-medium mb-1">Initial Academic Year</label>
                      <input
                        type="text"
                        placeholder="2026"
                        value={academicYear}
                        onChange={(e) => setAcademicYear(e.target.value)}
                        className="w-full px-3 py-2 border border-slate-300 rounded-lg text-slate-800 font-mono focus:outline-none focus:ring-1 focus:ring-indigo-500"
                      />
                    </div>

                    <div>
                      <label className="block text-slate-700 font-medium mb-1">Active Term Label</label>
                      <input
                        type="text"
                        placeholder="Term 1 2026"
                        value={currentTerm}
                        onChange={(e) => setCurrentTerm(e.target.value)}
                        className="w-full px-3 py-2 border border-slate-300 rounded-lg text-slate-800 font-mono focus:outline-none focus:ring-1 focus:ring-indigo-500"
                      />
                    </div>

                    <div>
                      <label className="block text-slate-700 font-medium mb-1">Billing Currency</label>
                      <select
                        value={currencyCode}
                        onChange={(e) => setCurrencyCode(e.target.value as any)}
                        className="w-full px-3 py-2 border border-slate-300 rounded-lg text-slate-800 font-mono focus:outline-none focus:ring-1 focus:ring-indigo-500"
                      >
                        <option value="ZMW">ZMW (K)</option>
                        <option value="USD">USD ($)</option>
                        <option value="GBP">GBP (£)</option>
                        <option value="ZAR">ZAR (R)</option>
                        <option value="KES">KES (KSh)</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-slate-700 font-medium mb-1">SaaS Plan Tier</label>
                      <select
                        value={subscriptionPlan}
                        onChange={(e) => setSubscriptionPlan(e.target.value as any)}
                        className="w-full px-3 py-2 border border-slate-300 rounded-lg text-slate-800 font-semibold focus:outline-none focus:ring-1 focus:ring-indigo-500"
                      >
                        <option value="starter">Starter</option>
                        <option value="standard">Standard</option>
                        <option value="pro">Pro</option>
                        <option value="enterprise">Enterprise</option>
                      </select>
                    </div>
                  </>
                )}

                <div>
                  <label className="block text-slate-700 font-medium mb-1">Principal / Headteacher Name</label>
                  <input
                    type="text"
                    placeholder="e.g. Mrs. M. Banda"
                    value={principalName}
                    onChange={(e) => setPrincipalName(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-slate-800 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                  />
                </div>

                <div>
                  <label className="block text-slate-700 font-medium mb-1">School Phone Number</label>
                  <input
                    type="text"
                    placeholder="e.g. +260 977 000 000"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-slate-800 font-mono focus:outline-none focus:ring-1 focus:ring-indigo-500"
                  />
                </div>

                <div>
                  <label className="block text-slate-700 font-medium mb-1">Official School Email</label>
                  <input
                    type="email"
                    placeholder="e.g. info@school.edu"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-slate-800 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                  />
                </div>

                <div>
                  <label className="block text-slate-700 font-medium mb-1">Student Capacity</label>
                  <input
                    type="number"
                    min="10"
                    max="20000"
                    value={totalCapacity}
                    onChange={(e) => setTotalCapacity(Number(e.target.value))}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-slate-800 font-mono tabular-nums focus:outline-none focus:ring-1 focus:ring-indigo-500"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-slate-700 font-medium mb-1">Physical Address</label>
                  <input
                    type="text"
                    placeholder="Plot / Road / District"
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-slate-800 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                  />
                </div>

                <div>
                  <label className="block text-slate-700 font-medium mb-1">School Motto</label>
                  <input
                    type="text"
                    placeholder="Excellence and Integrity"
                    value={motto}
                    onChange={(e) => setMotto(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-slate-800 italic focus:outline-none focus:ring-1 focus:ring-indigo-500"
                  />
                </div>

                <div>
                  <label className="block text-slate-700 font-medium mb-1">Centre / Reg. No.</label>
                  <input
                    type="text"
                    placeholder="CENTRE NO: RYN-001"
                    value={centerNo}
                    onChange={(e) => setCenterNo(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-slate-800 font-mono focus:outline-none focus:ring-1 focus:ring-indigo-500"
                  />
                </div>

                {/* Service Modules */}
                <div className="sm:col-span-2 p-3.5 bg-slate-50 border border-slate-200 rounded-xl space-y-2">
                  <label className="block text-slate-900 font-bold text-xs uppercase tracking-wider">
                    Enabled School Modules
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
                    <label className="flex items-center gap-2 font-semibold text-slate-800 cursor-pointer p-2 bg-white rounded-lg border border-slate-200">
                      <input
                        type="checkbox"
                        checked={hasBoardingService}
                        onChange={(e) => setHasBoardingService(e.target.checked)}
                        className="rounded text-indigo-600"
                      />
                      <span>Boarding / Hostels</span>
                    </label>
                    <label className="flex items-center gap-2 font-semibold text-slate-800 cursor-pointer p-2 bg-white rounded-lg border border-slate-200">
                      <input
                        type="checkbox"
                        checked={hasMealCardService}
                        onChange={(e) => setHasMealCardService(e.target.checked)}
                        className="rounded text-indigo-600"
                      />
                      <span>Meal Cards / Cafeteria</span>
                    </label>
                    <label className="flex items-center gap-2 font-semibold text-slate-800 cursor-pointer p-2 bg-white rounded-lg border border-slate-200">
                      <input
                        type="checkbox"
                        checked={hasTransportService}
                        onChange={(e) => setHasTransportService(e.target.checked)}
                        className="rounded text-indigo-600"
                      />
                      <span>Bus Transport Fleet</span>
                    </label>
                  </div>
                </div>

                {/* Initial School Admin Account (Onboarding only) */}
                {!editingCampus && (
                  <div className="sm:col-span-2 p-4 bg-indigo-50/70 border border-indigo-200 rounded-xl space-y-3">
                    <div className="flex items-center gap-2 text-indigo-950 font-bold text-xs uppercase tracking-wider">
                      <KeyRound className="w-4 h-4 text-indigo-600" />
                      <span>Initial School Administrator Login (Tenant-Pinned)</span>
                    </div>
                    <p className="text-[11px] text-indigo-900/80">
                      This user will have full administrative control inside <strong>{name || 'the new school'}</strong> and zero access to any other school tenant.
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-slate-700 font-medium mb-1">Admin Full Name</label>
                        <input
                          type="text"
                          placeholder="e.g. Chanda Mulenga"
                          value={adminFullName}
                          onChange={(e) => setAdminFullName(e.target.value)}
                          className="w-full px-3 py-2 border border-slate-300 bg-white rounded-lg text-slate-800 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                        />
                      </div>
                      <div>
                        <label className="block text-slate-700 font-medium mb-1">Admin Username *</label>
                        <input
                          type="text"
                          required
                          placeholder="e.g. lha_admin"
                          value={adminUsername}
                          onChange={(e) => setAdminUsername(e.target.value)}
                          className="w-full px-3 py-2 border border-slate-300 bg-white rounded-lg text-slate-800 font-mono focus:outline-none focus:ring-1 focus:ring-indigo-500"
                        />
                      </div>
                      <div>
                        <label className="block text-slate-700 font-medium mb-1">Admin Email</label>
                        <input
                          type="email"
                          placeholder="admin@newschool.edu"
                          value={adminEmail}
                          onChange={(e) => setAdminEmail(e.target.value)}
                          className="w-full px-3 py-2 border border-slate-300 bg-white rounded-lg text-slate-800 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                        />
                      </div>
                      <div>
                        <label className="block text-slate-700 font-medium mb-1">Initial Password (min 6 chars) *</label>
                        <input
                          type="password"
                          required
                          minLength={6}
                          placeholder="Enter strong password"
                          value={adminPassword}
                          onChange={(e) => setAdminPassword(e.target.value)}
                          className="w-full px-3 py-2 border border-slate-300 bg-white rounded-lg text-slate-800 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                        />
                      </div>
                    </div>
                  </div>
                )}

                <div className="sm:col-span-2">
                  <label className="block text-slate-700 font-medium mb-1">Notes &amp; Overview</label>
                  <textarea
                    rows={2}
                    placeholder="School profile summary..."
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-slate-800 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={() => setShowModal(false)}
                  className="px-4 py-2 border border-slate-300 rounded-lg font-medium text-slate-700 hover:bg-slate-50 transition cursor-pointer whitespace-nowrap"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-5 py-2 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 text-white font-semibold rounded-lg transition cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap"
                >
                  {isSubmitting && <RefreshCw className="w-3.5 h-3.5 animate-spin" />}
                  <span>
                    {editingCampus
                      ? 'Save School Profile'
                      : isSubmitting
                      ? 'Provisioning Tenant...'
                      : 'Provision Isolated School'}
                  </span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
