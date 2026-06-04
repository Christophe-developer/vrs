import { useState, useEffect } from 'react';
import api from '../api/axios';
import Swal from 'sweetalert2';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import * as XLSX from 'xlsx';

const emptyForm = {
  customer_id: '', vehicle_id: '', Reservation_Date: '', Start_Date: '', End_Date: '',
  Reservation_Status: 'pending', Rental_Date: '', Return_Date: '', Rental_Fee: '', Rental_Status: ''
};

const rentFormDefaults = { Rental_Date: '' };
const returnFormDefaults = { Return_Date: '' };

export default function Reservations() {
  const [reservations, setReservations] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [vehicles, setVehicles] = useState([]);
  const [selectedVehiclePrice, setSelectedVehiclePrice] = useState(0);
  const [search, setSearch] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState(null);
  const [showRentModal, setShowRentModal] = useState(false);
  const [rentReservation, setRentReservation] = useState(null);
  const [rentForm, setRentForm] = useState(rentFormDefaults);
  const [showReturnModal, setShowReturnModal] = useState(false);
  const [returnReservation, setReturnReservation] = useState(null);
  const [returnForm, setReturnForm] = useState(returnFormDefaults);

  useEffect(() => {
    loadReservations();
    api.get('/customers').then(r => setCustomers(r.data)).catch(() => {});
    api.get('/vehicles').then(r => setVehicles(r.data)).catch(() => {});
  }, []);

  const loadReservations = async (q = '') => {
    try {
      const res = await api.get(`/reservations?search=${q}`);
      setReservations(res.data);
    } catch { Swal.fire({ icon: 'error', title: 'Error loading reservations' }); }
  };

  const handleSearch = () => { loadReservations(search); };

  const openCreate = () => { setForm(emptyForm); setEditingId(null); setSelectedVehiclePrice(0); setShowModal(true); };

  const openEdit = (r) => {
    setForm({
      customer_id: r.customer_id, vehicle_id: r.vehicle_id,
      Reservation_Date: r.Reservation_Date ? r.Reservation_Date.split('T')[0] : '',
      Start_Date: r.Start_Date ? r.Start_Date.split('T')[0] : '',
      End_Date: r.End_Date ? r.End_Date.split('T')[0] : '',
      Reservation_Status: r.Reservation_Status || 'pending',
      Rental_Date: r.Rental_Date ? r.Rental_Date.split('T')[0] : '',
      Return_Date: r.Return_Date ? r.Return_Date.split('T')[0] : '',
      Rental_Fee: r.Rental_Fee || '',
      Rental_Status: r.Rental_Status || ''
    });
    setEditingId(r.id);
    setSelectedVehiclePrice(r.VehiclePrice || 0);
    setShowModal(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      if (editingId) {
        const res = await api.put(`/reservations/${editingId}`, form);
        if (res.data.remaining_balance !== undefined) {
          if (res.data.payment_status === 'fully_paid') {
            Swal.fire({ icon: 'success', title: 'Vehicle Fully Paid Off!', text: 'Rental fee equals purchase price.' });
          } else {
            Swal.fire({ icon: 'info', title: 'Rental Returned', text: `Remaining balance: $${Number(res.data.remaining_balance).toLocaleString()}` });
          }
        } else {
          Swal.fire({ icon: 'success', title: 'Reservation updated!' });
        }
      } else {
        const res = await api.post('/reservations', form);
        if (res.data.vehicle_status_changed) {
          Swal.fire({ icon: 'success', title: 'Reservation created!', text: `Vehicle status set to: ${res.data.vehicle_status_changed}` });
        } else {
          Swal.fire({ icon: 'success', title: 'Reservation created!' });
        }
      }
      setShowModal(false);
      loadReservations(search);
    } catch (err) {
      Swal.fire({ icon: 'error', title: 'Error', text: err.response?.data?.message || 'Something went wrong' });
    }
  };

  const openRentModal = (r) => {
    setRentReservation(r);
    setRentForm({ Rental_Date: new Date().toISOString().split('T')[0] });
    setShowRentModal(true);
  };

  const handleRent = async (e) => {
    e.preventDefault();
    try {
      const res = await api.patch(`/reservations/${rentReservation.id}/rent`, rentForm);
      Swal.fire({ icon: 'success', title: 'Vehicle Rented Out!', text: `Rental Date: ${res.data.Rental_Date}` });
      setShowRentModal(false);
      setRentReservation(null);
      loadReservations(search);
    } catch (err) {
      Swal.fire({ icon: 'error', title: 'Error', text: err.response?.data?.message || 'Could not rent vehicle' });
    }
  };

  const openReturnModal = (r) => {
    setReturnReservation(r);
    setReturnForm({ Return_Date: new Date().toISOString().split('T')[0] });
    setShowReturnModal(true);
  };

  const handleReturn = async (e) => {
    e.preventDefault();
    try {
      const res = await api.patch(`/reservations/${returnReservation.id}/return`, returnForm);
      const d = res.data;
      if (d.payment_status === 'fully_paid') {
        Swal.fire({ icon: 'success', title: 'Vehicle Fully Paid Off!', text: 'Rental fee equals purchase price.' });
      } else {
        Swal.fire({ icon: 'info', title: 'Vehicle Returned', text: `Remaining balance: $${Number(d.remaining_balance).toLocaleString()}` });
      }
      setShowReturnModal(false);
      setReturnReservation(null);
      loadReservations(search);
    } catch (err) {
      Swal.fire({ icon: 'error', title: 'Error', text: err.response?.data?.message || 'Could not return vehicle' });
    }
  };

  const handleDelete = async (id) => {
    const result = await Swal.fire({ title: 'Are you sure?', text: 'This action cannot be undone', icon: 'warning', showCancelButton: true, confirmButtonColor: '#f56565', confirmButtonText: 'Delete' });
    if (result.isConfirmed) {
      try {
        await api.delete(`/reservations/${id}`);
        Swal.fire({ icon: 'success', title: 'Deleted!' });
        loadReservations(search);
      } catch { Swal.fire({ icon: 'error', title: 'Error deleting' }); }
    }
  };

  const today = new Date().toISOString().split('T')[0];
  const fmt = (d) => d ? new Date(d).toLocaleDateString() : '-';

  const handleExportPDF = () => {
    if (reservations.length === 0) { Swal.fire({ icon: 'info', title: 'No data to export' }); return; }
    const doc = new jsPDF({ orientation: 'landscape' });
    autoTable(doc, {
      head: [['Customer', 'National ID', 'Phone', 'Plate', 'Vehicle', 'Type', 'Res.Date', 'Start', 'End', 'Res.Status', 'Rental Date', 'Fee', 'Balance', 'Rental Status']],
      body: reservations.map(r => [
        r.CustomerName, r.CustomerNationalId, r.CustomerPhone, r.Plate_Number,
        `${r.Brand} ${r.Model}`, r.Vehicle_Type || '-', fmt(r.Reservation_Date),
        fmt(r.Start_Date), fmt(r.End_Date), r.Reservation_Status, fmt(r.Rental_Date),
        `$${Number(r.Rental_Fee).toLocaleString()}`,
        r.Remaining_Balance !== null && r.Remaining_Balance !== undefined
          ? (Number(r.Remaining_Balance) === 0 ? 'Paid' : `$${Number(r.Remaining_Balance).toLocaleString()}`)
          : '-',
        r.Rental_Status || '-'
      ]),
      startY: 25,
      styles: { fontSize: 7, cellPadding: 2 },
      headStyles: { fillColor: [59, 130, 246] },
      didDrawPage: (d) => {
        doc.setFontSize(14);
        doc.text('Reservations & Rentals List', d.settings.margin.left, 15);
        doc.setFontSize(8);
        doc.text(`Generated: ${new Date().toLocaleString()}`, d.settings.margin.left, 22);
      }
    });
    doc.save(`reservations_${new Date().toISOString().split('T')[0]}.pdf`);
    Swal.fire({ icon: 'success', title: 'PDF Downloaded' });
  };

  const handleExportExcel = () => {
    if (reservations.length === 0) { Swal.fire({ icon: 'info', title: 'No data to export' }); return; }
    const mapped = reservations.map(r => ({
      'Customer': r.CustomerName,
      'National ID': r.CustomerNationalId,
      'Phone': r.CustomerPhone,
      'Plate': r.Plate_Number,
      'Vehicle': `${r.Brand} ${r.Model}`,
      'Type': r.Vehicle_Type || '-',
      'Reservation Date': fmt(r.Reservation_Date),
      'Start Date': fmt(r.Start_Date),
      'End Date': fmt(r.End_Date),
      'Reservation Status': r.Reservation_Status,
      'Rental Date': fmt(r.Rental_Date),
      'Rental Fee': Number(r.Rental_Fee),
      'Remaining Balance': r.Remaining_Balance !== null && r.Remaining_Balance !== undefined ? Number(r.Remaining_Balance) : '-',
      'Rental Status': r.Rental_Status || '-'
    }));
    const ws = XLSX.utils.json_to_sheet(mapped);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Reservations');
    XLSX.writeFile(wb, `reservations_${new Date().toISOString().split('T')[0]}.xlsx`);
    Swal.fire({ icon: 'success', title: 'Excel Downloaded' });
  };

  return (
    <>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
        <h1 className="text-2xl md:text-3xl font-bold text-zinc-800">Reservations & Rentals</h1>
        <div className="flex flex-wrap gap-2 items-center">
          <button onClick={handleExportPDF} className="px-3 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs font-semibold cursor-pointer transition-all shadow-sm">PDF</button>
          <button onClick={handleExportExcel} className="px-3 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-semibold cursor-pointer transition-all shadow-sm">Excel</button>
          <div className="flex gap-2">
            <input placeholder="Search by customer, plate..." value={search} onChange={e => setSearch(e.target.value)} onKeyDown={e => e.key === 'Enter' && handleSearch()} className="w-full sm:w-64 px-4 py-2 border-2 border-zinc-200 rounded-lg text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none transition-all" />
            <button onClick={handleSearch} className="px-5 py-2.5 bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-700 hover:to-violet-700 text-white rounded-xl text-sm font-semibold cursor-pointer transition-all shadow-sm">Search</button>
          </div>
          <button onClick={openCreate} className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-sm font-semibold cursor-pointer transition-all shadow-sm">+ New Reservation</button>
        </div>
      </div>

      <div className="bg-white rounded-xl shadow-sm border border-zinc-200 overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-zinc-50 text-gray-600 uppercase text-xs tracking-wider">
              <th className="text-left px-3 py-3 font-semibold">Customer</th>
              <th className="text-left px-3 py-3 font-semibold">Vehicle</th>
              <th className="text-left px-3 py-3 font-semibold">Res. Date</th>
              <th className="text-left px-3 py-3 font-semibold">Start</th>
              <th className="text-left px-3 py-3 font-semibold">End</th>
              <th className="text-left px-3 py-3 font-semibold">Res. Status</th>
              <th className="text-left px-3 py-3 font-semibold">Rental Date</th>
              <th className="text-left px-3 py-3 font-semibold">Return</th>
              <th className="text-left px-3 py-3 font-semibold">Fee</th>
              <th className="text-left px-3 py-3 font-semibold">Balance</th>
              <th className="text-left px-3 py-3 font-semibold">Rental Status</th>
              <th className="text-left px-3 py-3 font-semibold">Actions</th>
            </tr>
          </thead>
          <tbody>
            {reservations.map(r => (
              <tr key={r.id} className="border-t border-zinc-200 hover:bg-indigo-50/50">
                <td className="px-3 py-3">
                  <div className="font-medium">{r.CustomerName}</div>
                  <div className="text-xs text-zinc-400">{r.Plate_Number}</div>
                </td>
                <td className="px-3 py-3">{r.Brand} {r.Model}</td>
                <td className="px-3 py-3">{fmt(r.Reservation_Date)}</td>
                <td className="px-3 py-3">{fmt(r.Start_Date)}</td>
                <td className="px-3 py-3">{fmt(r.End_Date)}</td>
                <td className="px-3 py-3"><span className={`inline-block px-2.5 py-1 rounded-full text-xs font-semibold status-${r.Reservation_Status}`}>{r.Reservation_Status}</span></td>
                <td className="px-3 py-3">{fmt(r.Rental_Date)}</td>
                <td className="px-3 py-3">{fmt(r.Return_Date)}</td>
                <td className="px-3 py-3">${Number(r.Rental_Fee).toLocaleString()}</td>
                <td className="px-3 py-3">
                  {r.Remaining_Balance !== null && r.Remaining_Balance !== undefined ? (
                    <span className={Number(r.Remaining_Balance) === 0 ? 'text-green-600 font-semibold' : 'text-orange-600 font-semibold'}>
                      {Number(r.Remaining_Balance) === 0 ? 'Fully Paid' : `$${Number(r.Remaining_Balance).toLocaleString()}`}
                    </span>
                  ) : '-'}
                </td>
                <td className="px-3 py-3">{r.Rental_Status ? <span className={`inline-block px-2.5 py-1 rounded-full text-xs font-semibold status-${r.Rental_Status}`}>{r.Rental_Status}</span> : '-'}</td>
                <td className="px-3 py-3">
                   <div className="flex gap-1.5 flex-wrap">
                     {!r.Rental_Status && (
                       <button onClick={() => openRentModal(r)} className="px-3 py-1.5 bg-sky-100 hover:bg-sky-200 text-sky-700 rounded-lg text-xs font-semibold cursor-pointer transition-colors">Rent</button>
                     )}
                     {r.Rental_Status === 'active' && (
                       <button onClick={() => openReturnModal(r)} className="px-3 py-1.5 bg-teal-100 hover:bg-teal-200 text-teal-700 rounded-lg text-xs font-semibold cursor-pointer transition-colors">Return</button>
                     )}
                     <button onClick={() => openEdit(r)} className="px-3 py-1.5 bg-amber-100 hover:bg-amber-200 text-amber-800 rounded-lg text-xs font-semibold cursor-pointer transition-colors">Edit</button>
                     <button onClick={() => handleDelete(r.id)} className="px-3 py-1.5 bg-rose-100 hover:bg-rose-200 text-rose-700 rounded-lg text-xs font-semibold cursor-pointer transition-colors">Delete</button>
                   </div>
                 </td>
              </tr>
            ))}
            {reservations.length === 0 && <tr><td colSpan={12} className="text-center py-10 text-zinc-400">No reservations found</td></tr>}
          </tbody>
        </table>
      </div>

      {showModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4 backdrop-blur-sm" onClick={() => setShowModal(false)}>
          <div className="bg-white rounded-2xl w-full max-w-2xl p-6 md:p-8 max-h-[85vh] overflow-y-auto shadow-2xl" onClick={e => e.stopPropagation()}>
            <h3 className="text-xl font-bold text-zinc-800 mb-5">{editingId ? 'Edit Reservation' : 'New Reservation'}</h3>
            <form onSubmit={handleSubmit}>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
                <div>
                  <label className="block text-sm font-semibold text-zinc-700 mb-1">Customer *</label>
                  <select value={form.customer_id} onChange={e => setForm({...form, customer_id: e.target.value})} required className="w-full px-3 py-2.5 border-2 border-zinc-200 rounded-lg text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none transition-all bg-white">
                    <option value="">Select Customer</option>
                    {customers.map(c => <option key={c.id} value={c.id}>{c.Full_name} - {c.National_Id}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-semibold text-zinc-700 mb-1">Vehicle *</label>
                  <select value={form.vehicle_id} onChange={e => {
                    const vid = e.target.value;
                    setForm({...form, vehicle_id: vid});
                    const v = vehicles.find(x => x.id === Number(vid));
                    setSelectedVehiclePrice(v ? Number(v.Purchase_Price) : 0);
                  }} required className="w-full px-3 py-2.5 border-2 border-zinc-200 rounded-lg text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none transition-all bg-white">
                    <option value="">Select Vehicle</option>
                    {vehicles.map(v => <option key={v.id} value={v.id}>{v.Plate_Number} - {v.Brand} {v.Model} (${Number(v.Purchase_Price).toLocaleString()})</option>)}
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
                <div>
                  <label className="block text-sm font-semibold text-zinc-700 mb-1">Reservation Date</label>
                  <input type="date" value={form.Reservation_Date} onChange={e => setForm({...form, Reservation_Date: e.target.value})} min={today} className="w-full px-3 py-2.5 border-2 border-zinc-200 rounded-lg text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none transition-all" />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-zinc-700 mb-1">Reservation Status</label>
                  <select value={form.Reservation_Status} onChange={e => setForm({...form, Reservation_Status: e.target.value})} className="w-full px-3 py-2.5 border-2 border-zinc-200 rounded-lg text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none transition-all bg-white">
                    <option value="pending">Pending</option>
                    <option value="confirmed">Confirmed</option>
                    <option value="cancelled">Cancelled</option>
                    <option value="completed">Completed</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
                <div>
                  <label className="block text-sm font-semibold text-zinc-700 mb-1">Start Date *</label>
                  <input type="date" value={form.Start_Date} onChange={e => setForm({...form, Start_Date: e.target.value})} required min={today} className="w-full px-3 py-2.5 border-2 border-zinc-200 rounded-lg text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none transition-all" />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-zinc-700 mb-1">End Date *</label>
                  <input type="date" value={form.End_Date} onChange={e => setForm({...form, End_Date: e.target.value})} required min={form.Start_Date || today} className="w-full px-3 py-2.5 border-2 border-zinc-200 rounded-lg text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none transition-all" />
                </div>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
                <div>
                  <label className="block text-sm font-semibold text-zinc-700 mb-1">Rental Date</label>
                  <input type="date" value={form.Rental_Date} onChange={e => setForm({...form, Rental_Date: e.target.value})} min={today} className="w-full px-3 py-2.5 border-2 border-zinc-200 rounded-lg text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none transition-all" />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-zinc-700 mb-1">Return Date</label>
                  <input type="date" value={form.Return_Date} onChange={e => setForm({...form, Return_Date: e.target.value})} min={today} className="w-full px-3 py-2.5 border-2 border-zinc-200 rounded-lg text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none transition-all" />
                </div>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-5">
                <div>
                  <label className="block text-sm font-semibold text-zinc-700 mb-1">Rental Fee</label>
                  <input type="number" step="0.01" min={0} value={form.Rental_Fee} onChange={e => setForm({...form, Rental_Fee: e.target.value})} className="w-full px-3 py-2.5 border-2 border-zinc-200 rounded-lg text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none transition-all" />
                  {selectedVehiclePrice > 0 && (
                    <p className="text-xs text-zinc-400 mt-1">
                      Vehicle Price: ${selectedVehiclePrice.toLocaleString()} |
                      Remaining: ${Math.max(0, selectedVehiclePrice - (Number(form.Rental_Fee) || 0)).toLocaleString()}
                    </p>
                  )}
                </div>
                <div>
                  <label className="block text-sm font-semibold text-zinc-700 mb-1">Rental Status</label>
                  <select value={form.Rental_Status} onChange={e => setForm({...form, Rental_Status: e.target.value})} className="w-full px-3 py-2.5 border-2 border-zinc-200 rounded-lg text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none transition-all bg-white">
                    <option value="">Not Rented</option>
                    <option value="active">Active</option>
                    <option value="returned">Returned</option>
                    <option value="overdue">Overdue</option>
                  </select>
                </div>
              </div>
              <div className="flex justify-end gap-3">
                <button type="button" onClick={() => setShowModal(false)} className="px-5 py-2.5 bg-zinc-100 hover:bg-zinc-200 text-zinc-700 rounded-xl text-sm font-semibold cursor-pointer transition-colors">Cancel</button>
                <button type="submit" className="px-5 py-2.5 bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-700 hover:to-violet-700 text-white rounded-xl text-sm font-semibold cursor-pointer transition-all shadow-sm">{editingId ? 'Update' : 'Create'}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showRentModal && rentReservation && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4 backdrop-blur-sm" onClick={() => setShowRentModal(false)}>
          <div className="bg-white rounded-2xl w-full max-w-md p-6 md:p-8 shadow-2xl" onClick={e => e.stopPropagation()}>
            <h3 className="text-xl font-bold text-zinc-800 mb-5">Rent Vehicle</h3>
            <form onSubmit={handleRent}>
              <div className="mb-4 p-3 bg-sky-50 rounded-lg border border-sky-200">
                <p className="text-sm text-zinc-700"><span className="font-semibold">Customer:</span> {rentReservation.CustomerName}</p>
                <p className="text-sm text-zinc-700"><span className="font-semibold">Vehicle:</span> {rentReservation.Brand} {rentReservation.Model} ({rentReservation.Plate_Number})</p>
              </div>
              <div className="mb-5">
                <label className="block text-sm font-semibold text-zinc-700 mb-1">Rental Date *</label>
                <input type="date" value={rentForm.Rental_Date} onChange={e => setRentForm({...rentForm, Rental_Date: e.target.value})} required min={today} className="w-full px-3 py-2.5 border-2 border-zinc-200 rounded-lg text-sm focus:border-sky-500 focus:ring-2 focus:ring-sky-500/20 focus:outline-none transition-all" />
              </div>
              <div className="flex justify-end gap-3">
                <button type="button" onClick={() => setShowRentModal(false)} className="px-5 py-2.5 bg-zinc-100 hover:bg-zinc-200 text-zinc-700 rounded-xl text-sm font-semibold cursor-pointer transition-colors">Cancel</button>
                <button type="submit" className="px-5 py-2.5 bg-gradient-to-r from-sky-600 to-cyan-600 hover:from-sky-700 hover:to-cyan-700 text-white rounded-xl text-sm font-semibold cursor-pointer transition-all shadow-sm">Confirm Rent</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showReturnModal && returnReservation && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4 backdrop-blur-sm" onClick={() => setShowReturnModal(false)}>
          <div className="bg-white rounded-2xl w-full max-w-md p-6 md:p-8 shadow-2xl" onClick={e => e.stopPropagation()}>
            <h3 className="text-xl font-bold text-zinc-800 mb-5">Return Vehicle</h3>
            <form onSubmit={handleReturn}>
              <div className="mb-4 p-3 bg-teal-50 rounded-lg border border-teal-200 space-y-1">
                <p className="text-sm text-zinc-700"><span className="font-semibold">Customer:</span> {returnReservation.CustomerName}</p>
                <p className="text-sm text-zinc-700"><span className="font-semibold">Vehicle:</span> {returnReservation.Brand} {returnReservation.Model} ({returnReservation.Plate_Number})</p>
                <p className="text-sm text-zinc-700"><span className="font-semibold">Rental Fee:</span> ${Number(returnReservation.Rental_Fee).toLocaleString()}</p>
                <p className="text-sm text-zinc-700"><span className="font-semibold">Vehicle Price:</span> ${Number(returnReservation.VehiclePrice).toLocaleString()}</p>
                <p className="text-sm font-semibold text-zinc-800"><span className="font-semibold">Remaining Balance:</span> ${Math.max(0, Number(returnReservation.VehiclePrice) - Number(returnReservation.Rental_Fee || 0)).toLocaleString()}</p>
              </div>
              <div className="mb-5">
                <label className="block text-sm font-semibold text-zinc-700 mb-1">Return Date *</label>
                <input type="date" value={returnForm.Return_Date} onChange={e => setReturnForm({...returnForm, Return_Date: e.target.value})} required min={today} className="w-full px-3 py-2.5 border-2 border-zinc-200 rounded-lg text-sm focus:border-teal-500 focus:ring-2 focus:ring-teal-500/20 focus:outline-none transition-all" />
              </div>
              <div className="flex justify-end gap-3">
                <button type="button" onClick={() => setShowReturnModal(false)} className="px-5 py-2.5 bg-zinc-100 hover:bg-zinc-200 text-zinc-700 rounded-xl text-sm font-semibold cursor-pointer transition-colors">Cancel</button>
                <button type="submit" className="px-5 py-2.5 bg-gradient-to-r from-teal-600 to-emerald-600 hover:from-teal-700 hover:to-emerald-700 text-white rounded-xl text-sm font-semibold cursor-pointer transition-all shadow-sm">Confirm Return</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
