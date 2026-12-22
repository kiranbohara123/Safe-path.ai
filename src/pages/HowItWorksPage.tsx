import React from 'react';
import { Link } from 'react-router-dom';
import { MapPin, SunMedium, Users, ShieldCheck, ArrowRight } from 'lucide-react';

export const HowItWorksPage: React.FC = () => {
  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-12">
      
      <div className="text-center space-y-4">
        <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-[#6C4CF1]/10 text-[#6C4CF1] dark:text-indigo-300 text-xs font-bold uppercase tracking-wider">
          <span>AI & Data Telemetry</span>
        </div>
        <h1 className="text-4xl font-extrabold text-slate-900 dark:text-white tracking-tight">
          How SAFEPATH AI Works
        </h1>
        <p className="text-slate-600 dark:text-slate-400 text-base max-w-xl mx-auto">
          Combining four distinct layers of real-time intelligence to calculate ultra-safe walking and transit paths.
        </p>
      </div>

      <div className="space-y-8">
        {[
          {
            step: '01',
            title: 'Smart Lighting & Vision Analysis',
            desc: 'Processes municipal LED streetlamp telemetry and satellite night-time illumination data to map street brightness with 98% precision.',
            icon: SunMedium
          },
          {
            step: '02',
            title: 'Crowdsourced Hazard Verification',
            desc: 'Integrates upvoted community reports regarding broken lights, harassment incidents, or dark stretches.',
            icon: Users
          },
          {
            step: '03',
            title: 'Municipal Police & Safe Haven Telemetry',
            desc: 'Identifies active 24/7 police precincts, hospital trauma ERs, open pharmacies, and CCTV-monitored safe refuges along your route.',
            icon: ShieldCheck
          },
          {
            step: '04',
            title: 'Instant 5G Guardian Broadcast',
            desc: 'Explore hold-to-SOS and opt-in voice keyword detection. The voice demonstration is simulated and does not notify guardians or emergency services.',
            icon: MapPin
          }
        ].map((s) => (
          <div
            key={s.step}
            className="p-8 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xl flex flex-col sm:flex-row items-start gap-6"
          >
            <div className="w-14 h-14 rounded-2xl bg-[#6C4CF1] text-white flex items-center justify-center font-extrabold text-xl shrink-0 shadow-lg shadow-[#6C4CF1]/20">
              {s.step}
            </div>
            <div className="space-y-2">
              <h3 className="text-xl font-bold text-slate-900 dark:text-white">{s.title}</h3>
              <p className="text-slate-600 dark:text-slate-400 text-sm leading-relaxed">{s.desc}</p>
            </div>
          </div>
        ))}
      </div>

      <div className="text-center pt-4">
        <Link
          to="/map"
          className="inline-flex items-center gap-2 px-8 py-4 rounded-2xl bg-[#6C4CF1] hover:bg-[#5A39E0] text-white font-bold text-base shadow-xl transition-all"
        >
          <span>Test AI Safe Route Finder</span>
          <ArrowRight className="w-5 h-5" />
        </Link>
      </div>

    </div>
  );
};
