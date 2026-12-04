'use client';

import React, { useState } from 'react';
import { useErp } from '@/context/ErpContext';
import { Building2, ChevronDown, Download, Plus, Check, LogOut, UserCircle2 } from 'lucide-react';

export function Header() {
  const { schools, activeSchool, switchSchool, setActiveModule, isSaving, showToast, currentUser, logoutAccount } = useErp();
  const [menuOpen, setMenuOpen] = useState(false);

  const handleDownloadXlsx = () => {
    const schoolId = activeSchool?.id || '';
    window.location.href = `/api/backup/xlsx?schoolId=${encodeURIComponent(schoolId)}`;
    showToast('Downloading .XLSX backup...');
  };

  return (
    <header className="h-14 bg-white border-b border-slate-200 px-6 flex items-center justify-between shrink-0 z-20 print:hidden">
      <div className="flex items-center space-x-3">
        <span className="font-bold text-slate-900 text-sm truncate max-w-xs sm:max-w-md">
          {activeSchool?.name}
        </span>
        {isSaving ? (
          <span className="text-[11px] text-indigo-600 font-medium bg-indigo-50 px-2 py-0.5 rounded-full">
            Saving...
          </span>
        ) : (
          <span className="text-[11px] text-emerald-700 font-medium bg-emerald-50 px-2 py-0.5 rounded-full hidden sm:inline-block">
            ✓ Saved Automatically
          </span>
        )}
      </div>

      <div className="flex items-center space-x-2.5">
        {/* Quick XLSX Backup */}
        <button
          type="button"
          onClick={handleDownloadXlsx}
          className="px-3 py-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 rounded-lg text-xs font-semibold flex items-center space-x-1.5"
        >
          <Download className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Backup (.xlsx)</span>
        </button>

        {/* School Switcher */}
        <div className="relative">
          <button
            type="button"
            onClick={() => setMenuOpen(!menuOpen)}
            className="flex items-center space-x-1.5 px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-lg text-xs font-semibold"
          >
            <Building2 className="w-3.5 h-3.5 text-indigo-600" />
            <span className="max-w-[120px] truncate">{activeSchool?.shortCode || 'School'}</span>
            <ChevronDown className="w-3.5 h-3.5 text-slate-500" />
          </button>

          {menuOpen && (
            <div className="absolute right-0 mt-2 w-64 bg-white rounded-xl shadow-xl border border-slate-200 py-1.5 z-50 text-xs">
              <div className="px-3 py-1 text-[10px] font-bold uppercase text-slate-400">
                Your Schools
              </div>
              {schools.map(s => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => {
                    switchSchool(s.id);
                    setMenuOpen(false);
                  }}
                  className="w-full text-left px-3 py-2 hover:bg-slate-50 flex items-center justify-between"
                >
                  <span className="font-medium text-slate-800 truncate">{s.name}</span>
                  {activeSchool?.id === s.id && <Check className="w-3.5 h-3.5 text-indigo-600 shrink-0" />}
                </button>
              ))}
              <div className="border-t border-slate-100 mt-1 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setActiveModule('school');
                    setMenuOpen(false);
                  }}
                  className="w-full text-left px-3 py-2 text-indigo-600 hover:bg-indigo-50 font-semibold flex items-center space-x-1.5"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add / Manage Schools</span>
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Logged-in Account + Logout */}
        {currentUser && (
          <div className="flex items-center space-x-2 pl-2 border-l border-slate-200">
            <div className="hidden md:flex items-center space-x-1.5 px-2.5 py-1 bg-indigo-50 border border-indigo-200 rounded-lg text-xs">
              <UserCircle2 className="w-3.5 h-3.5 text-indigo-700 shrink-0" />
              <span className="font-bold text-indigo-950 truncate max-w-[110px]">{currentUser.fullName}</span>
              <span className="text-[10px] font-mono text-indigo-600">({currentUser.userId})</span>
            </div>
            <button
              type="button"
              onClick={logoutAccount}
              className="px-3 py-1.5 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 rounded-lg text-xs font-bold flex items-center space-x-1"
              title="Sign Out"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Logout</span>
            </button>
          </div>
        )}
      </div>
    </header>
  );
}
