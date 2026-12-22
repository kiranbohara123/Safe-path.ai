import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Home, MapPin, AlertTriangle, Users, User } from 'lucide-react';
import { useSafety } from '../../context/SafetyContext';

export const MobileNav: React.FC = () => {
  const location = useLocation();
  const { triggerSOS, isSOSActive } = useSafety();

  const navItems = [
    { name: 'Home', path: '/', icon: Home },
    { name: 'Route', path: '/map', icon: MapPin },
    { name: 'SOS', path: '/sos', icon: AlertTriangle, isSos: true },
    { name: 'Feed', path: '/community', icon: Users },
    { name: 'Profile', path: '/profile', icon: User }
  ];

  return (
    <nav className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-[#06070b]/80 backdrop-blur-xl border-t border-white/10 px-3 py-2 pb-safe">
      <div className="flex items-center justify-around relative">
        <div className="absolute inset-0 bg-gradient-to-r from-emerald-500/5 via-cyan-500/5 to-purple-500/5 pointer-events-none rounded-full blur-xl"></div>
        {navItems.map((item) => {
          const isActive = location.pathname === item.path;

          if (item.isSos) {
            return (
              <button
                key={item.name}
                onClick={triggerSOS}
                className={`-mt-6 w-16 h-16 rounded-full flex flex-col items-center justify-center text-white font-bold shadow-xl border border-rose-500/50 transition-all z-10 ${
                  isSOSActive
                    ? 'bg-rose-600 animate-pulse-ring'
                    : 'bg-rose-500/20 backdrop-blur-md hover:bg-rose-500 hover:scale-105 shadow-[0_0_25px_rgba(244,63,94,0.3)]'
                }`}
              >
                <AlertTriangle className="w-6 h-6 stroke-[2.5]" />
                <span className="text-[10px] font-outfit font-extrabold tracking-widest mt-0.5">SOS</span>
              </button>
            );
          }

          return (
            <Link
              key={item.path}
              to={item.path}
              className={`flex flex-col items-center gap-1.5 py-1.5 px-4 rounded-xl transition-all z-10 ${
                isActive
                  ? 'text-emerald-400 bg-emerald-500/10 border border-emerald-500/20'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-white/5 border border-transparent'
              }`}
            >
              <item.icon className={`w-5 h-5 ${isActive ? 'stroke-[2.5] glow-text-emerald' : 'stroke-2'}`} />
              <span className="text-[10px] font-mono leading-none">{item.name}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
};
