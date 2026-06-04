import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { useState, useEffect, createContext } from 'react';
import api from './api/axios';
import Navbar from './components/Navbar';
import Footer from './components/Footer';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import Customers from './pages/Customers';
import Vehicles from './pages/Vehicles';
import Reservations from './pages/Reservations';
import Reports from './pages/Reports';
import Users from './pages/Users';

export const AuthContext = createContext();

function App() {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get('/check-session')
      .then(res => {
        if (res.data.authenticated) setUser(res.data.user);
      })
      .catch(() => setUser(null))
      .finally(() => setLoading(false));
  }, []);

  const logout = async () => {
    await api.post('/logout');
    setUser(null);
  };

  if (loading) return (
    <div className="flex items-center justify-center h-screen text-xl text-indigo-500 font-semibold">
      Loading...
    </div>
  );

  return (
    <AuthContext.Provider value={{ user, setUser, logout }}>
      <BrowserRouter>
        {user && <Navbar />}
        <div className={user ? 'pt-16 min-h-screen bg-slate-50 flex flex-col' : ''}>
          <div className="flex-1 p-4 md:p-6">
            <Routes>
              <Route path="/login" element={user ? <Navigate to="/" /> : <Login />} />
              <Route path="/" element={user ? <Dashboard /> : <Navigate to="/login" />} />
              <Route path="/customers" element={user ? <Customers /> : <Navigate to="/login" />} />
              <Route path="/vehicles" element={user ? <Vehicles /> : <Navigate to="/login" />} />
              <Route path="/reservations" element={user ? <Reservations /> : <Navigate to="/login" />} />
              <Route path="/reports" element={user ? <Reports /> : <Navigate to="/login" />} />
              <Route path="/users" element={user ? <Users /> : <Navigate to="/login" />} />
            </Routes>
          </div>
          {user && <Footer />}
        </div>
      </BrowserRouter>
    </AuthContext.Provider>
  );
}

export default App;
