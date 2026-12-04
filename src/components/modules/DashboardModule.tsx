'use client';

import React, { useState, useEffect } from 'react';
import { useErp } from '@/context/ErpContext';
import {
  Users,
  Layers,
  CalendarCheck2,
  CreditCard,
  Plus,
  Download,
  Phone,
  MapPin,
  ArrowRight,
  MessageSquareText,
  Save
} from 'lucide-react';
import { getClassColor, getSectionBadgeColor } from '@/lib/colors';

export function DashboardModule() {
  const {
    activeSchool,
    schoolClasses,
    schoolStudents,
    schoolAttendance,
    schoolFees,
    updateSchool,
    setActiveModule,
    showToast
  } = useErp();

  const [remarksText, setRemarksText] = useState(activeSchool?.dashboardRemarks || '');

  useEffect(() => {
    setRemarksText(activeSchool?.dashboardRemarks || '');
  }, [activeSchool?.id, activeSchool?.dashboardRemarks]);

  const currency = activeSchool?.currencySymbol || '₹';
  const today = new Date().toISOString().split('T')[0];
  const todayPresent = schoolAttendance.filter(a => a.date === today && a.status === 'Present').length;
  const totalFeesCollected = schoolFees.reduce((sum, f) => sum + f.paidAmount, 0);

  const handleDownloadXlsx = () => {
    const schoolId = activeSchool?.id || '';
    window.location.href = `/api/backup/xlsx?schoolId=${encodeURIComponent(schoolId)}`;
    showToast('Downloading Excel (.xlsx) backup...');
  };

  const handleSaveDashboardRemarks = async () => {
    if (!activeSchool) return;
    await updateSchool(activeSchool.id, { dashboardRemarks: remarksText });
  };

  return (
    <div className="space-y-6">
      {/* Colorful School Banner */}
      <div className="bg-gradient-to-r from-indigo-700 via-purple-700 to-blue-700 rounded-2xl shadow-lg p-6 text-white flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center space-x-4">
          {activeSchool?.logoUrl ? (
            <img
              src={activeSchool.logoUrl}
              alt={activeSchool.name}
              className="w-16 h-16 rounded-xl object-cover border-2 border-white/30 shrink-0 shadow-md"
            />
          ) : (
            <div className="w-16 h-16 rounded-xl bg-white/20 backdrop-blur-xs text-white font-bold flex items-center justify-center text-xl shrink-0 border border-white/30">
              {activeSchool?.shortCode || 'SCH'}
            </div>
          )}

          <div>
            <span className="text-[11px] font-semibold text-amber-200 bg-white/15 px-2.5 py-0.5 rounded-full border border-white/20">
              Academic Year: {activeSchool?.academicYear}
            </span>
            <h2 className="text-2xl font-bold mt-1 tracking-tight">{activeSchool?.name}</h2>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-indigo-100 mt-1">
              <span className="flex items-center space-x-1">
                <MapPin className="w-3.5 h-3.5 text-amber-300" />
                <span>{activeSchool?.address}</span>
              </span>
              <span className="flex items-center space-x-1">
                <Phone className="w-3.5 h-3.5 text-emerald-300" />
                <span>{activeSchool?.phone}</span>
              </span>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setActiveModule('students')}
            className="px-3.5 py-2 bg-white hover:bg-indigo-50 text-indigo-900 rounded-xl text-xs font-bold shadow-sm flex items-center space-x-1.5"
          >
            <Plus className="w-4 h-4 text-indigo-600" />
            <span>Add Student</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveModule('fees')}
            className="px-3.5 py-2 bg-amber-400 hover:bg-amber-300 text-amber-950 rounded-xl text-xs font-bold shadow-sm flex items-center space-x-1.5"
          >
            <CreditCard className="w-4 h-4" />
            <span>Collect Fee</span>
          </button>

          <button
            type="button"
            onClick={handleDownloadXlsx}
            className="px-3.5 py-2 bg-emerald-500 hover:bg-emerald-400 text-white rounded-xl text-xs font-bold shadow-sm flex items-center space-x-1.5"
          >
            <Download className="w-4 h-4" />
            <span>.XLSX Backup</span>
          </button>
        </div>
      </div>

      {/* 4 Color-Coded Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div
          onClick={() => setActiveModule('students')}
          className="bg-gradient-to-br from-sky-50 to-blue-100/70 p-5 rounded-xl border border-sky-200 shadow-xs hover:shadow-md transition-all cursor-pointer"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-sky-800">Total Students</span>
            <div className="w-9 h-9 rounded-lg bg-sky-600 text-white flex items-center justify-center shadow-xs">
              <Users className="w-5 h-5" />
            </div>
          </div>
          <div className="text-2xl font-extrabold text-sky-950 mt-2">{schoolStudents.length}</div>
          <div className="text-[11px] text-sky-700 font-semibold mt-1 flex items-center space-x-1">
            <span>Manage Students</span>
            <ArrowRight className="w-3 h-3" />
          </div>
        </div>

        <div
          onClick={() => setActiveModule('classes')}
          className="bg-gradient-to-br from-purple-50 to-fuchsia-100/70 p-5 rounded-xl border border-purple-200 shadow-xs hover:shadow-md transition-all cursor-pointer"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-purple-800">Classes & Sections</span>
            <div className="w-9 h-9 rounded-lg bg-purple-600 text-white flex items-center justify-center shadow-xs">
              <Layers className="w-5 h-5" />
            </div>
          </div>
          <div className="text-2xl font-extrabold text-purple-950 mt-2">{schoolClasses.length}</div>
          <div className="text-[11px] text-purple-700 font-semibold mt-1 flex items-center space-x-1">
            <span>Manage Classes</span>
            <ArrowRight className="w-3 h-3" />
          </div>
        </div>

        <div
          onClick={() => setActiveModule('attendance')}
          className="bg-gradient-to-br from-emerald-50 to-teal-100/70 p-5 rounded-xl border border-emerald-200 shadow-xs hover:shadow-md transition-all cursor-pointer"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-emerald-800">Present Today</span>
            <div className="w-9 h-9 rounded-lg bg-emerald-600 text-white flex items-center justify-center shadow-xs">
              <CalendarCheck2 className="w-5 h-5" />
            </div>
          </div>
          <div className="text-2xl font-extrabold text-emerald-950 mt-2">{todayPresent}</div>
          <div className="text-[11px] text-emerald-700 font-semibold mt-1 flex items-center space-x-1">
            <span>Mark Attendance</span>
            <ArrowRight className="w-3 h-3" />
          </div>
        </div>

        <div
          onClick={() => setActiveModule('fees')}
          className="bg-gradient-to-br from-amber-50 to-orange-100/70 p-5 rounded-xl border border-amber-200 shadow-xs hover:shadow-md transition-all cursor-pointer"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-amber-800">Fees Collected</span>
            <div className="w-9 h-9 rounded-lg bg-amber-500 text-white flex items-center justify-center shadow-xs">
              <CreditCard className="w-5 h-5" />
            </div>
          </div>
          <div className="text-2xl font-extrabold text-amber-950 mt-2">
            {currency}{totalFeesCollected.toLocaleString()}
          </div>
          <div className="text-[11px] text-amber-800 font-semibold mt-1 flex items-center space-x-1">
            <span>Fees & Settings</span>
            <ArrowRight className="w-3 h-3" />
          </div>
        </div>
      </div>

      {/* Dashboard School Remarks / Notes Section */}
      <div className="bg-gradient-to-r from-amber-50 via-yellow-50/70 to-orange-50 p-5 rounded-xl border border-amber-200 shadow-sm space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <MessageSquareText className="w-4 h-4 text-amber-600" />
            <h3 className="font-bold text-amber-950 text-sm">School Dashboard Remarks & Daily Notes</h3>
          </div>
          <button
            type="button"
            onClick={handleSaveDashboardRemarks}
            className="px-3.5 py-1.5 bg-amber-600 hover:bg-amber-700 text-white rounded-lg text-xs font-semibold flex items-center space-x-1.5 shadow-xs"
          >
            <Save className="w-3.5 h-3.5" />
            <span>Save Remarks</span>
          </button>
        </div>
        <textarea
          rows={2}
          value={remarksText}
          onChange={e => setRemarksText(e.target.value)}
          placeholder="Write important school remarks, reminders, fee deadlines, or daily notes here..."
          className="w-full p-3 bg-white border border-amber-200 rounded-lg text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-amber-400/30"
        />
      </div>

      {/* Recent Students & Recent Fees with Remarks */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white p-5 rounded-xl border border-slate-200 border-t-4 border-t-sky-500 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-bold text-slate-900 text-sm">Recent Students & Remarks</h3>
            <button
              type="button"
              onClick={() => setActiveModule('students')}
              className="text-xs font-semibold text-sky-600 hover:underline"
            >
              View All
            </button>
          </div>
          {schoolStudents.length === 0 ? (
            <p className="text-xs text-slate-400 py-6 text-center">No students added yet.</p>
          ) : (
            <div className="divide-y divide-slate-100 text-xs">
              {schoolStudents.slice(0, 5).map(s => {
                const clsColor = getClassColor(s.className);
                return (
                  <div key={s.id} className="py-2.5 flex items-start justify-between gap-3">
                    <div>
                      <div className="font-bold text-slate-900">{s.name}</div>
                      <div className="text-[11px] text-slate-500">
                        Adm: {s.admissionNo || '—'} • {s.mobile1 || 'No Mobile'}
                      </div>
                      {s.remarks && (
                        <div className="text-[11px] text-amber-700 bg-amber-50 px-2 py-0.5 rounded mt-1 inline-block">
                          Remark: {s.remarks}
                        </div>
                      )}
                    </div>
                    <div className="flex items-center space-x-1 shrink-0">
                      <span className={`px-2 py-0.5 rounded-md font-semibold text-[11px] border ${clsColor.bg} ${clsColor.text} ${clsColor.border}`}>
                        {s.className || '—'}
                      </span>
                      {s.section && (
                        <span className={`px-2 py-0.5 rounded-md font-semibold text-[11px] border ${getSectionBadgeColor(s.section)}`}>
                          {s.section}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="bg-white p-5 rounded-xl border border-slate-200 border-t-4 border-t-emerald-500 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-bold text-slate-900 text-sm">Recent Fee Receipts & Remarks</h3>
            <button
              type="button"
              onClick={() => setActiveModule('fees')}
              className="text-xs font-semibold text-emerald-600 hover:underline"
            >
              View All
            </button>
          </div>
          {schoolFees.length === 0 ? (
            <p className="text-xs text-slate-400 py-6 text-center">No fee receipts recorded yet.</p>
          ) : (
            <div className="divide-y divide-slate-100 text-xs">
              {schoolFees.slice(0, 5).map(f => (
                <div key={f.id} className="py-2.5 flex items-start justify-between gap-3">
                  <div>
                    <div className="font-bold text-slate-900">{f.studentName}</div>
                    <div className="text-[11px] text-slate-500 font-mono">
                      {f.receiptNo} • {f.className} {f.section} • {f.paymentDate}
                    </div>
                    {f.remarks && (
                      <div className="text-[11px] text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded mt-1 inline-block">
                        Remark: {f.remarks}
                      </div>
                    )}
                  </div>
                  <div className="text-right shrink-0">
                    <span className="font-bold text-emerald-700 font-mono block">
                      {currency}{f.paidAmount.toLocaleString()}
                    </span>
                    <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${
                      f.status === 'Paid' ? 'bg-emerald-100 text-emerald-800' : f.status === 'Partial' ? 'bg-blue-100 text-blue-800' : 'bg-amber-100 text-amber-800'
                    }`}>
                      {f.status}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
