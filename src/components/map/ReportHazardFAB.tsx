import React, { useState } from 'react';
import { AlertTriangle, Plus, ShieldAlert, Zap, Users, X, MapPin } from 'lucide-react';
import { useSafety } from '../../context/SafetyContext';
import { useToast } from '../../context/ToastContext';

export const ReportHazardFAB: React.FC = () => {
  const [isOpen, setIsOpen] = useState(false);
  const { userLocation, addIncident, addSafePlace } = useSafety();
  const { showToast } = useToast();

  const handleReportHazard = (type: string, title: string, description: string, severity: 'critical' | 'medium') => {
    addIncident({
      id: `rep_${Date.now()}`,
      type: type as any,
      title,
      description,
      locationName: 'Current Location',
      reportedBy: 'User',
      isAnonymous: true,
      commentsCount: 0,
      status: 'active',
      coordinates: userLocation,
      severity,
      timestamp: 'Just now',
      upvotesCount: 1,
      isVerified: false
    });
    setIsOpen(false);
    showToast('Hazard Reported', `Your report for "${title}" has been added to the heatmap.`, 'success');
  };

  const handleReportSafePlace = () => {
    addSafePlace({
      id: `sp_${Date.now()}`,
      type: 'hospital', // using hospital icon as generic safe place for now
      name: 'Community Safe Haven',
      address: 'Reported by User',
      coordinates: userLocation,
      isOpen24Hours: true,
      phone: 'N/A',
      distance: '0.1 km',
      rating: 4.5,
      features: ['24/7 Monitoring', 'Safe Zone']
    });
    setIsOpen(false);
    showToast('Safe Place Reported', 'Thank you for adding a safe haven for others.', 'success');
  };

  return (
    <>
      <button
        onClick={() => setIsOpen(true)}
        className="fixed bottom-6 left-1/2 -translate-x-1/2 md:translate-x-0 md:left-auto md:right-6 md:bottom-28 z-40 bg-rose-600 hover:bg-rose-500 text-white rounded-full p-4 shadow-[0_0_20px_rgba(244,63,94,0.5)] transition-all hover:scale-105 flex items-center gap-2 font-bold font-outfit"
      >
        <Plus className="w-5 h-5" />
        <span className="hidden sm:inline">Report Hazard</span>
      </button>

      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <div className="bg-slate-900 border border-slate-700 p-6 rounded-2xl max-w-sm w-full shadow-2xl relative animate-in fade-in zoom-in duration-200">
            <button 
              onClick={() => setIsOpen(false)}
              className="absolute top-4 right-4 text-slate-400 hover:text-white"
            >
              <X className="w-5 h-5" />
            </button>
            <h3 className="text-xl font-outfit font-bold text-white mb-4 flex items-center gap-2">
              <AlertTriangle className="w-5 h-5 text-rose-500" />
              Community Report
            </h3>
            <p className="text-sm text-slate-400 mb-6 font-mono">
              Pin a hazard or safe place to your current location to help other SafePath users.
            </p>
            
            <div className="space-y-3">
              <button 
                onClick={() => handleReportHazard('suspicious', 'Suspicious Activity', 'Group of individuals loitering', 'medium')}
                className="w-full p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 hover:bg-rose-500/20 flex items-center gap-3 transition-colors"
              >
                <Users className="w-5 h-5 text-rose-400" />
                <div className="text-left">
                  <div className="text-rose-100 font-bold text-sm">Suspicious Activity</div>
                  <div className="text-rose-400/70 text-xs">Groups, harassment, or threats</div>
                </div>
              </button>

              <button 
                onClick={() => handleReportHazard('broken_light', 'Broken Streetlights', 'Pitch black walkway', 'medium')}
                className="w-full p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 hover:bg-amber-500/20 flex items-center gap-3 transition-colors"
              >
                <Zap className="w-5 h-5 text-amber-400" />
                <div className="text-left">
                  <div className="text-amber-100 font-bold text-sm">Broken Streetlight</div>
                  <div className="text-amber-400/70 text-xs">Very dark or unlit path</div>
                </div>
              </button>

              <button 
                onClick={() => handleReportHazard('crime', 'Active Crime / Danger', 'Immediate threat to safety', 'critical')}
                className="w-full p-3 rounded-xl bg-red-600/20 border border-red-500/50 hover:bg-red-600/40 flex items-center gap-3 transition-colors"
              >
                <ShieldAlert className="w-5 h-5 text-red-500" />
                <div className="text-left">
                  <div className="text-red-100 font-bold text-sm">Active Danger</div>
                  <div className="text-red-400/70 text-xs">Critical threat, avoid area</div>
                </div>
              </button>

              <div className="border-t border-slate-700 my-2 pt-2"></div>

              <button 
                onClick={handleReportSafePlace}
                className="w-full p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 hover:bg-emerald-500/20 flex items-center gap-3 transition-colors"
              >
                <MapPin className="w-5 h-5 text-emerald-400" />
                <div className="text-left">
                  <div className="text-emerald-100 font-bold text-sm">Safe Place</div>
                  <div className="text-emerald-400/70 text-xs">Open 24/7 business or safe zone</div>
                </div>
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
