'use client';

import React, { useState } from 'react';
import { useErp } from '@/context/ErpContext';
import { CalendarCheck2, Download, User } from 'lucide-react';
import { getClassColor, getSectionBadgeColor } from '@/lib/colors';

export function AttendanceModule() {
  const {
    schoolClasses,
    schoolStudents,
    schoolAttendance,
    setAttendanceStatus,
    updateAttendanceNotes,
    markAllAttendance,
    showToast
  } = useErp();

  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().split('T')[0]);
  const [selectedClass, setSelectedClass] = useState<string>(schoolClasses[0]?.name || 'All');
  const [selectedSection, setSelectedSection] = useState<string>('All');

  const classObj = schoolClasses.find(c => c.name === selectedClass);
  const sections = classObj?.sections || [];

  const targetStudents = schoolStudents.filter(s => {
    const matchClass = selectedClass === 'All' || s.className === selectedClass;
    const matchSec = selectedSection === 'All' || s.section === selectedSection;
    return matchClass && matchSec;
  });

  const getRecordFor = (studentId: string) =>
    schoolAttendance.find(a => a.studentId === studentId && a.date === selectedDate);

  const presentCount = targetStudents.filter(s => getRecordFor(s.id)?.status === 'Present').length;
  const absentCount = targetStudents.filter(s => getRecordFor(s.id)?.status === 'Absent').length;
  const lateCount = targetStudents.filter(s => getRecordFor(s.id)?.status === 'Late').length;

  const handleExportCsv = () => {
    const headers = ['Date', 'Admission No', 'Student Name', 'Class', 'Section', 'Status', 'Remarks'];
    const escapeCsv = (val: string) => `"${(val || '').replace(/"/g, '""')}"`;

    const recordsToExport = schoolAttendance.filter(a => a.date === selectedDate);
    const rows = recordsToExport.map(r =>
      [
        escapeCsv(r.date),
        escapeCsv(r.admissionNo),
        escapeCsv(r.studentName),
        escapeCsv(r.className),
        escapeCsv(r.section),
        escapeCsv(r.status),
        escapeCsv(r.notes || '')
      ].join(',')
    );

    const blob = new Blob([[headers.join(','), ...rows].join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `attendance_${selectedDate}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showToast(`Attendance for ${selectedDate} exported to CSV.`);
  };

  return (
    <div className="space-y-5">
      {/* Colored Header */}
      <div className="bg-gradient-to-r from-emerald-600 to-teal-700 text-white p-5 rounded-xl shadow-md flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold">Daily Attendance & Remarks</h2>
          <p className="text-xs text-emerald-100">Mark Present, Absent, or Late and add daily remarks — auto-saves immediately</p>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-slate-900">
          <input
            type="date"
            value={selectedDate}
            onChange={e => setSelectedDate(e.target.value)}
            className="text-xs font-semibold p-2 bg-white border border-emerald-200 rounded-lg"
          />

          <select
            value={selectedClass}
            onChange={e => {
              setSelectedClass(e.target.value);
              setSelectedSection('All');
            }}
            className="text-xs font-semibold p-2 bg-white border border-emerald-200 rounded-lg"
          >
            <option value="All">All Classes</option>
            {schoolClasses.map(c => (
              <option key={c.id} value={c.name}>{c.name}</option>
            ))}
          </select>

          {selectedClass !== 'All' && sections.length > 0 && (
            <select
              value={selectedSection}
              onChange={e => setSelectedSection(e.target.value)}
              className="text-xs font-semibold p-2 bg-white border border-emerald-200 rounded-lg"
            >
              <option value="All">All Sections</option>
              {sections.map(sec => (
                <option key={sec} value={sec}>Section {sec}</option>
              ))}
            </select>
          )}

          <button
            type="button"
            onClick={handleExportCsv}
            className="px-3 py-2 bg-white/15 hover:bg-white/25 text-white border border-white/25 rounded-lg text-xs font-semibold flex items-center space-x-1.5"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export .CSV</span>
          </button>
        </div>
      </div>

      {/* Color-Coded Summary Bar */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="bg-gradient-to-br from-slate-50 to-slate-100 p-3.5 rounded-xl border border-slate-200">
          <span className="text-[10px] font-bold text-slate-500 uppercase">Students Shown</span>
          <div className="text-xl font-extrabold text-slate-900">{targetStudents.length}</div>
        </div>
        <div className="bg-gradient-to-br from-emerald-50 to-emerald-100/70 p-3.5 rounded-xl border border-emerald-200">
          <span className="text-[10px] font-bold text-emerald-700 uppercase">Present</span>
          <div className="text-xl font-extrabold text-emerald-800">{presentCount}</div>
        </div>
        <div className="bg-gradient-to-br from-rose-50 to-rose-100/70 p-3.5 rounded-xl border border-rose-200">
          <span className="text-[10px] font-bold text-rose-700 uppercase">Absent</span>
          <div className="text-xl font-extrabold text-rose-800">{absentCount}</div>
        </div>
        <div className="bg-gradient-to-br from-amber-50 to-amber-100/70 p-3.5 rounded-xl border border-amber-200">
          <span className="text-[10px] font-bold text-amber-700 uppercase">Late</span>
          <div className="text-xl font-extrabold text-amber-800">{lateCount}</div>
        </div>
      </div>

      {/* Attendance Table */}
      <div className="bg-white rounded-xl border border-slate-200 border-t-4 border-t-emerald-500 shadow-sm overflow-hidden">
        {selectedClass !== 'All' && targetStudents.length > 0 && (
          <div className="p-3.5 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-semibold text-slate-700 flex items-center space-x-1.5">
              <CalendarCheck2 className="w-4 h-4 text-emerald-600" />
              <span>{selectedClass} {selectedSection !== 'All' ? `- Sec ${selectedSection}` : ''} ({selectedDate})</span>
            </span>
            <div className="flex items-center space-x-2">
              <button
                type="button"
                onClick={() => markAllAttendance(selectedClass, selectedSection, selectedDate, 'Present')}
                className="px-3 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg font-semibold"
              >
                Mark All Present
              </button>
              <button
                type="button"
                onClick={() => markAllAttendance(selectedClass, selectedSection, selectedDate, 'Absent')}
                className="px-3 py-1 bg-rose-600 hover:bg-rose-700 text-white rounded-lg font-semibold"
              >
                Mark All Absent
              </button>
            </div>
          </div>
        )}

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="bg-slate-50/50 border-b border-slate-200 text-slate-500 font-semibold uppercase text-[10px] tracking-wider">
                <th className="py-3 px-4">Adm No</th>
                <th className="py-3 px-4">Student</th>
                <th className="py-3 px-4">Class & Sec</th>
                <th className="py-3 px-4 text-center">Mark Status</th>
                <th className="py-3 px-4">Remarks</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {targetStudents.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-10 text-center text-slate-400">
                    No students found for this selection.
                  </td>
                </tr>
              ) : (
                targetStudents.map(st => {
                  const rec = getRecordFor(st.id);
                  const status = rec?.status || null;
                  const clsColor = getClassColor(st.className);
                  const rowBg =
                    status === 'Absent'
                      ? 'bg-rose-50/40'
                      : status === 'Late'
                      ? 'bg-amber-50/40'
                      : status === 'Present'
                      ? 'bg-emerald-50/20'
                      : '';

                  return (
                    <tr key={st.id} className={`hover:bg-slate-50/80 ${rowBg}`}>
                      <td className="py-3 px-4 font-mono font-semibold text-indigo-700">{st.admissionNo || '—'}</td>
                      <td className="py-3 px-4">
                        <div className="flex items-center space-x-2.5">
                          {st.photo ? (
                            <img src={st.photo} alt={st.name} className="w-7 h-7 rounded-full object-cover border border-slate-200" />
                          ) : (
                            <div className="w-7 h-7 rounded-full bg-slate-100 flex items-center justify-center text-slate-400">
                              <User className="w-3.5 h-3.5" />
                            </div>
                          )}
                          <span className="font-semibold text-slate-900">{st.name}</span>
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex items-center space-x-1">
                          <span className={`px-2 py-0.5 rounded font-semibold text-[11px] border ${clsColor.bg} ${clsColor.text} ${clsColor.border}`}>
                            {st.className || '—'}
                          </span>
                          {st.section && (
                            <span className={`px-2 py-0.5 rounded font-semibold text-[11px] border ${getSectionBadgeColor(st.section)}`}>
                              {st.section}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex items-center justify-center space-x-1.5">
                          {(['Present', 'Absent', 'Late'] as const).map(opt => {
                            const active = status === opt;
                            const activeStyle =
                              opt === 'Present'
                                ? 'bg-emerald-600 text-white shadow-xs'
                                : opt === 'Absent'
                                ? 'bg-rose-600 text-white shadow-xs'
                                : 'bg-amber-500 text-white shadow-xs';
                            return (
                              <button
                                key={opt}
                                type="button"
                                onClick={() => setAttendanceStatus(st, selectedDate, opt)}
                                className={`px-3 py-1 rounded-lg font-semibold transition-all ${
                                  active
                                    ? activeStyle
                                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                                }`}
                              >
                                {opt}
                              </button>
                            );
                          })}
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <input
                          type="text"
                          defaultValue={rec?.notes || ''}
                          key={`${st.id}-${selectedDate}-${rec?.notes || ''}`}
                          onBlur={e => {
                            const val = e.target.value.trim();
                            if (val !== (rec?.notes || '')) {
                              updateAttendanceNotes(st, selectedDate, val);
                            }
                          }}
                          placeholder="Add remark..."
                          className="w-full min-w-[140px] p-1.5 text-xs border border-slate-200 rounded-lg bg-white focus:outline-none focus:border-emerald-400"
                        />
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
