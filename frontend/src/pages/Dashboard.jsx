import { useState, useEffect } from 'react';
import api from '../api/axios';
import { Link } from 'react-router-dom';

const cards = [
  { label: 'Total Customers', key: 'customers', color: 'from-indigo-500 to-violet-500', link: '/customers' },
  { label: 'Total Vehicles', key: 'vehicles', color: 'from-emerald-500 to-teal-500', link: '/vehicles' },
  { label: 'Reservations', key: 'reservations', color: 'from-violet-500 to-purple-500', link: '/reservations' },
  { label: 'Active Rentals', key: 'active', color: 'from-amber-500 to-orange-500', link: '/reservations' },
];

export default function Dashboard() {
  const [stats, setStats] = useState({ customers: 0, vehicles: 0, reservations: 0, active: 0 });

  useEffect(() => {
    Promise.all([
      api.get('/customers'),
      api.get('/vehicles'),
      api.get('/reservations')
    ]).then(([c, v, r]) => {
      setStats({
        customers: c.data.length,
        vehicles: v.data.length,
        reservations: r.data.length,
        active: r.data.filter(x => x.Rental_Status === 'active').length
      });
    }).catch(() => {});
  }, []);

  return (
    <>
      <h1 className="text-2xl md:text-3xl font-bold text-zinc-800 mb-6">Dashboard</h1>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 md:gap-6">
        {cards.map(card => (
          <div key={card.key} className="bg-white rounded-xl shadow-sm p-5 md:p-6 border border-zinc-100 hover:shadow-md hover:border-indigo-100 transition-all duration-200">
            <div className={`w-10 h-10 rounded-lg bg-gradient-to-br ${card.color} mb-3 shadow-sm`} />
            <p className="text-xs font-semibold text-zinc-500 uppercase tracking-wider mb-1">{card.label}</p>
            <p className="text-3xl md:text-4xl font-bold text-zinc-800 mb-3">{stats[card.key]}</p>
            <Link to={card.link} className="text-sm text-indigo-600 hover:text-indigo-800 font-medium">
              View all &rarr;
            </Link>
          </div>
        ))}
      </div>
    </>
  );
}
