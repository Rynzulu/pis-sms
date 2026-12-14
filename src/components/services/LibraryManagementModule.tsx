import React, { useEffect, useMemo, useState } from 'react';
import {
  BookMarked,
  BookOpen,
  Camera,
  CheckCircle2,
  Clock,
  Plus,
  RotateCcw,
  Search,
  Trash2,
} from 'lucide-react';
import { dbStore } from '../../services/dbStore';
import { useAuth } from '../../context/AuthContext';
import { LibraryBook, LibraryLoan, SectionDivision, Student, User } from '../../types';
import { QrScannerModal } from '../common/QrScannerModal';

interface LibraryManagementModuleProps {
  userRole: 'admin' | 'teacher' | 'student' | 'parent';
  studentId?: number;
}

export const LibraryManagementModule: React.FC<LibraryManagementModuleProps> = ({
  userRole,
  studentId,
}) => {
  const { currentUser } = useAuth();
  const isAdmin = userRole === 'admin';
  const canIssue = userRole === 'admin';

  const [books, setBooks] = useState<LibraryBook[]>([]);
  const [loans, setLoans] = useState<LibraryLoan[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [staffUsers, setStaffUsers] = useState<User[]>([]);

  const [activeTab, setActiveTab] = useState<'catalog' | 'loans'>('catalog');
  const [searchQuery, setSearchQuery] = useState('');
  const [divisionFilter, setDivisionFilter] = useState<string>('all');
  const [notice, setNotice] = useState<string | null>(null);

  const [showAddBook, setShowAddBook] = useState(false);
  const [bTitle, setBTitle] = useState('');
  const [bAuthor, setBAuthor] = useState('');
  const [bIsbn, setBIsbn] = useState('');
  const [bCategory, setBCategory] = useState('Mathematics');
  const [bShelf, setBShelf] = useState('SEC-A1');
  const [bDivision, setBDivision] = useState<SectionDivision | 'ALL'>('SECONDARY');
  const [bCopies, setBCopies] = useState('10');

  const [showIssueModal, setShowIssueModal] = useState(false);
  const [issueBookId, setIssueBookId] = useState('');
  const [borrowerType, setBorrowerType] = useState<'student' | 'staff'>('student');
  const [issueStudentId, setIssueStudentId] = useState('');
  const [issueUserId, setIssueUserId] = useState('');
  const [issueDueDate, setIssueDueDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 14);
    return d.toISOString().split('T')[0];
  });
  const [scannerTarget, setScannerTarget] = useState<'search' | 'issue' | null>(null);

  const loadData = () => {
    const bookList = dbStore.getLibraryBooks();
    setBooks(bookList);
    setStudents(dbStore.getActiveStudents());
    setStaffUsers(dbStore.getUsers().filter((u) => u.role !== 'student' && u.role !== 'parent'));
    if (userRole === 'student' && studentId) {
      setLoans(dbStore.getLibraryLoans({ studentId }));
    } else if (userRole === 'teacher' && currentUser?.id) {
      setLoans(dbStore.getLibraryLoans({ userId: currentUser.id }));
    } else {
      setLoans(dbStore.getLibraryLoans());
    }
  };

  useEffect(() => {
    loadData();
    return dbStore.subscribe(loadData);
  }, [userRole, studentId, currentUser?.id]);

  useEffect(() => {
    if (!issueBookId && books.length > 0) {
      const avail = books.find((b) => b.available_copies > 0) || books[0];
      setIssueBookId(avail.book_id);
    }
  }, [books, issueBookId]);

  useEffect(() => {
    if (!issueStudentId && students.length > 0) setIssueStudentId(String(students[0].student_id));
    if (!issueUserId && staffUsers.length > 0) setIssueUserId(String(staffUsers[0].id));
  }, [students, staffUsers, issueStudentId, issueUserId]);

  const flashNotice = (msg: string) => {
    setNotice(msg);
    window.setTimeout(() => setNotice(null), 4000);
  };

  const filteredBooks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return books.filter((b) => {
      if (divisionFilter !== 'all' && b.division !== divisionFilter) return false;
      if (
        q &&
        !b.title.toLowerCase().includes(q) &&
        !b.author.toLowerCase().includes(q) &&
        !b.isbn.toLowerCase().includes(q) &&
        !b.category.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [books, searchQuery, divisionFilter]);

  const metrics = useMemo(() => {
    const totalTitles = books.length;
    const totalCopies = books.reduce((sum, b) => sum + b.total_copies, 0);
    const activeLoans = loans.filter((l) => l.status !== 'returned').length;
    const overdueCount = loans.filter((l) => l.status === 'overdue').length;
    return { totalTitles, totalCopies, activeLoans, overdueCount };
  }, [books, loans]);

  const handleCreateBook = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin || !bTitle.trim()) return;
    dbStore.addLibraryBook({
      title: bTitle,
      author: bAuthor,
      isbn: bIsbn,
      category: bCategory,
      shelf_code: bShelf,
      division: bDivision,
      total_copies: Number(bCopies) || 1,
    });
    setBTitle('');
    setBAuthor('');
    setBIsbn('');
    setShowAddBook(false);
    flashNotice('Added textbook / volume to library catalog.');
  };

  const handleIssueLoan = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canIssue || !issueBookId) return;
    const res = dbStore.issueLibraryBook({
      book_id: issueBookId,
      borrower_type: borrowerType,
      student_id: borrowerType === 'student' ? Number(issueStudentId) : undefined,
      user_id: borrowerType === 'staff' ? Number(issueUserId) : undefined,
      due_date: issueDueDate,
      issued_by: currentUser?.privileges?.full_name || currentUser?.username || 'Librarian',
    });
    flashNotice(res.message);
    if (res.success) {
      setShowIssueModal(false);
      setActiveTab('loans');
    }
  };

  return (
    <div className="space-y-5">
      {notice && (
        <div className="px-4 py-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-medium flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      {/* Header */}
      <div className="bg-white rounded-xl border border-slate-200 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h3 className="text-base font-bold text-slate-900">
            {isAdmin ? 'School Library Catalog & Circulation Desk' : 'Library Services & Borrowed Books'}
          </h3>
          <p className="text-xs text-slate-500">
            {isAdmin
              ? 'Manage ECZ/Cambridge textbooks, shelf locations, student & staff loans, and overdue returns.'
              : 'Browse available curriculum textbooks, reference books, and track your active due dates.'}
          </p>
        </div>

        {isAdmin && (
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setScannerTarget('issue')}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-indigo-200 bg-indigo-50 hover:bg-indigo-100 text-indigo-800 text-xs font-semibold cursor-pointer"
            >
              <Camera className="w-3.5 h-3.5" />
              <span>Scan ISBN / Member QR</span>
            </button>
            <button
              type="button"
              onClick={() => setShowIssueModal((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-800 text-xs font-semibold cursor-pointer"
            >
              <BookMarked className="w-3.5 h-3.5 text-indigo-600" />
              <span>Issue Book</span>
            </button>
            <button
              type="button"
              onClick={() => setShowAddBook((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Book</span>
            </button>
          </div>
        )}
      </div>

      {/* Metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">Catalog Titles</div>
          <div className="text-xl font-bold text-slate-900 mt-1 font-mono tabular-nums">{metrics.totalTitles}</div>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">Total Volumes</div>
          <div className="text-xl font-bold text-indigo-700 mt-1 font-mono tabular-nums">{metrics.totalCopies}</div>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            {isAdmin ? 'Books on Loan' : 'My Borrowed Books'}
          </div>
          <div className="text-xl font-bold text-slate-900 mt-1 font-mono tabular-nums">{metrics.activeLoans}</div>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">Overdue</div>
          <div className={`text-xl font-bold mt-1 font-mono tabular-nums ${metrics.overdueCount > 0 ? 'text-rose-700' : 'text-emerald-700'}`}>
            {metrics.overdueCount}
          </div>
        </div>
      </div>

      {/* Admin Add Book Form */}
      {isAdmin && showAddBook && (
        <form onSubmit={handleCreateBook} className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
          <h4 className="text-sm font-bold text-slate-900">Register Book to Library Catalog</h4>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
            <input
              type="text"
              required
              value={bTitle}
              onChange={(e) => setBTitle(e.target.value)}
              placeholder="Book Title *"
              className="px-3 py-2 border border-slate-200 rounded-lg"
            />
            <input
              type="text"
              value={bAuthor}
              onChange={(e) => setBAuthor(e.target.value)}
              placeholder="Author / Publisher"
              className="px-3 py-2 border border-slate-200 rounded-lg"
            />
            <input
              type="text"
              value={bIsbn}
              onChange={(e) => setBIsbn(e.target.value)}
              placeholder="ISBN (optional)"
              className="px-3 py-2 border border-slate-200 rounded-lg font-mono"
            />
            <input
              type="text"
              value={bCategory}
              onChange={(e) => setBCategory(e.target.value)}
              placeholder="Subject / Category"
              className="px-3 py-2 border border-slate-200 rounded-lg"
            />
            <input
              type="text"
              value={bShelf}
              onChange={(e) => setBShelf(e.target.value)}
              placeholder="Shelf Code (e.g. SEC-M1)"
              className="px-3 py-2 border border-slate-200 rounded-lg font-mono"
            />
            <div className="flex items-center gap-2">
              <select
                value={bDivision}
                onChange={(e) => setBDivision(e.target.value as SectionDivision | 'ALL')}
                className="flex-1 px-3 py-2 border border-slate-200 rounded-lg bg-white"
              >
                <option value="ALL">All Divisions</option>
                <option value="ECE">ECE</option>
                <option value="PRIMARY">Primary</option>
                <option value="SECONDARY">Secondary</option>
              </select>
              <input
                type="number"
                min={1}
                value={bCopies}
                onChange={(e) => setBCopies(e.target.value)}
                className="w-20 px-2.5 py-2 border border-slate-200 rounded-lg font-mono"
                title="Total copies"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowAddBook(false)}
              className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold cursor-pointer"
            >
              Save Volume
            </button>
          </div>
        </form>
      )}

      {/* Admin Issue Book Form */}
      {isAdmin && showIssueModal && (
        <form onSubmit={handleIssueLoan} className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
          <h4 className="text-sm font-bold text-slate-900">Issue Library Book</h4>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-3 text-xs">
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">Book Title</label>
              <select
                value={issueBookId}
                onChange={(e) => setIssueBookId(e.target.value)}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white"
              >
                {books.map((b) => (
                  <option key={b.book_id} value={b.book_id} disabled={b.available_copies <= 0}>
                    {b.title} ({b.available_copies}/{b.total_copies} avail.)
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">Borrower Type</label>
              <select
                value={borrowerType}
                onChange={(e) => setBorrowerType(e.target.value as 'student' | 'staff')}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white"
              >
                <option value="student">Student</option>
                <option value="staff">Teacher / Staff</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">Borrower</label>
              {borrowerType === 'student' ? (
                <select
                  value={issueStudentId}
                  onChange={(e) => setIssueStudentId(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white"
                >
                  {students.map((s) => (
                    <option key={s.student_id} value={String(s.student_id)}>
                      {s.first_name} {s.last_name} ({s.admission_no})
                    </option>
                  ))}
                </select>
              ) : (
                <select
                  value={issueUserId}
                  onChange={(e) => setIssueUserId(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white"
                >
                  {staffUsers.map((u) => (
                    <option key={u.id} value={String(u.id)}>
                      {u.privileges?.full_name || u.username} ({u.role})
                    </option>
                  ))}
                </select>
              )}
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">Due Date</label>
              <input
                type="date"
                required
                value={issueDueDate}
                onChange={(e) => setIssueDueDate(e.target.value)}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg font-mono"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowIssueModal(false)}
              className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold cursor-pointer"
            >
              Confirm Issue
            </button>
          </div>
        </form>
      )}

      {/* Subtabs + Content */}
      <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setActiveTab('catalog')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                activeTab === 'catalog' ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              Book Catalog ({books.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('loans')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                activeTab === 'loans' ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              {isAdmin ? `Circulation & Loans (${loans.length})` : `My Borrowed Books (${loans.length})`}
            </button>
          </div>

          {activeTab === 'catalog' && (
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search title, author, ISBN..."
                  className="pl-8 pr-3 py-1.5 border border-slate-200 rounded-lg"
                />
              </div>
              <button
                type="button"
                onClick={() => setScannerTarget('search')}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 font-semibold cursor-pointer"
                title="Scan Book ISBN / Barcode"
              >
                <Camera className="w-3.5 h-3.5 text-indigo-600" />
                <span>Scan ISBN</span>
              </button>
              <select
                value={divisionFilter}
                onChange={(e) => setDivisionFilter(e.target.value)}
                className="px-3 py-1.5 border border-slate-200 rounded-lg bg-white"
              >
                <option value="all">All Divisions</option>
                <option value="ECE">ECE</option>
                <option value="PRIMARY">Primary</option>
                <option value="SECONDARY">Secondary</option>
                <option value="ALL">General / All</option>
              </select>
            </div>
          )}
        </div>

        {activeTab === 'catalog' ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {filteredBooks.map((book) => (
              <div key={book.book_id} className="p-4 rounded-xl border border-slate-200 flex flex-col justify-between gap-3">
                <div className="space-y-1.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <BookOpen className="w-4 h-4 text-indigo-600 shrink-0" />
                      <span className="text-[10px] font-bold uppercase px-1.5 py-0.5 rounded-md bg-slate-100 text-slate-700 border border-slate-200">
                        {book.division || 'ALL'}
                      </span>
                    </div>
                    <span className="font-mono text-[11px] text-slate-500">{book.shelf_code}</span>
                  </div>
                  <h4 className="font-bold text-slate-900 text-sm leading-snug">{book.title}</h4>
                  <p className="text-xs text-slate-500">{book.author} · {book.category}</p>
                  <p className="text-[11px] font-mono text-slate-400">{book.isbn}</p>
                </div>
                <div className="pt-2.5 border-t border-slate-100 flex items-center justify-between text-xs">
                  <span
                    className={`font-mono font-semibold ${
                      book.available_copies > 0 ? 'text-emerald-700' : 'text-rose-700'
                    }`}
                  >
                    {book.available_copies} / {book.total_copies} available
                  </span>
                  {isAdmin && (
                    <button
                      type="button"
                      onClick={() => {
                        dbStore.deleteLibraryBook(book.book_id);
                        flashNotice(`Removed "${book.title}" from catalog.`);
                      }}
                      className="p-1 text-slate-400 hover:text-rose-600 cursor-pointer"
                      title="Delete book"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        ) : loans.length === 0 ? (
          <div className="py-10 text-center border border-dashed border-slate-200 rounded-xl space-y-2">
            <Clock className="w-8 h-8 text-slate-400 mx-auto" />
            <p className="text-sm font-semibold text-slate-800">No library loan records found</p>
            <p className="text-xs text-slate-500">
              {isAdmin ? 'Issue a book from the catalog to start tracking circulation.' : 'You have no active or past library book loans.'}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto border border-slate-200 rounded-lg">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold uppercase tracking-wider text-[10px]">
                  <th className="py-2.5 px-3">Book</th>
                  <th className="py-2.5 px-3">Borrower</th>
                  <th className="py-2.5 px-3">Issued / Due</th>
                  <th className="py-2.5 px-3">Status</th>
                  {isAdmin && <th className="py-2.5 px-3 text-right">Return Desk</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loans.map((ln) => (
                  <tr key={ln.loan_id} className="hover:bg-slate-50/70">
                    <td className="py-2.5 px-3">
                      <div className="font-semibold text-slate-900">{ln.book_title}</div>
                      <div className="text-[11px] font-mono text-slate-500">{ln.isbn}</div>
                    </td>
                    <td className="py-2.5 px-3">
                      <div className="font-medium text-slate-800">{ln.borrower_name}</div>
                      <div className="text-[11px] font-mono text-slate-500">{ln.borrower_code}</div>
                    </td>
                    <td className="py-2.5 px-3 font-mono text-[11px] text-slate-700">
                      <div>Out: {ln.issue_date}</div>
                      <div>Due: {ln.due_date}</div>
                    </td>
                    <td className="py-2.5 px-3">
                      <span
                        className={`px-2 py-0.5 rounded-md border text-[10px] font-bold uppercase ${
                          ln.status === 'returned'
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                            : ln.status === 'overdue'
                            ? 'bg-rose-50 text-rose-700 border-rose-200'
                            : 'bg-indigo-50 text-indigo-700 border-indigo-200'
                        }`}
                      >
                        {ln.status}
                      </span>
                    </td>
                    {isAdmin && (
                      <td className="py-2.5 px-3 text-right">
                        {ln.status !== 'returned' ? (
                          <button
                            type="button"
                            onClick={() => {
                              dbStore.returnLibraryBook(ln.loan_id, ln.status === 'overdue' ? 20 : 0);
                              flashNotice(`Checked in "${ln.book_title}" from ${ln.borrower_name}.`);
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-semibold cursor-pointer"
                          >
                            <RotateCcw className="w-3 h-3" />
                            <span>Mark Returned</span>
                          </button>
                        ) : (
                          <span className="text-[11px] font-mono text-slate-400">
                            Returned {ln.return_date}
                          </span>
                        )}
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <QrScannerModal
        isOpen={scannerTarget !== null}
        title={scannerTarget === 'issue' ? 'Scan Book ISBN or Student ID Card' : 'Scan Book ISBN / Catalog Code'}
        placeholder="Enter ISBN, book ID, or admission number..."
        onClose={() => setScannerTarget(null)}
        onDetected={(code) => {
          const clean = code.trim();
          const matchedBook = books.find(
            (b) =>
              b.isbn.toLowerCase() === clean.toLowerCase() ||
              b.book_id.toLowerCase() === clean.toLowerCase()
          );
          const matchedStudent = students.find(
            (s) => s.admission_no.toLowerCase() === clean.toLowerCase()
          );
          if (scannerTarget === 'issue') {
            setShowIssueModal(true);
            if (matchedBook) {
              setIssueBookId(matchedBook.book_id);
              flashNotice(`Matched book "${matchedBook.title}" for issue.`);
            } else if (matchedStudent) {
              setBorrowerType('student');
              setIssueStudentId(String(matchedStudent.student_id));
              flashNotice(`Matched borrower ${matchedStudent.first_name} ${matchedStudent.last_name}.`);
            } else {
              setSearchQuery(clean);
              flashNotice(`Scanned "${clean}" into catalog search.`);
            }
          } else {
            setActiveTab('catalog');
            setSearchQuery(matchedBook ? matchedBook.isbn || matchedBook.title : clean);
          }
        }}
      />
    </div>
  );
};
