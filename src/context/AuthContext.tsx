import React, { createContext, useContext, useState, useEffect, useRef, useCallback } from 'react';
import { User, UserRole, Student, Teacher } from '../types';
import { dbStore } from '../services/dbStore';
import { apiClient, ActiveBackendMode } from '../services/apiClient';
import { AVATARS } from '../data/initialData';
import { hasCrossCampusAuthority } from '../utils/campusScope';

interface AuthContextType {
  currentUser: User | null;
  authenticatedUser: User | null;
  currentRole: UserRole;
  isLoggedIn: boolean;
  canSwitchRole: boolean;
  studentProfile?: Student;
  teacherProfile?: Teacher;
  parentChildren: Student[];
  selectedChildId: number | null;
  setSelectedChildId: (id: number) => void;
  avatarUrl: string;
  login: (username: string, pass: string, rememberMe?: boolean, campusId?: string) => Promise<{ success: boolean; error?: string }>;
  loginWithGoogle: (rememberMe?: boolean) => Promise<{ success: boolean; error?: string }>;
  logout: () => void;
  switchRoleQuick: (role: UserRole) => void;
  switchActiveTenant: (campusId: string) => Promise<void>;
  changePassword: (oldPass: string, newPass: string) => Promise<{ success: boolean; message: string }>;
  verifyActionPassword: (password: string) => Promise<{ valid: boolean; message?: string }>;
  createParentForStudent: (params: {
    studentId: number;
    fullName: string;
    username: string;
    email?: string;
    password: string;
  }) => Promise<{ success: boolean; message: string; createdUser?: User }>;
  isFirstLoginPromptOpen: boolean;
  dismissFirstLoginPrompt: (keepCurrent: boolean) => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

const AUTH_STORAGE_KEY = 'ryn_auth_user_id';
const STAFF_ROLES: UserRole[] = [
  'superadmin',
  'admin',
  'headteacher',
  'deputy_headteacher',
  'senior_teacher',
  'teacher',
];

function readStoredAuthUser(): User | null {
  if (typeof window === 'undefined') return null;
  try {
    const savedId = sessionStorage.getItem(AUTH_STORAGE_KEY) || localStorage.getItem(AUTH_STORAGE_KEY);
    if (!savedId) return null;
    const users = dbStore.getUsers();
    const match = users.find((u) => u && u.id === Number(savedId));
    if (!match || !match.role) return null;
    return match;
  } catch {
    return null;
  }
}

function persistAuthUserId(userId: number, rememberMe: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    if (rememberMe) {
      localStorage.setItem(AUTH_STORAGE_KEY, String(userId));
      sessionStorage.removeItem(AUTH_STORAGE_KEY);
    } else {
      sessionStorage.setItem(AUTH_STORAGE_KEY, String(userId));
      localStorage.removeItem(AUTH_STORAGE_KEY);
    }
    localStorage.removeItem('ryn_logged_out');
    localStorage.removeItem('educore_logged_out');
    localStorage.removeItem('educore_auth_user_id');
    sessionStorage.removeItem('educore_auth_user_id');
  } catch {
    // Ignore storage quota restrictions; in-memory React state + HttpOnly cookie keep session active
  }
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [authenticatedUser, setAuthenticatedUser] = useState<User | null>(() => {
    const initialUser = readStoredAuthUser();
    dbStore.setActiveUserScope(initialUser);
    return initialUser;
  });

  const [currentRole, setCurrentRole] = useState<UserRole>(() => {
    const u = readStoredAuthUser();
    return u ? u.role : 'admin';
  });

  const [currentUser, setCurrentUser] = useState<User | null>(() => readStoredAuthUser());
  const [isLoggedIn, setIsLoggedIn] = useState<boolean>(() => Boolean(readStoredAuthUser()));
  const [selectedChildId, setSelectedChildId] = useState<number | null>(null);
  const [isFirstLoginPromptOpen, setIsFirstLoginPromptOpen] = useState<boolean>(false);

  const checkFirstLoginPromptNeeded = useCallback((user: User | null | undefined, plainPass?: string): boolean => {
    if (!user) return false;
    if (user.password_changed || user.privileges?.password_changed || user.privileges?.first_login_acknowledged) {
      return false;
    }
    if (user.first_login === true) return true;
    if (plainPass && plainPass === 'password123') return true;
    if (user.privileges?.password_changed === false) return true;
    if (typeof user.password_hash === 'string' && user.password_hash === 'password123') return true;
    return false;
  }, []);

