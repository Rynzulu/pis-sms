import React, { useEffect, useMemo, useState } from 'react';
import {
  MessageSquareText,
  Mail,
  Inbox,
  UserCheck,
  Newspaper,
  Users,
  BarChart3,
  Calendar as CalendarIcon,
  BellRing,
  FileText,
  ClipboardList,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { dbStore } from '../../services/dbStore';
import { CommunicationModuleKey } from '../../types';
import { lazyWithRetry } from '../../utils/lazyWithRetry';
import { LazyModuleBoundary } from '../common/ModuleLoadingFallback';

const BulkSmsAndEmailPanel = lazyWithRetry(
  () => import('./BulkSmsAndEmailPanel').then((m) => ({ default: m.BulkSmsAndEmailPanel })),
  { moduleName: 'Bulk SMS & Email' }
);
const MessagingAndParentComms = lazyWithRetry(
  () => import('./MessagingAndParentComms').then((m) => ({ default: m.MessagingAndParentComms })),
  { moduleName: 'Messaging Portal' }
);
const NewsGroupsPollsPanel = lazyWithRetry(
  () => import('./NewsGroupsPollsPanel').then((m) => ({ default: m.NewsGroupsPollsPanel })),
  { moduleName: 'News, Groups & Polls' }
);
const RemindersDocsTasksPanel = lazyWithRetry(
  () => import('./RemindersDocsTasksPanel').then((m) => ({ default: m.RemindersDocsTasksPanel })),
  { moduleName: 'Reminders, Docs & Tasks' }
);
const SchoolCalendarModule = lazyWithRetry(
  () => import('../calendar/SchoolCalendarModule').then((m) => ({ default: m.SchoolCalendarModule })),
  { moduleName: 'School Calendar' }
);

interface CommunicationCollaborationModuleProps {
  initialModule?: CommunicationModuleKey;
  onDataChanged?: () => void;
  hideSubNav?: boolean;
}

interface ModuleTabMeta {
  key: CommunicationModuleKey;
  label: string;
  description: string;
  staffOnly?: boolean;
  hideForRoles?: Array<'student' | 'parent'>;
  icon: React.FC<{ className?: string }>;
}

const ALL_MODULES: ModuleTabMeta[] = [
  {
    key: 'sms_management',
    label: 'SMS Management',
    description: 'Send bulk SMS campaigns',
    staffOnly: true,
    icon: MessageSquareText,
  },
  {
    key: 'email_notifications',
    label: 'Email Notifications',
    description: 'Send bulk email alerts',
    staffOnly: true,
    icon: Mail,
  },
  {
    key: 'internal_messaging',
    label: 'Internal Messaging',
    description: 'Direct school messaging',
    icon: Inbox,
  },
  {
    key: 'parent_communication',
    label: 'Parent Communication',
    description: 'Connect teachers & parents',
    hideForRoles: ['student'],
    icon: UserCheck,
  },
  {
    key: 'news_management',
    label: 'News Management',
    description: 'Publish & read school news',
    icon: Newspaper,
  },
  {
    key: 'discussion_groups',
    label: 'Discussion Groups',
    description: 'Topic forums & channels',
    icon: Users,
  },
  {
    key: 'polls',
    label: 'Polls',
    description: 'Conduct surveys & vote',
    icon: BarChart3,
  },
  {
    key: 'calendar',
    label: 'Calendar',
    description: 'Share important dates',
    icon: CalendarIcon,
  },
  {
    key: 'reminders',
    label: 'Reminders',
    description: 'Set event reminders',
    icon: BellRing,
  },
  {
    key: 'documents',
    label: 'Documents',
    description: 'Upload & share documents',
    icon: FileText,
  },
  {
    key: 'tasks',
    label: 'Tasks',
    description: 'Assign & monitor tasks',
    icon: ClipboardList,
  },
];

export const CommunicationCollaborationModule: React.FC<CommunicationCollaborationModuleProps> = ({
  initialModule,
  onDataChanged,
  hideSubNav = false,
}) => {
  const { currentUser, currentRole } = useAuth();
  const isStaff = ['superadmin', 'admin', 'headteacher', 'deputy_headteacher', 'senior_teacher', 'teacher'].includes(
    currentRole
  );

  const visibleModules = useMemo(() => {
    return ALL_MODULES.filter((mod) => {
      if (mod.staffOnly && !isStaff) return false;
      if (mod.hideForRoles?.includes(currentRole as 'student' | 'parent')) return false;
      return true;
    });
  }, [isStaff, currentRole]);

  const fallbackKey: CommunicationModuleKey =
    visibleModules[0]?.key || 'internal_messaging';

  const resolvedInitial: CommunicationModuleKey = useMemo(() => {
    if (initialModule && visibleModules.some((m) => m.key === initialModule)) {
      return initialModule;
    }
    return fallbackKey;
  }, [initialModule, visibleModules, fallbackKey]);

  const [activeModule, setActiveModule] = useState<CommunicationModuleKey>(resolvedInitial);

  useEffect(() => {
    setActiveModule(resolvedInitial);
  }, [resolvedInitial]);

  // Determine relevant class IDs for non-leadership filtering
  const userClassIds = useMemo(() => {
    if (!currentUser) return [];
    const students = dbStore.getStudents();
    const classes = dbStore.getClasses();
    const teachers = dbStore.getTeachers();
    if (currentRole === 'student') {
      return students
        .filter((s) => Number(s.user_id) === Number(currentUser.id) && s.class_id)
        .map((s) => Number(s.class_id));
    }
    if (currentRole === 'parent') {
      return students
        .filter((s) => Number(s.parent_id) === Number(currentUser.id) && s.class_id)
        .map((s) => Number(s.class_id));
    }
    if (currentRole === 'teacher') {
      const teacher = teachers.find((t) => Number(t.user_id) === Number(currentUser.id));
      if (teacher) {
        return classes
          .filter((c) => Number(c.class_teacher_id) === Number(teacher.teacher_id))
          .map((c) => Number(c.class_id));
      }
    }
    return [];
  }, [currentUser, currentRole]);

  if (!currentUser) return null;

  const activeMeta = visibleModules.find((m) => m.key === activeModule) || visibleModules[0];

  return (
    <div className="space-y-5">
      {!hideSubNav && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-2xs">
          <div className="h-1 bg-gradient-to-r from-sky-600 via-cyan-500 to-indigo-500" />
          <div className="p-4 space-y-3 bg-gradient-to-r from-sky-50/70 via-white to-white">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="text-[10px] font-bold uppercase tracking-wider text-sky-700">
                  Communication &amp; Collaboration
                </div>
                <h2 className="text-base sm:text-lg font-bold text-slate-900">
                  Messaging, Alerts, News &amp; Collaboration Suite
                </h2>
                <p className="text-xs text-slate-600">
                  {activeMeta?.description || 'Unified school messaging, alerts, news, groups, polls, calendar, reminders, documents, and tasks'}
                </p>
              </div>
              <div className="text-xs font-mono font-semibold text-sky-700 tabular-nums">
                {visibleModules.length} Tools
              </div>
            </div>

            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 pt-2 border-t border-slate-200/70">
              {visibleModules.map((mod) => {
                const Icon = mod.icon;
                const isActive = activeModule === mod.key;
                return (
                  <button
                    key={mod.key}
                    type="button"
                    onClick={() => setActiveModule(mod.key)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                      isActive
                        ? 'bg-sky-600 text-white border-sky-600 shadow-xs'
                        : 'bg-white text-slate-700 border-slate-200 hover:bg-sky-50 hover:text-sky-900'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5 shrink-0" />
                    <span>{mod.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      <LazyModuleBoundary name={activeMeta?.label || 'Communication Tool'}>
        {(activeModule === 'sms_management' || activeModule === 'email_notifications') && isStaff && (
          <BulkSmsAndEmailPanel
            mode={activeModule}
            currentUser={currentUser}
            onDataChanged={onDataChanged}
          />
        )}

        {(activeModule === 'internal_messaging' || activeModule === 'parent_communication') && (
          <MessagingAndParentComms
            mode={activeModule}
            currentUser={currentUser}
            onDataChanged={onDataChanged}
          />
        )}

        {(activeModule === 'news_management' ||
          activeModule === 'discussion_groups' ||
          activeModule === 'polls') && (
          <NewsGroupsPollsPanel
            mode={activeModule}
            currentUser={currentUser}
            userClassIds={userClassIds}
            onDataChanged={onDataChanged}
          />
        )}

        {activeModule === 'calendar' && <SchoolCalendarModule />}

        {(activeModule === 'reminders' || activeModule === 'documents' || activeModule === 'tasks') && (
          <RemindersDocsTasksPanel
            mode={activeModule}
            currentUser={currentUser}
            userClassIds={userClassIds}
            onDataChanged={onDataChanged}
          />
        )}
      </LazyModuleBoundary>
    </div>
  );
};
