import { useState, useContext } from 'react';
import { useNavigate } from 'react-router-dom';
import { AuthContext } from '../App';
import api from '../api/axios';
import Swal from 'sweetalert2';

export default function Login() {
  const [form, setForm] = useState({ Username: '', Password: '' });
  const [loading, setLoading] = useState(false);
  const { setUser } = useContext(AuthContext);
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await api.post('/users/login', form);
      setUser(res.data.user);
      Swal.fire({ icon: 'success', title: 'Login Successful!', timer: 1500, showConfirmButton: false });
      navigate('/');
    } catch (err) {
      Swal.fire({ icon: 'error', title: 'Login Failed', text: err.response?.data?.message || 'Invalid credentials' });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex items-center justify-center min-h-screen bg-gradient-to-br from-[#18181b] via-[#27272a] to-[#1e1b4b]">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md mx-4 p-8 md:p-10">
        <div className="text-center mb-8">
          
          <h2 className="text-2xl font-bold text-zinc-800">Vehicle Rental System</h2>
          <p className="text-zinc-400 mt-1 text-sm">Sign in to your account</p>
        </div>
        <form onSubmit={handleSubmit}>
          <div className="mb-5">
            <label className="block text-sm font-semibold text-zinc-700 mb-1.5">Username</label>
            <input
              type="text"
              value={form.Username}
              onChange={e => setForm({...form, Username: e.target.value})}
              className="w-full px-4 py-3 border-2 border-zinc-200 rounded-xl text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none transition-all"
              required
            />
          </div>
          <div className="mb-6">
            <label className="block text-sm font-semibold text-zinc-700 mb-1.5">Password</label>
            <input
              type="password"
              value={form.Password}
              onChange={e => setForm({...form, Password: e.target.value})}
              className="w-full px-4 py-3 border-2 border-zinc-200 rounded-xl text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none transition-all"
              required
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-700 hover:to-violet-700 disabled:opacity-60 text-white font-semibold rounded-xl text-sm cursor-pointer transition-all shadow-lg shadow-indigo-500/25"
          >
            {loading ? 'Signing in...' : 'Sign In'}
          </button>
        </form>
      </div>
    </div>
  );
}
