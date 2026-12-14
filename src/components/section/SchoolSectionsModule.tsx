import React, { useState, useEffect } from 'react';
import {
  Building2,
  Users,
  Edit2,
  Trash2,
  CheckCircle2,
  GraduationCap,
  Phone,
  MapPin,
  BookOpen,
  Layers,
  Check,
  X,
} from 'lucide-react';
import { dbStore } from '../../services/dbStore';
import { SchoolSection, SchoolClass, Teacher } from '../../types';

interface SchoolSectionsModuleProps {
  userRole?: 'admin' | 'teacher' | 'student' | 'parent';
  onOpenSectionClasses?: (sectionCode: string) => void;
  onOpenSectionMaterials?: (sectionCode: string) => void;
}

export const SchoolSectionsModule: React.FC<SchoolSectionsModuleProps> = ({
  userRole = 'admin',
  onOpenSectionClasses,
  onOpenSectionMaterials,
}) => {
  const [sections, setSections] = useState<SchoolSection[]>(dbStore.getSchoolSections());
  const [classes, setClasses] = useState<SchoolClass[]>(dbStore.getClasses());
  const [teachers, setTeachers] = useState<Teacher[]>(dbStore.getTeachers());
  const [notification, setNotification] = useState<string | null>(null);
  const [confirmDeleteSectionId, setConfirmDeleteSectionId] = useState<SchoolSection['section_id'] | null>(null);

  // Modals state
  const [isSectionModalOpen, setIsSectionModalOpen] = useState(false);
  const [editingSection, setEditingSection] = useState<SchoolSection | null>(null);
  const [formName, setFormName] = useState('');
  const [formCode, setFormCode] = useState('ECE');
  const [formHeadId, setFormHeadId] = useState<number | ''>('');
  const [formHeadTitle, setFormHeadTitle] = useState('');
  const [formPhone, setFormPhone] = useState('');
  const [formOffice, setFormOffice] = useState('');
  const [formDescription, setFormDescription] = useState('');
  const [formGradeLevels, setFormGradeLevels] = useState('');

  // Class assignment drawer state
  const [assigningSection, setAssigningSection] = useState<SchoolSection | null>(null);

  const canEdit = userRole === 'admin';

  const refreshData = () => {
    setSections(dbStore.getSchoolSections());
    setClasses(dbStore.getClasses());
    setTeachers(dbStore.getTeachers());
  };

  useEffect(() => {
    refreshData();
    const unsub = dbStore.subscribe(refreshData);
    return () => unsub();
  }, []);

  const handleOpenCreate = (preset?: 'ECE' | 'PRIMARY' | 'SECONDARY') => {
    setEditingSection(null);
    if (preset === 'ECE') {
      setFormName('Early Childhood Education (ECE)');
      setFormCode('ECE');
      setFormHeadTitle('Head of Early Childhood Development & Nursery');
      setFormGradeLevels('Baby Class, Middle Class, Reception / Kindergarten');
      setFormDescription('Early sensory, motor, and foundational pre-literacy development for young learners.');
      setFormOffice('ECE Wing Room 1');
    } else if (preset === 'PRIMARY') {
      setFormName('Primary School Section');
      setFormCode('PRIMARY');
      setFormHeadTitle('Head of Primary Education (Grades 1-7)');
      setFormGradeLevels('Grade 1, Grade 2, Grade 3, Grade 4, Grade 5, Grade 6, Grade 7');
      setFormDescription('Core literacy, numeracy, and foundational sciences for lower and upper primary learners.');
      setFormOffice('Primary Block Room 4');
    } else if (preset === 'SECONDARY') {
      setFormName('Secondary School Section');
      setFormCode('SECONDARY');
      setFormHeadTitle('Dean of Secondary Studies & Senior Faculty');
      setFormGradeLevels('Form 1 (Grade 8), Form 2 (Grade 9), Form 3 (Grade 10), Form 4 (Grades 11-12)');
      setFormDescription('Comprehensive secondary curriculum preparing scholars for national examination certifications.');
      setFormOffice('Senior Academic Hall Room 2');
    } else {
      setFormName('');
      setFormCode('CUSTOM');
      setFormHeadTitle('Department Head');
      setFormGradeLevels('Levels 1 - 4');
      setFormDescription('');
      setFormOffice('Main Building');
    }
    setFormHeadId(teachers[0]?.teacher_id || '');
    setFormPhone(teachers[0]?.phone || '+260 977 123 456');
    setIsSectionModalOpen(true);
  };

  const handleOpenEdit = (sec: SchoolSection) => {
    setEditingSection(sec);
    setFormName(sec.name);
    setFormCode(sec.code);
    setFormHeadId(sec.head_teacher_id || '');
    setFormHeadTitle(sec.head_title || 'Department Head');
    setFormPhone(sec.phone || '');
    setFormOffice(sec.office_location || '');
    setFormDescription(sec.description || '');
    setFormGradeLevels(sec.grade_levels ? sec.grade_levels.join(', ') : '');
    setIsSectionModalOpen(true);
  };

  const handleSaveSection = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formName.trim() || !formCode.trim()) return;

    const teacher = teachers.find((t) => t.teacher_id === Number(formHeadId));
    const teacherName = teacher ? `${teacher.first_name} ${teacher.last_name}` : 'Unassigned';

    const grades = formGradeLevels
      .split(',')
      .map((g) => g.trim())
      .filter(Boolean);

    if (editingSection) {
      dbStore.updateSchoolSection(editingSection.section_id, {
        name: formName.trim(),
        code: formCode.trim().toUpperCase(),
        head_teacher_id: formHeadId ? Number(formHeadId) : undefined,
        head_teacher_name: teacherName,
        head_title: formHeadTitle.trim(),
        phone: formPhone.trim(),
        office_location: formOffice.trim(),
        description: formDescription.trim(),
        grade_levels: grades,
      });
      setNotification(`Updated school section: ${formName} with Department Head ${teacherName}.`);
    } else {
      dbStore.createSchoolSection({
        name: formName.trim(),
        code: formCode.trim().toUpperCase(),
        head_teacher_id: formHeadId ? Number(formHeadId) : undefined,
        head_teacher_name: teacherName,
        head_title: formHeadTitle.trim(),
        phone: formPhone.trim(),
        office_location: formOffice.trim(),
        description: formDescription.trim(),
        grade_levels: grades,
      });
      setNotification(`Created school section: ${formName} led by ${teacherName}.`);
    }

    setIsSectionModalOpen(false);
    refreshData();
    setTimeout(() => setNotification(null), 3500);
  };

  const handleDeleteSection = (sec: SchoolSection) => {
    dbStore.deleteSchoolSection(sec.section_id);
    setConfirmDeleteSectionId(null);
    refreshData();
    setNotification(`Deleted section "${sec.name}".`);
    setTimeout(() => setNotification(null), 3000);
  };

  const handleToggleClassSection = (classId: number, targetSectionCode: string) => {
    const cls = classes.find((c) => c.class_id === classId);
    if (!cls) return;

    const nextSection = cls.section_division === targetSectionCode ? '' : targetSectionCode;
    dbStore.assignClassToSection(classId, nextSection);
    refreshData();
    setNotification(
      nextSection
        ? `Allocated ${cls.class_name} (${cls.section}) to ${targetSectionCode} division.`
        : `Removed ${cls.class_name} from ${targetSectionCode} division.`
    );
    setTimeout(() => setNotification(null), 2500);
  };

  return (
    <div className="space-y-6">
      {/* Module Title Banner */}
      <div className="p-5 bg-white rounded-xl border border-slate-200 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
              <Building2 className="w-5 h-5 text-indigo-600" />
              <span>School Sections &amp; Department Heads</span>
            </h2>
            <span className="px-2 py-0.5 bg-indigo-50 border border-indigo-200 text-indigo-700 text-[10px] font-mono font-bold rounded">
              ECE · PRIMARY · SECONDARY
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            Configure the three core school divisions (ECE, Primary, Secondary) each with dedicated Department Heads, grade levels, and classrooms.
          </p>
        </div>

        {canEdit && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => handleOpenCreate('ECE')}
              className="px-2.5 py-1.5 text-xs font-semibold bg-pink-50 hover:bg-pink-100 text-pink-800 border border-pink-200 rounded-lg transition-colors cursor-pointer"
            >
              + Add ECE Section
            </button>
            <button
              onClick={() => handleOpenCreate('PRIMARY')}
              className="px-2.5 py-1.5 text-xs font-semibold bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 rounded-lg transition-colors cursor-pointer"
            >
              + Add Primary Section
            </button>
            <button
              onClick={() => handleOpenCreate('SECONDARY')}
              className="px-2.5 py-1.5 text-xs font-semibold bg-indigo-50 hover:bg-indigo-100 text-indigo-800 border border-indigo-200 rounded-lg transition-colors cursor-pointer"
            >
              + Add Secondary Section
            </button>
          </div>
        )}
      </div>

      {notification && (
        <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl text-xs flex items-center gap-2 animate-in fade-in duration-200">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{notification}</span>
        </div>
      )}

      {/* Sections Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {sections.map((sec) => {
          const linkedClasses = classes.filter(
            (c) => c.section_division === sec.code || (sec.class_ids && sec.class_ids.includes(c.class_id))
          );
          const studentCount = linkedClasses.reduce((acc, c) => acc + (c.total_students || 0), 0);

          const badgeTheme =
            sec.code === 'ECE'
              ? 'bg-pink-50 border-pink-200 text-pink-800'
              : sec.code === 'PRIMARY'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-indigo-50 border-indigo-200 text-indigo-800';

          return (
            <div
              key={sec.section_id}
              className="p-5 bg-white rounded-xl border border-slate-200 shadow-2xs hover:shadow-xs transition-all flex flex-col justify-between"
            >
              <div className="space-y-4">
                {/* Header Tag */}
                <div className="flex items-center justify-between">
                  <span className={`px-2.5 py-0.5 rounded text-[11px] font-bold border ${badgeTheme}`}>
                    {sec.code} DIVISION
                  </span>
                  {canEdit && (
                    <div className="flex items-center gap-1">
                      {confirmDeleteSectionId === sec.section_id ? (
                        <div className="flex items-center gap-1 bg-rose-50 border border-rose-200 px-2 py-0.5 rounded-lg">
                          <span className="text-[10px] font-semibold text-rose-800">Delete?</span>
                          <button
                            type="button"
                            onClick={() => handleDeleteSection(sec)}
                            className="px-1.5 py-0.5 bg-rose-600 text-white rounded text-[10px] font-bold cursor-pointer"
                          >
                            Yes
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteSectionId(null)}
                            className="px-1.5 py-0.5 bg-white border border-slate-200 text-slate-600 rounded text-[10px] cursor-pointer"
                          >
                            No
                          </button>
                        </div>
                      ) : (
                        <>
                          <button
                            onClick={() => handleOpenEdit(sec)}
                            className="p-1 text-slate-400 hover:text-indigo-600 rounded cursor-pointer"
                            title="Edit Section & Department Head"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => setConfirmDeleteSectionId(sec.section_id)}
                            className="p-1 text-slate-400 hover:text-rose-600 rounded cursor-pointer"
                            title="Delete Section"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </>
                      )}
                    </div>
                  )}
                </div>

                <div>
                  <h3 className="font-bold text-slate-900 text-base">{sec.name}</h3>
                  <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">
                    {sec.description || 'Comprehensive curriculum section and academic cohort stream.'}
                  </p>
                </div>

                {/* Department Head Spotlight Card */}
                <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 space-y-2 text-xs">
                  <div className="flex items-center justify-between text-slate-500 text-[10px] font-bold uppercase tracking-wider">
                    <span>Appointed Department Head</span>
                    <GraduationCap className="w-3.5 h-3.5 text-indigo-600" />
                  </div>
                  <div>
                    <div className="font-bold text-slate-900 text-sm">
                      {sec.head_teacher_name || 'Chanda Mulenga'}
                    </div>
                    <div className="text-[11px] text-indigo-700 font-medium">
                      {sec.head_title || 'Head of Section'}
                    </div>
                  </div>
                  <div className="flex flex-col gap-1 text-[11px] text-slate-600 pt-1 border-t border-slate-200/60 font-mono">
                    <span className="flex items-center gap-1.5">
                      <Phone className="w-3 h-3 text-slate-400" />
                      <span>{sec.phone || '+260 211 000 100'}</span>
                    </span>
                    <span className="flex items-center gap-1.5">
                      <MapPin className="w-3 h-3 text-slate-400" />
                      <span>{sec.office_location || 'Admin Wing Block 1'}</span>
                    </span>
                  </div>
                </div>

                {/* Grade Levels Range */}
                <div>
                  <span className="text-[10px] uppercase font-bold text-slate-400 block mb-1">
                    Applicable Grade Levels
                  </span>
                  <div className="flex flex-wrap gap-1">
                    {sec.grade_levels && sec.grade_levels.length > 0 ? (
                      sec.grade_levels.map((level, i) => (
                        <span
                          key={i}
                          className="px-2 py-0.5 bg-slate-100 text-slate-700 rounded text-[10px] font-medium"
                        >
                          {level}
                        </span>
                      ))
                    ) : (
                      <span className="text-slate-400 italic text-[11px]">All Standard Cohorts</span>
                    )}
                  </div>
                </div>

                {/* Assigned Classes */}
                <div>
                  <div className="flex items-center justify-between text-[11px] mb-1.5">
                    <span className="text-slate-500 font-medium">
                      Assigned Classrooms ({linkedClasses.length})
                    </span>
                    <strong className="text-slate-900 font-mono">{studentCount} Pupils</strong>
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {linkedClasses.map((c) => (
                      <span
                        key={c.class_id}
                        className="px-2 py-0.5 bg-white border border-slate-200 text-slate-800 rounded text-[10px] font-semibold"
                      >
                        {c.class_name} ({c.section})
                      </span>
                    ))}
                    {linkedClasses.length === 0 && (
                      <span className="text-slate-400 italic text-[10px]">No classrooms assigned yet</span>
                    )}
                  </div>
                </div>
              </div>

              {/* Card Footer */}
              <div className="mt-5 pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setAssigningSection(sec)}
                    className="text-xs font-semibold text-indigo-600 hover:text-indigo-800 flex items-center gap-1 cursor-pointer"
                  >
                    <Layers className="w-3.5 h-3.5" />
                    <span>Allocate Classes</span>
                  </button>
                  {onOpenSectionClasses && (
                    <button
                      type="button"
                      onClick={() => onOpenSectionClasses(sec.code)}
                      className="text-xs font-semibold text-emerald-700 hover:text-emerald-900 flex items-center gap-1 cursor-pointer"
                    >
                      <Users className="w-3.5 h-3.5" />
                      <span>Classes &amp; Pupils &rarr;</span>
                    </button>
                  )}
                  {onOpenSectionMaterials && (
                    <button
                      type="button"
                      onClick={() => onOpenSectionMaterials(sec.code)}
                      className="text-xs font-semibold text-slate-700 hover:text-indigo-700 flex items-center gap-1 cursor-pointer"
                    >
                      <BookOpen className="w-3.5 h-3.5" />
                      <span>Materials &rarr;</span>
                    </button>
                  )}
                </div>
                <span className="text-[10px] text-slate-400 font-mono">ID: {sec.section_id}</span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Class Allocation Drawer / Modal */}
      {assigningSection && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs overflow-y-auto">
          <div className="relative w-full max-w-xl my-8 bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden text-slate-800 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 bg-slate-50">
              <div>
                <h3 className="font-bold text-slate-900 text-base">
                  Allocate Classes to {assigningSection.name}
                </h3>
                <p className="text-xs text-slate-500">
                  Head of Section: {assigningSection.head_teacher_name} ({assigningSection.head_title})
                </p>
              </div>
              <button
                onClick={() => setAssigningSection(null)}
                className="p-1 text-slate-400 hover:text-slate-600 rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-4 text-xs">
              <p className="text-slate-600">
                Click any classroom to toggle its assignment into the{' '}
                <strong className="text-slate-900">{assigningSection.code}</strong> section:
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {classes.map((c) => {
                  const isAssigned = c.section_division === assigningSection.code;
                  return (
                    <button
                      key={c.class_id}
                      type="button"
                      onClick={() => handleToggleClassSection(c.class_id, assigningSection.code)}
                      className={`p-3 rounded-xl border text-left transition-all cursor-pointer flex items-center justify-between ${
                        isAssigned
                          ? 'bg-indigo-50/70 border-indigo-300 text-indigo-950 font-bold shadow-2xs'
                          : 'bg-white border-slate-200 hover:bg-slate-50 text-slate-700'
                      }`}
                    >
                      <div>
                        <div className="text-xs font-bold">{c.class_name} · {c.section}</div>
                        <div className="text-[10px] text-slate-500 font-normal">
                          Room: {c.room_number || '101'} · Current: {c.section_division || 'Unassigned'}
                        </div>
                      </div>
                      {isAssigned ? (
                        <div className="w-5 h-5 rounded-full bg-indigo-600 text-white flex items-center justify-center">
                          <Check className="w-3 h-3" />
                        </div>
                      ) : (
                        <div className="w-5 h-5 rounded-full border border-slate-300" />
                      )}
                    </button>
                  );
                })}
              </div>

              <div className="pt-4 border-t border-slate-100 flex items-center justify-end">
                <button
                  type="button"
                  onClick={() => setAssigningSection(null)}
                  className="px-5 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-xl font-bold cursor-pointer"
                >
                  Done
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Create / Edit Section Modal */}
      {isSectionModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs overflow-y-auto">
          <div className="relative w-full max-w-lg max-h-[92vh] overflow-y-auto my-4 bg-white rounded-2xl shadow-2xl border border-slate-200 text-slate-800 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 bg-slate-50 sticky top-0 z-10">
              <div className="flex items-center gap-2">
                <Building2 className="w-5 h-5 text-indigo-600" />
                <h3 className="font-bold text-slate-900 text-base">
                  {editingSection ? 'Edit School Section' : 'Create School Section'}
                </h3>
              </div>
              <button
                onClick={() => setIsSectionModalOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-600 rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveSection} className="p-6 space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label className="block font-semibold text-slate-700 mb-1">Section Name *</label>
                  <input
                    type="text"
                    required
                    value={formName}
                    onChange={(e) => setFormName(e.target.value)}
                    placeholder="e.g. Early Childhood Education (ECE), Primary School Section"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-slate-900 font-medium focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Code / Tag *</label>
                  <input
                    type="text"
                    required
                    value={formCode}
                    onChange={(e) => setFormCode(e.target.value)}
                    placeholder="ECE, PRIMARY, SEC"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-slate-900 font-mono font-bold uppercase focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Appointed Department Head *</label>
                <select
                  value={formHeadId}
                  onChange={(e) => setFormHeadId(e.target.value ? Number(e.target.value) : '')}
                  required
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-slate-900 font-bold focus:outline-none focus:ring-2 focus:ring-indigo-500"
                >
                  <option value="">-- Choose Faculty Member as Head --</option>
                  {teachers.map((t) => (
                    <option key={t.teacher_id} value={t.teacher_id}>
                      {t.first_name} {t.last_name} ({t.subject} &ndash; {t.qualification || 'Faculty'})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Department Head Official Title *</label>
                <input
                  type="text"
                  required
                  value={formHeadTitle}
                  onChange={(e) => setFormHeadTitle(e.target.value)}
                  placeholder="e.g. Head of Early Childhood Development, Dean of Secondary Studies"
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500 font-medium"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Office Contact Phone</label>
                  <input
                    type="text"
                    value={formPhone}
                    onChange={(e) => setFormPhone(e.target.value)}
                    placeholder="+260 977 123 456"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Office Location</label>
                  <input
                    type="text"
                    value={formOffice}
                    onChange={(e) => setFormOffice(e.target.value)}
                    placeholder="e.g. ECE Wing Room 1, Admin Wing"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Grade Levels / Cohort Range (Comma-separated)
                </label>
                <input
                  type="text"
                  value={formGradeLevels}
                  onChange={(e) => setFormGradeLevels(e.target.value)}
                  placeholder="Baby Class, Middle Class, Reception or Grade 1, Grade 2"
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Section Mission / Description</label>
                <textarea
                  rows={2}
                  value={formDescription}
                  onChange={(e) => setFormDescription(e.target.value)}
                  placeholder="Academic goals and curriculum strategy for this division..."
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div className="pt-4 border-t border-slate-100 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsSectionModalOpen(false)}
                  className="px-4 py-2 border border-slate-200 rounded-xl text-slate-600 hover:bg-slate-50 cursor-pointer font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-indigo-600 hover:bg-indigo-500 text-white font-bold rounded-xl shadow-md cursor-pointer transition-colors"
                >
                  {editingSection ? 'Update Section' : 'Create Section'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
