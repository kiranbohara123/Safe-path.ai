import React, { useState } from 'react';
import { Bell, ShieldCheck, AlertTriangle, CheckCircle2 } from 'lucide-react';
import { useToast } from '../context/ToastContext';

export const NotificationsPage: React.FC = () => {
  const { showToast } = useToast();

  const [notifications, setNotifications] = useState([
    {
      id: 'n1',
      title: 'Streetlight Repaired by City Council',
      message: 'The unlit stretch near 5th & Oak Avenue has been fixed. Route safety index updated to 96%.',
      time: '10 mins ago',
      type: 'success',
      read: false
    },
    {
      id: 'n2',
      title: 'Guardian Maya Lin accepted your 5G tracking link',
      message: 'Maya is now monitoring your live trip status to Greenwich Residence.',
      time: '1 hour ago',
      type: 'info',
      read: false
    },
    {
      id: 'n3',
      title: 'Community Hazard Alert Nearby',
      message: 'New report submitted for dark alleyway near University Blvd. AI rerouted your default path.',
      time: '3 hours ago',
      type: 'warning',
      read: true
    }
  ]);

  const markAllRead = () => {
    setNotifications(notifications.map((n) => ({ ...n, read: true })));
    showToast('All Notifications Marked as Read');
  };

  const clearAll = () => {
    setNotifications([]);
    showToast('Notification History Cleared');
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#6C4CF1]/10 text-[#6C4CF1] text-xs font-bold uppercase tracking-wider mb-2">
            <Bell className="w-3.5 h-3.5" />
            <span>Alerts & System Updates</span>
          </div>
          <h1 className="text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
            Notifications Center
          </h1>
        </div>

        <div className="flex items-center gap-2 text-xs font-semibold">
          <button
            onClick={markAllRead}
            className="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200"
          >
            Mark All Read
          </button>
          <button
            onClick={clearAll}
            className="px-3 py-1.5 rounded-xl bg-red-500/10 text-red-600 hover:bg-red-500/20"
          >
            Clear History
          </button>
        </div>
      </div>

      <div className="space-y-4">
        {notifications.length === 0 ? (
          <div className="p-12 text-center text-slate-400 bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800">
            No notifications available.
          </div>
        ) : (
          notifications.map((n) => (
            <div
              key={n.id}
              className={`p-5 rounded-3xl border transition-all flex items-start gap-4 ${
                n.read
                  ? 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 opacity-75'
                  : 'bg-white dark:bg-slate-900 border-[#6C4CF1]/40 shadow-md'
              }`}
            >
              <div className="mt-0.5 shrink-0">
                {n.type === 'success' && <CheckCircle2 className="w-5 h-5 text-emerald-500" />}
                {n.type === 'warning' && <AlertTriangle className="w-5 h-5 text-amber-500" />}
                {n.type === 'info' && <ShieldCheck className="w-5 h-5 text-[#6C4CF1]" />}
              </div>
              <div className="flex-1">
                <div className="flex items-center justify-between">
                  <h4 className="text-sm font-bold text-slate-900 dark:text-white">{n.title}</h4>
                  <span className="text-[11px] text-slate-400">{n.time}</span>
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">{n.message}</p>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};
