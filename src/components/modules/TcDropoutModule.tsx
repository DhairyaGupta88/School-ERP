'use client';

import React, { useMemo, useState } from 'react';
import { useErp } from '@/context/ErpContext';
import { Student, TransferCertificate } from '@/types/erp';
import {
  FileCheck2,
  Plus,
  Search,
  Printer,
  Edit3,
  Trash2,
  Download,
  X,
  Save,
  UserMinus,
  FileText
} from 'lucide-react';
import { getClassColor, getSectionBadgeColor } from '@/lib/colors';

function formatDisplayDate(raw?: string): string {
  if (!raw) return '';
  const trimmed = raw.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    const [y, m, d] = trimmed.split('-');
    return `${d}/${m}/${y}`;
  }
  return trimmed;
}

const MONTHS_UPPER = [
  'JANUARY',
  'FEBRUARY',
  'MARCH',
  'APRIL',
  'MAY',
  'JUNE',
  'JULY',
  'AUGUST',
  'SEPTEMBER',
  'OCTOBER',
  'NOVEMBER',
  'DECEMBER'
];

const ONES_UPPER = [
  '',
  'ONE',
  'TWO',
  'THREE',
  'FOUR',
  'FIVE',
  'SIX',
  'SEVEN',
  'EIGHT',
  'NINE',
  'TEN',
  'ELEVEN',
  'TWELVE',
  'THIRTEEN',
  'FOURTEEN',
  'FIFTEEN',
  'SIXTEEN',
  'SEVENTEEN',
  'EIGHTEEN',
  'NINETEEN'
];

const TENS_UPPER = ['', '', 'TWENTY', 'THIRTY', 'FORTY', 'FIFTY', 'SIXTY', 'SEVENTY', 'EIGHTY', 'NINETY'];

function twoDigitsToWords(n: number): string {
  if (n < 20) return ONES_UPPER[n] || '';
  const t = Math.floor(n / 10);
  const u = n % 10;
  return `${TENS_UPPER[t]}${u ? ' ' + ONES_UPPER[u] : ''}`.trim();
}

function yearToWords(year: number): string {
  if (year < 1900 || year > 2199) return String(year);
  if (year >= 2000) {
    const rem = year - 2000;
    return rem === 0 ? 'TWO THOUSAND' : `TWO THOUSAND ${twoDigitsToWords(rem)}`;
  }
  const rem = year - 1900;
  return rem === 0 ? 'NINETEEN HUNDRED' : `NINETEEN ${twoDigitsToWords(rem)}`;
}

function getOrdinalSuffix(day: number): string {
  if (day >= 11 && day <= 13) return `${day}TH`;
  const last = day % 10;
  if (last === 1) return `${day}ST`;
  if (last === 2) return `${day}ND`;
  if (last === 3) return `${day}RD`;
  return `${day}TH`;
}

function dobToWords(raw?: string): string {
  if (!raw) return '';
  const trimmed = raw.trim();
  let day = 0;
  let month = 0;
  let year = 0;

  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    const [y, m, d] = trimmed.split('-').map(Number);
    year = y;
    month = m;
    day = d;
  } else if (/^\d{1,2}[/-]\d{1,2}[/-]\d{4}$/.test(trimmed)) {
    const [d, m, y] = trimmed.split(/[/-]/).map(Number);
    day = d;
    month = m;
    year = y;
  }

  if (!day || month < 1 || month > 12 || !year) return '';
  return `${getOrdinalSuffix(day)} ${MONTHS_UPPER[month - 1]} ${yearToWords(year)}`;
}

const CLASS_WORDS_MAP: Record<string, string> = {
  '1': 'FIRST',
  'I': 'FIRST',
  '2': 'SECOND',
  'II': 'SECOND',
  '3': 'THIRD',
  'III': 'THIRD',
  '4': 'FOURTH',
  'IV': 'FOURTH',
  '5': 'FIFTH',
  'V': 'FIFTH',
  '6': 'SIXTH',
  'VI': 'SIXTH',
  '7': 'SEVENTH',
  'VII': 'SEVENTH',
  '8': 'EIGHTH',
  'VIII': 'EIGHTH',
  '9': 'NINTH',
  'IX': 'NINTH',
  '10': 'TENTH',
  'X': 'TENTH',
  '11': 'ELEVENTH',
  'XI': 'ELEVENTH',
  '12': 'TWELFTH',
  'XII': 'TWELFTH'
};

function classNameToWords(className?: string): string {
  if (!className) return '';
  const clean = className.trim().toUpperCase();
  const numMatch = clean.match(/(\d+|XII|XI|IX|VIII|VII|VI|IV|III|II|V|X|I)\b/);
  if (numMatch && CLASS_WORDS_MAP[numMatch[1]]) {
    return CLASS_WORDS_MAP[numMatch[1]];
  }
  return clean;
}

function getNextClassSuggestion(className?: string): string {
  if (!className) return 'NEXT HIGHER CLASS';
  const numMatch = className.match(/\d+/);
  if (numMatch) {
    const n = parseInt(numMatch[0], 10);
    if (n >= 12) return '"HIGHER STUDIES" / (UG) / COLLEGE';
    return `CLASS ${n + 1}`;
  }
  return 'NEXT HIGHER CLASS';
}

function deriveScStValue(caste?: string): string {
  const c = (caste || '').trim().toUpperCase();
  if (!c) return 'NO';
  if (c.includes('SC') || c.includes('ST') || c.includes('SCHEDULE')) {
    return `YES (${c})`;
  }
  return `NO (${c})`;
}

