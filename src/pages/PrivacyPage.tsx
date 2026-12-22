import React from 'react';
import { Link } from 'react-router-dom';
import { Lock, ShieldCheck, ArrowLeft, EyeOff, Trash2, FileText } from 'lucide-react';

export const PrivacyPage: React.FC = () => {
  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-8">

      {/* Back link */}
      <Link to="/" className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-[#6C4CF1] transition-colors">
        <ArrowLeft className="w-3.5 h-3.5" />
        <span>Back to Home</span>
      </Link>

      <div className="space-y-3">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/10 text-emerald-600 text-xs font-bold uppercase tracking-wider">
          <Lock className="w-3.5 h-3.5" />
          <span>Zero-Log Location Guarantee</span>
        </div>
        <h1 className="text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
          Location Privacy & Data Policy
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400">
          SAFEPATH AI is built with a privacy-first architecture. Your safety data stays on your device — we process everything client-side.
        </p>
        <p className="text-xs text-slate-400">Last updated: August 2026</p>
      </div>

      {/* Trust Indicators */}
      <div className="grid grid-cols-3 gap-4">
        <div className="p-4 rounded-2xl bg-emerald-500/5 border border-emerald-500/15 text-center space-y-1">
          <div className="w-10 h-10 rounded-xl bg-emerald-500/10 text-emerald-600 flex items-center justify-center mx-auto">
            <EyeOff className="w-5 h-5" />
          </div>
          <h4 className="text-xs font-bold text-slate-900 dark:text-white">Zero Location Logs</h4>
          <p className="text-[10px] text-slate-500">No GPS trails stored</p>
        </div>
        <div className="p-4 rounded-2xl bg-[#6C4CF1]/5 border border-[#6C4CF1]/15 text-center space-y-1">
          <div className="w-10 h-10 rounded-xl bg-[#6C4CF1]/10 text-[#6C4CF1] flex items-center justify-center mx-auto">
            <Lock className="w-5 h-5" />
          </div>
          <h4 className="text-xs font-bold text-slate-900 dark:text-white">AES-256 Encrypted</h4>
          <p className="text-[10px] text-slate-500">End-to-end guardian links</p>
        </div>
        <div className="p-4 rounded-2xl bg-amber-500/5 border border-amber-500/15 text-center space-y-1">
          <div className="w-10 h-10 rounded-xl bg-amber-500/10 text-amber-600 flex items-center justify-center mx-auto">
            <Trash2 className="w-5 h-5" />
          </div>
          <h4 className="text-xs font-bold text-slate-900 dark:text-white">Auto-Expiry Sessions</h4>
          <p className="text-[10px] text-slate-500">Data wiped on arrival</p>
        </div>
      </div>

      <div className="p-8 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xl space-y-8 text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">

        <section className="space-y-2">
          <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <span className="w-7 h-7 rounded-lg bg-emerald-500/10 text-emerald-600 flex items-center justify-center text-xs font-extrabold shrink-0">1</span>
            Client-Side Location Processing
          </h3>
          <p>
            Your exact GPS coordinates are processed exclusively within your device's browser memory during active route selection and navigation sessions. SAFEPATH AI never records, stores, or sells continuous location logs.
          </p>
          <p>
            Route calculations are performed using locally cached map data combined with real-time telemetry APIs. Your coordinate history is ephemeral and is purged from browser memory when you close the session or arrive at your destination.
          </p>
        </section>

        <section className="space-y-2">
          <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <span className="w-7 h-7 rounded-lg bg-emerald-500/10 text-emerald-600 flex items-center justify-center text-xs font-extrabold shrink-0">2</span>
            Guardian Live Share Links
          </h3>
          <p>
            When you explicitly share a Guardian Live Link, telemetry data is encrypted using AES-256 and transmitted directly to your designated contacts via ephemeral WebSocket channels. The session automatically expires upon arrival or manual termination.
          </p>
          <p>
            Guardian contacts receive only the following during an active session: your approximate GPS position (refreshed every 15 seconds), estimated time of arrival, device battery level, and the selected route's safety score. No historical movement trails are retained after the session concludes.
          </p>
        </section>

        <section className="space-y-2">
          <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <span className="w-7 h-7 rounded-lg bg-emerald-500/10 text-emerald-600 flex items-center justify-center text-xs font-extrabold shrink-0">3</span>
            Anonymous Community Submissions
          </h3>
          <p>
            When you submit a broken streetlight, dark alley, or hazard report, you have the option to post anonymously. Anonymous reports completely scrub device metadata, IP address fingerprints, and user profile handles from the submission payload.
          </p>
          <p>
            Even non-anonymous submissions only display your public username — never your email, phone number, or GPS history. Report location coordinates are rounded to a 50-meter radius to prevent precise identification of the reporter's physical position.
          </p>
        </section>

        <section className="space-y-2">
          <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <span className="w-7 h-7 rounded-lg bg-emerald-500/10 text-emerald-600 flex items-center justify-center text-xs font-extrabold shrink-0">4</span>
            Emergency SOS Data Handling
          </h3>
          <p>
            When an SOS is triggered, your current coordinates, battery status, and a 10-second ambient audio sample are encrypted and transmitted to your registered guardians. If configured, a simultaneous SMS containing GPS coordinates is dispatched to nearby police precincts via verified municipal API endpoints.
          </p>
          <p>
            SOS broadcast data is retained for a maximum of 72 hours to support potential law enforcement follow-up, after which it is permanently and irrecoverably deleted from all relay servers.
          </p>
        </section>

        <section className="space-y-2">
          <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <span className="w-7 h-7 rounded-lg bg-emerald-500/10 text-emerald-600 flex items-center justify-center text-xs font-extrabold shrink-0">5</span>
            Analytics & Aggregated Telemetry
          </h3>
          <p>
            If you opt in to "Anonymous Location Telemetry" in Settings, your streetlight illumination readings and route selections are aggregated with other users' data to improve city-wide safety score accuracy. This data is fully anonymized, k-anonymized with a minimum cohort size of 50 users, and cannot be traced back to any individual.
          </p>
          <p>
            Personal analytics visible on your Dashboard (e.g., total kilometers guided, average safety score, hazard avoidance count) are computed and stored locally in your browser's IndexedDB storage.
          </p>
        </section>

        <section className="space-y-2">
          <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <span className="w-7 h-7 rounded-lg bg-emerald-500/10 text-emerald-600 flex items-center justify-center text-xs font-extrabold shrink-0">6</span>
            Third-Party Integrations
          </h3>
          <p>
            SAFEPATH AI integrates with municipal open data portals (streetlight locations, police precinct coordinates), crowd density sensors, and weather APIs. These third-party data sources operate under their own privacy policies. SAFEPATH AI does not share your personal data with any third-party provider.
          </p>
          <p>
            Map tiles are served by OpenStreetMap contributors and Leaflet. Your map viewport and zoom level are transmitted to tile servers, but no user-identifying information accompanies these requests.
          </p>
        </section>

        <section className="space-y-2">
          <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <span className="w-7 h-7 rounded-lg bg-emerald-500/10 text-emerald-600 flex items-center justify-center text-xs font-extrabold shrink-0">7</span>
            Data Deletion & Account Removal
          </h3>
          <p>
            You may request complete account deletion at any time via Settings → Delete My Account. Upon deletion, all personal data including profile information, guardian contacts, emergency PIN, saved locations, and community report authorship is permanently erased within 48 hours.
          </p>
          <p>
            Previously submitted community reports will be retained in anonymized form to preserve public safety data integrity, but all identifying attribution will be removed.
          </p>
        </section>

        <section className="space-y-2">
          <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <span className="w-7 h-7 rounded-lg bg-emerald-500/10 text-emerald-600 flex items-center justify-center text-xs font-extrabold shrink-0">8</span>
            Contact Our Privacy Team
          </h3>
          <p>
            For data access requests, privacy inquiries, or to exercise your rights under GDPR, CCPA, or equivalent privacy regulations, contact our Data Protection Officer at <span className="font-bold text-[#6C4CF1]">privacy@safepath.ai</span> or via the <Link to="/contact" className="font-bold text-[#6C4CF1] hover:underline">Contact page</Link>.
          </p>
        </section>

      </div>

      {/* Related Links */}
      <div className="flex flex-col sm:flex-row items-center justify-center gap-4 pt-4">
        <Link
          to="/terms"
          className="px-5 py-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors flex items-center gap-2 shadow-sm"
        >
          <FileText className="w-3.5 h-3.5 text-[#6C4CF1]" />
          <span>Terms of Service</span>
        </Link>
        <Link
          to="/faq"
          className="px-5 py-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors flex items-center gap-2 shadow-sm"
        >
          <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" />
          <span>Safety FAQ</span>
        </Link>
      </div>

    </div>
  );
};
