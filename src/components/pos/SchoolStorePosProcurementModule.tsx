import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  ClipboardList,
  Minus,
  PackageCheck,
  Plus,
  Printer,
  Receipt,
  Search,
  ShoppingBag,
  Trash2,
  Truck,
  X,
} from 'lucide-react';
import { dbStore } from '../../services/dbStore';
import { apiClient } from '../../services/apiClient';
import { useAuth } from '../../context/AuthContext';
import { computeZraTaxBreakdown } from '../../utils/zraAndUssd';
import {
  InventoryItem,
  PosSaleRecord,
  ProcurementSupplier,
  PurchaseOrderItem,
  PurchaseOrderRecord,
  Student,
} from '../../types';

interface SchoolStorePosProcurementModuleProps {
  userRole?: 'admin' | 'teacher' | 'student' | 'parent';
}

const fmtZmw = (amount: number): string =>
  `K ${(Number(amount) || 0).toLocaleString('en-ZM', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export const SchoolStorePosProcurementModule: React.FC<SchoolStorePosProcurementModuleProps> = ({
  userRole = 'admin',
}) => {
  const { currentUser } = useAuth();
  const canManage = userRole === 'admin';
  const actorName = currentUser?.privileges?.full_name || currentUser?.username || 'Storekeeper';

  const [activeTab, setActiveTab] = useState<'pos' | 'sales' | 'procurement' | 'suppliers'>('pos');
  const [catalog, setCatalog] = useState<InventoryItem[]>(() => dbStore.getPosCatalogItems());
  const [sales, setSales] = useState<PosSaleRecord[]>(() => dbStore.getPosSales());
  const [suppliers, setSuppliers] = useState<ProcurementSupplier[]>(() => dbStore.getSuppliers());
  const [orders, setOrders] = useState<PurchaseOrderRecord[]>(() => dbStore.getPurchaseOrders());
  const [students, setStudents] = useState<Student[]>(() => dbStore.getStudents());
  const [notice, setNotice] = useState<string | null>(null);

  // POS State
  const [posDesk, setPosDesk] = useState<PosSaleRecord['store_desk']>('Uniform Store');
  const [posSearch, setPosSearch] = useState('');
  const [cart, setCart] = useState<Array<{ item: InventoryItem; quantity: number }>>([]);
  const [buyerStudentId, setBuyerStudentId] = useState<string>('');
  const [walkInName, setWalkInName] = useState('Walk-in Parent / Pupil');
  const [payMethod, setPayMethod] = useState<PosSaleRecord['payment_method']>('Cash');
  const [payRef, setPayRef] = useState('');
  const [receiptModalSale, setReceiptModalSale] = useState<PosSaleRecord | null>(null);
  const [fiscalizingId, setFiscalizingId] = useState<string | null>(null);

  // Quick Add Retail Item
  const [showAddRetail, setShowAddRetail] = useState(false);
  const [newSkuName, setNewSkuName] = useState('');
  const [newSkuCategory, setNewSkuCategory] = useState<InventoryItem['category']>('Uniforms');
  const [newSkuCost, setNewSkuCost] = useState('120');
  const [newSkuPrice, setNewSkuPrice] = useState('180');
  const [newSkuQty, setNewSkuQty] = useState('30');
  const [newSkuTax, setNewSkuTax] = useState<'exempt' | 'standard_vat'>('standard_vat');

  // Purchase Order Form
  const [showPoForm, setShowPoForm] = useState(false);
  const [poSupplierId, setPoSupplierId] = useState('');
  const [poExpectedDate, setPoExpectedDate] = useState('');
  const [poItemName, setPoItemName] = useState('');
  const [poItemCategory, setPoItemCategory] = useState<InventoryItem['category']>('Uniforms');
  const [poItemQty, setPoItemQty] = useState('25');
  const [poItemCost, setPoItemCost] = useState('150');
  const [poDraftItems, setPoDraftItems] = useState<PurchaseOrderItem[]>([]);
  const [poNotes, setPoNotes] = useState('');

  // Supplier Form
  const [showSupplierForm, setShowSupplierForm] = useState(false);
  const [supName, setSupName] = useState('');
  const [supCategory, setSupCategory] = useState('Uniforms & Textiles');
  const [supTpin, setSupTpin] = useState('');
  const [supContact, setSupContact] = useState('');
  const [supPhone, setSupPhone] = useState('');
  const [supTerms, setSupTerms] = useState('Net 14 Days');

  const reload = () => {
    setCatalog(dbStore.getPosCatalogItems());
    setSales(dbStore.getPosSales());
    setSuppliers(dbStore.getSuppliers());
    setOrders(dbStore.getPurchaseOrders());
    setStudents(dbStore.getStudents());
  };

  useEffect(() => {
    reload();
    return dbStore.subscribe(reload);
  }, []);

  useEffect(() => {
    if (!poSupplierId && suppliers.length > 0) {
      setPoSupplierId(suppliers[0].supplier_id);
    }
  }, [suppliers, poSupplierId]);

  const flashNotice = (msg: string) => {
    setNotice(msg);
    window.setTimeout(() => setNotice(null), 4500);
  };

  const filteredCatalog = useMemo(() => {
    const q = posSearch.trim().toLowerCase();
    return catalog.filter((item) => {
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        item.asset_code.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q)
      );
    });
  }, [catalog, posSearch]);

  const cartTotals = useMemo(() => {
    return computeZraTaxBreakdown(
      cart.map((c) => ({
        amount_zmw: (Number(c.item.selling_price_zmw ?? c.item.unit_cost_zmw) || 0) * c.quantity,
        tax_category: c.item.tax_category || 'standard_vat',
      }))
    );
  }, [cart]);

  const addToCart = (item: InventoryItem) => {
    if (item.quantity <= 0) {
      flashNotice(`"${item.name}" is out of stock.`);
      return;
    }
    setCart((prev) => {
      const idx = prev.findIndex((c) => c.item.item_id === item.item_id);
      if (idx !== -1) {
        const nextQty = Math.min(item.quantity, prev[idx].quantity + 1);
        return prev.map((c, i) => (i === idx ? { ...c, quantity: nextQty } : c));
      }
      return [...prev, { item, quantity: 1 }];
    });
  };

  const adjustCartQty = (itemId: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((c) => {
          if (c.item.item_id !== itemId) return c;
          const next = Math.min(c.item.quantity, c.quantity + delta);
          return next <= 0 ? null : { ...c, quantity: next };
        })
        .filter((x): x is { item: InventoryItem; quantity: number } => Boolean(x))
    );
  };

  const handleCheckout = async (e: React.FormEvent) => {
    e.preventDefault();
    if (cart.length === 0) return;
    if (payMethod === 'Student Fee Ledger' && !buyerStudentId) {
      flashNotice('Select a learner to bill purchases directly onto their Fee Ledger.');
      return;
    }
    const result = dbStore.recordPosSale({
      store_desk: posDesk,
      student_id: buyerStudentId ? Number(buyerStudentId) : null,
      buyer_name: walkInName,
      cart: cart.map((c) => ({ item_id: c.item.item_id, quantity: c.quantity })),
      payment_method: payMethod,
      reference_no: payRef || undefined,
      served_by: actorName,
    });
    if (result.error || !result.sale) {
      flashNotice(result.error || 'Could not complete checkout.');
      return;
    }
    setCart([]);
    setPayRef('');
    setReceiptModalSale(result.sale);
    flashNotice(`Receipt ${result.sale.receipt_no} completed (${fmtZmw(result.sale.total_zmw)}).`);
  };

  const handleFiscalizePosSale = async (sale: PosSaleRecord) => {
    setFiscalizingId(sale.sale_id);
    const settings = dbStore.getFinanceGatewaySettings();
    const res = await apiClient.fiscalizeZraInvoice({
      source_type: 'pos_sale',
      source_id: sale.sale_id,
      customer_name: sale.buyer_name,
      tpin: settings.zra_tpin,
      branch_id: settings.zra_branch_id,
      device_serial: settings.zra_device_serial,
      lines: sale.items.map((it) => ({
        description: it.name,
        amount_zmw: it.line_total_zmw,
        tax_category: it.tax_category,
      })),
    });
    setFiscalizingId(null);
    if (res.success && res.invoice) {
      dbStore.recordZraFiscalInvoice(res.invoice);
      if (receiptModalSale?.sale_id === sale.sale_id) {
        setReceiptModalSale({
          ...sale,
          zra_invoice_id: res.invoice.fiscal_id,
          zra_receipt_no: res.invoice.zra_receipt_no,
        });
      }
      flashNotice(res.message || `ZRA Receipt ${res.invoice.zra_receipt_no} issued.`);
    } else {
      flashNotice(res.message || 'ZRA fiscalization request could not reach backend server.');
    }
  };

  const handleAddRetailSku = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSkuName.trim()) return;
    dbStore.upsertInventoryItem({
      asset_code: `POS-${Math.floor(1000 + Math.random() * 9000)}`,
      name: newSkuName.trim(),
      category: newSkuCategory,
      location: newSkuCategory === 'Uniforms' ? 'School Uniform Store' : newSkuCategory === 'Tuckshop & Canteen' ? 'Campus Tuckshop' : 'School Bookshop',
      quantity: Math.max(0, Number(newSkuQty) || 0),
      min_threshold: 10,
      unit_cost_zmw: Math.max(0, Number(newSkuCost) || 0),
      selling_price_zmw: Math.max(0, Number(newSkuPrice) || 0),
      pos_enabled: true,
      tax_category: newSkuTax,
      condition: 'Good',
      custodian_name: actorName,
    });
    setShowAddRetail(false);
    setNewSkuName('');
    flashNotice('New retail POS item added to store inventory.');
  };

  const handleAddPoLine = () => {
    if (!poItemName.trim()) return;
    const qty = Math.max(1, Number(poItemQty) || 1);
    const cost = Math.max(0, Number(poItemCost) || 0);
    setPoDraftItems((prev) => [
      ...prev,
      {
        item_name: poItemName.trim(),
        category: poItemCategory,
        quantity_ordered: qty,
        unit_cost_zmw: cost,
        line_total_zmw: Number((qty * cost).toFixed(2)),
      },
    ]);
    setPoItemName('');
  };

  const handleCreatePo = (e: React.FormEvent) => {
    e.preventDefault();
    if (!poSupplierId || poDraftItems.length === 0) return;
    const po = dbStore.upsertPurchaseOrder({
      supplier_id: poSupplierId,
      order_date: new Date().toISOString().split('T')[0],
      expected_date: poExpectedDate || undefined,
      items: poDraftItems,
      status: 'Submitted',
      requested_by: actorName,
      notes: poNotes,
    });
    if (po) {
      setShowPoForm(false);
      setPoDraftItems([]);
      setPoNotes('');
      flashNotice(`Purchase Order ${po.po_number} created (${fmtZmw(po.total_amount_zmw)}).`);
    }
  };

  const handleSaveSupplier = (e: React.FormEvent) => {
    e.preventDefault();
    if (!supName.trim() || !supPhone.trim()) return;
    const sup = dbStore.upsertSupplier({
      name: supName,
      category: supCategory,
      tpin: supTpin || undefined,
      contact_person: supContact || supName,
      phone: supPhone,
      payment_terms: supTerms,
      status: 'active',
    });
    setShowSupplierForm(false);
    setSupName('');
    setSupTpin('');
    setSupContact('');
    setSupPhone('');
    flashNotice(`Supplier "${sup.name}" saved.`);
  };

  const todaySalesTotal = useMemo(() => {
    const today = new Date().toISOString().split('T')[0];
    return sales
      .filter((s) => s.sold_at.startsWith(today))
      .reduce((sum, s) => sum + s.total_zmw, 0);
  }, [sales]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-slate-200 pb-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900 tracking-tight flex items-center gap-2">
            <ShoppingBag className="w-5 h-5 text-slate-800 shrink-0" />
            Uniform, Bookshop POS &amp; Procurement
          </h2>
          <p className="text-sm text-slate-500 mt-0.5">
            Point-of-sale counter with fee-ledger billing, ZRA tax breakdown, purchase orders, and stock receipts.
          </p>
        </div>
        <div className="flex items-center gap-3 text-xs text-slate-600 tabular-nums shrink-0">
          <span>Today Sales: <strong className="text-slate-900">{fmtZmw(todaySalesTotal)}</strong></span>
          <span>·</span>
          <span>Open POs: <strong className="text-slate-900">{orders.filter((o) => o.status !== 'Received' && o.status !== 'Cancelled').length}</strong></span>
        </div>
      </div>

      {notice && (
        <div className="flex items-center justify-between gap-3 px-4 py-2.5 rounded-lg border border-emerald-200 bg-emerald-50 text-emerald-900 text-xs font-medium">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{notice}</span>
          </div>
          <button type="button" onClick={() => setNotice(null)} className="text-emerald-700">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Navigation Tabs */}
      <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-1">
        {(
          [
            { id: 'pos', label: 'Cashier POS' },
            { id: 'sales', label: `Receipts Ledger (${sales.length})` },
            { id: 'procurement', label: `Purchase Orders (${orders.length})` },
            { id: 'suppliers', label: `Suppliers (${suppliers.length})` },
          ] as const
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setActiveTab(t.id)}
            className={`px-3 py-1.5 rounded-md text-xs font-semibold whitespace-nowrap transition-colors ${
              activeTab === t.id
                ? 'bg-white text-slate-900 shadow-xs border border-slate-200'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* TAB 1: CASHIER POS */}
      {activeTab === 'pos' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Catalog */}
          <div className="lg:col-span-7 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="relative flex-1 min-w-[200px]">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={posSearch}
                  onChange={(e) => setPosSearch(e.target.value)}
                  placeholder="Search uniforms, books, stationery, SKU..."
                  className="w-full pl-8 pr-3 py-2 text-xs border border-slate-200 rounded-lg bg-white"
                />
              </div>
              {canManage && (
                <button
                  type="button"
                  onClick={() => setShowAddRetail((v) => !v)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-800 hover:bg-slate-50 whitespace-nowrap"
                >
                  <Plus className="w-3.5 h-3.5" /> Add Store Item
                </button>
              )}
            </div>

            {showAddRetail && canManage && (
              <form onSubmit={handleAddRetailSku} className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <input
                    type="text"
                    value={newSkuName}
                    onChange={(e) => setNewSkuName(e.target.value)}
                    required
                    placeholder="Item Name (e.g. Tracksuit Set)"
                    className="sm:col-span-2 px-3 py-2 text-xs border border-slate-200 rounded-lg"
                  />
                  <select
                    value={newSkuCategory}
                    onChange={(e) => setNewSkuCategory(e.target.value as InventoryItem['category'])}
                    className="px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white"
                  >
                    <option value="Uniforms">Uniforms</option>
                    <option value="Stationery & Bookshop">Stationery &amp; Bookshop</option>
                    <option value="Tuckshop & Canteen">Tuckshop &amp; Canteen</option>
                    <option value="Textbooks">Textbooks</option>
                  </select>
                  <input
                    type="number"
                    min={0}
                    step="0.01"
                    value={newSkuCost}
                    onChange={(e) => setNewSkuCost(e.target.value)}
                    placeholder="Cost ZMW"
                    className="px-3 py-2 text-xs border border-slate-200 rounded-lg tabular-nums"
                  />
                  <input
                    type="number"
                    min={0}
                    step="0.01"
                    value={newSkuPrice}
                    onChange={(e) => setNewSkuPrice(e.target.value)}
                    placeholder="Selling Price ZMW"
                    className="px-3 py-2 text-xs border border-slate-200 rounded-lg tabular-nums"
                  />
                  <div className="flex gap-2">
                    <input
                      type="number"
                      min={0}
                      value={newSkuQty}
                      onChange={(e) => setNewSkuQty(e.target.value)}
                      placeholder="Qty"
                      className="w-20 px-2.5 py-2 text-xs border border-slate-200 rounded-lg tabular-nums"
                    />
                    <select
                      value={newSkuTax}
                      onChange={(e) => setNewSkuTax(e.target.value as 'exempt' | 'standard_vat')}
                      className="flex-1 px-2 py-2 text-xs border border-slate-200 rounded-lg bg-white"
                    >
                      <option value="standard_vat">VAT 16%</option>
                      <option value="exempt">Exempt</option>
                    </select>
                  </div>
                </div>
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setShowAddRetail(false)}
                    className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700"
                  >
                    Cancel
                  </button>
                  <button type="submit" className="px-3.5 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-semibold">
                    Save Item
                  </button>
                </div>
              </form>
            )}

            <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-100">
              {filteredCatalog.length === 0 ? (
                <div className="p-8 text-center text-xs text-slate-500">No store items match your search.</div>
              ) : (
                filteredCatalog.map((item) => {
                  const price = Number(item.selling_price_zmw ?? item.unit_cost_zmw) || 0;
                  return (
                    <div key={item.item_id} className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-slate-50/70">
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-slate-900 truncate">{item.name}</div>
                        <div className="text-[11px] text-slate-500 font-mono">
                          {item.asset_code} · {item.category} · Stock: <span className="tabular-nums font-semibold text-slate-700">{item.quantity}</span>
                        </div>
                      </div>
                      <div className="flex items-center gap-3 shrink-0">
                        <span className="text-xs font-bold font-mono text-slate-900 tabular-nums">{fmtZmw(price)}</span>
                        <button
                          type="button"
                          onClick={() => addToCart(item)}
                          disabled={item.quantity <= 0}
                          className="px-3 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 disabled:opacity-40"
                        >
                          Add
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Checkout Cart */}
          <form onSubmit={handleCheckout} className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 space-y-4 h-fit">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                <Receipt className="w-4 h-4 text-slate-600" /> Current Checkout
              </h3>
              <select
                value={posDesk}
                onChange={(e) => setPosDesk(e.target.value as PosSaleRecord['store_desk'])}
                className="px-2.5 py-1 text-xs border border-slate-200 rounded-md bg-slate-50 text-slate-800"
              >
                <option value="Uniform Store">Uniform Store</option>
                <option value="Bookshop">Bookshop</option>
                <option value="Tuckshop">Tuckshop</option>
                <option value="General POS">General POS</option>
              </select>
            </div>

            {cart.length === 0 ? (
              <div className="py-8 text-center text-xs text-slate-400">
                Select items on the left to build a receipt.
              </div>
            ) : (
              <div className="divide-y divide-slate-100 max-h-60 overflow-y-auto">
                {cart.map(({ item, quantity }) => {
                  const unitPrice = Number(item.selling_price_zmw ?? item.unit_cost_zmw) || 0;
                  return (
                    <div key={item.item_id} className="py-2.5 flex items-center justify-between gap-2 text-xs">
                      <div className="min-w-0">
                        <div className="font-medium text-slate-900 truncate">{item.name}</div>
                        <div className="text-[11px] text-slate-500 font-mono tabular-nums">
                          {fmtZmw(unitPrice)} × {quantity}
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => adjustCartQty(item.item_id, -1)}
                          className="p-1 rounded border border-slate-200 hover:bg-slate-100"
                        >
                          <Minus className="w-3 h-3" />
                        </button>
                        <span className="w-6 text-center font-mono tabular-nums">{quantity}</span>
                        <button
                          type="button"
                          onClick={() => adjustCartQty(item.item_id, 1)}
                          className="p-1 rounded border border-slate-200 hover:bg-slate-100"
                        >
                          <Plus className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            <div className="space-y-2.5 pt-2 border-t border-slate-100 text-xs">
              <div>
                <label className="block font-medium text-slate-600 mb-1">Link Learner (Required for Fee Ledger Billing)</label>
                <select
                  value={buyerStudentId}
                  onChange={(e) => setBuyerStudentId(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white text-slate-900"
                >
                  <option value="">Walk-in Customer (No Student Ledger)</option>
                  {students.map((s) => (
                    <option key={s.student_id} value={s.student_id}>
                      {s.first_name} {s.last_name} ({s.admission_no})
                    </option>
                  ))}
                </select>
              </div>

              {!buyerStudentId && (
                <div>
                  <label className="block font-medium text-slate-600 mb-1">Buyer Name</label>
                  <input
                    type="text"
                    value={walkInName}
                    onChange={(e) => setWalkInName(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white"
                  />
                </div>
              )}

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block font-medium text-slate-600 mb-1">Payment Method</label>
                  <select
                    value={payMethod}
                    onChange={(e) => setPayMethod(e.target.value as PosSaleRecord['payment_method'])}
                    className="w-full px-2.5 py-2 border border-slate-200 rounded-lg bg-white"
                  >
                    <option value="Cash">Cash</option>
                    <option value="MTN Mobile Money">MTN Mobile Money</option>
                    <option value="Airtel Money">Airtel Money</option>
                    <option value="Zamtel Kwacha">Zamtel Kwacha</option>
                    <option value="Student Fee Ledger">Charge Student Fee Ledger</option>
                  </select>
                </div>
                <div>
                  <label className="block font-medium text-slate-600 mb-1">Reference (Optional)</label>
                  <input
                    type="text"
                    value={payRef}
                    onChange={(e) => setPayRef(e.target.value)}
                    placeholder="MoMo / Receipt Ref"
                    className="w-full px-2.5 py-2 border border-slate-200 rounded-lg bg-white"
                  />
                </div>
              </div>
            </div>

            <div className="border-t border-slate-200 pt-3 space-y-1 text-xs">
              <div className="flex justify-between text-slate-500">
                <span>Subtotal (Excl. VAT)</span>
                <span className="font-mono tabular-nums">{fmtZmw(cartTotals.subtotal_zmw)}</span>
              </div>
              <div className="flex justify-between text-slate-500">
                <span>VAT (16% Standard)</span>
                <span className="font-mono tabular-nums">{fmtZmw(cartTotals.vat_amount_zmw)}</span>
              </div>
              <div className="flex justify-between text-sm font-bold text-slate-900 pt-1">
                <span>Total Due</span>
                <span className="font-mono tabular-nums">{fmtZmw(cartTotals.total_zmw)}</span>
              </div>
            </div>

            <button
              type="submit"
              disabled={cart.length === 0}
              className="w-full py-2.5 rounded-lg bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 disabled:opacity-40"
            >
              Complete Sale &amp; Issue Receipt
            </button>
          </form>
        </div>
      )}

      {/* TAB 2: RECEIPTS LEDGER */}
      {activeTab === 'sales' && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          {sales.length === 0 ? (
            <div className="p-10 text-center space-y-2">
              <Receipt className="w-8 h-8 text-slate-300 mx-auto" />
              <p className="text-sm font-semibold text-slate-800">No store POS receipts recorded yet</p>
              <p className="text-xs text-slate-500">Completed uniform, bookshop, and tuckshop sales appear here with ZRA fiscal status.</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    <th className="py-2.5 px-4">Receipt / Desk</th>
                    <th className="py-2.5 px-4">Buyer</th>
                    <th className="py-2.5 px-4">Items</th>
                    <th className="py-2.5 px-4">Payment</th>
                    <th className="py-2.5 px-4 text-right">Total</th>
                    <th className="py-2.5 px-4 text-right">ZRA &amp; Print</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {sales.map((sale) => (
                    <tr key={sale.sale_id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4 whitespace-nowrap">
                        <div className="font-mono font-semibold text-slate-900">{sale.receipt_no}</div>
                        <div className="text-slate-500">{sale.store_desk} · {sale.sold_at.slice(0, 10)}</div>
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-medium text-slate-900">{sale.buyer_name}</div>
                        {sale.admission_no && <div className="text-slate-500 font-mono">{sale.admission_no}</div>}
                      </td>
                      <td className="py-3 px-4 text-slate-600 max-w-xs truncate">
                        {sale.items.map((it) => `${it.quantity}× ${it.name}`).join(', ')}
                      </td>
                      <td className="py-3 px-4 text-slate-700">
                        {sale.payment_method}
                        {sale.zra_receipt_no && (
                          <div className="text-[11px] font-mono text-emerald-700">ZRA: {sale.zra_receipt_no}</div>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right font-mono font-bold tabular-nums text-slate-900">
                        {fmtZmw(sale.total_zmw)}
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        {!sale.zra_receipt_no && canManage && (
                          <button
                            type="button"
                            disabled={fiscalizingId === sale.sale_id}
                            onClick={() => handleFiscalizePosSale(sale)}
                            className="px-2.5 py-1 rounded border border-slate-200 text-[11px] font-semibold text-slate-700 hover:bg-slate-100 mr-1.5"
                          >
                            {fiscalizingId === sale.sale_id ? 'Fiscalizing...' : 'Fiscalize ZRA'}
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setReceiptModalSale(sale)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-slate-200 text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
                        >
                          <Printer className="w-3 h-3" /> View
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* TAB 3: PROCUREMENT / PURCHASE ORDERS */}
      {activeTab === 'procurement' && (
        <div className="space-y-4">
          {canManage && (
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setShowPoForm((v) => !v)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800"
              >
                <Plus className="w-3.5 h-3.5" /> Create Purchase Order
              </button>
            </div>
          )}

          {showPoForm && canManage && (
            <form onSubmit={handleCreatePo} className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <h3 className="text-sm font-bold text-slate-900">New Requisition / Purchase Order</h3>
                <button type="button" onClick={() => setShowPoForm(false)} className="text-slate-400">
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                <div>
                  <label className="block font-medium text-slate-600 mb-1">Supplier</label>
                  <select
                    value={poSupplierId}
                    onChange={(e) => setPoSupplierId(e.target.value)}
                    required
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white"
                  >
                    {suppliers.map((s) => (
                      <option key={s.supplier_id} value={s.supplier_id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-medium text-slate-600 mb-1">Expected Delivery</label>
                  <input
                    type="date"
                    value={poExpectedDate}
                    onChange={(e) => setPoExpectedDate(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg tabular-nums"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-600 mb-1">Notes</label>
                  <input
                    type="text"
                    value={poNotes}
                    onChange={(e) => setPoNotes(e.target.value)}
                    placeholder="Term 2 restock batch"
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-5 gap-2 items-end text-xs">
                <div className="sm:col-span-2">
                  <label className="block font-medium text-slate-600 mb-1">Line Item Name</label>
                  <input
                    type="text"
                    value={poItemName}
                    onChange={(e) => setPoItemName(e.target.value)}
                    placeholder="e.g. School Blazers (Size L)"
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-600 mb-1">Category</label>
                  <select
                    value={poItemCategory}
                    onChange={(e) => setPoItemCategory(e.target.value as InventoryItem['category'])}
                    className="w-full px-2.5 py-2 border border-slate-200 rounded-lg bg-white"
                  >
                    <option value="Uniforms">Uniforms</option>
                    <option value="Stationery & Bookshop">Stationery &amp; Bookshop</option>
                    <option value="Textbooks">Textbooks</option>
                    <option value="Science Lab">Science Lab</option>
                    <option value="IT & ICT">IT &amp; ICT</option>
                    <option value="Facilities">Facilities</option>
                  </select>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block font-medium text-slate-600 mb-1">Qty</label>
                    <input
                      type="number"
                      min={1}
                      value={poItemQty}
                      onChange={(e) => setPoItemQty(e.target.value)}
                      className="w-full px-2.5 py-2 border border-slate-200 rounded-lg tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block font-medium text-slate-600 mb-1">Unit ZMW</label>
                    <input
                      type="number"
                      min={0}
                      value={poItemCost}
                      onChange={(e) => setPoItemCost(e.target.value)}
                      className="w-full px-2.5 py-2 border border-slate-200 rounded-lg tabular-nums"
                    />
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleAddPoLine}
                  className="px-3 py-2 rounded-lg border border-slate-300 bg-slate-50 font-semibold text-slate-800 hover:bg-slate-100"
                >
                  + Add Line
                </button>
              </div>

              {poDraftItems.length > 0 && (
                <div className="border border-slate-200 rounded-lg divide-y divide-slate-100 text-xs">
                  {poDraftItems.map((it, idx) => (
                    <div key={`${it.item_name}-${idx}`} className="flex items-center justify-between px-3 py-2">
                      <span>{it.quantity_ordered} × {it.item_name} ({it.category})</span>
                      <div className="flex items-center gap-3">
                        <span className="font-mono font-semibold tabular-nums">{fmtZmw(it.line_total_zmw)}</span>
                        <button
                          type="button"
                          onClick={() => setPoDraftItems((prev) => prev.filter((_, i) => i !== idx))}
                          className="text-slate-400 hover:text-rose-600"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="submit"
                  disabled={poDraftItems.length === 0}
                  className="px-4 py-2 rounded-lg bg-slate-900 text-white text-xs font-semibold disabled:opacity-40"
                >
                  Submit Purchase Order
                </button>
              </div>
            </form>
          )}

          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            {orders.length === 0 ? (
              <div className="p-10 text-center space-y-2">
                <ClipboardList className="w-8 h-8 text-slate-300 mx-auto" />
                <p className="text-sm font-semibold text-slate-800">No purchase orders created yet</p>
                <p className="text-xs text-slate-500">Raise POs for uniforms, stationery, or lab supplies and receive stock directly into Inventory.</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                      <th className="py-2.5 px-4">PO Number</th>
                      <th className="py-2.5 px-4">Supplier</th>
                      <th className="py-2.5 px-4">Items Summary</th>
                      <th className="py-2.5 px-4 text-right">Total</th>
                      <th className="py-2.5 px-4">Status</th>
                      {canManage && <th className="py-2.5 px-4 text-right">Goods Receipt</th>}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-xs">
                    {orders.map((po) => (
                      <tr key={po.po_id} className="hover:bg-slate-50/70">
                        <td className="py-3 px-4 font-mono font-semibold text-slate-900 whitespace-nowrap">
                          {po.po_number}
                          <div className="text-[11px] text-slate-500 font-normal">{po.order_date}</div>
                        </td>
                        <td className="py-3 px-4 font-medium text-slate-800">{po.supplier_name}</td>
                        <td className="py-3 px-4 text-slate-600 max-w-xs truncate">
                          {po.items.map((i) => `${i.quantity_ordered}× ${i.item_name}`).join(', ')}
                        </td>
                        <td className="py-3 px-4 text-right font-mono font-bold tabular-nums text-slate-900">
                          {fmtZmw(po.total_amount_zmw)}
                        </td>
                        <td className="py-3 px-4">
                          <span className={`font-semibold ${po.status === 'Received' ? 'text-emerald-700' : 'text-amber-700'}`}>
                            {po.status}
                          </span>
                          {po.received_date && <div className="text-[11px] text-slate-500">{po.received_date}</div>}
                        </td>
                        {canManage && (
                          <td className="py-3 px-4 text-right whitespace-nowrap">
                            {po.status !== 'Received' && po.status !== 'Cancelled' ? (
                              <button
                                type="button"
                                onClick={() => {
                                  dbStore.receivePurchaseOrder(po.po_id, {
                                    approvedBy: actorName,
                                    recordAsExpense: true,
                                  });
                                  flashNotice(`${po.po_number} marked Received — inventory stock & school expense updated.`);
                                }}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-slate-900 text-white text-[11px] font-semibold hover:bg-slate-800"
                              >
                                <PackageCheck className="w-3.5 h-3.5" /> Receive into Stock
                              </button>
                            ) : (
                              <span className="text-slate-400">Stocked</span>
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
        </div>
      )}

      {/* TAB 4: SUPPLIERS */}
      {activeTab === 'suppliers' && (
        <div className="space-y-4">
          {canManage && (
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setShowSupplierForm((v) => !v)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800"
              >
                <Plus className="w-3.5 h-3.5" /> Add Supplier
              </button>
            </div>
          )}

          {showSupplierForm && canManage && (
            <form onSubmit={handleSaveSupplier} className="bg-white border border-slate-200 rounded-xl p-4 space-y-3 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <input
                  type="text"
                  value={supName}
                  onChange={(e) => setSupName(e.target.value)}
                  required
                  placeholder="Vendor / Company Name *"
                  className="px-3 py-2 border border-slate-200 rounded-lg"
                />
                <input
                  type="text"
                  value={supCategory}
                  onChange={(e) => setSupCategory(e.target.value)}
                  placeholder="Supply Category"
                  className="px-3 py-2 border border-slate-200 rounded-lg"
                />
                <input
                  type="text"
                  value={supTpin}
                  onChange={(e) => setSupTpin(e.target.value)}
                  placeholder="ZRA TPIN (Optional)"
                  className="px-3 py-2 border border-slate-200 rounded-lg font-mono"
                />
                <input
                  type="text"
                  value={supContact}
                  onChange={(e) => setSupContact(e.target.value)}
                  placeholder="Contact Person"
                  className="px-3 py-2 border border-slate-200 rounded-lg"
                />
                <input
                  type="text"
                  value={supPhone}
                  onChange={(e) => setSupPhone(e.target.value)}
                  required
                  placeholder="Phone Number *"
                  className="px-3 py-2 border border-slate-200 rounded-lg"
                />
                <input
                  type="text"
                  value={supTerms}
                  onChange={(e) => setSupTerms(e.target.value)}
                  placeholder="Payment Terms (e.g. Net 14)"
                  className="px-3 py-2 border border-slate-200 rounded-lg"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setShowSupplierForm(false)} className="px-3 py-1.5 border border-slate-200 rounded-lg">
                  Cancel
                </button>
                <button type="submit" className="px-4 py-1.5 rounded-lg bg-slate-900 text-white font-semibold">
                  Save Supplier
                </button>
              </div>
            </form>
          )}

          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    <th className="py-2.5 px-4">Supplier</th>
                    <th className="py-2.5 px-4">Category</th>
                    <th className="py-2.5 px-4">TPIN</th>
                    <th className="py-2.5 px-4">Contact</th>
                    <th className="py-2.5 px-4">Terms</th>
                    {canManage && <th className="py-2.5 px-4 text-right">Remove</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {suppliers.map((sup) => (
                    <tr key={sup.supplier_id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4 font-semibold text-slate-900 flex items-center gap-2">
                        <Truck className="w-3.5 h-3.5 text-slate-400" />
                        {sup.name}
                      </td>
                      <td className="py-3 px-4 text-slate-600">{sup.category}</td>
                      <td className="py-3 px-4 font-mono text-slate-700">{sup.tpin || '—'}</td>
                      <td className="py-3 px-4 text-slate-700">
                        {sup.contact_person} · <span className="font-mono">{sup.phone}</span>
                      </td>
                      <td className="py-3 px-4 text-slate-600">{sup.payment_terms || 'Standard'}</td>
                      {canManage && (
                        <td className="py-3 px-4 text-right">
                          <button
                            type="button"
                            onClick={() => {
                              dbStore.deleteSupplier(sup.supplier_id);
                              flashNotice(`Removed supplier "${sup.name}".`);
                            }}
                            className="p-1 text-slate-400 hover:text-rose-600"
                            aria-label="Delete supplier"
                          >
                            <Trash2 className="w-3.5 h-3.5 inline" />
                          </button>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* POS Receipt Modal */}
      {receiptModalSale && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
          <div className="bg-white border border-slate-200 rounded-xl w-full max-w-md p-6 space-y-4">
            <div className="flex items-start justify-between border-b border-slate-200 pb-3">
              <div>
                <p className="text-[11px] uppercase tracking-wider font-semibold text-slate-500">{receiptModalSale.store_desk} Receipt</p>
                <h3 className="text-base font-bold text-slate-900 font-mono">{receiptModalSale.receipt_no}</h3>
              </div>
              <button type="button" onClick={() => setReceiptModalSale(null)} className="text-slate-400 hover:text-slate-700 print:hidden">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-1 text-xs text-slate-700">
              <div className="flex justify-between">
                <span className="text-slate-500">Buyer</span>
                <span className="font-semibold text-slate-900">{receiptModalSale.buyer_name}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Payment</span>
                <span>{receiptModalSale.payment_method}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Date</span>
                <span className="font-mono tabular-nums">{receiptModalSale.sold_at.slice(0, 16).replace('T', ' ')}</span>
              </div>
            </div>

            <div className="border-y border-slate-200 py-2 divide-y divide-slate-100 text-xs">
              {receiptModalSale.items.map((it) => (
                <div key={it.item_id} className="py-1.5 flex justify-between">
                  <span>{it.quantity}× {it.name}</span>
                  <span className="font-mono tabular-nums font-medium">{fmtZmw(it.line_total_zmw)}</span>
                </div>
              ))}
            </div>

            <div className="space-y-1 text-xs">
              <div className="flex justify-between text-slate-500">
                <span>Subtotal</span>
                <span className="font-mono tabular-nums">{fmtZmw(receiptModalSale.subtotal_zmw)}</span>
              </div>
              <div className="flex justify-between text-slate-500">
                <span>VAT Total</span>
                <span className="font-mono tabular-nums">{fmtZmw(receiptModalSale.vat_total_zmw)}</span>
              </div>
              <div className="flex justify-between text-sm font-bold text-slate-900">
                <span>Total Paid</span>
                <span className="font-mono tabular-nums">{fmtZmw(receiptModalSale.total_zmw)}</span>
              </div>
              {receiptModalSale.zra_receipt_no && (
                <div className="pt-2 text-[11px] font-mono text-emerald-700">
                  ZRA Fiscal Receipt: {receiptModalSale.zra_receipt_no}
                </div>
              )}
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100 print:hidden">
              {!receiptModalSale.zra_receipt_no && canManage && (
                <button
                  type="button"
                  onClick={() => handleFiscalizePosSale(receiptModalSale)}
                  className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700"
                >
                  Fiscalize ZRA
                </button>
              )}
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-semibold"
              >
                <Printer className="w-3.5 h-3.5" /> Print Receipt
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
