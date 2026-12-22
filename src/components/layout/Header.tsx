import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { 
  Shield, 
  MapPin, 
  Flame, 
  AlertTriangle, 
  Users, 
  Award, 
  Sun, 
  Moon, 
  Bell, 
  Search,
  Menu, 
  X,
  PhoneCall,
  Globe,
  Settings,
  HelpCircle
} from 'lucide-react';
import { useTheme } from '../../context/ThemeContext';
import { useSafety } from '../../context/SafetyContext';
import { useToast } from '../../context/ToastContext';

export const Header: React.FC = () => {
  const { theme, toggleTheme } = useTheme();
  const { isSOSActive, triggerSOS, triggerFakeCall } = useSafety();
  const { showToast } = useToast();
  const location = useLocation();
  const navigate = useNavigate();

  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedLang, setSelectedLang] = useState('EN');
  const [isLangMenuOpen, setIsLangMenuOpen] = useState(false);

  const navLinks = [
    { name: 'Home', path: '/' },
    { name: 'AI Navigation', path: '/map', icon: MapPin },
    { name: 'Safety Heatmap', path: '/heatmap', icon: Flame },
    { name: 'SOS Emergency', path: '/sos', icon: AlertTriangle },
    { name: 'Community', path: '/community', icon: Users },
    { name: 'Safe Places', path: '/safe-places', icon: Shield },
    { name: 'Dashboard', path: '/dashboard', icon: Award }
  ];

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchQuery.trim()) return;
    setIsSearchOpen(false);
    showToast(`Searching safe routes for: "${searchQuery}"`, 'Navigating to AI Route finder', 'info');
    navigate(`/map?query=${encodeURIComponent(searchQuery)}`);
    setSearchQuery('');
  };

  return (
    <>
      <header className="sticky top-0 z-40 w-full backdrop-blur-xl bg-[#06070b]/60 border-b border-white/10 transition-colors duration-200">
        <div className="max-w-[1800px] mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-1 sm:gap-4">
          
          {/* Logo */}
          <Link to="/" className="flex items-center gap-2.5 shrink-0 group">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-emerald-400 to-teal-500 flex items-center justify-center shadow-[0_0_15px_rgba(16,185,129,0.3)] group-hover:shadow-[0_0_25px_rgba(16,185,129,0.5)] transition-all">
              <Shield className="w-5 h-5 text-white stroke-[2.5]" />
            </div>
            <div className="flex flex-col">
              <span className="font-outfit font-extrabold text-lg leading-tight tracking-tight text-white transition-colors">
                SAFEPATH<span className="bg-gradient-to-r from-emerald-400 to-cyan-400 bg-clip-text text-transparent">.AI</span>
              </span>
              <span className="text-[9px] text-slate-400 font-mono -mt-0.5 tracking-[0.2em] uppercase">
                Neural Defense
              </span>
            </div>
          </Link>

          {/* Desktop Navigation Links */}
          <nav className="hidden min-[1600px]:flex items-center gap-1">
            {navLinks.map((link) => {
              const isActive = location.pathname === link.path;
              return (
                <Link
                  key={link.path}
                  to={link.path}
                  className={`px-4 py-2 rounded-xl text-sm transition-all font-outfit tracking-wide ${
                    isActive
                      ? 'bg-emerald-500/10 text-emerald-400 font-bold border border-emerald-500/20 shadow-[0_0_15px_rgba(16,185,129,0.1)]'
                      : 'text-slate-300 font-medium hover:text-white hover:bg-white/5 border border-transparent'
                  }`}
                >
                  {link.name}
                </Link>
              );
            })}
          </nav>

          {/* Right Header Actions */}
          <div className="flex items-center gap-1 sm:gap-3">
            
            {/* Quick Search Button */}
            <button
              onClick={() => setIsSearchOpen(true)}
              className="hidden sm:flex p-2.5 rounded-xl text-slate-300 hover:bg-white/5 transition-colors items-center gap-2 text-sm border border-transparent hover:border-white/10"
              title="Search Safe Destinations"
            >
              <Search className="w-4 h-4" />
              <span className="hidden md:inline text-[10px] font-mono text-slate-400 bg-white/5 border border-white/10 rounded px-1.5 py-0.5">
                ⌘K
              </span>
            </button>

            {/* Language Switcher */}
            <div className="relative hidden sm:block">
              <button
                onClick={() => setIsLangMenuOpen(!isLangMenuOpen)}
                className="p-2 rounded-xl text-slate-300 hover:bg-white/5 text-xs font-outfit font-bold flex items-center gap-1.5 transition-colors border border-transparent hover:border-white/10"
              >
                <Globe className="w-4 h-4 text-cyan-400" />
                <span className="hidden sm:inline">{selectedLang}</span>
              </button>
              {isLangMenuOpen && (
                <div className="absolute right-0 mt-2 w-32 glass-panel rounded-xl shadow-xl border border-white/10 py-1 z-50 text-xs font-mono">
                  {['EN - English', 'ES - Español', 'FR - Français', 'HI - हिन्दी'].map((lang) => (
                    <button
                      key={lang}
                      onClick={() => {
                        setSelectedLang(lang.substring(0, 2));
                        setIsLangMenuOpen(false);
                        showToast(`Language set to ${lang}`);
                      }}
                      className="w-full text-left px-3 py-2 hover:bg-white/10 text-slate-300 transition-colors"
                    >
                      {lang}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Light / Dark Mode Toggle */}
            <button
              onClick={toggleTheme}
              className="hidden sm:block p-2.5 rounded-xl text-slate-300 hover:bg-white/5 transition-colors border border-transparent hover:border-white/10"
              aria-label="Toggle dark mode"
            >
              {theme === 'dark' ? (
                <Sun className="w-4 h-4 text-amber-400 glow-text-amber" />
              ) : (
                <Moon className="w-4 h-4 text-cyan-400 glow-text-cyan" />
              )}
            </button>

            {/* Notification Bell */}
            <Link
              to="/notifications"
              className="hidden sm:block relative p-2.5 rounded-xl text-slate-300 hover:bg-white/5 transition-colors border border-transparent hover:border-white/10"
              title="Notifications"
            >
              <Bell className="w-4 h-4" />
              <span className="absolute top-2 right-2 w-2 h-2 rounded-full bg-rose-500 shadow-[0_0_10px_rgba(244,63,94,0.8)] animate-pulse-glow" />
            </Link>

            {/* Quick Fake Call Trigger */}
            <button
              onClick={() => triggerFakeCall('Mom')}
              className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-cyan-500/10 text-cyan-400 hover:bg-cyan-500/20 text-xs font-outfit font-bold transition-all border border-cyan-500/30 hover:shadow-[0_0_15px_rgba(6,182,212,0.2)]"
              title="Simulate incoming call to escape uncomfortable situations"
            >
              <PhoneCall className="w-3.5 h-3.5" />
              <span>Fake Call</span>
            </button>

            {/* Quick Emergency SOS Header Button */}
            <button
              onClick={triggerSOS}
              className={`px-4 py-1.5 rounded-xl text-xs font-bold text-white shadow-md flex items-center gap-1.5 transition-all font-outfit tracking-wide ${
                isSOSActive
                  ? 'bg-rose-600 animate-pulse-ring'
                  : 'bg-rose-500/20 border border-rose-500/50 hover:bg-rose-500 hover:shadow-[0_0_20px_rgba(244,63,94,0.4)]'
              }`}
            >
              <AlertTriangle className="w-3.5 h-3.5" />
              <span>SOS</span>
            </button>

            {/* Profile Avatar Link */}
            <Link
              to="/profile"
              className="w-9 h-9 rounded-xl overflow-hidden border-2 border-emerald-500/30 hover:border-emerald-400 transition-all shrink-0 hover:shadow-[0_0_15px_rgba(16,185,129,0.3)]"
              title="View Profile"
            >
              <img
                src="https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=150&q=80"
                alt="User Profile"
                className="w-full h-full object-cover"
              />
            </Link>

            {/* Mobile Menu Toggle Button */}
            <button
              onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
              className="min-[1600px]:hidden p-2 rounded-xl text-slate-300 hover:bg-white/5 border border-transparent hover:border-white/10"
            >
              {isMobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
            </button>
          </div>

        </div>
      </header>

      {/* Mobile Drawer Menu */}
      {isMobileMenuOpen && (
        <div className="min-[1600px]:hidden fixed inset-x-0 top-16 z-40 bg-white/95 dark:bg-slate-900/95 backdrop-blur-2xl border-b border-slate-200 dark:border-slate-800 p-4 space-y-2 shadow-2xl animate-in slide-in-from-top-4 duration-200">
          <div className="grid grid-cols-2 gap-2 pb-3 border-b border-slate-200 dark:border-slate-800">
            {navLinks.map((link) => (
              <Link
                key={link.path}
                to={link.path}
                onClick={() => setIsMobileMenuOpen(false)}
                className={`p-3 rounded-xl flex items-center gap-2 text-sm font-semibold transition-colors ${
                  location.pathname === link.path
                    ? 'bg-[#6C4CF1] text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200'
                }`}
              >
                {link.icon && <link.icon className="w-4 h-4" />}
                <span>{link.name}</span>
              </Link>
            ))}
          </div>

          <div className="pt-2 flex items-center justify-between">
            <Link
              to="/settings"
              onClick={() => setIsMobileMenuOpen(false)}
              className="flex items-center gap-2 text-xs font-semibold text-slate-600 dark:text-slate-300"
            >
              <Settings className="w-4 h-4" />
              <span>Settings</span>
            </Link>
            <Link
              to="/help"
              onClick={() => setIsMobileMenuOpen(false)}
              className="flex items-center gap-2 text-xs font-semibold text-slate-600 dark:text-slate-300"
            >
              <HelpCircle className="w-4 h-4" />
              <span>Help Center</span>
            </Link>
          </div>
        </div>
      )}

      {/* Cmd+K Search Modal */}
      {isSearchOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-start justify-center pt-20 px-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 w-full max-w-xl rounded-2xl shadow-2xl overflow-hidden animate-in zoom-in-95 duration-150">
            <form onSubmit={handleSearchSubmit} className="p-4 border-b border-slate-200 dark:border-slate-800 flex items-center gap-3">
              <Search className="w-5 h-5 text-slate-400 shrink-0" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Where do you want to go safely? (e.g. University Library, Metro Station)"
                className="w-full bg-transparent text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none text-base"
                autoFocus
              />
              <button
                type="button"
                onClick={() => setIsSearchOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              >
                <X className="w-5 h-5" />
              </button>
            </form>
            <div className="p-4 text-xs text-slate-500 dark:text-slate-400 space-y-2">
              <p className="font-semibold text-slate-400 uppercase tracking-wider">Suggested Safe Locations</p>
              <div className="flex flex-wrap gap-2">
                {['Central Station Metro', 'City Public Library', 'St. Mary Student Residence', 'Tech Innovation Hub'].map((place) => (
                  <button
                    key={place}
                    onClick={() => {
                      setSearchQuery(place);
                      setIsSearchOpen(false);
                      navigate(`/map?query=${encodeURIComponent(place)}`);
                    }}
                    className="px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-[#6C4CF1]/10 hover:text-[#6C4CF1] transition-colors"
                  >
                    📍 {place}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
