'use client';

import React from 'react';
import { useErp } from '@/context/ErpContext';
import {
  LayoutDashboard,
  Layers,
  Users,
  CalendarCheck2,
  CreditCard,
  Award,
  FileCheck2,
  FileSpreadsheet,
  Building2,
  HardDrive
} from 'lucide-react';

const NAV_ITEMS = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard, color: 'text-indigo-400', activeBg: 'bg-gradient-to-r from-indigo-600 to-blue-600 shadow-md shadow-indigo-900/40' },
  { id: 'classes', label: 'Classes & Sections', icon: Layers, color: 'text-purple-400', activeBg: 'bg-gradient-to-r from-purple-600 to-indigo-600 shadow-md shadow-purple-900/40' },
  { id: 'students', label: 'Students', icon: Users, color: 'text-sky-400', activeBg: 'bg-gradient-to-r from-sky-600 to-blue-600 shadow-md shadow-sky-900/40' },
  { id: 'attendance', label: 'Attendance', icon: CalendarCheck2, color: 'text-emerald-400', activeBg: 'bg-gradient-to-r from-emerald-600 to-teal-600 shadow-md shadow-emerald-900/40' },
  { id: 'fees', label: 'Fees & Receipts', icon: CreditCard, color: 'text-amber-400', activeBg: 'bg-gradient-to-r from-amber-500 to-orange-600 shadow-md shadow-amber-900/40' },
  { id: 'results', label: 'Results & Report Cards', icon: Award, color: 'text-fuchsia-400', activeBg: 'bg-gradient-to-r from-fuchsia-600 to-purple-600 shadow-md shadow-fuchsia-900/40' },
  { id: 'tc', label: 'TC & Dropouts', icon: FileCheck2, color: 'text-rose-400', activeBg: 'bg-gradient-to-r from-rose-600 to-pink-600 shadow-md shadow-rose-900/40' },
  { id: 'backup', label: 'Backup (.XLSX / .CSV)', icon: FileSpreadsheet, color: 'text-teal-400', activeBg: 'bg-gradient-to-r from-teal-600 to-emerald-600 shadow-md shadow-teal-900/40' },
  { id: 'school', label: 'School Profile', icon: Building2, color: 'text-orange-400', activeBg: 'bg-gradient-to-r from-orange-600 to-rose-600 shadow-md shadow-orange-900/40' }
];

export function Sidebar() {
  const { activeModule, setActiveModule, activeSchool, lastSavedAt } = useErp();

  return (
    <aside className="w-60 bg-slate-900 text-slate-200 flex flex-col h-screen border-r border-slate-800 shrink-0 select-none print:hidden">
      {/* School Identity */}
      <div className="p-4 border-b border-slate-800 flex items-center space-x-3 bg-gradient-to-r from-slate-900 to-indigo-950/60">
        {activeSchool?.logoUrl ? (
          <img
            src={activeSchool.logoUrl}
            alt={activeSchool.name}
            className="w-10 h-10 rounded-lg object-cover border border-indigo-500/40 shrink-0"
          />
        ) : (
          <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-indigo-500 to-purple-600 text-white font-bold flex items-center justify-center text-sm shrink-0 shadow-md">
            {activeSchool?.shortCode || 'SCH'}
          </div>
        )}
        <div className="overflow-hidden">
          <div className="font-bold text-white text-sm truncate">
            {activeSchool?.name || 'School ERP'}
          </div>
          <div className="text-[11px] text-indigo-300 truncate">
            {activeSchool?.academicYear || '2026 - 2027'}
          </div>
        </div>
      </div>

      {/* Navigation */}
      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1.5">
        {NAV_ITEMS.map(item => {
          const Icon = item.icon;
          const active = activeModule === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveModule(item.id)}
              className={`w-full flex items-center space-x-3 px-3 py-2.5 rounded-xl text-xs font-medium transition-all ${
                active
                  ? `${item.activeBg} text-white font-semibold`
                  : 'text-slate-300 hover:bg-slate-800/80 hover:text-white'
              }`}
            >
              <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-white' : item.color}`} />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Auto-Save Status */}
      <div className="p-3 m-3 rounded-xl bg-emerald-950/40 border border-emerald-700/40 text-[11px] space-y-1">
        <div className="flex items-center space-x-1.5 text-emerald-400 font-semibold">
          <HardDrive className="w-3.5 h-3.5" />
          <span>Auto-Saved on PC</span>
        </div>
        {lastSavedAt && (
          <div className="text-emerald-300/70 text-[10px]">Last saved: {lastSavedAt}</div>
        )}
      </div>
    </aside>
  );
}