export function TcDropoutModule() {
  const {
    activeSchool,
    schoolClasses,
    schoolStudents,
    schoolSubjects,
    schoolTransferCertificates,
    addTransferCertificate,
    updateTransferCertificate,
    deleteTransferCertificate,
    showToast
  } = useErp();

  const [search, setSearch] = useState('');
  const [filterType, setFilterType] = useState<'ALL' | 'TC_ISSUED' | 'DROPOUT'>('ALL');
  const [filterClass, setFilterClass] = useState('');

  const [showFormModal, setShowFormModal] = useState(false);
  const [editingTcId, setEditingTcId] = useState<string | null>(null);
  const [previewTc, setPreviewTc] = useState<TransferCertificate | null>(null);

  const [selectedStudentId, setSelectedStudentId] = useState('');
  const [markStudentInactive, setMarkStudentInactive] = useState(true);

  const todayDisplay = formatDisplayDate(new Date().toISOString().split('T')[0]);

  const getNextSerialNo = () => {
    const nums = schoolTransferCertificates
      .map(tc => parseInt((tc.serialNo || '').replace(/\D/g, ''), 10))
      .filter(n => !isNaN(n));
    return nums.length > 0 ? String(Math.max(...nums) + 1) : '101';
  };

  const getEmptyForm = (): Omit<TransferCertificate, 'id' | 'schoolId' | 'createdAt' | 'updatedAt'> => ({
    studentId: '',
    recordType: 'TC_ISSUED',
    serialNo: getNextSerialNo(),
    penNo: '',
    admissionNo: '',
    pupilName: '',
    fatherGuardianName: '',
    motherName: '',
    nationality: 'INDIAN',
    scStCategory: 'NO',
    firstAdmissionDateWithClass: '',
    dobFigures: '',
    dobWords: '',
    lastClassFigures: '',
    lastClassWords: '',
    lastExamWithResult: `${(activeSchool?.name || '').toUpperCase()} C.B.S.E. BOARD, PASSED`,
    whetherFailed: 'NO',
    subjectsStudied: '',
    qualifiedForPromotion: 'YES',
    promotionToClass: 'NEXT HIGHER CLASS',
    nccScoutGuide: 'NO',
    generalConduct: 'GOOD',
    reasonForLeaving: '',
    dateOfApplication: todayDisplay,
    dateOfIssue: todayDisplay,
    remarks: 'BEST WISHES FOR UPCOMING FUTURE',
    checkedBy: 'Clerk'
  });

  const [form, setForm] = useState(getEmptyForm);

  const buildSubjectsListForClass = (className: string): string => {
    const matching = schoolSubjects.filter(
      s => s.className === 'ALL' || s.className.toLowerCase() === (className || '').toLowerCase()
    );
    const list = matching.length > 0 ? matching : schoolSubjects;
    if (list.length === 0) return '1- ENGLISH , 2- HINDI , 3- MATHEMATICS , 4- SCIENCE , 5- SOCIAL SCIENCE';
    return list.map((s, idx) => `${idx + 1}- ${s.name.toUpperCase()}`).join(' , ');
  };

  const populateFromStudent = (student: Student, mode: 'TC_ISSUED' | 'DROPOUT') => {
    const academicYear = activeSchool?.academicYear || '';
    const admDate = formatDisplayDate(student.admissionDate);
    const dobFig = formatDisplayDate(student.dob);
    const dobWord = dobToWords(student.dob);
    const clsFig = student.className
      ? `${student.className.toUpperCase()}${academicYear ? ` (${academicYear})` : ''}`
      : '';
    const clsWords = classNameToWords(student.className);
    const schoolUpper = (activeSchool?.name || '').toUpperCase();

    setForm(prev => ({
      ...prev,
      studentId: student.id,
      recordType: mode,
      penNo: student.penNo || '',
      admissionNo: student.admissionNo || '',
      pupilName: (student.name || '').toUpperCase(),
      fatherGuardianName: (student.guardianName || '').toUpperCase(),
      motherName: (student.motherName || '').toUpperCase(),
      nationality: 'INDIAN',
      scStCategory: deriveScStValue(student.caste),
      firstAdmissionDateWithClass: admDate ? `${admDate}   ${(student.className || '').toUpperCase()}` : '',
      dobFigures: dobFig,
      dobWords: dobWord,
      lastClassFigures: clsFig,
      lastClassWords: clsWords,
      lastExamWithResult:
        mode === 'DROPOUT'
          ? `${schoolUpper} C.B.S.E. BOARD, LEFT MID-SESSION`
          : `${schoolUpper} C.B.S.E. BOARD, ${(student.className || '').toUpperCase()} PASSED`,
      whetherFailed: 'NO',
      subjectsStudied: buildSubjectsListForClass(student.className),
      qualifiedForPromotion: mode === 'DROPOUT' ? 'NO' : 'YES',
      promotionToClass: mode === 'DROPOUT' ? 'N/A (DROPOUT)' : getNextClassSuggestion(student.className),
      nccScoutGuide: 'NO',
      generalConduct: 'GOOD',
      reasonForLeaving:
        mode === 'DROPOUT'
          ? 'DROPOUT / PARENTS REQUEST'
          : `"PASSED ${(student.className || 'CLASS').toUpperCase()}"`,
      dateOfApplication: prev.dateOfApplication || todayDisplay,
      dateOfIssue: prev.dateOfIssue || todayDisplay,
      remarks: prev.remarks || 'BEST WISHES FOR UPCOMING FUTURE'
    }));
  };

  const openCreateModal = (mode: 'TC_ISSUED' | 'DROPOUT') => {
    setEditingTcId(null);
    setSelectedStudentId('');
    setMarkStudentInactive(true);
    setForm({
      ...getEmptyForm(),
      recordType: mode,
      serialNo: getNextSerialNo(),
      qualifiedForPromotion: mode === 'DROPOUT' ? 'NO' : 'YES',
      reasonForLeaving: mode === 'DROPOUT' ? 'DROPOUT / DISCONTINUED' : ''
    });
    setShowFormModal(true);
  };

  const openEditModal = (tc: TransferCertificate) => {
    setEditingTcId(tc.id);
    setSelectedStudentId(tc.studentId || '');
    setMarkStudentInactive(false);
    setForm({
      studentId: tc.studentId,
      recordType: tc.recordType,
      serialNo: tc.serialNo,
      penNo: tc.penNo,
      admissionNo: tc.admissionNo,
      pupilName: tc.pupilName,
      fatherGuardianName: tc.fatherGuardianName,
      motherName: tc.motherName,
      nationality: tc.nationality,
      scStCategory: tc.scStCategory,
      firstAdmissionDateWithClass: tc.firstAdmissionDateWithClass,
      dobFigures: tc.dobFigures,
      dobWords: tc.dobWords,
      lastClassFigures: tc.lastClassFigures,
      lastClassWords: tc.lastClassWords,
      lastExamWithResult: tc.lastExamWithResult,
      whetherFailed: tc.whetherFailed,
      subjectsStudied: tc.subjectsStudied,
      qualifiedForPromotion: tc.qualifiedForPromotion,
      promotionToClass: tc.promotionToClass,
      nccScoutGuide: tc.nccScoutGuide,
      generalConduct: tc.generalConduct,
      reasonForLeaving: tc.reasonForLeaving,
      dateOfApplication: tc.dateOfApplication,
      dateOfIssue: tc.dateOfIssue,
      remarks: tc.remarks,
      checkedBy: tc.checkedBy || 'Clerk'
    });
    setShowFormModal(true);
  };

  const handleSelectStudentChange = (studentId: string) => {
    setSelectedStudentId(studentId);
    const st = schoolStudents.find(s => s.id === studentId);
    if (st) {
      populateFromStudent(st, form.recordType);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.pupilName.trim()) {
      showToast('Please select a student or enter Pupil Name.');
      return;
    }

    if (editingTcId) {
      await updateTransferCertificate(editingTcId, form);
      setShowFormModal(false);
    } else {
      const created = await addTransferCertificate(form, markStudentInactive);
      setShowFormModal(false);
      if (created) {
        setPreviewTc(created);
      }
    }
  };

  const filteredRecords = useMemo(() => {
    return schoolTransferCertificates.filter(tc => {
      if (filterType !== 'ALL' && tc.recordType !== filterType) return false;
      if (filterClass && !tc.lastClassFigures.toLowerCase().includes(filterClass.toLowerCase())) {
        const linked = schoolStudents.find(s => s.id === tc.studentId);
        if (!linked || linked.className !== filterClass) return false;
      }
      if (search.trim()) {
        const q = search.toLowerCase();
        return (
          tc.pupilName.toLowerCase().includes(q) ||
          tc.admissionNo.toLowerCase().includes(q) ||
          tc.serialNo.toLowerCase().includes(q) ||
          tc.penNo.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [schoolTransferCertificates, filterType, filterClass, search, schoolStudents]);

  const handleExportCsv = () => {
    const headers = [
      'Record Type',
      'Sl. No.',
      'PEN No.',
      'Admission No.',
      'Name of Pupil',
      'Father/Guardian Name',
      'Mother Name',
      'Nationality',
      'SC/ST Category',
      'First Admission Date & Class',
      'DOB (Figures)',
      'DOB (Words)',
      'Last Class (Figures)',
      'Last Class (Words)',
      'Last Exam & Result',
      'Whether Failed',
      'Subjects Studied',
      'Qualified For Promotion',
      'Promotion To Class',
      'NCC/Scout/Guide',
      'General Conduct',
      'Reasons For Leaving',
      'Date of Application',
      'Date of Issue',
      'Remarks'
    ];
    const esc = (v: string) => `"${(v || '').replace(/"/g, '""')}"`;
    const rows = filteredRecords.map(tc => [
      tc.recordType,
      tc.serialNo,
      tc.penNo,
      tc.admissionNo,
      tc.pupilName,
      tc.fatherGuardianName,
      tc.motherName,
      tc.nationality,
      tc.scStCategory,
      tc.firstAdmissionDateWithClass,
      tc.dobFigures,
      tc.dobWords,
      tc.lastClassFigures,
      tc.lastClassWords,
      tc.lastExamWithResult,
      tc.whetherFailed,
      tc.subjectsStudied,
      tc.qualifiedForPromotion,
      tc.promotionToClass,
      tc.nccScoutGuide,
      tc.generalConduct,
      tc.reasonForLeaving,
      tc.dateOfApplication,
      tc.dateOfIssue,
      tc.remarks
    ]);
    const csv = [headers.join(','), ...rows.map(r => r.map(esc).join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `tc_dropout_register_${new Date().toISOString().split('T')[0]}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showToast(`Exported ${rows.length} TC / Dropout records to .CSV`);
  };

  const tcIssuedCount = schoolTransferCertificates.filter(tc => tc.recordType === 'TC_ISSUED').length;
  const dropoutCount = schoolTransferCertificates.filter(tc => tc.recordType === 'DROPOUT').length;
  const inactiveStudentsCount = schoolStudents.filter(s => s.status === 'Inactive').length;

  return (
    <div className="space-y-5">
      {/* Colored Banner */}
      <div className="bg-gradient-to-r from-rose-600 via-pink-600 to-indigo-700 text-white p-5 rounded-xl shadow-md flex flex-col sm:flex-row sm:items-center justify-between gap-4 print:hidden">
        <div>
          <h2 className="text-lg font-bold">Transfer Certificate (TC) & Dropout Register</h2>
          <p className="text-xs text-rose-100">
            Generate official CBSE Transfer Certificates with PEN No, Sl. No, DOB in words & track student dropouts.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExportCsv}
            className="px-3 py-2 bg-white/15 hover:bg-white/25 text-white border border-white/25 rounded-lg text-xs font-semibold flex items-center space-x-1.5"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export .CSV</span>
          </button>

          <button
            type="button"
            onClick={() => openCreateModal('DROPOUT')}
            className="px-3.5 py-2 bg-amber-400 hover:bg-amber-300 text-slate-950 rounded-lg text-xs font-bold shadow-sm flex items-center space-x-1.5"
          >
            <UserMinus className="w-4 h-4" />
            <span>Record Dropout</span>
          </button>

          <button
            type="button"
            onClick={() => openCreateModal('TC_ISSUED')}
            className="px-4 py-2 bg-white text-rose-700 hover:bg-rose-50 rounded-lg text-xs font-bold shadow-sm flex items-center space-x-1.5"
          >
            <Plus className="w-4 h-4" />
            <span>Issue Transfer Certificate</span>
          </button>
        </div>
      </div>

      {/* Color-Coded Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 print:hidden">
        <div className="bg-white rounded-xl border border-slate-200 border-t-4 border-t-indigo-500 p-4 shadow-2xs">
          <div className="text-[11px] font-bold uppercase text-indigo-600">Total TC / Dropout Entries</div>
          <div className="text-2xl font-black text-slate-900 mt-1">{schoolTransferCertificates.length}</div>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 border-t-4 border-t-emerald-500 p-4 shadow-2xs">
          <div className="text-[11px] font-bold uppercase text-emerald-600">Transfer Certificates Issued</div>
          <div className="text-2xl font-black text-emerald-700 mt-1">{tcIssuedCount}</div>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 border-t-4 border-t-rose-500 p-4 shadow-2xs">
          <div className="text-[11px] font-bold uppercase text-rose-600">Dropout Entries</div>
          <div className="text-2xl font-black text-rose-700 mt-1">{dropoutCount}</div>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 border-t-4 border-t-amber-500 p-4 shadow-2xs">
          <div className="text-[11px] font-bold uppercase text-amber-700">Inactive / Left Students</div>
          <div className="text-2xl font-black text-amber-800 mt-1">{inactiveStudentsCount}</div>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 flex flex-wrap items-center gap-3 text-xs shadow-2xs print:hidden">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Search Pupil Name, Sl. No., Admission No., or PEN..."
            className="w-full pl-9 pr-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:border-indigo-500"
          />
        </div>

        <select
          value={filterType}
          onChange={e => setFilterType(e.target.value as 'ALL' | 'TC_ISSUED' | 'DROPOUT')}
          className="px-3 py-2 border border-slate-300 rounded-lg bg-white font-semibold"
        >
          <option value="ALL">All Records</option>
          <option value="TC_ISSUED">TC Issued Only</option>
          <option value="DROPOUT">Dropouts Only</option>
        </select>

        <select
          value={filterClass}
          onChange={e => setFilterClass(e.target.value)}
          className="px-3 py-2 border border-slate-300 rounded-lg bg-white font-semibold"
        >
          <option value="">All Classes</option>
          {schoolClasses.map(c => (
            <option key={c.id} value={c.name}>
              {c.name}
            </option>
          ))}
        </select>
      </div>

      {/* Records Table */}
      <div className="bg-white rounded-xl border border-slate-200 border-t-4 border-t-rose-500 shadow-sm overflow-hidden print:hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold uppercase text-[10px] tracking-wider">
                <th className="py-3 px-4">Sl. No.</th>
                <th className="py-3 px-4">Type</th>
                <th className="py-3 px-4">Pupil Name & Adm No</th>
                <th className="py-3 px-4">PEN No</th>
                <th className="py-3 px-4">Last Class</th>
                <th className="py-3 px-4">Date of Issue</th>
                <th className="py-3 px-4">Reason for Leaving</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredRecords.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-slate-400">
                    <FileCheck2 className="w-10 h-10 text-slate-300 mx-auto mb-2" />
                    No TC or Dropout records found. Click <strong>Issue Transfer Certificate</strong> or <strong>Record Dropout</strong> above.
                  </td>
                </tr>
              ) : (
                filteredRecords.map(tc => {
                  const linkedStudent = schoolStudents.find(s => s.id === tc.studentId);
                  const clsName = linkedStudent?.className || tc.lastClassFigures;
                  const clsColor = getClassColor(clsName);

                  return (
                    <tr key={tc.id} className="hover:bg-rose-50/30 transition-colors">
                      <td className="py-3 px-4 font-mono font-bold text-indigo-900">
                        {tc.serialNo || '—'}
                      </td>
                      <td className="py-3 px-4">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                            tc.recordType === 'DROPOUT'
                              ? 'bg-rose-50 text-rose-700 border-rose-200'
                              : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                          }`}
                        >
                          {tc.recordType === 'DROPOUT' ? 'DROPOUT' : 'TC ISSUED'}
                        </span>
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-bold text-slate-900 uppercase">{tc.pupilName}</div>
                        <div className="text-[11px] font-mono text-slate-500">
                          Adm: {tc.admissionNo || '—'} • Father: {tc.fatherGuardianName || '—'}
                        </div>
                      </td>
                      <td className="py-3 px-4 font-mono text-slate-800 font-semibold">
                        {tc.penNo || '—'}
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex items-center space-x-1">
                          <span className={`px-2 py-0.5 rounded text-[11px] font-bold border ${clsColor.bg} ${clsColor.text} ${clsColor.border}`}>
                            {tc.lastClassFigures || '—'}
                          </span>
                          {linkedStudent?.section && (
                            <span className={`px-2 py-0.5 rounded text-[11px] font-bold border ${getSectionBadgeColor(linkedStudent.section)}`}>
                              {linkedStudent.section}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="py-3 px-4 font-mono font-semibold text-slate-700">
                        {tc.dateOfIssue || '—'}
                      </td>
                      <td className="py-3 px-4 max-w-[200px] truncate font-medium text-slate-700">
                        {tc.reasonForLeaving || '—'}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="flex items-center justify-end space-x-1.5">
                          <button
                            type="button"
                            onClick={() => setPreviewTc(tc)}
                            className="px-2.5 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-[11px] font-bold flex items-center space-x-1"
                          >
                            <FileText className="w-3.5 h-3.5" />
                            <span>View / Print TC</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => openEditModal(tc)}
                            className="p-1.5 text-slate-600 hover:bg-slate-100 rounded-lg border border-slate-200"
                            title="Edit TC Details"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => deleteTransferCertificate(tc.id)}
                            className="p-1.5 text-rose-600 hover:bg-rose-50 rounded-lg border border-rose-200"
                            title="Delete Record"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* ADD / EDIT TC & DROPOUT MODAL FORM */}
      {showFormModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 print:hidden">
          <div className="bg-white rounded-2xl shadow-2xl max-w-4xl w-full max-h-[92vh] overflow-y-auto border border-slate-200">
            <div className="p-5 bg-gradient-to-r from-indigo-900 to-purple-800 text-white flex items-center justify-between sticky top-0 z-10">
              <div>
                <h3 className="font-bold text-base">
                  {editingTcId
                    ? 'Edit Transfer Certificate / Dropout Details'
                    : form.recordType === 'DROPOUT'
                    ? 'Record Student Dropout & Optional TC'
                    : 'Issue Official Transfer Certificate (TC)'}
                </h3>
                <p className="text-xs text-indigo-200">
                  Select a student to auto-fill all records, then edit any TC field before saving.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowFormModal(false)}
                className="p-1.5 hover:bg-white/15 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-6 space-y-5 text-xs">
              {/* Record Type + Select Student */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 bg-indigo-50 p-4 rounded-xl border border-indigo-200">
                <div>
                  <label className="block font-bold text-indigo-950 mb-1">Record Type *</label>
                  <select
                    value={form.recordType}
                    onChange={e => setForm({ ...form, recordType: e.target.value as 'TC_ISSUED' | 'DROPOUT' })}
                    className="w-full p-2.5 border border-indigo-300 rounded-lg bg-white font-bold"
                  >
                    <option value="TC_ISSUED">Transfer Certificate (TC Issued)</option>
                    <option value="DROPOUT">Dropout / Left School</option>
                  </select>
                </div>

                <div className="sm:col-span-2">
                  <label className="block font-bold text-indigo-950 mb-1">Select Student (Auto-fills Details)</label>
                  <select
                    value={selectedStudentId}
                    onChange={e => handleSelectStudentChange(e.target.value)}
                    className="w-full p-2.5 border border-indigo-300 rounded-lg bg-white font-semibold"
                  >
                    <option value="">-- Choose a student or type manually below --</option>
                    {schoolStudents.map(st => (
                      <option key={st.id} value={st.id}>
                        {st.name} ({st.className} {st.section}) — Adm: {st.admissionNo || 'N/A'} [{st.status}]
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Header Reference Numbers */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Sl. No. (TC Serial Number) *</label>
                  <input
                    type="text"
                    required
                    value={form.serialNo}
                    onChange={e => setForm({ ...form, serialNo: e.target.value })}
                    placeholder="e.g. 815"
                    className="w-full p-2.5 border border-slate-300 rounded-lg font-mono font-bold"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Permanent Education Number (PEN)</label>
                  <input
                    type="text"
                    value={form.penNo}
                    onChange={e => setForm({ ...form, penNo: e.target.value })}
                    placeholder="e.g. 23364800669"
                    className="w-full p-2.5 border border-slate-300 rounded-lg font-mono font-bold"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Admission No.</label>
                  <input
                    type="text"
                    value={form.admissionNo}
                    onChange={e => setForm({ ...form, admissionNo: e.target.value })}
                    placeholder="e.g. 210302"
                    className="w-full p-2.5 border border-slate-300 rounded-lg font-mono font-bold"
                  />
                </div>
              </div>

              {/* Core Pupil Info */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">1. Name of Pupil *</label>
                  <input
                    type="text"
                    required
                    value={form.pupilName}
                    onChange={e => setForm({ ...form, pupilName: e.target.value })}
                    className="w-full p-2.5 border border-slate-300 rounded-lg uppercase font-semibold"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">2. Father&apos;s / Guardian&apos;s Name</label>
                  <input
                    type="text"
                    value={form.fatherGuardianName}
                    onChange={e => setForm({ ...form, fatherGuardianName: e.target.value })}
                    className="w-full p-2.5 border border-slate-300 rounded-lg uppercase font-semibold"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">3. Mother Name</label>
                  <input
                    type="text"
                    value={form.motherName}
                    onChange={e => setForm({ ...form, motherName: e.target.value })}
                    className="w-full p-2.5 border border-slate-300 rounded-lg uppercase font-semibold"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">4. Nationality</label>
                  <input
                    type="text"
                    value={form.nationality}
                    onChange={e => setForm({ ...form, nationality: e.target.value })}
                    className="w-full p-2.5 border border-slate-300 rounded-lg uppercase font-semibold"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">5. SC / ST Category Status</label>
                  <input
                    type="text"
                    value={form.scStCategory}
                    onChange={e => setForm({ ...form, scStCategory: e.target.value })}
                    placeholder="e.g. NO (OBC.) / YES (SC)"
                    className="w-full p-2.5 border border-slate-300 rounded-lg uppercase font-semibold"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">6. Date of First Admission with Class</label>
                  <input
                    type="text"
                    value={form.firstAdmissionDateWithClass}
                    onChange={e => setForm({ ...form, firstAdmissionDateWithClass: e.target.value })}
                    placeholder="e.g. 06/05/2021   8TH"
                    className="w-full p-2.5 border border-slate-300 rounded-lg uppercase font-semibold"
                  />
                </div>
              </div>

              {/* DOB Figures + Words */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">7a. Date of Birth (In figures)</label>
                  <input
                    type="text"
                    value={form.dobFigures}
                    onChange={e => {
                      const val = e.target.value;
                      const autoWords = dobToWords(val);
                      setForm(prev => ({
                        ...prev,
                        dobFigures: val,
                        dobWords: autoWords || prev.dobWords
                      }));
                    }}
                    placeholder="DD/MM/YYYY"
                    className="w-full p-2.5 border border-slate-300 rounded-lg font-mono font-semibold"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block font-bold text-slate-700 mb-1">7b. Date of Birth (In words)</label>
                  <input
                    type="text"
                    value={form.dobWords}
                    onChange={e => setForm({ ...form, dobWords: e.target.value })}
                    placeholder="e.g. 24TH JANUARY TWO THOUSAND TEN"
                    className="w-full p-2.5 border border-slate-300 rounded-lg uppercase font-semibold"
                  />
                </div>
              </div>

              {/* Last Class Figures + Words */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">8a. Class Last Studied (In figures)</label>
                  <input
                    type="text"
                    value={form.lastClassFigures}
                    onChange={e => setForm({ ...form, lastClassFigures: e.target.value })}
                    placeholder="e.g. 12TH (2025-26)"
                    className="w-full p-2.5 border border-slate-300 rounded-lg uppercase font-semibold"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">8b. Class Last Studied (In words)</label>
                  <input
                    type="text"
                    value={form.lastClassWords}
                    onChange={e => setForm({ ...form, lastClassWords: e.target.value })}
                    placeholder="e.g. TWELFTH"
                    className="w-full p-2.5 border border-slate-300 rounded-lg uppercase font-semibold"
                  />
                </div>
              </div>

              {/* Exam & Subjects */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="sm:col-span-2">
                  <label className="block font-bold text-slate-700 mb-1">9. School/Board Annual Exam Last Taken with Result</label>
                  <input
                    type="text"
                    value={form.lastExamWithResult}
                    onChange={e => setForm({ ...form, lastExamWithResult: e.target.value })}
                    className="w-full p-2.5 border border-slate-300 rounded-lg uppercase font-semibold"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">10. Whether Failed (Once/Twice)</label>
                  <input
                    type="text"
                    value={form.whetherFailed}
                    onChange={e => setForm({ ...form, whetherFailed: e.target.value })}
                    placeholder="NO"
                    className="w-full p-2.5 border border-slate-300 rounded-lg uppercase font-semibold"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">11. Subjects Studied</label>
                <textarea
                  rows={2}
                  value={form.subjectsStudied}
                  onChange={e => setForm({ ...form, subjectsStudied: e.target.value })}
                  placeholder="1- ENGLISH , 2- HINDI , 3- MATHEMATICS , 4- SCIENCE , 5- SOCIAL SCIENCE"
                  className="w-full p-2.5 border border-slate-300 rounded-lg uppercase font-semibold"
                />
              </div>

              {/* Promotion, NCC, Conduct */}
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">12. Qualified for Promotion?</label>
                  <input
                    type="text"
                    value={form.qualifiedForPromotion}
                    onChange={e => setForm({ ...form, qualifiedForPromotion: e.target.value })}
                    placeholder="YES / NO"
                    className="w-full p-2.5 border border-slate-300 rounded-lg uppercase font-semibold"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block font-bold text-slate-700 mb-1">13. If so, in which Class</label>
                  <input
                    type="text"
                    value={form.promotionToClass}
                    onChange={e => setForm({ ...form, promotionToClass: e.target.value })}
                    placeholder='"HIGHER STUDIES" / (UG) / COLLEGE'
                    className="w-full p-2.5 border border-slate-300 rounded-lg uppercase font-semibold"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">14. NCC / Scout / Girl Guide</label>
                  <input
                    type="text"
                    value={form.nccScoutGuide}
                    onChange={e => setForm({ ...form, nccScoutGuide: e.target.value })}
                    placeholder="NO"
                    className="w-full p-2.5 border border-slate-300 rounded-lg uppercase font-semibold"
                  />
                </div>
              </div>

              {/* Conduct, Reasons, Dates, Remarks */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">15. General Conduct</label>
                  <input
                    type="text"
                    value={form.generalConduct}
                    onChange={e => setForm({ ...form, generalConduct: e.target.value })}
                    placeholder="GOOD"
                    className="w-full p-2.5 border border-slate-300 rounded-lg uppercase font-semibold"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block font-bold text-slate-700 mb-1">16. Reasons for Leaving the School *</label>
                  <input
                    type="text"
                    value={form.reasonForLeaving}
                    onChange={e => setForm({ ...form, reasonForLeaving: e.target.value })}
                    placeholder='e.g. "PASSED CLASS 10" or PARENTS TRANSFER'
                    className="w-full p-2.5 border border-slate-300 rounded-lg uppercase font-semibold"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">17. Date of Application</label>
                  <input
                    type="text"
                    value={form.dateOfApplication}
                    onChange={e => setForm({ ...form, dateOfApplication: e.target.value })}
                    placeholder="DD/MM/YYYY"
                    className="w-full p-2.5 border border-slate-300 rounded-lg font-mono font-semibold"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">18. Date of Issue of Certificate</label>
                  <input
                    type="text"
                    value={form.dateOfIssue}
                    onChange={e => setForm({ ...form, dateOfIssue: e.target.value })}
                    placeholder="DD/MM/YYYY"
                    className="w-full p-2.5 border border-slate-300 rounded-lg font-mono font-semibold"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Checked By (Clerk)</label>
                  <input
                    type="text"
                    value={form.checkedBy || ''}
                    onChange={e => setForm({ ...form, checkedBy: e.target.value })}
                    placeholder="Clerk"
                    className="w-full p-2.5 border border-slate-300 rounded-lg font-semibold"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">19. Any Other Remarks</label>
                <input
                  type="text"
                  value={form.remarks}
                  onChange={e => setForm({ ...form, remarks: e.target.value })}
                  placeholder="BEST WISHES FOR UPCOMING FUTURE"
                  className="w-full p-2.5 border border-slate-300 rounded-lg uppercase font-semibold"
                />
              </div>

              {!editingTcId && selectedStudentId && (
                <label className="flex items-center space-x-2 bg-rose-50 border border-rose-200 p-3 rounded-xl cursor-pointer">
                  <input
                    type="checkbox"
                    checked={markStudentInactive}
                    onChange={e => setMarkStudentInactive(e.target.checked)}
                    className="w-4 h-4 accent-rose-600"
                  />
                  <span className="font-bold text-rose-900">
                    Also mark student status as &quot;Inactive&quot; & save TC Serial No. in the Students Directory
                  </span>
                </label>
              )}

              <div className="pt-3 border-t border-slate-200 flex items-center justify-end space-x-3">
                <button
                  type="button"
                  onClick={() => setShowFormModal(false)}
                  className="px-4 py-2 border border-slate-300 rounded-lg font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg font-bold shadow-sm flex items-center space-x-2"
                >
                  <Save className="w-4 h-4" />
                  <span>{editingTcId ? 'Update & Auto-Save' : 'Save & View Transfer Certificate'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* OFFICIAL TRANSFER CERTIFICATE MODAL & HIGH-CLARITY PRINT VIEW         */}
      {/* ===================================================================== */}
      {previewTc && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 print:static print:bg-white print:p-0 print:block">
          <div className="bg-white rounded-2xl shadow-2xl max-w-4xl w-full max-h-[95vh] overflow-y-auto border border-slate-200 p-5 sm:p-8 print:shadow-none print:border-0 print:max-w-none print:max-h-none print:overflow-visible print:rounded-none print:p-0">
            {/* Top Action Bar (hidden on print) */}
            <div className="flex flex-wrap items-center justify-between gap-2 pb-4 mb-4 border-b border-slate-200 print:hidden">
              <div className="flex items-center space-x-2">
                <span className="text-xs font-bold text-slate-700">
                  Previewing Transfer Certificate — Sl. No. {previewTc.serialNo || '—'}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    const current = previewTc;
                    setPreviewTc(null);
                    openEditModal(current);
                  }}
                  className="px-3 py-1.5 bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-300 rounded-lg text-xs font-bold flex items-center space-x-1"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  <span>Edit TC Fields</span>
                </button>
              </div>

              <div className="flex items-center space-x-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-bold flex items-center space-x-1.5"
                >
                  <Printer className="w-4 h-4" />
                  <span>Print / Save 4K PDF</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewTc(null)}
                  className="p-2 text-slate-500 hover:bg-slate-100 rounded-lg"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* UNIFIED ERP TRANSFER CERTIFICATE DESIGN */}
            <div className="a4-print-sheet border-2 border-indigo-950 rounded-xl p-6 space-y-4 print:space-y-2.5">
              {/* School Header (Matches Our Modern ERP Certificate Header) */}
              <div className="flex items-center justify-between gap-4 border-b-2 border-indigo-950 pb-3">
                <div className="flex items-center space-x-4 min-w-0">
                  {activeSchool?.logoUrl ? (
                    <img
                      src={activeSchool.logoUrl}
                      alt={activeSchool.name}
                      className="w-16 h-16 print:w-[70px] print:h-[70px] rounded-lg object-cover border-2 border-indigo-900 shrink-0"
                    />
                  ) : (
                    <div className="w-16 h-16 print:w-[70px] print:h-[70px] rounded-lg bg-indigo-950 text-white font-black flex items-center justify-center text-xl shrink-0">
                      {activeSchool?.shortCode || 'SCH'}
                    </div>
                  )}
                  <div className="space-y-0.5 min-w-0">
                    <h2 className="text-2xl print:text-[24px] font-black text-indigo-950 uppercase tracking-tight leading-tight">
                      {activeSchool?.name}
                    </h2>
                    <div className="text-xs sm:text-sm print:text-[13px] font-black text-indigo-900 uppercase tracking-wider">
                      AFFILIATED TO CBSE BOARD
                    </div>
                    {(activeSchool?.affiliationNo || activeSchool?.schoolCode) && (
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-0.5 text-xs sm:text-sm print:text-[13px] font-black text-slate-950">
                        {activeSchool?.affiliationNo && <span>Aff. No.: {activeSchool.affiliationNo}</span>}
                        {activeSchool?.schoolCode && <span>School Code: {activeSchool.schoolCode}</span>}
                      </div>
                    )}
                    <p className="text-xs sm:text-sm print:text-[13px] font-black text-slate-950">
                      {activeSchool?.address} • Contact: {activeSchool?.phone}
                      {activeSchool?.phone2 ? `, ${activeSchool.phone2}` : ''}
                    </p>
                    {(activeSchool?.email || activeSchool?.website) && (
                      <p className="text-xs print:text-[12.5px] font-black text-indigo-900">
                        {activeSchool?.email ? `E-mail: ${activeSchool.email}` : ''}
                        {activeSchool?.email && activeSchool?.website ? ' • ' : ''}
                        {activeSchool?.website ? `Website: ${activeSchool.website}` : ''}
                      </p>
                    )}
                  </div>
                </div>

                <div className="text-right shrink-0">
                  <div className="px-4 py-2 rounded-lg bg-indigo-950 text-white text-xs sm:text-sm print:text-[13.5px] font-black uppercase tracking-wider">
                    Transfer Certificate
                  </div>
                </div>
              </div>

              {/* TC Reference Strip: Sl. No., PEN, Admission No */}
              <div className="grid grid-cols-1 sm:grid-cols-3 print:grid-cols-3 gap-3 bg-indigo-50 print:bg-white p-3 print:py-2 print:px-3 rounded-xl border-2 border-indigo-400 print:border-black text-xs sm:text-sm print:text-[13.5px]">
                <div>
                  <span className="text-[11px] font-black text-indigo-900 print:text-black uppercase block">Sl. No.</span>
                  <span className="font-mono font-black text-slate-950 print:text-black text-sm print:text-[15px]">{previewTc.serialNo || '—'}</span>
                </div>
                <div>
                  <span className="text-[11px] font-black text-indigo-900 print:text-black uppercase block">Permanent Education Number (PEN)</span>
                  <span className="font-mono font-black text-slate-950 print:text-black text-sm print:text-[15px]">{previewTc.penNo || '—'}</span>
                </div>
                <div>
                  <span className="text-[11px] font-black text-indigo-900 print:text-black uppercase block">Admission No.</span>
                  <span className="font-mono font-black text-slate-950 print:text-black text-sm print:text-[15px]">{previewTc.admissionNo || '—'}</span>
                </div>
              </div>

              {/* Complete 19-Field CBSE Transfer Certificate Table */}
              <table className="w-full text-left text-xs sm:text-sm print:text-[13px] print:leading-snug border-2 border-slate-800 print:border-black">
                <tbody className="divide-y divide-slate-500 print:divide-black">
                  {[
                    { no: '1', label: 'Name of Pupil', val: previewTc.pupilName },
                    { no: '2', label: "Father's / Guardian's Name", val: previewTc.fatherGuardianName },
                    { no: '3', label: 'Mother Name', val: previewTc.motherName },
                    { no: '4', label: 'Nationality', val: previewTc.nationality },
                    {
                      no: '5',
                      label: 'Whether the candidate belongs to Schedule Caste or Schedule Tribe',
                      val: previewTc.scStCategory
                    },
                    {
                      no: '6',
                      label: 'Date of first admission in the School with Class',
                      val: previewTc.firstAdmissionDateWithClass
                    },
                    {
                      no: '7',
                      label: 'Date of Birth according to Admission Register (In figures & In words)',
                      val: [previewTc.dobFigures, previewTc.dobWords].filter(Boolean).join('   •   ')
                    },
                    {
                      no: '8',
                      label: 'Class in which the pupil last studied (In figures / In words)',
                      val: [previewTc.lastClassFigures, previewTc.lastClassWords ? `(${previewTc.lastClassWords})` : '']
                        .filter(Boolean)
                        .join('  ')
                    },
                    {
                      no: '9',
                      label: 'School / Board Annual examination last taken with Result',
                      val: previewTc.lastExamWithResult
                    },
                    {
                      no: '10',
                      label: 'Whether failed, if so once/twice in the same Class',
                      val: previewTc.whetherFailed
                    },
                    { no: '11', label: 'Subjects Studied', val: previewTc.subjectsStudied },
                    {
                      no: '12',
                      label: 'Whether qualified for promotion to higher Class',
                      val: previewTc.qualifiedForPromotion
                    },
                    { no: '13', label: 'If so, in which Class', val: previewTc.promotionToClass },
                    {
                      no: '14',
                      label: 'Whether NCC Cadet / Boy Scout / Girl Guide (details may be given)',
                      val: previewTc.nccScoutGuide
                    },
                    { no: '15', label: 'General Conduct', val: previewTc.generalConduct },
                    { no: '16', label: 'Reasons for leaving the school', val: previewTc.reasonForLeaving },
                    { no: '17', label: 'Date of application for Certificate', val: previewTc.dateOfApplication },
                    { no: '18', label: 'Date of issue of Certificate', val: previewTc.dateOfIssue },
                    { no: '19', label: 'Any other Remarks', val: previewTc.remarks }
                  ].map((row, i) => (
                    <tr key={row.no} className={i % 2 === 0 ? 'bg-white' : 'bg-slate-50/70 print:bg-white'}>
                      <td className="py-2 px-3 print:py-1.5 print:px-2 w-10 text-center font-black text-indigo-950 print:text-black border-r border-slate-500 print:border-black">
                        {row.no}.
                      </td>
                      <td className="py-2 px-3 print:py-1.5 print:px-2.5 w-[47%] font-black text-slate-950 print:text-black border-r border-slate-500 print:border-black">
                        {row.label}
                      </td>
                      <td className="py-2 px-3 print:py-1.5 print:px-2.5 font-black text-slate-950 print:text-black uppercase">
                        {row.val || '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              {/* Signatures Footer */}
              <div className="pt-10 print:pt-8 pb-1 grid grid-cols-2 gap-10 text-center text-xs sm:text-sm print:text-[13.5px] text-slate-950 print:text-black">
                <div>
                  <div className="border-t-2 border-slate-900 print:border-black pt-1.5 w-52 mx-auto font-black uppercase">
                    Checked by ({previewTc.checkedBy || 'Clerk'})
                  </div>
                </div>
                <div>
                  <div className="border-t-2 border-slate-900 print:border-black pt-1.5 w-52 mx-auto font-black uppercase">
                    Principal (Sign. & Seal)
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
