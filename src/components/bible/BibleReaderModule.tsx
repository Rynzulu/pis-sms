import React, { useMemo, useState, useEffect } from 'react';
import {
  BookOpen,
  Search,
  Bookmark,
  Copy,
  Check,
  Columns3,
  ShieldCheck,
  Users,
  Lock,
  Unlock,
  Type,
} from 'lucide-react';
import {
  BIBLE_VERSIONS,
  BIBLE_PASSAGES,
  BibleVersionId,
  BiblePassage,
} from '../../data/bibleData';
import { useAuth } from '../../context/AuthContext';
import { dbStore } from '../../services/dbStore';
import { User } from '../../types';

interface BibleReaderModuleProps {
  compact?: boolean;
}

const BOOKMARK_STORAGE_KEY = 'ryn_bible_bookmarks_v1';

export const BibleReaderModule: React.FC<BibleReaderModuleProps> = ({ compact = false }) => {
  const { currentUser } = useAuth();
  const [selectedVersion, setSelectedVersion] = useState<BibleVersionId>('ICB');
  const [compareAllMode, setCompareAllMode] = useState<boolean>(false);
  const [testamentFilter, setTestamentFilter] = useState<'ALL' | 'Old Testament' | 'New Testament' | 'BOOKMARKED'>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedPassageId, setSelectedPassageId] = useState<string>(BIBLE_PASSAGES[1].id);
  const [largeText, setLargeText] = useState<boolean>(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [bookmarks, setBookmarks] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(BOOKMARK_STORAGE_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });

  // Learner access control state (visible for staff/admin only)
  const isStaffManager =
    currentUser &&
    ['superadmin', 'admin', 'headteacher', 'deputy_headteacher', 'senior_teacher', 'teacher'].includes(
      currentUser.role
    );
  const [showAccessPanel, setShowAccessPanel] = useState(false);
  const [learnerSearch, setLearnerSearch] = useState('');
  const [roleMatrix, setRoleMatrix] = useState(() => dbStore.getRolePermissions());
  const [allUsers, setAllUsers] = useState<User[]>(() => dbStore.getUsers());

  useEffect(() => {
    return dbStore.subscribe(() => {
      setRoleMatrix(dbStore.getRolePermissions());
      setAllUsers(dbStore.getUsers());
    });
  }, []);

  const toggleBookmark = (passageId: string) => {
    setBookmarks((prev) => {
      const next = prev.includes(passageId) ? prev.filter((id) => id !== passageId) : [...prev, passageId];
      try {
        localStorage.setItem(BOOKMARK_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  const filteredPassages = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return BIBLE_PASSAGES.filter((p) => {
      if (testamentFilter === 'BOOKMARKED' && !bookmarks.includes(p.id)) return false;
      if (
        (testamentFilter === 'Old Testament' || testamentFilter === 'New Testament') &&
        p.testament !== testamentFilter
      ) {
        return false;
      }
      if (!q) return true;
      return (
        p.title.toLowerCase().includes(q) ||
        p.book.toLowerCase().includes(q) ||
        p.chapterLabel.toLowerCase().includes(q) ||
        p.theme.toLowerCase().includes(q) ||
        p.verses.some(
          (v) =>
            v.NKJV.toLowerCase().includes(q) ||
            v.ICB.toLowerCase().includes(q) ||
            v.NIrV.toLowerCase().includes(q)
        )
      );
    });
  }, [searchQuery, testamentFilter, bookmarks]);

  const activePassage: BiblePassage = useMemo(() => {
    return (
      filteredPassages.find((p) => p.id === selectedPassageId) ||
      filteredPassages[0] ||
      BIBLE_PASSAGES[0]
    );
  }, [filteredPassages, selectedPassageId]);

  const activeVersionMeta = useMemo(
    () => BIBLE_VERSIONS.find((v) => v.id === selectedVersion) || BIBLE_VERSIONS[0],
    [selectedVersion]
  );

  const studentRoleBibleEnabled = Boolean(roleMatrix?.student?.can_access_bible);
  const studentUsers = useMemo(() => {
    const q = learnerSearch.trim().toLowerCase();
    return allUsers
      .filter((u) => u.role === 'student')
      .filter((u) => {
        if (!q) return true;
        return (
          u.username.toLowerCase().includes(q) ||
          (u.privileges?.full_name || '').toLowerCase().includes(q) ||
          (u.email || '').toLowerCase().includes(q)
        );
      })
      .slice(0, 24);
  }, [allUsers, learnerSearch]);

  const handleToggleStudentRoleBible = () => {
    const next = !studentRoleBibleEnabled;
    dbStore.updateRolePermission('student', 'can_access_bible', next);
    setRoleMatrix(dbStore.getRolePermissions());
  };

  const handleToggleUserBibleAccess = (user: User) => {
    const currentAllowed = dbStore.isUserAuthorized(user, 'can_access_bible');
    dbStore.updateUserPrivileges(user.id, {
      ...(user.privileges || {}),
      can_access_bible: !currentAllowed,
    });
    setAllUsers(dbStore.getUsers());
  };

  const handleCopyPassage = async () => {
    const lines = [
      `${activePassage.chapterLabel} (${selectedVersion}) — ${activePassage.title}`,
      '',
      ...activePassage.verses.map((v) => `${v.verse}. ${v[selectedVersion]}`),
    ];
    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      setCopiedId(activePassage.id);
      setTimeout(() => setCopiedId(null), 2000);
    } catch {
      // Clipboard fallback ignored
    }
  };

  return (
    <div className="space-y-4">
      {/* Header & Version Controls */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-lg bg-[#198A00] text-white flex items-center justify-center shrink-0">
              <BookOpen className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-bold text-slate-900">
                Holy Bible Reader — 3 Translations
              </h2>
              <p className="text-xs text-slate-600 mt-0.5">
                Read Scripture in <strong>NKJV</strong> (New King James) or child-friendly <strong>ICB</strong> &amp; <strong>NIrV</strong> translations.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setCompareAllMode((prev) => !prev)}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold border transition cursor-pointer ${
                compareAllMode
                  ? 'bg-slate-900 text-white border-slate-900'
                  : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
              }`}
            >
              <Columns3 className="w-3.5 h-3.5" />
              <span>{compareAllMode ? 'Single Version View' : 'Compare All 3 Versions'}</span>
            </button>

            <button
              type="button"
              onClick={() => setLargeText((prev) => !prev)}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold border transition cursor-pointer ${
                largeText
                  ? 'bg-emerald-50 text-emerald-900 border-emerald-300'
                  : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
              }`}
            >
              <Type className="w-3.5 h-3.5" />
              <span>{largeText ? 'Large Print On' : 'Standard Print'}</span>
            </button>

            {isStaffManager && (
              <button
                type="button"
                onClick={() => setShowAccessPanel((prev) => !prev)}
                className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold border transition cursor-pointer ${
                  showAccessPanel
                    ? 'bg-[#198A00] text-white border-[#198A00]'
                    : 'bg-emerald-50 text-emerald-900 border-emerald-300 hover:bg-emerald-100'
                }`}
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>Learner Access Control</span>
              </button>
            )}
          </div>
        </div>

        {/* Version Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 mt-4 pt-4 border-t border-slate-200">
          {BIBLE_VERSIONS.map((v) => {
            const isSelected = !compareAllMode && selectedVersion === v.id;
            return (
              <button
                key={v.id}
                type="button"
                onClick={() => {
                  setSelectedVersion(v.id);
                  setCompareAllMode(false);
                }}
                className={`text-left p-3 rounded-lg border transition cursor-pointer ${
                  isSelected
                    ? 'bg-emerald-50/70 border-[#198A00] ring-1 ring-[#198A00]/30'
                    : 'bg-slate-50/70 border-slate-200 hover:bg-white hover:border-slate-300'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-slate-900">
                    {v.shortName} — {v.fullName}
                  </span>
                  {isSelected && (
                    <span className="text-[10px] font-bold uppercase tracking-wide text-[#198A00]">
                      Active
                    </span>
                  )}
                </div>
                <div className="text-[11px] font-medium text-slate-600 mt-0.5">{v.readingLevel}</div>
              </button>
            );
          })}
        </div>

        {/* Staff Learner Access Manager */}
        {isStaffManager && showAccessPanel && (
          <div className="mt-4 pt-4 border-t border-slate-200 bg-slate-50 rounded-lg p-3.5 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h3 className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                  <Users className="w-4 h-4 text-[#198A00]" />
                  <span>Grant Learners Access to the 3 Bible Versions</span>
                </h3>
                <p className="text-[11px] text-slate-600 mt-0.5">
                  Learners only see the Bible Reader on their dashboard when granted role-wide or individual access.
                </p>
              </div>
              <button
                type="button"
                onClick={handleToggleStudentRoleBible}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold border cursor-pointer transition ${
                  studentRoleBibleEnabled
                    ? 'bg-[#198A00] text-white border-[#198A00]'
                    : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
                }`}
              >
                {studentRoleBibleEnabled ? <Unlock className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />}
                <span>
                  {studentRoleBibleEnabled
                    ? 'All Pupils Enabled (Click to Lock)'
                    : 'Enable for All Pupils'}
                </span>
              </button>
            </div>

            <div className="flex items-center gap-2">
              <div className="relative flex-1 max-w-sm">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={learnerSearch}
                  onChange={(e) => setLearnerSearch(e.target.value)}
                  placeholder="Search learner username or name for individual access..."
                  className="w-full pl-8 pr-3 py-1.5 text-xs bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#198A00]/30"
                />
              </div>
              <span className="text-[11px] text-slate-500">
                Showing {studentUsers.length} learner accounts
              </span>
            </div>

            {studentUsers.length > 0 && (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 max-h-48 overflow-y-auto pr-1">
                {studentUsers.map((u) => {
                  const allowed = dbStore.isUserAuthorized(u, 'can_access_bible');
                  return (
                    <div
                      key={u.id}
                      className="flex items-center justify-between gap-2 bg-white border border-slate-200 rounded-md px-2.5 py-2 text-xs"
                    >
                      <div className="min-w-0">
                        <div className="font-semibold text-slate-800 truncate">
                          {u.privileges?.full_name || u.username}
                        </div>
                        <div className="text-[11px] text-slate-500 truncate">{u.username}</div>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleToggleUserBibleAccess(u)}
                        className={`px-2 py-1 rounded text-[11px] font-semibold border cursor-pointer shrink-0 ${
                          allowed
                            ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                            : 'bg-slate-100 text-slate-600 border-slate-300'
                        }`}
                      >
                        {allowed ? 'Permitted' : 'Locked'}
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Main Reader Grid */}
      <div className={`grid grid-cols-1 ${compact ? 'lg:grid-cols-12' : 'lg:grid-cols-12'} gap-4`}>
        {/* Passage Directory */}
        <div className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-4 flex flex-col gap-3">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search book, theme, or verse words..."
              className="w-full pl-9 pr-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#198A00]/30 focus:bg-white"
            />
          </div>

          <div className="flex flex-wrap gap-1 border-b border-slate-200 pb-2.5">
            {(['ALL', 'Old Testament', 'New Testament', 'BOOKMARKED'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setTestamentFilter(tab)}
                className={`px-2.5 py-1.5 rounded-md text-[11px] font-semibold transition cursor-pointer ${
                  testamentFilter === tab
                    ? 'bg-slate-900 text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {tab === 'ALL'
                  ? 'All Passages'
                  : tab === 'BOOKMARKED'
                  ? `Saved (${bookmarks.length})`
                  : tab}
              </button>
            ))}
          </div>

          <div className="space-y-1.5 max-h-[520px] overflow-y-auto pr-1">
            {filteredPassages.length === 0 ? (
              <div className="py-8 text-center text-xs text-slate-500">
                No Scripture passages match your current search or filter.
              </div>
            ) : (
              filteredPassages.map((p) => {
                const isActive = activePassage.id === p.id;
                const isSaved = bookmarks.includes(p.id);
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setSelectedPassageId(p.id)}
                    className={`w-full text-left p-3 rounded-lg border transition cursor-pointer ${
                      isActive
                        ? 'bg-emerald-50/70 border-[#198A00]'
                        : 'bg-white border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-slate-900">{p.chapterLabel}</span>
                      {isSaved && <Bookmark className="w-3.5 h-3.5 text-[#EF7D00] fill-[#EF7D00]" />}
                    </div>
                    <div className="text-xs font-medium text-slate-700 mt-0.5">{p.title}</div>
                    <div className="text-[11px] text-slate-500 mt-1">
                      {p.testament} · {p.theme}
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Reading Pane */}
        <div className="lg:col-span-8 bg-white border border-slate-200 rounded-xl p-5 sm:p-6">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 pb-4 border-b border-slate-200">
            <div>
              <div className="text-[11px] font-semibold uppercase tracking-wider text-[#198A00]">
                {activePassage.testament} · {activePassage.theme}
              </div>
              <h3 className="text-lg sm:text-xl font-bold text-slate-900 mt-0.5">
                {activePassage.chapterLabel} — {activePassage.title}
              </h3>
              <p className="text-xs text-slate-600 mt-1 leading-relaxed">{activePassage.summary}</p>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => toggleBookmark(activePassage.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer transition ${
                  bookmarks.includes(activePassage.id)
                    ? 'bg-amber-50 text-amber-900 border-amber-300'
                    : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                }`}
              >
                <Bookmark
                  className={`w-3.5 h-3.5 ${
                    bookmarks.includes(activePassage.id) ? 'fill-amber-500 text-amber-600' : ''
                  }`}
                />
                <span>{bookmarks.includes(activePassage.id) ? 'Saved' : 'Save'}</span>
              </button>

              <button
                type="button"
                onClick={handleCopyPassage}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 cursor-pointer transition"
              >
                {copiedId === activePassage.id ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-600" />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    <span>Copy Text</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {!compareAllMode ? (
            <div className="mt-4">
              <div className="mb-3 pb-2 border-b border-slate-100 flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-800">
                  Reading: {activeVersionMeta.fullName} ({activeVersionMeta.shortName})
                </span>
                <span className="text-slate-500">{activeVersionMeta.readingLevel}</span>
              </div>

              <div className="space-y-3">
                {activePassage.verses.map((v) => {
                  const isMemory = v.verse === activePassage.memoryVerseNumber;
                  return (
                    <div
                      key={v.verse}
                      className={`p-3 rounded-lg border ${
                        isMemory
                          ? 'bg-emerald-50/50 border-emerald-200'
                          : 'bg-slate-50/40 border-slate-100'
                      }`}
                    >
                      <div className="flex items-start gap-2.5">
                        <span className="text-xs font-bold text-[#198A00] tabular-nums pt-0.5 shrink-0 w-6">
                          {v.verse}
                        </span>
                        <div className="flex-1">
                          <p
                            className={`text-slate-800 leading-relaxed ${
                              largeText ? 'text-base sm:text-lg' : 'text-sm sm:text-[15px]'
                            }`}
                          >
                            {v[selectedVersion]}
                          </p>
                          {isMemory && (
                            <div className="mt-1.5 text-[11px] font-semibold text-emerald-800">
                              Key Memory Verse
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="mt-4 space-y-4">
              <div className="text-xs font-semibold text-slate-700">
                Parallel Comparison: NKJV · ICB (Children&apos;s) · NIrV (Easy Reader)
              </div>
              {activePassage.verses.map((v) => (
                <div key={v.verse} className="border border-slate-200 rounded-lg overflow-hidden">
                  <div className="bg-slate-100 px-3 py-1.5 text-xs font-bold text-slate-800 border-b border-slate-200">
                    Verse {v.verse}
                    {v.verse === activePassage.memoryVerseNumber ? ' — Key Memory Verse' : ''}
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-slate-200">
                    {BIBLE_VERSIONS.map((ver) => (
                      <div key={ver.id} className="p-3 bg-white">
                        <div className="text-[11px] font-bold text-[#198A00] mb-1">
                          {ver.shortName}
                        </div>
                        <p
                          className={`text-slate-800 leading-relaxed ${
                            largeText ? 'text-sm sm:text-base' : 'text-xs sm:text-sm'
                          }`}
                        >
                          {v[ver.id]}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
