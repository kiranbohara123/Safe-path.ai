import React from 'react';
import { Link } from 'react-router-dom';
import { HelpCircle, BookOpen, MessageSquare, PhoneCall, ChevronRight } from 'lucide-react';

export const HelpCenterPage: React.FC = () => {
  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-12">
      <div className="text-center space-y-4">
        <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-[#6C4CF1]/10 text-[#6C4CF1] dark:text-indigo-300 text-xs font-bold uppercase tracking-wider">
          <HelpCircle className="w-3.5 h-3.5" />
          <span>Support & User Guides</span>
        </div>
        <h1 className="text-4xl font-extrabold text-slate-900 dark:text-white tracking-tight">
          SAFEPATH AI Help Center
        </h1>
        <p className="text-slate-600 dark:text-slate-400 text-sm max-w-xl mx-auto">
          Find answers, safety protocols, and guides for configuring guardians, voice SOS, and live 5G tracking.
        </p>
      </div>

      <div className="grid md:grid-cols-3 gap-6">
        <Link
          to="/faq"
          className="p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-lg space-y-3 hover:border-[#6C4CF1] transition-all group"
        >
          <div className="w-12 h-12 rounded-2xl bg-[#6C4CF1]/10 text-[#6C4CF1] flex items-center justify-center">
            <BookOpen className="w-6 h-6" />
          </div>
          <h3 className="text-lg font-bold text-slate-900 dark:text-white">Frequently Asked Questions</h3>
          <p className="text-xs text-slate-500 leading-relaxed">Common queries about AI scoring algorithms, location telemetry privacy, and SOS sirens.</p>
          <div className="flex items-center gap-1 text-xs font-bold text-[#6C4CF1] pt-2">
            <span>View FAQ</span>
            <ChevronRight className="w-4 h-4" />
          </div>
        </Link>

        <Link
          to="/contact"
          className="p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-lg space-y-3 hover:border-[#6C4CF1] transition-all group"
        >
          <div className="w-12 h-12 rounded-2xl bg-indigo-500/10 text-indigo-600 flex items-center justify-center">
            <MessageSquare className="w-6 h-6" />
          </div>
          <h3 className="text-lg font-bold text-slate-900 dark:text-white">Contact Safety Support</h3>
          <p className="text-xs text-slate-500 leading-relaxed">Reach our 24/7 dedicated support team for technical assistance or app feedback.</p>
          <div className="flex items-center gap-1 text-xs font-bold text-[#6C4CF1] pt-2">
            <span>Send Message</span>
            <ChevronRight className="w-4 h-4" />
          </div>
        </Link>

        <Link
          to="/sos"
          className="p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-lg space-y-3 hover:border-red-500 transition-all group"
        >
          <div className="w-12 h-12 rounded-2xl bg-red-500/10 text-red-600 flex items-center justify-center">
            <PhoneCall className="w-6 h-6" />
          </div>
          <h3 className="text-lg font-bold text-slate-900 dark:text-white">Emergency Hotline Protocol</h3>
          <p className="text-xs text-slate-500 leading-relaxed">Learn how to configure direct municipal police and emergency helpline speed-dials.</p>
          <div className="flex items-center gap-1 text-xs font-bold text-red-500 pt-2">
            <span>Emergency Hub</span>
            <ChevronRight className="w-4 h-4" />
          </div>
        </Link>
      </div>

    </div>
  );
};
