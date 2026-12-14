import React, { useState } from 'react';
import { X, GraduationCap, Trash2 } from 'lucide-react';
import { dbStore } from '../../services/dbStore';
import { SchoolClass, Teacher, AcademicBatch, SectionDivision } from '../../types';

interface EditClassModalProps {
  schoolClass: SchoolClass;
  teachers: Teacher[];
  batches: AcademicBatch[];
  onClose: () => void;
  onUpdated: () => void;
  onDeleted?: () => void;
}

export const EditClassModal: React.FC<EditClassModalProps> = ({
  schoolClass,
  teachers,
  batches,
  onClose,
  onUpdated,
  onDeleted,
}) => {
  const [className, setClassName] = useState(schoolClass.class_name);
  const [section, setSection] = useState(schoolClass.section);
  const [roomNumber, setRoomNumber] = useState(schoolClass.room_number || '');
  const [capacity, setCapacity] = useState(schoolClass.capacity || 35);
  const [shift, setShift] = useState<'Morning' | 'Afternoon' | 'Full Day'>(schoolClass.shift || 'Morning');
  const [batchName, setBatchName] = useState(schoolClass.batch_name || batches[0]?.batch_name || 'Batch 2025-2026');
  const [classTeacherId, setClassTeacherId] = useState<number | ''>(schoolClass.class_teacher_id || '');
  const [status, setStatus] = useState<'active' | 'archived' | 'upcoming'>(schoolClass.status || 'active');
  const [sectionDivision, setSectionDivision] = useState<SectionDivision>(
    () => dbStore.getClassDivision(schoolClass)
  );
  const [description, setDescription] = useState(schoolClass.description || '');
  const [confirmDelete, setConfirmDelete] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!className.trim() || !section.trim()) return;

    const teacher = teachers.find((t) => t.teacher_id === Number(classTeacherId));
    const teacherName = teacher ? `${teacher.first_name} ${teacher.last_name}` : undefined;

    dbStore.updateClass(schoolClass.class_id, {
      class_name: className.trim(),
      section: section.trim(),
      room_number: roomNumber.trim(),
      capacity: Number(capacity) || 35,
      shift,
      batch_name: batchName,
      class_teacher_id: classTeacherId ? Number(classTeacherId) : undefined,
      class_teacher_name: teacherName,
      status,
      section_division: sectionDivision,
      description: description.trim(),
    });

    onUpdated();
    onClose();
  };

  const handleDelete = () => {
    dbStore.deleteClass(schoolClass.class_id);
    if (onDeleted) onDeleted();
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-xs overflow-y-auto">
      <div className="relative w-full max-w-lg my-4 bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden text-slate-800 max-h-[92vh] flex flex-col">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 bg-slate-50">
          <div className="flex items-center gap-2">
            <GraduationCap className="w-5 h-5 text-indigo-600" />
            <h3 className="font-bold text-slate-900 text-base">
              Edit Class: {schoolClass.class_name} ({schoolClass.section})
            </h3>
          </div>
          <button
            onClick={onClose}
            className="p-1 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 sm:p-6 space-y-4 text-xs overflow-y-auto">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Class Name *</label>
              <input
                type="text"
                required
                value={className}
                onChange={(e) => setClassName(e.target.value)}
                placeholder="e.g. FORM 2, Grade 10"
                className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 font-medium"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Section / Stream *</label>
              <input
                type="text"
                required
                value={section}
                onChange={(e) => setSection(e.target.value)}
                placeholder="e.g. Green, Section A"
                className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 font-medium"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Classroom Location</label>
              <input
                type="text"
                value={roomNumber}
                onChange={(e) => setRoomNumber(e.target.value)}
                placeholder="e.g. Room 101, Science Lab 2"
                className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Desk Capacity</label>
              <input
                type="number"
                min="5"
                max="100"
                value={capacity}
                onChange={(e) => setCapacity(Number(e.target.value))}
                className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 font-mono text-center"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Academic Batch / Cohort</label>
              <select
                value={batchName}
                onChange={(e) => setBatchName(e.target.value)}
                className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                {batches.map((b) => (
                  <option key={b.batch_id} value={b.batch_name}>
                    {b.batch_name} ({b.academic_year})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Daily Schedule Shift</label>
              <select
                value={shift}
                onChange={(e) => setShift(e.target.value as any)}
                className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                <option value="Morning">Morning Shift</option>
                <option value="Afternoon">Afternoon Shift</option>
                <option value="Full Day">Full Day</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Class Teacher (Lead)</label>
              <select
                value={classTeacherId}
                onChange={(e) => setClassTeacherId(e.target.value ? Number(e.target.value) : '')}
                className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                <option value="">-- Unassigned --</option>
                {teachers
                  .filter(
                    (t) =>
                      !t.section_division ||
                      t.section_division === 'ALL' ||
                      String(t.section_division).toUpperCase().trim() === sectionDivision ||
                      Number(t.teacher_id) === Number(classTeacherId)
                  )
                  .map((t) => {
                    const mismatch =
                      t.section_division &&
                      t.section_division !== 'ALL' &&
                      String(t.section_division).toUpperCase().trim() !== sectionDivision;
                    return (
                      <option key={t.teacher_id} value={t.teacher_id}>
                        {t.first_name} {t.last_name} ({t.subject})
                        {t.section_division ? ` [${t.section_division}]` : ''}
                        {mismatch ? ' — Division Mismatch' : ''}
                      </option>
                    );
                  })}
              </select>
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Status</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as any)}
                className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                <option value="active">Active &amp; Enrolling</option>
                <option value="upcoming">Upcoming Term</option>
                <option value="archived">Archived / Graduated</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">School Section / Division *</label>
            <select
              value={sectionDivision}
              onChange={(e) => setSectionDivision(e.target.value as SectionDivision)}
              className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 font-semibold"
            >
              <option value="ECE">ECE (Early Childhood)</option>
              <option value="PRIMARY">PRIMARY (Grades 1–7)</option>
              <option value="SECONDARY">SECONDARY (Grades 8–12 / Forms)</option>
            </select>
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">Curriculum Notes / Description</label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="e.g. Junior secondary cohort with focus on integrated sciences."
              className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 resize-none"
            />
          </div>

          <div className="flex items-center justify-between pt-4 border-t border-slate-100 flex-wrap gap-2">
            {confirmDelete ? (
              <div className="flex items-center gap-1.5 bg-rose-50 border border-rose-200 px-2.5 py-1.5 rounded-xl">
                <span className="text-[11px] font-semibold text-rose-800">Delete class? (Archived for recovery)</span>
                <button
                  type="button"
                  onClick={handleDelete}
                  className="px-2 py-1 bg-rose-600 hover:bg-rose-700 text-white rounded-lg text-[11px] font-bold cursor-pointer"
                >
                  Confirm
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDelete(false)}
                  className="px-2 py-1 bg-white border border-slate-200 text-slate-600 rounded-lg text-[11px] font-medium cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                className="flex items-center gap-1.5 px-3 py-2 text-rose-600 hover:text-rose-800 hover:bg-rose-50 rounded-xl font-semibold transition-colors cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
                <span>Delete Class</span>
              </button>
            )}

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 border border-slate-200 rounded-xl text-slate-600 hover:bg-slate-50 cursor-pointer font-medium"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-5 py-2 bg-indigo-600 hover:bg-indigo-500 text-white font-bold rounded-xl shadow-md cursor-pointer"
              >
                Save Changes
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
