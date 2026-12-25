import React from 'react';
import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import { ThemeProvider } from './context/ThemeContext';
import { SafetyProvider } from './context/SafetyContext';
import { ToastProvider } from './context/ToastContext';
import { AuthProvider } from './context/AuthContext';
import { AppShell } from './components/layout/AppShell';
import { OfflineBanner } from './components/layout/OfflineBanner';
import { VoiceSosProvider } from './components/VoiceSosDemo';

// Pages
import { LandingPage } from './pages/LandingPage';
import { MapPage } from './pages/MapPage';
import { RideDemoPage } from './pages/RideDemoPage';
import DriverDashboard from './pages/DriverDashboard';
import { HeatmapPage } from './pages/HeatmapPage';
import { GuardianDashboard } from './pages/GuardianDashboard';
import { VoiceAlertPage } from './pages/VoiceAlertPage';
import { SOSPage } from './pages/SOSPage';
import { GuardianPage } from './pages/GuardianPage';
import { CommunityPage } from './pages/CommunityPage';
import { ReportPage } from './pages/ReportPage';
import { SafePlacesPage } from './pages/SafePlacesPage';
import { SafeHavenEnrollmentPage } from './pages/SafeHavenEnrollmentPage';
import { DashboardPage } from './pages/DashboardPage';
import { HistoryPage } from './pages/HistoryPage';
import { AchievementsPage } from './pages/AchievementsPage';
import { ProfilePage } from './pages/ProfilePage';
import { SettingsPage } from './pages/SettingsPage';
import SafetyProfilePage from './pages/SafetyProfilePage';
import { AboutPage } from './pages/AboutPage';
import { FeaturesPage } from './pages/FeaturesPage';
import { HowItWorksPage } from './pages/HowItWorksPage';
import { NotificationsPage } from './pages/NotificationsPage';
import { HelpCenterPage } from './pages/HelpCenterPage';
import { FAQPage } from './pages/FAQPage';
import { ContactPage } from './pages/ContactPage';
import { PrivacyPage } from './pages/PrivacyPage';
import { TermsPage } from './pages/TermsPage';
import { NotFoundPage } from './pages/NotFoundPage';

// Auth Pages
import { LoginPage } from './pages/auth/LoginPage';
import { SignupPage } from './pages/auth/SignupPage';
import { ForgotPasswordPage } from './pages/auth/ForgotPasswordPage';
import { OTPVerificationPage } from './pages/auth/OTPVerificationPage';

export function App() {
  return (
    <ThemeProvider>
      <ToastProvider>
        <AuthProvider>
        <SafetyProvider>
          <VoiceSosProvider>
          <div className="relative min-h-screen bg-[#06070b] overflow-hidden selection:bg-emerald-500 selection:text-black">
            <OfflineBanner />
            {/* Ambient Background Glows */}
            <div className="pointer-events-none fixed inset-0 z-0 opacity-40 transition-opacity duration-300" style={{ background: 'radial-gradient(600px circle at 0px 0px, rgba(16, 185, 129, 0.12), rgba(6, 182, 212, 0.05) 50%, transparent 80%)' }}></div>
            <div className="absolute top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[700px] h-[700px] bg-emerald-500/10 rounded-full blur-[140px] pointer-events-none animate-pulse-glow"></div>
            <div className="absolute top-1/3 -right-20 w-[500px] h-[500px] bg-cyan-500/10 rounded-full blur-[120px] pointer-events-none"></div>
            <div className="absolute bottom-10 -left-20 w-[500px] h-[500px] bg-purple-500/10 rounded-full blur-[130px] pointer-events-none"></div>
            
            <div className="relative z-10">
              <Router>
                <AppShell>
                  <Routes>
                    <Route path="/voice-alert" element={<VoiceAlertPage />} />
                    <Route path="/" element={<LandingPage />} />
                    <Route path="/map" element={<MapPage />} />
                    <Route path="/ride-demo" element={<RideDemoPage />} />
                    <Route path="/heatmap" element={<HeatmapPage />} />
                    <Route path="/driver" element={<DriverDashboard />} />
                    <Route path="/track/:id" element={<GuardianDashboard />} />
                    <Route path="/sos" element={<SOSPage />} />
                    <Route path="/guardian" element={<GuardianPage />} />
                    <Route path="/community" element={<CommunityPage />} />
                    <Route path="/report" element={<ReportPage />} />
                    <Route path="/safe-places" element={<SafePlacesPage />} />
                    <Route path="/safe-haven-enrollment" element={<SafeHavenEnrollmentPage />} />
                    <Route path="/dashboard" element={<DashboardPage />} />
                    <Route path="/history" element={<HistoryPage />} />
                    <Route path="/achievements" element={<AchievementsPage />} />
                    <Route path="/profile" element={<ProfilePage />} />
                    <Route path="/settings" element={<SettingsPage />} />
                    <Route path="/safety-profile" element={<SafetyProfilePage />} />
                    <Route path="/about" element={<AboutPage />} />
                    <Route path="/features" element={<FeaturesPage />} />
                    <Route path="/how-it-works" element={<HowItWorksPage />} />
                    <Route path="/notifications" element={<NotificationsPage />} />
                    <Route path="/help" element={<HelpCenterPage />} />
                    <Route path="/faq" element={<FAQPage />} />
                    <Route path="/contact" element={<ContactPage />} />
                    <Route path="/privacy" element={<PrivacyPage />} />
                    <Route path="/terms" element={<TermsPage />} />

                    {/* Auth */}
                    <Route path="/login" element={<LoginPage />} />
                    <Route path="/signup" element={<SignupPage />} />
                    <Route path="/forgot-password" element={<ForgotPasswordPage />} />
                    <Route path="/otp" element={<OTPVerificationPage />} />

                    {/* 404 Fallback */}
                    <Route path="*" element={<NotFoundPage />} />
                  </Routes>
                </AppShell>
              </Router>
            </div>
          </div>
          </VoiceSosProvider>
        </SafetyProvider>
        </AuthProvider>
      </ToastProvider>
    </ThemeProvider>
  );
}

export default App;
