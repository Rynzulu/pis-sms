import React, { useState } from 'react';
import { X, UserCheck, Trash2, ShieldCheck } from 'lucide-react';
import { dbStore } from '../../services/dbStore';
import { Teacher, SectionDivision } from '../../types';
import { RestrictTeacherModal } from './RestrictTeacherModal';

interface EditTeacherModalProps {
  teacher: Teacher;
  onClose: () => void;
  onUpdated: () => void;
  onDeleted?: () => void;
}

export const EditTeacherModal: React.FC<EditTeacherModalProps> = ({
  teacher,
  onClose,
  onUpdated,
  onDeleted,
}) => {
  const [firstName, setFirstName] = useState(teacher.first_name);
  const [lastName, setLastName] = useState(teacher.last_name);
  const [subject, setSubject] = useState(teacher.subject);
  const [phone, setPhone] = useState(teacher.phone);
  const [email, setEmail] = useState(teacher.email || '');
  const [qualification, setQualification] = useState(teacher.qualification || 'B.Ed. Secondary Education');
  const [hireDate, setHireDate] = useState(teacher.hire_date || '2022-01-15');
  const [sectionDivision, setSectionDivision] = useState<SectionDivision | 'ALL'>(() => {
    if (teacher.section_division) return teacher.section_division;
    const inferred = dbStore.getTeacherAssignedDivisions(teacher.teacher_id);
    if (inferred.length === 1) return inferred[0];
    return 'ALL';
  });
  const [showRestrictModal, setShowRestrictModal] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!firstName.trim()) return;

    dbStore.updateTeacher(teacher.teacher_id, {
      first_name: firstName.trim(),
      last_name: lastName.trim(),
      subject: subject.trim(),
      phone: phone.trim(),
      email: email.trim(),
      qualification: qualification.trim(),
      hire_date: hireDate,
      section_division: sectionDivision,
    });

    onUpdated();
    onClose();
  };

  const handleDelete = () => {
    dbStore.deleteTeacher(teacher.teacher_id);
    if (onDeleted) onDeleted();
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs overflow-y-auto">
      <div className="relative w-full max-w-lg my-8 bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden text-slate-800">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 bg-slate-50">
          <div className="flex items-center gap-2">
            <UserCheck className="w-5 h-5 text-emerald-600" />
            <h3 className="font-bold text-slate-900 text-base">
              Edit Faculty Member: {teacher.first_name} {teacher.last_name}
            </h3>
          </div>
          <button
            onClick={onClose}
            className="p-1 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4 text-xs">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">First Name *</label>
              <input
                type="text"
                required
                value={firstName}
                onChange={(e) => setFirstName(e.target.value)}
                className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500 font-medium"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Last Name *</label>
              <input
                type="text"
                required
                value={lastName}
                onChange={(e) => setLastName(e.target.value)}
                className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500 font-medium"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Primary Subject *</label>
              <input
                type="text"
                required
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="e.g. Mathematics, Physics"
                className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500 font-medium"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Phone Number *</label>
              <input
                type="text"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500 font-mono"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Email Address</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Date Hired</label>
              <input
                type="date"
                value={hireDate}
                onChange={(e) => setHireDate(e.target.value)}
                className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">Academic Qualification</label>
            <input
              type="text"
              value={qualification}
              onChange={(e) => setQualification(e.target.value)}
              placeholder="e.g. M.Sc. Applied Mathematics, B.Ed Science"
              className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">Assigned School Section / Division</label>
            <select
              value={sectionDivision}
              onChange={(e) => setSectionDivision(e.target.value as SectionDivision | 'ALL')}
              className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500 font-semibold text-slate-800"
            >
              <option value="ECE">ECE (Early Childhood Education Only)</option>
              <option value="PRIMARY">Primary Section (Grades 1–7 Only)</option>
              <option value="SECONDARY">Secondary Section (Grades 8–12 / Forms Only)</option>
              <option value="ALL">Cross-Division (All Sections)</option>
            </select>
            <p className="text-[11px] text-slate-500 mt-1">
              Controls strict visibility separation across ECE, Primary, and Secondary portals.
            </p>
          </div>

          <div className="flex items-center justify-between pt-4 border-t border-slate-100 flex-wrap gap-2">
            <div className="flex items-center gap-2">
              {confirmDelete ? (
                <div className="flex items-center gap-1.5 bg-rose-50 border border-rose-200 px-2.5 py-1.5 rounded-xl">
                  <span className="text-[11px] font-semibold text-rose-800">Delete staff?</span>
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
                  <span>Delete</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => setShowRestrictModal(true)}
                className="flex items-center gap-1.5 px-3 py-2 text-indigo-700 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 rounded-xl font-bold transition-colors cursor-pointer"
              >
                <ShieldCheck className="w-4 h-4 text-indigo-600" />
                <span>Access &amp; Permissions</span>
              </button>
            </div>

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
                className="px-5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-xl shadow-md cursor-pointer"
              >
                Save Changes
              </button>
            </div>
          </div>
        </form>
      </div>

      {showRestrictModal && (
        <RestrictTeacherModal
          teacher={teacher}
          onClose={() => setShowRestrictModal(false)}
          onUpdated={() => {
            onUpdated();
            setShowRestrictModal(false);
          }}
        />
      )}
    </div>
  );
};
