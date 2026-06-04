import { NavLink} from 'react-router-dom';
import { useContext } from 'react';
import { AuthContext } from '../App';

export default function Navbar() {
  const { user, logout } = useContext(AuthContext);

  const linkClass = ({ isActive }) =>
    `px-4 py-2 text-sm rounded-lg transition-all duration-200 ${
      isActive
        ? 'bg-white/20 text-white font-semibold'
        : 'text-blue-100 hover:text-white hover:bg-white/10'
    }`;

  return (
    <div>
    <nav className="fixed top-0 left-0 w-full h-16 bg-blue-600 text-white z-50 flex items-center shadow-lg px-4">
      <div className="flex items-center gap-3 shrink-0 mr-6">
       
        <h2 className="text-lg font-bold tracking-tight leading-tight">
          <span className="text-white">VRS</span> Management
        </h2>
      </div>

      <ul className="flex items-center gap-1 flex-1">
        <li><NavLink to="/" end className={linkClass}>Dashboard</NavLink></li>
        <li><NavLink to="/customers" className={linkClass}>Customers</NavLink></li>
        <li><NavLink to="/vehicles" className={linkClass}>Vehicles</NavLink></li>
        <li><NavLink to="/reservations" className={linkClass}>Reservations</NavLink></li>
        <li><NavLink to="/reports" className={linkClass}>Reports</NavLink></li>
        {user?.Role === 'admin' && <li><NavLink to="/users" className={linkClass}>Users</NavLink></li>}
      </ul>

      <div className="flex items-center gap-3 shrink-0">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-full bg-white/20 flex items-center justify-center text-white font-bold text-xs">
            {user?.Username?.charAt(0).toUpperCase()}
          </div>
          <span className="text-sm text-white font-medium">{user?.Username}</span>
        </div>
        <button onClick={logout} className="px-3 py-1.5 bg-white/20 hover:bg-white/30 text-white text-sm rounded-lg cursor-pointer transition-all">
          Logout
        </button>
      </div>
    </nav>
    <div className="mt-16">
      
    </div>
    </div>
  );
}
