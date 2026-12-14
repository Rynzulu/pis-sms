import React, { useMemo, useState } from 'react';
import { X, UserCheck, Trash2 } from 'lucide-react';
import { dbStore } from '../../services/dbStore';
import { Student, SchoolClass, User } from '../../types';
import { PassportPhotoUploader } from '../common/PassportPhotoUploader';
import { useAuth } from '../../context/AuthContext';

interface EditStudentModalProps {
  student: Student;
  classes?: SchoolClass[];
  parents?: User[];
  onClose: () => void;
  onUpdated: () => void;
  onDeleted?: () => void;
}

export const EditStudentModal: React.FC<EditStudentModalProps> = ({
  student,
  classes: propClasses,
  parents = dbStore.getUsers().filter((u) => u.role === 'parent'),
  onClose,
  onUpdated,
  onDeleted,
}) => {
  const { currentRole, teacherProfile } = useAuth();
  const classes = useMemo(() => {
    const base = propClasses ?? dbStore.getClasses();
    if (currentRole === 'teacher') {
      if (!teacherProfile) return [];
      const allowedIds = new Set(dbStore.getTeacherClasses(teacherProfile.teacher_id).map((c) => c.class_id));
      return base.filter((c) => allowedIds.has(c.class_id));
    }
    return base;
  }, [propClasses, currentRole, teacherProfile]);

  const [firstName, setFirstName] = useState(student.first_name);
  const [lastName, setLastName] = useState(student.last_name);
  const [admissionNo, setAdmissionNo] = useState(student.admission_no);
  const [gender, setGender] = useState<'Male' | 'Female' | 'Other'>(student.gender || 'Male');
  const [dob, setDob] = useState(student.dob || '2010-05-15');
  const [classId, setClassId] = useState<number>(() => {
    if (student.class_id && classes.some((c) => c.class_id === student.class_id)) return student.class_id;
    return classes[0]?.class_id || student.class_id || 1;
  });
  const [parentId, setParentId] = useState<number | ''>(student.parent_id || '');
  const [parentName, setParentName] = useState(student.parent_name || '');
  const [parentPhone, setParentPhone] = useState(() => dbStore.extractGuardianPhone(student));
  const [email, setEmail] = useState(student.email || '');
  const [bloodGroup, setBloodGroup] = useState(student.blood_group || 'O+');
  const [address, setAddress] = useState(student.address || '');
  const [passportPhotoUrl, setPassportPhotoUrl] = useState<string | undefined>(student.passport_photo_url);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!firstName.trim()) return;

    dbStore.updateStudent(student.student_id, {
      first_name: firstName.trim(),
      last_name: lastName.trim(),
      admission_no: admissionNo.trim(),
      gender,
      dob,
      class_id: Number(classId),
      parent_id: parentId ? Number(parentId) : null,
      parent_name: parentName.trim() || undefined,
      parent_phone: parentPhone.trim() || undefined,
      email: email.trim(),
      blood_group: bloodGroup,
      address: address.trim(),
      passport_photo_url: passportPhotoUrl,
    });

    onUpdated();
    onClose();
  };

  const handleDelete = () => {
    dbStore.deleteStudent(student.student_id);
    if (onDeleted) onDeleted();
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-xs overflow-y-auto">
      <div className="relative w-full max-w-lg my-4 bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden text-slate-800 max-h-[92vh] flex flex-col">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 bg-slate-50">
          <div className="flex items-center gap-2">
            <UserCheck className="w-5 h-5 text-indigo-600" />
            <h3 className="font-bold text-slate-900 text-base">
              Edit Student Details: {student.first_name} {student.last_name}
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
          <PassportPhotoUploader
            value={passportPhotoUrl}
            studentName={`${firstName} ${lastName}`.trim() || 'Pupil'}
            onChange={setPassportPhotoUrl}
          />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">First Name *</label>
              <input
                type="text"
                required
                value={firstName}
                onChange={(e) => setFirstName(e.target.value)}
                className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 font-medium"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Last Name *</label>
              <input
                type="text"
                required
                value={lastName}
                onChange={(e) => setLastName(e.target.value)}
                className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 font-medium"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Admission Number *</label>
              <input
                type="text"
                required
                value={admissionNo}
                onChange={(e) => setAdmissionNo(e.target.value)}
                className="w-full px-3 py-2 border border-slate-200 rounded-xl font-mono focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Assigned Class *</label>
              <select
                value={classId}
                onChange={(e) => setClassId(Number(e.target.value))}
                className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                {classes.map((c) => (
                  <option key={c.class_id} value={c.class_id}>
                    {c.class_name} · {c.section}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Gender</label>
              <select
                value={gender}
                onChange={(e) => setGender(e.target.value as 'Male' | 'Female' | 'Other')}
                className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                <option value="Male">Male</option>
                <option value="Female">Female</option>
                <option value="Other">Other</option>
              </select>
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Date of Birth</label>
              <input
                type="date"
                value={dob}
                onChange={(e) => setDob(e.target.value)}
                className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Email Address</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Linked Guardian / Parent</label>
              <select
                value={parentId}
                onChange={(e) => setParentId(e.target.value ? Number(e.target.value) : '')}
                className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                <option value="">-- No Linked Guardian --</option>
                {parents.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.username} ({p.email})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Guardian Name</label>
              <input
                type="text"
                value={parentName}
                onChange={(e) => setParentName(e.target.value)}
                placeholder="e.g. Joseph Mwamba"
                className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Guardian Phone (SMS / MoMo)</label>
              <input
                type="tel"
                value={parentPhone}
                onChange={(e) => setParentPhone(e.target.value)}
                placeholder="+260 97 1234567"
                className="w-full px-3 py-2 border border-slate-200 rounded-xl font-mono focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Blood Group</label>
              <select
                value={bloodGroup}
                onChange={(e) => setBloodGroup(e.target.value)}
                className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                <option value="A+">A+</option>
                <option value="A-">A-</option>
                <option value="B+">B+</option>
                <option value="B-">B-</option>
                <option value="O+">O+</option>
                <option value="O-">O-</option>
                <option value="AB+">AB+</option>
                <option value="AB-">AB-</option>
              </select>
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Residential Address</label>
              <input
                type="text"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="District / Compound"
                className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
          </div>

          <div className="flex items-center justify-between pt-4 border-t border-slate-100 flex-wrap gap-2">
            {confirmDelete ? (
              <div className="flex items-center gap-1.5 bg-rose-50 border border-rose-200 px-2.5 py-1.5 rounded-xl">
                <span className="text-[11px] font-semibold text-rose-800">Delete student?</span>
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
                <span>Delete Student</span>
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
