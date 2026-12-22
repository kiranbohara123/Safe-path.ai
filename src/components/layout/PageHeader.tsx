import React from 'react';
import type { LucideIcon } from 'lucide-react';

interface PageHeaderProps {
  title: string;
  icon: LucideIcon;
  subtitle?: string;
}

export const PageHeader: React.FC<PageHeaderProps> = ({ title, icon: Icon, subtitle }) => {
  return (
    <div className="flex items-center gap-3 pb-2">
      <div className="w-10 h-10 rounded-xl bg-emerald-500/10 text-emerald-400 flex items-center justify-center shrink-0 border border-emerald-500/20 shadow-[0_0_15px_rgba(16,185,129,0.2)]">
        <Icon className="w-5 h-5" />
      </div>
      <div>
        <h1 className="text-lg font-extrabold text-white tracking-tight font-outfit">{title}</h1>
        {subtitle && <p className="text-xs text-slate-400 font-mono">{subtitle}</p>}
      </div>
    </div>
  );
};
