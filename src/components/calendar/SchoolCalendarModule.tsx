import React, { useState, useEffect } from 'react';
import {
  Calendar as CalendarIcon,
  Plus,
  RefreshCw,
  Edit2,
  Trash2,
  CheckCircle2,
  AlertCircle,
  Flag,
  Globe,
  Printer,
  ChevronLeft,
  ChevronRight,
  X,
} from 'lucide-react';
import { dbStore } from '../../services/dbStore';
import { SchoolCalendarEvent, CalendarEventType } from '../../types';
import { useAuth } from '../../context/AuthContext';
import { YearTermSelector } from '../common/YearTermSelector';

export const SchoolCalendarModule: React.FC<{ readOnly?: boolean }> = ({ readOnly = false }) => {
  const { currentRole, currentUser } = useAuth();
  const [events, setEvents] = useState<SchoolCalendarEvent[]>([]);
  const [systemInfo, setSystemInfo] = useState(() => dbStore.getSystemInfo());
  const [activeYear, setActiveYear] = useState(() => dbStore.getActiveAcademicYear());
  const [activeView, setActiveView] = useState<'month' | 'terms' | 'list'>('month');
  const [currentDate, setCurrentDate] = useState<Date>(() => {
    const firstTermStart = dbStore.getTermScheduleFromCalendar(dbStore.getCurrentTerm())?.openingDate;
    if (firstTermStart) {
      const parsed = new Date(firstTermStart);
      if (!Number.isNaN(parsed.getTime())) {
        return new Date(parsed.getFullYear(), parsed.getMonth(), 1);
      }
    }
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });
  const [selectedTermFilter, setSelectedTermFilter] = useState<string>('all');
  const [selectedTypeFilter, setSelectedTypeFilter] = useState<string>('all');
  const [selectedEvent, setSelectedEvent] = useState<SchoolCalendarEvent | null>(null);
  const [showEventModal, setShowEventModal] = useState(false);
  const [eventToEdit, setEventToEdit] = useState<SchoolCalendarEvent | null>(null);
  const [notification, setNotification] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);
  const [isSyncing, setIsSyncing] = useState(false);

  // Form State
  const [formTitle, setFormTitle] = useState('');
  const [formDesc, setFormDesc] = useState('');
  const [formStartDate, setFormStartDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [formEndDate, setFormEndDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [formType, setFormType] = useState<CalendarEventType>('school_event');
  const [formTerm, setFormTerm] = useState(() => dbStore.getCurrentTerm());
  const [formAudience, setFormAudience] = useState<'all' | 'teachers' | 'students' | 'parents'>('all');
  const [formLocation, setFormLocation] = useState('');
  const [formIsNational, setFormIsNational] = useState(false);

  const canEditCalendar =
    !readOnly &&
    [
      'superadmin',
      'admin',
      'headteacher',
      'deputy_headteacher',
      'senior_teacher',
    ].includes(currentRole);

  const syncData = () => {
    setEvents(dbStore.getCalendarEvents());
    setSystemInfo(dbStore.getSystemInfo());
    setActiveYear(dbStore.getActiveAcademicYear());
  };

  useEffect(() => {
    syncData();
    return dbStore.subscribe(syncData);
  }, []);

  const handleSyncWithNational = () => {
    setIsSyncing(true);
    setTimeout(() => {
      const res = dbStore.syncNationalCalendar();
      const sysSync = dbStore.syncSystemScheduleToCalendar();
      setIsSyncing(false);
      setNotification(
        `Academic Calendar synchronized (${res.added} national dates added, ${res.updated} updated, ${sysSync.synced} system schedule dates aligned).`
      );
      setTimeout(() => setNotification(null), 4500);
    }, 350);
  };

  const handleSyncSystemDates = () => {
    const res = dbStore.syncSystemScheduleToCalendar();
    const nextRes = dbStore.syncNextTermDateFromCalendar(true);
    setNotification(
      res.synced > 0 || nextRes
        ? `System academic terms & dates synchronized with calendar (${res.synced} calendar milestones aligned${nextRes ? `, Next Term Begins: ${nextRes}` : ''}).`
        : 'System academic terms and calendar milestones are already synchronized.'
    );
    setTimeout(() => setNotification(null), 4000);
  };

  const handleActivateTermInSystem = (termLabel: string) => {
    if (!canEditCalendar) return;
    const res = dbStore.applyCalendarTermToSystem(termLabel);
    if (res.success) {
      setNotification(
        `Active system term switched to ${res.current_term}${res.next_term_begins ? ` · Next Term Begins synced to ${res.next_term_begins}` : ''}.`
      );
      setTimeout(() => setNotification(null), 4500);
    }
  };

  const handleOpenAdd = () => {
    const yr = currentDate.getFullYear();
    const mo = String(currentDate.getMonth() + 1).padStart(2, '0');
    const defaultDate = `${yr}-${mo}-15`;
    setFormTitle('');
    setFormDesc('');
    setFormStartDate(defaultDate);
    setFormEndDate(defaultDate);
    setFormType('school_event');
    setFormTerm(dbStore.getCurrentTerm());
    setFormAudience('all');
    setFormLocation('School Main Grounds');
    setFormIsNational(false);
    setFormError(null);
    setEventToEdit(null);
    setShowEventModal(true);
  };

  const handleOpenEdit = (evt: SchoolCalendarEvent) => {
    setEventToEdit(evt);
    setFormTitle(evt.title);
    setFormDesc(evt.description);
    setFormStartDate(evt.start_date);
    setFormEndDate(evt.end_date);
    setFormType(evt.event_type);
    setFormTerm(evt.term_label || dbStore.getCurrentTerm());
    setFormAudience(evt.audience || 'all');
    setFormLocation(evt.location || '');
    setFormIsNational(evt.is_national);
    setFormError(null);
    setShowEventModal(true);
  };

  const handleSubmitEvent = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formTitle.trim()) {
      setFormError('Event title is required.');
      return;
    }
    if (formEndDate < formStartDate) {
      setFormError('End date cannot be earlier than start date.');
      return;
    }
    setFormError(null);

    const color =
      formType === 'national_holiday'
        ? '#ef4444'
        : formType === 'term_dates'
        ? '#3b82f6'
        : formType === 'exam_period'
        ? '#8b5cf6'
        : formType === 'sports_cultural'
        ? '#10b981'
        : '#f59e0b';

    if (eventToEdit) {
      dbStore.updateCalendarEvent(eventToEdit.event_id, {
        title: formTitle.trim(),
        description: formDesc.trim(),
        start_date: formStartDate,
        end_date: formEndDate,
        event_type: formType,
        term_label: formTerm,
        audience: formAudience,
        location: formLocation.trim() || undefined,
        is_national: formIsNational,
        color,
      });
      setNotification('Calendar event updated and synced with system terms.');
    } else {
      dbStore.addCalendarEvent({
        title: formTitle.trim(),
        description: formDesc.trim(),
        start_date: formStartDate,
        end_date: formEndDate,
        event_type: formType,
        term_label: formTerm,
        audience: formAudience,
        location: formLocation.trim() || undefined,
        is_national: formIsNational,
        synced_with_national: formIsNational,
        color,
        created_by: currentUser?.username || 'Administration',
      });
      setNotification('New school event scheduled on calendar.');
    }

    setShowEventModal(false);
    setTimeout(() => setNotification(null), 3500);
  };

  const handleDeleteEvent = (eventId: string) => {
    if (pendingDeleteId !== eventId) {
      setPendingDeleteId(eventId);
      return;
    }
    dbStore.deleteCalendarEvent(eventId);
    setPendingDeleteId(null);
    if (selectedEvent?.event_id === eventId) setSelectedEvent(null);
    setNotification('Calendar event removed.');
    setTimeout(() => setNotification(null), 2500);
  };

  // Filtered Events
  const filteredEvents = events.filter((e) => {
    if (selectedTermFilter !== 'all' && dbStore.normalizeTermKey(e.term_label) !== dbStore.normalizeTermKey(selectedTermFilter)) return false;
    if (selectedTypeFilter !== 'all' && e.event_type !== selectedTypeFilter) return false;
    return true;
  });

  const activeTermSchedule = dbStore.getTermScheduleFromCalendar(dbStore.getCurrentTerm());
  const [roadmapYear, setRoadmapYear] = useState<string>(() =>
    dbStore.extractYearFromTerm(systemInfo.academic_year || dbStore.getCurrentTerm())
  );
  const availableYearNames = dbStore.getAvailableAcademicYearNames();
  const termsForRoadmapYear = dbStore.getTermsForAcademicYear(roadmapYear);

  // Calendar Month Calculations
  const year = currentDate.getFullYear();
  const month = currentDate.getMonth(); // 0-11
  const firstDayOfMonth = new Date(year, month, 1).getDay(); // 0 = Sun
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const monthName = currentDate.toLocaleString('default', { month: 'long', year: 'numeric' });
  const todayIso = new Date().toISOString().split('T')[0];

  // Generate calendar days
  const calendarCells = [];
  for (let i = 0; i < firstDayOfMonth; i++) {
    calendarCells.push(null);
  }
  for (let d = 1; d <= daysInMonth; d++) {
    calendarCells.push(d);
  }

  const getEventsForDay = (day: number) => {
    const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    return filteredEvents.filter((e) => e.start_date <= dateStr && e.end_date >= dateStr);
  };

  const getEventTypeBadge = (type: CalendarEventType) => {
    switch (type) {
      case 'national_holiday':
        return <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-rose-100 text-rose-800">Public Holiday</span>;
      case 'term_dates':
        return <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-blue-100 text-blue-800">Term Schedule</span>;
      case 'exam_period':
        return <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-purple-100 text-purple-800">Examinations</span>;
      case 'midterm_break':
        return <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-100 text-amber-800">Mid-Term Recess</span>;
      case 'sports_cultural':
        return <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-100 text-emerald-800">Sports &amp; Arts</span>;
      default:
        return <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-slate-100 text-slate-800">School Event</span>;
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Banner */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-2xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <div className="p-2 bg-blue-50 text-blue-600 rounded-xl">
              <CalendarIcon className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-slate-900">
                School &amp; National Academic Calendar
              </h2>
              <p className="text-xs text-slate-500">
                Linked directly to System Academic Years, Active Term ({dbStore.getCurrentTerm()}), Opening &amp; Closing Dates
              </p>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {canEditCalendar && (
            <button
              onClick={handleSyncSystemDates}
              className="flex items-center gap-1.5 px-3.5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold transition shadow-xs cursor-pointer"
              title="Synchronize active term, opening dates, and Next Term Begins between Calendar and System Settings"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Sync System Dates</span>
            </button>
          )}

          {/* SYNC WITH NATIONAL CALENDAR BUTTON */}
          <button
            onClick={handleSyncWithNational}
            disabled={isSyncing}
            className="flex items-center gap-1.5 px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold transition shadow-xs cursor-pointer disabled:opacity-50"
            title="Sync term dates, holidays, and examination blocks with National Ministry of Education calendar"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
            <span>Sync National Calendar</span>
          </button>

          {canEditCalendar && (
            <button
              onClick={handleOpenAdd}
              className="flex items-center gap-1.5 px-3.5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold transition shadow-xs cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Add Event</span>
            </button>
          )}

          <button
            onClick={() => window.print()}
            className="flex items-center gap-1.5 px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-semibold transition cursor-pointer"
            title="Print Academic Calendar"
          >
            <Printer className="w-4 h-4" />
            <span>Print Calendar</span>
          </button>
        </div>
      </div>

      {notification && (
        <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-xl text-emerald-800 text-xs flex items-center gap-2 animate-in fade-in">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{notification}</span>
        </div>
      )}

      {/* Sync Status Badge Banner */}
      <div className="bg-gradient-to-r from-blue-50 to-indigo-50 border border-blue-200 rounded-2xl p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-blue-600 text-white flex items-center justify-center font-bold shrink-0">
            <Globe className="w-4 h-4" />
          </div>
          <div>
            <div className="font-bold text-slate-900 flex flex-wrap items-center gap-2">
              <span>Academic Term &amp; Ministry Alignment: Active</span>
              <span className="px-2 py-0.5 rounded-full text-[9px] font-mono font-bold bg-emerald-100 text-emerald-800">
                LINKED TO SYSTEM
              </span>
            </div>
            <div className="text-slate-600 text-[11px] mt-0.5">
              Active Term: <strong className="text-slate-900">{systemInfo.current_term || dbStore.getCurrentTerm()}</strong>
              {activeTermSchedule.openingDate && activeTermSchedule.closingDate
                ? ` · ${activeTermSchedule.openingDate} to ${activeTermSchedule.closingDate}`
                : ''}
              {systemInfo.next_term_begins ? ` · Next Term Begins: ${systemInfo.next_term_begins}` : ''}
            </div>
          </div>
        </div>

        <div className="text-[11px] text-slate-600 font-mono">
          Session: <strong>{activeYear?.year_name || `${systemInfo.academic_year || new Date().getFullYear()} Academic Year`}</strong>
        </div>
      </div>

      {/* View Switcher & Month Navigator Toolbar */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-2xs flex flex-wrap items-center justify-between gap-4">
        {/* View Mode Buttons */}
        <div className="inline-flex rounded-xl bg-slate-100 p-1 text-xs font-semibold">
          <button
            onClick={() => setActiveView('month')}
            className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
              activeView === 'month'
                ? 'bg-white text-slate-900 shadow-2xs font-bold'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Interactive Month View
          </button>
          <button
            onClick={() => setActiveView('terms')}
            className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
              activeView === 'terms'
                ? 'bg-white text-slate-900 shadow-2xs font-bold'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Terms Roadmap
          </button>
          <button
            onClick={() => setActiveView('list')}
            className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
              activeView === 'list'
                ? 'bg-white text-slate-900 shadow-2xs font-bold'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            All Events List ({events.length})
          </button>
        </div>

        {/* Month Navigation (Only in Month View) */}
        {activeView === 'month' && (
          <div className="flex items-center gap-2">
            <button
              onClick={() => setCurrentDate(new Date(year, month - 1, 1))}
              className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-600 cursor-pointer"
              title="Previous Month"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="font-extrabold text-slate-900 text-sm min-w-[130px] text-center font-sans">
              {monthName}
            </span>
            <button
              onClick={() => setCurrentDate(new Date(year, month + 1, 1))}
              className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-600 cursor-pointer"
              title="Next Month"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
            <button
              onClick={() => {
                const now = new Date();
                setCurrentDate(new Date(now.getFullYear(), now.getMonth(), 1));
              }}
              className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-semibold cursor-pointer"
            >
              Today
            </button>
          </div>
        )}

        {/* Filters */}
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <YearTermSelector
            value={selectedTermFilter}
            onChange={setSelectedTermFilter}
            allowAll
            allLabel="All Terms"
            compact
            selectClassName="px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-slate-800 font-semibold focus:outline-none"
          />

          <select
            value={selectedTypeFilter}
            onChange={(e) => setSelectedTypeFilter(e.target.value)}
            className="px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-slate-800 font-semibold focus:outline-none"
          >
            <option value="all">All Event Types</option>
            <option value="term_dates">Term Start &amp; End Dates</option>
            <option value="national_holiday">National Public Holidays</option>
            <option value="exam_period">Examinations &amp; Mocks</option>
            <option value="midterm_break">Mid-Term Breaks</option>
            <option value="sports_cultural">Sports &amp; Culture</option>
            <option value="school_event">School Events &amp; PTA</option>
          </select>
        </div>
      </div>

      {/* MONTH GRID VIEW */}
      {activeView === 'month' && (
        <div className="bg-white rounded-2xl border border-slate-200 overflow-x-auto shadow-2xs">
          <div className="min-w-[640px]">
          {/* Days of Week Header */}
          <div className="grid grid-cols-7 border-b border-slate-200 bg-slate-50 text-center font-bold text-xs py-2 text-slate-600 uppercase tracking-wider">
            <span>Sun</span>
            <span>Mon</span>
            <span>Tue</span>
            <span>Wed</span>
            <span>Thu</span>
            <span>Fri</span>
            <span>Sat</span>
          </div>

          {/* Month Days Grid */}
          <div className="grid grid-cols-7 auto-rows-fr divide-x divide-y divide-slate-100 text-xs min-h-[500px]">
            {calendarCells.map((day, idx) => {
              if (day === null) {
                return <div key={`empty-${idx}`} className="bg-slate-50/40 min-h-[90px] p-1.5" />;
              }

              const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
              const isToday = dateStr === todayIso;
              const dayEvents = getEventsForDay(day);

              return (
                <div
                  key={`day-${day}`}
                  className={`min-h-[90px] p-2 transition-colors flex flex-col justify-between ${
                    isToday ? 'bg-blue-50/50 ring-1 ring-inset ring-blue-300' : 'hover:bg-slate-50/80'
                  }`}
                >
                  <div className="flex justify-between items-start">
                    <span className={`font-bold font-mono text-xs ${isToday ? 'text-blue-700' : 'text-slate-800'}`}>
                      {day}
                    </span>
                    {dayEvents.length > 0 && (
                      <span className="text-[10px] font-bold text-indigo-600 bg-indigo-50 px-1.5 py-0.5 rounded-full">
                        {dayEvents.length}
                      </span>
                    )}
                  </div>

                  {/* Day Events Badges */}
                  <div className="space-y-1 mt-1 flex-1 overflow-hidden">
                    {dayEvents.slice(0, 3).map((e) => (
                      <button
                        key={e.event_id}
                        onClick={() => setSelectedEvent(e)}
                        className="w-full text-left px-1.5 py-1 rounded text-[10px] font-semibold truncate transition cursor-pointer flex items-center gap-1"
                        style={{
                          backgroundColor: `${e.color || '#3b82f6'}18`,
                          color: e.color || '#1e3a8a',
                          borderLeft: `3px solid ${e.color || '#3b82f6'}`,
                        }}
                        title={e.title}
                      >
                        {e.is_national && <Flag className="w-2.5 h-2.5 shrink-0" />}
                        <span className="truncate">{e.title}</span>
                      </button>
                    ))}
                    {dayEvents.length > 3 && (
                      <div className="text-[9px] text-slate-400 font-semibold px-1">
                        +{dayEvents.length - 3} more...
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
          </div>
        </div>
      )}

      {/* TERMS ROADMAP VIEW */}
      {activeView === 'terms' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 bg-white px-4 py-3 rounded-xl border border-slate-200">
            <div>
              <span className="text-xs font-bold text-slate-800">Academic Year Roadmap</span>
              <span className="text-[11px] text-slate-500 ml-2">Select a year to view its 3 academic terms</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-[11px] font-semibold uppercase text-slate-500">Year:</span>
              <select
                aria-label="Roadmap Academic Year"
                value={roadmapYear}
                onChange={(e) => setRoadmapYear(e.target.value)}
                className="px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs font-bold text-slate-900"
              >
                {availableYearNames.map((yr) => (
                  <option key={yr} value={yr}>
                    {yr}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {termsForRoadmapYear.map((term) => {
            const termEvents = events.filter(
              (e) => dbStore.normalizeTermKey(e.term_label) === dbStore.normalizeTermKey(term)
            );
            const schedule = dbStore.getTermScheduleFromCalendar(term);
            const isCurrentTerm = dbStore.isTermActive(term);

            return (
              <div
                key={term}
                className={`bg-white rounded-2xl border p-5 shadow-2xs space-y-4 ${
                  isCurrentTerm ? 'border-2 border-indigo-500 ring-2 ring-indigo-100' : 'border-slate-200'
                }`}
              >
                <div className="flex items-start justify-between gap-2 pb-3 border-b border-slate-100">
                  <div>
                    <h3 className="font-extrabold text-slate-900 text-sm">{term}</h3>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      {schedule.openingDate && schedule.closingDate
                        ? `${schedule.openingDate} – ${schedule.closingDate}`
                        : schedule.openingDate
                        ? `Opens ${schedule.openingDate}`
                        : `${termEvents.length} scheduled milestone(s)`}
                    </p>
                    {schedule.examPeriod && (
                      <p className="text-[10px] text-purple-700 font-medium mt-0.5">
                        Exams: {schedule.examPeriod.start} to {schedule.examPeriod.end}
                      </p>
                    )}
                  </div>
                  <div className="flex flex-col items-end gap-1.5">
                    {isCurrentTerm ? (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-indigo-100 text-indigo-800">
                        ACTIVE TERM
                      </span>
                    ) : (
                      canEditCalendar && (
                        <button
                          onClick={() => handleActivateTermInSystem(term)}
                          className="px-2.5 py-1 rounded-lg text-[10px] font-bold bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 cursor-pointer transition-colors"
                          title="Set this term as Active System Term and sync Next Term Begins date"
                        >
                          Activate Term
                        </button>
                      )
                    )}
                  </div>
                </div>

                <div className="space-y-2.5 max-h-[460px] overflow-y-auto pr-1">
                  {termEvents.length === 0 ? (
                    <div className="p-4 text-center text-[11px] text-slate-400 border border-dashed border-slate-200 rounded-xl">
                      No milestones recorded for this term yet.
                    </div>
                  ) : (
                    termEvents.map((e) => (
                      <div
                        key={e.event_id}
                        onClick={() => setSelectedEvent(e)}
                        className="p-3 rounded-xl border border-slate-200 hover:border-indigo-300 transition-colors cursor-pointer space-y-1.5 text-xs bg-slate-50/50"
                      >
                        <div className="flex items-center justify-between gap-1">
                          {getEventTypeBadge(e.event_type)}
                          <span className="font-mono text-[10px] text-slate-500">{e.start_date}</span>
                        </div>
                        <div className="font-bold text-slate-900 text-xs flex items-center gap-1.5">
                          {e.is_national && <Flag className="w-3 h-3 text-red-500 shrink-0" />}
                          <span>{e.title}</span>
                        </div>
                        <p className="text-[11px] text-slate-500 line-clamp-2">{e.description}</p>
                      </div>
                    ))
                  )}
                </div>
              </div>
            );
          })}
          </div>
        </div>
      )}

      {/* ALL EVENTS LIST VIEW */}
      {activeView === 'list' && (
        <div className="bg-white rounded-2xl border border-slate-200 overflow-x-auto shadow-2xs">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-700 font-bold uppercase tracking-wider text-[11px]">
              <tr>
                <th className="py-3 px-4">Dates</th>
                <th className="py-3 px-4">Event Title</th>
                <th className="py-3 px-4">Type</th>
                <th className="py-3 px-4">Term</th>
                <th className="py-3 px-4">Audience</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredEvents.map((e) => (
                <tr key={e.event_id} className="hover:bg-slate-50/80 transition-colors">
                  <td className="py-3 px-4 font-mono font-semibold text-slate-900 whitespace-nowrap">
                    {e.start_date} {e.end_date !== e.start_date ? `→ ${e.end_date}` : ''}
                  </td>
                  <td className="py-3 px-4">
                    <div className="font-bold text-slate-900 flex items-center gap-1.5">
                      {e.is_national && (
                        <span className="px-1.5 py-0.5 bg-red-100 text-red-700 rounded text-[9px] font-bold font-mono">
                          NATIONAL
                        </span>
                      )}
                      <span>{e.title}</span>
                    </div>
                    <div className="text-[11px] text-slate-500 mt-0.5 line-clamp-1">{e.description}</div>
                  </td>
                  <td className="py-3 px-4 whitespace-nowrap">{getEventTypeBadge(e.event_type)}</td>
                  <td className="py-3 px-4 font-mono text-[11px] text-slate-600 whitespace-nowrap">
                    {e.term_label || 'All Terms'}
                  </td>
                  <td className="py-3 px-4 capitalize text-slate-600 whitespace-nowrap">{e.audience}</td>
                  <td className="py-3 px-4 text-right whitespace-nowrap">
                    <button
                      onClick={() => setSelectedEvent(e)}
                      className="px-2.5 py-1 text-indigo-600 hover:text-indigo-800 font-semibold cursor-pointer"
                    >
                      View
                    </button>
                    {canEditCalendar && (
                      <>
                        <button
                          onClick={() => handleOpenEdit(e)}
                          className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer ml-1"
                          title="Edit Event"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        {pendingDeleteId === e.event_id ? (
                          <span className="inline-flex items-center gap-1 ml-1">
                            <button
                              onClick={() => handleDeleteEvent(e.event_id)}
                              className="px-2 py-0.5 rounded bg-rose-600 text-white text-[10px] font-bold cursor-pointer"
                            >
                              Confirm
                            </button>
                            <button
                              onClick={() => setPendingDeleteId(null)}
                              className="px-1.5 py-0.5 rounded border border-slate-200 text-slate-600 text-[10px] cursor-pointer"
                            >
                              Cancel
                            </button>
                          </span>
                        ) : (
                          <button
                            onClick={() => handleDeleteEvent(e.event_id)}
                            className="p-1 text-slate-400 hover:text-rose-600 cursor-pointer ml-1"
                            title="Delete Event"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* EVENT DETAILS MODAL */}
      {selectedEvent && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-md overflow-hidden animate-in fade-in zoom-in-95">
            <div className="flex items-center justify-between px-5 py-3.5 bg-slate-900 text-white">
              <span className="font-bold text-xs flex items-center gap-2">
                <CalendarIcon className="w-4 h-4 text-blue-400" />
                Academic Event Dossier
              </span>
              <button
                onClick={() => setSelectedEvent(null)}
                className="text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 space-y-4 text-xs">
              <div>
                <div className="flex items-center gap-2 mb-1.5">
                  {getEventTypeBadge(selectedEvent.event_type)}
                  {selectedEvent.is_national && (
                    <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-rose-50 text-rose-700 border border-rose-200 flex items-center gap-1">
                      <Flag className="w-3 h-3" />
                      <span>National Gazetted</span>
                    </span>
                  )}
                </div>
                <h3 className="text-base font-extrabold text-slate-900">{selectedEvent.title}</h3>
              </div>

              <div className="p-3 bg-slate-50 rounded-xl space-y-2 text-slate-700">
                <div className="flex justify-between">
                  <span className="text-slate-400">Date Duration:</span>
                  <strong className="font-mono text-slate-900">
                    {selectedEvent.start_date}{' '}
                    {selectedEvent.end_date !== selectedEvent.start_date ? `to ${selectedEvent.end_date}` : ''}
                  </strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Academic Term:</span>
                  <span className="font-semibold text-slate-800">{selectedEvent.term_label || 'Full Year'}</span>
                </div>
                {selectedEvent.location && (
                  <div className="flex justify-between">
                    <span className="text-slate-400">Venue / Location:</span>
                    <span className="font-semibold text-slate-800">{selectedEvent.location}</span>
                  </div>
                )}
                <div className="flex justify-between">
                  <span className="text-slate-400">Target Audience:</span>
                  <span className="capitalize font-semibold text-slate-800">{selectedEvent.audience}</span>
                </div>
              </div>

              <div>
                <h4 className="font-bold text-slate-800 mb-1">Description &amp; Guidance:</h4>
                <p className="text-slate-600 leading-relaxed bg-slate-50/50 p-3 rounded-xl border border-slate-100">
                  {selectedEvent.description || 'No detailed instructions recorded for this milestone.'}
                </p>
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  onClick={() => setSelectedEvent(null)}
                  className="px-4 py-2 border border-slate-200 rounded-xl text-slate-700 font-semibold cursor-pointer"
                >
                  Close
                </button>
                {canEditCalendar && (
                  <button
                    onClick={() => {
                      const evt = selectedEvent;
                      setSelectedEvent(null);
                      handleOpenEdit(evt);
                    }}
                    className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl font-bold cursor-pointer flex items-center gap-1.5"
                  >
                    <Edit2 className="w-3.5 h-3.5" />
                    <span>Edit Event</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* CREATE / EDIT EVENT MODAL */}
      {showEventModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-lg overflow-hidden animate-in fade-in zoom-in-95">
            <div className="flex items-center justify-between px-6 py-4 bg-slate-900 text-white">
              <div className="flex items-center gap-2">
                <CalendarIcon className="w-5 h-5 text-indigo-400" />
                <h3 className="font-bold text-sm">
                  {eventToEdit ? 'Edit Calendar Event' : 'Schedule New Academic Event'}
                </h3>
              </div>
              <button
                onClick={() => setShowEventModal(false)}
                className="text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmitEvent} className="p-6 space-y-4 text-xs">
              {formError && (
                <div className="p-2.5 bg-rose-50 border border-rose-200 rounded-xl text-rose-700 flex items-center gap-2 font-semibold">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{formError}</span>
                </div>
              )}
              <div>
                <label className="block text-slate-700 font-bold mb-1">Event Title *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Grade 12 National Mock Examination Series"
                  value={formTitle}
                  onChange={(e) => setFormTitle(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl text-slate-900 font-semibold focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-700 font-bold mb-1">Start Date *</label>
                  <input
                    type="date"
                    required
                    value={formStartDate}
                    onChange={(e) => setFormStartDate(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
                <div>
                  <label className="block text-slate-700 font-bold mb-1">End Date *</label>
                  <input
                    type="date"
                    required
                    value={formEndDate}
                    onChange={(e) => setFormEndDate(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-700 font-bold mb-1">Event Classification</label>
                  <select
                    value={formType}
                    onChange={(e) => setFormType(e.target.value as CalendarEventType)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl text-slate-900 font-semibold focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  >
                    <option value="school_event">General School Event</option>
                    <option value="term_dates">Term Start / End Date</option>
                    <option value="national_holiday">National Public Holiday</option>
                    <option value="exam_period">Examinations &amp; Testing</option>
                    <option value="midterm_break">Mid-Term Break / Exeat</option>
                    <option value="sports_cultural">Sports &amp; Cultural Activity</option>
                    <option value="teacher_conference">Teacher &amp; Staff Training</option>
                  </select>
                </div>

                <div>
                  <label className="block text-slate-700 font-bold mb-1">Academic Year &amp; Term</label>
                  <YearTermSelector
                    value={formTerm}
                    onChange={setFormTerm}
                    compact
                    selectClassName="px-3 py-2 border border-slate-300 rounded-xl text-slate-900 font-semibold focus:outline-none focus:ring-2 focus:ring-indigo-500 bg-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-700 font-bold mb-1">Audience</label>
                  <select
                    value={formAudience}
                    onChange={(e) => setFormAudience(e.target.value as any)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl text-slate-900 font-semibold focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  >
                    <option value="all">Everyone</option>
                    <option value="students">Pupils Only</option>
                    <option value="teachers">Faculty / Staff Only</option>
                    <option value="parents">Parents / PTA Only</option>
                  </select>
                </div>

                <div>
                  <label className="block text-slate-700 font-bold mb-1">Location / Venue</label>
                  <input
                    type="text"
                    placeholder="e.g. Assembly Hall, Exam Block A"
                    value={formLocation}
                    onChange={(e) => setFormLocation(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-slate-700 font-bold mb-1">Description &amp; Guidelines</label>
                <textarea
                  rows={3}
                  placeholder="Additional details regarding dress code, exam equipment, timetable shifts..."
                  value={formDesc}
                  onChange={(e) => setFormDesc(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div className="flex items-center gap-2 pt-1">
                <input
                  type="checkbox"
                  id="isNationalEvt"
                  checked={formIsNational}
                  onChange={(e) => setFormIsNational(e.target.checked)}
                  className="rounded border-slate-300 text-indigo-600 focus:ring-0 w-4 h-4 cursor-pointer"
                />
                <label htmlFor="isNationalEvt" className="text-slate-700 font-semibold cursor-pointer">
                  Mark as National Gazette / Ministry of Education Mandated Date
                </label>
              </div>

              <div className="flex items-center justify-end gap-2 pt-4 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setShowEventModal(false)}
                  className="px-4 py-2 border border-slate-200 rounded-xl text-slate-700 font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-xl transition shadow-xs cursor-pointer"
                >
                  {eventToEdit ? 'Save Changes' : 'Schedule Event'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
