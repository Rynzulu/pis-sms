import React, { useState } from 'react';
import { Search, X, User, GraduationCap, ArrowRight, FileText } from 'lucide-react';
import { dbStore } from '../../services/dbStore';
import { useAuth } from '../../context/AuthContext';
import { LearningMaterial, Student, Teacher } from '../../types';

interface GlobalSearchModalProps {
  onClose: () => void;
  onSelectStudent?: (student: Student) => void;
  onSelectTeacher?: (teacher: Teacher) => void;
  onSelectMaterial?: (material: LearningMaterial) => void;
}

export const GlobalSearchModal: React.FC<GlobalSearchModalProps> = ({
  onClose,
  onSelectStudent,
  onSelectTeacher,
  onSelectMaterial,
}) => {
  const { currentRole, teacherProfile } = useAuth();
  const [query, setQuery] = useState('');

  const isTeacherScoped = currentRole === 'teacher';
  const teacherAllowedClasses =
    isTeacherScoped && teacherProfile
      ? dbStore.getTeacherClasses(teacherProfile.teacher_id)
      : [];
  const teacherAllowedClassIds = new Set(teacherAllowedClasses.map((c) => Number(c.class_id)));
  const teacherAllowedDivisions = new Set(
    isTeacherScoped && teacherProfile ? dbStore.getTeacherAssignedDivisions(teacherProfile.teacher_id) : []
  );

  const students = isTeacherScoped
    ? teacherProfile
      ? dbStore.getTeacherStudents(teacherProfile.teacher_id)
      : []
    : dbStore.getStudents();

  const teachers = dbStore.getTeachers().filter((t) => {
    if (!isTeacherScoped) return true;
    if (!teacherProfile) return false;
    if (teacherProfile.section_division === 'ALL') return true;
    if (t.teacher_id === teacherProfile.teacher_id) return true;
    if (t.section_division === 'ALL') return true;
    const tDivs = dbStore.getTeacherAssignedDivisions(t.teacher_id);
    if (tDivs.some((d) => teacherAllowedDivisions.has(d))) return true;
    return Boolean(teacherProfile.section_division && t.section_division === teacherProfile.section_division);
  });

  const materials = dbStore.getLearningMaterials().filter((m) => {
    if (!isTeacherScoped) return true;
    if (!teacherProfile) return false;
    if (m.teacher_id === teacherProfile.teacher_id && teacherAllowedClassIds.size > 0) return true;
    return m.class_id ? teacherAllowedClassIds.has(Number(m.class_id)) : false;
  });

  const q = query.trim().toLowerCase();

  const filteredStudents = q
    ? students.filter(
        (s) =>
          (s.first_name || '').toLowerCase().includes(q) ||
          (s.last_name || '').toLowerCase().includes(q) ||
          (s.admission_no || '').toLowerCase().includes(q) ||
          (s.email && s.email.toLowerCase().includes(q)) ||
          (s.class_name && s.class_name.toLowerCase().includes(q))
      )
    : [];

  const filteredTeachers = q
    ? teachers.filter(
        (t) =>
          (t.first_name || '').toLowerCase().includes(q) ||
          (t.last_name || '').toLowerCase().includes(q) ||
          (t.subject || '').toLowerCase().includes(q) ||
          (t.email && t.email.toLowerCase().includes(q))
      )
    : [];

  const filteredMaterials = q
    ? materials.filter(
        (m) =>
          (m.title || '').toLowerCase().includes(q) ||
          (m.subject || '').toLowerCase().includes(q) ||
          (m.description || '').toLowerCase().includes(q) ||
          (m.teacher_name || '').toLowerCase().includes(q)
      )
    : [];

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center pt-20 p-4 bg-slate-900/50 backdrop-blur-xs">
      <div className="relative w-full max-w-xl bg-white rounded-xl shadow-2xl border border-slate-200 overflow-hidden text-slate-800">
        <div className="h-1 w-full bg-gradient-to-r from-indigo-600 via-violet-500 to-emerald-500" />
        <div className="flex items-center px-4 py-3 border-b border-slate-200">
          <Search className="w-5 h-5 text-indigo-500 mr-3" />
          <input
            type="text"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search students, teachers, admission IDs, subjects, materials..."
            className="w-full text-sm text-slate-900 placeholder-slate-400 focus:outline-none"
          />
          <button onClick={onClose} className="p-1 text-slate-400 hover:text-slate-600 rounded cursor-pointer">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="max-h-96 overflow-y-auto p-3 text-xs">
          {!query && (
            <div className="py-8 text-center text-slate-400">
              Type a name, admission number (e.g. STU-2024-001), subject, or study material to find records.
            </div>
          )}

          {query && filteredStudents.length === 0 && filteredTeachers.length === 0 && filteredMaterials.length === 0 && (
            <div className="py-8 text-center text-slate-400">
              No student, faculty, or learning material records match &quot;{query}&quot;.
            </div>
          )}

          {filteredStudents.length > 0 && (
            <div className="mb-4">
              <span className="text-[11px] font-semibold text-indigo-600 uppercase tracking-wider px-2 block mb-1">
                Students ({filteredStudents.length})
              </span>
              <div className="space-y-1">
                {filteredStudents.map((s) => (
                  <div
                    key={s.student_id}
                    onClick={() => {
                      if (onSelectStudent) onSelectStudent(s);
                      onClose();
                    }}
                    className="flex items-center justify-between p-2.5 rounded-lg hover:bg-indigo-50/50 border border-transparent hover:border-indigo-200 cursor-pointer transition-colors"
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200 flex items-center justify-center font-bold">
                        <User className="w-4 h-4" />
                      </div>
                      <div>
                        <div className="font-semibold text-slate-900 text-sm">
                          {s.first_name} {s.last_name}
                        </div>
                        <div className="text-slate-500 text-[11px]">
                          {s.admission_no} · {s.class_name} {s.section} · {s.email}
                        </div>
                      </div>
                    </div>
                    <ArrowRight className="w-4 h-4 text-slate-400" />
                  </div>
                ))}
              </div>
            </div>
          )}

          {filteredTeachers.length > 0 && (
            <div>
              <span className="text-[11px] font-semibold text-emerald-600 uppercase tracking-wider px-2 block mb-1">
                Faculty &amp; Teachers ({filteredTeachers.length})
              </span>
              <div className="space-y-1">
                {filteredTeachers.map((t) => (
                  <div
                    key={t.teacher_id}
                    onClick={() => {
                      if (onSelectTeacher) onSelectTeacher(t);
                      onClose();
                    }}
                    className="flex items-center justify-between p-2.5 rounded-lg hover:bg-emerald-50/50 border border-transparent hover:border-emerald-200 cursor-pointer transition-colors"
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 flex items-center justify-center font-bold">
                        <GraduationCap className="w-4 h-4" />
                      </div>
                      <div>
                        <div className="font-semibold text-slate-900 text-sm">
                          {t.first_name} {t.last_name}
                        </div>
                        <div className="text-slate-500 text-[11px]">
                          Department: {t.subject} · {t.phone} · {t.email}
                        </div>
                      </div>
                    </div>
                    <ArrowRight className="w-4 h-4 text-slate-400" />
                  </div>
                ))}
              </div>
            </div>
          )}

          {filteredMaterials.length > 0 && (
            <div className="mt-4">
              <span className="text-[11px] font-semibold text-violet-600 uppercase tracking-wider px-2 block mb-1">
                Homework, Notes &amp; Documents ({filteredMaterials.length})
              </span>
              <div className="space-y-1">
                {filteredMaterials.map((m) => (
                  <div
                    key={m.material_id}
                    onClick={() => {
                      if (onSelectMaterial) onSelectMaterial(m);
                      onClose();
                    }}
                    className="flex items-center justify-between p-2.5 rounded-lg hover:bg-violet-50/50 border border-transparent hover:border-violet-200 cursor-pointer transition-colors"
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-full bg-violet-50 text-violet-700 border border-violet-200 flex items-center justify-center font-bold">
                        <FileText className="w-4 h-4" />
                      </div>
                      <div>
                        <div className="font-semibold text-slate-900 text-sm">
                          {m.title}
                        </div>
                        <div className="text-slate-500 text-[11px]">
                          {m.subject} · {m.type.replace('_', ' ')} · {m.class_name || 'Enrolled Class'} · By {m.teacher_name}
                        </div>
                      </div>
                    </div>
                    <ArrowRight className="w-4 h-4 text-slate-400" />
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