  const pushTimerRef = useRef<number | null>(null);
  const retryTimerRef = useRef<number | null>(null);
  const isPushingRef = useRef<boolean>(false);
  const pendingPushRef = useRef<boolean>(false);
  const lastServerUpdatedAtRef = useRef<string | null>(null);
  const hasExplicitLoginRef = useRef<boolean>(false);
  const authGenerationRef = useRef<number>(0);
  const sessionModeRef = useRef<ActiveBackendMode | 'local' | null>(null);
  const verifySessionPromiseRef = useRef<Promise<boolean> | null>(null);
  const firebaseUsedRef = useRef<boolean>(false);
  const lastSyncedJsonRef = useRef<string | null>(null);
  const authenticatedUserRef = useRef<User | null>(authenticatedUser);
  authenticatedUserRef.current = authenticatedUser;

  // Role switching is strictly restricted to authenticated superadmin and admin accounts
  const canSwitchRole = Boolean(
    authenticatedUser && (authenticatedUser.role === 'superadmin' || authenticatedUser.role === 'admin')
  );

  const handleUnauthorizedSession = useCallback(() => {
    hasExplicitLoginRef.current = false;
    sessionModeRef.current = null;
    apiClient.clearTokens();
    if (typeof window !== 'undefined') {
      try {
        sessionStorage.removeItem(AUTH_STORAGE_KEY);
        localStorage.removeItem(AUTH_STORAGE_KEY);
      } catch {
        // Ignore storage errors
      }
    }
    dbStore.setActiveUserScope(null);
    setAuthenticatedUser(null);
    setCurrentUser(null);
    setIsLoggedIn(false);
  }, []);

  /**
   * Verify with /me before ever logging a user out due to a 401 from background sync/pull.
   * Prevents transient startup races or offline-mode sessions from kicking the user out.
   */
  const confirmAndHandleUnauthorized = useCallback(async (): Promise<boolean> => {
    if (sessionModeRef.current === 'local') {
      return false;
    }
    if (verifySessionPromiseRef.current) {
      return verifySessionPromiseRef.current;
    }

    const genAtStart = authGenerationRef.current;
    const checkPromise = (async () => {
      try {
        const check = await apiClient.checkBackendSession();
        // If user explicitly logged in or out while verifying, abort
        if (authGenerationRef.current !== genAtStart) {
          return false;
        }
        if (sessionModeRef.current === 'local') {
          return false;
        }
        if (check.reachable && !check.authenticated) {
          handleUnauthorizedSession();
          return true;
        }
        return false;
      } finally {
        verifySessionPromiseRef.current = null;
      }
    })();

    verifySessionPromiseRef.current = checkPromise;
    return checkPromise;
  }, [handleUnauthorizedSession]);

  const pullLatestFromServer = useCallback(async (force = false, campusOverride?: string): Promise<{ unauthorized?: boolean }> => {
    if (sessionModeRef.current === 'local') {
      return {};
    }
    const genAtStart = authGenerationRef.current;
    const since = force ? undefined : (lastServerUpdatedAtRef.current || undefined);
    const activeAuth = authenticatedUserRef.current;
    const requestedCampus = campusOverride
      ? campusOverride
      : (hasCrossCampusAuthority(activeAuth) ? dbStore.getActiveCampusId() : undefined);
    const res = await apiClient.pullStateFromMysql(since, requestedCampus);
    if (authGenerationRef.current !== genAtStart) {
      return {};
    }
    if (res.unauthorized) {
      const didLogout = await confirmAndHandleUnauthorized();
      return didLogout ? { unauthorized: true } : {};
    }
    if (!res.success || res.unchanged || res.initialized === false || !res.data) {
      return {};
    }
    if (res.updated_at) {
      lastServerUpdatedAtRef.current = res.updated_at;
    }
    if (!force && (isPushingRef.current || pushTimerRef.current || pendingPushRef.current)) {
      return {};
    }
    dbStore.importFromMysqlData(res.data);
    try {
      lastSyncedJsonRef.current = JSON.stringify(dbStore.getState());
    } catch {
      lastSyncedJsonRef.current = null;
    }
    return {};
  }, [confirmAndHandleUnauthorized]);

