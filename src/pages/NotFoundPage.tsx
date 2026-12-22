import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';

export const NotFoundPage: React.FC = () => {
  return (
    <div className="min-h-[70vh] flex flex-col items-center justify-center p-6 text-center space-y-6">
      <div className="w-20 h-20 rounded-3xl bg-[#6C4CF1]/10 text-[#6C4CF1] flex items-center justify-center font-extrabold text-4xl shadow-xl">
        404
      </div>

      <div className="space-y-2 max-w-md">
        <h1 className="text-3xl font-extrabold text-slate-900 dark:text-white">Path Not Found</h1>
        <p className="text-xs sm:text-sm text-slate-500">
          The safety page or route you are looking for has been moved or does not exist.
        </p>
      </div>

      <Link
        to="/"
        className="px-6 py-3 rounded-2xl bg-[#6C4CF1] hover:bg-[#5A39E0] text-white font-bold text-xs uppercase tracking-wider shadow-lg shadow-[#6C4CF1]/20 flex items-center gap-2"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>Return to Safe Home</span>
      </Link>
    </div>
  );
};
