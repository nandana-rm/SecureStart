import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Shield, LogOut, User, Globe, Activity, Lock } from 'lucide-react';
import { getCurrentUser, authApi } from '../services/api';

export default function Navbar() {
  const navigate = useNavigate();
  const user = getCurrentUser();

  const handleLogout = () => {
    authApi.logout();
    navigate('/login');
  };

  return (
    <header className="bg-white border-b border-slate-200 sticky top-0 z-30">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between h-16 items-center">
          <div className="flex items-center space-x-8">
            <Link to="/dashboard" className="flex items-center space-x-2 text-indigo-600 font-bold text-xl tracking-tight">
              <Shield className="w-7 h-7 text-indigo-600" />
              <span className="text-slate-900 font-extrabold">Secure<span className="text-indigo-600">Start</span></span>
            </Link>

            {user && (
              <nav className="hidden md:flex space-x-4">
                <Link
                  to="/dashboard"
                  className="text-slate-600 hover:text-indigo-600 px-3 py-2 text-sm font-medium transition flex items-center gap-1.5"
                >
                  <Globe className="w-4 h-4" /> Websites
                </Link>
                {user.role === 'admin' && (
                  <Link
                    to="/admin"
                    className="text-slate-600 hover:text-indigo-600 px-3 py-2 text-sm font-medium transition flex items-center gap-1.5"
                  >
                    <Activity className="w-4 h-4" /> Admin Governance
                  </Link>
                )}
              </nav>
            )}
          </div>

          <div className="flex items-center space-x-4">
            {user ? (
              <div className="flex items-center space-x-3">
                <div className="flex items-center space-x-2 text-sm text-slate-700 bg-slate-100 px-3 py-1.5 rounded-full border border-slate-200">
                  <User className="w-4 h-4 text-slate-500" />
                  <span className="font-medium">{user.name}</span>
                  <span className="text-xs uppercase px-1.5 py-0.5 rounded bg-indigo-100 text-indigo-800 font-semibold">
                    {user.role}
                  </span>
                </div>
                <button
                  onClick={handleLogout}
                  title="Log out"
                  className="p-2 text-slate-500 hover:text-rose-600 hover:bg-slate-100 rounded-lg transition"
                >
                  <LogOut className="w-5 h-5" />
                </button>
              </div>
            ) : (
              <Link
                to="/login"
                className="inline-flex items-center px-4 py-2 text-sm font-medium rounded-lg text-white bg-indigo-600 hover:bg-indigo-700 shadow-sm transition"
              >
                Sign In
              </Link>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}
