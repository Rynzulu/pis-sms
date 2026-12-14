import React, { useState, useEffect } from 'react';
import {
  Bus,
  MapPin,
  Users,
  Plus,
  Trash2,
  Edit2,
  CheckCircle,
  AlertCircle,
  Clock,
  Phone,
  Printer,
  Search,
  Sliders,
  Navigation,
  CheckCircle2,
  X,
  Radio,
  LocateFixed,
  ExternalLink,
} from 'lucide-react';
import { dbStore } from '../../services/dbStore';
import { apiClient } from '../../services/apiClient';
import {
  TransportVehicle,
  TransportRoute,
  StudentTransportAssignment,
  Student,
  TransportStop,
  TransportGpsPing,
} from '../../types';

export const TransportManagementModule: React.FC = () => {
  const [subTab, setSubTab] = useState<'roster' | 'vehicles' | 'routes' | 'manifest' | 'gps_live'>('roster');

  // Data state
  const [vehicles, setVehicles] = useState<TransportVehicle[]>([]);
  const [routes, setRoutes] = useState<TransportRoute[]>([]);
  const [assignments, setAssignments] = useState<
    (StudentTransportAssignment & {
      student_name?: string;
      admission_no?: string;
      class_name?: string;
      route_name?: string;
      vehicle_plate?: string;
    })[]
  >([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [gpsPings, setGpsPings] = useState<TransportGpsPing[]>([]);

  // Live GPS Check-In Form State
  const [gpsVehicleId, setGpsVehicleId] = useState('');
  const [gpsLat, setGpsLat] = useState('-15.4167');
  const [gpsLng, setGpsLng] = useState('28.2833');
  const [gpsSpeed, setGpsSpeed] = useState('42');
  const [gpsStatus, setGpsStatus] = useState<TransportGpsPing['status']>('En Route');
  const [gpsNote, setGpsNote] = useState('');
  const [gpsBusy, setGpsBusy] = useState(false);

  // Search & Filter state
  const [searchQuery, setSearchQuery] = useState('');
  const [routeFilter, setRouteFilter] = useState('all');
  const [shiftFilter, setShiftFilter] = useState('all');

  // Modals state
  const [showAssignModal, setShowAssignModal] = useState(false);
  const [showVehicleModal, setShowVehicleModal] = useState(false);
  const [showRouteModal, setShowRouteModal] = useState(false);
  const [editingVehicle, setEditingVehicle] = useState<TransportVehicle | null>(null);
  const [editingRoute, setEditingRoute] = useState<TransportRoute | null>(null);

  // Form state: Student assignment
  const [editingAssignment, setEditingAssignment] = useState<StudentTransportAssignment | null>(null);
  const [assignStudentId, setAssignStudentId] = useState<number>(1);
  const [assignRouteId, setAssignRouteId] = useState<string>('');
  const [assignStopName, setAssignStopName] = useState<string>('');
  const [assignPickupPoint, setAssignPickupPoint] = useState<string>('');
  const [assignPickupTime, setAssignPickupTime] = useState<string>('06:45 AM');
  const [assignDropoffTime, setAssignDropoffTime] = useState<string>('16:15 PM');
  const [assignShift, setAssignShift] = useState<'both' | 'morning_only' | 'afternoon_only'>('both');
  const [assignEmergency, setAssignEmergency] = useState<string>('');
  const [assignNotes, setAssignNotes] = useState<string>('');
  const [assignPaid, setAssignPaid] = useState<boolean>(true);

  // Form state: Vehicle
  const [vehPlate, setVehPlate] = useState('');
  const [vehModel, setVehModel] = useState('');
  const [vehDriver, setVehDriver] = useState('');
  const [vehPhone, setVehPhone] = useState('');
  const [vehCapacity, setVehCapacity] = useState(30);
  const [vehRouteId, setVehRouteId] = useState('');
  const [vehStatus, setVehStatus] = useState<'active' | 'maintenance' | 'idle'>('active');
  const [vehNotes, setVehNotes] = useState('');

  // Form state: Route
  const [routeName, setRouteName] = useState('');
  const [routeStart, setRouteStart] = useState('');
  const [routeEnd, setRouteEnd] = useState('Main School Campus');
  const [routeFee, setRouteFee] = useState(180);
  const [routeStops, setRouteStops] = useState<TransportStop[]>([
    { stop_id: 's_1', name: 'Starting Stage', pickup_time: '06:45 AM', dropoff_time: '16:15 PM' },
    { stop_id: 's_2', name: 'Midtown Junction', pickup_time: '07:05 AM', dropoff_time: '15:55 PM' },
    { stop_id: 's_3', name: 'School Campus Gate', pickup_time: '07:25 AM', dropoff_time: '15:30 PM' },
  ]);

  const [notification, setNotification] = useState<string | null>(null);
  const [pendingDeleteKey, setPendingDeleteKey] = useState<string | null>(null);

  const refreshData = () => {
    const vList = dbStore.getVehicles();
    setVehicles(vList);
    setRoutes(dbStore.getRoutes());
    setAssignments(dbStore.getTransportAssignments());
    setStudents(dbStore.getStudents());
    setGpsPings(dbStore.getTransportGpsPings());
    setGpsVehicleId((prev) => prev || vList[0]?.vehicle_id || '');
  };

  useEffect(() => {
    refreshData();
    return dbStore.subscribe(refreshData);
  }, []);

  useEffect(() => {
    if (routes.length > 0 && !assignRouteId) {
      setAssignRouteId(routes[0].route_id);
      if (routes[0].stops.length > 0) {
        setAssignStopName(routes[0].stops[0].name);
      }
    }
  }, [routes]);

  // When route changes in assignment form, sync available stops
  const handleRouteChange = (rId: string) => {
    setAssignRouteId(rId);
    const matchedRoute = routes.find((r) => r.route_id === rId);
    if (matchedRoute && matchedRoute.stops.length > 0) {
      const firstStop = matchedRoute.stops[0];
      setAssignStopName(firstStop.name);
      setAssignPickupPoint(firstStop.name + (firstStop.landmark ? ` (${firstStop.landmark})` : ''));
      setAssignPickupTime(firstStop.pickup_time || '06:45 AM');
      setAssignDropoffTime(firstStop.dropoff_time || '16:15 PM');
    } else {
      setAssignStopName('');
      setAssignPickupPoint('');
    }
  };

  const handleStopSelect = (stopName: string) => {
    setAssignStopName(stopName);
    const matchedRoute = routes.find((r) => r.route_id === assignRouteId);
    const stopObj = matchedRoute?.stops.find((s) => s.name === stopName);
    if (stopObj) {
      setAssignPickupPoint(stopObj.name + (stopObj.landmark ? ` (${stopObj.landmark})` : ''));
      setAssignPickupTime(stopObj.pickup_time || '06:45 AM');
      setAssignDropoffTime(stopObj.dropoff_time || '16:15 PM');
    }
  };

  // Pre-fill emergency contact when student selected
  const handleStudentChange = (stId: number) => {
    setAssignStudentId(stId);
    const st = students.find((s) => s.student_id === stId);
    if (st) {
      setAssignEmergency(`${st.parent_name || 'Guardian'} (${st.address || 'Contact'})`);
    }
  };

  const handleOpenEditAssignment = (assignment: StudentTransportAssignment & { student_name?: string }) => {
    setEditingAssignment(assignment);
    setAssignStudentId(assignment.student_id);
    setAssignRouteId(assignment.route_id);
    setAssignStopName(assignment.stop_name);
    setAssignPickupPoint(assignment.pickup_point || assignment.stop_name);
    setAssignPickupTime(assignment.pickup_time || '06:45 AM');
    setAssignDropoffTime(assignment.dropoff_time || '16:15 PM');
    setAssignShift(assignment.pickup_shift);
    setAssignEmergency(assignment.emergency_contact);
    setAssignPaid(assignment.paid);
    setAssignNotes(assignment.notes || '');
    setShowAssignModal(true);
  };

  // Submissions
  const handleSaveAssignment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!assignStudentId || !assignRouteId) return;

    if (editingAssignment) {
      dbStore.updateStudentTransport(editingAssignment.assignment_id, {
        student_id: assignStudentId,
        route_id: assignRouteId,
        stop_name: assignStopName || 'Campus Gate',
        pickup_point: assignPickupPoint || assignStopName || 'Designated Stop',
        pickup_time: assignPickupTime || '06:45 AM',
        dropoff_time: assignDropoffTime || '16:15 PM',
        pickup_shift: assignShift,
        emergency_contact: assignEmergency || '+1 (555) 019-8234',
        paid: assignPaid,
        notes: assignNotes,
      });
      setNotification('Transport pick-up details updated successfully.');
    } else {
      dbStore.assignStudentTransport({
        student_id: assignStudentId,
        route_id: assignRouteId,
        stop_name: assignStopName || 'Campus Gate',
        pickup_point: assignPickupPoint || assignStopName || 'Designated Stop',
        pickup_time: assignPickupTime || '06:45 AM',
        dropoff_time: assignDropoffTime || '16:15 PM',
        pickup_shift: assignShift,
        emergency_contact: assignEmergency || '+1 (555) 019-8234',
        status: 'active',
        paid: assignPaid,
        notes: assignNotes,
      });
      setNotification('Student transport subscription and pick-up time recorded.');
    }

    setEditingAssignment(null);
    setShowAssignModal(false);
    setTimeout(() => setNotification(null), 3000);
  };

  const handleSaveVehicle = (e: React.FormEvent) => {
    e.preventDefault();
    if (!vehPlate || !vehDriver) return;

    if (editingVehicle) {
      dbStore.updateVehicle(editingVehicle.vehicle_id, {
        plate_number: vehPlate,
        model: vehModel,
        driver_name: vehDriver,
        driver_phone: vehPhone,
        capacity: Number(vehCapacity) || 30,
        assigned_route_id: vehRouteId || undefined,
        status: vehStatus,
        notes: vehNotes,
      });
      setNotification('Vehicle details updated.');
    } else {
      dbStore.addVehicle({
        plate_number: vehPlate,
        model: vehModel,
        driver_name: vehDriver,
        driver_phone: vehPhone,
        capacity: Number(vehCapacity) || 30,
        assigned_route_id: vehRouteId || undefined,
        status: vehStatus,
        notes: vehNotes,
      });
      setNotification('New vehicle added to school fleet.');
    }

    setShowVehicleModal(false);
    setEditingVehicle(null);
    setTimeout(() => setNotification(null), 3000);
  };

  const handleOpenEditVehicle = (v: TransportVehicle) => {
    setEditingVehicle(v);
    setVehPlate(v.plate_number);
    setVehModel(v.model);
    setVehDriver(v.driver_name);
    setVehPhone(v.driver_phone);
    setVehCapacity(v.capacity);
    setVehRouteId(v.assigned_route_id || '');
    setVehStatus(v.status);
    setVehNotes(v.notes || '');
    setShowVehicleModal(true);
  };

  const handleOpenAddVehicle = () => {
    setEditingVehicle(null);
    setVehPlate('');
    setVehModel('');
    setVehDriver('');
    setVehPhone('');
    setVehCapacity(32);
    setVehRouteId('');
    setVehStatus('active');
    setVehNotes('');
    setShowVehicleModal(true);
  };

  const handleSaveRoute = (e: React.FormEvent) => {
    e.preventDefault();
    if (!routeName || !routeStart) return;

    if (editingRoute) {
      dbStore.updateRoute(editingRoute.route_id, {
        route_name: routeName,
        start_point: routeStart,
        end_point: routeEnd,
        term_fee: Number(routeFee) || 150,
        stops: routeStops,
      });
      setNotification('Transport route updated.');
    } else {
      dbStore.addRoute({
        route_name: routeName,
        start_point: routeStart,
        end_point: routeEnd,
        term_fee: Number(routeFee) || 150,
        stops: routeStops,
        active: true,
      });
      setNotification('New transport route registered.');
    }

    setShowRouteModal(false);
    setEditingRoute(null);
    setTimeout(() => setNotification(null), 3000);
  };

  const handleOpenEditRoute = (r: TransportRoute) => {
    setEditingRoute(r);
    setRouteName(r.route_name);
    setRouteStart(r.start_point);
    setRouteEnd(r.end_point);
    setRouteFee(r.term_fee);
    setRouteStops(r.stops || []);
    setShowRouteModal(true);
  };

  const handleOpenAddRoute = () => {
    setEditingRoute(null);
    setRouteName('');
    setRouteStart('');
    setRouteEnd('Main School Campus');
    setRouteFee(180);
    setRouteStops([
      { stop_id: 's_1', name: 'Start Junction', pickup_time: '06:45 AM', dropoff_time: '16:15 PM' },
      { stop_id: 's_2', name: 'Campus Gate', pickup_time: '07:25 AM', dropoff_time: '15:30 PM' },
    ]);
    setShowRouteModal(true);
  };

  const handleAddStopToForm = () => {
    setRouteStops([
      ...routeStops,
      {
        stop_id: `stop_${Date.now()}`,
        name: `Stop ${routeStops.length + 1}`,
        pickup_time: '07:00 AM',
        dropoff_time: '16:00 PM',
      },
    ]);
  };

  const handleRemoveStopFromForm = (idx: number) => {
    setRouteStops(routeStops.filter((_, i) => i !== idx));
  };

  const handleStopFieldChange = (idx: number, field: keyof TransportStop, val: string) => {
    const updated = [...routeStops];
    updated[idx] = { ...updated[idx], [field]: val };
    setRouteStops(updated);
  };

  const handleUseBrowserGps = () => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setNotification('Browser geolocation unavailable; enter coordinates manually.');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setGpsLat(pos.coords.latitude.toFixed(6));
        setGpsLng(pos.coords.longitude.toFixed(6));
        if (typeof pos.coords.speed === 'number' && !Number.isNaN(pos.coords.speed)) {
          setGpsSpeed(String(Math.round(pos.coords.speed * 3.6)));
        }
        setNotification('Captured current device GPS coordinates.');
      },
      () => {
        setNotification('Location access denied; enter coordinates manually or select a route landmark.');
      },
      { enableHighAccuracy: true, timeout: 6000 }
    );
  };

  const handleSendGpsPing = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetVehicleId = gpsVehicleId || vehicles[0]?.vehicle_id;
    const lat = Number(gpsLat);
    const lng = Number(gpsLng);
    if (!targetVehicleId || !Number.isFinite(lat) || !Number.isFinite(lng)) {
      setNotification('Select a bus and provide valid latitude & longitude coordinates.');
      return;
    }
    setGpsBusy(true);
    try {
      const localPing = dbStore.recordTransportGpsPing({
        vehicle_id: targetVehicleId,
        latitude: lat,
        longitude: lng,
        speed_kmh: Number(gpsSpeed) || 0,
        status: gpsStatus,
        driver_note: gpsNote.trim() || undefined,
      });
      await apiClient.postTransportGpsPing({
        vehicle_id: targetVehicleId,
        latitude: lat,
        longitude: lng,
        speed_kmh: Number(gpsSpeed) || 0,
        status: gpsStatus,
        driver_note: gpsNote.trim() || undefined,
      });
      refreshData();
      setGpsNote('');
      if (localPing) {
        setNotification(`Recorded GPS check-in for ${localPing.registration_number} (${localPing.status}).`);
      }
    } finally {
      setGpsBusy(false);
    }
  };

  // KPIs
  const totalFleetCapacity = vehicles.reduce((acc, v) => acc + v.capacity, 0);
  const activeBuses = vehicles.filter((v) => v.status === 'active').length;
  const totalRiders = assignments.filter((a) => a.status === 'active').length;
  const capacityPct = totalFleetCapacity > 0 ? Math.round((totalRiders / totalFleetCapacity) * 100) : 0;

  // Filtered Roster
  const filteredAssignments = assignments.filter((a) => {
    const matchesSearch =
      a.student_name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      a.admission_no?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      a.stop_name?.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesRoute = routeFilter === 'all' || a.route_id === routeFilter;
    const matchesShift = shiftFilter === 'all' || a.pickup_shift === shiftFilter;
    return matchesSearch && matchesRoute && matchesShift;
  });

  return (
    <div className="space-y-6">
      {/* Toast Notification */}
      {notification && (
        <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-lg text-xs flex items-center justify-between animate-fade-in shadow-2xs">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            <span>{notification}</span>
          </div>
          <button onClick={() => setNotification(null)} className="text-emerald-600 hover:text-emerald-900">
            &times;
          </button>
        </div>
      )}

      {/* Module Title & Quick Action Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-6 rounded-xl border border-slate-200 shadow-2xs">
        <div className="flex items-center gap-3">
          <div className="p-2.5 bg-amber-50 rounded-xl border border-amber-200 text-amber-700">
            <Bus className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-lg font-bold text-slate-900">Transport &amp; Fleet Management</h2>
              <span className="px-2 py-0.5 text-[10px] font-mono font-bold bg-amber-100 text-amber-800 rounded">
                FLEET PORTAL
              </span>
            </div>
            <p className="text-xs text-slate-500">
              Manage school buses, routes, driver rosters, scheduled stops, and student daily transport subscriptions
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => {
              handleOpenAddVehicle();
            }}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-semibold cursor-pointer transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Vehicle</span>
          </button>

          <button
            onClick={() => {
              handleOpenAddRoute();
            }}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-semibold cursor-pointer transition-colors"
          >
            <Navigation className="w-3.5 h-3.5" />
            <span>Add Route</span>
          </button>

          <button
            onClick={() => {
              if (students.length > 0) {
                handleStudentChange(students[0].student_id);
              }
              setShowAssignModal(true);
            }}
            className="flex items-center gap-1.5 px-3.5 py-1.5 bg-amber-600 hover:bg-amber-500 text-white rounded-lg text-xs font-semibold cursor-pointer shadow-2xs transition-colors"
          >
            <Users className="w-3.5 h-3.5" />
            <span>Subscribe Student</span>
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="p-4 bg-white rounded-xl border border-slate-200 shadow-2xs">
          <div className="flex items-center justify-between text-slate-500 mb-1">
            <span className="text-xs font-medium">Active Fleet</span>
            <Bus className="w-4 h-4 text-amber-600" />
          </div>
          <div className="text-2xl font-bold text-slate-900 font-mono">
            {activeBuses} <span className="text-xs text-slate-400 font-normal">/ {vehicles.length} Total</span>
          </div>
          <div className="text-[11px] text-slate-500 mt-1">Dedicated school buses &amp; vans</div>
        </div>

        <div className="p-4 bg-white rounded-xl border border-slate-200 shadow-2xs">
          <div className="flex items-center justify-between text-slate-500 mb-1">
            <span className="text-xs font-medium">Active Routes</span>
            <MapPin className="w-4 h-4 text-indigo-600" />
          </div>
          <div className="text-2xl font-bold text-slate-900 font-mono">{routes.length}</div>
          <div className="text-[11px] text-slate-500 mt-1">Covering town &amp; suburbs</div>
        </div>

        <div className="p-4 bg-white rounded-xl border border-slate-200 shadow-2xs">
          <div className="flex items-center justify-between text-slate-500 mb-1">
            <span className="text-xs font-medium">Subscribed Students</span>
            <Users className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="text-2xl font-bold text-slate-900 font-mono">{totalRiders}</div>
          <div className="text-[11px] text-emerald-600 font-medium mt-1">Active transit riders</div>
        </div>

        <div className="p-4 bg-white rounded-xl border border-slate-200 shadow-2xs">
          <div className="flex items-center justify-between text-slate-500 mb-1">
            <span className="text-xs font-medium">Fleet Capacity</span>
            <Sliders className="w-4 h-4 text-blue-600" />
          </div>
          <div className="text-2xl font-bold text-slate-900 font-mono">
            {totalFleetCapacity} <span className="text-xs text-slate-400 font-normal">Seats</span>
          </div>
          <div className="text-[11px] text-slate-500 mt-1">{capacityPct}% utilized across runs</div>
        </div>
      </div>

      {/* Sub-Tabs Navigation */}
      <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg overflow-x-auto">
        <button
          onClick={() => setSubTab('roster')}
          className={`flex items-center gap-2 px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
            subTab === 'roster' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <Users className="w-3.5 h-3.5 text-amber-600" />
          <span>Student Subscriptions ({assignments.length})</span>
        </button>

        <button
          onClick={() => setSubTab('vehicles')}
          className={`flex items-center gap-2 px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
            subTab === 'vehicles' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <Bus className="w-3.5 h-3.5 text-amber-600" />
          <span>Fleet &amp; Drivers ({vehicles.length})</span>
        </button>

        <button
          onClick={() => setSubTab('routes')}
          className={`flex items-center gap-2 px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
            subTab === 'routes' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <Navigation className="w-3.5 h-3.5 text-indigo-600" />
          <span>Routes &amp; Scheduled Stops ({routes.length})</span>
        </button>

        <button
          onClick={() => setSubTab('manifest')}
          className={`flex items-center gap-2 px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
            subTab === 'manifest' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <Printer className="w-3.5 h-3.5 text-emerald-600" />
          <span>Daily Driver Manifest &amp; Boarding Sheet</span>
        </button>

        <button
          onClick={() => setSubTab('gps_live')}
          className={`flex items-center gap-2 px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
            subTab === 'gps_live' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <Radio className="w-3.5 h-3.5 text-sky-600" />
          <span>Live GPS &amp; Driver Check-In ({gpsPings.length})</span>
        </button>
      </div>

      {/* 1. STUDENT ROSTER TAB */}
      {subTab === 'roster' && (
        <div className="bg-white rounded-xl border border-slate-200 p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h3 className="text-sm font-bold text-slate-900">Student Transport Allocations</h3>
              <p className="text-xs text-slate-500">
                Pupils registered for school bus pickup and drop-off service
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => {
                  if (students.length > 0) handleStudentChange(students[0].student_id);
                  setShowAssignModal(true);
                }}
                className="flex items-center gap-1 px-3 py-1.5 text-xs font-semibold bg-amber-600 hover:bg-amber-500 text-white rounded-lg cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Assign Student</span>
              </button>
            </div>
          </div>

          {/* Filter Bar */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="relative">
              <Search className="w-3.5 h-3.5 absolute left-3 top-3 text-slate-400" />
              <input
                type="text"
                placeholder="Search student, admission ID, or stop..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-9 pr-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500"
              />
            </div>

            <select
              value={routeFilter}
              onChange={(e) => setRouteFilter(e.target.value)}
              className="px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500 text-slate-700"
            >
              <option value="all">All Transport Routes</option>
              {routes.map((r) => (
                <option key={r.route_id} value={r.route_id}>
                  {r.route_name}
                </option>
              ))}
            </select>

            <select
              value={shiftFilter}
              onChange={(e) => setShiftFilter(e.target.value)}
              className="px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500 text-slate-700"
            >
              <option value="all">All Shifts (Morning &amp; Afternoon)</option>
              <option value="both">Both Morning &amp; Afternoon</option>
              <option value="morning_only">Morning Only</option>
              <option value="afternoon_only">Afternoon Only</option>
            </select>
          </div>

          {/* Roster Table */}
          <div className="overflow-x-auto border border-slate-200 rounded-lg">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-700 font-semibold uppercase tracking-wider text-[11px]">
                  <th className="py-2.5 px-3">Student Name</th>
                  <th className="py-2.5 px-3">Admission No</th>
                  <th className="py-2.5 px-3">Route</th>
                  <th className="py-2.5 px-3">Pick-up Point &amp; Times</th>
                  <th className="py-2.5 px-3">Shift</th>
                  <th className="py-2.5 px-3">Parent / Emergency Contact</th>
                  <th className="py-2.5 px-3">Payment</th>
                  <th className="py-2.5 px-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredAssignments.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-8 text-center text-slate-400">
                      No transport subscriptions found matching filter.
                    </td>
                  </tr>
                ) : (
                  filteredAssignments.map((a) => (
                    <tr key={a.assignment_id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-2.5 px-3 font-semibold text-slate-900">
                        {a.student_name}
                      </td>
                      <td className="py-2.5 px-3 font-mono text-slate-600">{a.admission_no}</td>
                      <td className="py-2.5 px-3 text-slate-800">
                        <span className="inline-flex items-center gap-1 font-medium">
                          <Bus className="w-3 h-3 text-amber-600" />
                          <span>{a.route_name}</span>
                        </span>
                      </td>
                      <td className="py-2.5 px-3">
                        <div className="flex flex-col gap-0.5">
                          <span className="inline-flex items-center gap-1 font-semibold text-slate-900 text-xs">
                            <MapPin className="w-3.5 h-3.5 text-indigo-500 shrink-0" />
                            <span>{a.pickup_point || a.stop_name}</span>
                          </span>
                          <div className="flex items-center gap-2 text-[10px] font-mono text-slate-600">
                            <span className="text-amber-800 font-semibold" title="Morning Pick-up Time">
                              ☀️ {a.pickup_time || '06:45 AM'}
                            </span>
                            <span>&bull;</span>
                            <span className="text-indigo-800 font-semibold" title="Afternoon Drop-off Time">
                              🌙 {a.dropoff_time || '16:15 PM'}
                            </span>
                          </div>
                        </div>
                      </td>
                      <td className="py-2.5 px-3">
                        <span className="px-2 py-0.5 rounded text-[10px] font-medium bg-slate-100 text-slate-700 capitalize">
                          {a.pickup_shift.replace('_', ' ')}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-slate-600 text-[11px]">
                        <span className="inline-flex items-center gap-1">
                          <Phone className="w-3 h-3 text-slate-400" />
                          <span>{a.emergency_contact}</span>
                        </span>
                      </td>
                      <td className="py-2.5 px-3">
                        {a.paid ? (
                          <span className="inline-flex items-center gap-1 text-emerald-700 font-semibold text-[11px]">
                            <CheckCircle className="w-3 h-3 text-emerald-600" />
                            <span>Paid</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-rose-600 font-semibold text-[11px]">
                            <AlertCircle className="w-3 h-3 text-rose-500" />
                            <span>Unpaid</span>
                          </span>
                        )}
                      </td>
                      <td className="py-2.5 px-3 text-right">
                        <div className="inline-flex items-center gap-1 justify-end">
                          <button
                            onClick={() => handleOpenEditAssignment(a)}
                            className="p-1 text-slate-500 hover:text-indigo-600 hover:bg-slate-100 rounded cursor-pointer transition-colors"
                            title="Edit Pick-up Point &amp; Time"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                          {pendingDeleteKey === `assignment:${a.assignment_id}` ? (
                            <div className="inline-flex items-center gap-1 bg-rose-50 border border-rose-200 px-1.5 py-0.5 rounded">
                              <button
                                type="button"
                                onClick={() => {
                                  dbStore.removeStudentTransport(a.assignment_id);
                                  setPendingDeleteKey(null);
                                  setNotification(`Removed ${a.student_name} from transport route.`);
                                }}
                                className="px-1.5 py-0.5 bg-rose-600 hover:bg-rose-700 text-white rounded text-[10px] font-bold cursor-pointer"
                              >
                                Confirm
                              </button>
                              <button
                                type="button"
                                onClick={() => setPendingDeleteKey(null)}
                                className="px-1.5 py-0.5 bg-white border border-slate-200 text-slate-600 rounded text-[10px] font-medium cursor-pointer"
                              >
                                Cancel
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setPendingDeleteKey(`assignment:${a.assignment_id}`)}
                              className="p-1 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded cursor-pointer transition-colors"
                              title="Remove Subscription"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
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

      {/* 2. FLEET & DRIVERS TAB */}
      {subTab === 'vehicles' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-slate-900">School Fleet &amp; Driver Roster</h3>
              <p className="text-xs text-slate-500">Registered buses, seating capacity, driver contacts, and operational status</p>
            </div>
            <button
              onClick={handleOpenAddVehicle}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-amber-600 hover:bg-amber-500 text-white rounded-lg cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Vehicle</span>
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {vehicles.map((v) => {
              const assignedRoute = routes.find((r) => r.route_id === v.assigned_route_id);
              const ridersOnVeh = assignments.filter((a) => a.route_id === v.assigned_route_id).length;

              return (
                <div
                  key={v.vehicle_id}
                  className="bg-white rounded-xl border border-slate-200 p-5 space-y-4 hover:border-amber-300 transition-all shadow-2xs"
                >
                  <div className="flex items-start justify-between">
                    <div>
                      <span className="px-2 py-0.5 text-[10px] font-mono font-bold uppercase rounded bg-slate-100 text-slate-800">
                        {v.plate_number}
                      </span>
                      <h4 className="text-sm font-bold text-slate-900 mt-1">{v.model}</h4>
                    </div>
                    <span
                      className={`px-2 py-0.5 text-[10px] font-semibold rounded uppercase ${
                        v.status === 'active'
                          ? 'bg-emerald-100 text-emerald-800'
                          : v.status === 'maintenance'
                          ? 'bg-rose-100 text-rose-800'
                          : 'bg-slate-100 text-slate-700'
                      }`}
                    >
                      {v.status}
                    </span>
                  </div>

                  <div className="space-y-2 text-xs border-y border-slate-100 py-3">
                    <div className="flex items-center justify-between text-slate-600">
                      <span className="flex items-center gap-1.5">
                        <Users className="w-3.5 h-3.5 text-slate-400" />
                        <span>Seating Capacity:</span>
                      </span>
                      <span className="font-semibold text-slate-900 font-mono">
                        {ridersOnVeh} / {v.capacity} seats
                      </span>
                    </div>

                    <div className="flex items-center justify-between text-slate-600">
                      <span className="flex items-center gap-1.5">
                        <Navigation className="w-3.5 h-3.5 text-indigo-500" />
                        <span>Assigned Route:</span>
                      </span>
                      <span className="font-semibold text-indigo-700 truncate max-w-[170px]">
                        {assignedRoute ? assignedRoute.route_name : 'None (Spare)'}
                      </span>
                    </div>

                    <div className="flex items-center justify-between text-slate-600">
                      <span className="flex items-center gap-1.5">
                        <Phone className="w-3.5 h-3.5 text-amber-500" />
                        <span>Driver:</span>
                      </span>
                      <span className="font-semibold text-slate-900">
                        {v.driver_name}
                      </span>
                    </div>

                    <div className="text-[11px] text-slate-500 text-right">
                      Contact: <strong className="font-mono text-slate-700">{v.driver_phone}</strong>
                    </div>
                  </div>

                  {v.notes && (
                    <p className="text-[11px] text-slate-500 italic bg-slate-50 p-2 rounded">
                      &ldquo;{v.notes}&rdquo;
                    </p>
                  )}

                  <div className="flex items-center justify-end gap-2 pt-1">
                    <button
                      onClick={() => handleOpenEditVehicle(v)}
                      className="flex items-center gap-1 px-2.5 py-1 text-xs text-slate-600 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 rounded cursor-pointer"
                    >
                      <Edit2 className="w-3 h-3" />
                      <span>Edit</span>
                    </button>
                    {pendingDeleteKey === `vehicle:${v.vehicle_id}` ? (
                      <div className="inline-flex items-center gap-1.5 bg-rose-50 border border-rose-200 px-2 py-1 rounded">
                        <span className="text-[11px] font-semibold text-rose-800">Delete?</span>
                        <button
                          type="button"
                          onClick={() => {
                            dbStore.deleteVehicle(v.vehicle_id);
                            setPendingDeleteKey(null);
                            setNotification(`Vehicle ${v.plate_number} deleted from fleet.`);
                          }}
                          className="px-2 py-0.5 bg-rose-600 hover:bg-rose-700 text-white rounded text-[11px] font-bold cursor-pointer"
                        >
                          Confirm
                        </button>
                        <button
                          type="button"
                          onClick={() => setPendingDeleteKey(null)}
                          className="px-2 py-0.5 bg-white border border-slate-200 text-slate-600 rounded text-[11px] font-medium cursor-pointer"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setPendingDeleteKey(`vehicle:${v.vehicle_id}`)}
                        className="flex items-center gap-1 px-2.5 py-1 text-xs text-rose-600 hover:text-rose-800 bg-rose-50 hover:bg-rose-100 rounded cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" />
                        <span>Delete</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* 3. ROUTES & SCHEDULED STOPS TAB */}
      {subTab === 'routes' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-slate-900">Transport Routes &amp; Timeline Stops</h3>
              <p className="text-xs text-slate-500">Pick-up and drop-off points with morning and afternoon departure times</p>
            </div>
            <button
              onClick={handleOpenAddRoute}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Route</span>
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {routes.map((r) => {
              const assignedVehicle = vehicles.find((v) => v.vehicle_id === r.assigned_vehicle_id);
              const riders = assignments.filter((a) => a.route_id === r.route_id).length;

              return (
                <div
                  key={r.route_id}
                  className="bg-white rounded-xl border border-slate-200 p-5 space-y-4 shadow-2xs"
                >
                  <div className="flex items-start justify-between">
                    <div>
                      <div className="flex items-center gap-2">
                        <Navigation className="w-4 h-4 text-indigo-600" />
                        <h4 className="text-sm font-bold text-slate-900">{r.route_name}</h4>
                      </div>
                      <div className="text-xs text-slate-500 mt-1">
                        From: <span className="text-slate-800 font-medium">{r.start_point}</span> &rarr; To:{' '}
                        <span className="text-slate-800 font-medium">{r.end_point}</span>
                      </div>
                    </div>
                    <span className="px-2.5 py-1 text-xs font-mono font-bold bg-emerald-50 text-emerald-800 rounded border border-emerald-200">
                      K {r.term_fee}/term
                    </span>
                  </div>

                  <div className="flex items-center gap-4 text-xs bg-slate-50 p-2.5 rounded-lg border border-slate-100">
                    <div>
                      <span className="text-slate-500">Vehicle:</span>{' '}
                      <strong className="text-slate-800 font-mono">
                        {assignedVehicle ? assignedVehicle.plate_number : 'Unassigned'}
                      </strong>
                    </div>
                    <div>
                      <span className="text-slate-500">Riders:</span>{' '}
                      <strong className="text-indigo-700">{riders} students</strong>
                    </div>
                  </div>

                  {/* Stops Timeline */}
                  <div className="space-y-2">
                    <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">
                      Scheduled Stops Itinerary ({r.stops.length} stops)
                    </span>
                    <div className="space-y-1.5">
                      {r.stops.map((stop, sIdx) => (
                        <div
                          key={stop.stop_id || sIdx}
                          className="flex items-center justify-between text-xs p-2 bg-slate-50/60 rounded border border-slate-100"
                        >
                          <div className="flex items-center gap-2">
                            <span className="w-4 h-4 rounded-full bg-indigo-100 text-indigo-700 font-mono text-[10px] flex items-center justify-center font-bold">
                              {sIdx + 1}
                            </span>
                            <span className="font-semibold text-slate-800">{stop.name}</span>
                            {stop.landmark && (
                              <span className="text-[10px] text-slate-400">({stop.landmark})</span>
                            )}
                          </div>
                          <div className="flex items-center gap-2 text-[11px] font-mono text-slate-600">
                            <span title="Morning Pick-up">☀️ {stop.pickup_time}</span>
                            <span>·</span>
                            <span title="Afternoon Drop-off">🌙 {stop.dropoff_time}</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                    <button
                      onClick={() => handleOpenEditRoute(r)}
                      className="flex items-center gap-1 px-2.5 py-1 text-xs text-slate-600 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 rounded cursor-pointer"
                    >
                      <Edit2 className="w-3 h-3" />
                      <span>Edit Route</span>
                    </button>
                    {pendingDeleteKey === `route:${r.route_id}` ? (
                      <div className="inline-flex items-center gap-1.5 bg-rose-50 border border-rose-200 px-2 py-1 rounded">
                        <span className="text-[11px] font-semibold text-rose-800">Delete route?</span>
                        <button
                          type="button"
                          onClick={() => {
                            dbStore.deleteRoute(r.route_id);
                            setPendingDeleteKey(null);
                            setNotification(`Route "${r.route_name}" deleted.`);
                          }}
                          className="px-2 py-0.5 bg-rose-600 hover:bg-rose-700 text-white rounded text-[11px] font-bold cursor-pointer"
                        >
                          Confirm
                        </button>
                        <button
                          type="button"
                          onClick={() => setPendingDeleteKey(null)}
                          className="px-2 py-0.5 bg-white border border-slate-200 text-slate-600 rounded text-[11px] font-medium cursor-pointer"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setPendingDeleteKey(`route:${r.route_id}`)}
                        className="flex items-center gap-1 px-2.5 py-1 text-xs text-rose-600 hover:text-rose-800 bg-rose-50 hover:bg-rose-100 rounded cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" />
                        <span>Delete</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* 4. DAILY DRIVER MANIFEST & BOARDING SHEET TAB */}
      {subTab === 'manifest' && (
        <div className="bg-white rounded-xl border border-slate-200 p-6 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-4">
            <div>
              <h3 className="text-sm font-bold text-slate-900">Daily Bus Passenger Manifest</h3>
              <p className="text-xs text-slate-500">
                Official boarding roster for driver verification, roll call, and parent emergency tracking
              </p>
            </div>
            <div className="flex items-center gap-3">
              <select
                value={routeFilter}
                onChange={(e) => setRouteFilter(e.target.value)}
                className="px-3 py-1.5 text-xs border border-slate-200 rounded-lg text-slate-800"
              >
                <option value="all">All Routes</option>
                {routes.map((r) => (
                  <option key={r.route_id} value={r.route_id}>
                    {r.route_name}
                  </option>
                ))}
              </select>

              <button
                onClick={() => window.print()}
                className="flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold bg-slate-900 hover:bg-slate-800 text-white rounded-lg cursor-pointer shadow-2xs"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>Print Driver Manifest</span>
              </button>
            </div>
          </div>

          {/* Printable Manifest Sheet */}
          <div className="border border-slate-300 rounded-xl p-6 bg-white space-y-4 font-sans text-slate-900">
            <div className="flex items-center justify-between border-b-2 border-slate-900 pb-3">
              <div>
                <h4 className="text-base font-extrabold uppercase tracking-wide">
                  SCHOOL CAMPUS TRANSPORT - DAILY BUS MANIFEST
                </h4>
                <div className="text-xs text-slate-600 mt-0.5">
                  Academic Year: <strong>2026</strong> · Term: <strong>TERM 2</strong> · Date:{' '}
                  <strong>{new Date().toISOString().split('T')[0]}</strong>
                </div>
              </div>
              <div className="text-right text-xs">
                <span className="px-2.5 py-1 bg-amber-100 text-amber-900 font-bold rounded uppercase">
                  {routeFilter === 'all' ? 'All Combined Routes' : routes.find((r) => r.route_id === routeFilter)?.route_name}
                </span>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse border border-slate-300">
                <thead>
                  <tr className="bg-slate-100 text-slate-800 font-bold uppercase text-[11px] border-b border-slate-300">
                    <th className="p-2 border border-slate-300 w-10 text-center">#</th>
                    <th className="p-2 border border-slate-300">Student Name</th>
                    <th className="p-2 border border-slate-300">Admission No</th>
                    <th className="p-2 border border-slate-300">Class</th>
                    <th className="p-2 border border-slate-300">Route &amp; Designated Stop</th>
                    <th className="p-2 border border-slate-300">Pick-up Point &amp; Time</th>
                    <th className="p-2 border border-slate-300">Shift</th>
                    <th className="p-2 border border-slate-300">Emergency Phone</th>
                    <th className="p-2 border border-slate-300 w-24 text-center">Boarding (✓)</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredAssignments.map((a, idx) => (
                    <tr key={a.assignment_id} className="border-b border-slate-200">
                      <td className="p-2 border border-slate-300 text-center font-mono text-slate-500">
                        {idx + 1}
                      </td>
                      <td className="p-2 border border-slate-300 font-bold text-slate-900">
                        {a.student_name}
                      </td>
                      <td className="p-2 border border-slate-300 font-mono text-slate-700">
                        {a.admission_no}
                      </td>
                      <td className="p-2 border border-slate-300 text-slate-700">{a.class_name}</td>
                      <td className="p-2 border border-slate-300 font-medium text-slate-800">
                        {a.route_name} &bull; <strong>{a.stop_name}</strong>
                      </td>
                      <td className="p-2 border border-slate-300 font-medium text-slate-900">
                        <div>{a.pickup_point || a.stop_name}</div>
                        <div className="font-mono text-[10px] text-amber-800 font-bold">
                          Pick-up: {a.pickup_time || '06:45 AM'}
                        </div>
                      </td>
                      <td className="p-2 border border-slate-300 capitalize text-slate-600">
                        {a.pickup_shift.replace('_', ' ')}
                      </td>
                      <td className="p-2 border border-slate-300 font-mono text-[11px] text-slate-600">
                        {a.emergency_contact}
                      </td>
                      <td className="p-2 border border-slate-300 text-center">
                        <div className="w-5 h-5 mx-auto border-2 border-slate-400 rounded-sm"></div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="grid grid-cols-2 gap-8 pt-6 text-xs text-slate-600 border-t border-slate-200">
              <div>
                <p className="font-semibold text-slate-800">Driver Verification Signature:</p>
                <div className="border-b border-slate-400 mt-6 w-48"></div>
                <p className="text-[10px] text-slate-400 mt-1">Bus Driver / Attendant</p>
              </div>
              <div className="text-right">
                <p className="font-semibold text-slate-800">Transport Officer / Dean:</p>
                <div className="border-b border-slate-400 mt-6 w-48 ml-auto"></div>
                <p className="text-[10px] text-slate-400 mt-1">Head of School Transport</p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 5. LIVE GPS & DRIVER CHECK-IN TAB */}
      {subTab === 'gps_live' && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Driver / Dispatch Check-In Form */}
            <form
              onSubmit={handleSendGpsPing}
              className="lg:col-span-5 bg-white rounded-xl border border-slate-200 p-5 space-y-3.5 text-xs"
            >
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">Driver GPS Check-In</h3>
                  <p className="text-slate-500">Log live coordinates from bus GPS or driver phone</p>
                </div>
                <button
                  type="button"
                  onClick={handleUseBrowserGps}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-700 font-semibold cursor-pointer"
                >
                  <LocateFixed className="w-3.5 h-3.5 text-sky-600" />
                  <span>Use My GPS</span>
                </button>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">School Bus / Vehicle</label>
                <select
                  value={gpsVehicleId}
                  onChange={(e) => setGpsVehicleId(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg text-slate-900"
                >
                  {vehicles.length === 0 ? (
                    <option value="">No vehicles registered</option>
                  ) : (
                    vehicles.map((v) => (
                      <option key={v.vehicle_id} value={v.vehicle_id}>
                        {v.plate_number} — {v.model} ({v.driver_name})
                      </option>
                    ))
                  )}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Latitude</label>
                  <input
                    type="number"
                    step="0.000001"
                    value={gpsLat}
                    onChange={(e) => setGpsLat(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg font-mono tabular-nums"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Longitude</label>
                  <input
                    type="number"
                    step="0.000001"
                    value={gpsLng}
                    onChange={(e) => setGpsLng(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg font-mono tabular-nums"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Speed (km/h)</label>
                  <input
                    type="number"
                    min="0"
                    max="160"
                    value={gpsSpeed}
                    onChange={(e) => setGpsSpeed(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg font-mono tabular-nums"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Trip Status</label>
                  <select
                    value={gpsStatus}
                    onChange={(e) => setGpsStatus(e.target.value as TransportGpsPing['status'])}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg text-slate-900"
                  >
                    <option value="En Route">En Route</option>
                    <option value="Boarding">Boarding</option>
                    <option value="Delayed">Delayed</option>
                    <option value="Arrived Campus">Arrived Campus</option>
                    <option value="Parked">Parked</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Driver / Landmark Note</label>
                <input
                  type="text"
                  value={gpsNote}
                  onChange={(e) => setGpsNote(e.target.value)}
                  placeholder="e.g. Cleared Manda Hill Junction, 8 mins to campus"
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                />
              </div>

              <button
                type="submit"
                disabled={gpsBusy || vehicles.length === 0}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white font-semibold rounded-lg cursor-pointer"
              >
                <Radio className="w-4 h-4" />
                <span>{gpsBusy ? 'Broadcasting Ping...' : 'Record Live Bus Location'}</span>
              </button>

              <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg text-[11px] text-slate-600 space-y-1">
                <div className="font-semibold text-slate-800">Hardware GPS Telematics Webhook</div>
                <div className="font-mono text-slate-700 break-all">POST /api/node-transport/gps-ping</div>
                <div>Authenticate hardware trackers with header <span className="font-mono">x-webhook-secret</span> matching <span className="font-mono">GPS_TELEMATICS_SECRET</span>.</div>
              </div>
            </form>

            {/* Fleet Position Cards & Ping Feed */}
            <div className="lg:col-span-7 space-y-4">
              <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-3">
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                  <div>
                    <h3 className="text-sm font-bold text-slate-900">Fleet Telemetry Status</h3>
                    <p className="text-xs text-slate-500">Latest coordinates and trip status per registered bus</p>
                  </div>
                  <span className="text-xs font-mono text-slate-500 tabular-nums">
                    {vehicles.length} vehicle(s)
                  </span>
                </div>

                {vehicles.length === 0 ? (
                  <div className="py-8 text-center text-xs text-slate-500">
                    Register buses in Fleet &amp; Drivers to track GPS coordinates.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                    {vehicles.map((veh) => {
                      const latest = gpsPings.find((p) => p.vehicle_id === veh.vehicle_id);
                      const route = routes.find((r) => r.route_id === veh.assigned_route_id);
                      const safeLat = latest && Number.isFinite(latest.latitude) ? latest.latitude : null;
                      const safeLng = latest && Number.isFinite(latest.longitude) ? latest.longitude : null;
                      const mapHref =
                        safeLat !== null && safeLng !== null
                          ? `https://www.openstreetmap.org/?mlat=${safeLat.toFixed(6)}&mlon=${safeLng.toFixed(6)}#map=15/${safeLat.toFixed(6)}/${safeLng.toFixed(6)}`
                          : null;
                      return (
                        <div key={veh.vehicle_id} className="p-3.5 rounded-lg border border-slate-200 bg-slate-50/70 space-y-1.5">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-bold text-slate-900 font-mono">{veh.plate_number}</span>
                            <span className="text-[11px] font-semibold text-slate-700">
                              {latest ? latest.status : 'Awaiting GPS Ping'}
                            </span>
                          </div>
                          <div className="text-slate-600 truncate">
                            Driver: {veh.driver_name} · {route?.route_name || 'Unassigned Route'}
                          </div>
                          {latest ? (
                            <>
                              <div className="font-mono text-[11px] text-slate-700 tabular-nums">
                                {latest.latitude.toFixed(5)}, {latest.longitude.toFixed(5)} · {latest.speed_kmh} km/h
                              </div>
                              {latest.driver_note && (
                                <div className="text-slate-600 line-clamp-1">{latest.driver_note}</div>
                              )}
                              <div className="flex items-center justify-between pt-1 text-[11px] text-slate-500">
                                <span>{new Date(latest.recorded_at).toLocaleTimeString()}</span>
                                {mapHref && (
                                  <a
                                    href={mapHref}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-1 font-semibold text-sky-700 hover:text-sky-900"
                                  >
                                    <span>View Map</span>
                                    <ExternalLink className="w-3 h-3" />
                                  </a>
                                )}
                              </div>
                            </>
                          ) : (
                            <div className="text-[11px] text-slate-400">No coordinates recorded yet.</div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-3 text-xs">
                <h4 className="font-bold text-slate-900 text-sm">Recent Telemetry Check-In History ({gpsPings.length})</h4>
                {gpsPings.length === 0 ? (
                  <div className="py-6 text-center text-slate-500">
                    Use the Driver Check-In panel or hardware telematics endpoint to log trip checkpoints.
                  </div>
                ) : (
                  <div className="divide-y divide-slate-100 max-h-60 overflow-y-auto">
                    {gpsPings.slice(0, 20).map((p) => (
                      <div key={p.ping_id} className="py-2.5 flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <div className="font-semibold text-slate-900">
                            <span className="font-mono">{p.registration_number}</span> · {p.status}
                            {p.route_name ? ` (${p.route_name})` : ''}
                          </div>
                          <div className="text-slate-500 truncate">
                            {p.driver_note || 'Standard route checkpoint'}
                          </div>
                        </div>
                        <div className="text-right font-mono tabular-nums shrink-0 text-slate-600">
                          <div>{p.speed_kmh} km/h</div>
                          <div className="text-[11px] text-slate-400">{new Date(p.recorded_at).toLocaleTimeString()}</div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 1: ASSIGN STUDENT TO TRANSPORT */}
      {showAssignModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-xl border border-slate-200 max-w-lg w-full p-6 space-y-4 max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <Bus className="w-4 h-4 text-amber-600" />
                <span>{editingAssignment ? 'Edit Transport Pick-up Details' : 'Assign Student to Transport Service'}</span>
              </h3>
              <button onClick={() => { setShowAssignModal(false); setEditingAssignment(null); }} className="text-slate-400 hover:text-slate-600">
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveAssignment} className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Select Student</label>
                <select
                  value={assignStudentId}
                  onChange={(e) => handleStudentChange(Number(e.target.value))}
                  disabled={!!editingAssignment}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500 text-slate-800 disabled:bg-slate-100"
                >
                  {students.map((st) => (
                    <option key={st.student_id} value={st.student_id}>
                      {st.first_name} {st.last_name} ({st.admission_no} · {st.class_name})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Transport Route</label>
                  <select
                    value={assignRouteId}
                    onChange={(e) => handleRouteChange(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500 text-slate-800"
                  >
                    {routes.map((r) => (
                      <option key={r.route_id} value={r.route_id}>
                        {r.route_name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Designated Stop</label>
                  {routes.find((r) => r.route_id === assignRouteId)?.stops.length ? (
                    <select
                      value={assignStopName}
                      onChange={(e) => handleStopSelect(e.target.value)}
                      className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500 text-slate-800"
                    >
                      {routes
                        .find((r) => r.route_id === assignRouteId)
                        ?.stops.map((s) => (
                          <option key={s.stop_id} value={s.name}>
                            {s.name} ({s.pickup_time})
                          </option>
                        ))}
                    </select>
                  ) : (
                    <input
                      type="text"
                      placeholder="Stop landmark or junction"
                      value={assignStopName}
                      onChange={(e) => setAssignStopName(e.target.value)}
                      className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                    />
                  )}
                </div>
              </div>

              {/* Exact Pick-up Point and Times */}
              <div className="p-3 bg-amber-50/60 border border-amber-200 rounded-xl space-y-2.5">
                <div>
                  <label className="block font-bold text-amber-950 mb-1 flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-amber-700" />
                    <span>Exact Pick-up Point / Landmark</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={assignPickupPoint}
                    onChange={(e) => setAssignPickupPoint(e.target.value)}
                    placeholder="e.g. Total Express Roundabout, North Gate Stage, Corner of Maple St"
                    className="w-full px-3 py-2 border border-amber-300 rounded-lg bg-white text-slate-800 focus:outline-none focus:ring-2 focus:ring-amber-500 font-medium"
                  />
                  <p className="text-[10px] text-amber-800/80 mt-0.5">
                    Exact boarding junction where pupil meets school bus.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-bold text-amber-950 mb-1 flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5 text-amber-700" />
                      <span>Morning Pick-up Time</span>
                    </label>
                    <input
                      type="text"
                      required
                      value={assignPickupTime}
                      onChange={(e) => setAssignPickupTime(e.target.value)}
                      placeholder="06:45 AM"
                      className="w-full px-3 py-2 border border-amber-300 rounded-lg bg-white font-mono text-center font-bold text-amber-900 focus:outline-none focus:ring-2 focus:ring-amber-500"
                    />
                  </div>

                  <div>
                    <label className="block font-bold text-amber-950 mb-1 flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5 text-indigo-700" />
                      <span>Afternoon Drop-off Time</span>
                    </label>
                    <input
                      type="text"
                      required
                      value={assignDropoffTime}
                      onChange={(e) => setAssignDropoffTime(e.target.value)}
                      placeholder="16:15 PM"
                      className="w-full px-3 py-2 border border-amber-300 rounded-lg bg-white font-mono text-center font-bold text-indigo-900 focus:outline-none focus:ring-2 focus:ring-amber-500"
                    />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Pickup Shift</label>
                  <select
                    value={assignShift}
                    onChange={(e) => setAssignShift(e.target.value as any)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500 text-slate-800"
                  >
                    <option value="both">Both Morning &amp; Afternoon</option>
                    <option value="morning_only">Morning Only</option>
                    <option value="afternoon_only">Afternoon Only</option>
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Payment Status</label>
                  <select
                    value={assignPaid ? 'paid' : 'unpaid'}
                    onChange={(e) => setAssignPaid(e.target.value === 'paid')}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500 text-slate-800"
                  >
                    <option value="paid">Paid &amp; Approved</option>
                    <option value="unpaid">Pending / Unpaid</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Parent / Emergency Contact</label>
                <input
                  type="text"
                  value={assignEmergency}
                  onChange={(e) => setAssignEmergency(e.target.value)}
                  placeholder="+260 977 000 100 (Parent / Guardian)"
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Subscription Notes</label>
                <input
                  type="text"
                  value={assignNotes}
                  onChange={(e) => setAssignNotes(e.target.value)}
                  placeholder="Seat preference, special medical notes, etc."
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowAssignModal(false)}
                  className="px-3 py-1.5 border border-slate-200 rounded-lg text-slate-600 hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 bg-amber-600 hover:bg-amber-500 text-white font-semibold rounded-lg cursor-pointer shadow-2xs"
                >
                  Save Subscription
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 2: ADD / EDIT VEHICLE */}
      {showVehicleModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-xl border border-slate-200 max-w-md w-full p-6 space-y-4 max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <Bus className="w-4 h-4 text-amber-600" />
                <span>{editingVehicle ? 'Edit School Bus' : 'Add New Fleet Vehicle'}</span>
              </h3>
              <button onClick={() => setShowVehicleModal(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveVehicle} className="space-y-3 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Plate Number / Code</label>
                  <input
                    type="text"
                    required
                    value={vehPlate}
                    onChange={(e) => setVehPlate(e.target.value)}
                    placeholder="BUS-04 (KDC 102)"
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg font-mono focus:outline-none focus:ring-2 focus:ring-amber-500"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Capacity (Seats)</label>
                  <input
                    type="number"
                    min="5"
                    max="80"
                    required
                    value={vehCapacity}
                    onChange={(e) => setVehCapacity(Number(e.target.value))}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg text-center font-mono focus:outline-none focus:ring-2 focus:ring-amber-500"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Vehicle Model &amp; Type</label>
                <input
                  type="text"
                  required
                  value={vehModel}
                  onChange={(e) => setVehModel(e.target.value)}
                  placeholder="Toyota Coaster 32-Seater"
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Driver Name</label>
                  <input
                    type="text"
                    required
                    value={vehDriver}
                    onChange={(e) => setVehDriver(e.target.value)}
                    placeholder="Patrick Mwamba"
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Driver Phone</label>
                  <input
                    type="text"
                    required
                    value={vehPhone}
                    onChange={(e) => setVehPhone(e.target.value)}
                    placeholder="+260 977 123 456"
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg font-mono focus:outline-none focus:ring-2 focus:ring-amber-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Assigned Route</label>
                  <select
                    value={vehRouteId}
                    onChange={(e) => setVehRouteId(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500"
                  >
                    <option value="">None (Standby Fleet)</option>
                    {routes.map((r) => (
                      <option key={r.route_id} value={r.route_id}>
                        {r.route_name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Operational Status</label>
                  <select
                    value={vehStatus}
                    onChange={(e) => setVehStatus(e.target.value as any)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500"
                  >
                    <option value="active">Active &amp; In Service</option>
                    <option value="maintenance">Under Maintenance</option>
                    <option value="idle">Idle / Standby</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Notes / Service Schedule</label>
                <input
                  type="text"
                  value={vehNotes}
                  onChange={(e) => setVehNotes(e.target.value)}
                  placeholder="Routine maintenance inspection due next month."
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowVehicleModal(false)}
                  className="px-3 py-1.5 border border-slate-200 rounded-lg text-slate-600 hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 bg-amber-600 hover:bg-amber-500 text-white font-semibold rounded-lg cursor-pointer shadow-2xs"
                >
                  {editingVehicle ? 'Update Vehicle' : 'Register Vehicle'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 3: ADD / EDIT ROUTE */}
      {showRouteModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-xl border border-slate-200 max-w-lg w-full p-6 space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <Navigation className="w-4 h-4 text-indigo-600" />
                <span>{editingRoute ? 'Edit Route & Stops' : 'Create New Transport Route'}</span>
              </h3>
              <button onClick={() => setShowRouteModal(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveRoute} className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Route Title</label>
                <input
                  type="text"
                  required
                  value={routeName}
                  onChange={(e) => setRouteName(e.target.value)}
                  placeholder="Route 4: Southern Ridge & Riverside"
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Start Origin Point</label>
                  <input
                    type="text"
                    required
                    value={routeStart}
                    onChange={(e) => setRouteStart(e.target.value)}
                    placeholder="Riverside Gate / Total Station"
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Term Transport Fee (K / Kwacha)</label>
                  <input
                    type="number"
                    required
                    value={routeFee}
                    onChange={(e) => setRouteFee(Number(e.target.value))}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg font-mono text-center focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="font-semibold text-slate-700">Scheduled Stops ({routeStops.length})</label>
                  <button
                    type="button"
                    onClick={handleAddStopToForm}
                    className="text-[11px] font-semibold text-indigo-600 hover:text-indigo-800 flex items-center gap-1 cursor-pointer"
                  >
                    <Plus className="w-3 h-3" />
                    <span>Add Stop</span>
                  </button>
                </div>

                <div className="space-y-2 max-h-48 overflow-y-auto p-2 bg-slate-50 rounded-lg border border-slate-200">
                  {routeStops.map((stop, sIdx) => (
                    <div key={stop.stop_id || sIdx} className="flex items-center gap-2 bg-white p-2 rounded border border-slate-200">
                      <span className="font-mono text-[10px] text-slate-400 w-4">{sIdx + 1}.</span>
                      <input
                        type="text"
                        value={stop.name}
                        onChange={(e) => handleStopFieldChange(sIdx, 'name', e.target.value)}
                        placeholder="Stop name"
                        className="flex-1 px-2 py-1 text-xs border border-slate-200 rounded"
                      />
                      <input
                        type="text"
                        value={stop.pickup_time}
                        onChange={(e) => handleStopFieldChange(sIdx, 'pickup_time', e.target.value)}
                        placeholder="06:45 AM"
                        className="w-18 px-1.5 py-1 text-xs font-mono border border-slate-200 rounded text-center"
                        title="Morning Pick-up Time"
                      />
                      <input
                        type="text"
                        value={stop.dropoff_time}
                        onChange={(e) => handleStopFieldChange(sIdx, 'dropoff_time', e.target.value)}
                        placeholder="16:15 PM"
                        className="w-18 px-1.5 py-1 text-xs font-mono border border-slate-200 rounded text-center"
                        title="Afternoon Drop-off Time"
                      />
                      {routeStops.length > 1 && (
                        <button
                          type="button"
                          onClick={() => handleRemoveStopFromForm(sIdx)}
                          className="text-slate-400 hover:text-rose-600 p-1 cursor-pointer"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowRouteModal(false)}
                  className="px-3 py-1.5 border border-slate-200 rounded-lg text-slate-600 hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white font-semibold rounded-lg cursor-pointer shadow-2xs"
                >
                  {editingRoute ? 'Update Route' : 'Create Route'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
