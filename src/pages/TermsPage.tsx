import React from 'react';
import { Link } from 'react-router-dom';
import { FileText, Shield, ArrowLeft, AlertTriangle, Scale } from 'lucide-react';

export const TermsPage: React.FC = () => {
  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-8">

      {/* Back link */}
      <Link to="/" className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-[#6C4CF1] transition-colors">
        <ArrowLeft className="w-3.5 h-3.5" />
        <span>Back to Home</span>
      </Link>

      <div className="space-y-3">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#6C4CF1]/10 text-[#6C4CF1] dark:text-indigo-300 text-xs font-bold uppercase tracking-wider">
          <Scale className="w-3.5 h-3.5" />
          <span>Legal Agreement</span>
        </div>
        <h1 className="text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
          Terms of Service
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400">
          Please read these terms carefully before using the SAFEPATH AI platform. By accessing or using our services, you agree to be bound by these terms.
        </p>
        <p className="text-xs text-slate-400">Effective: August 2026 • Last Updated: August 3, 2026</p>
      </div>

      <div className="p-8 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xl space-y-8 text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">

        <section className="space-y-2">
          <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <span className="w-7 h-7 rounded-lg bg-[#6C4CF1]/10 text-[#6C4CF1] flex items-center justify-center text-xs font-extrabold shrink-0">1</span>
            Service Scope & Description
          </h3>
          <p>
            SAFEPATH AI provides predictive safety route analysis based on available municipal data, community reports, and AI algorithms. The platform is designed to assist users—particularly women—in selecting walking, transit, and commute routes that minimize personal safety risk.
          </p>
          <p>
            While AI algorithms minimize risk, users should remain vigilant and exercise personal judgment during all commutes, including night travel. SAFEPATH AI is a decision-support tool and does not guarantee absolute physical safety.
          </p>
        </section>

        <section className="space-y-2">
          <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <span className="w-7 h-7 rounded-lg bg-[#6C4CF1]/10 text-[#6C4CF1] flex items-center justify-center text-xs font-extrabold shrink-0">2</span>
            Emergency Services Disclaimer
          </h3>
          <div className="p-4 rounded-2xl bg-red-500/5 border border-red-500/15 text-red-800 dark:text-red-200 text-xs space-y-2">
            <div className="flex items-center gap-2 font-bold">
              <AlertTriangle className="w-4 h-4 text-red-500 shrink-0" />
              <span>Critical Safety Notice</span>
            </div>
            <p>
              The SOS features, Fake Call simulator, and Audio Siren are designed to complement—not replace—official municipal emergency services (911/112). In life-threatening emergencies, always contact law enforcement directly. SAFEPATH AI is not liable for response times or outcomes of emergency broadcasts.
            </p>
          </div>
        </section>

        <section className="space-y-2">
          <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <span className="w-7 h-7 rounded-lg bg-[#6C4CF1]/10 text-[#6C4CF1] flex items-center justify-center text-xs font-extrabold shrink-0">3</span>
            User Accounts & Eligibility
          </h3>
          <p>
            You must be at least 13 years of age to create a SAFEPATH AI account. Users between 13 and 18 years must have parental or legal guardian consent. You are responsible for maintaining the confidentiality of your account credentials and Emergency PIN.
          </p>
          <p>
            Providing false identity information or using the platform for purposes contrary to its mission (e.g., stalking, surveillance of others, false emergency reports) will result in permanent account termination and potential referral to law enforcement.
          </p>
        </section>

        <section className="space-y-2">
          <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <span className="w-7 h-7 rounded-lg bg-[#6C4CF1]/10 text-[#6C4CF1] flex items-center justify-center text-xs font-extrabold shrink-0">4</span>
            Community Reports & Content Policy
          </h3>
          <p>
            Users who submit hazard reports, incident alerts, or community safety feedback must provide truthful and accurate information. Deliberately false reports (e.g., fabricated harassment incidents, false streetlight claims) undermine community trust and may result in account suspension.
          </p>
          <p>
            All user-generated content is subject to automated moderation and community review. SAFEPATH AI reserves the right to remove, flag, or modify content that violates community safety standards.
          </p>
        </section>

        <section className="space-y-2">
          <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <span className="w-7 h-7 rounded-lg bg-[#6C4CF1]/10 text-[#6C4CF1] flex items-center justify-center text-xs font-extrabold shrink-0">5</span>
            Guardian Live Tracking & Consent
          </h3>
          <p>
            The Guardian Live Tracking feature transmits your location data directly to trusted contacts. By initiating a live tracking session, you confirm that you have obtained appropriate consent from all guardian contacts. SAFEPATH AI does not independently verify guardian identity.
          </p>
          <p>
            Tracking links are ephemeral and expire automatically upon trip completion or manual cancellation. Historical tracking routes are not stored on SAFEPATH AI servers.
          </p>
        </section>

        <section className="space-y-2">
          <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <span className="w-7 h-7 rounded-lg bg-[#6C4CF1]/10 text-[#6C4CF1] flex items-center justify-center text-xs font-extrabold shrink-0">6</span>
            Data Accuracy & AI Limitations
          </h3>
          <p>
            Safety scores, streetlight coverage percentages, crowd density estimates, and crime risk heatmaps are generated from publicly available municipal datasets and community inputs. SAFEPATH AI cannot guarantee the accuracy, completeness, or currency of this data.
          </p>
          <p>
            AI predictions are probabilistic in nature. A high safety score does not constitute a guarantee of safety, nor does a low score definitively indicate danger. Users must always apply personal judgment.
          </p>
        </section>

        <section className="space-y-2">
          <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <span className="w-7 h-7 rounded-lg bg-[#6C4CF1]/10 text-[#6C4CF1] flex items-center justify-center text-xs font-extrabold shrink-0">7</span>
            Limitation of Liability
          </h3>
          <p>
            To the maximum extent permitted by applicable law, SAFEPATH AI and its affiliates, officers, directors, and employees shall not be liable for any indirect, incidental, special, consequential, or punitive damages arising from your use of the platform, including but not limited to personal injury, property damage, or emotional distress.
          </p>
        </section>

        <section className="space-y-2">
          <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <span className="w-7 h-7 rounded-lg bg-[#6C4CF1]/10 text-[#6C4CF1] flex items-center justify-center text-xs font-extrabold shrink-0">8</span>
            Governing Law & Modifications
          </h3>
          <p>
            These terms shall be governed by and construed in accordance with applicable law. SAFEPATH AI reserves the right to modify these terms at any time. Continued use of the platform after modifications constitutes acceptance of the revised terms. Material changes will be communicated via in-app notification.
          </p>
        </section>

      </div>

      {/* Related Links */}
      <div className="flex flex-col sm:flex-row items-center justify-center gap-4 pt-4">
        <Link
          to="/privacy"
          className="px-5 py-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors flex items-center gap-2 shadow-sm"
        >
          <Shield className="w-3.5 h-3.5 text-emerald-500" />
          <span>Privacy & Data Policy</span>
        </Link>
        <Link
          to="/contact"
          className="px-5 py-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors flex items-center gap-2 shadow-sm"
        >
          <FileText className="w-3.5 h-3.5 text-[#6C4CF1]" />
          <span>Contact Legal Team</span>
        </Link>
      </div>

    </div>
  );
};
