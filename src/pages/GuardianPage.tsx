import React, { useState } from 'react';
import { 
  Users, 
  Battery, 
  UserPlus, 
  Clock, 
  Copy, 
  X,
  Trash2
} from 'lucide-react';
import { useSafety } from '../context/SafetyContext';
import { useToast } from '../context/ToastContext';
import { MOCK_GUARDIANS } from '../data/mockGuardians';
import type { Guardian } from '../types';

export const GuardianPage: React.FC = () => {
  const { guardianShareLink, isGuardianModeActive, toggleGuardianMode } = useSafety();
  const { showToast } = useToast();

  const [guardians, setGuardians] = useState<Guardian[]>(MOCK_GUARDIANS);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);

  const [newGuardianName, setNewGuardianName] = useState('');
  const [newGuardianRelation, setNewGuardianRelation] = useState('Friend');
  const [newGuardianPhone, setNewGuardianPhone] = useState('');

  const handleCopyLink = () => {
    navigator.clipboard.writeText(guardianShareLink);
    showToast('Link Copied to Clipboard!', 'Share this URL with trusted contacts for 5G live tracking', 'success');
  };

  const handleAddGuardianSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newGuardianName || !newGuardianPhone) return;

    const newG: Guardian = {
      id: `g-${Date.now()}`,
      name: newGuardianName,
      relationship: newGuardianRelation,
      phone: newGuardianPhone,
      isOnline: true,
      lastActive: 'Just added',
      avatar: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=200&q=80',
      isTracking: true,
      batteryLevel: 98
    };

    setGuardians([...guardians, newG]);
    setIsAddModalOpen(false);
    setNewGuardianName('');
    setNewGuardianPhone('');
    showToast('Guardian Added Successfully', `${newGuardianName} can now view your live trip telemetry`, 'success');
  };

  const handleDeleteGuardian = (id: string) => {
    setGuardians(guardians.filter((g) => g.id !== id));
    showToast('Guardian Removed', 'Contact has been unlinked from live tracking', 'info');
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-500/10 text-indigo-600 dark:text-indigo-300 text-xs font-bold uppercase tracking-wider mb-2">
            <Users className="w-3.5 h-3.5" />
            <span>Encrypted Live Tracking</span>
          </div>
          <h1 className="text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
            Guardian Protection Network
          </h1>
          <p className="text-slate-600 dark:text-slate-400 text-sm mt-1">
            Manage your trusted circle who receive automated departure/arrival alerts and live GPS telemetry.
          </p>
        </div>

        <button
          onClick={() => setIsAddModalOpen(true)}
          className="px-5 py-2.5 rounded-2xl bg-[#6C4CF1] hover:bg-[#5A39E0] text-white font-bold text-xs uppercase tracking-wider shadow-lg shadow-[#6C4CF1]/20 transition-all flex items-center gap-2"
        >
          <UserPlus className="w-4 h-4" />
          <span>Add New Guardian</span>
        </button>
      </div>

      {/* Active Trip Live Sharing Banner Card */}
      <div className="p-8 rounded-3xl bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 text-white shadow-2xl space-y-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-ping" />
              <h3 className="text-xl font-bold">Active 5G Guardian Live Broadcast</h3>
            </div>
            <p className="text-slate-400 text-xs sm:text-sm">
              Your real-time GPS path, battery level (92%), and ETA are encrypted and accessible via your secure link.
            </p>
          </div>

          <button
            onClick={toggleGuardianMode}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-colors ${
              isGuardianModeActive
                ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                : 'bg-slate-800 text-slate-400'
            }`}
          >
            {isGuardianModeActive ? '🟢 Guardian Mode ON' : '⚪ Guardian Mode Paused'}
          </button>
        </div>

        {/* Link box */}
        <div className="flex flex-col sm:flex-row items-center gap-3 bg-slate-900/80 p-3 rounded-2xl border border-slate-800">
          <input
            type="text"
            readOnly
            value={guardianShareLink}
            className="w-full bg-transparent text-xs text-indigo-300 font-mono focus:outline-none px-2"
          />
          <button
            onClick={handleCopyLink}
            className="w-full sm:w-auto px-4 py-2 rounded-xl bg-[#6C4CF1] hover:bg-[#5A39E0] text-white font-bold text-xs uppercase tracking-wider shrink-0 flex items-center justify-center gap-1.5"
          >
            <Copy className="w-3.5 h-3.5" />
            <span>Copy Link</span>
          </button>
        </div>
      </div>

      {/* Guardians List Grid */}
      <div className="space-y-4">
        <h3 className="text-base font-bold text-slate-900 dark:text-white">
          Your Trusted Guardians ({guardians.length})
        </h3>

        <div className="grid md:grid-cols-3 gap-6">
          {guardians.map((g) => (
            <div
              key={g.id}
              className="p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-lg space-y-4 relative group"
            >
              <button
                onClick={() => handleDeleteGuardian(g.id)}
                className="absolute top-4 right-4 p-1 text-slate-400 hover:text-red-500 opacity-0 group-hover:opacity-100 transition-opacity"
                title="Remove Guardian"
              >
                <Trash2 className="w-4 h-4" />
              </button>

              <div className="flex items-center gap-3">
                <div className="relative">
                  <img src={g.avatar} alt={g.name} className="w-12 h-12 rounded-2xl object-cover border" />
                  {g.isOnline && (
                    <span className="absolute -bottom-1 -right-1 w-3.5 h-3.5 bg-emerald-500 border-2 border-white dark:border-slate-900 rounded-full" />
                  )}
                </div>
                <div>
                  <h4 className="text-base font-bold text-slate-900 dark:text-white">{g.name}</h4>
                  <p className="text-xs text-slate-500">{g.relationship} • {g.phone}</p>
                </div>
              </div>

              <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500">
                <span className="flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5 text-indigo-500" />
                  <span>{g.lastActive}</span>
                </span>
                <span className="flex items-center gap-1 font-semibold text-emerald-600">
                  <Battery className="w-3.5 h-3.5" />
                  <span>{g.batteryLevel}% Battery Shared</span>
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Add Guardian Modal */}
      {isAddModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 max-w-md w-full rounded-3xl p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-slate-900 dark:text-white">Add Trusted Guardian</h3>
              <button onClick={() => setIsAddModalOpen(false)} className="p-1 text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleAddGuardianSubmit} className="space-y-4">
              <div>
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300">Full Name</label>
                <input
                  type="text"
                  required
                  value={newGuardianName}
                  onChange={(e) => setNewGuardianName(e.target.value)}
                  placeholder="e.g. Maya Lin"
                  className="w-full mt-1 px-4 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm focus:outline-none"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300">Relationship</label>
                <select
                  value={newGuardianRelation}
                  onChange={(e) => setNewGuardianRelation(e.target.value)}
                  className="w-full mt-1 px-4 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm focus:outline-none"
                >
                  <option value="Sister">Sister</option>
                  <option value="Father">Father</option>
                  <option value="Mother">Mother</option>
                  <option value="Partner">Partner</option>
                  <option value="Friend">Best Friend / Roommate</option>
                </select>
              </div>

              <div>
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300">Mobile Phone Number</label>
                <input
                  type="tel"
                  required
                  value={newGuardianPhone}
                  onChange={(e) => setNewGuardianPhone(e.target.value)}
                  placeholder="+1 (555) 000-0000"
                  className="w-full mt-1 px-4 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm focus:outline-none"
                />
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsAddModalOpen(false)}
                  className="px-4 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-semibold text-slate-600 dark:text-slate-300"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-xl bg-[#6C4CF1] hover:bg-[#5A39E0] text-white text-xs font-bold uppercase tracking-wider"
                >
                  Save Guardian
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
};