  // Automatically sync local mutations back to server storage when authenticated online
  useEffect(() => {
    if (!isLoggedIn || !authenticatedUser || sessionModeRef.current === 'local') {
      dbStore.setAutoSyncCallback(null);
      return;
    }

    let disposed = false;
    const authRole = authenticatedUser.role;
    const isStaffAuth = STAFF_ROLES.includes(authRole);

    const flushPush = async () => {
      if (disposed || sessionModeRef.current === 'local') return;
      if (isPushingRef.current) {
        pendingPushRef.current = true;
        return;
      }
      isPushingRef.current = true;
      pendingPushRef.current = false;
      let shouldRetry = false;
      const genAtStart = authGenerationRef.current;

      try {
        if (isStaffAuth) {
          const currentSnapshot = dbStore.getState();
          let serializedSnapshot: string | null = null;
          try {
            serializedSnapshot = JSON.stringify(currentSnapshot);
          } catch {
            serializedSnapshot = null;
          }
          if (serializedSnapshot && serializedSnapshot === lastSyncedJsonRef.current) {
            return;
          }
          const pushRes = await apiClient.pushStateToMysql(currentSnapshot);
          if (disposed || authGenerationRef.current !== genAtStart) return;
          if (pushRes.unauthorized) {
            await confirmAndHandleUnauthorized();
            return;
          }
          if (pushRes.success) {
            if (serializedSnapshot) {
              lastSyncedJsonRef.current = serializedSnapshot;
            }
            if (pushRes.updated_at) {
              lastServerUpdatedAtRef.current = pushRes.updated_at;
            }
          } else {
            shouldRetry = true;
          }
        } else {
          const st = dbStore.getState();
          if (authRole === 'student') {
            const actRes = await apiClient.pushStudentActivity({
              homework_submissions: st.homework_submissions,
              online_exam_submissions: st.online_exam_submissions,
              student_topic_progress: st.student_topic_progress,
              jolly_phonics_plans: st.jolly_phonics_plans,
              live_lesson_attendance: st.live_lesson_attendance,
              live_lesson_join_requests: st.live_lesson_join_requests,
            });
            if (disposed || authGenerationRef.current !== genAtStart) return;
            if (actRes.unauthorized) {
              await confirmAndHandleUnauthorized();
              return;
            }
            if (actRes.success && actRes.updated_at) {
              lastServerUpdatedAtRef.current = actRes.updated_at;
            } else if (!actRes.success) {
              shouldRetry = true;
            }
          }

          const commRes = await apiClient.pushCommunicationActivity({
            internal_messages: st.internal_messages,
            parent_teacher_messages: authRole === 'parent' ? st.parent_teacher_messages : undefined,
            discussion_posts: st.discussion_posts,
            polls: st.polls,
            event_reminders: st.event_reminders,
            school_tasks: st.school_tasks,
          });
          if (disposed || authGenerationRef.current !== genAtStart) return;
          if (commRes.unauthorized) {
            await confirmAndHandleUnauthorized();
            return;
          }
          if (commRes.success) {
            if (commRes.updated_at) {
              lastServerUpdatedAtRef.current = commRes.updated_at;
            }
          } else {
            shouldRetry = true;
          }
        }
      } finally {
        isPushingRef.current = false;
        if (!disposed && authGenerationRef.current === genAtStart) {
          if (pendingPushRef.current) {
            pendingPushRef.current = false;
            pushTimerRef.current = window.setTimeout(() => {
              pushTimerRef.current = null;
              void flushPush();
            }, 150);
          } else if (shouldRetry) {
            if (retryTimerRef.current) {
              window.clearTimeout(retryTimerRef.current);
            }
            retryTimerRef.current = window.setTimeout(() => {
              retryTimerRef.current = null;
              void flushPush();
            }, 3500);
          }
        }
      }
    };

    dbStore.setAutoSyncCallback(() => {
      if (sessionModeRef.current === 'local') return;
      if (retryTimerRef.current) {
        window.clearTimeout(retryTimerRef.current);
        retryTimerRef.current = null;
      }
      if (isPushingRef.current) {
        pendingPushRef.current = true;
        return;
      }
      if (pushTimerRef.current) {
        window.clearTimeout(pushTimerRef.current);
      }
      const debounceMs = sessionModeRef.current === 'php' ? 900 : 500;
      pushTimerRef.current = window.setTimeout(() => {
        pushTimerRef.current = null;
        void flushPush();
      }, debounceMs);
    });

    return () => {
      disposed = true;
      dbStore.setAutoSyncCallback(null);
      pendingPushRef.current = false;
      if (pushTimerRef.current) {
        window.clearTimeout(pushTimerRef.current);
        pushTimerRef.current = null;
      }
      if (retryTimerRef.current) {
        window.clearTimeout(retryTimerRef.current);
        retryTimerRef.current = null;
      }
    };
  }, [isLoggedIn, authenticatedUser?.id, authenticatedUser?.role, confirmAndHandleUnauthorized]);

