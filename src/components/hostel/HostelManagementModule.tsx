import React, { useState, useEffect } from 'react';
import {
  Building2,
  Bed,
  Search,
  Plus,
  Printer,
  UserCheck,
  Phone,
  DoorOpen,
  X,
  LogOut,
  FileSignature,
  ArrowLeft,
} from 'lucide-react';
import { dbStore } from '../../services/dbStore';
import {
  HostelBlock,
  HostelRoom,
  HostelAllocation,
  ExeatPermit,
  Student,
} from '../../types';
import { useAuth } from '../../context/AuthContext';

export const HostelManagementModule: React.FC = () => {
  const { currentUser } = useAuth();
  const [activeSubTab, setActiveSubTab] = useState<'blocks' | 'allocations' | 'rooms' | 'exeat' | 'rollcall'>('blocks');
  const [hostelBlocks, setHostelBlocks] = useState<HostelBlock[]>([]);
  const [hostelRooms, setHostelRooms] = useState<HostelRoom[]>([]);
  const [allocations, setAllocations] = useState<HostelAllocation[]>([]);
  const [exeatPermits, setExeatPermits] = useState<ExeatPermit[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [activeCampusId, setActiveCampusId] = useState<string>('all');

  // Search & Filter State
  const [searchQuery, setSearchQuery] = useState('');
  const [blockFilter, setBlockFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<string>('all');

  // Modals
  const [showAddBlockModal, setShowAddBlockModal] = useState(false);
  const [showAllocateModal, setShowAllocateModal] = useState(false);
  const [showExeatModal, setShowExeatModal] = useState(false);
  const [allocationToPrint, setAllocationToPrint] = useState<HostelAllocation | null>(null);
  const [exeatToPrint, setExeatToPrint] = useState<ExeatPermit | null>(null);
  const [confirmVacateId, setConfirmVacateId] = useState<string | null>(null);

  // Forms
  const [newBlockName, setNewBlockName] = useState('');
  const [newBlockCode, setNewBlockCode] = useState('');
  const [newBlockGender, setNewBlockGender] = useState<HostelBlock['gender']>('Boys');
  const [newBlockCapacity, setNewBlockCapacity] = useState('80');
  const [newBlockRooms, setNewBlockRooms] = useState('20');
  const [newBlockWarden, setNewBlockWarden] = useState('');
  const [newBlockPhone, setNewBlockPhone] = useState('');

  // Allocation Form
  const [allocStudentId, setAllocStudentId] = useState<number | ''>('');
  const [allocBlockId, setAllocBlockId] = useState('');
  const [allocRoomNumber, setAllocRoomNumber] = useState('');
  const [allocBedNumber, setAllocBedNumber] = useState('Bed 1 (Lower)');
  const [allocEmergencyContact, setAllocEmergencyContact] = useState('');
  const [allocNotes] = useState('');

  // Exeat Form
  const [exeatStudentId, setExeatStudentId] = useState<number | ''>('');
  const [exeatReason, setExeatReason] = useState('Medical Consultation / Dental');
  const [exeatDeparture, setExeatDeparture] = useState('');
  const [exeatReturn, setExeatReturn] = useState('');
  const [exeatParentPhone, setExeatParentPhone] = useState('');

  const systemInfo = dbStore.getSystemInfo();
  const schoolName = systemInfo.school_name || 'RYN ACADEMY';

  const syncData = () => {
    setActiveCampusId(dbStore.getActiveCampusId());
    setHostelBlocks(dbStore.getHostelBlocks(dbStore.getActiveCampusId()));
    setHostelRooms(dbStore.getHostelRooms());
    setAllocations(dbStore.getHostelAllocations(dbStore.getActiveCampusId()));
    setExeatPermits(dbStore.getExeatPermits());
    setStudents(dbStore.getStudents());
  };

  useEffect(() => {
    syncData();
    return dbStore.subscribe(syncData);
  }, []);

  const totalCapacity = hostelBlocks.reduce((acc, b) => acc + b.total_capacity, 0);
  const occupiedBeds = allocations.filter((a) => a.status === 'active').length;
  const occupancyRate = totalCapacity > 0 ? Math.round((occupiedBeds / totalCapacity) * 100) : 0;

  const filteredAllocations = allocations.filter((a) => {
    const q = searchQuery.toLowerCase();
    const matchesSearch =
      (a.student_name || '').toLowerCase().includes(q) ||
      (a.admission_no || '').toLowerCase().includes(q) ||
      (a.block_name || '').toLowerCase().includes(q) ||
      (a.room_number || '').toLowerCase().includes(q);
    const matchesBlock = blockFilter === 'all' || a.block_id === blockFilter;
    const matchesStatus = statusFilter === 'all' || a.status === statusFilter;
    return matchesSearch && matchesBlock && matchesStatus;
  });

  const handleCreateBlock = (e: React.FormEvent) => {
    e.preventDefault();
    dbStore.addHostelBlock({
      name: newBlockName,
      code: newBlockCode,
      campus_id: activeCampusId === 'all' ? 'campus_sec' : activeCampusId,
      gender: newBlockGender,
      total_rooms: Number(newBlockRooms),
      total_capacity: Number(newBlockCapacity),
      warden_name: newBlockWarden,
      warden_phone: newBlockPhone,
      status: 'operational',
    });
    setShowAddBlockModal(false);
    setNewBlockName('');
    setNewBlockCode('');
    setNewBlockWarden('');
    setNewBlockPhone('');
    syncData();
  };

  const handleCreateAllocation = (e: React.FormEvent) => {
    e.preventDefault();
    if (!allocStudentId || !allocBlockId || !allocRoomNumber) return;

    const st = students.find((s) => s.student_id === Number(allocStudentId));
    const blk = hostelBlocks.find((b) => b.block_id === allocBlockId);
    if (!st || !blk) return;

    dbStore.allocateBed({
      student_id: st.student_id,
      student_name: `${st.first_name} ${st.last_name}`,
      admission_no: st.admission_no,
      gender: st.gender || 'Male',
      class_name: st.class_name || 'Boarding Form',
      block_id: blk.block_id,
      block_name: blk.name,
      room_number: allocRoomNumber,
      bed_number: allocBedNumber,
      campus_id: blk.campus_id || 'campus_sec',
      allocated_date: new Date().toISOString().split('T')[0],
      status: 'active',
      emergency_contact: allocEmergencyContact || '+260 977 000 000 (Parent)',
      notes: allocNotes,
    });

    setShowAllocateModal(false);
    setAllocStudentId('');
    setAllocRoomNumber('');
    syncData();
  };

  const handleVacateBed = (allocationId: string) => {
    dbStore.vacateBed(allocationId);
    setConfirmVacateId(null);
    syncData();
  };

  const handleCreateExeat = (e: React.FormEvent) => {
    e.preventDefault();
    if (!exeatStudentId) return;

    const st = students.find((s) => s.student_id === Number(exeatStudentId));
    const alloc = allocations.find((a) => a.student_id === Number(exeatStudentId));
    if (!st) return;

    dbStore.issueExeatPermit({
      student_id: st.student_id,
      student_name: `${st.first_name} ${st.last_name}`,
      admission_no: st.admission_no,
      class_name: st.class_name || 'Secondary Stream',
      block_name: alloc?.block_name || 'Main Hall',
      room_number: alloc?.room_number || 'Room 101',
      reason: exeatReason,
      departure_date: exeatDeparture || new Date().toISOString().slice(0, 16).replace('T', ' '),
      return_date: exeatReturn || new Date().toISOString().slice(0, 16).replace('T', ' '),
      status: 'approved',
      approved_by: currentUser?.username ? `Warden @${currentUser.username}` : 'Head of Boarding',
      parent_contact: exeatParentPhone || '+260 977 123 456',
    });

    setShowExeatModal(false);
    setExeatStudentId('');
    syncData();
  };

  const handleUpdateExeat = (exeatId: string, status: ExeatPermit['status']) => {
    dbStore.updateExeatStatus(exeatId, status);
    syncData();
  };

  return (
    <div className="space-y-6">
      {/* Top Banner */}
      <div className="bg-gradient-to-r from-blue-950 via-indigo-950 to-slate-900 text-white rounded-2xl p-6 sm:p-8 shadow-xl relative overflow-hidden border border-blue-800/40">
        <div className="absolute right-0 top-0 w-80 h-80 bg-blue-500/10 rounded-full blur-3xl pointer-events-none" />
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6 relative z-10">
          <div className="space-y-2">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-blue-300">
              <Building2 className="w-4 h-4 text-blue-400" />
              <span>Boarding &amp; Residential Life</span>
              <span className="px-2 py-0.5 bg-blue-500/20 text-blue-200 border border-blue-400/30 rounded-full text-[10px]">
                HOSTEL &amp; DORMITORIES
              </span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
              Hostel Blocks &amp; Boarder Accommodations
            </h2>
            <p className="text-xs sm:text-sm text-blue-100/80 max-w-2xl leading-relaxed">
              Supervise student boarding houses, manage room and bed assignments, execute evening roll calls, issue verified exeat permits, and generate official boarding residence passes.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              onClick={() => setShowAllocateModal(true)}
              className="px-4 py-2.5 bg-blue-500 hover:bg-blue-400 text-slate-950 rounded-xl font-bold text-xs flex items-center gap-2 transition shadow-md cursor-pointer"
            >
              <Bed className="w-4 h-4" />
              <span>Allocate Learner to Bed</span>
            </button>
            <button
              onClick={() => setShowExeatModal(true)}
              className="px-3.5 py-2.5 bg-white/10 hover:bg-white/20 text-white border border-white/20 rounded-xl font-semibold text-xs flex items-center gap-2 transition cursor-pointer"
            >
              <FileSignature className="w-4 h-4 text-cyan-300" />
              <span>Issue Exeat Leave</span>
            </button>
            <button
              onClick={() => setShowAddBlockModal(true)}
              className="px-3 py-2.5 bg-white/10 hover:bg-white/20 text-white border border-white/20 rounded-xl font-semibold text-xs flex items-center gap-1.5 transition cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>New Block</span>
            </button>
          </div>
        </div>

        {/* Boarding Metrics Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-6 pt-6 border-t border-blue-700/40 text-xs">
          <div className="bg-black/20 rounded-xl p-3 border border-white/10">
            <span className="text-[11px] text-blue-200/80 block">Hostel Blocks</span>
            <span className="text-xl font-bold text-white font-mono">{hostelBlocks.length}</span>
          </div>
          <div className="bg-black/20 rounded-xl p-3 border border-white/10">
            <span className="text-[11px] text-blue-200/80 block">Total Boarding Beds</span>
            <span className="text-xl font-bold text-blue-300 font-mono">{totalCapacity}</span>
          </div>
          <div className="bg-black/20 rounded-xl p-3 border border-white/10">
            <span className="text-[11px] text-blue-200/80 block">Occupied Beds</span>
            <span className="text-xl font-bold text-emerald-300 font-mono">
              {occupiedBeds} ({occupancyRate}%)
            </span>
          </div>
          <div className="bg-black/20 rounded-xl p-3 border border-white/10">
            <span className="text-[11px] text-blue-200/80 block">Active Exeat Passes</span>
            <span className="text-xl font-bold text-amber-300 font-mono">
              {exeatPermits.filter((e) => e.status === 'approved' || e.status === 'departed').length}
            </span>
          </div>
        </div>
      </div>

      {/* Sub-Tabs */}
      <div className="flex items-center gap-1.5 p-1 bg-slate-100 rounded-xl border border-slate-200 overflow-x-auto text-xs font-semibold">
        <button
          onClick={() => setActiveSubTab('blocks')}
          className={`flex items-center gap-2 px-4 py-2 rounded-lg transition cursor-pointer ${
            activeSubTab === 'blocks'
              ? 'bg-white text-slate-900 shadow-sm font-bold'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <Building2 className="w-4 h-4 text-blue-600" />
          <span>Hostel Blocks &amp; Halls ({hostelBlocks.length})</span>
        </button>

        <button
          onClick={() => setActiveSubTab('allocations')}
          className={`flex items-center gap-2 px-4 py-2 rounded-lg transition cursor-pointer ${
            activeSubTab === 'allocations'
              ? 'bg-white text-slate-900 shadow-sm font-bold'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <Bed className="w-4 h-4 text-indigo-600" />
          <span>Bed &amp; Room Allocations ({allocations.length})</span>
        </button>

        <button
          onClick={() => setActiveSubTab('rooms')}
          className={`flex items-center gap-2 px-4 py-2 rounded-lg transition cursor-pointer ${
            activeSubTab === 'rooms'
              ? 'bg-white text-slate-900 shadow-sm font-bold'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <DoorOpen className="w-4 h-4 text-emerald-600" />
          <span>Dormitory Rooms &amp; Layouts</span>
        </button>

        <button
          onClick={() => setActiveSubTab('exeat')}
          className={`flex items-center gap-2 px-4 py-2 rounded-lg transition cursor-pointer ${
            activeSubTab === 'exeat'
              ? 'bg-white text-slate-900 shadow-sm font-bold'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <FileSignature className="w-4 h-4 text-cyan-600" />
          <span>Exeat &amp; Gate Passes ({exeatPermits.length})</span>
        </button>
      </div>

      {/* SUB-TAB 1: HOSTEL BLOCKS & HALLS */}
      {activeSubTab === 'blocks' && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {hostelBlocks.map((block) => {
            const blockAllocs = allocations.filter((a) => a.block_id === block.block_id && a.status === 'active');
            const rate = Math.round((blockAllocs.length / block.total_capacity) * 100);
            return (
              <div
                key={block.block_id}
                className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-4 hover:border-blue-400 transition"
              >
                <div className="flex items-start justify-between">
                  <div>
                    <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-blue-50 text-blue-700 border border-blue-200">
                      {block.code}
                    </span>
                    <h3 className="font-bold text-slate-900 text-sm mt-1.5">{block.name}</h3>
                    <span className="text-[11px] text-slate-500 font-medium">Designation: {block.gender}</span>
                  </div>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-emerald-50 text-emerald-800 border border-emerald-200">
                    {block.status}
                  </span>
                </div>

                <div className="space-y-1 text-xs">
                  <div className="flex justify-between text-slate-600">
                    <span>Occupancy Rate</span>
                    <span className="font-bold text-slate-800">
                      {blockAllocs.length} / {block.total_capacity} Beds ({rate}%)
                    </span>
                  </div>
                  <div className="w-full bg-slate-100 rounded-full h-2 overflow-hidden">
                    <div
                      className={`h-full rounded-full ${
                        rate > 90 ? 'bg-rose-500' : rate > 75 ? 'bg-amber-500' : 'bg-blue-600'
                      }`}
                      style={{ width: `${Math.min(100, rate)}%` }}
                    />
                  </div>
                </div>

                <div className="p-3 bg-slate-50 rounded-xl border border-slate-100 text-xs space-y-1 text-slate-600">
                  <div className="flex items-center gap-2">
                    <UserCheck className="w-3.5 h-3.5 text-slate-400" />
                    <span>Warden: <strong className="text-slate-800">{block.warden_name}</strong></span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Phone className="w-3.5 h-3.5 text-slate-400" />
                    <span className="font-mono">{block.warden_phone}</span>
                  </div>
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-xs">
                  <span className="text-slate-400 font-medium">{block.total_rooms} Rooms configured</span>
                  <button
                    onClick={() => {
                      setBlockFilter(block.block_id);
                      setActiveSubTab('allocations');
                    }}
                    className="text-blue-600 hover:text-blue-800 font-bold cursor-pointer"
                  >
                    View Residents &rarr;
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* SUB-TAB 2: BED ALLOCATIONS DIRECTORY */}
      {activeSubTab === 'allocations' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-5 shadow-xs">
          <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search allocations by learner name, admission no, block, or room..."
                className="w-full pl-9 pr-3 py-2 text-xs border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
              />
            </div>

            <div className="flex items-center gap-2 text-xs">
              <select
                value={blockFilter}
                onChange={(e) => setBlockFilter(e.target.value)}
                className="px-3 py-2 border border-slate-200 rounded-xl text-slate-700 bg-white"
              >
                <option value="all">All Halls / Blocks</option>
                {hostelBlocks.map((b) => (
                  <option key={b.block_id} value={b.block_id}>
                    {b.name}
                  </option>
                ))}
              </select>

              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="px-3 py-2 border border-slate-200 rounded-xl text-slate-700 bg-white"
              >
                <option value="all">All Statuses</option>
                <option value="active">Active Residents</option>
                <option value="checked_out">Checked Out</option>
                <option value="exeat_leave">On Exeat Leave</option>
              </select>
            </div>
          </div>

          <div className="overflow-x-auto border border-slate-200 rounded-xl">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-700 font-bold uppercase tracking-wider text-[11px]">
                  <th className="py-3 px-3.5">Pupil Details</th>
                  <th className="py-3 px-3.5">Hostel Hall</th>
                  <th className="py-3 px-3.5">Room &amp; Bed</th>
                  <th className="py-3 px-3.5">Allocation Date</th>
                  <th className="py-3 px-3.5">Emergency Contact</th>
                  <th className="py-3 px-3.5">Status</th>
                  <th className="py-3 px-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredAllocations.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-8 text-center text-slate-400">
                      No hostel allocations found.
                    </td>
                  </tr>
                ) : (
                  filteredAllocations.map((alloc) => (
                    <tr key={alloc.allocation_id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3 px-3.5">
                        <div className="font-bold text-slate-900">{alloc.student_name}</div>
                        <div className="text-[11px] text-slate-500 font-mono">
                          {alloc.admission_no} · {alloc.class_name}
                        </div>
                      </td>
                      <td className="py-3 px-3.5 font-medium text-slate-800">
                        {alloc.block_name}
                      </td>
                      <td className="py-3 px-3.5">
                        <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded font-mono font-bold bg-blue-50 text-blue-900 border border-blue-200 text-[11px]">
                          <Bed className="w-3.5 h-3.5 text-blue-600" />
                          {alloc.room_number} · {alloc.bed_number}
                        </span>
                      </td>
                      <td className="py-3 px-3.5 font-mono text-slate-600">{alloc.allocated_date}</td>
                      <td className="py-3 px-3.5 text-slate-600">{alloc.emergency_contact}</td>
                      <td className="py-3 px-3.5">
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase border ${
                            alloc.status === 'active'
                              ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                              : 'bg-slate-100 text-slate-700 border-slate-200'
                          }`}
                        >
                          {alloc.status}
                        </span>
                      </td>
                      <td className="py-3 px-3.5 text-right">
                        <div className="inline-flex items-center gap-1 justify-end">
                          {confirmVacateId === alloc.allocation_id ? (
                            <div className="inline-flex items-center gap-1 bg-rose-50 border border-rose-200 px-2 py-1 rounded-lg">
                              <span className="text-[10px] font-semibold text-rose-800">Vacate?</span>
                              <button
                                type="button"
                                onClick={() => handleVacateBed(alloc.allocation_id)}
                                className="px-1.5 py-0.5 bg-rose-600 text-white rounded text-[10px] font-bold cursor-pointer"
                              >
                                Yes
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmVacateId(null)}
                                className="px-1.5 py-0.5 bg-white border border-slate-200 text-slate-600 rounded text-[10px] cursor-pointer"
                              >
                                No
                              </button>
                            </div>
                          ) : (
                            <>
                              <button
                                onClick={() => setAllocationToPrint(alloc)}
                                className="p-1.5 text-slate-600 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition cursor-pointer"
                                title="Print Boarding Allocation Slip"
                              >
                                <Printer className="w-4 h-4" />
                              </button>
                              <button
                                onClick={() => setConfirmVacateId(alloc.allocation_id)}
                                className="p-1.5 text-slate-600 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition cursor-pointer"
                                title="Check Out / Vacate Bed"
                              >
                                <LogOut className="w-4 h-4" />
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* SUB-TAB 3: DORMITORY ROOMS & BED LAYOUT */}
      {activeSubTab === 'rooms' && (
        <div className="space-y-6">
          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-4">
            <h3 className="font-bold text-slate-900 text-base">Hostel Dormitory Bed Matrices</h3>
            <p className="text-xs text-slate-500">Live occupancy visualization of four-bed dorms with resident assignments</p>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 pt-2">
              {hostelRooms.map((room) => (
                <div
                  key={room.room_id}
                  className="bg-slate-50 rounded-2xl border border-slate-200 p-5 space-y-4"
                >
                  <div className="flex items-center justify-between border-b border-slate-200 pb-3">
                    <div>
                      <h4 className="font-bold text-slate-900 text-sm flex items-center gap-2">
                        <DoorOpen className="w-4 h-4 text-blue-600" />
                        <span>{room.room_number}</span>
                      </h4>
                      <span className="text-[10px] text-slate-400 font-medium">{room.floor}</span>
                    </div>
                    <span className="px-2 py-0.5 rounded font-mono font-bold text-[10px] bg-white border border-slate-200 text-slate-700">
                      {room.beds.filter((b) => b.status === 'occupied').length} / {room.capacity} Occupied
                    </span>
                  </div>

                  {/* Bed Strip */}
                  <div className="grid grid-cols-2 gap-2 text-xs">
                    {room.beds.map((bed, idx) => (
                      <div
                        key={idx}
                        className={`p-2.5 rounded-xl border transition ${
                          bed.status === 'occupied'
                            ? 'bg-blue-50/70 border-blue-200 text-blue-900'
                            : 'bg-white border-slate-200 text-slate-500'
                        }`}
                      >
                        <div className="flex items-center justify-between mb-1">
                          <span className="font-bold text-[10px] uppercase font-mono">{bed.bed_number}</span>
                          <span
                            className={`w-2 h-2 rounded-full ${
                              bed.status === 'occupied' ? 'bg-blue-600' : 'bg-slate-300'
                            }`}
                          />
                        </div>
                        {bed.status === 'occupied' ? (
                          <div className="space-y-0.5">
                            <div className="font-bold text-[11px] truncate text-slate-900">
                              {bed.student_name}
                            </div>
                            <div className="text-[10px] font-mono text-slate-500 truncate">
                              {bed.admission_no}
                            </div>
                          </div>
                        ) : (
                          <div className="text-[11px] text-slate-400 italic">Vacant Bed</div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* SUB-TAB 4: EXEAT & GATE PASSES */}
      {activeSubTab === 'exeat' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4 shadow-xs">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-base font-bold text-slate-900">Boarding Exeat &amp; Gate Leave Permits</h3>
              <p className="text-xs text-slate-500">Official authorized departures for medical, family, and weekend leave</p>
            </div>
            <button
              onClick={() => setShowExeatModal(true)}
              className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-bold text-xs flex items-center gap-2 cursor-pointer transition"
            >
              <Plus className="w-4 h-4" />
              <span>Issue Leave Permit</span>
            </button>
          </div>

          <div className="overflow-x-auto border border-slate-200 rounded-xl">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-700 font-bold uppercase tracking-wider text-[11px]">
                  <th className="py-3 px-3.5">Exeat Ref</th>
                  <th className="py-3 px-3.5">Pupil Details</th>
                  <th className="py-3 px-3.5">Reason for Leave</th>
                  <th className="py-3 px-3.5">Departure &rarr; Expected Return</th>
                  <th className="py-3 px-3.5">Approved By</th>
                  <th className="py-3 px-3.5">Status</th>
                  <th className="py-3 px-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {exeatPermits.map((e) => (
                  <tr key={e.exeat_id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3 px-3.5 font-mono font-bold text-slate-800">{e.exeat_id}</td>
                    <td className="py-3 px-3.5">
                      <div className="font-bold text-slate-900">{e.student_name}</div>
                      <div className="text-[11px] text-slate-500 font-mono">
                        {e.admission_no} · {e.block_name}
                      </div>
                    </td>
                    <td className="py-3 px-3.5 text-slate-700 max-w-xs">{e.reason}</td>
                    <td className="py-3 px-3.5 font-mono text-slate-600">
                      <div>Dep: {e.departure_date}</div>
                      <div className="text-slate-400">Ret: {e.return_date}</div>
                    </td>
                    <td className="py-3 px-3.5 text-slate-600 font-medium">{e.approved_by}</td>
                    <td className="py-3 px-3.5">
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase border ${
                          e.status === 'approved'
                            ? 'bg-amber-50 text-amber-800 border-amber-200'
                            : e.status === 'returned'
                            ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                            : 'bg-blue-50 text-blue-800 border-blue-200'
                        }`}
                      >
                        {e.status}
                      </span>
                    </td>
                    <td className="py-3 px-3.5 text-right">
                      <div className="inline-flex items-center gap-1.5 justify-end">
                        <button
                          onClick={() => setExeatToPrint(e)}
                          className="p-1.5 text-slate-600 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition"
                          title="Print Gate Pass"
                        >
                          <Printer className="w-4 h-4" />
                        </button>
                        {e.status !== 'returned' && (
                          <button
                            onClick={() => handleUpdateExeat(e.exeat_id, 'returned')}
                            className="px-2 py-1 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 rounded-lg text-[10px] font-bold cursor-pointer transition"
                          >
                            Mark Returned
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ALLOCATION SLIP PRINT MODAL */}
      {allocationToPrint && (
        <div
          onClick={(e) => {
            if (e.target === e.currentTarget) setAllocationToPrint(null);
          }}
          className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-slate-900/60 backdrop-blur-xs"
        >
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-lg max-h-[92vh] flex flex-col overflow-hidden animate-in fade-in zoom-in-95">
            <div className="shrink-0 flex items-center justify-between px-4 sm:px-5 py-3.5 bg-slate-900 text-white gap-2">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setAllocationToPrint(null)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold rounded-lg transition-colors cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Back / Exit</span>
                </button>
                <span className="font-bold text-xs flex items-center gap-1.5">
                  <Printer className="w-4 h-4 text-blue-400" />
                  <span>Boarding Certificate Preview</span>
                </span>
              </div>
              <button
                type="button"
                onClick={() => setAllocationToPrint(null)}
                className="text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-4">
              <div
                id="printable-hostel-slip"
                className="bg-white p-6 border-2 border-slate-300 rounded-2xl space-y-4 text-slate-900 text-xs"
              >
                <div className="text-center border-b border-slate-300 pb-3">
                  <div className="font-extrabold uppercase text-xs tracking-wider text-slate-900">
                    {(allocationToPrint ? dbStore.getSchoolInfoForStudent(allocationToPrint.student_id).school_name : null) || schoolName}
                  </div>
                  <h4 className="font-bold text-sm text-blue-900 mt-1">OFFICIAL BOARDING ALLOCATION SLIP</h4>
                  <div className="text-[10px] text-slate-500 font-serif">Academic Year 2026 · Boarding Registry</div>
                </div>

                <div className="grid grid-cols-2 gap-3 py-2 text-xs">
                  <div>
                    <span className="text-slate-500 block text-[10px] font-semibold">STUDENT NAME</span>
                    <strong className="text-slate-900 text-sm">{allocationToPrint.student_name}</strong>
                  </div>
                  <div>
                    <span className="text-slate-500 block text-[10px] font-semibold">ADMISSION NO</span>
                    <strong className="font-mono text-slate-900">{allocationToPrint.admission_no}</strong>
                  </div>
                  <div>
                    <span className="text-slate-500 block text-[10px] font-semibold">HOSTEL HALL</span>
                    <span className="font-bold text-blue-900">{allocationToPrint.block_name}</span>
                  </div>
                  <div>
                    <span className="text-slate-500 block text-[10px] font-semibold">ROOM &amp; BED NUMBER</span>
                    <span className="font-mono font-bold text-indigo-900">
                      {allocationToPrint.room_number} ({allocationToPrint.bed_number})
                    </span>
                  </div>
                </div>

                <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 text-[11px] text-slate-600 space-y-1">
                  <strong>Hostel Regulations:</strong>
                  <p>1. Lights out is strictly 21:30 hrs. 2. No visitors allowed without matron's authorization. 3. Care must be taken of school bed and mattress.</p>
                </div>

                <div className="pt-4 border-t border-slate-300 flex justify-between items-end text-[10px] text-slate-500">
                  <div>
                    <div>Date Issued: {allocationToPrint.allocated_date}</div>
                    <div className="font-mono">Ref: {allocationToPrint.allocation_id}</div>
                  </div>
                  <div className="text-right">
                    <div className="w-28 border-b border-slate-400 mb-1" />
                    <div>Senior Boarding Master / Matron</div>
                  </div>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setAllocationToPrint(null)}
                  className="px-4 py-2 border border-slate-200 rounded-xl text-xs font-semibold text-slate-700 cursor-pointer"
                >
                  Close
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold transition flex items-center gap-2 cursor-pointer shadow-xs"
                >
                  <Printer className="w-4 h-4" />
                  <span>Print Allocation Certificate</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* EXEAT GATE PASS PRINT MODAL */}
      {exeatToPrint && (
        <div
          onClick={(e) => {
            if (e.target === e.currentTarget) setExeatToPrint(null);
          }}
          className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-slate-900/60 backdrop-blur-xs"
        >
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-md max-h-[92vh] flex flex-col overflow-hidden animate-in fade-in zoom-in-95">
            <div className="shrink-0 flex items-center justify-between px-4 sm:px-5 py-3.5 bg-slate-900 text-white gap-2">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setExeatToPrint(null)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold rounded-lg transition-colors cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Back / Exit</span>
                </button>
                <span className="font-bold text-xs flex items-center gap-1.5">
                  <Printer className="w-4 h-4 text-cyan-400" />
                  <span>Gate Pass Preview</span>
                </span>
              </div>
              <button
                type="button"
                onClick={() => setExeatToPrint(null)}
                className="text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-4">
              <div className="bg-white p-5 border-2 border-dashed border-slate-300 rounded-2xl space-y-3 text-slate-900 text-xs">
                <div className="text-center border-b border-slate-300 pb-2">
                  <div className="font-extrabold uppercase text-[10px] text-slate-900">
                    {(exeatToPrint ? dbStore.getSchoolInfoForStudent(exeatToPrint.student_id).school_name : null) || schoolName}
                  </div>
                  <h4 className="font-bold text-sm text-cyan-900 mt-0.5">CAMPUS SECURITY GATE PASS (EXEAT)</h4>
                  <div className="text-[9px] text-slate-500 font-mono">PASS REF: {exeatToPrint.exeat_id}</div>
                </div>

                <div className="space-y-1.5 text-xs">
                  <div>Pupil: <strong className="text-slate-900">{exeatToPrint.student_name}</strong> ({exeatToPrint.admission_no})</div>
                  <div>Hostel: <strong>{exeatToPrint.block_name}</strong> · {exeatToPrint.room_number}</div>
                  <div>Reason: <span className="text-slate-700">{exeatToPrint.reason}</span></div>
                  <div className="p-2 bg-slate-50 rounded border border-slate-200 font-mono text-[11px]">
                    <div>Departure: {exeatToPrint.departure_date}</div>
                    <div>Return By: {exeatToPrint.return_date}</div>
                  </div>
                  <div>Authorized by: <strong>{exeatToPrint.approved_by}</strong></div>
                  <div>Parent Phone: <span className="font-mono">{exeatToPrint.parent_contact}</span></div>
                </div>

                <div className="pt-3 border-t border-slate-300 flex justify-between items-center text-[9px] text-slate-500">
                  <span>To be signed by Campus Gate Security at exit and re-entry</span>
                  <div className="w-20 border-b border-slate-400" />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setExeatToPrint(null)}
                  className="px-4 py-2 border border-slate-200 rounded-xl text-xs font-semibold text-slate-700 cursor-pointer"
                >
                  Close
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="px-5 py-2 bg-cyan-600 hover:bg-cyan-700 text-white rounded-xl text-xs font-bold transition flex items-center gap-2 cursor-pointer shadow-xs"
                >
                  <Printer className="w-4 h-4" />
                  <span>Print Gate Pass</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ALLOCATE BED MODAL */}
      {showAllocateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-lg max-h-[92vh] overflow-y-auto animate-in fade-in zoom-in-95">
            <div className="flex items-center justify-between px-6 py-4 bg-slate-900 text-white sticky top-0 z-10">
              <div className="flex items-center gap-2">
                <Bed className="w-5 h-5 text-blue-400" />
                <h3 className="font-bold text-sm">Allocate Student to Hostel Bed</h3>
              </div>
              <button
                onClick={() => setShowAllocateModal(false)}
                className="text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateAllocation} className="p-6 space-y-4 text-xs">
              <div>
                <label className="block text-slate-700 font-bold mb-1.5">Select Student *</label>
                <select
                  required
                  value={allocStudentId}
                  onChange={(e) => setAllocStudentId(Number(e.target.value))}
                  className="w-full px-3 py-2.5 border border-slate-300 rounded-xl text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="">-- Choose Learner --</option>
                  {students.map((st) => (
                    <option key={st.student_id} value={st.student_id}>
                      {st.first_name} {st.last_name} ({st.admission_no}) - {st.class_name || 'Class'}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-slate-700 font-bold mb-1.5">Hostel Block / Hall *</label>
                <select
                  required
                  value={allocBlockId}
                  onChange={(e) => setAllocBlockId(e.target.value)}
                  className="w-full px-3 py-2.5 border border-slate-300 rounded-xl text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="">-- Choose Hostel Block --</option>
                  {hostelBlocks.map((b) => (
                    <option key={b.block_id} value={b.block_id}>
                      {b.name} ({b.gender})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-700 font-bold mb-1.5">Room Number *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Room 101, Dorm B2"
                    value={allocRoomNumber}
                    onChange={(e) => setAllocRoomNumber(e.target.value)}
                    className="w-full px-3 py-2.5 border border-slate-300 rounded-xl text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-slate-700 font-bold mb-1.5">Bed Number *</label>
                  <select
                    value={allocBedNumber}
                    onChange={(e) => setAllocBedNumber(e.target.value)}
                    className="w-full px-3 py-2.5 border border-slate-300 rounded-xl text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="Bed 1 (Lower)">Bed 1 (Lower Bunk)</option>
                    <option value="Bed 2 (Upper)">Bed 2 (Upper Bunk)</option>
                    <option value="Bed 3 (Lower)">Bed 3 (Lower Bunk)</option>
                    <option value="Bed 4 (Upper)">Bed 4 (Upper Bunk)</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-slate-700 font-bold mb-1.5">Emergency Parent Contact</label>
                <input
                  type="text"
                  placeholder="+260 977 123 456 (Guardian Name)"
                  value={allocEmergencyContact}
                  onChange={(e) => setAllocEmergencyContact(e.target.value)}
                  className="w-full px-3 py-2.5 border border-slate-300 rounded-xl text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div className="flex justify-end gap-2 pt-4 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setShowAllocateModal(false)}
                  className="px-4 py-2 border border-slate-200 rounded-xl text-slate-700 font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-xl transition shadow-xs cursor-pointer"
                >
                  Confirm Bed Allocation
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ISSUE EXEAT MODAL */}
      {showExeatModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-lg max-h-[92vh] overflow-y-auto animate-in fade-in zoom-in-95">
            <div className="flex items-center justify-between px-6 py-4 bg-slate-900 text-white sticky top-0 z-10">
              <div className="flex items-center gap-2">
                <FileSignature className="w-5 h-5 text-cyan-400" />
                <h3 className="font-bold text-sm">Issue Boarder Exeat / Gate Leave Pass</h3>
              </div>
              <button
                onClick={() => setShowExeatModal(false)}
                className="text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateExeat} className="p-6 space-y-4 text-xs">
              <div>
                <label className="block text-slate-700 font-bold mb-1.5">Select Resident Learner *</label>
                <select
                  required
                  value={exeatStudentId}
                  onChange={(e) => setExeatStudentId(Number(e.target.value))}
                  className="w-full px-3 py-2.5 border border-slate-300 rounded-xl text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="">-- Choose Boarder --</option>
                  {students.map((st) => (
                    <option key={st.student_id} value={st.student_id}>
                      {st.first_name} {st.last_name} ({st.admission_no})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-slate-700 font-bold mb-1.5">Reason for Departure *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Medical clinic, Weekend family event, Bereavement"
                  value={exeatReason}
                  onChange={(e) => setExeatReason(e.target.value)}
                  className="w-full px-3 py-2.5 border border-slate-300 rounded-xl text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-700 font-bold mb-1.5">Departure Date &amp; Time *</label>
                  <input
                    type="datetime-local"
                    required
                    value={exeatDeparture}
                    onChange={(e) => setExeatDeparture(e.target.value)}
                    className="w-full px-3 py-2.5 border border-slate-300 rounded-xl text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-slate-700 font-bold mb-1.5">Expected Return *</label>
                  <input
                    type="datetime-local"
                    required
                    value={exeatReturn}
                    onChange={(e) => setExeatReturn(e.target.value)}
                    className="w-full px-3 py-2.5 border border-slate-300 rounded-xl text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-slate-700 font-bold mb-1.5">Guardian Contact Phone</label>
                <input
                  type="text"
                  placeholder="+260 977 123 456"
                  value={exeatParentPhone}
                  onChange={(e) => setExeatParentPhone(e.target.value)}
                  className="w-full px-3 py-2.5 border border-slate-300 rounded-xl text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div className="flex justify-end gap-2 pt-4 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setShowExeatModal(false)}
                  className="px-4 py-2 border border-slate-200 rounded-xl text-slate-700 font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 bg-cyan-600 hover:bg-cyan-700 text-white font-bold rounded-xl transition shadow-xs cursor-pointer"
                >
                  Authorize Leave Pass
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* NEW BLOCK MODAL */}
      {showAddBlockModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-lg max-h-[92vh] overflow-y-auto animate-in fade-in zoom-in-95">
            <div className="flex items-center justify-between px-6 py-4 bg-slate-900 text-white sticky top-0 z-10">
              <div className="flex items-center gap-2">
                <Building2 className="w-5 h-5 text-blue-400" />
                <h3 className="font-bold text-sm">Add New Boarding Block / Hall</h3>
              </div>
              <button
                onClick={() => setShowAddBlockModal(false)}
                className="text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateBlock} className="p-6 space-y-4 text-xs">
              <div>
                <label className="block text-slate-700 font-bold mb-1.5">Block / Hall Name *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Kenneth Kaunda Boarding Wing"
                  value={newBlockName}
                  onChange={(e) => setNewBlockName(e.target.value)}
                  className="w-full px-3 py-2.5 border border-slate-300 rounded-xl text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-700 font-bold mb-1.5">Block Code *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. KK-B"
                    value={newBlockCode}
                    onChange={(e) => setNewBlockCode(e.target.value)}
                    className="w-full px-3 py-2.5 border border-slate-300 rounded-xl text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-slate-700 font-bold mb-1.5">Designation Gender *</label>
                  <select
                    value={newBlockGender}
                    onChange={(e) => setNewBlockGender(e.target.value as any)}
                    className="w-full px-3 py-2.5 border border-slate-300 rounded-xl text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="Boys">Senior Boys</option>
                    <option value="Girls">Senior Girls</option>
                    <option value="Junior Boys">Junior Boys</option>
                    <option value="Junior Girls">Junior Girls</option>
                    <option value="Mixed">Mixed</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-700 font-bold mb-1.5">Total Rooms</label>
                  <input
                    type="number"
                    value={newBlockRooms}
                    onChange={(e) => setNewBlockRooms(e.target.value)}
                    className="w-full px-3 py-2.5 border border-slate-300 rounded-xl text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-slate-700 font-bold mb-1.5">Total Bed Capacity</label>
                  <input
                    type="number"
                    value={newBlockCapacity}
                    onChange={(e) => setNewBlockCapacity(e.target.value)}
                    className="w-full px-3 py-2.5 border border-slate-300 rounded-xl text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-700 font-bold mb-1.5">Warden / Matron In Charge</label>
                  <input
                    type="text"
                    placeholder="e.g. Mrs. Mwale"
                    value={newBlockWarden}
                    onChange={(e) => setNewBlockWarden(e.target.value)}
                    className="w-full px-3 py-2.5 border border-slate-300 rounded-xl text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-slate-700 font-bold mb-1.5">Warden Contact Phone</label>
                  <input
                    type="text"
                    placeholder="+260 977 000 000"
                    value={newBlockPhone}
                    onChange={(e) => setNewBlockPhone(e.target.value)}
                    className="w-full px-3 py-2.5 border border-slate-300 rounded-xl text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-4 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setShowAddBlockModal(false)}
                  className="px-4 py-2 border border-slate-200 rounded-xl text-slate-700 font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-xl transition shadow-xs cursor-pointer"
                >
                  Create Hostel Block
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
