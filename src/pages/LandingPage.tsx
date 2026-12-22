import React from 'react';
import { Link } from 'react-router-dom';
import { 
  Users, 
  ArrowRight, 
  CheckCircle2, 
  SunMedium, 
  ChevronRight,
  Sparkles,
  AlertTriangle,
  ShieldCheck
} from 'lucide-react';
import { LeafletMap } from '../components/map/LeafletMap';
import { MOCK_ROUTES } from '../data/mockRoutes';
import { MOCK_SAFE_PLACES } from '../data/mockSafePlaces';

export const LandingPage: React.FC = () => {
  return (
    <div className="space-y-24 pb-20">
      
      {/* Hero Section */}
      <section className="relative overflow-hidden pt-12 sm:pt-20 pb-16">
        {/* Background glow effects */}
        <div className="absolute top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] bg-gradient-to-tr from-[#6C4CF1]/20 to-purple-500/10 rounded-full blur-3xl -z-10 pointer-events-none" />
        
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid lg:grid-cols-12 gap-12 items-center">
            
            {/* Left Content */}
            <div className="lg:col-span-6 space-y-8 text-center lg:text-left">
              
              {/* Badge */}
              <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-[#6C4CF1]/10 border border-[#6C4CF1]/20 text-[#6C4CF1] dark:text-indigo-300 text-xs font-bold tracking-wide uppercase shadow-sm">
                <Sparkles className="w-3.5 h-3.5" />
                <span>Personal safety navigation • Academic prototype</span>
              </div>

              {/* Title */}
              <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold text-slate-900 dark:text-white tracking-tight leading-[1.1]">
                Navigate Safer. <br />
                <span className="bg-gradient-to-r from-[#6C4CF1] via-indigo-600 to-purple-600 bg-clip-text text-transparent">
                  Arrive Smarter.
                </span>
              </h1>

              {/* Subtitle */}
              <p className="text-lg text-slate-600 dark:text-slate-300 max-w-xl mx-auto lg:mx-0 leading-relaxed">
                Plan journeys with safety-aware route comparisons, community incident reports, night-safety context, and trusted-contact tools. Available data is shown with its limitations; no route is guaranteed safe.
              </p>

              {/* Call to Action Buttons */}
              <div className="flex flex-col sm:flex-row items-center justify-center lg:justify-start gap-4">
                <Link
                  to="/map"
                  className="w-full sm:w-auto px-8 py-4 rounded-2xl bg-[#6C4CF1] hover:bg-[#5A39E0] text-white font-bold text-base shadow-xl shadow-[#6C4CF1]/25 hover:shadow-[#6C4CF1]/40 transition-all flex items-center justify-center gap-3 group"
                >
                  <span>Explore Route Options</span>
                  <ArrowRight className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
                </Link>

                <Link
                  to="/sos"
                  className="w-full sm:w-auto px-8 py-4 rounded-2xl bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-700/80 font-bold text-base border border-slate-200 dark:border-slate-700 transition-all flex items-center justify-center gap-2 shadow-sm"
                >
                  <AlertTriangle className="w-5 h-5 text-red-500" />
                  <span>Emergency SOS Hub</span>
                </Link>
              </div>

              <a href="/ride-demo" className="inline-flex items-center gap-2 text-sm font-bold text-[#6C4CF1] dark:text-indigo-300 hover:underline">Try the interactive ride demonstration <ArrowRight className="w-4 h-4" /></a>
              {/* Key Trust Signals */}
              <div className="pt-4 flex items-center justify-center lg:justify-start gap-6 text-xs text-slate-500 dark:text-slate-400 font-medium">
                <div className="flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                  <span>Community safety reports</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                  <span>User-controlled journey sharing</span>
                </div>
              </div>

            </div>

            {/* Right Map Preview Teaser */}
            <div className="lg:col-span-6 relative">
              <div className="h-[460px] sm:h-[520px] rounded-3xl overflow-hidden border-2 border-slate-200 dark:border-slate-800 shadow-2xl relative">
                <LeafletMap
                  routes={MOCK_ROUTES}
                  sampleData={true}
                  selectedRouteId={MOCK_ROUTES[0].id}
                  safePlaces={MOCK_SAFE_PLACES}
                  userLocation={[40.7128, -74.0060]}
                  zoom={14}
                />

                {/* Floating Safety Score Badge */}
                <div className="absolute top-4 left-4 z-20 backdrop-blur-md bg-white/90 dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 p-3 rounded-2xl shadow-xl flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center text-emerald-600 font-bold text-lg font-mono">
                    {MOCK_ROUTES[0].safetyScore}
                  </div>
                  <div>
                    <h4 className="text-xs font-bold text-slate-900 dark:text-white">Illustrative route score</h4>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">Sample data · not live observations</p>
                  </div>
                </div>

                {/* Floating Guardian Status Widget */}
                <div className="absolute bottom-4 right-4 z-20 backdrop-blur-md bg-white/90 dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 p-3 rounded-2xl shadow-xl flex items-center gap-3">
                  <div className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
                  <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                    Guardian sharing preview
                  </span>
                </div>
              </div>
            </div>

          </div>
        </div>
      </section>

      {/* Core workflow feature grid */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-6 p-8 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xl text-center">
          <div>
            <div className="text-3xl sm:text-4xl font-extrabold text-[#6C4CF1] font-mono">Plan</div>
            <div className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1 font-medium">Compare routes and trade-offs</div>
          </div>
          <div>
            <div className="text-3xl sm:text-4xl font-extrabold text-emerald-500 font-mono">Assess</div>
            <div className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1 font-medium">Review risk context</div>
          </div>
          <div>
            <div className="text-3xl sm:text-4xl font-extrabold text-indigo-500 font-mono">Share</div>
            <div className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1 font-medium">Connect trusted contacts</div>
          </div>
          <div>
            <div className="text-3xl sm:text-4xl font-extrabold text-amber-500 font-mono">Respond</div>
            <div className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1 font-medium">Access emergency tools</div>
          </div>
        </div>
      </section>

      {/* Feature Pillars */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
        <div className="text-center max-w-2xl mx-auto space-y-3">
          <h2 className="text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
            Designed for everyday personal safety
          </h2>
          <p className="text-slate-600 dark:text-slate-400 text-sm">
            Three connected workflows for planning, sharing and responding to safety concerns.
          </p>
        </div>

        <div className="grid md:grid-cols-3 gap-8">
          
          {/* Card 1 */}
          <div className="p-8 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-lg hover:shadow-xl transition-all space-y-4 group">
            <div className="w-14 h-14 rounded-2xl bg-emerald-500/10 text-emerald-600 flex items-center justify-center group-hover:scale-110 transition-transform">
              <SunMedium className="w-7 h-7" />
            </div>
            <h3 className="text-xl font-bold text-slate-900 dark:text-white">Safety-aware route comparison</h3>
            <p className="text-slate-600 dark:text-slate-400 text-sm leading-relaxed">
              Compare travel time, route conditions, community reports and available risk factors. Missing environmental data remains unknown.
            </p>
            <Link to="/map" className="inline-flex items-center gap-1.5 text-xs font-bold text-[#6C4CF1] hover:underline">
              <span>Explore Route Scores</span>
              <ChevronRight className="w-4 h-4" />
            </Link>
          </div>

          {/* Card 2 */}
          <div className="p-8 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-lg hover:shadow-xl transition-all space-y-4 group">
            <div className="w-14 h-14 rounded-2xl bg-indigo-500/10 text-indigo-600 flex items-center justify-center group-hover:scale-110 transition-transform">
              <Users className="w-7 h-7" />
            </div>
            <h3 className="text-xl font-bold text-slate-900 dark:text-white">Live Guardian Tracking</h3>
            <p className="text-slate-600 dark:text-slate-400 text-sm leading-relaxed">
              Configure trusted contacts and share journey status when supported and permission is granted.
            </p>
            <Link to="/guardian" className="inline-flex items-center gap-1.5 text-xs font-bold text-[#6C4CF1] hover:underline">
              <span>Setup Guardians</span>
              <ChevronRight className="w-4 h-4" />
            </Link>
          </div>

          {/* Card 3 */}
          <div className="p-8 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-lg hover:shadow-xl transition-all space-y-4 group">
            <div className="w-14 h-14 rounded-2xl bg-red-500/10 text-red-600 flex items-center justify-center group-hover:scale-110 transition-transform">
              <AlertTriangle className="w-7 h-7" />
            </div>
            <h3 className="text-xl font-bold text-slate-900 dark:text-white">Multi-Tool Emergency SOS</h3>
            <p className="text-slate-600 dark:text-slate-400 text-sm leading-relaxed">
              Explore the hold-to-trigger SOS interface, alarm and other emergency tools. Actual alert delivery depends on configured services.
            </p>
            <Link to="/sos" className="inline-flex items-center gap-1.5 text-xs font-bold text-red-500 hover:underline">
              <span>View Emergency Tools</span>
              <ChevronRight className="w-4 h-4" />
            </Link>
          </div>

        </div>
      </section>

      {/* Illustrative use-case journeys */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
        <div className="text-center max-w-xl mx-auto">
          <h2 className="text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">Built around real journey needs</h2>
          <p className="text-slate-600 dark:text-slate-400 text-sm mt-2">Example scenarios illustrate how the tools fit into everyday routines.</p>
        </div>
        <div className="grid md:grid-cols-3 gap-6">
          {[
            { title: 'Evening commute', text: 'Compare available routes and explore the night-safety context before starting a journey.', icon: SunMedium, to: '/map', label: 'Compare routes' },
            { title: 'Travel with support', text: 'Set up trusted contacts and review how journey sharing works before your next trip.', icon: Users, to: '/guardian', label: 'Trusted contacts' },
            { title: 'Emergency readiness', text: 'Review the SOS tools and understand permissions and service requirements before using them.', icon: ShieldCheck, to: '/sos', label: 'Emergency tools' },
          ].map((item) => (
            <div key={item.title} className="p-7 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-md space-y-4">
              <div className="w-12 h-12 rounded-2xl bg-[#6C4CF1]/10 text-[#6C4CF1] dark:text-indigo-300 flex items-center justify-center">
                <item.icon className="w-6 h-6" aria-hidden="true" />
              </div>
              <h3 className="text-lg font-bold text-slate-900 dark:text-white">{item.title}</h3>
              <p className="text-slate-600 dark:text-slate-400 text-sm leading-relaxed">{item.text}</p>
              <Link to={item.to} className="inline-flex items-center gap-2 text-sm font-bold text-[#6C4CF1] dark:text-indigo-300 hover:underline">
                {item.label}<ChevronRight className="w-4 h-4" aria-hidden="true" />
              </Link>
            </div>
          ))}
        </div>
      </section>

      {/* Bottom CTA */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="p-10 sm:p-14 rounded-3xl bg-gradient-to-tr from-[#6C4CF1] to-indigo-700 text-white text-center space-y-6 shadow-2xl relative overflow-hidden">
          <div className="max-w-2xl mx-auto space-y-4">
            <h2 className="text-3xl sm:text-4xl font-extrabold tracking-tight">
              Ready to Experience Safer Navigation?
            </h2>
            <p className="text-indigo-100 text-sm sm:text-base leading-relaxed">
              Explore the route-planning and safety tools in a single connected experience. Always use your own judgement and local emergency services when needed.
            </p>
            <div className="pt-4 flex flex-col sm:flex-row items-center justify-center gap-4">
              <Link
                to="/map"
                className="w-full sm:w-auto px-8 py-4 rounded-2xl bg-white text-[#6C4CF1] hover:bg-slate-100 font-bold text-base shadow-xl transition-all"
              >
                Open Route Planner
              </Link>
              <Link
                to="/signup"
                className="w-full sm:w-auto px-8 py-4 rounded-2xl bg-indigo-900/40 hover:bg-indigo-900/60 text-white border border-indigo-300/30 font-bold text-base transition-all"
              >
                Create Free Account
              </Link>
            </div>
          </div>
        </div>
      </section>

    </div>
  );
};
