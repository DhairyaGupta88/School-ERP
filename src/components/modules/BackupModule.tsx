'use client';

import React, { useRef, useState, useEffect } from 'react';
import { useErp } from '@/context/ErpContext';
import { FileSpreadsheet, Download, Upload, HardDrive, FileText, Database, Cloud, RefreshCw, CheckCircle2 } from 'lucide-react';

export function BackupModule() {
  const { activeSchool, schoolClasses, schoolStudents, schoolAttendance, schoolFees, restoreDatabase, showToast, lastSavedAt } = useErp();
  const restoreInputRef = useRef<HTMLInputElement>(null);
  const [syncInfo, setSyncInfo] = useState<{
    mode: 'postgres' | 'redis' | 'local';
    cloudConnected: boolean;
    isVercel: boolean;
    matchedEnvKey?: string | null;
    detectedKeys?: string[];
  } | null>(null);
  const [syncingNow, setSyncingNow] = useState(false);

  const fetchSyncStatus = async () => {
    try {
      const res = await fetch('/api/sync', { cache: 'no-store' });
      const json = await res.json();
      if (json.success) {
        setSyncInfo({
          mode: json.mode,
          cloudConnected: json.cloudConnected,
          isVercel: json.isVercel,
          matchedEnvKey: json.matchedEnvKey,
          detectedKeys: json.detectedKeys || []
        });
      }
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    fetchSyncStatus();
  }, []);

  const handlePushLocalToCloud = async () => {
    try {
      setSyncingNow(true);
      const res = await fetch('/api/sync', { method: 'POST' });
      const json = await res.json();
      if (!json.success) {
        showToast(json.error || 'Could not push local data to cloud.');
        return;
      }
      showToast(
        `Synced ${json.schoolsSynced} school(s), ${json.studentsSynced} student(s) & ${json.photosSynced} photo(s) to Cloud!`
      );
      await fetchSyncStatus();
    } catch {
      showToast('Failed to sync local data to cloud.');
    } finally {
      setSyncingNow(false);
    }
  };

  const handleDownloadXlsx = () => {
    const schoolId = activeSchool?.id || '';
    window.location.href = `/api/backup/xlsx?schoolId=${encodeURIComponent(schoolId)}`;
    showToast('Downloading .XLSX Excel backup...');
  };

  const downloadCsv = (filename: string, headers: string[], rows: string[][]) => {
    const esc = (v: string) => `"${(v || '').replace(/"/g, '""')}"`;
    const csv = [headers.join(','), ...rows.map(r => r.map(esc).join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showToast(`Downloaded ${filename}`);
  };

  const handleExportStudentsCsv = () => {
    const headers = [
      'Admission No',
      'Receipt No',
      'Student Name',
      'Class',
      'Section',
      'Aadhaar No',
      'PEN No',
      'Mobile 1',
      'Mobile 2',
      'Address',
      'TC',
      'Last School',
      'Guardian Name',
      'Mother Name',
      'Caste',
      'DOB',
      'Gender',
      'Remarks',
      'Date of Admission',
      'Status'
    ];
    const rows = schoolStudents.map(s => [
      s.admissionNo,
      s.receiptNo,
      s.name,
      s.className,
      s.section,
      s.aadhaarNo,
      s.penNo,
      s.mobile1,
      s.mobile2,
      s.address,
      s.tc,
      s.lastSchool,
      s.guardianName || '',
      s.motherName || '',
      s.caste || '',
      s.dob || '',
      s.gender || '',
      s.remarks || '',
      s.admissionDate,
      s.status
    ]);
    downloadCsv(`students_${new Date().toISOString().split('T')[0]}.csv`, headers, rows);
  };

  const handleExportAttendanceCsv = () => {
    const headers = ['Date', 'Admission No', 'Student Name', 'Class', 'Section', 'Status', 'Remarks'];
    const rows = schoolAttendance.map(a => [
      a.date,
      a.admissionNo,
      a.studentName,
      a.className,
      a.section,
      a.status,
      a.notes || ''
    ]);
    downloadCsv(`attendance_${new Date().toISOString().split('T')[0]}.csv`, headers, rows);
  };

  const handleExportFeesCsv = () => {
    const headers = [
      'Receipt No',
      'Payment Date',
      'Admission No',
      'Student Name',
      'Class',
      'Section',
      'Fee Type',
      'Total Fee',
      'Discount',
      'Net Amount',
      'Paid Amount',
      'Balance',
      'Mode',
      'Status',
      'Remarks'
    ];
    const rows = schoolFees.map(f => [
      f.receiptNo,
      f.paymentDate,
      f.admissionNo,
      f.studentName,
      f.className,
      f.section,
      f.feeType,
      String(f.totalAmount),
      String(f.discountAmount || 0),
      String(f.netAmount ?? Math.max(0, f.totalAmount - (f.discountAmount || 0))),
      String(f.paidAmount),
      String(Math.max(0, (f.netAmount ?? f.totalAmount) - f.paidAmount)),
      f.paymentMode,
      f.status,
      f.remarks || ''
    ]);
    downloadCsv(`fees_${new Date().toISOString().split('T')[0]}.csv`, headers, rows);
  };

  const handleExportClassesCsv = () => {
    const headers = ['Class Name', 'Sections', 'Remarks'];
    const rows = schoolClasses.map(c => [c.name, c.sections.join(', '), c.remarks || '']);
    downloadCsv(`classes_sections_${new Date().toISOString().split('T')[0]}.csv`, headers, rows);
  };

  const handleDownloadJson = async () => {
    try {
      const res = await fetch('/api/data', { cache: 'no-store' });
      const json = await res.json();
      const blob = new Blob([JSON.stringify(json.data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `school_erp_full_backup_${new Date().toISOString().split('T')[0]}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      showToast('Full .JSON backup downloaded.');
    } catch {
      showToast('Failed to download backup.');
    }
  };

  const handleRestoreJson = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async ev => {
      try {
        const parsed = JSON.parse(ev.target?.result as string);
        if (!Array.isArray(parsed.schools)) {
          showToast('Invalid backup file format.');
          return;
        }
        await restoreDatabase(parsed);
      } catch {
        showToast('Could not read JSON backup file.');
      }
    };
    reader.readAsText(file);
  };

  return (
    <div className="space-y-6">
      <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
        <h2 className="text-lg font-bold text-slate-900">Backup, Cloud Sync & Data Export (.XLSX / .CSV)</h2>
        <p className="text-xs text-slate-500">
          Sync live data between your PC &amp; Vercel, download Excel backups, export CSV files, or restore saved backups
        </p>
      </div>

      {/* Live Cloud Sync Status Card (PC <-> Vercel) */}
      <div
        className={`rounded-2xl p-5 border-2 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
          syncInfo?.cloudConnected
            ? 'bg-indigo-50 border-indigo-300 text-indigo-950'
            : 'bg-amber-50 border-amber-300 text-amber-950'
        }`}
      >
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2 text-xs font-extrabold uppercase tracking-wider">
            <Cloud className={`w-4 h-4 ${syncInfo?.cloudConnected ? 'text-indigo-700' : 'text-amber-700'}`} />
            <span>
              {syncInfo?.cloudConnected
                ? `Live Cloud Sync Active (${syncInfo.mode === 'postgres' ? 'PostgreSQL / Neon' : 'Upstash Redis / KV'})`
                : syncInfo?.isVercel
                ? 'Vercel Temporary Mode (/tmp — Cloud Database Env Vars Not Active Yet)'
                : 'Local PC Storage Mode (.env.local Cloud Keys Not Set)'}
            </span>
          </div>
          <p className="text-xs font-medium opacity-90 max-w-2xl">
            {syncInfo?.cloudConnected
              ? `Connected via ${syncInfo.matchedEnvKey || 'Cloud DB'}. Every school, student, marks, fee receipt, TC, photo, and login change auto-saves to your shared cloud database across PC and Vercel.`
              : syncInfo?.isVercel
              ? 'Running on Vercel without active database environment variables yet. In Vercel -> Storage, make sure your Neon / Upstash store is connected to this project, then click Deployments -> ... -> Redeploy.'
              : 'You are viewing Local PC storage (data/school.db.json). To sync with Vercel, copy DATABASE_URL (or KV_REST_API_URL + KV_REST_API_TOKEN) from Vercel Settings -> Environment Variables into .env.local on your PC and restart the app.'}
          </p>
          {!syncInfo?.cloudConnected && syncInfo?.detectedKeys && syncInfo.detectedKeys.length > 0 && (
            <p className="text-[11px] font-mono font-bold text-amber-900">
              Detected env key(s): {syncInfo.detectedKeys.join(', ')}
            </p>
          )}
        </div>

        {syncInfo?.cloudConnected && !syncInfo.isVercel && (
          <button
            type="button"
            disabled={syncingNow}
            onClick={handlePushLocalToCloud}
            className="px-4 py-2.5 bg-indigo-700 hover:bg-indigo-800 disabled:opacity-60 text-white rounded-xl text-xs font-bold shadow-sm flex items-center space-x-1.5 shrink-0"
          >
            {syncingNow ? <RefreshCw className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
            <span>{syncingNow ? 'Syncing...' : 'Push Local PC Data -> Cloud'}</span>
          </button>
        )}
      </div>

      {/* Primary XLSX Backup Card */}
      <div className="bg-gradient-to-r from-emerald-800 to-teal-900 rounded-2xl p-6 text-white shadow-lg flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1.5">
          <div className="inline-flex items-center space-x-2 px-2.5 py-0.5 rounded-full bg-white/10 text-emerald-200 text-xs font-semibold">
            <FileSpreadsheet className="w-3.5 h-3.5" />
            <span>Excel Workbook (.XLSX)</span>
          </div>
          <h3 className="text-xl font-bold">Download Complete School Backup (.xlsx)</h3>
          <p className="text-xs text-emerald-100 max-w-xl">
            Downloads a multi-sheet Excel file containing School Profile, Classes & Sections, all Student details (Aadhaar, PEN, Receipt, TC, Last School, Mobiles), Attendance, and Fees.
          </p>
        </div>

        <button
          type="button"
          onClick={handleDownloadXlsx}
          className="px-5 py-3 bg-white hover:bg-emerald-50 text-emerald-950 font-bold rounded-xl text-xs shadow-md flex items-center space-x-2 shrink-0"
        >
          <Download className="w-4 h-4 text-emerald-700" />
          <span>Download .XLSX Backup</span>
        </button>
      </div>

      {/* CSV Exports Grid */}
      <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm space-y-4">
        <h3 className="text-sm font-bold text-slate-900 flex items-center space-x-2">
          <FileText className="w-4 h-4 text-indigo-600" />
          <span>Export Data in .CSV Format</span>
        </h3>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
          <div className="p-4 rounded-xl border border-purple-200 bg-purple-50/70 space-y-3">
            <div>
              <div className="font-bold text-purple-950 text-sm">Classes & Sections (.csv)</div>
              <div className="text-purple-700 mt-0.5">{schoolClasses.length} classes ready</div>
            </div>
            <button
              type="button"
              onClick={handleExportClassesCsv}
              className="w-full py-2 bg-purple-600 hover:bg-purple-700 text-white rounded-lg font-semibold flex items-center justify-center space-x-1.5"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Download Classes .CSV</span>
            </button>
          </div>

          <div className="p-4 rounded-xl border border-sky-200 bg-sky-50/70 space-y-3">
            <div>
              <div className="font-bold text-sky-950 text-sm">Students Data (.csv)</div>
              <div className="text-sky-700 mt-0.5">{schoolStudents.length} records ready</div>
            </div>
            <button
              type="button"
              onClick={handleExportStudentsCsv}
              className="w-full py-2 bg-sky-600 hover:bg-sky-700 text-white rounded-lg font-semibold flex items-center justify-center space-x-1.5"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Download Students .CSV</span>
            </button>
          </div>

          <div className="p-4 rounded-xl border border-emerald-200 bg-emerald-50/70 space-y-3">
            <div>
              <div className="font-bold text-emerald-950 text-sm">Attendance Data (.csv)</div>
              <div className="text-emerald-700 mt-0.5">{schoolAttendance.length} records ready</div>
            </div>
            <button
              type="button"
              onClick={handleExportAttendanceCsv}
              className="w-full py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg font-semibold flex items-center justify-center space-x-1.5"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Download Attendance .CSV</span>
            </button>
          </div>

          <div className="p-4 rounded-xl border border-amber-200 bg-amber-50/70 space-y-3">
            <div>
              <div className="font-bold text-amber-950 text-sm">Fees & Receipts (.csv)</div>
              <div className="text-amber-800 mt-0.5">{schoolFees.length} records ready</div>
            </div>
            <button
              type="button"
              onClick={handleExportFeesCsv}
              className="w-full py-2 bg-amber-600 hover:bg-amber-700 text-white rounded-lg font-semibold flex items-center justify-center space-x-1.5"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Download Fees .CSV</span>
            </button>
          </div>
        </div>
      </div>

      {/* Auto-Save Disk Location & JSON Restore */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm space-y-2.5 text-xs">
          <div className="flex items-center space-x-2 font-bold text-slate-900 text-sm">
            <HardDrive className="w-4 h-4 text-emerald-600" />
            <span>Auto-Save Location on Your Computer</span>
          </div>
          <p className="text-slate-500">
            Every change you make saves automatically to this file on your PC:
          </p>
          <div className="p-2.5 bg-slate-900 text-emerald-400 rounded-lg font-mono text-[11px] break-all select-all">
            C:\Users\sahas\.gemini\antigravity\scratch\school-erp\data\school.db.json
          </div>
          {lastSavedAt && (
            <div className="text-[11px] text-emerald-600 font-semibold">
              Last saved: {lastSavedAt}
            </div>
          )}
        </div>

        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm space-y-3 text-xs">
          <div className="flex items-center space-x-2 font-bold text-slate-900 text-sm">
            <Database className="w-4 h-4 text-indigo-600" />
            <span>Full System Backup & Restore (.json)</span>
          </div>
          <p className="text-slate-500">
            Save a complete snapshot of all schools, classes, students, and fees, or restore a previous snapshot.
          </p>
          <div className="flex flex-wrap gap-2 pt-1">
            <button
              type="button"
              onClick={handleDownloadJson}
              className="px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-lg font-semibold flex items-center space-x-1.5"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Download .JSON Backup</span>
            </button>

            <input
              ref={restoreInputRef}
              type="file"
              accept=".json"
              onChange={handleRestoreJson}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => restoreInputRef.current?.click()}
              className="px-3.5 py-2 bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 rounded-lg font-semibold flex items-center space-x-1.5"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Restore .JSON Backup</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
