import React, { useState } from 'react';
import { HelpCircle, ChevronDown } from 'lucide-react';

export const FAQPage: React.FC = () => {
  const [openIdx, setOpenIdx] = useState<number | null>(0);

  const faqs = [
    {
      q: 'How does SAFEPATH AI calculate the Safety Score for a route?',
      a: 'SAFEPATH AI synthesizes four dynamic data telemetry streams: 1) Municipal LED streetlamp illumination density, 2) Historic & real-time municipal crime incident logs, 3) Pedestrian crowd density estimates, and 4) Verified community hazard reports. These factors feed into our neural scoring engine to generate a 0-100 Safety Index.'
    },
    {
      q: 'Does SAFEPATH AI store my continuous GPS location on servers?',
      a: 'No. SAFEPATH AI adheres to strict Zero-Location-Log privacy standards. Your real-time location is processed client-side. When you generate a Guardian Live Tracking link, data is transmitted end-to-end encrypted directly to your chosen contacts.'
    },
    {
      q: 'What happens when I hold the SOS button for 3 seconds?',
      a: 'Holding the SOS button fires a high-priority emergency broadcast. It instantly sends an SMS with your live 5G coordinates to your registered guardians, option to sound a high-frequency alarm siren, and provides one-tap direct dialing to National Police (911/112).'
    },
    {
      q: 'How does the discreet Fake Call feature work?',
      a: 'Tapping "Fake Call" simulates an incoming phone call complete with caller ID ("Mom" or "Police Officer"), real phone ring audio, and an interactive call screen. Accepting the call plays a simulated voice waveform so you can speak aloud and excuse yourself safely from uncomfortable situations.'
    },
    {
      q: 'Can I report unlit streetlights anonymously?',
      a: 'Yes. Every community report allows you to toggle "Post Anonymously" so your profile name and avatar are completely hidden from the public feed.'
    }
  ];

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-8">
      
      <div className="text-center space-y-3">
        <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-[#6C4CF1]/10 text-[#6C4CF1] dark:text-indigo-300 text-xs font-bold uppercase tracking-wider">
          <HelpCircle className="w-3.5 h-3.5" />
          <span>Answers & Technical Clarity</span>
        </div>
        <h1 className="text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
          Frequently Asked Questions
        </h1>
      </div>

      <div className="space-y-4">
        {faqs.map((faq, idx) => {
          const isOpen = openIdx === idx;
          return (
            <div
              key={idx}
              className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-md overflow-hidden"
            >
              <button
                onClick={() => setOpenIdx(isOpen ? null : idx)}
                className="w-full p-6 text-left font-bold text-slate-900 dark:text-white text-base flex items-center justify-between gap-4"
              >
                <span>{faq.q}</span>
                <ChevronDown className={`w-5 h-5 text-slate-400 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
              </button>
              {isOpen && (
                <div className="px-6 pb-6 text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed border-t border-slate-100 dark:border-slate-800/80 pt-4">
                  {faq.a}
                </div>
              )}
            </div>
          );
        })}
      </div>

    </div>
  );
};