  // Restore server session & pull public branding + latest state on load
  useEffect(() => {
    let active = true;
    const startGen = authGenerationRef.current;

    (async () => {
      const brandingRes = await apiClient.fetchPublicBranding();
      if (!active || authGenerationRef.current !== startGen) return;
      if (brandingRes.system_info) {
        dbStore.applyPublicBranding(brandingRes.system_info);
      }

      const sessionRes = await apiClient.checkBackendSession();
      if (!active || authGenerationRef.current !== startGen || hasExplicitLoginRef.current) return;

      if (!sessionRes.reachable) {
        // Offline mode: keep any stored local session alive
        if (readStoredAuthUser()) {
          sessionModeRef.current = 'local';
        }
        return;
      }

      if (sessionRes.authenticated && sessionRes.user) {
        sessionModeRef.current = sessionRes.backend;
        let preMergedUser: User | null = null;
        if (sessionRes.initialized !== false) {
          await pullLatestFromServer(true);
        } else if (STAFF_ROLES.includes(sessionRes.user.role)) {
          preMergedUser = dbStore.upsertAuthenticatedUser(sessionRes.user);
          const seedRes = await apiClient.pushStateToMysql(dbStore.getState());
          if (seedRes.success && seedRes.updated_at) {
            lastServerUpdatedAtRef.current = seedRes.updated_at;
          }
        }
        if (!active || authGenerationRef.current !== startGen || hasExplicitLoginRef.current) return;
        const merged = preMergedUser || dbStore.upsertAuthenticatedUser(sessionRes.user);
        dbStore.setActiveUserScope(merged);
        setAuthenticatedUser(merged);
        setCurrentUser(merged);
        setCurrentRole((prev) => (hasExplicitLoginRef.current ? prev : merged.role));
        setIsLoggedIn(true);
        if (checkFirstLoginPromptNeeded(merged)) {
          setIsFirstLoginPromptOpen(true);
        }
        let rememberPref = true;
        try {
          rememberPref = typeof window !== 'undefined' && localStorage.getItem('ryn_remember_me') !== 'false';
        } catch {
          rememberPref = true;
        }
        persistAuthUserId(merged.id, rememberPref);
      } else {
        // Server is reachable and verified unauthenticated (and no explicit login happened since mount)
        if (!active || authGenerationRef.current !== startGen || hasExplicitLoginRef.current) return;
        handleUnauthorizedSession();
      }
    })();

    return () => {
      active = false;
    };
  }, [pullLatestFromServer, handleUnauthorizedSession]);

