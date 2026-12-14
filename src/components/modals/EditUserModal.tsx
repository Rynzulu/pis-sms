import React, { useState } from 'react';
import { X, Shield, Trash2, Key } from 'lucide-react';
import { dbStore } from '../../services/dbStore';
import { apiClient } from '../../services/apiClient';
import { RolePresetKey, User, UserRole } from '../../types';
import { OPERATIONAL_ROLE_PRESETS } from '../../data/initialData';
import { useAuth } from '../../context/AuthContext';

interface EditUserModalProps {
  user: User;
  onClose: () => void;
  onUpdated: () => void;
  onDeleted?: () => void;
}

export const EditUserModal: React.FC<EditUserModalProps> = ({
  user,
  onClose,
  onUpdated,
  onDeleted,
}) => {
  const { currentRole } = useAuth();
  const [username, setUsername] = useState(user.username);
  const [email, setEmail] = useState(user.email);
  const [role, setRole] = useState<UserRole>(user.role);
  const [selectedPreset, setSelectedPreset] = useState<RolePresetKey | ''>(
    user.privileges?.role_preset || ''
  );
  const [password, setPassword] = useState('');
  const [errorNotice, setErrorNotice] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!username.trim()) {
      setErrorNotice('Username cannot be empty.');
      return;
    }

    const trimmedPwd = password.trim();
    if (trimmedPwd && trimmedPwd.length < 6) {
      setErrorNotice('New password must be at least 6 characters.');
      return;
    }

    const updates: { username: string; email: string; role: UserRole; password_hash?: string } = {
      username: username.trim().toLowerCase().replace(/\s+/g, '_'),
      email: email.trim(),
      role,
    };

    if (trimmedPwd) {
      updates.password_hash = trimmedPwd;
    }

    dbStore.updateUser(user.id, updates);
    if (selectedPreset) {
      dbStore.applyOperationalRolePreset(user.id, selectedPreset);
    }
    if (trimmedPwd) {
      dbStore.adminSetUserPasswordLocal(user.id, trimmedPwd);
      await apiClient.adminSetUserPassword(user.id, trimmedPwd);
    }
    onUpdated();
    onClose();
  };

  const handleDelete = () => {
    const res = dbStore.deleteUser(user.id);
    if (!res.success) {
      setErrorNotice(res.message);
      setConfirmDelete(false);
      return;
    }
    if (onDeleted) onDeleted();
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs overflow-y-auto">
      <div className="relative w-full max-w-md my-8 bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden text-slate-800">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 bg-slate-50">
          <div className="flex items-center gap-2">
            <Shield className="w-5 h-5 text-indigo-600" />
            <h3 className="font-bold text-slate-900 text-base">
              Edit User Account: @{user.username}
            </h3>
          </div>
          <button
            onClick={onClose}
            className="p-1 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {errorNotice && (
          <div className="mx-6 mt-4 p-3 bg-rose-50 border border-rose-200 text-rose-800 text-xs rounded-xl">
            {errorNotice}
          </div>
        )}

        <form onSubmit={handleSubmit} className="p-6 space-y-4 text-xs">
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Username / Login Handle *</label>
            <input
              type="text"
              required
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="w-full px-3 py-2 border border-slate-200 rounded-xl font-mono focus:outline-none focus:ring-2 focus:ring-indigo-500 font-medium"
            />
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">Email Address *</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 font-medium"
            />
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">Assigned RBAC Role</label>
            <select
              value={role}
              onChange={(e) => {
                setRole(e.target.value as UserRole);
                setSelectedPreset('');
              }}
              className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 font-medium capitalize"
            >
              {(currentRole === 'superadmin' || user.role === 'superadmin') && (
                <option value="superadmin" disabled={currentRole !== 'superadmin'}>
                  Superadmin (Multi-School Root)
                </option>
              )}
              <option value="admin">Administrator (Full Access)</option>
              <option value="headteacher">Headteacher (Executive Leadership)</option>
              <option value="deputy_headteacher">Deputy Headteacher (Academic &amp; Discipline)</option>
              <option value="senior_teacher">Senior Teacher (Department Lead)</option>
              <option value="teacher">Teacher (Instructor &amp; Gradebook)</option>
              <option value="student">Student (Learner Portal)</option>
              <option value="parent">Parent / Guardian</option>
            </select>
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">
              Operational Role Preset (Optional)
            </label>
            <select
              value={selectedPreset}
              onChange={(e) => {
                const val = e.target.value as RolePresetKey | '';
                setSelectedPreset(val);
                if (val && OPERATIONAL_ROLE_PRESETS[val]) {
                  setRole(OPERATIONAL_ROLE_PRESETS[val].baseRole);
                }
              }}
              className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 font-medium"
            >
              <option value="">None (Use Base Role Permissions)</option>
              {(Object.keys(OPERATIONAL_ROLE_PRESETS) as RolePresetKey[]).map((key) => (
                <option key={key} value={key}>
                  {OPERATIONAL_ROLE_PRESETS[key].label} — {OPERATIONAL_ROLE_PRESETS[key].description}
                </option>
              ))}
            </select>
          </div>

          <div className="pt-2 border-t border-slate-100">
            <label className="block font-semibold text-slate-700 mb-1 flex items-center gap-1.5">
              <Key className="w-3.5 h-3.5 text-amber-600" />
              <span>Reset Password (leave empty to keep current)</span>
            </label>
            <input
              type="password"
              placeholder="Enter new password to overwrite"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 font-mono"
            />
          </div>

          <div className="flex items-center justify-between pt-4 border-t border-slate-100 flex-wrap gap-2">
            {confirmDelete ? (
              <div className="flex items-center gap-1.5 bg-rose-50 border border-rose-200 px-2.5 py-1.5 rounded-xl">
                <span className="text-[11px] font-semibold text-rose-800">Delete @{user.username}?</span>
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
                <span>Delete User</span>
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
                Save User
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
