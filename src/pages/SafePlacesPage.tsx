import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { 
  Shield, 
  MapPin, 
  Phone, 
  Search, 
  Navigation
} from 'lucide-react';
import { MOCK_SAFE_PLACES } from '../data/mockSafePlaces';
import type { SafePlace } from '../types';
import { useToast } from '../context/ToastContext';

export const SafePlacesPage: React.FC = () => {
  const navigate = useNavigate();
  const { showToast } = useToast();

  const [places] = useState<SafePlace[]>(MOCK_SAFE_PLACES);
  const [activeCategory, setActiveCategory] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const filteredPlaces = places.filter((p) => {
    const matchesCategory = activeCategory === 'all' || p.type === activeCategory;
    const matchesQuery = p.name.toLowerCase().includes(searchQuery.toLowerCase()) || p.address.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesCategory && matchesQuery;
  });

  const getCategoryIcon = (type: string) => {
    switch (type) {
      case 'police': return '👮';
      case 'hospital': return '🏥';
      case 'pharmacy': return '💊';
      case 'safe_shelter': return '🏠';
      default: return '📍';
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-300 text-xs font-bold uppercase tracking-wider mb-2">
            <Shield className="w-3.5 h-3.5" />
            <span>Illustrative directory</span>
          </div>
          <h1 className="text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
            Safe Places Directory
          </h1>
          <p className="text-slate-600 dark:text-slate-400 text-sm mt-1">
            Sample facility listings, not verified operational availability or registered alert recipients. Use the route map for public-source nearby facilities.
          </p>
        </div>

        {/* Search Input */}
        <div className="relative w-full md:w-72">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search safe place..."
            className="w-full pl-10 pr-4 py-2.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none"
          />
        </div>
      </div>

      <Link to="/safe-haven-enrollment" className="inline-flex rounded-xl bg-emerald-500 px-4 py-3 font-semibold text-slate-950">Enroll a safe haven / review applications</Link>
      {/* Category Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto pb-2 text-xs font-semibold">
        {[
          { id: 'all', label: 'All Safe Havens' },
          { id: 'police', label: '👮 Police Booths' },
          { id: 'hospital', label: '🏥 24/7 Hospitals' },
          { id: 'pharmacy', label: '💊 24/7 Pharmacies' },
          { id: 'safe_shelter', label: '🏠 Safe Shelters' }
        ].map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveCategory(tab.id)}
            className={`px-4 py-2 rounded-xl transition-all shrink-0 border ${
              activeCategory === tab.id
                ? 'bg-[#6C4CF1] text-white border-[#6C4CF1] shadow-md'
                : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-800'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Safe Places List Grid */}
      <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
        {filteredPlaces.map((place) => (
          <div
            key={place.id}
            className="p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-lg space-y-4 hover:shadow-xl transition-all flex flex-col justify-between"
          >
            <div className="space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-2">
                  <div className="w-10 h-10 rounded-2xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-xl shrink-0">
                    {getCategoryIcon(place.type)}
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-slate-900 dark:text-white leading-tight">{place.name}</h3>
                    <span className="text-[11px] font-semibold text-emerald-600">
                      🟢 Sample hours, unverified • {place.distance} away
                    </span>
                  </div>
                </div>
              </div>

              <p className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1">
                <MapPin className="w-3.5 h-3.5 text-[#6C4CF1] shrink-0" />
                <span className="truncate">{place.address}</span>
              </p>

              {/* Feature Tags */}
              <div className="flex flex-wrap gap-1.5 pt-1">
                {place.features.map((feat) => (
                  <span
                    key={feat}
                    className="px-2.5 py-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-[10px] font-medium text-slate-600 dark:text-slate-300"
                  >
                    ✓ {feat}
                  </span>
                ))}
              </div>
            </div>

            {/* Action Buttons */}
            <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex items-center gap-2">
              <button
                onClick={() => {
                  showToast(`Navigating to ${place.name}`);
                  navigate(`/map?query=${encodeURIComponent(place.name)}`);
                }}
                className="flex-1 py-2.5 px-3 rounded-xl bg-[#6C4CF1] hover:bg-[#5A39E0] text-white font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-1.5 shadow-md"
              >
                <Navigation className="w-3.5 h-3.5" />
                <span>Navigate</span>
              </button>

              <a
                aria-disabled="true"
                className="py-2.5 px-3 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-semibold text-xs flex items-center gap-1"
              >
                <Phone className="w-3.5 h-3.5 text-emerald-500" />
                <span>Sample only</span>
              </a>
            </div>

          </div>
        ))}
      </div>

    </div>
  );
};
