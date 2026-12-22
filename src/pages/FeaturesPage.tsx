import React from 'react';
import { Link } from 'react-router-dom';
import { 
  ShieldCheck, 
  MapPin, 
  Flame, 
  AlertTriangle, 
  PhoneCall, 
  Mic, 
  Smartphone, 
  Users, 
  CheckCircle2, 
  SunMedium, 
  Battery, 
  Globe, 
  CloudSun, 
  Sparkles,
  ArrowRight
} from 'lucide-react';

export const FeaturesPage: React.FC = () => {
  const featuresList = [
    { title: 'AI Safe Route Prediction', desc: 'Predicts safest paths using computer vision streetlight logs and municipal patrol data.', icon: MapPin },
    { title: 'Dynamic Safety Score (0-100)', desc: 'Instant quantitative safety rating calculated for every potential walking or transit route.', icon: ShieldCheck },
    { title: 'Multi-Route Comparison', desc: 'Side-by-side breakdown of Safest, Balanced, and High-Risk shortcut options.', icon: Sparkles },
    { title: 'Live 5G Guardian Tracking', desc: 'Encrypted live link sharing with battery level monitoring and ETA telemetry.', icon: Users },
    { title: 'Multi-Tool Emergency SOS', desc: 'Hold-to-trigger countdown safeguard preventing accidental emergency alarms.', icon: AlertTriangle },
    { title: 'Discreet Fake Call Generator', desc: 'Simulates incoming phone calls from family or police to exit uncomfortable situations.', icon: PhoneCall },
    { title: 'Voice Keyword SOS ("HELP SAFEPATH")', desc: 'Opt-in speech recognition and safe simulated SOS activation for the exam.', icon: Mic },
    { title: 'Shake-to-SOS Sensor', desc: 'Vigorously shaking device 3 times triggers immediate guardian broadcast.', icon: Smartphone },
    { title: 'Web Audio Alarm Siren', desc: 'Synthesizes loud high-frequency distress siren through device speakers.', icon: AlertTriangle },
    { title: 'Community Hazard Reports', desc: 'Crowdsourced reports of broken lights, harassment, and dark alleyways.', icon: Users },
    { title: 'Verified Safe Havens', desc: '24/7 Police Booths, Hospital Trauma ERs, Illuminated Pharmacies, and Transit Lounges.', icon: CheckCircle2 },
    { title: 'Hour-by-Hour Safety Heatmap', desc: 'Visualizes crime risk and streetlamp deficiencies across time of day.', icon: Flame },
    { title: 'Streetlight Illumination Data', desc: 'Quantifies continuous LED streetlamp coverage percentages.', icon: SunMedium },
    { title: 'Crowd Density Monitoring', desc: 'Estimates pedestrian footfall density to favor well-populated thoroughfares.', icon: Users },
    { title: 'Weather & Visibility Awareness', desc: 'Adjusts risk factors during heavy fog, rainstorms, or poor visibility.', icon: CloudSun },
    { title: 'Anonymous Incident Reporting', desc: 'Submit safety hazards without disclosing personal identity or profile.', icon: ShieldCheck },
    { title: 'Auto Safe Arrival Check-in', desc: 'Notifies trusted contacts automatically when you reach saved home/work locations.', icon: CheckCircle2 },
    { title: 'Battery Saver Optimization', desc: 'Optimizes GPS polling cycles for long commutes while preserving full SOS functionality.', icon: Battery },
    { title: 'Multi-Language Support', desc: 'Available in English, Spanish, French, and Hindi.', icon: Globe }
  ];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-12">
      
      {/* Header */}
      <div className="text-center max-w-2xl mx-auto space-y-4">
        <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-[#6C4CF1]/10 text-[#6C4CF1] dark:text-indigo-300 text-xs font-bold uppercase tracking-wider">
          <Sparkles className="w-3.5 h-3.5" />
          <span>Full Technology Suite</span>
        </div>
        <h1 className="text-4xl font-extrabold text-slate-900 dark:text-white tracking-tight">
          Comprehensive Safety Features
        </h1>
        <p className="text-slate-600 dark:text-slate-400 text-base leading-relaxed">
          Over 25+ integrated AI, telemetry, and emergency tools designed to protect women on every commute.
        </p>
      </div>

      {/* Grid */}
      <div className="grid md:grid-cols-3 gap-6">
        {featuresList.map((f) => (
          <div
            key={f.title}
            className="p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-lg space-y-3 hover:shadow-xl transition-all"
          >
            <div className="w-12 h-12 rounded-2xl bg-[#6C4CF1]/10 text-[#6C4CF1] flex items-center justify-center">
              <f.icon className="w-6 h-6" />
            </div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white">{f.title}</h3>
            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">{f.desc}</p>
          </div>
        ))}
      </div>

      {/* CTA */}
      <div className="text-center pt-6">
        <Link
          to="/map"
          className="inline-flex items-center gap-2 px-8 py-4 rounded-2xl bg-[#6C4CF1] hover:bg-[#5A39E0] text-white font-bold text-base shadow-xl shadow-[#6C4CF1]/20 transition-all"
        >
          <span>Try AI Navigation Features</span>
          <ArrowRight className="w-5 h-5" />
        </Link>
      </div>

    </div>
  );
};
