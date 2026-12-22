import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  AlertTriangle, 
  MapPin, 
  Sparkles, 
  ArrowLeft,
  ArrowRight
} from 'lucide-react';
import { useToast } from '../context/ToastContext';

export const ReportPage: React.FC = () => {
  const navigate = useNavigate();
  const { showToast } = useToast();

  const [step, setStep] = useState<number>(1);
  const [reportType, setReportType] = useState('broken_light');
  const [locationName, setLocationName] = useState('');
  const [description, setDescription] = useState('');
  const [isAnonymous, setIsAnonymous] = useState(false);
  const [severity, setSeverity] = useState('medium');

  const handleNext = (e: React.FormEvent) => {
    e.preventDefault();
    if (step < 3) {
      setStep(step + 1);
    } else {
      showToast('Incident Report Submitted!', 'AI is recalculating local route safety scores', 'success');
      navigate('/community');
    }
  };

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      
      <button
        onClick={() => navigate('/community')}
        className="flex items-center gap-1 text-xs font-bold text-slate-500 hover:text-slate-900 dark:hover:text-white"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>Back to Community Feed</span>
      </button>

      {/* Header */}
      <div className="space-y-2">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#6C4CF1]/10 text-[#6C4CF1] dark:text-indigo-300 text-xs font-bold uppercase tracking-wider">
          <AlertTriangle className="w-3.5 h-3.5" />
          <span>Community Shield Reporter</span>
        </div>
        <h1 className="text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
          Report Safety Hazard or Incident
        </h1>
        <p className="text-slate-600 dark:text-slate-400 text-sm">
          Step {step} of 3 • Your report helps thousands of women navigate around unlit or risky areas.
        </p>
      </div>

      {/* Multi-step Form */}
      <div className="p-8 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xl space-y-6">
        
        <form onSubmit={handleNext} className="space-y-6">
          
          {step === 1 && (
            <div className="space-y-5 animate-in fade-in duration-200">
              <h3 className="text-base font-bold text-slate-900 dark:text-white">1. Select Incident Type</h3>
              
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {[
                  { id: 'broken_light', label: '💡 Broken Streetlight', desc: 'Unlit street segment' },
                  { id: 'harassment', label: '⚠️ Verbal Harassment', desc: 'Catcalling or loitering' },
                  { id: 'dark_street', label: '🌙 Dark Alleyway', desc: 'No CCTV or lighting' },
                  { id: 'suspicious', label: '👀 Suspicious Behavior', desc: 'Unfamiliar idling vehicle' },
                  { id: 'unsafe_construction', label: '🚧 Road Hazard', desc: 'Unmarked trench' }
                ].map((type) => (
                  <button
                    type="button"
                    key={type.id}
                    onClick={() => setReportType(type.id)}
                    className={`p-4 rounded-2xl border text-left space-y-1 transition-all ${
                      reportType === type.id
                        ? 'bg-[#6C4CF1]/10 border-[#6C4CF1] text-[#6C4CF1] font-bold shadow-md'
                        : 'border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:border-slate-300'
                    }`}
                  >
                    <div className="text-sm">{type.label}</div>
                    <div className="text-[11px] text-slate-500 font-normal">{type.desc}</div>
                  </button>
                ))}
              </div>

              <div>
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300">Severity Assessment</label>
                <div className="grid grid-cols-3 gap-3 mt-2">
                  {['low', 'medium', 'high'].map((sev) => (
                    <button
                      type="button"
                      key={sev}
                      onClick={() => setSeverity(sev)}
                      className={`p-2.5 rounded-xl border text-xs font-bold uppercase tracking-wider text-center transition-all ${
                        severity === sev
                          ? 'bg-red-500/10 border-red-500 text-red-600'
                          : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      {sev} Risk
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-5 animate-in fade-in duration-200">
              <h3 className="text-base font-bold text-slate-900 dark:text-white">2. Location & Details</h3>

              <div>
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300">Exact Location or Landmark</label>
                <div className="flex items-center gap-2 mt-1.5 px-4 py-3 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                  <MapPin className="w-4 h-4 text-[#6C4CF1] shrink-0" />
                  <input
                    type="text"
                    required
                    value={locationName}
                    onChange={(e) => setLocationName(e.target.value)}
                    placeholder="e.g. Corner of 5th Ave & Oak Street"
                    className="w-full bg-transparent text-sm text-slate-900 dark:text-white focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300">Incident Description</label>
                <textarea
                  rows={4}
                  required
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Describe what you observed (e.g. 3 streetlights out after 8:30 PM...)"
                  className="w-full mt-1.5 p-4 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white focus:outline-none"
                />
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-5 animate-in fade-in duration-200">
              <h3 className="text-base font-bold text-slate-900 dark:text-white">3. Review & Privacy</h3>

              {/* AI Impact Summary */}
              <div className="p-4 rounded-2xl bg-gradient-to-r from-[#6C4CF1]/10 to-indigo-500/10 border border-[#6C4CF1]/20 space-y-2">
                <div className="flex items-center gap-2 text-xs font-bold text-[#6C4CF1]">
                  <Sparkles className="w-4 h-4" />
                  <span>AI Telemetry Assessment</span>
                </div>
                <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                  Submitting this report will instantly update the safety index for 3 nearby pedestrian routes and alert female commuters navigating through this area after dusk.
                </p>
              </div>

              <div className="flex items-center justify-between p-4 rounded-2xl bg-slate-100 dark:bg-slate-800">
                <div className="space-y-0.5">
                  <h5 className="text-xs font-bold text-slate-900 dark:text-white">Post Anonymously</h5>
                  <p className="text-[11px] text-slate-500">Hide your name and avatar from public community feed</p>
                </div>
                <input
                  type="checkbox"
                  checked={isAnonymous}
                  onChange={() => setIsAnonymous(!isAnonymous)}
                  className="w-5 h-5 accent-[#6C4CF1]"
                />
              </div>
            </div>
          )}

          {/* Form Actions */}
          <div className="pt-4 flex items-center justify-between">
            {step > 1 ? (
              <button
                type="button"
                onClick={() => setStep(step - 1)}
                className="px-5 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-bold text-slate-600 dark:text-slate-300"
              >
                Previous Step
              </button>
            ) : <div />}

            <button
              type="submit"
              className="px-6 py-3 rounded-xl bg-[#6C4CF1] hover:bg-[#5A39E0] text-white font-bold text-xs uppercase tracking-wider shadow-lg shadow-[#6C4CF1]/20 flex items-center gap-2"
            >
              <span>{step === 3 ? 'Submit Report Now' : 'Next Step'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

        </form>

      </div>

    </div>
  );
};
