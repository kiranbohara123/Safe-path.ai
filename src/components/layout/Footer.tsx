import React from 'react';
import { Link } from 'react-router-dom';
import { Shield, PhoneCall, Heart, Lock, CheckCircle2 } from 'lucide-react';

export const Footer: React.FC = () => {
  return (
    <footer className="bg-slate-900 text-slate-400 border-t border-slate-800 pt-16 pb-24 lg:pb-12 text-sm">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        
        {/* Top Helpline Alert Banner */}
        <div className="bg-gradient-to-r from-indigo-950 via-slate-900 to-indigo-950 border border-indigo-500/20 rounded-3xl p-6 sm:p-8 mb-16 flex flex-col md:flex-row items-center justify-between gap-6 shadow-2xl">
          <div className="flex items-center gap-4 text-left">
            <div className="w-12 h-12 rounded-2xl bg-red-500/10 border border-red-500/30 flex items-center justify-center shrink-0">
              <PhoneCall className="w-6 h-6 text-red-400 animate-pulse" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-white leading-tight">Need Immediate Emergency Assistance?</h3>
              <p className="text-slate-300 text-xs sm:text-sm mt-1">
                Call National Women Emergency Helpline (1091 / 911) or trigger instant broadcast SOS.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <Link
              to="/sos"
              className="px-5 py-2.5 rounded-xl bg-red-500 hover:bg-red-600 text-white font-bold text-xs uppercase tracking-wider shadow-lg shadow-red-500/20 transition-all flex items-center gap-2"
            >
              <Shield className="w-4 h-4" />
              <span>Trigger SOS</span>
            </Link>
            <a
              href="tel:911"
              className="px-5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold text-xs transition-colors border border-slate-700"
            >
              Dial 911 / 112
            </a>
          </div>
        </div>

        {/* Main Footer Columns */}
        <div className="grid grid-cols-2 md:grid-cols-5 gap-8 mb-12">
          
          {/* Brand Col */}
          <div className="col-span-2 space-y-4">
            <div className="flex items-center gap-2.5">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-[#6C4CF1] to-indigo-500 flex items-center justify-center shadow-md">
                <Shield className="w-5 h-5 text-white" />
              </div>
              <span className="font-bold text-xl text-white tracking-tight">
                SAFEPATH<span className="text-[#6C4CF1]">.AI</span>
              </span>
            </div>
            <p className="text-slate-400 text-xs sm:text-sm leading-relaxed max-w-sm">
              Empowering women with intelligent, AI-predicted safe routes, crowdsourced risk telemetry, and instant guardian emergency networks.
            </p>
            <div className="flex items-center gap-3 text-xs text-slate-500 pt-2">
              <div className="flex items-center gap-1">
                <Lock className="w-3.5 h-3.5 text-emerald-400" />
                <span>Zero Location Logs</span>
              </div>
              <span>•</span>
              <div className="flex items-center gap-1">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                <span>WCAG 2.1 Compliant</span>
              </div>
            </div>
          </div>

          {/* Col 1: Product */}
          <div className="space-y-3">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-200">Navigation & Safety</h4>
            <ul className="space-y-2 text-xs">
              <li><Link to="/map" className="hover:text-white transition-colors">AI Route Prediction</Link></li>
              <li><Link to="/heatmap" className="hover:text-white transition-colors">Safety Heatmap</Link></li>
              <li><Link to="/sos" className="hover:text-white transition-colors">Emergency SOS Hub</Link></li>
              <li><Link to="/guardian" className="hover:text-white transition-colors">Guardian Tracking</Link></li>
              <li><Link to="/safe-places" className="hover:text-white transition-colors">Safe Places Directory</Link></li>
            </ul>
          </div>

          {/* Col 2: Community & Impact */}
          <div className="space-y-3">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-200">Community</h4>
            <ul className="space-y-2 text-xs">
              <li><Link to="/community" className="hover:text-white transition-colors">Incident Feed</Link></li>
              <li><Link to="/achievements" className="hover:text-white transition-colors">Safety Rewards</Link></li>
              <li><Link to="/dashboard" className="hover:text-white transition-colors">Safety Analytics</Link></li>
              <li><Link to="/history" className="hover:text-white transition-colors">Journey History</Link></li>
              <li><Link to="/features" className="hover:text-white transition-colors">Features List</Link></li>
            </ul>
          </div>

          {/* Col 3: Company & Support */}
          <div className="space-y-3">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-200">Support & Legal</h4>
            <ul className="space-y-2 text-xs">
              <li><Link to="/about" className="hover:text-white transition-colors">About Mission</Link></li>
              <li><Link to="/how-it-works" className="hover:text-white transition-colors">How AI Works</Link></li>
              <li><Link to="/help" className="hover:text-white transition-colors">Help Center</Link></li>
              <li><Link to="/faq" className="hover:text-white transition-colors">FAQ</Link></li>
              <li><Link to="/contact" className="hover:text-white transition-colors">Contact Support</Link></li>
              <li><Link to="/privacy" className="hover:text-white transition-colors">Privacy Policy</Link></li>
              <li><Link to="/terms" className="hover:text-white transition-colors">Terms of Service</Link></li>
            </ul>
          </div>

        </div>

        {/* Bottom Bar */}
        <div className="border-t border-slate-800 pt-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
          <p>© {new Date().getFullYear()} SAFEPATH AI Technologies. Built for women safety worldwide.</p>
          <div className="flex items-center gap-4">
            <span className="flex items-center gap-1.5 text-emerald-400 font-medium">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              AI Route Engines Operational
            </span>
            <span className="text-slate-600">|</span>
            <span className="flex items-center gap-1 text-slate-400">
              Designed with <Heart className="w-3.5 h-3.5 text-red-500 fill-red-500 inline" /> for safety
            </span>
          </div>
        </div>

      </div>
    </footer>
  );
};
