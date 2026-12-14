import React, { useEffect, useMemo, useState } from 'react';
import {
  Briefcase,
  Camera,
  CheckCircle2,
  Image as ImageIcon,
  Package,
  Plus,
  Trash2,
  Upload,
} from 'lucide-react';
import { dbStore } from '../../services/dbStore';
import { useAuth } from '../../context/AuthContext';
import {
  GalleryAlbum,
  InventoryItem,
  PlacementRecord,
  Student,
} from '../../types';

export type OtherServiceSectionKey = 'placement' | 'inventory' | 'gallery';

interface OtherServicesHubModuleProps {
  section: OtherServiceSectionKey;
  userRole?: 'admin' | 'teacher' | 'student' | 'parent';
}

const fmtZmw = (amount: number): string =>
  `K ${(Number(amount) || 0).toLocaleString('en-ZM', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

const SAFE_IMAGE_DATA_URL_REGEX = /^data:image\/(png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]+$/i;

export const OtherServicesHubModule: React.FC<OtherServicesHubModuleProps> = ({
  section,
  userRole = 'admin',
}) => {
  const { currentUser } = useAuth();
  const isAdmin = userRole === 'admin';
  const actorName = currentUser?.privileges?.full_name || currentUser?.username || 'Administrator';

  const [students, setStudents] = useState<Student[]>(() => dbStore.getStudents());
  const [placements, setPlacements] = useState<PlacementRecord[]>(() => dbStore.getPlacementRecords());
  const [inventory, setInventory] = useState<InventoryItem[]>(() => dbStore.getInventoryItems());
  const [albums, setAlbums] = useState<GalleryAlbum[]>(() => dbStore.getGalleryAlbums(isAdmin));
  const [notice, setNotice] = useState<string | null>(null);

  // Placement form
  const [showPlaceForm, setShowPlaceForm] = useState(false);
  const [plStudentId, setPlStudentId] = useState<string>('');
  const [plGradYear, setPlGradYear] = useState<string>(String(new Date().getFullYear()));
  const [plPathway, setPlPathway] = useState<PlacementRecord['pathway']>('University');
  const [plInstitution, setPlInstitution] = useState('');
  const [plProgram, setPlProgram] = useState('');
  const [plScholarship, setPlScholarship] = useState<PlacementRecord['scholarship_status']>('Self-Sponsored');
  const [plStatus, setPlStatus] = useState<PlacementRecord['status']>('Confirmed');
  const [plNotes, setPlNotes] = useState('');

  // Inventory form
  const [showInvForm, setShowInvForm] = useState(false);
  const [invCode, setInvCode] = useState('');
  const [invName, setInvName] = useState('');
  const [invCategory, setInvCategory] = useState<InventoryItem['category']>('IT & ICT');
  const [invLocation, setInvLocation] = useState('Computer Lab 1');
  const [invQty, setInvQty] = useState('10');
  const [invMin, setInvMin] = useState('3');
  const [invCost, setInvCost] = useState('4500');
  const [invCondition, setInvCondition] = useState<InventoryItem['condition']>('Good');
  const [invCustodian, setInvCustodian] = useState('');
  const [invCatFilter, setInvCatFilter] = useState<string>('all');

  // Gallery form
  const [showAlbumForm, setShowAlbumForm] = useState(false);
  const [galTitle, setGalTitle] = useState('');
  const [galCategory, setGalCategory] = useState<GalleryAlbum['category']>('Events');
  const [galDate, setGalDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [galDesc, setGalDesc] = useState('');
  const [galAudience, setGalAudience] = useState<GalleryAlbum['audience']>('everyone');
  const [photoTargetAlbumId, setPhotoTargetAlbumId] = useState<string | null>(null);
  const [photoCaption, setPhotoCaption] = useState('');
  const [photoDataUrl, setPhotoDataUrl] = useState<string | undefined>(undefined);

  const loadData = () => {
    setStudents(dbStore.getStudents());
    setPlacements(dbStore.getPlacementRecords());
    setInventory(dbStore.getInventoryItems());
    setAlbums(dbStore.getGalleryAlbums(isAdmin));
  };

  useEffect(() => {
    loadData();
    return dbStore.subscribe(loadData);
  }, [isAdmin]);

  useEffect(() => {
    if (!plStudentId && students.length > 0) {
      setPlStudentId(String(students[0].student_id));
    }
  }, [students, plStudentId]);

  const flashNotice = (msg: string) => {
    setNotice(msg);
    window.setTimeout(() => setNotice(null), 4000);
  };

  const inventoryStats = useMemo(() => {
    const totalUnits = inventory.reduce((s, i) => s + i.quantity, 0);
    const totalVal = inventory.reduce((s, i) => s + i.quantity * i.unit_cost_zmw, 0);
    const lowStock = inventory.filter((i) => i.quantity <= i.min_threshold).length;
    return { items: inventory.length, totalUnits, totalVal, lowStock };
  }, [inventory]);

  const handlePhotoFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      flashNotice('Unsupported image format. Use PNG, JPG, GIF, or WEBP.');
      return;
    }
    if (file.size > 6_000_000) {
      flashNotice('Please choose an image smaller than 6 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const rawUrl = typeof reader.result === 'string' ? reader.result : '';
      if (!SAFE_IMAGE_DATA_URL_REGEX.test(rawUrl)) {
        flashNotice('Unsupported image format. Use PNG, JPG, GIF, or WEBP.');
        return;
      }
      const img = new Image();
      img.onload = () => {
        try {
          const maxDim = 960;
          const scale = Math.min(1, maxDim / Math.max(img.width || 1, img.height || 1));
          const w = Math.max(1, Math.round(img.width * scale));
          const h = Math.max(1, Math.round(img.height * scale));
          const canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            setPhotoDataUrl(rawUrl);
            return;
          }
          ctx.drawImage(img, 0, 0, w, h);
          let compressed = canvas.toDataURL('image/webp', 0.8);
          if (!compressed.startsWith('data:image/webp')) {
            compressed = canvas.toDataURL('image/jpeg', 0.8);
          }
          setPhotoDataUrl(SAFE_IMAGE_DATA_URL_REGEX.test(compressed) ? compressed : rawUrl);
        } catch {
          setPhotoDataUrl(rawUrl);
        }
      };
      img.onerror = () => {
        setPhotoDataUrl(rawUrl);
      };
      img.src = rawUrl;
    };
    reader.onerror = () => {
      flashNotice('Failed to read the selected photo. Please try again.');
    };
    reader.readAsDataURL(file);
  };

  const handleAddPlacement = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin || !plStudentId || !plInstitution.trim() || !plProgram.trim()) return;
    const rec = dbStore.addPlacementRecord({
      student_id: Number(plStudentId),
      graduation_year: plGradYear,
      pathway: plPathway,
      institution_name: plInstitution,
      program_name: plProgram,
      scholarship_status: plScholarship,
      status: plStatus,
      counselor_notes: plNotes,
    });
    if (rec) {
      setPlInstitution('');
      setPlProgram('');
      setPlNotes('');
      setShowPlaceForm(false);
      flashNotice(`Recorded ${rec.pathway} placement for ${rec.student_name}.`);
    }
  };

  const handleSaveInventory = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin || !invName.trim()) return;
    const created = dbStore.upsertInventoryItem({
      asset_code: invCode,
      name: invName,
      category: invCategory,
      location: invLocation,
      quantity: Number(invQty) || 0,
      min_threshold: Number(invMin) || 0,
      unit_cost_zmw: Number(invCost) || 0,
      condition: invCondition,
      custodian_name: invCustodian || actorName,
    });
    setInvCode('');
    setInvName('');
    setShowInvForm(false);
    flashNotice(`Saved "${created.name}" (${created.asset_code}) to school inventory.`);
  };

  const handleCreateAlbum = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin || !galTitle.trim()) return;
    const album = dbStore.addGalleryAlbum({
      title: galTitle,
      category: galCategory,
      event_date: galDate,
      description: galDesc || galTitle,
      audience: galAudience,
      status: 'published',
      created_by_name: actorName,
    });
    setGalTitle('');
    setGalDesc('');
    setShowAlbumForm(false);
    flashNotice(`Published gallery album "${album.title}".`);
  };

  const handleAddPhoto = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin || !photoTargetAlbumId || !photoCaption.trim()) return;
    const tones = ['indigo', 'emerald', 'amber', 'sky'];
    const ok = dbStore.addPhotoToGalleryAlbum(photoTargetAlbumId, {
      caption: photoCaption,
      data_url: photoDataUrl,
      accent_tone: tones[Math.floor(Math.random() * tones.length)],
    });
    if (ok) {
      setPhotoCaption('');
      setPhotoDataUrl(undefined);
      setPhotoTargetAlbumId(null);
      flashNotice('Added photo highlight to album.');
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

      {/* 1. PLACEMENT SERVICES */}
      {section === 'placement' && (
        <>
          <div className="bg-white rounded-xl border border-slate-200 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h3 className="text-base font-bold text-slate-900">Career &amp; Tertiary Placement Registry</h3>
              <p className="text-xs text-slate-500">
                Track university admissions, TVET colleges, scholarships, bursaries, and graduate career destinations.
              </p>
            </div>
            {isAdmin && (
              <button
                type="button"
                onClick={() => setShowPlaceForm((v) => !v)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold cursor-pointer shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{showPlaceForm ? 'Close Form' : 'Record Placement'}</span>
              </button>
            )}
          </div>

          {isAdmin && showPlaceForm && (
            <form onSubmit={handleAddPlacement} className="bg-white rounded-xl border border-slate-200 p-5 space-y-4 text-xs">
              <h4 className="text-sm font-bold text-slate-900">Log Learner / Alumni Placement</h4>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <select
                  value={plStudentId}
                  onChange={(e) => setPlStudentId(e.target.value)}
                  className="px-3 py-2 border border-slate-200 rounded-lg bg-white"
                >
                  {students.map((s) => (
                    <option key={s.student_id} value={String(s.student_id)}>
                      {s.first_name} {s.last_name} ({s.admission_no})
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  value={plGradYear}
                  onChange={(e) => setPlGradYear(e.target.value)}
                  placeholder="Graduation / Cohort Year"
                  className="px-3 py-2 border border-slate-200 rounded-lg font-mono"
                />
                <select
                  value={plPathway}
                  onChange={(e) => setPlPathway(e.target.value as PlacementRecord['pathway'])}
                  className="px-3 py-2 border border-slate-200 rounded-lg bg-white"
                >
                  <option value="University">University</option>
                  <option value="College / TVET">College / TVET</option>
                  <option value="Vocational">Vocational</option>
                  <option value="A-Level / Bridging">A-Level / Bridging</option>
                  <option value="Employment">Employment</option>
                </select>
                <input
                  type="text"
                  required
                  value={plInstitution}
                  onChange={(e) => setPlInstitution(e.target.value)}
                  placeholder="Institution / Organization (e.g. UNZA, CBU)"
                  className="px-3 py-2 border border-slate-200 rounded-lg"
                />
                <input
                  type="text"
                  required
                  value={plProgram}
                  onChange={(e) => setPlProgram(e.target.value)}
                  placeholder="Programme / Course (e.g. BSc Computer Science)"
                  className="px-3 py-2 border border-slate-200 rounded-lg"
                />
                <select
                  value={plScholarship}
                  onChange={(e) => setPlScholarship(e.target.value as PlacementRecord['scholarship_status'])}
                  className="px-3 py-2 border border-slate-200 rounded-lg bg-white"
                >
                  <option value="Self-Sponsored">Self-Sponsored</option>
                  <option value="Bursary">Bursary</option>
                  <option value="Partial Aid">Partial Aid</option>
                  <option value="Full Scholarship">Full Scholarship</option>
                </select>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <select
                  value={plStatus}
                  onChange={(e) => setPlStatus(e.target.value as PlacementRecord['status'])}
                  className="px-3 py-2 border border-slate-200 rounded-lg bg-white"
                >
                  <option value="Confirmed">Confirmed</option>
                  <option value="Enrolled">Enrolled</option>
                  <option value="Pending Offer">Pending Offer</option>
                </select>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-semibold cursor-pointer"
                >
                  Save Placement Record
                </button>
              </div>
            </form>
          )}

          <div className="bg-white rounded-xl border border-slate-200 p-5">
            {placements.length === 0 ? (
              <div className="py-10 text-center border border-dashed border-slate-200 rounded-xl space-y-2">
                <Briefcase className="w-8 h-8 text-slate-400 mx-auto" />
                <p className="text-sm font-semibold text-slate-800">No placement records logged yet</p>
                <p className="text-xs text-slate-500">
                  Record university offers, TVET admissions, and scholarship awards for graduating cohorts.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto border border-slate-200 rounded-lg">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold uppercase tracking-wider text-[10px]">
                      <th className="py-2.5 px-3">Learner</th>
                      <th className="py-2.5 px-3">Year &amp; Pathway</th>
                      <th className="py-2.5 px-3">Institution &amp; Programme</th>
                      <th className="py-2.5 px-3">Funding</th>
                      <th className="py-2.5 px-3">Status</th>
                      {isAdmin && <th className="py-2.5 px-3 text-right">Remove</th>}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {placements.map((p) => (
                      <tr key={p.placement_id} className="hover:bg-slate-50/70">
                        <td className="py-2.5 px-3">
                          <div className="font-semibold text-slate-900">{p.student_name}</div>
                          <div className="text-[11px] font-mono text-slate-500">{p.admission_no}</div>
                        </td>
                        <td className="py-2.5 px-3">
                          <div className="font-mono font-semibold text-slate-800">{p.graduation_year}</div>
                          <div className="text-[11px] text-slate-500">{p.pathway}</div>
                        </td>
                        <td className="py-2.5 px-3">
                          <div className="font-semibold text-slate-900">{p.institution_name}</div>
                          <div className="text-[11px] text-slate-500">{p.program_name}</div>
                        </td>
                        <td className="py-2.5 px-3 text-slate-700">{p.scholarship_status}</td>
                        <td className="py-2.5 px-3">
                          <span className="px-2 py-0.5 rounded-md border text-[10px] font-bold uppercase bg-emerald-50 text-emerald-700 border-emerald-200">
                            {p.status}
                          </span>
                        </td>
                        {isAdmin && (
                          <td className="py-2.5 px-3 text-right">
                            <button
                              type="button"
                              onClick={() => {
                                dbStore.deletePlacementRecord(p.placement_id);
                                flashNotice(`Deleted placement for ${p.student_name}.`);
                              }}
                              className="p-1 text-slate-400 hover:text-rose-600 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}

      {/* 2. INVENTORY & SCHOOL STORES */}
      {section === 'inventory' && (
        <>
          <div className="bg-white rounded-xl border border-slate-200 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h3 className="text-base font-bold text-slate-900">School Inventory &amp; Asset Store</h3>
              <p className="text-xs text-slate-500">
                Track ICT equipment, laboratory apparatus, furniture, sports kits, stock levels, and ZMW asset valuation.
              </p>
            </div>
            {isAdmin && (
              <button
                type="button"
                onClick={() => setShowInvForm((v) => !v)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold cursor-pointer shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{showInvForm ? 'Close Form' : 'Add Asset / Stock'}</span>
              </button>
            )}
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="bg-white rounded-xl border border-slate-200 p-4">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">Tracked Assets</div>
              <div className="text-xl font-bold text-slate-900 mt-1 font-mono tabular-nums">{inventoryStats.items}</div>
            </div>
            <div className="bg-white rounded-xl border border-slate-200 p-4">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">Total Units</div>
              <div className="text-xl font-bold text-indigo-700 mt-1 font-mono tabular-nums">{inventoryStats.totalUnits}</div>
            </div>
            <div className="bg-white rounded-xl border border-slate-200 p-4">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">Total Store Value</div>
              <div className="text-xl font-bold text-emerald-700 mt-1 font-mono tabular-nums">{fmtZmw(inventoryStats.totalVal)}</div>
            </div>
            <div className="bg-white rounded-xl border border-slate-200 p-4">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">Low Stock Alerts</div>
              <div className={`text-xl font-bold mt-1 font-mono tabular-nums ${inventoryStats.lowStock > 0 ? 'text-rose-700' : 'text-emerald-700'}`}>
                {inventoryStats.lowStock}
              </div>
            </div>
          </div>

          {isAdmin && showInvForm && (
            <form onSubmit={handleSaveInventory} className="bg-white rounded-xl border border-slate-200 p-5 space-y-4 text-xs">
              <h4 className="text-sm font-bold text-slate-900">Register Inventory Item</h4>
              <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
                <input
                  type="text"
                  value={invCode}
                  onChange={(e) => setInvCode(e.target.value)}
                  placeholder="Asset Code (e.g. ICT-014)"
                  className="px-3 py-2 border border-slate-200 rounded-lg font-mono"
                />
                <input
                  type="text"
                  required
                  value={invName}
                  onChange={(e) => setInvName(e.target.value)}
                  placeholder="Item Name *"
                  className="px-3 py-2 border border-slate-200 rounded-lg"
                />
                <select
                  value={invCategory}
                  onChange={(e) => setInvCategory(e.target.value as InventoryItem['category'])}
                  className="px-3 py-2 border border-slate-200 rounded-lg bg-white"
                >
                  <option value="IT & ICT">IT &amp; ICT</option>
                  <option value="Science Lab">Science Lab</option>
                  <option value="Furniture">Furniture</option>
                  <option value="Sports">Sports</option>
                  <option value="Textbooks">Textbooks</option>
                  <option value="Facilities">Facilities</option>
                </select>
                <input
                  type="text"
                  value={invLocation}
                  onChange={(e) => setInvLocation(e.target.value)}
                  placeholder="Store / Room Location"
                  className="px-3 py-2 border border-slate-200 rounded-lg"
                />
                <input
                  type="number"
                  min={0}
                  value={invQty}
                  onChange={(e) => setInvQty(e.target.value)}
                  placeholder="Qty"
                  className="px-3 py-2 border border-slate-200 rounded-lg font-mono"
                />
                <input
                  type="number"
                  min={0}
                  value={invMin}
                  onChange={(e) => setInvMin(e.target.value)}
                  placeholder="Min Reorder Qty"
                  className="px-3 py-2 border border-slate-200 rounded-lg font-mono"
                />
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  value={invCost}
                  onChange={(e) => setInvCost(e.target.value)}
                  placeholder="Unit Cost (ZMW)"
                  className="px-3 py-2 border border-slate-200 rounded-lg font-mono"
                />
                <select
                  value={invCondition}
                  onChange={(e) => setInvCondition(e.target.value as InventoryItem['condition'])}
                  className="px-3 py-2 border border-slate-200 rounded-lg bg-white"
                >
                  <option value="Good">Good</option>
                  <option value="Needs Repair">Needs Repair</option>
                  <option value="Damaged">Damaged</option>
                  <option value="Retired">Retired</option>
                </select>
              </div>
              <div className="flex items-center justify-between gap-3">
                <input
                  type="text"
                  value={invCustodian}
                  onChange={(e) => setInvCustodian(e.target.value)}
                  placeholder="Custodian / Department Head"
                  className="px-3 py-2 border border-slate-200 rounded-lg max-w-xs w-full"
                />
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-semibold cursor-pointer"
                >
                  Save Asset
                </button>
              </div>
            </form>
          )}

          <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-3">
            <div className="flex items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2 font-bold text-slate-800">
                <Package className="w-4 h-4 text-indigo-600" />
                <span>Asset &amp; Stock Ledger</span>
              </div>
              <select
                value={invCatFilter}
                onChange={(e) => setInvCatFilter(e.target.value)}
                className="px-3 py-1.5 border border-slate-200 rounded-lg bg-white"
              >
                <option value="all">All Categories</option>
                <option value="IT & ICT">IT &amp; ICT</option>
                <option value="Science Lab">Science Lab</option>
                <option value="Furniture">Furniture</option>
                <option value="Sports">Sports</option>
                <option value="Textbooks">Textbooks</option>
                <option value="Facilities">Facilities</option>
              </select>
            </div>
            <div className="overflow-x-auto border border-slate-200 rounded-lg">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold uppercase tracking-wider text-[10px]">
                    <th className="py-2.5 px-3">Code</th>
                    <th className="py-2.5 px-3">Item &amp; Location</th>
                    <th className="py-2.5 px-3">Category</th>
                    <th className="py-2.5 px-3 text-right">Qty</th>
                    <th className="py-2.5 px-3 text-right">Unit Value</th>
                    <th className="py-2.5 px-3">Condition</th>
                    {isAdmin && <th className="py-2.5 px-3 text-right">Actions</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {inventory
                    .filter((item) => invCatFilter === 'all' || item.category === invCatFilter)
                    .map((item) => {
                      const isLow = item.quantity <= item.min_threshold;
                      return (
                        <tr key={item.item_id} className="hover:bg-slate-50/70">
                          <td className="py-2.5 px-3 font-mono font-semibold text-slate-700">{item.asset_code}</td>
                          <td className="py-2.5 px-3">
                            <div className="font-semibold text-slate-900">{item.name}</div>
                            <div className="text-[11px] text-slate-500">
                              {item.location}{item.custodian_name ? ` · ${item.custodian_name}` : ''}
                            </div>
                          </td>
                          <td className="py-2.5 px-3 text-slate-700">{item.category}</td>
                          <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                            <span className={isLow ? 'font-bold text-rose-700' : 'font-semibold text-slate-900'}>
                              {item.quantity}
                            </span>
                            {isLow && (
                              <span className="ml-1.5 px-1.5 py-0.5 rounded-md bg-rose-50 text-rose-700 border border-rose-200 text-[9px] font-bold uppercase">
                                Low
                              </span>
                            )}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-800">
                            {fmtZmw(item.unit_cost_zmw)}
                          </td>
                          <td className="py-2.5 px-3">
                            <span className="px-2 py-0.5 rounded-md border text-[10px] font-bold uppercase bg-slate-50 text-slate-700 border-slate-200">
                              {item.condition}
                            </span>
                          </td>
                          {isAdmin && (
                            <td className="py-2.5 px-3 text-right whitespace-nowrap">
                              <button
                                type="button"
                                onClick={() => {
                                  dbStore.upsertInventoryItem({ ...item, quantity: item.quantity + 1 });
                                }}
                                className="px-2 py-0.5 rounded border border-slate-200 hover:bg-slate-100 text-[11px] font-mono mr-1 cursor-pointer"
                                title="Increment stock"
                              >
                                +1
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  dbStore.upsertInventoryItem({ ...item, quantity: Math.max(0, item.quantity - 1) });
                                }}
                                className="px-2 py-0.5 rounded border border-slate-200 hover:bg-slate-100 text-[11px] font-mono mr-2 cursor-pointer"
                                title="Issue 1 unit"
                              >
                                -1
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  dbStore.deleteInventoryItem(item.item_id);
                                  flashNotice(`Removed "${item.name}" from store.`);
                                }}
                                className="p-1 text-slate-400 hover:text-rose-600 cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </td>
                          )}
                        </tr>
                      );
                    })}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {/* 3. CAMPUS GALLERY */}
      {section === 'gallery' && (
        <>
          <div className="bg-white rounded-xl border border-slate-200 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h3 className="text-base font-bold text-slate-900">Campus Photo Gallery &amp; Event Albums</h3>
              <p className="text-xs text-slate-500">
                Highlights from academic fairs, sports days, graduations, and school life shared with families.
              </p>
            </div>
            {isAdmin && (
              <button
                type="button"
                onClick={() => setShowAlbumForm((v) => !v)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold cursor-pointer shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{showAlbumForm ? 'Close Form' : 'Create Album'}</span>
              </button>
            )}
          </div>

          {isAdmin && showAlbumForm && (
            <form onSubmit={handleCreateAlbum} className="bg-white rounded-xl border border-slate-200 p-5 space-y-3 text-xs">
              <h4 className="text-sm font-bold text-slate-900">New Photo Album</h4>
              <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
                <input
                  type="text"
                  required
                  value={galTitle}
                  onChange={(e) => setGalTitle(e.target.value)}
                  placeholder="Album Title *"
                  className="px-3 py-2 border border-slate-200 rounded-lg"
                />
                <select
                  value={galCategory}
                  onChange={(e) => setGalCategory(e.target.value as GalleryAlbum['category'])}
                  className="px-3 py-2 border border-slate-200 rounded-lg bg-white"
                >
                  <option value="Events">Events</option>
                  <option value="Academics">Academics</option>
                  <option value="Sports">Sports</option>
                  <option value="Campus Life">Campus Life</option>
                  <option value="Graduation">Graduation</option>
                </select>
                <input
                  type="date"
                  value={galDate}
                  onChange={(e) => setGalDate(e.target.value)}
                  className="px-3 py-2 border border-slate-200 rounded-lg font-mono"
                />
                <select
                  value={galAudience}
                  onChange={(e) => setGalAudience(e.target.value as GalleryAlbum['audience'])}
                  className="px-3 py-2 border border-slate-200 rounded-lg bg-white"
                >
                  <option value="everyone">Everyone</option>
                  <option value="parents">Parents</option>
                  <option value="students">Students</option>
                  <option value="staff">Staff Only</option>
                </select>
              </div>
              <input
                type="text"
                value={galDesc}
                onChange={(e) => setGalDesc(e.target.value)}
                placeholder="Short event summary..."
                className="w-full px-3 py-2 border border-slate-200 rounded-lg"
              />
              <div className="flex justify-end">
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-semibold cursor-pointer"
                >
                  Publish Album
                </button>
              </div>
            </form>
          )}

          {isAdmin && photoTargetAlbumId && (
            <form onSubmit={handleAddPhoto} className="bg-white rounded-xl border border-slate-200 p-5 space-y-3 text-xs">
              <div className="flex items-center justify-between">
                <h4 className="text-sm font-bold text-slate-900">Add Photo to Album</h4>
                <button
                  type="button"
                  onClick={() => {
                    setPhotoTargetAlbumId(null);
                    setPhotoDataUrl(undefined);
                  }}
                  className="text-slate-500 hover:text-slate-800 cursor-pointer"
                >
                  Close
                </button>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <input
                  type="text"
                  required
                  value={photoCaption}
                  onChange={(e) => setPhotoCaption(e.target.value)}
                  placeholder="Photo Caption *"
                  className="px-3 py-2 border border-slate-200 rounded-lg"
                />
                <label className="inline-flex items-center gap-2 px-3 py-2 border border-slate-200 rounded-lg cursor-pointer hover:bg-slate-50">
                  <Upload className="w-4 h-4 text-indigo-600" />
                  <span>{photoDataUrl ? 'Photo attached' : 'Upload PNG/JPG (optional, max 1.5MB)'}</span>
                  <input type="file" accept="image/png,image/jpeg,image/webp,image/gif" onChange={handlePhotoFile} className="hidden" />
                </label>
              </div>
              <div className="flex justify-end">
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-semibold cursor-pointer"
                >
                  Add Photo Highlight
                </button>
              </div>
            </form>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {albums.map((album) => (
              <div key={album.album_id} className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2 mb-1">
                      <span className="px-2 py-0.5 rounded-md border text-[10px] font-bold uppercase bg-indigo-50 text-indigo-700 border-indigo-200">
                        {album.category}
                      </span>
                      <span className="font-mono text-[11px] text-slate-500">{album.event_date}</span>
                    </div>
                    <h4 className="text-sm font-bold text-slate-900">{album.title}</h4>
                    <p className="text-xs text-slate-500 mt-0.5">{album.description}</p>
                  </div>
                  {isAdmin && (
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => setPhotoTargetAlbumId(album.album_id)}
                        className="px-2.5 py-1 rounded-lg border border-slate-200 hover:bg-slate-50 text-[11px] font-semibold cursor-pointer inline-flex items-center gap-1"
                      >
                        <Camera className="w-3.5 h-3.5 text-indigo-600" />
                        <span>Add Photo</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          dbStore.deleteGalleryAlbum(album.album_id);
                          flashNotice(`Deleted album "${album.title}".`);
                        }}
                        className="p-1.5 text-slate-400 hover:text-rose-600 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {album.photos.map((ph) => {
                    const toneClass =
                      ph.accent_tone === 'emerald'
                        ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                        : ph.accent_tone === 'amber'
                        ? 'bg-amber-50 border-amber-200 text-amber-900'
                        : ph.accent_tone === 'sky'
                        ? 'bg-sky-50 border-sky-200 text-sky-900'
                        : 'bg-indigo-50 border-indigo-200 text-indigo-900';
                    return (
                      <div key={ph.photo_id} className={`rounded-lg border overflow-hidden ${toneClass}`}>
                        {ph.data_url && SAFE_IMAGE_DATA_URL_REGEX.test(ph.data_url) ? (
                          <img
                            src={ph.data_url}
                            alt={ph.caption}
                            loading="lazy"
                            decoding="async"
                            className="w-full h-32 object-cover"
                          />
                        ) : (
                          <div className="h-24 flex items-center justify-center">
                            <ImageIcon className="w-7 h-7 opacity-40" />
                          </div>
                        )}
                        <div className="px-3 py-2 text-xs font-medium bg-white/80 border-t border-slate-200/60 text-slate-800">
                          {ph.caption}
                        </div>
                      </div>
                    );
                  })}
                  {album.photos.length === 0 && (
                    <div className="col-span-2 py-6 text-center text-xs text-slate-400 border border-dashed border-slate-200 rounded-lg">
                      No photos added to this album yet.
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
};
