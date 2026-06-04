import { useState, useEffect } from 'react';
import api from '../api/axios';
import Swal from 'sweetalert2';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import * as XLSX from 'xlsx';

const emptyForm = { Full_name: '', National_Id: '', Phone: '', Email: '', Address: '' };

export default function Customers() {
  const [customers, setCustomers] = useState([]);
  const [search, setSearch] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState(null);

  useEffect(() => { loadCustomers(); }, []);

  const loadCustomers = async (q = '') => {
    try {
      const res = await api.get(`/customers?search=${q}`);
      setCustomers(res.data);
    } catch { Swal.fire({ icon: 'error', title: 'Error loading customers' }); }
  };

  const handleSearch = () => { loadCustomers(search); };

  const openCreate = () => { setForm(emptyForm); setEditingId(null); setShowModal(true); };

  const openEdit = (c) => {
    setForm({ Full_name: c.Full_name, National_Id: c.National_Id, Phone: c.Phone, Email: c.Email || '', Address: c.Address || '' });
    setEditingId(c.id);
    setShowModal(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      if (editingId) {
        await api.put(`/customers/${editingId}`, form);
        Swal.fire({ icon: 'success', title: 'Customer updated!' });
      } else {
        await api.post('/customers', form);
        Swal.fire({ icon: 'success', title: 'Customer created!' });
      }
      setShowModal(false);
      loadCustomers(search);
    } catch (err) {
      Swal.fire({ icon: 'error', title: 'Error', text: err.response?.data?.message || 'Something went wrong' });
    }
  };

  const handleDelete = async (id) => {
    const result = await Swal.fire({ title: 'Are you sure?', text: 'This action cannot be undone', icon: 'warning', showCancelButton: true, confirmButtonColor: '#f56565', confirmButtonText: 'Delete' });
    if (result.isConfirmed) {
      try {
        await api.delete(`/customers/${id}`);
        Swal.fire({ icon: 'success', title: 'Deleted!' });
        loadCustomers(search);
      } catch { Swal.fire({ icon: 'error', title: 'Error deleting' }); }
    }
  };

  const handleExportPDF = () => {
    if (customers.length === 0) { Swal.fire({ icon: 'info', title: 'No data to export' }); return; }
    const doc = new jsPDF();
    autoTable(doc, {
      head: [['Full Name', 'National ID', 'Phone', 'Email', 'Address']],
      body: customers.map(c => [c.Full_name, c.National_Id, c.Phone, c.Email || '-', c.Address || '-']),
      startY: 25,
      styles: { fontSize: 8, cellPadding: 2 },
      headStyles: { fillColor: [59, 130, 246] },
      didDrawPage: (d) => {
        doc.setFontSize(14);
        doc.text('Customers List', d.settings.margin.left, 15);
        doc.setFontSize(8);
        doc.text(`Generated: ${new Date().toLocaleString()}`, d.settings.margin.left, 22);
      }
    });
    doc.save(`customers_${new Date().toISOString().split('T')[0]}.pdf`);
    Swal.fire({ icon: 'success', title: 'PDF Downloaded' });
  };

  const handleExportExcel = () => {
    if (customers.length === 0) { Swal.fire({ icon: 'info', title: 'No data to export' }); return; }
    const mapped = customers.map(c => ({
      'Full Name': c.Full_name,
      'National ID': c.National_Id,
      'Phone': c.Phone,
      'Email': c.Email || '-',
      'Address': c.Address || '-'
    }));
    const ws = XLSX.utils.json_to_sheet(mapped);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Customers');
    XLSX.writeFile(wb, `customers_${new Date().toISOString().split('T')[0]}.xlsx`);
    Swal.fire({ icon: 'success', title: 'Excel Downloaded' });
  };

  return (
    <>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
        <h1 className="text-2xl md:text-3xl font-bold text-zinc-800">Customers</h1>
        <div className="flex flex-wrap gap-2 items-center">
          <button onClick={handleExportPDF} className="px-3 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs font-semibold cursor-pointer transition-all shadow-sm">PDF</button>
          <button onClick={handleExportExcel} className="px-3 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-semibold cursor-pointer transition-all shadow-sm">Excel</button>
          <div className="flex gap-2">
            <input placeholder="Search by name, ID, phone..." value={search} onChange={e => setSearch(e.target.value)} onKeyDown={e => e.key === 'Enter' && handleSearch()} className="w-full sm:w-64 px-4 py-2.5 border-2 border-zinc-200 rounded-xl text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none transition-all" />
            <button onClick={handleSearch} className="px-5 py-2.5 bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-700 hover:to-violet-700 text-white rounded-xl text-sm font-semibold cursor-pointer transition-all shadow-sm whitespace-nowrap">Search</button>
          </div>
          <button onClick={openCreate} className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-sm font-semibold cursor-pointer transition-all shadow-sm whitespace-nowrap">+ Add Customer</button>
        </div>
      </div>

      <div className="bg-white rounded-xl shadow-sm border border-zinc-200 overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-zinc-50 text-zinc-600 uppercase text-xs tracking-wider">
              <th className="text-left px-4 py-3.5 font-semibold">Full Name</th>
              <th className="text-left px-4 py-3.5 font-semibold">National ID</th>
              <th className="text-left px-4 py-3.5 font-semibold">Phone</th>
              <th className="text-left px-4 py-3.5 font-semibold">Email</th>
              <th className="text-left px-4 py-3.5 font-semibold">Address</th>
              <th className="text-left px-4 py-3.5 font-semibold">Actions</th>
            </tr>
          </thead>
          <tbody>
            {customers.map(c => (
              <tr key={c.id} className="border-t border-zinc-100 hover:bg-indigo-50/50 transition-colors">
                <td className="px-4 py-3.5 font-medium text-zinc-800">{c.Full_name}</td>
                <td className="px-4 py-3.5 text-zinc-600">{c.National_Id}</td>
                <td className="px-4 py-3.5 text-zinc-600">{c.Phone}</td>
                <td className="px-4 py-3.5 text-zinc-600">{c.Email || '-'}</td>
                <td className="px-4 py-3.5 text-zinc-600">{c.Address || '-'}</td>
                <td className="px-4 py-3.5">
                  <div className="flex gap-1.5">
                    <button onClick={() => openEdit(c)} className="px-3 py-1.5 bg-amber-100 hover:bg-amber-200 text-amber-800 rounded-lg text-xs font-semibold cursor-pointer transition-colors">Edit</button>
                    <button onClick={() => handleDelete(c.id)} className="px-3 py-1.5 bg-rose-100 hover:bg-rose-200 text-rose-700 rounded-lg text-xs font-semibold cursor-pointer transition-colors">Delete</button>
                  </div>
                </td>
              </tr>
            ))}
            {customers.length === 0 && (
              <tr><td colSpan={6} className="text-center py-10 text-zinc-400">No customers found</td></tr>
            )}
          </tbody>
        </table>
      </div>

      {showModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4 backdrop-blur-sm" onClick={() => setShowModal(false)}>
          <div className="bg-white rounded-2xl w-full max-w-lg p-6 md:p-8 max-h-[85vh] overflow-y-auto shadow-2xl" onClick={e => e.stopPropagation()}>
            <h3 className="text-xl font-bold text-zinc-800 mb-5">{editingId ? 'Edit Customer' : 'Add Customer'}</h3>
            <form onSubmit={handleSubmit}>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
                <div>
                  <label className="block text-sm font-semibold text-zinc-700 mb-1">Full Name *</label>
                  <input value={form.Full_name} onChange={e => setForm({...form, Full_name: e.target.value})} required minLength={2} maxLength={100} className="w-full px-3 py-2.5 border-2 border-zinc-200 rounded-xl text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none transition-all" />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-zinc-700 mb-1">National ID *</label>
                  <input value={form.National_Id} onChange={e => setForm({...form, National_Id: e.target.value})} required minLength={3} maxLength={50} className="w-full px-3 py-2.5 border-2 border-zinc-200 rounded-xl text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none transition-all" />
                </div>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
                <div>
                  <label className="block text-sm font-semibold text-zinc-700 mb-1">Phone *</label>
                  <input value={form.Phone} onChange={e => {
                    const clean = e.target.value.replace(/[^\d\-+() ]/g, '');
                    const digits = clean.replace(/[\s\-+()]/g, '');
                    if (digits.length <= 12) setForm({...form, Phone: clean});
                  }} required minLength={7} maxLength={20} placeholder="e.g. +250-78X-XXX-XXX" className="w-full px-3 py-2.5 border-2 border-zinc-200 rounded-xl text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none transition-all" />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-zinc-700 mb-1">Email</label>
                  <input type="email" value={form.Email} onChange={e => setForm({...form, Email: e.target.value})} maxLength={100} className="w-full px-3 py-2.5 border-2 border-zinc-200 rounded-xl text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none transition-all" />
                </div>
              </div>
              <div className="mb-5">
                <label className="block text-sm font-semibold text-zinc-700 mb-1">Address</label>
                <textarea value={form.Address} onChange={e => setForm({...form, Address: e.target.value})} maxLength={255} className="w-full px-3 py-2.5 border-2 border-zinc-200 rounded-xl text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none transition-all resize-y min-h-[70px]" />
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
