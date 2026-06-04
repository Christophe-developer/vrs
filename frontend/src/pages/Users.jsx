import { useState, useEffect } from 'react';
import api from '../api/axios';
import Swal from 'sweetalert2';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import * as XLSX from 'xlsx';

const emptyForm = { Username: '', Password: '', Role: 'staff' };

export default function Users() {
  const [users, setUsers] = useState([]);
  const [showModal, setShowModal] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState(null);

  useEffect(() => { loadUsers(); }, []);

  const loadUsers = async () => {
    try {
      const res = await api.get('/users');
      setUsers(res.data);
    } catch { Swal.fire({ icon: 'error', title: 'Error loading users' }); }
  };

  const openCreate = () => { setForm(emptyForm); setEditingId(null); setShowModal(true); };

  const openEdit = (u) => {
    setForm({ Username: u.Username, Password: '', Role: u.Role });
    setEditingId(u.id);
    setShowModal(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      if (editingId) {
        const payload = { Username: form.Username, Role: form.Role };
        if (form.Password) payload.Password = form.Password;
        await api.put(`/users/${editingId}`, payload);
        Swal.fire({ icon: 'success', title: 'User updated!' });
      } else {
        await api.post('/users', form);
        Swal.fire({ icon: 'success', title: 'User created!' });
      }
      setShowModal(false);
      loadUsers();
    } catch (err) {
      Swal.fire({ icon: 'error', title: 'Error', text: err.response?.data?.message || 'Something went wrong' });
    }
  };

  const handleDelete = async (id) => {
    const result = await Swal.fire({ title: 'Are you sure?', text: 'This action cannot be undone', icon: 'warning', showCancelButton: true, confirmButtonColor: '#f56565', confirmButtonText: 'Delete' });
    if (result.isConfirmed) {
      try {
        await api.delete(`/users/${id}`);
        Swal.fire({ icon: 'success', title: 'Deleted!' });
        loadUsers();
      } catch { Swal.fire({ icon: 'error', title: 'Error deleting' }); }
    }
  };

  const handleExportPDF = () => {
    if (users.length === 0) { Swal.fire({ icon: 'info', title: 'No data to export' }); return; }
    const doc = new jsPDF();
    autoTable(doc, {
      head: [['ID', 'Username', 'Role', 'Created At']],
      body: users.map(u => [String(u.id), u.Username, u.Role, new Date(u.created_at).toLocaleDateString()]),
      startY: 25,
      styles: { fontSize: 9, cellPadding: 3 },
      headStyles: { fillColor: [59, 130, 246] },
      didDrawPage: (d) => {
        doc.setFontSize(14);
        doc.text('Users List', d.settings.margin.left, 15);
        doc.setFontSize(8);
        doc.text(`Generated: ${new Date().toLocaleString()}`, d.settings.margin.left, 22);
      }
    });
    doc.save(`users_${new Date().toISOString().split('T')[0]}.pdf`);
    Swal.fire({ icon: 'success', title: 'PDF Downloaded' });
  };

  const handleExportExcel = () => {
    if (users.length === 0) { Swal.fire({ icon: 'info', title: 'No data to export' }); return; }
    const mapped = users.map(u => ({
      'ID': u.id,
      'Username': u.Username,
      'Role': u.Role,
      'Created At': new Date(u.created_at).toLocaleDateString()
    }));
    const ws = XLSX.utils.json_to_sheet(mapped);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Users');
    XLSX.writeFile(wb, `users_${new Date().toISOString().split('T')[0]}.xlsx`);
    Swal.fire({ icon: 'success', title: 'Excel Downloaded' });
  };

  return (
    <>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
        <h1 className="text-2xl md:text-3xl font-bold text-zinc-800">User Management</h1>
        <div className="flex gap-2 items-center">
          <button onClick={handleExportPDF} className="px-3 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs font-semibold cursor-pointer transition-all shadow-sm">PDF</button>
          <button onClick={handleExportExcel} className="px-3 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-semibold cursor-pointer transition-all shadow-sm">Excel</button>
          <button onClick={openCreate} className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-sm font-semibold cursor-pointer transition-all shadow-sm">+ Add User</button>
        </div>
      </div>

      <div className="bg-white rounded-xl shadow-sm border border-zinc-200 overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-zinc-50 text-gray-600 uppercase text-xs tracking-wider">
              <th className="text-left px-4 py-3 font-semibold">ID</th>
              <th className="text-left px-4 py-3 font-semibold">Username</th>
              <th className="text-left px-4 py-3 font-semibold">Role</th>
              <th className="text-left px-4 py-3 font-semibold">Created At</th>
              <th className="text-left px-4 py-3 font-semibold">Actions</th>
            </tr>
          </thead>
          <tbody>
            {users.map(u => (
              <tr key={u.id} className="border-t border-zinc-200 hover:bg-indigo-50/50">
                <td className="px-4 py-3">{u.id}</td>
                <td className="px-4 py-3 font-medium">{u.Username}</td>
                <td className="px-4 py-3">
                  <span className={`inline-block px-3 py-1 rounded-full text-xs font-semibold ${u.Role === 'admin' ? 'bg-indigo-100 text-indigo-800' : 'bg-emerald-100 text-emerald-800'}`}>{u.Role}</span>
                </td>
                <td className="px-4 py-3">{new Date(u.created_at).toLocaleDateString()}</td>
                <td className="px-4 py-3">
                  <div className="flex gap-1.5">
                    <button onClick={() => openEdit(u)} className="px-3 py-1.5 bg-amber-100 hover:bg-amber-200 text-amber-800 rounded-lg text-xs font-semibold cursor-pointer transition-colors">Edit</button>
                    <button onClick={() => handleDelete(u.id)} className="px-3 py-1.5 bg-rose-100 hover:bg-rose-200 text-rose-700 rounded-lg text-xs font-semibold cursor-pointer transition-colors">Delete</button>
                  </div>
                </td>
              </tr>
            ))}
            {users.length === 0 && <tr><td colSpan={5} className="text-center py-10 text-zinc-400">No users found</td></tr>}
          </tbody>
        </table>
      </div>

      {showModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4 backdrop-blur-sm" onClick={() => setShowModal(false)}>
          <div className="bg-white rounded-2xl w-full max-w-md p-6 md:p-8 shadow-2xl" onClick={e => e.stopPropagation()}>
            <h3 className="text-xl font-bold text-zinc-800 mb-5">{editingId ? 'Edit User' : 'Add User'}</h3>
            <form onSubmit={handleSubmit}>
              <div className="mb-4">
                <label className="block text-sm font-semibold text-zinc-700 mb-1">Username *</label>
                <input value={form.Username} onChange={e => setForm({...form, Username: e.target.value})} required minLength={3} maxLength={50} className="w-full px-3 py-2.5 border-2 border-zinc-200 rounded-lg text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none transition-all" />
              </div>
              <div className="mb-4">
                <label className="block text-sm font-semibold text-zinc-700 mb-1">
                  Password {editingId ? <span className="text-zinc-400 font-normal">(leave blank to keep current)</span> : '*'}
                </label>
                <input type="password" value={form.Password} onChange={e => setForm({...form, Password: e.target.value})} required={!editingId} minLength={4} maxLength={255} className="w-full px-3 py-2.5 border-2 border-zinc-200 rounded-lg text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none transition-all" />
              </div>
              <div className="mb-5">
                <label className="block text-sm font-semibold text-zinc-700 mb-1">Role</label>
                <select value={form.Role} onChange={e => setForm({...form, Role: e.target.value})} className="w-full px-3 py-2.5 border-2 border-zinc-200 rounded-lg text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none transition-all bg-white">
                  <option value="staff">Staff</option>
                  <option value="admin">Admin</option>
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
