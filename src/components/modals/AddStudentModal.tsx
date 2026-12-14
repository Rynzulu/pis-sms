import React, { useMemo, useState } from 'react';
import { X, UserPlus, CheckCircle2, Copy, Check, KeyRound } from 'lucide-react';
import { dbStore } from '../../services/dbStore';
import { SchoolClass, User } from '../../types';
import { PassportPhotoUploader } from '../common/PassportPhotoUploader';
import { useAuth } from '../../context/AuthContext';

interface AddStudentModalProps {
  classes?: SchoolClass[];
  parents?: User[];
  defaultClassId?: number;
  onClose: () => void;
  onAdded?: () => void;
  onStudentAdded?: () => void;
}

interface EnrolledCredentials {
  fullName: string;
  classLabel: string;
  username: string;
  admissionNo: string;
  email: string;
  password: string;
}

export const AddStudentModal: React.FC<AddStudentModalProps> = ({
  classes: propClasses,
  parents = dbStore.getUsers().filter((u) => u.role === 'parent'),
  defaultClassId,
  onClose,
  onAdded,
  onStudentAdded,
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

  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [admissionNo, setAdmissionNo] = useState('');
  const [gender, setGender] = useState<'Male' | 'Female' | 'Other'>('Male');
  const [dob, setDob] = useState('2011-05-15');
  const [classId, setClassId] = useState<number>(() => {
    if (defaultClassId && classes.some((c) => c.class_id === defaultClassId)) return defaultClassId;
    return classes[0]?.class_id || 0;
  });
  const [parentId, setParentId] = useState<number | ''>('');
  const [guardianName, setGuardianName] = useState('');
  const [guardianPhone, setGuardianPhone] = useState('');
  const [email, setEmail] = useState('');
  const [initialPassword, setInitialPassword] = useState('password123');
  const [bloodGroup, setBloodGroup] = useState('O+');
  const [address, setAddress] = useState('Lusaka, Zambia');
  const [enrolledCreds, setEnrolledCreds] = useState<EnrolledCredentials | null>(null);
  const [copiedCreds, setCopiedCreds] = useState(false);
  const [passportPhotoUrl, setPassportPhotoUrl] = useState<string | undefined>(undefined);

  const selectedClass = classes.find((c) => c.class_id === Number(classId)) || classes[0];

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!firstName.trim() || !lastName.trim()) return;

    const fullGuardian = guardianPhone.trim()
      ? `${guardianName.trim() || 'Guardian'} (Tel: ${guardianPhone.trim()})`
      : guardianName.trim();

    const chosenPass =
      initialPassword.trim().length >= 6 ? initialPassword.trim() : 'password123';

    const created = dbStore.addStudent({
      first_name: firstName.trim(),
      last_name: lastName.trim(),
      admission_no: admissionNo.trim() || undefined,
      gender,
      dob,
      class_id: Number(classId),
      parent_id: parentId ? Number(parentId) : null,
      parent_name: fullGuardian || undefined,
      parent_phone: guardianPhone.trim() || undefined,
      email:
        email.trim() ||
        `${firstName.trim().toLowerCase()}.${lastName.trim().toLowerCase()}@student.edu`,
      username: `${firstName.trim().toLowerCase()}_${lastName.trim().toLowerCase()}`,
      password: chosenPass,
      blood_group: bloodGroup,
      address: address.trim() || 'Lusaka, Zambia',
      passport_photo_url: passportPhotoUrl,
    });

    if (onAdded) onAdded();
    if (onStudentAdded) onStudentAdded();

    setEnrolledCreds({
      fullName: `${created.first_name} ${created.last_name}`,
      classLabel: selectedClass
        ? `${selectedClass.class_name} · ${selectedClass.section}`
        : 'Assigned Class',
      username: created.created_username,
      admissionNo: created.admission_no,
      email: created.created_email,
      password: created.initial_password,
    });
  };

  const handleCopyCreds = () => {
    if (!enrolledCreds) return;
    const text = `Pupil Portal Login (${enrolledCreds.fullName})\nUsername: ${enrolledCreds.username}\nAdmission No: ${enrolledCreds.admissionNo}\nPassword: ${enrolledCreds.password}`;
    navigator.clipboard.writeText(text);
    setCopiedCreds(true);
    setTimeout(() => setCopiedCreds(false), 2000);
  };

  const handleResetForAnother = () => {
    setFirstName('');
    setLastName('');
    setAdmissionNo('');
    setGuardianName('');
    setGuardianPhone('');
    setEmail('');
    setInitialPassword('password123');
    setPassportPhotoUrl(undefined);
    setEnrolledCreds(null);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/50 backdrop-blur-xs overflow-y-auto">
      <div className="relative w-full max-w-lg my-4 bg-white rounded-xl shadow-2xl border border-slate-200 overflow-hidden text-slate-800 max-h-[92vh] flex flex-col">
        <div className="flex items-center justify-between px-5 sm:px-6 py-4 border-b border-slate-200 bg-linear-to-r from-indigo-50 to-emerald-50 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="p-2 bg-indigo-600 text-white rounded-lg shadow-xs shrink-0">
              <UserPlus className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3 className="font-bold text-slate-900 text-base truncate">
                {enrolledCreds ? 'Pupil Enrolled & Login Ready' : 'Enroll Pupil / Learner'}
              </h3>
              <p className="text-[11px] text-slate-500 font-medium truncate">
                Official Ministry of Education (MoE) Zambia Registry
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-600 hover:bg-white rounded-lg transition-colors cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {enrolledCreds ? (
          <div className="p-5 sm:p-6 space-y-4 text-xs overflow-y-auto">
            <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-xl flex items-start gap-3">
              <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
              <div>
                <div className="font-bold text-emerald-950 text-sm">
                  {enrolledCreds.fullName} enrolled in {enrolledCreds.classLabel}
                </div>
                <p className="text-emerald-800 mt-1 leading-relaxed">
                  Share these portal login details with the pupil. They can sign in on the portal login screen using either their <strong>Username</strong> or their <strong>Admission No</strong>.
                </p>
              </div>
            </div>

            <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-2.5">
              <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                <span className="font-bold text-slate-700 uppercase text-[10px] tracking-wider flex items-center gap-1.5">
                  <KeyRound className="w-3.5 h-3.5 text-indigo-600" />
                  <span>Pupil Sign-In Credentials</span>
                </span>
                <button
                  type="button"
                  onClick={handleCopyCreds}
                  className="flex items-center gap-1 px-2.5 py-1 bg-white hover:bg-indigo-50 border border-slate-200 rounded-md text-[11px] font-semibold text-indigo-700 cursor-pointer"
                >
                  {copiedCreds ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
                  <span>{copiedCreds ? 'Copied' : 'Copy Login Details'}</span>
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                <div className="p-2.5 bg-white rounded-lg border border-slate-200">
                  <div className="text-[10px] text-slate-400 uppercase font-semibold">Login Username</div>
                  <div className="font-mono font-bold text-slate-900 text-xs mt-0.5">{enrolledCreds.username}</div>
                </div>
                <div className="p-2.5 bg-white rounded-lg border border-slate-200">
                  <div className="text-[10px] text-slate-400 uppercase font-semibold">Admission No (Also Works)</div>
                  <div className="font-mono font-bold text-indigo-700 text-xs mt-0.5">{enrolledCreds.admissionNo}</div>
                </div>
                <div className="p-2.5 bg-white rounded-lg border border-slate-200">
                  <div className="text-[10px] text-slate-400 uppercase font-semibold">Initial Password</div>
                  <div className="font-mono font-bold text-emerald-700 text-xs mt-0.5">{enrolledCreds.password}</div>
                </div>
                <div className="p-2.5 bg-white rounded-lg border border-slate-200">
                  <div className="text-[10px] text-slate-400 uppercase font-semibold">Portal Email</div>
                  <div className="font-mono text-slate-700 text-xs mt-0.5 truncate">{enrolledCreds.email}</div>
                </div>
              </div>
              <p className="text-[11px] text-slate-500">
                After signing in, pupils can update their password anytime from the top-right account menu.
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2.5 pt-3 border-t border-slate-200">
              <button
                type="button"
                onClick={handleResetForAnother}
                className="px-4 py-2 border border-slate-300 rounded-lg text-slate-700 hover:bg-slate-50 font-semibold cursor-pointer"
              >
                Enroll Another Pupil
              </button>
              <button
                type="button"
                onClick={onClose}
                className="px-5 py-2 bg-indigo-600 hover:bg-indigo-500 text-white font-bold rounded-lg shadow-sm cursor-pointer transition-colors"
              >
                Done
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="p-5 sm:p-6 space-y-4 text-xs overflow-y-auto">
            {/* Class Banner Info */}
            {selectedClass && (
              <div className="p-3 bg-emerald-50/70 border border-emerald-200 rounded-lg flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <span className="text-[10px] uppercase font-bold text-emerald-800 tracking-wider">Enrolling Into Class:</span>
                  <div className="font-bold text-slate-900 text-xs mt-0.5 truncate">
                    {selectedClass.class_name} · {selectedClass.section} ({selectedClass.section_division || 'Curriculum'})
                  </div>
                </div>
                <span className="px-2 py-0.5 bg-emerald-600 text-white text-[10px] font-bold rounded-md font-mono shrink-0">
                  {selectedClass.academic_year || '2026'}
                </span>
              </div>
            )}

            <PassportPhotoUploader
              value={passportPhotoUrl}
              studentName={`${firstName} ${lastName}`.trim() || 'New Pupil'}
              onChange={setPassportPhotoUrl}
              compact
            />

            {/* Pupil Names */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-medium text-slate-700 mb-1">First Name *</label>
                <input
                  type="text"
                  required
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                  placeholder="e.g. Mutale"
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
              <div>
                <label className="block font-medium text-slate-700 mb-1">Last Name *</label>
                <input
                  type="text"
                  required
                  value={lastName}
                  onChange={(e) => setLastName(e.target.value)}
                  placeholder="e.g. Mwamba"
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
            </div>

            {/* Admission Number & Gender */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-medium text-slate-700 mb-1">
                  Admission No (School Initials · Year · No)
                </label>
                <input
                  type="text"
                  value={admissionNo}
                  onChange={(e) => setAdmissionNo(e.target.value)}
                  placeholder={`Auto (e.g. ${dbStore.generateAdmissionNumber(undefined, 0, selectedClass?.campus_id)})`}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg text-slate-900 font-mono focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
                <span className="text-[10px] text-slate-400 mt-0.5 block">
                  Leave blank to auto-generate: {dbStore.generateAdmissionNumber(undefined, 0, selectedClass?.campus_id)}
                </span>
              </div>
              <div>
                <label className="block font-medium text-slate-700 mb-1">Gender</label>
                <select
                  value={gender}
                  onChange={(e) => setGender(e.target.value as 'Male' | 'Female' | 'Other')}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                >
                  <option value="Male">Male</option>
                  <option value="Female">Female</option>
                  <option value="Other">Other</option>
                </select>
              </div>
            </div>

            {/* Date of Birth & Target Class */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-medium text-slate-700 mb-1">Date of Birth</label>
                <input
                  type="date"
                  value={dob}
                  onChange={(e) => setDob(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
              <div>
                <label className="block font-medium text-slate-700 mb-1">Target Class *</label>
                <select
                  value={classId}
                  onChange={(e) => setClassId(Number(e.target.value))}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg text-slate-900 font-semibold focus:outline-none focus:ring-2 focus:ring-indigo-500"
                >
                  {classes.map((c) => (
                    <option key={c.class_id} value={c.class_id}>
                      {c.class_name} · {c.section} ({c.section_division || 'Class'})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Guardian / Parent Contacts */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1 border-t border-slate-100">
              <div>
                <label className="block font-medium text-slate-700 mb-1">Guardian / Parent Name</label>
                <input
                  type="text"
                  value={guardianName}
                  onChange={(e) => setGuardianName(e.target.value)}
                  placeholder="e.g. Joseph Mwamba"
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
              <div>
                <label className="block font-medium text-slate-700 mb-1">Guardian Phone (SMS/Alerts)</label>
                <input
                  type="text"
                  value={guardianPhone}
                  onChange={(e) => setGuardianPhone(e.target.value)}
                  placeholder="+260 97 1234567"
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500 font-mono"
                />
              </div>
            </div>

            {/* Optional System Parent Account Link & Blood Group */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-medium text-slate-700 mb-1">Link to Portal User (Optional)</label>
                <select
                  value={parentId}
                  onChange={(e) => setParentId(e.target.value ? Number(e.target.value) : '')}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                >
                  <option value="">-- Direct Contact / No Account --</option>
                  {parents.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.username} ({p.email})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-medium text-slate-700 mb-1">Blood Group</label>
                <select
                  value={bloodGroup}
                  onChange={(e) => setBloodGroup(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                >
                  <option value="A+">A+</option>
                  <option value="A-">A-</option>
                  <option value="B+">B+</option>
                  <option value="B-">B-</option>
                  <option value="O+">O+</option>
                  <option value="O-">O-</option>
                  <option value="AB+">AB+</option>
                </select>
              </div>
            </div>

            {/* Initial Pupil Portal Password & Email */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-medium text-slate-700 mb-1">
                  Initial Portal Password (min 6 chars)
                </label>
                <input
                  type="text"
                  minLength={6}
                  value={initialPassword}
                  onChange={(e) => setInitialPassword(e.target.value)}
                  placeholder="password123"
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg text-slate-900 font-mono focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
              <div>
                <label className="block font-medium text-slate-700 mb-1">Email (Optional)</label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Auto-generated if blank"
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
            </div>

            <div>
              <label className="block font-medium text-slate-700 mb-1">Residential Address (Zambia)</label>
              <input
                type="text"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="e.g. Plot 10, Independence Avenue, Lusaka"
                className="w-full px-3 py-2 border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-200">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 border border-slate-300 rounded-lg text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="flex items-center gap-1.5 px-5 py-2 bg-indigo-600 hover:bg-indigo-500 text-white font-bold rounded-lg shadow-sm cursor-pointer transition-colors"
              >
                <UserPlus className="w-4 h-4" />
                <span>Enroll Pupil Now</span>
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
