import { useState, useEffect } from 'react';
import api from '../api/axios';
import Swal from 'sweetalert2';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import * as XLSX from 'xlsx';

const emptyForm = { Plate_Number: '', Brand: '', Model: '', Year: new Date().getFullYear(), Vehicle_Type: '', Purchase_Price: '', Status: 'available' };

export default function Vehicles() {
  const [vehicles, setVehicles] = useState([]);
  const [search, setSearch] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState(null);

  useEffect(() => { loadVehicles(); }, []);

  const loadVehicles = async (q = '') => {
    try {
      const res = await api.get(`/vehicles?search=${q}`);
      setVehicles(res.data);
    } catch { Swal.fire({ icon: 'error', title: 'Error loading vehicles' }); }
  };

  const handleSearch = () => { loadVehicles(search); };

  const openCreate = () => { setForm(emptyForm); setEditingId(null); setShowModal(true); };

  const openEdit = (v) => {
    setForm({ Plate_Number: v.Plate_Number, Brand: v.Brand, Model: v.Model, Year: v.Year, Vehicle_Type: v.Vehicle_Type || '', Purchase_Price: v.Purchase_Price, Status: v.Status });
    setEditingId(v.id);
    setShowModal(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      if (editingId) {
        await api.put(`/vehicles/${editingId}`, form);
        Swal.fire({ icon: 'success', title: 'Vehicle updated!' });
      } else {
        await api.post('/vehicles', form);
        Swal.fire({ icon: 'success', title: 'Vehicle created!' });
      }
      setShowModal(false);
      loadVehicles(search);
    } catch (err) {
      Swal.fire({ icon: 'error', title: 'Error', text: err.response?.data?.message || 'Something went wrong' });
    }
  };

  const handleDelete = async (id) => {
    const result = await Swal.fire({ title: 'Are you sure?', text: 'This action cannot be undone', icon: 'warning', showCancelButton: true, confirmButtonColor: '#f56565', confirmButtonText: 'Delete' });
    if (result.isConfirmed) {
      try {
        await api.delete(`/vehicles/${id}`);
        Swal.fire({ icon: 'success', title: 'Deleted!' });
        loadVehicles(search);
      } catch { Swal.fire({ icon: 'error', title: 'Error deleting' }); }
    }
  };

  const handleExportPDF = () => {
    if (vehicles.length === 0) { Swal.fire({ icon: 'info', title: 'No data to export' }); return; }
    const doc = new jsPDF();
    autoTable(doc, {
      head: [['Plate Number', 'Brand', 'Model', 'Year', 'Type', 'Purchase Price', 'Status']],
      body: vehicles.map(v => [v.Plate_Number, v.Brand, v.Model, String(v.Year), v.Vehicle_Type || '-', `$${Number(v.Purchase_Price).toLocaleString()}`, v.Status]),
      startY: 25,
      styles: { fontSize: 8, cellPadding: 2 },
      headStyles: { fillColor: [59, 130, 246] },
      didDrawPage: (d) => {
        doc.setFontSize(14);
        doc.text('Vehicles List', d.settings.margin.left, 15);
        doc.setFontSize(8);
        doc.text(`Generated: ${new Date().toLocaleString()}`, d.settings.margin.left, 22);
      }
    });
    doc.save(`vehicles_${new Date().toISOString().split('T')[0]}.pdf`);
    Swal.fire({ icon: 'success', title: 'PDF Downloaded' });
  };

  const handleExportExcel = () => {
    if (vehicles.length === 0) { Swal.fire({ icon: 'info', title: 'No data to export' }); return; }
    const mapped = vehicles.map(v => ({
      'Plate Number': v.Plate_Number,
      'Brand': v.Brand,
      'Model': v.Model,
      'Year': v.Year,
      'Type': v.Vehicle_Type || '-',
      'Purchase Price': Number(v.Purchase_Price),
      'Status': v.Status
    }));
    const ws = XLSX.utils.json_to_sheet(mapped);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Vehicles');
    XLSX.writeFile(wb, `vehicles_${new Date().toISOString().split('T')[0]}.xlsx`);
    Swal.fire({ icon: 'success', title: 'Excel Downloaded' });
  };

  return (
    <>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
        <h1 className="text-2xl md:text-3xl font-bold text-zinc-800">Vehicles</h1>
        <div className="flex flex-wrap gap-2 items-center">
          <button onClick={handleExportPDF} className="px-3 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs font-semibold cursor-pointer transition-all shadow-sm">PDF</button>
          <button onClick={handleExportExcel} className="px-3 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-semibold cursor-pointer transition-all shadow-sm">Excel</button>
          <div className="flex gap-2">
            <input placeholder="Search by plate, brand, model..." value={search} onChange={e => setSearch(e.target.value)} onKeyDown={e => e.key === 'Enter' && handleSearch()} className="w-full sm:w-64 px-4 py-2.5 border-2 border-zinc-200 rounded-xl text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none transition-all" />
            <button onClick={handleSearch} className="px-5 py-2.5 bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-700 hover:to-violet-700 text-white rounded-xl text-sm font-semibold cursor-pointer transition-all shadow-sm">Search</button>
          </div>
          <button onClick={openCreate} className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-sm font-semibold cursor-pointer transition-all shadow-sm">+ Add Vehicle</button>
        </div>
      </div>

      <div className="bg-white rounded-xl shadow-sm border border-zinc-200 overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-zinc-50 text-zinc-600 uppercase text-xs tracking-wider">
              <th className="text-left px-4 py-3 font-semibold">Plate Number</th>
              <th className="text-left px-4 py-3 font-semibold">Brand</th>
              <th className="text-left px-4 py-3 font-semibold">Model</th>
              <th className="text-left px-4 py-3 font-semibold">Year</th>
              <th className="text-left px-4 py-3 font-semibold">Type</th>
              <th className="text-left px-4 py-3 font-semibold">Purchase Price</th>
              <th className="text-left px-4 py-3 font-semibold">Status</th>
              <th className="text-left px-4 py-3 font-semibold">Actions</th>
            </tr>
          </thead>
          <tbody>
            {vehicles.map(v => (
              <tr key={v.id} className="border-t border-zinc-200 hover:bg-indigo-50/50">
                <td className="px-4 py-3 font-medium">{v.Plate_Number}</td>
                <td className="px-4 py-3">{v.Brand}</td>
                <td className="px-4 py-3">{v.Model}</td>
                <td className="px-4 py-3">{v.Year}</td>
                <td className="px-4 py-3">{v.Vehicle_Type || '-'}</td>
                <td className="px-4 py-3">${Number(v.Purchase_Price).toLocaleString()}</td>
                <td className="px-4 py-3"><span className={`inline-block px-3 py-1 rounded-full text-xs font-semibold status-${v.Status}`}>{v.Status}</span></td>
                <td className="px-4 py-3">
                  <div className="flex gap-1.5">
                    <button onClick={() => openEdit(v)} className="px-3 py-1.5 bg-amber-100 hover:bg-amber-200 text-amber-800 rounded-lg text-xs font-semibold cursor-pointer transition-colors">Edit</button>
                    <button onClick={() => handleDelete(v.id)} className="px-3 py-1.5 bg-rose-100 hover:bg-rose-200 text-rose-700 rounded-lg text-xs font-semibold cursor-pointer transition-colors">Delete</button>
                  </div>
                </td>
              </tr>
            ))}
            {vehicles.length === 0 && <tr><td colSpan={8} className="text-center py-10 text-zinc-400">No vehicles found</td></tr>}
          </tbody>
        </table>
      </div>

      {showModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4 backdrop-blur-sm" onClick={() => setShowModal(false)}>
          <div className="bg-white rounded-2xl w-full max-w-lg p-6 md:p-8 max-h-[85vh] overflow-y-auto shadow-2xl" onClick={e => e.stopPropagation()}>
            <h3 className="text-xl font-bold text-zinc-800 mb-5">{editingId ? 'Edit Vehicle' : 'Add Vehicle'}</h3>
            <form onSubmit={handleSubmit}>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
                <div>
                  <label className="block text-sm font-semibold text-zinc-700 mb-1">Plate Number *</label>
                  <input value={form.Plate_Number} onChange={e => setForm({...form, Plate_Number: e.target.value.toUpperCase()})} required minLength={2} maxLength={20} className="w-full px-3 py-2.5 border-2 border-zinc-200 rounded-xl text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none transition-all" />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-zinc-700 mb-1">Brand *</label>
                  <input value={form.Brand} onChange={e => setForm({...form, Brand: e.target.value})} required maxLength={50} className="w-full px-3 py-2.5 border-2 border-zinc-200 rounded-xl text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none transition-all" />
                </div>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
                <div>
                  <label className="block text-sm font-semibold text-zinc-700 mb-1">Model *</label>
                  <input value={form.Model} onChange={e => setForm({...form, Model: e.target.value})} required maxLength={50} className="w-full px-3 py-2.5 border-2 border-zinc-200 rounded-xl text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none transition-all" />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-zinc-700 mb-1">Year *</label>
                  <input type="number" value={form.Year} onChange={e => setForm({...form, Year: e.target.value})} required min={1900} max={new Date().getFullYear() + 1} className="w-full px-3 py-2.5 border-2 border-zinc-200 rounded-xl text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none transition-all" />
                </div>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
                <div>
                  <label className="block text-sm font-semibold text-zinc-700 mb-1">Vehicle Type</label>
                  <input value={form.Vehicle_Type} onChange={e => setForm({...form, Vehicle_Type: e.target.value})} maxLength={50} className="w-full px-3 py-2.5 border-2 border-zinc-200 rounded-xl text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none transition-all" />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-zinc-700 mb-1">Purchase Price</label>
                  <input type="number" step="0.01" min={0} value={form.Purchase_Price} onChange={e => setForm({...form, Purchase_Price: e.target.value})} className="w-full px-3 py-2.5 border-2 border-zinc-200 rounded-xl text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none transition-all" />
                </div>
              </div>
              <div className="mb-5">
                <label className="block text-sm font-semibold text-zinc-700 mb-1">Status</label>
                <select value={form.Status} onChange={e => setForm({...form, Status: e.target.value})} className="w-full px-3 py-2.5 border-2 border-zinc-200 rounded-lg text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none transition-all bg-white">
                  <option value="available">Available</option>
                  <option value="rented">Rented</option>
                  <option value="maintenance">Maintenance</option>
                </select>
              </div>
              <div className="flex justify-end gap-3">
                <button type="button" onClick={() => setShowModal(false)} className="px-5 py-2.5 bg-zinc-100 hover:bg-zinc-200 text-zinc-700 rounded-xl text-sm font-semibold cursor-pointer transition-colors">Cancel</button>
                <button type="submit" className="px-5 py-2.5 bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-700 hover:to-violet-700 text-white rounded-xl text-sm font-semibold cursor-pointer transition-all shadow-sm">{editingId ? 'Update' : 'Create'}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
