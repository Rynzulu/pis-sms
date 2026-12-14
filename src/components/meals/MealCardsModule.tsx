import React, { useState, useEffect } from 'react';
import {
  UtensilsCrossed,
  CreditCard,
  Search,
  Plus,
  AlertTriangle,
  CheckCircle2,
  Printer,
  Calendar,
  Coffee,
  QrCode,
  Check,
  X,
  Clock,
  Trash2,
  Edit2,
  CalendarCheck,
  ChevronLeft,
  ChevronRight,
  ArrowLeft,
  Camera,
} from 'lucide-react';
import { dbStore } from '../../services/dbStore';
import { MealCard, MealLog, MealPlanType, DietaryType, Student, WeeklyMealMarkingRecord } from '../../types';
import { useAuth } from '../../context/AuthContext';
import { QrScannerModal } from '../common/QrScannerModal';

export const MealCardsModule: React.FC = () => {
  const { currentUser } = useAuth();
  const [activeSubTab, setActiveSubTab] = useState<'cards' | 'weekly_marking' | 'scanner' | 'logs' | 'analytics'>('weekly_marking');
  const [mealCards, setMealCards] = useState<MealCard[]>([]);
  const [mealLogs, setMealLogs] = useState<MealLog[]>([]);
  const [weeklyMarkings, setWeeklyMarkings] = useState<WeeklyMealMarkingRecord[]>([]);
  const [weeklyPaymentFilter, setWeeklyPaymentFilter] = useState<'all' | 'paid' | 'unpaid'>('paid');
  const [students, setStudents] = useState<Student[]>([]);
  const [activeCampusId, setActiveCampusId] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [planFilter, setPlanFilter] = useState<string>('all');
  const [dietaryFilter, setDietaryFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [markingNotice, setMarkingNotice] = useState<string | null>(null);

  // Scanner Terminal State
  const [scannedCardInput, setScannedCardInput] = useState('');
  const [selectedMealType, setSelectedMealType] = useState<'Breakfast' | 'Lunch' | 'Dinner' | 'Tea / Snack'>('Lunch');
  const [activeScannedCard, setActiveScannedCard] = useState<MealCard | null>(null);
  const [scanMessage, setScanMessage] = useState<{ type: 'success' | 'alert' | 'error'; text: string } | null>(null);

  const [showIssueModal, setShowIssueModal] = useState(false);
  const [cardToEdit, setCardToEdit] = useState<MealCard | null>(null);
  const [cardToPrint, setCardToPrint] = useState<MealCard | null>(null);
  const [confirmDeleteCardId, setConfirmDeleteCardId] = useState<string | null>(null);
  const [showBatchPrintModal, setShowBatchPrintModal] = useState(false);
  const [showDailyTickingModal, setShowDailyTickingModal] = useState(false);
  const [showWeeklyTickingModal, setShowWeeklyTickingModal] = useState(false);
  const [showCameraQrScanner, setShowCameraQrScanner] = useState(false);
  const [dailyTickingDate, setDailyTickingDate] = useState(new Date().toISOString().split('T')[0]);
  const [dailyTickingClass, setDailyTickingClass] = useState('all');
  const [weeklyStartDate, setWeeklyStartDate] = useState('2026-10-12');
  const [weeklyTickingClass, setWeeklyTickingClass] = useState('all');

  // New Card Form
  const [formStudentId, setFormStudentId] = useState<number | ''>('');
  const [formMealPlan, setFormMealPlan] = useState<MealPlanType>('Full Boarding (3 Meals)');
  const [formDietary, setFormDietary] = useState<DietaryType>('Standard');
  const [formMedicalNotes, setFormMedicalNotes] = useState('');
  const [formExpiryDate, setFormExpiryDate] = useState('2026-12-15');

  const systemInfo = dbStore.getSystemInfo();
  const activeCampus = dbStore.getActiveCampus();
  const schoolName = activeCampus?.name || systemInfo.school_name || 'RYN ACADEMY';

  const syncData = () => {
    setActiveCampusId(dbStore.getActiveCampusId());
    setMealCards(dbStore.getMealCards(dbStore.getActiveCampusId()));
    setMealLogs(dbStore.getMealLogs(dbStore.getActiveCampusId()));
    setWeeklyMarkings(dbStore.getWeeklyMealMarkings(weeklyStartDate));
    setStudents(dbStore.getStudents());
  };

  useEffect(() => {
    syncData();
    return dbStore.subscribe(syncData);
  }, [weeklyStartDate]);

  const getMarkingForCard = (cardId: string, studentId: number): WeeklyMealMarkingRecord => {
    const existing = weeklyMarkings.find((m) => m.card_id === cardId && m.week_start === weeklyStartDate);
    if (existing) return existing;
    return {
      record_id: '',
      week_start: weeklyStartDate,
      card_id: cardId,
      student_id: studentId,
      days: { mon: false, tue: false, wed: false, thu: false, fri: false, sat: false, sun: false },
    };
  };

  const handleToggleDay = (card: MealCard, day: 'mon' | 'tue' | 'wed' | 'thu' | 'fri' | 'sat' | 'sun') => {
    const current = getMarkingForCard(card.card_id, card.student_id);
    const nextDays = {
      ...current.days,
      [day]: !current.days[day],
    };
    dbStore.updateWeeklyMealMarking(
      weeklyStartDate,
      card.card_id,
      card.student_id,
      nextDays,
      currentUser?.username || 'Dining Hall Supervisor'
    );
    setWeeklyMarkings(dbStore.getWeeklyMealMarkings(weeklyStartDate));
    setMarkingNotice(`Marked ${day.toUpperCase()} for ${card.student_name}.`);
    setTimeout(() => setMarkingNotice(null), 2500);
  };

  const handleMarkAllDays = (card: MealCard, markAll: boolean) => {
    const nextDays = {
      mon: markAll,
      tue: markAll,
      wed: markAll,
      thu: markAll,
      fri: markAll,
      sat: card.meal_plan.includes('Boarding') ? markAll : false,
      sun: card.meal_plan.includes('Boarding') ? markAll : false,
    };
    dbStore.updateWeeklyMealMarking(
      weeklyStartDate,
      card.card_id,
      card.student_id,
      nextDays,
      currentUser?.username || 'Dining Hall Supervisor'
    );
    setWeeklyMarkings(dbStore.getWeeklyMealMarkings(weeklyStartDate));
    setMarkingNotice(`${markAll ? 'Marked entire week' : 'Cleared week'} for ${card.student_name}.`);
    setTimeout(() => setMarkingNotice(null), 2500);
  };

  const handleMarkAllPaidToday = () => {
    const dayNames: Array<'sun' | 'mon' | 'tue' | 'wed' | 'thu' | 'fri' | 'sat'> = [
      'sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'
    ];
    const todayIndex = new Date().getDay();
    const currentDayKey = dayNames[todayIndex] === 'sun' || dayNames[todayIndex] === 'sat' ? 'mon' : dayNames[todayIndex];

    const targetCards = mealCards.filter((c) => c.payment_status === 'paid');
    targetCards.forEach((card) => {
      const current = getMarkingForCard(card.card_id, card.student_id);
      const nextDays = {
        ...current.days,
        [currentDayKey]: true,
      };
      dbStore.updateWeeklyMealMarking(
        weeklyStartDate,
        card.card_id,
        card.student_id,
        nextDays,
        currentUser?.username || 'Dining Hall Supervisor'
      );
    });
    setWeeklyMarkings(dbStore.getWeeklyMealMarkings(weeklyStartDate));
    setMarkingNotice(`Successfully marked ${currentDayKey.toUpperCase()} meal attendance for all ${targetCards.length} paid learners!`);
    setTimeout(() => setMarkingNotice(null), 3500);
  };

  const handleTogglePaymentStatus = (card: MealCard) => {
    const nextStatus = card.payment_status === 'paid' ? 'unpaid' : 'paid';
    dbStore.updateMealCard(card.card_id, { payment_status: nextStatus });
    setMealCards(dbStore.getMealCards(dbStore.getActiveCampusId()));
    setMarkingNotice(`Payment status for ${card.student_name} updated to ${nextStatus.toUpperCase()}.`);
    setTimeout(() => setMarkingNotice(null), 3000);
  };

  const handleShiftWeek = (deltaDays: number) => {
    const d = new Date(weeklyStartDate);
    d.setDate(d.getDate() + deltaDays);
    const nextDate = d.toISOString().split('T')[0];
    setWeeklyStartDate(nextDate);
    setWeeklyMarkings(dbStore.getWeeklyMealMarkings(nextDate));
  };

  const filteredCards = mealCards.filter((card) => {
    const matchesSearch =
      card.student_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      card.admission_no.toLowerCase().includes(searchQuery.toLowerCase()) ||
      card.card_id.toLowerCase().includes(searchQuery.toLowerCase()) ||
      card.card_number.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesPlan = planFilter === 'all' || card.meal_plan === planFilter;
    const matchesDietary = dietaryFilter === 'all' || card.dietary_requirements === dietaryFilter;
    const matchesStatus = statusFilter === 'all' || card.status === statusFilter;
    return matchesSearch && matchesPlan && matchesDietary && matchesStatus;
  });

  // Handle Scanning Card
  const handleScanOrSubmit = (cardIdentifier?: string) => {
    const query = (cardIdentifier || scannedCardInput).trim();
    if (!query) return;

    const found = mealCards.find(
      (c) =>
        c.card_id.toLowerCase() === query.toLowerCase() ||
        c.card_number.toLowerCase() === query.toLowerCase() ||
        c.admission_no.toLowerCase() === query.toLowerCase() ||
        c.student_name.toLowerCase().includes(query.toLowerCase())
    );

    if (!found) {
      setActiveScannedCard(null);
      setScanMessage({ type: 'error', text: `Unrecognized Meal Card ID / Student record "${query}".` });
      return;
    }

    setActiveScannedCard(found);
    if (found.status !== 'active') {
      setScanMessage({
        type: 'error',
        text: `MEAL PASS INACTIVE: This card is currently marked as ${found.status.toUpperCase()}. Service prohibited.`,
      });
      return;
    }

    if (found.dietary_requirements !== 'Standard') {
      setScanMessage({
        type: 'alert',
        text: `DIETARY ADVISORY: ${found.dietary_requirements.toUpperCase()} required. ${found.medical_notes || ''}`,
      });
    } else {
      setScanMessage({
        type: 'success',
        text: `Meal card verified. Eligible for ${selectedMealType} service.`,
      });
    }
  };

  const handleConfirmServeMeal = () => {
    if (!activeScannedCard) return;

    const isDietary = activeScannedCard.dietary_requirements !== 'Standard';
    const log = dbStore.logMealServing({
      card_id: activeScannedCard.card_id,
      student_id: activeScannedCard.student_id,
      student_name: activeScannedCard.student_name,
      admission_no: activeScannedCard.admission_no,
      meal_type: selectedMealType,
      campus_id: activeScannedCard.campus_id || activeCampusId,
      status: isDietary ? 'dietary_alert' : 'served',
      dietary_alert: isDietary ? `${activeScannedCard.dietary_requirements}: ${activeScannedCard.medical_notes || 'Special meal prepared'}` : undefined,
      server_name: currentUser?.username ? `Staff @${currentUser.username}` : 'Cafeteria Staff',
    });

    setScanMessage({
      type: 'success',
      text: `CONFIRMED: ${selectedMealType} recorded for ${activeScannedCard.student_name} (${log.log_id})!`,
    });
    setScannedCardInput('');
    syncData();
  };

  const handleCreateOrUpdateCard = (e: React.FormEvent) => {
    e.preventDefault();
    if (cardToEdit) {
      dbStore.updateMealCard(cardToEdit.card_id, {
        meal_plan: formMealPlan,
        dietary_requirements: formDietary,
        medical_notes: formMedicalNotes,
        expiry_date: formExpiryDate,
      });
      setCardToEdit(null);
    } else {
      if (!formStudentId) return;
      const st = students.find((s) => s.student_id === Number(formStudentId));
      if (!st) return;

      dbStore.issueMealCard({
        card_number: `CARD-${Math.floor(100000 + Math.random() * 900000)}`,
        student_id: st.student_id,
        student_name: `${st.first_name} ${st.last_name}`,
        admission_no: st.admission_no,
        class_name: st.class_name || 'Boarding Stream',
        campus_id: st.campus_id || 'campus_sec',
        meal_plan: formMealPlan,
        dietary_requirements: formDietary,
        medical_notes: formMedicalNotes,
        status: 'active',
        issued_date: new Date().toISOString().split('T')[0],
        expiry_date: formExpiryDate,
      });
    }

    setShowIssueModal(false);
    setFormStudentId('');
    setFormMedicalNotes('');
    syncData();
  };

  const handleDeleteCard = (cardId: string) => {
    dbStore.deleteMealCard(cardId);
    setConfirmDeleteCardId(null);
    syncData();
  };

  const handleToggleCardStatus = (card: MealCard) => {
    const nextStatus = card.status === 'active' ? 'suspended' : 'active';
    dbStore.updateMealCard(card.card_id, { status: nextStatus });
    syncData();
  };

  return (
    <div className="space-y-6">
      {/* Module Title Banner */}
      <div className="bg-gradient-to-r from-amber-900 via-orange-950 to-slate-900 text-white rounded-2xl p-6 sm:p-8 shadow-xl relative overflow-hidden border border-amber-800/40">
        <div className="absolute right-0 top-0 w-80 h-80 bg-amber-500/10 rounded-full blur-3xl pointer-events-none" />
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6 relative z-10">
          <div className="space-y-2">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-amber-300">
              <UtensilsCrossed className="w-4 h-4 text-amber-400" />
              <span>Dining Hall &amp; Cafeteria Management</span>
              <span className="px-2 py-0.5 bg-amber-500/20 text-amber-200 border border-amber-400/30 rounded-full text-[10px]">
                MEAL CARDS &amp; BOARDING DIETS
              </span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
              Institutional Meal Cards &amp; Nutrition Services
            </h2>
            <p className="text-xs sm:text-sm text-amber-100/80 max-w-2xl leading-relaxed">
              Issue RFID/barcode smart meal passes for boarders and day scholars, verify dietary restrictions and allergies, conduct daily dining hall check-ins, and print official student meal cards.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              onClick={() => {
                setCardToEdit(null);
                setShowIssueModal(true);
              }}
              className="px-4 py-2.5 bg-amber-500 hover:bg-amber-400 text-slate-950 rounded-xl font-bold text-xs flex items-center gap-2 transition shadow-md cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Issue New Meal Card</span>
            </button>
            <button
              onClick={() => setShowBatchPrintModal(true)}
              className="px-3.5 py-2.5 bg-white/10 hover:bg-white/20 text-white border border-white/20 rounded-xl font-semibold text-xs flex items-center gap-2 transition cursor-pointer"
            >
              <Printer className="w-4 h-4 text-amber-300" />
              <span>Batch Cards</span>
            </button>
            <button
              onClick={() => setShowDailyTickingModal(true)}
              className="px-3.5 py-2.5 bg-emerald-600/90 hover:bg-emerald-600 text-white rounded-xl font-bold text-xs flex items-center gap-2 transition shadow-xs cursor-pointer"
              title="Print daily meal attendance ticking sheet with checkboxes"
            >
              <Calendar className="w-4 h-4 text-emerald-200" />
              <span>Daily Ticking Sheet</span>
            </button>
            <button
              onClick={() => setShowWeeklyTickingModal(true)}
              className="px-3.5 py-2.5 bg-indigo-600/90 hover:bg-indigo-600 text-white rounded-xl font-bold text-xs flex items-center gap-2 transition shadow-xs cursor-pointer"
              title="Print weekly meal attendance grid for physical ticking"
            >
              <Printer className="w-4 h-4 text-indigo-200" />
              <span>Weekly Ticking Sheet</span>
            </button>
          </div>
        </div>

        {/* Quick KPI Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-6 pt-6 border-t border-amber-700/40 text-xs">
          <div className="bg-black/20 rounded-xl p-3 border border-white/10">
            <span className="text-[11px] text-amber-200/80 block">Active Meal Cards</span>
            <span className="text-xl font-bold text-white font-mono">
              {mealCards.filter((c) => c.status === 'active').length}
            </span>
          </div>
          <div className="bg-black/20 rounded-xl p-3 border border-white/10">
            <span className="text-[11px] text-amber-200/80 block">Full Boarding Passes</span>
            <span className="text-xl font-bold text-amber-300 font-mono">
              {mealCards.filter((c) => c.meal_plan.includes('Full Boarding')).length}
            </span>
          </div>
          <div className="bg-black/20 rounded-xl p-3 border border-white/10">
            <span className="text-[11px] text-amber-200/80 block">Special Dietary Alerts</span>
            <span className="text-xl font-bold text-rose-300 font-mono">
              {mealCards.filter((c) => c.dietary_requirements !== 'Standard').length}
            </span>
          </div>
          <div className="bg-black/20 rounded-xl p-3 border border-white/10">
            <span className="text-[11px] text-amber-200/80 block">Meals Served Today</span>
            <span className="text-xl font-bold text-emerald-300 font-mono">{mealLogs.length}</span>
          </div>
        </div>
      </div>

      {/* Sub-Navigation Pill Tabs */}
      <div className="flex items-center gap-1.5 p-1 bg-slate-100 rounded-xl border border-slate-200 overflow-x-auto text-xs font-semibold">
        <button
          onClick={() => setActiveSubTab('cards')}
          className={`flex items-center gap-2 px-4 py-2 rounded-lg transition cursor-pointer whitespace-nowrap ${
            activeSubTab === 'cards'
              ? 'bg-white text-slate-900 shadow-sm font-bold'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <CreditCard className="w-4 h-4 text-amber-600" />
          <span>Meal Card Directory ({mealCards.length})</span>
        </button>

        <button
          onClick={() => setActiveSubTab('weekly_marking')}
          className={`flex items-center gap-2 px-4 py-2 rounded-lg transition cursor-pointer whitespace-nowrap ${
            activeSubTab === 'weekly_marking'
              ? 'bg-white text-emerald-950 shadow-sm font-bold'
              : 'text-emerald-700 hover:text-emerald-900'
          }`}
        >
          <CalendarCheck className="w-4 h-4 text-emerald-600" />
          <span>Weekly Marking (Paid Learners)</span>
          <span className="px-1.5 py-0.5 bg-emerald-100 text-emerald-800 text-[10px] rounded font-mono font-bold">
            WEEKLY REGISTER
          </span>
        </button>

        <button
          onClick={() => setActiveSubTab('scanner')}
          className={`flex items-center gap-2 px-4 py-2 rounded-lg transition cursor-pointer ${
            activeSubTab === 'scanner'
              ? 'bg-white text-slate-900 shadow-sm font-bold'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <QrCode className="w-4 h-4 text-indigo-600" />
          <span>Live Cafeteria Terminal &amp; Scanner</span>
          <span className="px-1.5 py-0.5 bg-emerald-100 text-emerald-800 text-[10px] rounded font-mono font-bold">
            LIVE
          </span>
        </button>

        <button
          onClick={() => setActiveSubTab('logs')}
          className={`flex items-center gap-2 px-4 py-2 rounded-lg transition cursor-pointer ${
            activeSubTab === 'logs'
              ? 'bg-white text-slate-900 shadow-sm font-bold'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <Clock className="w-4 h-4 text-purple-600" />
          <span>Meal Serving Logs ({mealLogs.length})</span>
        </button>
      </div>

      {/* SUB-TAB 1: MEAL CARD DIRECTORY */}
      {activeSubTab === 'cards' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-5 shadow-xs">
          {/* Controls: Search & Filters */}
          <div className="flex flex-col lg:flex-row gap-3 items-stretch lg:items-center justify-between">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search meal cards by pupil name, admission no, card ID or barcode..."
                className="w-full pl-9 pr-3 py-2 text-xs border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2 text-xs">
              <select
                value={planFilter}
                onChange={(e) => setPlanFilter(e.target.value)}
                className="px-3 py-2 border border-slate-200 rounded-xl text-slate-700 bg-white"
              >
                <option value="all">All Meal Plans</option>
                <option value="Full Boarding (3 Meals)">Full Boarding (3 Meals)</option>
                <option value="Day Scholar Lunch Only">Day Scholar Lunch Only</option>
                <option value="Day Scholar Breakfast + Lunch">Day Scholar Breakfast + Lunch</option>
              </select>

              <select
                value={dietaryFilter}
                onChange={(e) => setDietaryFilter(e.target.value)}
                className="px-3 py-2 border border-slate-200 rounded-xl text-slate-700 bg-white"
              >
                <option value="all">All Diets / Allergies</option>
                <option value="Standard">Standard</option>
                <option value="Vegetarian">Vegetarian</option>
                <option value="Halal">Halal</option>
                <option value="Lactose Intolerant">Lactose Intolerant</option>
                <option value="Nut Allergy">Nut Allergy</option>
                <option value="Gluten-Free">Gluten-Free</option>
              </select>

              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="px-3 py-2 border border-slate-200 rounded-xl text-slate-700 bg-white"
              >
                <option value="all">All Statuses</option>
                <option value="active">Active Passes</option>
                <option value="suspended">Suspended</option>
                <option value="expired">Expired</option>
              </select>
            </div>
          </div>

          {/* Table */}
          <div className="overflow-x-auto border border-slate-200 rounded-xl">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-700 font-bold uppercase tracking-wider text-[11px]">
                  <th className="py-3 px-3.5">Card ID / RFID</th>
                  <th className="py-3 px-3.5">Pupil Details</th>
                  <th className="py-3 px-3.5">Class / Stream</th>
                  <th className="py-3 px-3.5">Meal Plan</th>
                  <th className="py-3 px-3.5">Dietary / Allergy Status</th>
                  <th className="py-3 px-3.5">Status</th>
                  <th className="py-3 px-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredCards.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-8 text-center text-slate-400">
                      No meal cards match your search criteria.
                    </td>
                  </tr>
                ) : (
                  filteredCards.map((card) => {
                    const isAllergic = card.dietary_requirements !== 'Standard';
                    return (
                      <tr key={card.card_id} className="hover:bg-slate-50/70 transition-colors">
                        <td className="py-3 px-3.5">
                          <div className="font-mono font-bold text-slate-900">{card.card_id}</div>
                          <div className="font-mono text-[10px] text-slate-400">{card.card_number}</div>
                        </td>
                        <td className="py-3 px-3.5">
                          <div className="font-bold text-slate-900">{card.student_name}</div>
                          <div className="text-[11px] text-slate-500 font-mono">{card.admission_no}</div>
                        </td>
                        <td className="py-3 px-3.5 font-medium text-slate-700">
                          {card.class_name}
                        </td>
                        <td className="py-3 px-3.5">
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-semibold bg-amber-50 text-amber-900 border border-amber-200">
                            <Coffee className="w-3 h-3 text-amber-600" />
                            {card.meal_plan}
                          </span>
                        </td>
                        <td className="py-3 px-3.5">
                          {isAllergic ? (
                            <div className="space-y-0.5">
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold bg-rose-50 text-rose-800 border border-rose-200">
                                <AlertTriangle className="w-3 h-3 text-rose-600" />
                                {card.dietary_requirements}
                              </span>
                              {card.medical_notes && (
                                <p className="text-[10px] text-rose-600 line-clamp-1 max-w-xs">
                                  {card.medical_notes}
                                </p>
                              )}
                            </div>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-medium bg-emerald-50 text-emerald-800 border border-emerald-200">
                              <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                              Standard Menu
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-3.5">
                          <button
                            onClick={() => handleToggleCardStatus(card)}
                            className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase cursor-pointer border transition ${
                              card.status === 'active'
                                ? 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100'
                                : 'bg-rose-50 text-rose-800 border-rose-200 hover:bg-rose-100'
                            }`}
                          >
                            {card.status}
                          </button>
                        </td>
                        <td className="py-3 px-3.5 text-right">
                          <div className="inline-flex items-center gap-1 justify-end">
                            {confirmDeleteCardId === card.card_id ? (
                              <div className="inline-flex items-center gap-1 bg-rose-50 border border-rose-200 px-2 py-1 rounded-lg">
                                <span className="text-[10px] font-semibold text-rose-800">Delete?</span>
                                <button
                                  type="button"
                                  onClick={() => handleDeleteCard(card.card_id)}
                                  className="px-1.5 py-0.5 bg-rose-600 text-white rounded text-[10px] font-bold cursor-pointer"
                                >
                                  Yes
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteCardId(null)}
                                  className="px-1.5 py-0.5 bg-white border border-slate-200 text-slate-600 rounded text-[10px] cursor-pointer"
                                >
                                  No
                                </button>
                              </div>
                            ) : (
                              <>
                                <button
                                  onClick={() => setCardToPrint(card)}
                                  className="p-1.5 text-slate-600 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition cursor-pointer"
                                  title="Print Official Laminated Meal Card"
                                >
                                  <Printer className="w-4 h-4" />
                                </button>
                                <button
                                  onClick={() => {
                                    setCardToEdit(card);
                                    setFormMealPlan(card.meal_plan);
                                    setFormDietary(card.dietary_requirements);
                                    setFormMedicalNotes(card.medical_notes || '');
                                    setFormExpiryDate(card.expiry_date);
                                    setShowIssueModal(true);
                                  }}
                                  className="p-1.5 text-slate-600 hover:text-amber-600 hover:bg-amber-50 rounded-lg transition cursor-pointer"
                                  title="Edit Card & Diets"
                                >
                                  <Edit2 className="w-4 h-4" />
                                </button>
                                <button
                                  onClick={() => setConfirmDeleteCardId(card.card_id)}
                                  className="p-1.5 text-slate-600 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition cursor-pointer"
                                  title="Delete Record"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* SUB-TAB: WEEKLY MEAL ATTENDANCE MARKING FOR PAID LEARNERS */}
      {activeSubTab === 'weekly_marking' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-6 shadow-xs">
          {/* Header & Explanation */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-4">
            <div>
              <div className="flex items-center gap-2">
                <CalendarCheck className="w-5 h-5 text-emerald-600" />
                <h3 className="text-base font-bold text-slate-900">
                  Weekly Dining Hall Attendance &amp; Marking Register
                </h3>
                <span className="px-2 py-0.5 bg-emerald-100 text-emerald-800 text-[10px] rounded font-mono font-bold">
                  PAID LEARNERS
                </span>
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                Weekly meal attendance marking for paid boarding and day scholars. Supervisors can record attendance day-by-day.
              </p>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleMarkAllPaidToday}
                className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold transition flex items-center gap-1.5 shadow-2xs cursor-pointer"
                title="Mark all paid learners served for today's dining session"
              >
                <Check className="w-3.5 h-3.5" />
                <span>Mark All Paid Today</span>
              </button>
              <button
                type="button"
                onClick={() => setShowWeeklyTickingModal(true)}
                className="px-3.5 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-bold transition flex items-center gap-1.5 shadow-2xs cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5 text-indigo-400" />
                <span>Print Weekly Sheet</span>
              </button>
            </div>
          </div>

          {/* Toast Notification */}
          {markingNotice && (
            <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl text-xs font-semibold flex items-center justify-between shadow-2xs">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>{markingNotice}</span>
              </div>
              <button onClick={() => setMarkingNotice(null)} className="text-emerald-600 hover:text-emerald-900 cursor-pointer">
                &times;
              </button>
            </div>
          )}

          {/* Filters & Week Controls */}
          <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 flex flex-wrap items-center justify-between gap-4 text-xs">
            {/* Week Commencing Selector */}
            <div className="flex items-center gap-2">
              <span className="font-bold text-slate-700">Week Commencing:</span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => handleShiftWeek(-7)}
                  className="p-1.5 bg-white hover:bg-slate-100 border border-slate-300 rounded-lg text-slate-700 cursor-pointer"
                  title="Previous Week"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                </button>
                <input
                  type="date"
                  value={weeklyStartDate}
                  onChange={(e) => {
                    setWeeklyStartDate(e.target.value);
                    setWeeklyMarkings(dbStore.getWeeklyMealMarkings(e.target.value));
                  }}
                  className="px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg text-slate-800 font-bold font-mono text-xs focus:outline-none focus:ring-1 focus:ring-emerald-500"
                />
                <button
                  type="button"
                  onClick={() => handleShiftWeek(7)}
                  className="p-1.5 bg-white hover:bg-slate-100 border border-slate-300 rounded-lg text-slate-700 cursor-pointer"
                  title="Next Week"
                >
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* Payment Filter Toggle */}
            <div className="flex items-center gap-1 p-1 bg-white border border-slate-200 rounded-xl font-bold">
              <button
                type="button"
                onClick={() => setWeeklyPaymentFilter('paid')}
                className={`px-3 py-1.5 rounded-lg transition cursor-pointer flex items-center gap-1.5 ${
                  weeklyPaymentFilter === 'paid'
                    ? 'bg-emerald-600 text-white shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <span>Paid Learners ({mealCards.filter((c) => c.payment_status === 'paid').length})</span>
              </button>
              <button
                type="button"
                onClick={() => setWeeklyPaymentFilter('all')}
                className={`px-3 py-1.5 rounded-lg transition cursor-pointer ${
                  weeklyPaymentFilter === 'all'
                    ? 'bg-indigo-600 text-white shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <span>All Enrolled ({mealCards.length})</span>
              </button>
              <button
                type="button"
                onClick={() => setWeeklyPaymentFilter('unpaid')}
                className={`px-3 py-1.5 rounded-lg transition cursor-pointer ${
                  weeklyPaymentFilter === 'unpaid'
                    ? 'bg-rose-600 text-white shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <span>Unpaid / Partial ({mealCards.filter((c) => c.payment_status !== 'paid').length})</span>
              </button>
            </div>

            {/* Class Stream Filter */}
            <div className="flex items-center gap-2">
              <span className="font-bold text-slate-700">Filter Class:</span>
              <select
                value={weeklyTickingClass}
                onChange={(e) => setWeeklyTickingClass(e.target.value)}
                className="px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg text-slate-800 font-semibold text-xs focus:outline-none focus:ring-1 focus:ring-emerald-500"
              >
                <option value="all">All Classes &amp; Streams</option>
                {Array.from(new Set(mealCards.map((c) => c.class_name))).map((cn) => (
                  <option key={cn} value={cn}>
                    {cn}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Interactive Weekly Marking Table */}
          <div className="overflow-x-auto rounded-xl border border-slate-200">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-100 text-slate-800 font-bold uppercase text-[10px] tracking-wider border-b border-slate-200">
                  <th className="py-3 px-3 w-10 text-center">#</th>
                  <th className="py-3 px-3">Pupil &amp; Admission</th>
                  <th className="py-3 px-3">Class</th>
                  <th className="py-3 px-3">Meal Plan</th>
                  <th className="py-3 px-3 text-center">Payment Status</th>
                  <th className="py-3 px-2 text-center w-14">Mon</th>
                  <th className="py-3 px-2 text-center w-14">Tue</th>
                  <th className="py-3 px-2 text-center w-14">Wed</th>
                  <th className="py-3 px-2 text-center w-14">Thu</th>
                  <th className="py-3 px-2 text-center w-14">Fri</th>
                  <th className="py-3 px-2 text-center w-14">Sat</th>
                  <th className="py-3 px-2 text-center w-14">Sun</th>
                  <th className="py-3 px-3 text-center w-20">Served</th>
                  <th className="py-3 px-3 text-center w-28">Quick Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 bg-white">
                {(() => {
                  const targetList = mealCards.filter((card) => {
                    const matchesSearch =
                      card.student_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
                      card.admission_no.toLowerCase().includes(searchQuery.toLowerCase());
                    const matchesClass =
                      weeklyTickingClass === 'all' || card.class_name.toLowerCase().includes(weeklyTickingClass.toLowerCase());
                    const matchesPayment =
                      weeklyPaymentFilter === 'all'
                        ? true
                        : weeklyPaymentFilter === 'paid'
                        ? card.payment_status === 'paid'
                        : card.payment_status !== 'paid';
                    return matchesSearch && matchesClass && matchesPayment;
                  });

                  if (targetList.length === 0) {
                    return (
                      <tr>
                        <td colSpan={14} className="py-8 text-center text-slate-400">
                          No meal card holders found matching this filter criteria.
                        </td>
                      </tr>
                    );
                  }

                  return targetList.map((card, idx) => {
                    const record = getMarkingForCard(card.card_id, card.student_id);
                    const days = record.days;
                    const servedCount = [days.mon, days.tue, days.wed, days.thu, days.fri, days.sat, days.sun].filter(Boolean).length;
                    const isBoarding = card.meal_plan.includes('Boarding');
                    const maxDays = isBoarding ? 7 : 5;
                    const isPaid = card.payment_status === 'paid';

                    return (
                      <tr key={card.card_id} className={`hover:bg-slate-50/80 transition ${!isPaid ? 'bg-rose-50/20' : ''}`}>
                        <td className="py-2.5 px-3 text-center font-mono text-slate-500 font-bold">
                          {idx + 1}
                        </td>
                        <td className="py-2.5 px-3">
                          <div className="font-bold text-slate-900">{card.student_name}</div>
                          <div className="text-[10px] font-mono text-slate-500">{card.admission_no}</div>
                          {card.dietary_requirements !== 'Standard' && (
                            <span className="inline-block mt-0.5 text-[9px] font-bold text-rose-700 bg-rose-50 px-1 rounded border border-rose-200">
                              ⚠ {card.dietary_requirements}
                            </span>
                          )}
                        </td>
                        <td className="py-2.5 px-3 text-slate-700 font-medium">
                          {card.class_name}
                        </td>
                        <td className="py-2.5 px-3 text-slate-700">
                          <span className="text-[11px] font-semibold">{card.meal_plan}</span>
                        </td>
                        {/* Payment Status Badge with Click to Toggle */}
                        <td className="py-2.5 px-3 text-center">
                          <button
                            type="button"
                            onClick={() => handleTogglePaymentStatus(card)}
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold cursor-pointer transition ${
                              card.payment_status === 'paid'
                                ? 'bg-emerald-100 text-emerald-800 hover:bg-emerald-200 border border-emerald-300'
                                : card.payment_status === 'partial'
                                ? 'bg-amber-100 text-amber-800 hover:bg-amber-200 border border-amber-300'
                                : 'bg-rose-100 text-rose-800 hover:bg-rose-200 border border-rose-300'
                            }`}
                            title="Click to toggle learner meal fee payment status"
                          >
                            {card.payment_status === 'paid' ? 'PAID [✓]' : (card.payment_status || 'UNPAID').toUpperCase()}
                          </button>
                        </td>

                        {/* Monday */}
                        <td className="py-2 px-1 text-center">
                          <button
                            type="button"
                            onClick={() => handleToggleDay(card, 'mon')}
                            className={`w-7 h-7 mx-auto rounded-lg flex items-center justify-center font-bold text-xs transition cursor-pointer ${
                              days.mon
                                ? 'bg-emerald-600 text-white shadow-2xs'
                                : 'bg-slate-100 text-slate-400 hover:bg-slate-200 border border-slate-300'
                            }`}
                            title={`Toggle Monday for ${card.student_name}`}
                          >
                            {days.mon ? '✓' : ''}
                          </button>
                        </td>

                        {/* Tuesday */}
                        <td className="py-2 px-1 text-center">
                          <button
                            type="button"
                            onClick={() => handleToggleDay(card, 'tue')}
                            className={`w-7 h-7 mx-auto rounded-lg flex items-center justify-center font-bold text-xs transition cursor-pointer ${
                              days.tue
                                ? 'bg-emerald-600 text-white shadow-2xs'
                                : 'bg-slate-100 text-slate-400 hover:bg-slate-200 border border-slate-300'
                            }`}
                            title={`Toggle Tuesday for ${card.student_name}`}
                          >
                            {days.tue ? '✓' : ''}
                          </button>
                        </td>

                        {/* Wednesday */}
                        <td className="py-2 px-1 text-center">
                          <button
                            type="button"
                            onClick={() => handleToggleDay(card, 'wed')}
                            className={`w-7 h-7 mx-auto rounded-lg flex items-center justify-center font-bold text-xs transition cursor-pointer ${
                              days.wed
                                ? 'bg-emerald-600 text-white shadow-2xs'
                                : 'bg-slate-100 text-slate-400 hover:bg-slate-200 border border-slate-300'
                            }`}
                            title={`Toggle Wednesday for ${card.student_name}`}
                          >
                            {days.wed ? '✓' : ''}
                          </button>
                        </td>

                        {/* Thursday */}
                        <td className="py-2 px-1 text-center">
                          <button
                            type="button"
                            onClick={() => handleToggleDay(card, 'thu')}
                            className={`w-7 h-7 mx-auto rounded-lg flex items-center justify-center font-bold text-xs transition cursor-pointer ${
                              days.thu
                                ? 'bg-emerald-600 text-white shadow-2xs'
                                : 'bg-slate-100 text-slate-400 hover:bg-slate-200 border border-slate-300'
                            }`}
                            title={`Toggle Thursday for ${card.student_name}`}
                          >
                            {days.thu ? '✓' : ''}
                          </button>
                        </td>

                        {/* Friday */}
                        <td className="py-2 px-1 text-center">
                          <button
                            type="button"
                            onClick={() => handleToggleDay(card, 'fri')}
                            className={`w-7 h-7 mx-auto rounded-lg flex items-center justify-center font-bold text-xs transition cursor-pointer ${
                              days.fri
                                ? 'bg-emerald-600 text-white shadow-2xs'
                                : 'bg-slate-100 text-slate-400 hover:bg-slate-200 border border-slate-300'
                            }`}
                            title={`Toggle Friday for ${card.student_name}`}
                          >
                            {days.fri ? '✓' : ''}
                          </button>
                        </td>

                        {/* Saturday */}
                        <td className="py-2 px-1 text-center">
                          <button
                            type="button"
                            onClick={() => handleToggleDay(card, 'sat')}
                            className={`w-7 h-7 mx-auto rounded-lg flex items-center justify-center font-bold text-xs transition cursor-pointer ${
                              days.sat
                                ? 'bg-emerald-600 text-white shadow-2xs'
                                : isBoarding
                                ? 'bg-slate-100 text-slate-400 hover:bg-slate-200 border border-slate-300'
                                : 'bg-slate-50 text-slate-300 opacity-40'
                            }`}
                            title={`Toggle Saturday for ${card.student_name}`}
                          >
                            {days.sat ? '✓' : ''}
                          </button>
                        </td>

                        {/* Sunday */}
                        <td className="py-2 px-1 text-center">
                          <button
                            type="button"
                            onClick={() => handleToggleDay(card, 'sun')}
                            className={`w-7 h-7 mx-auto rounded-lg flex items-center justify-center font-bold text-xs transition cursor-pointer ${
                              days.sun
                                ? 'bg-emerald-600 text-white shadow-2xs'
                                : isBoarding
                                ? 'bg-slate-100 text-slate-400 hover:bg-slate-200 border border-slate-300'
                                : 'bg-slate-50 text-slate-300 opacity-40'
                            }`}
                            title={`Toggle Sunday for ${card.student_name}`}
                          >
                            {days.sun ? '✓' : ''}
                          </button>
                        </td>

                        {/* Total Count */}
                        <td className="py-2.5 px-3 text-center font-mono font-bold">
                          <span className={servedCount > 0 ? 'text-emerald-700' : 'text-slate-400'}>
                            {servedCount}/{maxDays}
                          </span>
                        </td>

                        {/* Row Quick Action */}
                        <td className="py-2.5 px-3 text-center">
                          <div className="flex items-center justify-center gap-1">
                            <button
                              type="button"
                              onClick={() => handleMarkAllDays(card, true)}
                              className="px-2 py-1 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 font-bold rounded text-[10px] border border-emerald-200 cursor-pointer"
                              title="Mark entire week served"
                            >
                              All
                            </button>
                            <button
                              type="button"
                              onClick={() => handleMarkAllDays(card, false)}
                              className="px-2 py-1 bg-slate-100 hover:bg-slate-200 text-slate-600 rounded text-[10px] border border-slate-200 cursor-pointer"
                              title="Clear all week marks"
                            >
                              Clear
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  });
                })()}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* SUB-TAB 2: LIVE CAFETERIA TERMINAL & SCANNER */}
      {activeSubTab === 'scanner' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Scanner Input Panel */}
          <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 p-6 space-y-6 shadow-xs">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-4">
              <div>
                <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                  <QrCode className="w-5 h-5 text-indigo-600" />
                  <span>Cafeteria Dining Line Terminal</span>
                </h3>
                <p className="text-xs text-slate-500">
                  Scan barcode, tap RFID smart card, or look up pupil admission number for serving
                </p>
              </div>

              {/* Service Type Switcher */}
              <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl text-xs font-bold">
                {(['Breakfast', 'Lunch', 'Dinner', 'Tea / Snack'] as const).map((meal) => (
                  <button
                    key={meal}
                    type="button"
                    onClick={() => setSelectedMealType(meal)}
                    className={`px-3 py-1.5 rounded-lg transition cursor-pointer ${
                      selectedMealType === meal
                        ? 'bg-amber-600 text-white shadow-2xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {meal}
                  </button>
                ))}
              </div>
            </div>

            {/* Input Form */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleScanOrSubmit();
              }}
              className="space-y-3"
            >
              <label className="block text-xs font-bold text-slate-700">
                Card ID / RFID Code / Pupil Admission Number
              </label>
              <div className="flex gap-2">
                <div className="relative flex-1">
                  <QrCode className="w-5 h-5 text-indigo-500 absolute left-3.5 top-3" />
                  <input
                    type="text"
                    value={scannedCardInput}
                    onChange={(e) => setScannedCardInput(e.target.value)}
                    placeholder="e.g. CARD-883901, MC-2026-001, RYN-2026-001 or student name..."
                    className="w-full pl-11 pr-4 py-3 text-sm font-mono border-2 border-slate-300 focus:border-indigo-600 rounded-xl focus:outline-none transition"
                    autoFocus
                  />
                </div>
                <button
                  type="button"
                  onClick={() => setShowCameraQrScanner(true)}
                  className="px-4 py-3 bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-300 font-bold text-xs rounded-xl transition flex items-center gap-1.5 cursor-pointer shrink-0"
                  title="Open device camera to scan pupil meal card QR or barcode"
                >
                  <Camera className="w-4 h-4 text-indigo-600" />
                  <span className="hidden sm:inline">Scan Camera QR</span>
                </button>
                <button
                  type="submit"
                  className="px-6 py-3 bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs rounded-xl transition shadow-xs cursor-pointer shrink-0"
                >
                  Scan Card
                </button>
              </div>
            </form>

            {/* Scan Feedback Message */}
            {scanMessage && (
              <div
                className={`p-4 rounded-xl text-xs flex items-start gap-3 border ${
                  scanMessage.type === 'error'
                    ? 'bg-rose-50 border-rose-200 text-rose-800'
                    : scanMessage.type === 'alert'
                    ? 'bg-amber-50 border-amber-300 text-amber-900'
                    : 'bg-emerald-50 border-emerald-200 text-emerald-900'
                }`}
              >
                {scanMessage.type === 'error' ? (
                  <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0" />
                ) : scanMessage.type === 'alert' ? (
                  <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0" />
                ) : (
                  <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                )}
                <div className="space-y-0.5">
                  <div className="font-bold">{scanMessage.text}</div>
                </div>
              </div>
            )}

            {/* Active Card Verified Sheet */}
            {activeScannedCard && (
              <div className="border border-slate-200 rounded-2xl p-5 bg-gradient-to-br from-slate-50 to-white space-y-5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="flex items-center gap-4">
                    <div className="w-14 h-14 rounded-2xl bg-amber-500/10 border border-amber-400 flex items-center justify-center font-bold text-lg text-amber-800 font-mono">
                      {activeScannedCard.student_name.slice(0, 2).toUpperCase()}
                    </div>
                    <div>
                      <h4 className="text-lg font-bold text-slate-900">{activeScannedCard.student_name}</h4>
                      <p className="text-xs text-slate-500">
                        Admission: <span className="font-mono font-semibold text-slate-700">{activeScannedCard.admission_no}</span> · Class: <span className="font-semibold text-slate-700">{activeScannedCard.class_name}</span>
                      </p>
                    </div>
                  </div>

                  <span
                    className={`px-3 py-1 rounded-full text-xs font-bold uppercase ${
                      activeScannedCard.status === 'active'
                        ? 'bg-emerald-100 text-emerald-800'
                        : 'bg-rose-100 text-rose-800'
                    }`}
                  >
                    {activeScannedCard.status}
                  </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
                  <div className="p-3 bg-white rounded-xl border border-slate-200">
                    <span className="text-[10px] text-slate-400 block font-semibold uppercase">Assigned Meal Plan</span>
                    <span className="font-bold text-slate-800 mt-1 block">{activeScannedCard.meal_plan}</span>
                  </div>
                  <div className="p-3 bg-white rounded-xl border border-slate-200">
                    <span className="text-[10px] text-slate-400 block font-semibold uppercase">Dietary Specification</span>
                    <span
                      className={`font-bold mt-1 block ${
                        activeScannedCard.dietary_requirements !== 'Standard'
                          ? 'text-rose-600'
                          : 'text-emerald-700'
                      }`}
                    >
                      {activeScannedCard.dietary_requirements}
                    </span>
                  </div>
                  <div className="p-3 bg-white rounded-xl border border-slate-200">
                    <span className="text-[10px] text-slate-400 block font-semibold uppercase">Card Validity</span>
                    <span className="font-mono text-slate-700 mt-1 block">Valid to {activeScannedCard.expiry_date}</span>
                  </div>
                </div>

                {activeScannedCard.medical_notes && (
                  <div className="p-3.5 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-900 flex items-start gap-2.5">
                    <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                    <div>
                      <strong className="block text-rose-800">Critical Medical &amp; Diet Instruction:</strong>
                      <span>{activeScannedCard.medical_notes}</span>
                    </div>
                  </div>
                )}

                <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
                  <button
                    type="button"
                    onClick={() => setActiveScannedCard(null)}
                    className="px-4 py-2 border border-slate-200 text-slate-700 text-xs font-semibold rounded-xl hover:bg-slate-100 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={handleConfirmServeMeal}
                    disabled={activeScannedCard.status !== 'active'}
                    className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-bold rounded-xl transition shadow-xs cursor-pointer flex items-center gap-2"
                  >
                    <Check className="w-4 h-4" />
                    <span>Confirm &amp; Log {selectedMealType}</span>
                  </button>
                </div>
              </div>
            )}

            {/* Quick Test Tapping Buttons */}
            <div>
              <span className="text-xs font-bold text-slate-700 block mb-2">
                Quick Simulation: Tap Enrolled Boarders
              </span>
              <div className="flex flex-wrap gap-2">
                {mealCards.slice(0, 6).map((c) => (
                  <button
                    key={c.card_id}
                    type="button"
                    onClick={() => {
                      setScannedCardInput(c.card_id);
                      handleScanOrSubmit(c.card_id);
                    }}
                    className="px-3 py-1.5 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-lg text-xs font-medium text-slate-700 cursor-pointer flex items-center gap-1.5 transition"
                  >
                    <Coffee className="w-3.5 h-3.5 text-amber-600" />
                    <span>{c.student_name}</span>
                    <span className="text-[10px] text-slate-400 font-mono">({c.dietary_requirements})</span>
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Recent Meals Feed */}
          <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4 shadow-xs">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <Clock className="w-4 h-4 text-purple-600" />
                <span>Live Serving Feed</span>
              </h3>
              <span className="text-[11px] text-slate-400">{mealLogs.length} logged</span>
            </div>

            <div className="space-y-3 max-h-[480px] overflow-y-auto pr-1">
              {mealLogs.length === 0 ? (
                <div className="text-center py-10 text-slate-400 text-xs">
                  No meals served yet today.
                </div>
              ) : (
                mealLogs.map((log) => (
                  <div
                    key={log.log_id}
                    className="p-3 bg-slate-50 rounded-xl border border-slate-200 text-xs space-y-1"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-slate-900">{log.student_name}</span>
                      <span className="text-[10px] font-mono text-slate-400">{log.timestamp.slice(11, 16)}</span>
                    </div>
                    <div className="flex items-center justify-between text-[11px] text-slate-600">
                      <span>{log.meal_type} · {log.server_name}</span>
                      {log.dietary_alert ? (
                        <span className="text-amber-700 font-bold text-[10px]">Diet Alert</span>
                      ) : (
                        <span className="text-emerald-700 font-semibold text-[10px]">Normal</span>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* SUB-TAB 3: MEAL SERVING LOGS */}
      {activeSubTab === 'logs' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4 shadow-xs">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-base font-bold text-slate-900">Cafeteria Historical Attendance Logs</h3>
              <p className="text-xs text-slate-500">Full audit log of meals logged with server IDs and dietary advisories</p>
            </div>
          </div>

          <div className="overflow-x-auto border border-slate-200 rounded-xl">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-700 font-bold uppercase tracking-wider text-[11px]">
                  <th className="py-3 px-3.5">Log ID</th>
                  <th className="py-3 px-3.5">Timestamp</th>
                  <th className="py-3 px-3.5">Pupil Name</th>
                  <th className="py-3 px-3.5">Admission No</th>
                  <th className="py-3 px-3.5">Meal Service</th>
                  <th className="py-3 px-3.5">Server / Station</th>
                  <th className="py-3 px-3.5">Dietary Notes</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {mealLogs.map((log) => (
                  <tr key={log.log_id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-2.5 px-3.5 font-mono font-bold text-slate-800">{log.log_id}</td>
                    <td className="py-2.5 px-3.5 font-mono text-slate-600">{log.timestamp}</td>
                    <td className="py-2.5 px-3.5 font-bold text-slate-900">{log.student_name}</td>
                    <td className="py-2.5 px-3.5 font-mono text-slate-600">{log.admission_no}</td>
                    <td className="py-2.5 px-3.5 font-semibold text-slate-800">{log.meal_type}</td>
                    <td className="py-2.5 px-3.5 text-slate-600">{log.server_name}</td>
                    <td className="py-2.5 px-3.5">
                      {log.dietary_alert ? (
                        <span className="text-amber-800 font-bold text-[11px]">{log.dietary_alert}</span>
                      ) : (
                        <span className="text-slate-400 text-[11px]">Standard</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ISSUE / EDIT CARD MODAL */}
      {showIssueModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-lg overflow-hidden animate-in fade-in zoom-in-95">
            <div className="flex items-center justify-between px-6 py-4 bg-slate-900 text-white">
              <div className="flex items-center gap-2.5">
                <UtensilsCrossed className="w-5 h-5 text-amber-400" />
                <h3 className="font-bold text-sm">
                  {cardToEdit ? 'Modify Meal Pass & Dietary Status' : 'Issue New Pupil Meal Card'}
                </h3>
              </div>
              <button
                onClick={() => setShowIssueModal(false)}
                className="text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateOrUpdateCard} className="p-6 space-y-4 text-xs">
              {!cardToEdit && (
                <div>
                  <label className="block text-slate-700 font-bold mb-1.5">Select Pupil *</label>
                  <select
                    required
                    value={formStudentId}
                    onChange={(e) => setFormStudentId(Number(e.target.value))}
                    className="w-full px-3 py-2.5 border border-slate-300 rounded-xl text-slate-800 focus:outline-none focus:ring-2 focus:ring-amber-500"
                  >
                    <option value="">-- Choose Pupil from Registry --</option>
                    {students.map((st) => (
                      <option key={st.student_id} value={st.student_id}>
                        {st.first_name} {st.last_name} ({st.admission_no}) - {st.class_name || 'Class'}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <label className="block text-slate-700 font-bold mb-1.5">Meal Plan Option *</label>
                <select
                  value={formMealPlan}
                  onChange={(e) => setFormMealPlan(e.target.value as MealPlanType)}
                  className="w-full px-3 py-2.5 border border-slate-300 rounded-xl text-slate-800 focus:outline-none focus:ring-2 focus:ring-amber-500"
                >
                  <option value="Full Boarding (3 Meals)">Full Boarding (Breakfast, Lunch &amp; Dinner)</option>
                  <option value="Day Scholar Lunch Only">Day Scholar Lunch Only</option>
                  <option value="Day Scholar Breakfast + Lunch">Day Scholar Breakfast + Lunch</option>
                  <option value="Staff / Special Dining">Staff / Special Dining</option>
                </select>
              </div>

              <div>
                <label className="block text-slate-700 font-bold mb-1.5">Dietary Requirement / Allergy Classification</label>
                <select
                  value={formDietary}
                  onChange={(e) => setFormDietary(e.target.value as DietaryType)}
                  className="w-full px-3 py-2.5 border border-slate-300 rounded-xl text-slate-800 focus:outline-none focus:ring-2 focus:ring-amber-500"
                >
                  <option value="Standard">Standard (No dietary restrictions)</option>
                  <option value="Vegetarian">Vegetarian (No meat, fish or poultry)</option>
                  <option value="Halal">Halal (Certified Islamic dining)</option>
                  <option value="Lactose Intolerant">Lactose Intolerant (Dairy-free substitute)</option>
                  <option value="Nut Allergy">Nut Allergy (Severe anaphylaxis caution)</option>
                  <option value="Gluten-Free">Gluten-Free (Celiac precautions)</option>
                  <option value="Diabetic">Diabetic (Controlled sugar &amp; carbs)</option>
                </select>
              </div>

              <div>
                <label className="block text-slate-700 font-bold mb-1.5">Medical / Matron Dietary Notes</label>
                <textarea
                  rows={2}
                  value={formMedicalNotes}
                  onChange={(e) => setFormMedicalNotes(e.target.value)}
                  placeholder="e.g. Critical peanut allergy. Carries auto-injector in bag. Soy milk required."
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl text-slate-800 focus:outline-none focus:ring-2 focus:ring-amber-500"
                />
              </div>

              <div>
                <label className="block text-slate-700 font-bold mb-1.5">Card Expiration Date</label>
                <input
                  type="date"
                  value={formExpiryDate}
                  onChange={(e) => setFormExpiryDate(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl text-slate-800 focus:outline-none focus:ring-2 focus:ring-amber-500"
                />
              </div>

              <div className="flex justify-end gap-2 pt-4 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setShowIssueModal(false)}
                  className="px-4 py-2 border border-slate-200 rounded-xl text-slate-700 font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 bg-amber-500 hover:bg-amber-600 text-slate-950 font-bold rounded-xl transition shadow-xs cursor-pointer"
                >
                  {cardToEdit ? 'Save Changes' : 'Issue Meal Pass'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* SINGLE PRINTABLE MEAL CARD MODAL */}
      {cardToPrint && (
        <div
          onClick={(e) => {
            if (e.target === e.currentTarget) setCardToPrint(null);
          }}
          className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-slate-900/60 backdrop-blur-xs"
        >
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-md max-h-[92vh] flex flex-col overflow-hidden animate-in fade-in zoom-in-95">
            <div className="shrink-0 flex items-center justify-between px-4 sm:px-5 py-3.5 bg-slate-900 text-white gap-2">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setCardToPrint(null)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold rounded-lg transition-colors cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Back / Exit</span>
                </button>
                <span className="font-bold text-xs flex items-center gap-1.5">
                  <Printer className="w-4 h-4 text-amber-400" />
                  <span>Meal Card Preview</span>
                </span>
              </div>
              <button type="button" onClick={() => setCardToPrint(null)} className="text-slate-400 hover:text-white cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Print Card Body */}
            <div className="flex-1 overflow-y-auto p-5 sm:p-6 flex flex-col items-center">
              <div
                id="printable-meal-card"
                className="w-full max-w-[340px] bg-gradient-to-b from-amber-50 via-white to-amber-50/50 rounded-2xl p-5 border-2 border-amber-500/80 shadow-md text-slate-900 relative overflow-hidden"
              >
                {/* Header */}
                <div className="text-center border-b border-amber-300/80 pb-3">
                  <div className="text-[10px] font-extrabold uppercase tracking-wider text-amber-800">
                    {schoolName}
                  </div>
                  <h4 className="text-xs font-bold text-slate-950 mt-0.5">OFFICIAL STUDENT MEAL PASS</h4>
                  <div className="text-[9px] text-slate-500">Department of Boarding &amp; Nutrition</div>
                </div>

                {/* Pupil Info Strip */}
                <div className="py-4 space-y-2 text-xs">
                  <div className="flex justify-between items-center">
                    <span className="text-[10px] text-slate-500 uppercase font-bold">Student Name</span>
                    <span className="font-extrabold text-slate-950 text-sm">{cardToPrint.student_name}</span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-[10px] text-slate-500 uppercase font-bold">Admission No</span>
                    <span className="font-mono font-bold text-slate-900">{cardToPrint.admission_no}</span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-[10px] text-slate-500 uppercase font-bold">Class Stream</span>
                    <span className="font-semibold text-slate-800">{cardToPrint.class_name}</span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-[10px] text-slate-500 uppercase font-bold">Meal Plan</span>
                    <span className="font-bold text-amber-900 bg-amber-100 px-2 py-0.5 rounded text-[10px]">
                      {cardToPrint.meal_plan}
                    </span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-[10px] text-slate-500 uppercase font-bold">Diet Classification</span>
                    <span
                      className={`font-bold px-2 py-0.5 rounded text-[10px] ${
                        cardToPrint.dietary_requirements !== 'Standard'
                          ? 'bg-rose-100 text-rose-800 border border-rose-300'
                          : 'bg-emerald-100 text-emerald-800'
                      }`}
                    >
                      {cardToPrint.dietary_requirements}
                    </span>
                  </div>
                </div>

                {/* Barcode & Signature Strip */}
                <div className="pt-3 border-t border-amber-300/80 flex items-end justify-between text-[9px] text-slate-500">
                  <div className="font-mono space-y-0.5">
                    <div className="tracking-widest font-bold text-slate-900">{cardToPrint.card_number}</div>
                    <div className="text-[8px] text-slate-400">Card ID: {cardToPrint.card_id}</div>
                  </div>
                  <div className="text-right">
                    <div className="w-20 border-b border-slate-400 mb-0.5" />
                    <div>Boarding Master</div>
                  </div>
                </div>
              </div>

              <div className="flex gap-2 mt-6 w-full justify-end">
                <button
                  type="button"
                  onClick={() => setCardToPrint(null)}
                  className="px-4 py-2 border border-slate-200 rounded-xl text-xs font-semibold text-slate-700 cursor-pointer"
                >
                  Close
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="px-5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold transition shadow-xs flex items-center gap-1.5 cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Print Laminated Card</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* BATCH PRINT MODAL */}
      {showBatchPrintModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-4xl max-h-[90vh] overflow-y-auto animate-in fade-in zoom-in-95">
            <div className="flex items-center justify-between px-6 py-4 bg-slate-900 text-white sticky top-0 z-10">
              <div className="flex items-center gap-2">
                <Printer className="w-5 h-5 text-amber-400" />
                <h3 className="font-bold text-sm">Batch Print All Pupil Meal Cards ({mealCards.length})</h3>
              </div>
              <button
                onClick={() => setShowBatchPrintModal(false)}
                className="text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-6">
              <div className="flex items-center justify-between bg-amber-50 p-4 rounded-xl border border-amber-200 text-xs text-amber-900">
                <span>
                  Ready to print {mealCards.length} official pupil meal passes formatted in a multi-card printable grid.
                </span>
                <button
                  onClick={() => window.print()}
                  className="px-4 py-2 bg-amber-500 hover:bg-amber-600 text-slate-950 font-bold rounded-lg transition shadow-xs flex items-center gap-1.5 cursor-pointer"
                >
                  <Printer className="w-4 h-4" />
                  <span>Invoke Print Dialog</span>
                </button>
              </div>

              {/* Grid of Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
                {mealCards.map((card) => (
                  <div
                    key={card.card_id}
                    className="bg-amber-50/40 rounded-xl p-4 border border-amber-300 text-slate-900 text-xs space-y-2 relative"
                  >
                    <div className="border-b border-amber-200 pb-2">
                      <div className="text-[9px] font-extrabold uppercase text-amber-800">{schoolName}</div>
                      <div className="font-bold text-slate-900 text-xs">{card.student_name}</div>
                      <div className="text-[10px] font-mono text-slate-500">{card.admission_no}</div>
                    </div>
                    <div className="text-[11px] space-y-1">
                      <div>Plan: <strong>{card.meal_plan}</strong></div>
                      <div>Diet: <span className="text-amber-900 font-bold">{card.dietary_requirements}</span></div>
                    </div>
                    <div className="pt-2 border-t border-amber-200 flex justify-between items-center text-[9px] font-mono text-slate-500">
                      <span>{card.card_number}</span>
                      <span>Expires {card.expiry_date}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* DAILY PRINTABLE MEAL TICKING SHEET MODAL */}
      {showDailyTickingModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-4xl max-h-[92vh] overflow-y-auto animate-in fade-in zoom-in-95">
            {/* Modal Top Bar */}
            <div className="flex items-center justify-between px-6 py-4 bg-slate-900 text-white sticky top-0 z-20 print:hidden">
              <div className="flex items-center gap-2">
                <Calendar className="w-5 h-5 text-emerald-400" />
                <h3 className="font-bold text-sm">Daily Meal Attendance &amp; Ticking Register</h3>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="px-4 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-lg text-xs flex items-center gap-1.5 cursor-pointer shadow-xs"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Print Ticking Sheet</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowDailyTickingModal(false)}
                  className="text-slate-400 hover:text-white cursor-pointer p-1"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Controls Bar (Filter Date & Class) */}
            <div className="p-4 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3 text-xs print:hidden">
              <div className="flex items-center gap-2">
                <span className="font-semibold text-slate-700">Ticking Date:</span>
                <input
                  type="date"
                  value={dailyTickingDate}
                  onChange={(e) => setDailyTickingDate(e.target.value)}
                  className="px-2.5 py-1 bg-white border border-slate-300 rounded-lg text-slate-800 font-semibold"
                />
              </div>

              <div className="flex items-center gap-2">
                <span className="font-semibold text-slate-700">Class Filter:</span>
                <select
                  value={dailyTickingClass}
                  onChange={(e) => setDailyTickingClass(e.target.value)}
                  className="px-2.5 py-1 bg-white border border-slate-300 rounded-lg text-slate-800 font-semibold"
                >
                  <option value="all">All Classes &amp; Streams</option>
                  {Array.from(new Set(mealCards.map((c) => c.class_name))).map((cn) => (
                    <option key={cn} value={cn}>
                      {cn}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Printable Document Body */}
            <div className="p-8 font-sans printable-report-sheet">
              {/* Institutional Header */}
              <div className="text-center pb-4 mb-4 border-b-2 border-slate-800">
                <h1 className="text-xl font-extrabold uppercase text-slate-900 tracking-wider">
                  {schoolName}
                </h1>
                <h2 className="text-sm font-bold uppercase text-slate-800 mt-1 tracking-wide">
                  DAILY MEAL ATTENDANCE &amp; TICKING REGISTER
                </h2>
                <div className="flex items-center justify-center gap-6 mt-2 text-xs font-mono text-slate-600">
                  <span>DATE: <strong>{dailyTickingDate}</strong></span>
                  <span>·</span>
                  <span>SESSION: <strong>BREAKFAST / LUNCH / DINNER</strong></span>
                  <span>·</span>
                  <span>COHORT: <strong>{dailyTickingClass === 'all' ? 'All Classes' : dailyTickingClass}</strong></span>
                </div>
              </div>

              {/* Ticking Table */}
              <table className="w-full text-left text-xs border border-slate-400 border-collapse mb-6">
                <thead>
                  <tr className="bg-slate-100 text-slate-900 font-bold uppercase text-[10px] text-center border-b border-slate-400">
                    <th className="py-2 px-2 border-r border-slate-400 w-8">#</th>
                    <th className="py-2 px-2.5 border-r border-slate-400 text-left">Adm No</th>
                    <th className="py-2 px-3 border-r border-slate-400 text-left">Pupil Full Name</th>
                    <th className="py-2 px-2.5 border-r border-slate-400">Class Stream</th>
                    <th className="py-2 px-2.5 border-r border-slate-400 text-left">Diet / Allergy Status</th>
                    <th className="py-2 px-2 border-r border-slate-400 w-20">Breakfast [✓]</th>
                    <th className="py-2 px-2 border-r border-slate-400 w-20">Lunch [✓]</th>
                    <th className="py-2 px-2 border-r border-slate-400 w-20">Dinner [✓]</th>
                    <th className="py-2 px-3">Supervisor Sign</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-300">
                  {(dailyTickingClass === 'all'
                    ? mealCards
                    : mealCards.filter((c) => c.class_name.toLowerCase().includes(dailyTickingClass.toLowerCase()))
                  ).map((card, idx) => (
                    <tr key={card.card_id} className="hover:bg-slate-50">
                      <td className="py-2 px-2 text-center font-mono font-bold text-slate-600 border-r border-slate-300">
                        {idx + 1}
                      </td>
                      <td className="py-2 px-2.5 font-mono font-semibold text-slate-900 border-r border-slate-300">
                        {card.admission_no}
                      </td>
                      <td className="py-2 px-3 font-bold text-slate-900 border-r border-slate-300">
                        {card.student_name}
                      </td>
                      <td className="py-2 px-2.5 text-center text-slate-700 border-r border-slate-300">
                        {card.class_name}
                      </td>
                      <td className="py-2 px-2.5 border-r border-slate-300">
                        {card.dietary_requirements !== 'Standard' ? (
                          <span className="font-bold text-rose-700 bg-rose-50 px-1.5 py-0.5 rounded text-[10px] border border-rose-200">
                            {card.dietary_requirements}
                          </span>
                        ) : (
                          <span className="text-slate-500 text-[11px]">Standard</span>
                        )}
                      </td>
                      {/* Breakfast Box */}
                      <td className="py-2 px-2 text-center border-r border-slate-300">
                        <div className="w-5 h-5 mx-auto border-2 border-slate-400 rounded-sm" />
                      </td>
                      {/* Lunch Box */}
                      <td className="py-2 px-2 text-center border-r border-slate-300">
                        <div className="w-5 h-5 mx-auto border-2 border-slate-400 rounded-sm" />
                      </td>
                      {/* Dinner Box */}
                      <td className="py-2 px-2 text-center border-r border-slate-300">
                        <div className="w-5 h-5 mx-auto border-2 border-slate-400 rounded-sm" />
                      </td>
                      {/* Signature line */}
                      <td className="py-2 px-3 text-center">
                        <div className="w-20 border-b border-dotted border-slate-400 mx-auto mt-3" />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              {/* Endorsement Strip */}
              <div className="pt-4 border-t border-slate-300 grid grid-cols-3 gap-6 text-xs text-slate-700">
                <div>
                  <div className="font-bold text-slate-900">Total Pupils Expected:</div>
                  <div className="font-mono mt-1 text-slate-600">
                    {mealCards.length} Registered Meal Card Holders
                  </div>
                </div>
                <div className="text-center">
                  <div className="w-36 border-b border-slate-500 mx-auto mb-1" />
                  <div className="font-bold text-slate-900">Head Caterer / Chef</div>
                  <div className="text-[10px] text-slate-500">Date Verified</div>
                </div>
                <div className="text-right">
                  <div className="w-36 border-b border-slate-500 ml-auto mb-1" />
                  <div className="font-bold text-slate-900">Boarding Master / Matron</div>
                  <div className="text-[10px] text-slate-500">Official Dining Sign-off</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* WEEKLY PRINTABLE MEAL TICKING SHEET MODAL */}
      {showWeeklyTickingModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-5xl max-h-[92vh] overflow-y-auto animate-in fade-in zoom-in-95">
            {/* Modal Top Bar */}
            <div className="flex items-center justify-between px-6 py-4 bg-slate-900 text-white sticky top-0 z-20 print:hidden">
              <div className="flex items-center gap-2">
                <Printer className="w-5 h-5 text-indigo-400" />
                <h3 className="font-bold text-sm">Weekly Boarding &amp; Day Meal Attendance Ticking Sheet</h3>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="px-4 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white font-bold rounded-lg text-xs flex items-center gap-1.5 cursor-pointer shadow-xs"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Print Weekly Sheet</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowWeeklyTickingModal(false)}
                  className="text-slate-400 hover:text-white cursor-pointer p-1"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Controls Bar */}
            <div className="p-4 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3 text-xs print:hidden">
              <div className="flex items-center gap-2">
                <span className="font-semibold text-slate-700">Week Commencing (Monday):</span>
                <input
                  type="date"
                  value={weeklyStartDate}
                  onChange={(e) => setWeeklyStartDate(e.target.value)}
                  className="px-2.5 py-1 bg-white border border-slate-300 rounded-lg text-slate-800 font-semibold"
                />
              </div>

              <div className="flex items-center gap-2">
                <span className="font-semibold text-slate-700">Class Filter:</span>
                <select
                  value={weeklyTickingClass}
                  onChange={(e) => setWeeklyTickingClass(e.target.value)}
                  className="px-2.5 py-1 bg-white border border-slate-300 rounded-lg text-slate-800 font-semibold"
                >
                  <option value="all">All Classes &amp; Streams</option>
                  {Array.from(new Set(mealCards.map((c) => c.class_name))).map((cn) => (
                    <option key={cn} value={cn}>
                      {cn}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Printable Document Body */}
            <div className="p-8 font-sans printable-report-sheet">
              {/* Header */}
              <div className="text-center pb-4 mb-4 border-b-2 border-slate-800">
                <h1 className="text-xl font-extrabold uppercase text-slate-900 tracking-wider">
                  {schoolName}
                </h1>
                <h2 className="text-sm font-bold uppercase text-slate-800 mt-1 tracking-wide">
                  WEEKLY MEAL ATTENDANCE &amp; TICKING ROSTER
                </h2>
                <div className="flex items-center justify-center gap-6 mt-2 text-xs font-mono text-slate-600">
                  <span>WEEK COMMENCING: <strong>{weeklyStartDate}</strong></span>
                  <span>·</span>
                  <span>MEAL SESSIONS: <strong>B = Breakfast | L = Lunch | D = Dinner</strong></span>
                  <span>·</span>
                  <span>STREAM: <strong>{weeklyTickingClass === 'all' ? 'All Classes' : weeklyTickingClass}</strong></span>
                </div>
              </div>

              {/* Weekly Roster Grid */}
              <table className="w-full text-left text-[11px] border border-slate-400 border-collapse mb-6">
                <thead>
                  <tr className="bg-slate-100 text-slate-900 font-bold uppercase text-[9.5px] text-center border-b border-slate-400">
                    <th className="py-1.5 px-1.5 border-r border-slate-400 w-7">#</th>
                    <th className="py-1.5 px-2 border-r border-slate-400 text-left">Pupil Full Name</th>
                    <th className="py-1.5 px-2 border-r border-slate-400">Class</th>
                    <th className="py-1.5 px-1.5 border-r border-slate-400 text-center">Mon<br/><span className="text-[8px] font-mono">B|L|D</span></th>
                    <th className="py-1.5 px-1.5 border-r border-slate-400 text-center">Tue<br/><span className="text-[8px] font-mono">B|L|D</span></th>
                    <th className="py-1.5 px-1.5 border-r border-slate-400 text-center">Wed<br/><span className="text-[8px] font-mono">B|L|D</span></th>
                    <th className="py-1.5 px-1.5 border-r border-slate-400 text-center">Thu<br/><span className="text-[8px] font-mono">B|L|D</span></th>
                    <th className="py-1.5 px-1.5 border-r border-slate-400 text-center">Fri<br/><span className="text-[8px] font-mono">B|L|D</span></th>
                    <th className="py-1.5 px-1.5 border-r border-slate-400 text-center">Sat<br/><span className="text-[8px] font-mono">B|L|D</span></th>
                    <th className="py-1.5 px-1.5 border-r border-slate-400 text-center">Sun<br/><span className="text-[8px] font-mono">B|L|D</span></th>
                    <th className="py-1.5 px-2 border-r border-slate-400 text-center w-12">Total</th>
                    <th className="py-1.5 px-2 text-center w-16">Sign</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-300">
                  {(weeklyTickingClass === 'all'
                    ? mealCards
                    : mealCards.filter((c) => c.class_name.toLowerCase().includes(weeklyTickingClass.toLowerCase()))
                  ).map((card, idx) => {
                    const record = getMarkingForCard(card.card_id, card.student_id);
                    const dayKeys: Array<'mon' | 'tue' | 'wed' | 'thu' | 'fri' | 'sat' | 'sun'> = [
                      'mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'
                    ];
                    const totalDaysServed = dayKeys.filter((k) => record.days[k]).length;

                    return (
                      <tr key={card.card_id} className="hover:bg-slate-50">
                        <td className="py-1.5 px-1.5 text-center font-mono font-bold text-slate-500 border-r border-slate-300">
                          {idx + 1}
                        </td>
                        <td className="py-1.5 px-2 font-bold text-slate-900 border-r border-slate-300 whitespace-nowrap">
                          {card.student_name}
                          {card.dietary_requirements !== 'Standard' && (
                            <span className="block text-[8.5px] text-rose-700 font-normal">
                              ⚠ {card.dietary_requirements}
                            </span>
                          )}
                          <span className={`block text-[8px] font-mono ${card.payment_status === 'paid' ? 'text-emerald-700' : 'text-rose-600'}`}>
                            {card.payment_status === 'paid' ? 'PAID' : 'UNPAID'} · {card.meal_plan}
                          </span>
                        </td>
                        <td className="py-1.5 px-2 text-center text-slate-700 border-r border-slate-300 whitespace-nowrap">
                          {card.class_name}
                        </td>

                        {/* 7 Days of Checkboxes pre-populated with live marking */}
                        {dayKeys.map((dayKey) => {
                          const isDayMarked = record.days[dayKey];
                          return (
                            <td key={dayKey} className="py-1 px-1 border-r border-slate-300 text-center">
                              <div className="flex items-center justify-center gap-0.5">
                                <span
                                  className={`w-3.5 h-3.5 border rounded-xs inline-flex items-center justify-center text-[8px] font-bold ${
                                    isDayMarked
                                      ? 'border-emerald-600 bg-emerald-100 text-emerald-900'
                                      : 'border-slate-400 text-slate-300'
                                  }`}
                                  title="Breakfast / Day"
                                >
                                  {isDayMarked ? '✓' : ''}
                                </span>
                                <span
                                  className={`w-3.5 h-3.5 border rounded-xs inline-flex items-center justify-center text-[8px] font-bold ${
                                    isDayMarked
                                      ? 'border-emerald-600 bg-emerald-100 text-emerald-900'
                                      : 'border-slate-400 text-slate-300'
                                  }`}
                                  title="Lunch"
                                >
                                  {isDayMarked ? '✓' : ''}
                                </span>
                                <span
                                  className={`w-3.5 h-3.5 border rounded-xs inline-flex items-center justify-center text-[8px] font-bold ${
                                    isDayMarked && card.meal_plan.includes('Boarding')
                                      ? 'border-emerald-600 bg-emerald-100 text-emerald-900'
                                      : 'border-slate-400 text-slate-300'
                                  }`}
                                  title="Dinner"
                                >
                                  {isDayMarked && card.meal_plan.includes('Boarding') ? '✓' : ''}
                                </span>
                              </div>
                            </td>
                          );
                        })}

                        {/* Total meals score box */}
                        <td className="py-1.5 px-2 border-r border-slate-300 text-center font-mono font-bold text-slate-800">
                          {totalDaysServed > 0 ? `${totalDaysServed * (card.meal_plan.includes('Boarding') ? 3 : 1)}` : '—'}
                        </td>
                        {/* Sign */}
                        <td className="py-1.5 px-2 text-center">
                          <div className="w-10 border-b border-slate-300 mx-auto mt-2" />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>

              {/* Endorsement Strip */}
              <div className="pt-4 border-t border-slate-300 grid grid-cols-3 gap-6 text-xs text-slate-700">
                <div>
                  <div className="font-bold text-slate-900">Total Boarding Enrollees:</div>
                  <div className="font-mono mt-1 text-slate-600">
                    {mealCards.length} Pupils Scheduled
                  </div>
                </div>
                <div className="text-center">
                  <div className="w-36 border-b border-slate-500 mx-auto mb-1" />
                  <div className="font-bold text-slate-900">Senior Dining Hall Supervisor</div>
                  <div className="text-[10px] text-slate-500">Weekly Summary Verified</div>
                </div>
                <div className="text-right">
                  <div className="w-36 border-b border-slate-500 ml-auto mb-1" />
                  <div className="font-bold text-slate-900">Boarding Master / Matron</div>
                  <div className="text-[10px] text-slate-500">Head of Boarding Endorsement</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      <QrScannerModal
        isOpen={showCameraQrScanner}
        title="Scan Student Meal Pass QR / Barcode"
        placeholder="Enter Meal Card ID or Admission No..."
        onClose={() => setShowCameraQrScanner(false)}
        onDetected={(code) => {
          setShowCameraQrScanner(false);
          setScannedCardInput(code);
          handleScanOrSubmit(code);
        }}
      />
    </div>
  );
};