  // Refresh latest updates on tab return, window focus, pageshow, reconnect, and 6s delta polling
  useEffect(() => {
    if (!isLoggedIn || !authenticatedUser || sessionModeRef.current === 'local') return;

    const triggerPull = () => {
      if (
        sessionModeRef.current !== 'local' &&
        document.visibilityState === 'visible' &&
        !isPushingRef.current &&
        !pushTimerRef.current &&
        !pendingPushRef.current
      ) {
        void pullLatestFromServer(false);
      }
    };

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') triggerPull();
    };

    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('focus', triggerPull);
    window.addEventListener('pageshow', triggerPull);
    window.addEventListener('online', triggerPull);
    const pollMs = sessionModeRef.current === 'php' ? 20000 : 10000;
    const intervalId = window.setInterval(triggerPull, pollMs);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('focus', triggerPull);
      window.removeEventListener('pageshow', triggerPull);
      window.removeEventListener('online', triggerPull);
      window.clearInterval(intervalId);
    };
  }, [isLoggedIn, authenticatedUser?.id, pullLatestFromServer]);

  // Sync state on DB update when logged in
  const syncUserState = useCallback(() => {
    if (!authenticatedUser) return;
    const users = dbStore.getUsers();
    const refreshedAuth = users.find((u) => u.id === authenticatedUser.id);
    if (refreshedAuth) {
      setAuthenticatedUser(refreshedAuth);
    }
    if (currentUser) {
      const refreshedCurrent = users.find((u) => u.id === currentUser.id);
      if (refreshedCurrent) {
        setCurrentUser(refreshedCurrent);
      }
    }
  }, [authenticatedUser?.id, currentUser?.id]);

  useEffect(() => {
    syncUserState();
    return dbStore.subscribe(syncUserState);
  }, [currentRole, authenticatedUser?.id, syncUserState]);

  // Derived profiles
  const allStudents = dbStore.getStudents();
  const allTeachers = dbStore.getTeachers();

  const studentProfile = currentUser && currentUser.role === 'student'
    ? allStudents.find((s) => s.user_id === currentUser.id)
    : undefined;

  const teacherProfile = currentUser && currentUser.role === 'teacher'
    ? allTeachers.find((t) => t.user_id === currentUser.id)
    : undefined;

  const parentChildren = currentUser && currentUser.role === 'parent'
    ? dbStore.getSiblingStudents(currentUser.id)
    : [];

  useEffect(() => {
    if (parentChildren.length > 0 && !selectedChildId) {
      setSelectedChildId(parentChildren[0].student_id);
    }
  }, [parentChildren, selectedChildId]);

  let avatarUrl = AVATARS.crest;
  if (currentRole === 'superadmin' || currentRole === 'admin') avatarUrl = AVATARS.principal;
  else if (currentRole === 'headteacher' || currentRole === 'deputy_headteacher') avatarUrl = AVATARS.principal;
  else if (currentRole === 'senior_teacher' || currentRole === 'teacher') avatarUrl = AVATARS.teacherDefault;
  else if (currentRole === 'student') avatarUrl = AVATARS.studentDefault;
  else if (currentRole === 'parent') avatarUrl = AVATARS.principal;

  const login = async (
    usernameInput: string,
    passInput: string,
    rememberMe = false,
    campusId?: string
  ): Promise<{ success: boolean; error?: string }> => {
    const cleanUser = usernameInput.trim().toLowerCase();
    const selectedCampus = campusId && campusId.trim() && campusId.trim().toUpperCase() !== 'ALL' ? campusId.trim() : '';
    if (!cleanUser || !passInput) {
      return { success: false, error: 'Username and password are required.' };
    }

    const myLoginGen = ++authGenerationRef.current;

    // 1. Try live backend authentication first (PHP/MySQL or Node server store)
    const backendRes = await apiClient.loginBackend(usernameInput.trim(), passInput, rememberMe, selectedCampus || undefined);
    if (backendRes.reachable) {
      if (!backendRes.success || !backendRes.user) {
        return {
          success: false,
          error: backendRes.error || 'Invalid username or password.',
        };
      }

      hasExplicitLoginRef.current = true;
      sessionModeRef.current = backendRes.backend;
      let preMergedUser: User | null = null;

      if (selectedCampus && hasCrossCampusAuthority(backendRes.user)) {
        dbStore.setActiveCampusId(selectedCampus);
      }

      if (backendRes.initialized === false && STAFF_ROLES.includes(backendRes.user.role)) {
        // First time staff signs into fresh server store: include authenticated user then seed server
        preMergedUser = dbStore.upsertAuthenticatedUser(backendRes.user);
        const seedRes = await apiClient.pushStateToMysql(dbStore.getState());
        if (seedRes.unauthorized) {
          hasExplicitLoginRef.current = false;
          sessionModeRef.current = null;
          return {
            success: false,
            error: 'Server accepted login but rejected the session token on sync. Please verify server cookie/header configuration.',
          };
        }
        if (seedRes.success && seedRes.updated_at) {
          lastServerUpdatedAtRef.current = seedRes.updated_at;
        }
      } else {
        // Pull authoritative server records so this browser sees all changes across devices
        const pullStatus = await pullLatestFromServer(true, selectedCampus && hasCrossCampusAuthority(backendRes.user) ? selectedCampus : undefined);
        if (pullStatus.unauthorized) {
          hasExplicitLoginRef.current = false;
          sessionModeRef.current = null;
          return {
            success: false,
            error: 'Server accepted login but rejected the session token on sync. Please verify server cookie/header configuration.',
          };
        }
      }

      if (authGenerationRef.current !== myLoginGen) {
        return { success: false, error: 'Login superseded by a newer request.' };
      }

      const merged = preMergedUser || dbStore.upsertAuthenticatedUser(backendRes.user);
      dbStore.setActiveUserScope(merged);
      if (selectedCampus && hasCrossCampusAuthority(merged)) {
        dbStore.setActiveCampusId(selectedCampus);
      }
      setAuthenticatedUser(merged);
      setCurrentUser(merged);
      setCurrentRole(merged.role);
      setIsLoggedIn(true);
      setIsFirstLoginPromptOpen(checkFirstLoginPromptNeeded(merged, passInput));
      persistAuthUserId(merged.id, rememberMe);
      return { success: true };
    }

    // 2. Offline / local fallback: exact match by username, email, or Admission No
    const users = dbStore.getUsers();
    const students = dbStore.getStudents();
    const teachers = dbStore.getTeachers();
    const matchesSelectedTenant = (record: { campus_id?: string } | User) =>
      !selectedCampus ||
      hasCrossCampusAuthority(record as User) ||
      !record.campus_id ||
      String(record.campus_id) === selectedCampus;

    let candidates = users.filter(
      (u) => (u.username || '').toLowerCase() === cleanUser || (u.email || '').toLowerCase() === cleanUser
    );
    let found = candidates.find(matchesSelectedTenant);

    if (!found && candidates.length === 0) {
      const admMatches = students.filter(
        (s) => s.admission_no && s.admission_no.toLowerCase() === cleanUser
      );
      const admMatch = admMatches.find((s) => !selectedCampus || String(s.campus_id || '') === selectedCampus) || (!selectedCampus ? admMatches[0] : undefined);
      if (admMatch && admMatch.user_id) {
        found = users.find((u) => u.id === admMatch.user_id && u.role === 'student' && matchesSelectedTenant(u));
      }
    }

    if (!found && candidates.length === 0) {
      const studentMatches = students.filter(
        (s) => (s.first_name || '').toLowerCase() === cleanUser && (!selectedCampus || String(s.campus_id || '') === selectedCampus)
      );
      if (studentMatches.length === 1) {
        found = users.find((u) => u.id === studentMatches[0].user_id && matchesSelectedTenant(u));
      }
    }

    if (!found && candidates.length === 0) {
      const teacherMatches = teachers.filter(
        (t) => (t.first_name || '').toLowerCase() === cleanUser && (!selectedCampus || String(t.campus_id || '') === selectedCampus)
      );
      if (teacherMatches.length === 1) {
        found = users.find((u) => u.id === teacherMatches[0].user_id && matchesSelectedTenant(u));
      }
    }

    if (!found) {
      dbStore.recordLoginAudit({
        username: cleanUser,
        display_name: cleanUser,
        role: 'unknown',
        status: 'failed',
        portal: 'offline',
      });
      return {
        success: false,
        error:
          selectedCampus && candidates.length > 0
            ? 'Account is not registered under the selected school.'
            : `Invalid credentials. Account "${usernameInput}" was not found.`,
      };
    }

    const isPasswordValid = dbStore.verifyUserPassword(found, passInput);
    if (!isPasswordValid) {
      dbStore.recordLoginAudit({
        user_id: found.id,
        username: found.username,
        display_name: found.privileges?.full_name || found.username,
        role: found.role,
        status: 'failed',
        portal: 'offline',
      });
      return {
        success: false,
        error: 'Incorrect password. Please verify your credentials and try again.',
      };
    }

    dbStore.recordLoginAudit({
      user_id: found.id,
      username: found.username,
      display_name: found.privileges?.full_name || found.username,
      role: found.role,
      status: 'success',
      portal: 'offline',
    });

    hasExplicitLoginRef.current = true;
    sessionModeRef.current = 'local';
    apiClient.clearTokens();
    dbStore.setActiveUserScope(found);
    if (selectedCampus && hasCrossCampusAuthority(found)) {
      dbStore.setActiveCampusId(selectedCampus);
    }
    setAuthenticatedUser(found);
    setCurrentUser(found);
    setCurrentRole(found.role);
    setIsLoggedIn(true);
    setIsFirstLoginPromptOpen(checkFirstLoginPromptNeeded(found, passInput));
    persistAuthUserId(found.id, rememberMe);
    return { success: true };
  };

  const loginWithGoogle = async (rememberMe = true): Promise<{ success: boolean; error?: string }> => {
    const myLoginGen = ++authGenerationRef.current;
    try {
      const [{ signInWithPopup }, { auth, googleAuthProvider }] = await Promise.all([
        import('firebase/auth'),
        import('../lib/firebase'),
      ]);
      firebaseUsedRef.current = true;
      const credential = await signInWithPopup(auth, googleAuthProvider);
      const idToken = await credential.user.getIdToken();
      const backendRes = await apiClient.loginWithFirebaseIdToken(idToken, rememberMe);
      if (!backendRes.reachable) {
        return { success: false, error: backendRes.error || 'Authentication server is unreachable.' };
      }
      if (!backendRes.success || !backendRes.user) {
        return { success: false, error: backendRes.error || 'Google Sign-In failed.' };
      }

      hasExplicitLoginRef.current = true;
      sessionModeRef.current = 'node';
      let preMergedUser: User | null = null;

      if (backendRes.initialized === false && STAFF_ROLES.includes(backendRes.user.role)) {
        preMergedUser = dbStore.upsertAuthenticatedUser(backendRes.user);
        const seedRes = await apiClient.pushStateToMysql(dbStore.getState());
        if (seedRes.success && seedRes.updated_at) {
          lastServerUpdatedAtRef.current = seedRes.updated_at;
        }
      } else {
        await pullLatestFromServer(true);
      }

      if (authGenerationRef.current !== myLoginGen) {
        return { success: false, error: 'Login superseded by a newer request.' };
      }

      const merged = preMergedUser || dbStore.upsertAuthenticatedUser(backendRes.user);
      dbStore.setActiveUserScope(merged);
      setAuthenticatedUser(merged);
      setCurrentUser(merged);
      setCurrentRole(merged.role);
      setIsLoggedIn(true);
      setIsFirstLoginPromptOpen(checkFirstLoginPromptNeeded(merged));
      persistAuthUserId(merged.id, rememberMe);
      return { success: true };
    } catch (err: any) {
      const code = String(err?.code || '');
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        return { success: false, error: 'Google sign-in popup was closed before completing.' };
      }
      if (code === 'auth/popup-blocked') {
        return { success: false, error: 'Google sign-in popup was blocked by your browser. Please allow popups for this site and try again.' };
      }
      if (code === 'auth/unauthorized-domain') {
        return { success: false, error: 'This domain is not authorized for Google Sign-In in Firebase Console. Sign in with your school username and password, or add this domain in Firebase Authentication settings.' };
      }
      if (code === 'auth/operation-not-supported-in-this-environment') {
        return { success: false, error: 'Google popup sign-in is not supported in this embedded browser view. Open the app in a standard browser tab or sign in with username and password.' };
      }
      if (code === 'auth/network-request-failed') {
        return { success: false, error: 'Network error contacting Google authentication. Check your internet connection and try again.' };
      }
      return { success: false, error: err?.message || 'Google Sign-In failed.' };
    }
  };

  const logout = () => {
    authGenerationRef.current++;
    hasExplicitLoginRef.current = false;
    sessionModeRef.current = null;
    void apiClient.logoutBackend();
    if (firebaseUsedRef.current) {
      void Promise.all([import('firebase/auth'), import('../lib/firebase')])
        .then(([{ signOut }, { auth }]) => signOut(auth))
        .catch(() => {});
    }
    dbStore.setActiveUserScope(null);
    setIsLoggedIn(false);
    setIsFirstLoginPromptOpen(false);
    setCurrentUser(null);
    setAuthenticatedUser(null);
    setSelectedChildId(null);
    if (typeof window !== 'undefined') {
      try {
        sessionStorage.removeItem(AUTH_STORAGE_KEY);
        localStorage.removeItem(AUTH_STORAGE_KEY);
        localStorage.removeItem('educore_auth_user_id');
        sessionStorage.removeItem('educore_auth_user_id');
        localStorage.setItem('ryn_logged_out', 'true');
      } catch {
        // Ignore storage errors
      }
    }
  };

  const switchRoleQuick = (role: UserRole) => {
    if (!canSwitchRole) {
      return;
    }
    if (role === 'superadmin' && !hasCrossCampusAuthority(authenticatedUser)) {
      return;
    }

    const users = dbStore.getUsers();
    let targetUser: User | undefined;
    if (role === 'superadmin') targetUser = users.find((u) => u.role === 'superadmin' || u.username === 'superadmin');
    else if (role === 'admin') targetUser = users.find((u) => u.role === 'admin');
    else if (role === 'headteacher') targetUser = users.find((u) => u.role === 'headteacher' || u.username === 'headteacher');
    else if (role === 'deputy_headteacher') targetUser = users.find((u) => u.role === 'deputy_headteacher' || u.username === 'deputy');
    else if (role === 'senior_teacher') targetUser = users.find((u) => u.role === 'senior_teacher' || u.username === 'senior_teacher');
    else if (role === 'teacher') targetUser = users.find((u) => u.username === 'teacher_lead' || u.username === 'teacher' || u.role === 'teacher');
    else if (role === 'student') targetUser = users.find((u) => u.role === 'student');
    else if (role === 'parent') targetUser = users.find((u) => u.role === 'parent');

    if (targetUser) {
      if (!hasCrossCampusAuthority(authenticatedUser)) {
        dbStore.setActiveUserScope(targetUser);
      }
      setCurrentUser(targetUser);
    }
    setCurrentRole(role);
    setIsLoggedIn(true);
    try {
      localStorage.removeItem('ryn_logged_out');
      localStorage.removeItem('educore_logged_out');
    } catch {
      // Ignore storage errors
    }
  };

  const switchActiveTenant = useCallback(async (campusId: string): Promise<void> => {
    if (!hasCrossCampusAuthority(authenticatedUserRef.current)) {
      return;
    }
    dbStore.setActiveCampusId(campusId);
    lastSyncedJsonRef.current = null;
    lastServerUpdatedAtRef.current = null;
    if (sessionModeRef.current && sessionModeRef.current !== 'local') {
      await pullLatestFromServer(true, campusId);
    }
  }, [pullLatestFromServer]);

  const dismissFirstLoginPrompt = async (_keepCurrent: boolean) => {
    setIsFirstLoginPromptOpen(false);
    const target = authenticatedUser || currentUser;
    if (!target) return;
    dbStore.markFirstLoginAcknowledged(target.id);
    syncUserState();
    if (sessionModeRef.current !== 'local') {
      await apiClient.acknowledgeFirstLoginBackend();
    }
  };

  const changePassword = async (
    oldPass: string,
    newPass: string
  ): Promise<{ success: boolean; message: string }> => {
    if (!currentUser) {
      return { success: false, message: 'No user session active.' };
    }

    const backendRes = await apiClient.changePasswordBackend(oldPass, newPass);
    if (backendRes.reachable) {
      if (backendRes.success) {
        dbStore.markPasswordUpdatedFromBackend(currentUser.id, newPass);
        setIsFirstLoginPromptOpen(false);
        syncUserState();
      }
      return {
        success: backendRes.success,
        message:
          backendRes.message ||
          (backendRes.success ? 'Password updated successfully.' : 'Failed to update password.'),
      };
    }

    const result = dbStore.updateUserPassword(currentUser.id, oldPass, newPass);
    if (result.success) {
      dbStore.markFirstLoginAcknowledged(currentUser.id);
      setIsFirstLoginPromptOpen(false);
      syncUserState();
    }
    return result;
  };

  const verifyActionPassword = async (
    password: string
  ): Promise<{ valid: boolean; message?: string }> => {
    const actor = authenticatedUser || currentUser;
    if (!actor) {
      return { valid: false, message: 'No active account session found. Please sign in again.' };
    }
    if (!password) {
      return { valid: false, message: 'Password is required to confirm this action.' };
    }

    if (sessionModeRef.current !== 'local') {
      const backendRes = await apiClient.verifyPasswordBackend(actor.username, password);
      if (backendRes.reachable) {
        return {
          valid: backendRes.valid,
          message: backendRes.valid
            ? undefined
            : backendRes.message || 'Incorrect password. Please try again.',
        };
      }
    }

    const ok = dbStore.verifyUserPassword(actor, password);
    return {
      valid: ok,
      message: ok ? undefined : 'Incorrect password. Please try again.',
    };
  };

  const createParentForStudent = async (params: {
    studentId: number;
    fullName: string;
    username: string;
    email?: string;
    password: string;
  }): Promise<{ success: boolean; message: string; createdUser?: User }> => {
    if (!currentUser || currentRole !== 'student') {
      return { success: false, message: 'Only a logged-in student can create a linked parent account.' };
    }

    if (sessionModeRef.current !== 'local') {
      const res = await apiClient.createParentAccountAsStudent({
        full_name: params.fullName,
        username: params.username,
        email: params.email,
        password: params.password,
      });
      if (res.reachable) {
        if (!res.success || !res.user) {
          return { success: false, message: res.message || 'Failed to create parent account.' };
        }
        if (res.updated_at) {
          lastServerUpdatedAtRef.current = res.updated_at;
        }
        dbStore.applyCreatedParentFromServer(params.studentId, res.user, params.fullName.trim());
        syncUserState();
        return {
          success: true,
          message: res.message,
          createdUser: res.user,
        };
      }
    }

    // Offline / local cache fallback (also works when superadmin/admin quick-switched to student)
    const localRes = dbStore.createParentForStudentLocal({
      student_id: params.studentId,
      full_name: params.fullName,
      username: params.username,
      email: params.email,
      password: params.password,
    });
    if (localRes.success) {
      syncUserState();
    }
    return {
      success: localRes.success,
      message: localRes.message,
      createdUser: localRes.user,
    };
  };

  return (
    <AuthContext.Provider
      value={{
        currentUser,
        authenticatedUser,
        currentRole,
        isLoggedIn,
        canSwitchRole,
        studentProfile,
        teacherProfile,
        parentChildren,
        selectedChildId,
        setSelectedChildId,
        avatarUrl,
        login,
        loginWithGoogle,
        logout,
        switchRoleQuick,
        switchActiveTenant,
        changePassword,
        verifyActionPassword,
        createParentForStudent,
        isFirstLoginPromptOpen,
        dismissFirstLoginPrompt,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within an AuthProvider');
  return ctx;
};
