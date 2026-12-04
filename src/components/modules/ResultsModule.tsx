'use client';

import React, { useState, useRef } from 'react';
import { useErp } from '@/context/ErpContext';
import { ExamCode, ExamMarkBreakdown, Student, SubjectConfig } from '@/types/erp';
import {
  Award,
  Plus,
  Search,
  Download,
  Upload,
  FileText,
  Printer,
  Edit2,
  Trash2,
  X,
  Settings2,
  FileSpreadsheet,
  CheckCircle,
  AlertCircle,
  User,
  BookOpen,
  Sparkles,
  MessageSquare
} from 'lucide-react';
import { getClassColor, getSectionBadgeColor } from '@/lib/colors';

const EXAMS: { code: ExamCode; label: string; short: string; defaultMax: number; badge: string }[] = [
  { code: 'PA1', label: 'PA1 Exam', short: 'PA1', defaultMax: 20, badge: 'bg-sky-100 text-sky-800 border-sky-200' },
  { code: 'HALF_YEARLY', label: 'Half Yearly Exam', short: 'Half Yearly', defaultMax: 100, badge: 'bg-purple-100 text-purple-800 border-purple-200' },
  { code: 'PA3', label: 'PA3 Exam', short: 'PA3', defaultMax: 20, badge: 'bg-amber-100 text-amber-800 border-amber-200' },
  { code: 'ANNUAL', label: 'Annual Examination', short: 'Annual', defaultMax: 100, badge: 'bg-emerald-100 text-emerald-800 border-emerald-200' }
];

// Grade scale matching reference report card (Classes up to 10)
function calculateGrade(pct: number): { letter: string; color: string } {
  if (pct >= 91) return { letter: 'A1', color: 'bg-emerald-100 text-emerald-800 border-emerald-200' };
  if (pct >= 81) return { letter: 'A2', color: 'bg-teal-100 text-teal-800 border-teal-200' };
  if (pct >= 71) return { letter: 'B1', color: 'bg-sky-100 text-sky-800 border-sky-200' };
  if (pct >= 61) return { letter: 'B2', color: 'bg-indigo-100 text-indigo-800 border-indigo-200' };
  if (pct >= 51) return { letter: 'C1', color: 'bg-amber-100 text-amber-800 border-amber-200' };
  if (pct >= 41) return { letter: 'C2', color: 'bg-orange-100 text-orange-800 border-orange-200' };
  if (pct >= 33) return { letter: 'D', color: 'bg-yellow-100 text-yellow-800 border-yellow-200' };
  return { letter: 'E', color: 'bg-rose-100 text-rose-800 border-rose-200' };
}

export function ResultsModule() {
  const {
    activeSchool,
    schoolClasses,
    schoolSubjects,
    schoolStudents,
    schoolExamResults,
    schoolAttendance,
    addSubject,
    updateSubject,
    deleteSubject,
    addDefaultSubjectsBatch,
    saveStudentExamResult,
    bulkImportExamResults,
    updateStudent,
    showToast
  } = useErp();

  const [activeTab, setActiveTab] = useState<'marks' | 'subjects' | 'transcripts'>('marks');
  const [selectedExam, setSelectedExam] = useState<ExamCode>('HALF_YEARLY');
  const [searchQuery, setSearchQuery] = useState('');
  const [filterClass, setFilterClass] = useState('All');
  const [filterSection, setFilterSection] = useState('All');

  // Marks Entry Modal State
  const [marksModalStudent, setMarksModalStudent] = useState<Student | null>(null);
  const [marksForm, setMarksForm] = useState<Record<string, number>>({});
  const [breakdownForm, setBreakdownForm] = useState<Record<string, ExamMarkBreakdown>>({});
  const [totalOverrideForm, setTotalOverrideForm] = useState<Record<string, number>>({});
  const [marksArtCraft, setMarksArtCraft] = useState('B1');
  const [marksRank, setMarksRank] = useState('');
  const [marksRemarks, setMarksRemarks] = useState('');

  // Report Card / Transcript Modal State
  const [transcriptStudent, setTranscriptStudent] = useState<Student | null>(null);
  const [transcriptMode, setTranscriptMode] = useState<'COMBINED' | ExamCode>('HALF_YEARLY');
  const [transcriptRemarkEdit, setTranscriptRemarkEdit] = useState('');
  const [transcriptArtCraftEdit, setTranscriptArtCraftEdit] = useState('');
  const [transcriptRankEdit, setTranscriptRankEdit] = useState('');
  const [transcriptAttPresent, setTranscriptAttPresent] = useState('');
  const [transcriptAttTotal, setTranscriptAttTotal] = useState('');

  // Subject Form State
  const [editingSubject, setEditingSubject] = useState<SubjectConfig | null>(null);
  const [subjectForm, setSubjectForm] = useState({
    name: '',
    className: 'ALL',
    PA1: 20,
    HALF_YEARLY: 100,
    PA3: 20,
    ANNUAL: 100,
    remarks: ''
  });

  // CSV Import State
  const [showImportModal, setShowImportModal] = useState(false);
  const [importExam, setImportExam] = useState<ExamCode>('HALF_YEARLY');
  const csvInputRef = useRef<HTMLInputElement>(null);
  const [importFileName, setImportFileName] = useState('');
  const [importError, setImportError] = useState<string | null>(null);
  const [parsedImport, setParsedImport] = useState<{
    student: Student | null;
    rawName: string;
    marks: Record<string, number>;
    components?: Record<string, ExamMarkBreakdown>;
    artCraftGrade?: string;
    rank?: string;
    remarks: string;
  }[]>([]);

  const filterClassObj = schoolClasses.find(c => c.name === filterClass);
  const filterSections = filterClassObj?.sections || [];

  const getSubjectsForClass = (className: string): SubjectConfig[] => {
    const classSpecific = schoolSubjects.filter(
      s => s.className.toLowerCase() === (className || '').toLowerCase()
    );
    const allClassSubs = schoolSubjects.filter(s => s.className === 'ALL');
    const seen = new Set<string>();
    const combined: SubjectConfig[] = [];
    [...classSpecific, ...allClassSubs].forEach(sub => {
      const key = sub.name.toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        combined.push(sub);
      }
    });
    return combined;
  };

  const visibleSubjects =
    filterClass !== 'All'
      ? getSubjectsForClass(filterClass)
      : schoolSubjects.reduce<SubjectConfig[]>((acc, s) => {
          if (!acc.some(x => x.name.toLowerCase() === s.name.toLowerCase())) acc.push(s);
          return acc;
        }, []);

  const filteredStudents = schoolStudents.filter(s => {
    const matchClass = filterClass === 'All' || s.className === filterClass;
    const matchSec = filterSection === 'All' || s.section === filterSection;
    const q = searchQuery.toLowerCase().trim();
    const matchSearch =
      !q ||
      s.name.toLowerCase().includes(q) ||
      s.admissionNo.toLowerCase().includes(q) ||
      s.className.toLowerCase().includes(q);
    return matchClass && matchSec && matchSearch;
  });

  const getExamResult = (studentId: string, examCode: ExamCode) =>
    schoolExamResults.find(r => r.studentId === studentId && r.examCode === examCode);

  const computeExamTotals = (student: Student, examCode: ExamCode) => {
    const subs = getSubjectsForClass(student.className);
    const res = getExamResult(student.id, examCode);
    let obtained = 0;
    let total = 0;

    subs.forEach(sub => {
      const maxM = res?.totalMarksBySubject?.[sub.name] ?? sub.maxMarksByExam?.[examCode] ?? 100;
      const obtM = res?.marksBySubject?.[sub.name];
      if (obtM !== undefined && !isNaN(obtM)) {
        obtained += Number(obtM);
      }
      total += Number(maxM);
    });

    if (res?.marksBySubject) {
      Object.entries(res.marksBySubject).forEach(([subName, val]) => {
        if (!subs.some(s => s.name.toLowerCase() === subName.toLowerCase())) {
          obtained += Number(val || 0);
          total += Number(res.totalMarksBySubject?.[subName] ?? 100);
        }
      });
    }

    const percentage = total > 0 ? Math.round((obtained / total) * 1000) / 1000 * 100 : 0;
    const cleanPct = total > 0 ? Number(((obtained / total) * 100).toFixed(3)) : 0;
    const grade = calculateGrade(cleanPct);
    return { obtained, total, percentage: cleanPct || percentage, grade, hasMarks: !!res, remarks: res?.remarks || '' };
  };

  const computeCombinedTotals = (student: Student) => {
    let grandObtained = 0;
    let grandTotal = 0;
    EXAMS.forEach(ex => {
      const t = computeExamTotals(student, ex.code);
      grandObtained += t.obtained;
      grandTotal += t.total;
    });
    const percentage = grandTotal > 0 ? Number(((grandObtained / grandTotal) * 100).toFixed(2)) : 0;
    const grade = calculateGrade(percentage);
    return { grandObtained, grandTotal, percentage, grade };
  };

  // Auto-calculate Rank within same Class for an exam
  const getStudentRank = (student: Student, examCode: ExamCode): string => {
    const res = getExamResult(student.id, examCode);
    if (res?.rank && res.rank.trim() !== '') return res.rank.trim();

    const classmates = schoolStudents.filter(
      s => s.className === student.className
    );
    const scores = classmates
      .map(c => ({ id: c.id, total: computeExamTotals(c, examCode).obtained, hasMarks: computeExamTotals(c, examCode).hasMarks }))
      .filter(x => x.hasMarks)
      .sort((a, b) => b.total - a.total);

    const idx = scores.findIndex(x => x.id === student.id);
    return idx >= 0 ? String(idx + 1) : '—';
  };

  // Attendance helpers (supports both auto-counted and 2-box Present / Total like 47 | 121)
  const getStudentAttendanceParts = (student: Student): { present: string; total: string } => {
    if (student.attendancePresent || student.attendanceTotal) {
      return {
        present: student.attendancePresent || '—',
        total: student.attendanceTotal || '—'
      };
    }
    if (student.totalAttendance && student.totalAttendance.includes('/')) {
      const [p, t] = student.totalAttendance.split('/').map(x => x.replace(/[^0-9]/g, '').trim());
      return { present: p || '—', total: t || '—' };
    }
    const recs = schoolAttendance.filter(a => a.studentId === student.id);
    if (recs.length === 0) return { present: '—', total: '—' };
    const presentDays = recs.filter(a => a.status === 'Present' || a.status === 'Late').length;
    return { present: String(presentDays), total: String(recs.length) };
  };

  const getStudentAttendanceDisplay = (student: Student): string => {
    if (student.totalAttendance && student.totalAttendance.trim() !== '') {
      return student.totalAttendance.trim();
    }
    const parts = getStudentAttendanceParts(student);
    if (parts.present === '—') return '—';
    const p = Number(parts.present);
    const t = Number(parts.total);
    if (!isNaN(p) && !isNaN(t) && t > 0) {
      return `${p} / ${t} (${Math.round((p / t) * 100)}%)`;
    }
    return `${parts.present} / ${parts.total}`;
  };

  // Open Marks Entry Modal
  const openMarksModal = (student: Student) => {
    const subs = getSubjectsForClass(student.className);
    const existing = getExamResult(student.id, selectedExam);
    const pa1Existing = getExamResult(student.id, 'PA1');

    const initialMarks: Record<string, number> = {};
    const initialBreakdown: Record<string, ExamMarkBreakdown> = {};
    const initialTotals: Record<string, number> = {};

    subs.forEach(sub => {
      const defaultMax = selectedExam === 'HALF_YEARLY' ? 100 : (sub.maxMarksByExam?.[selectedExam] ?? 100);
      initialTotals[sub.name] = existing?.totalMarksBySubject?.[sub.name] ?? defaultMax;

      if (selectedExam === 'HALF_YEARLY') {
        const comp = existing?.componentsBySubject?.[sub.name];
        const paFromPa1 = pa1Existing?.marksBySubject?.[sub.name] ?? 0;
        const pa = comp ? comp.pa : paFromPa1;
        const ia = comp ? comp.ia : 0;
        const written = comp ? comp.written : (existing?.marksBySubject?.[sub.name] !== undefined ? Math.max(0, existing.marksBySubject[sub.name] - pa - ia) : 0);
        initialBreakdown[sub.name] = { pa, ia, written };
        initialMarks[sub.name] = pa + ia + written;
      } else {
        initialMarks[sub.name] = existing?.marksBySubject?.[sub.name] ?? 0;
      }
    });

    setMarksForm(initialMarks);
    setBreakdownForm(initialBreakdown);
    setTotalOverrideForm(initialTotals);
    setMarksArtCraft(existing?.artCraftGrade || 'B1');
    setMarksRank(existing?.rank || '');
    setMarksRemarks(existing?.remarks || '');
    setMarksModalStudent(student);
  };

  const handleBreakdownChange = (subName: string, field: keyof ExamMarkBreakdown, value: number) => {
    const current = breakdownForm[subName] || { pa: 0, ia: 0, written: 0 };
    const updated = { ...current, [field]: value };
    setBreakdownForm({ ...breakdownForm, [subName]: updated });
    setMarksForm({ ...marksForm, [subName]: Number(updated.pa || 0) + Number(updated.ia || 0) + Number(updated.written || 0) });
  };

  const handleSaveMarksModal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!marksModalStudent) return;
    await saveStudentExamResult(
      marksModalStudent.id,
      selectedExam,
      marksForm,
      marksRemarks.trim(),
      totalOverrideForm,
      selectedExam === 'HALF_YEARLY'
        ? {
            componentsBySubject: breakdownForm,
            artCraftGrade: marksArtCraft.trim(),
            rank: marksRank.trim()
          }
        : undefined
    );
    setMarksModalStudent(null);
  };

  // Open Transcript / Report Card Modal
  const openTranscript = (student: Student, mode: 'COMBINED' | ExamCode = 'HALF_YEARLY') => {
    const hyRes = getExamResult(student.id, 'HALF_YEARLY');
    const attParts = getStudentAttendanceParts(student);

    setTranscriptStudent(student);
    setTranscriptMode(mode);
    setTranscriptRemarkEdit(
      mode === 'HALF_YEARLY'
        ? hyRes?.remarks || student.resultRemarks || ''
        : student.resultRemarks || ''
    );
    setTranscriptArtCraftEdit(hyRes?.artCraftGrade || 'B1');
    setTranscriptRankEdit(hyRes?.rank || '');
    setTranscriptAttPresent(student.attendancePresent || (attParts.present === '—' ? '' : attParts.present));
    setTranscriptAttTotal(student.attendanceTotal || (attParts.total === '—' ? '' : attParts.total));
  };

  const handleSaveTranscriptMeta = async () => {
    if (!transcriptStudent) return;
    await updateStudent(transcriptStudent.id, {
      resultRemarks: transcriptRemarkEdit,
      attendancePresent: transcriptAttPresent.trim(),
      attendanceTotal: transcriptAttTotal.trim(),
      totalAttendance:
        transcriptAttPresent.trim() && transcriptAttTotal.trim()
          ? `${transcriptAttPresent.trim()} / ${transcriptAttTotal.trim()}`
          : transcriptStudent.totalAttendance
    });

    if (transcriptMode === 'HALF_YEARLY') {
      const hyRes = getExamResult(transcriptStudent.id, 'HALF_YEARLY');
      await saveStudentExamResult(
        transcriptStudent.id,
        'HALF_YEARLY',
        hyRes?.marksBySubject || {},
        transcriptRemarkEdit.trim(),
        hyRes?.totalMarksBySubject,
        {
          componentsBySubject: hyRes?.componentsBySubject,
          artCraftGrade: transcriptArtCraftEdit.trim() || 'B1',
          rank: transcriptRankEdit.trim()
        }
      );
    }

    setTranscriptStudent({
      ...transcriptStudent,
      resultRemarks: transcriptRemarkEdit,
      attendancePresent: transcriptAttPresent.trim(),
      attendanceTotal: transcriptAttTotal.trim()
    });
    showToast('Report Card details saved!');
  };

  // Subject Settings Handlers
  const handleSaveSubject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!subjectForm.name.trim()) {
      showToast('Please enter Subject Name.');
      return;
    }

    const payload = {
      name: subjectForm.name.trim().toUpperCase(),
      className: subjectForm.className,
      maxMarksByExam: {
        PA1: Number(subjectForm.PA1) || 20,
        HALF_YEARLY: Number(subjectForm.HALF_YEARLY) || 100,
        PA3: Number(subjectForm.PA3) || 20,
        ANNUAL: Number(subjectForm.ANNUAL) || 100
      },
      remarks: subjectForm.remarks.trim()
    };

    if (editingSubject) {
      await updateSubject(editingSubject.id, payload);
      setEditingSubject(null);
    } else {
      await addSubject(payload);
    }

    setSubjectForm({
      name: '',
      className: 'ALL',
      PA1: 20,
      HALF_YEARLY: 100,
      PA3: 20,
      ANNUAL: 100,
      remarks: ''
    });
  };

  // Standard 8 subjects matching the reference Half Yearly Report Card
  const handleLoadCommonSubjects = async () => {
    const common = ['ENGLISH', 'HINDI', 'MATH', 'SCIENCE', 'S.ST.', 'COMPUTER', 'G.K.', 'SANSKRIT'];
    await addDefaultSubjectsBatch(
      common.map(name => ({
        name,
        className: 'ALL',
        maxMarksByExam: { PA1: 20, HALF_YEARLY: 100, PA3: 20, ANNUAL: 100 },
        remarks: ''
      }))
    );
  };

  // Export Marks CSV
  const handleExportMarksCsv = () => {
    const subjNames = visibleSubjects.map(s => s.name);
    const headers = ['Student Name', 'Admission No', 'Class', 'Section', ...subjNames, 'Total Obtained', 'Max Marks', 'Percentage %', 'Grade', 'Remarks'];
    const esc = (v: string) => `"${(v || '').replace(/"/g, '""')}"`;

    const rows = filteredStudents.map(st => {
      const res = getExamResult(st.id, selectedExam);
      const totals = computeExamTotals(st, selectedExam);
      return [
        esc(st.name),
        esc(st.admissionNo),
        esc(st.className),
        esc(st.section),
        ...subjNames.map(sn => String(res?.marksBySubject?.[sn] ?? '')),
        String(totals.obtained),
        String(totals.total),
        String(totals.percentage),
        esc(totals.grade.letter),
        esc(totals.remarks)
      ].join(',');
    });

    const blob = new Blob([[headers.join(','), ...rows].join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `results_${selectedExam}_${new Date().toISOString().split('T')[0]}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showToast(`Exported ${selectedExam} marks to CSV.`);
  };

  // Download Marks Import CSV Template
  const handleDownloadMarksTemplate = () => {
    const subjNames =
      visibleSubjects.length > 0
        ? visibleSubjects.map(s => s.name)
        : ['ENGLISH', 'HINDI', 'MATH', 'SCIENCE', 'S.ST.', 'COMPUTER', 'G.K.', 'SANSKRIT'];

    if (importExam === 'HALF_YEARLY') {
      // Include PA(20), IA(10), Written(70) columns so users can import complete breakdown OR simple total
      const subCols = subjNames.flatMap(sn => [`${sn} PA`, `${sn} IA`, `${sn} Written`]);
      const headers = ['Student Name', 'Admission No', ...subCols, 'Art/Craft', 'Rank', 'Remarks'];
      const sampleRows =
        filteredStudents.length > 0
          ? filteredStudents.slice(0, 3).map(st => [
              `"${st.name}"`,
              `"${st.admissionNo}"`,
              ...subjNames.flatMap(() => ['15', '9', '52']),
              '"B1"',
              '"1"',
              '"Good progress"'
            ])
          : [['"Sample Student"', '"ADM-001"', ...subjNames.flatMap(() => ['15', '9', '52']), '"B1"', '"1"', '"Good progress"']];
      const csv = [headers.join(','), ...sampleRows.map(r => r.join(','))].join('\n');
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'half_yearly_marks_template.csv';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      showToast('Half Yearly Marks CSV template downloaded.');
      return;
    }

    const headers = ['Student Name', 'Admission No', ...subjNames, 'Remarks'];
    const sampleRows =
      filteredStudents.length > 0
        ? filteredStudents.slice(0, 5).map(st => [
            `"${st.name}"`,
            `"${st.admissionNo}"`,
            ...subjNames.map(() => '18'),
            '"Good progress"'
          ])
        : [['"Sample Student"', '"ADM-001"', ...subjNames.map(() => '18'), '"Good progress"']];

    const csv = [headers.join(','), ...sampleRows.map(r => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `marks_import_template_${importExam}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showToast('Marks CSV template downloaded.');
  };

  const parseCsvLine = (line: string): string[] => {
    const result: string[] = [];
    let current = '';
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const char = line[i];
      if (char === '"') {
        if (inQuotes && line[i + 1] === '"') {
          current += '"';
          i++;
        } else {
          inQuotes = !inQuotes;
        }
      } else if (char === ',' && !inQuotes) {
        result.push(current.trim());
        current = '';
      } else {
        current += char;
      }
    }
    result.push(current.trim());
    return result;
  };

  const handleMarksCsvChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImportFileName(file.name);
    setImportError(null);

    const reader = new FileReader();
    reader.onload = ev => {
      try {
        const text = ev.target?.result as string;
        const lines = text.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
        if (lines.length < 2) {
          setImportError('CSV file must have a header row and at least one student row.');
          return;
        }

        const headerCols = parseCsvLine(lines[0]);
        const nameIdx = headerCols.findIndex(
          h => h.toLowerCase() === 'name' || h.toLowerCase() === 'student name'
        );
        const admIdx = headerCols.findIndex(
          h => h.toLowerCase().includes('admission') || h.toLowerCase() === 'adm no'
        );
        const remIdx = headerCols.findIndex(h => h.toLowerCase().includes('remark'));
        const artIdx = headerCols.findIndex(h => h.toLowerCase().includes('art'));
        const rankIdx = headerCols.findIndex(h => h.toLowerCase() === 'rank');

        if (nameIdx === -1 && admIdx === -1) {
          setImportError('CSV must have a "Name" or "Student Name" (or "Admission No") column.');
          return;
        }

        const ignoreCols = new Set([
          'name', 'student name', 'admission no', 'adm no', 'class', 'section',
          'remarks', 'remark', 'art/craft', 'art / craft', 'rank',
          'total', 'total obtained', 'max marks', 'percentage', 'percentage %', 'grade'
        ]);

        // Detect either breakdown columns ("MATH PA", "MATH IA", "MATH Written") OR plain subject columns ("MATH")
        const subjectCols: { colIdx: number; subjectName: string; part?: 'pa' | 'ia' | 'written' }[] = [];
        headerCols.forEach((col, idx) => {
          const clean = col.trim();
          const lower = clean.toLowerCase();
          if (ignoreCols.has(lower) || !clean) return;

          const paMatch = clean.match(/^(.+?)\s+(pa|p\.a\.)$/i);
          const iaMatch = clean.match(/^(.+?)\s+(ia|i\.a\.)$/i);
          const wrMatch = clean.match(/^(.+?)\s+(written|wr)$/i);

          let baseName = clean;
          let part: 'pa' | 'ia' | 'written' | undefined;
          if (paMatch) { baseName = paMatch[1].trim(); part = 'pa'; }
          else if (iaMatch) { baseName = iaMatch[1].trim(); part = 'ia'; }
          else if (wrMatch) { baseName = wrMatch[1].trim(); part = 'written'; }

          const configured = schoolSubjects.find(s => s.name.toLowerCase() === baseName.toLowerCase());
          subjectCols.push({ colIdx: idx, subjectName: configured ? configured.name : baseName.toUpperCase(), part });
        });

        if (subjectCols.length === 0) {
          setImportError('No subject mark columns found in CSV header.');
          return;
        }

        const parsed: typeof parsedImport = [];

        lines.slice(1).forEach(line => {
          const cols = parseCsvLine(line);
          const rawName = nameIdx >= 0 ? cols[nameIdx] || '' : '';
          const rawAdm = admIdx >= 0 ? cols[admIdx] || '' : '';
          if (!rawName && !rawAdm) return;

          const matchedStudent =
            schoolStudents.find(
              s =>
                (rawAdm && s.admissionNo.toLowerCase() === rawAdm.toLowerCase()) ||
                (rawName && s.name.toLowerCase() === rawName.toLowerCase())
            ) || null;

          const marks: Record<string, number> = {};
          const components: Record<string, ExamMarkBreakdown> = {};

          subjectCols.forEach(sc => {
            const rawVal = cols[sc.colIdx];
            if (rawVal !== undefined && rawVal !== '') {
              const num = Number(rawVal);
              if (!isNaN(num)) {
                if (sc.part) {
                  const prev = components[sc.subjectName] || { pa: 0, ia: 0, written: 0 };
                  const next = { ...prev, [sc.part]: num };
                  components[sc.subjectName] = next;
                  marks[sc.subjectName] = next.pa + next.ia + next.written;
                } else {
                  marks[sc.subjectName] = num;
                }
              }
            }
          });

          parsed.push({
            student: matchedStudent,
            rawName: rawName || rawAdm,
            marks,
            components: Object.keys(components).length > 0 ? components : undefined,
            artCraftGrade: artIdx >= 0 ? cols[artIdx] || '' : undefined,
            rank: rankIdx >= 0 ? cols[rankIdx] || '' : undefined,
            remarks: remIdx >= 0 ? cols[remIdx] || '' : ''
          });
        });

        setParsedImport(parsed);
      } catch {
        setImportError('Failed to parse CSV file.');
      }
    };
    reader.readAsText(file);
  };

  const handleConfirmMarksImport = async () => {
    const validEntries = parsedImport
      .filter(p => p.student !== null)
      .map(p => ({
        studentId: p.student!.id,
        marksBySubject: p.marks,
        componentsBySubject: p.components,
        artCraftGrade: p.artCraftGrade,
        rank: p.rank,
        remarks: p.remarks
      }));

    if (validEntries.length === 0) {
      showToast('No matched students to import.');
      return;
    }

    const csvSubjects = new Set<string>();
    parsedImport.forEach(p => Object.keys(p.marks).forEach(k => csvSubjects.add(k)));
    const missingSubjects = Array.from(csvSubjects).filter(
      sn => !schoolSubjects.some(s => s.name.toLowerCase() === sn.toLowerCase())
    );
    if (missingSubjects.length > 0) {
      await addDefaultSubjectsBatch(
        missingSubjects.map(name => ({
          name,
          className: 'ALL',
          maxMarksByExam: { PA1: 20, HALF_YEARLY: 100, PA3: 20, ANNUAL: 100 },
          remarks: ''
        }))
      );
    }

    await bulkImportExamResults(importExam, validEntries);
    setShowImportModal(false);
    setParsedImport([]);
    setImportFileName('');
  };

  const activeExamMeta = EXAMS.find(e => e.code === selectedExam) || EXAMS[1];

  return (
    <div className="space-y-5">
      {/* Colored Header */}
      <div className="bg-gradient-to-r from-fuchsia-600 via-purple-600 to-indigo-700 text-white p-5 rounded-xl shadow-md flex flex-col sm:flex-row sm:items-center justify-between gap-4 print:hidden">
        <div>
          <h2 className="text-lg font-bold">Results, Half Yearly Marksheet & Transcripts</h2>
          <p className="text-xs text-purple-100">
            PA1 Exam, Half Yearly Exam (P.A. 20 + I.A. 10 + Written 70), PA3 Exam & Annual Examination (Classes up to 10)
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExportMarksCsv}
            className="px-3 py-2 bg-white/15 hover:bg-white/25 text-white border border-white/25 rounded-lg text-xs font-semibold flex items-center space-x-1.5"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export Marks .CSV</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setImportExam(selectedExam);
              setShowImportModal(true);
            }}
            className="px-3.5 py-2 bg-emerald-500 hover:bg-emerald-400 text-white rounded-lg text-xs font-bold shadow-sm flex items-center space-x-1.5"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>Import Marks .CSV</span>
          </button>
        </div>
      </div>

      {/* 3 Module Tabs */}
      <div className="bg-white p-1.5 rounded-xl border border-slate-200 flex flex-wrap gap-1.5 shadow-2xs print:hidden">
        <button
          type="button"
          onClick={() => setActiveTab('marks')}
          className={`flex-1 min-w-[160px] py-2.5 px-4 rounded-lg text-xs font-bold flex items-center justify-center space-x-2 transition-all ${
            activeTab === 'marks'
              ? 'bg-gradient-to-r from-indigo-600 to-purple-600 text-white shadow-sm'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <Award className="w-4 h-4" />
          <span>Marks Entry & Exams</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('subjects')}
          className={`flex-1 min-w-[160px] py-2.5 px-4 rounded-lg text-xs font-bold flex items-center justify-center space-x-2 transition-all ${
            activeTab === 'subjects'
              ? 'bg-gradient-to-r from-amber-500 to-orange-600 text-white shadow-sm'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <Settings2 className="w-4 h-4" />
          <span>Customise Subjects & Marks ({schoolSubjects.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('transcripts')}
          className={`flex-1 min-w-[160px] py-2.5 px-4 rounded-lg text-xs font-bold flex items-center justify-center space-x-2 transition-all ${
            activeTab === 'transcripts'
              ? 'bg-gradient-to-r from-emerald-600 to-teal-600 text-white shadow-sm'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <FileText className="w-4 h-4" />
          <span>Report Cards & Transcripts ({schoolStudents.length})</span>
        </button>
      </div>

      {/* Warning if no subjects */}
      {schoolSubjects.length === 0 && activeTab !== 'subjects' && (
        <div className="p-4 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-900 flex flex-col sm:flex-row sm:items-center justify-between gap-3 print:hidden">
          <div>
            <strong>No subjects configured yet!</strong> Load the standard 8 subjects (ENGLISH, HINDI, MATH, SCIENCE, S.ST., COMPUTER, G.K., SANSKRIT) in 1 click or customise your own.
          </div>
          <div className="flex items-center space-x-2 shrink-0">
            <button
              type="button"
              onClick={handleLoadCommonSubjects}
              className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg font-semibold flex items-center space-x-1"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Load Standard Subjects</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('subjects')}
              className="px-3 py-1.5 bg-amber-600 hover:bg-amber-700 text-white rounded-lg font-semibold"
            >
              Customise Subjects
            </button>
          </div>
        </div>
      )}

      {/* Search & Class/Section Filter Bar */}
      {activeTab !== 'subjects' && (
        <div className="bg-white p-3.5 rounded-xl border border-slate-200 flex flex-col md:flex-row items-center justify-between gap-3 print:hidden">
          <div className="flex items-center space-x-2 w-full md:w-80">
            <Search className="w-4 h-4 text-purple-500 shrink-0" />
            <input
              type="text"
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              placeholder="Search student name, admission no, class..."
              className="w-full text-xs text-slate-900 focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2 w-full md:w-auto">
            <select
              value={filterClass}
              onChange={e => {
                setFilterClass(e.target.value);
                setFilterSection('All');
              }}
              className="text-xs font-semibold p-2 border border-indigo-200 rounded-lg bg-indigo-50 text-indigo-900"
            >
              <option value="All">All Classes</option>
              {schoolClasses.map(c => (
                <option key={c.id} value={c.name}>{c.name}</option>
              ))}
            </select>

            {filterClass !== 'All' && filterSections.length > 0 && (
              <select
                value={filterSection}
                onChange={e => setFilterSection(e.target.value)}
                className="text-xs font-semibold p-2 border border-purple-200 rounded-lg bg-purple-50 text-purple-900"
              >
                <option value="All">All Sections</option>
                {filterSections.map(sec => (
                  <option key={sec} value={sec}>Section {sec}</option>
                ))}
              </select>
            )}
          </div>
        </div>
      )}

      {/* TAB 1: MARKS ENTRY & EXAMS */}
      {activeTab === 'marks' && (
        <div className="space-y-4 print:hidden">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {EXAMS.map(ex => {
              const isSelected = selectedExam === ex.code;
              return (
                <button
                  key={ex.code}
                  type="button"
                  onClick={() => setSelectedExam(ex.code)}
                  className={`p-3 rounded-xl border text-left transition-all ${
                    isSelected
                      ? 'bg-gradient-to-r from-indigo-600 to-purple-600 text-white border-indigo-600 shadow-md'
                      : 'bg-white hover:bg-slate-50 text-slate-800 border-slate-200'
                  }`}
                >
                  <div className={`text-[10px] font-bold uppercase ${isSelected ? 'text-indigo-200' : 'text-slate-400'}`}>
                    Examination
                  </div>
                  <div className="text-sm font-bold mt-0.5">{ex.label}</div>
                </button>
              );
            })}
          </div>

          <div className="bg-white rounded-xl border border-slate-200 border-t-4 border-t-purple-500 shadow-sm overflow-hidden">
            <div className="p-3.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between text-xs">
              <span className="font-bold text-slate-800">
                Showing Marks for: <span className={`px-2 py-0.5 rounded border ml-1 ${activeExamMeta.badge}`}>{activeExamMeta.label}</span>
              </span>
              <span className="text-slate-500">{filteredStudents.length} Students</span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 font-semibold uppercase text-[10px] tracking-wider">
                    <th className="py-3 px-4">Student</th>
                    <th className="py-3 px-4">Class & Sec</th>
                    {visibleSubjects.map(sub => (
                      <th key={sub.id} className="py-3 px-3 text-center whitespace-nowrap">
                        <div>{sub.name}</div>
                        <div className="text-[9px] text-slate-400 font-normal">
                          /{sub.maxMarksByExam?.[selectedExam] ?? 100}
                        </div>
                      </th>
                    ))}
                    <th className="py-3 px-4 text-center">Total</th>
                    <th className="py-3 px-4 text-center">% / Grade</th>
                    <th className="py-3 px-4">Remarks</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredStudents.length === 0 ? (
                    <tr>
                      <td colSpan={Math.max(6, visibleSubjects.length + 6)} className="py-10 text-center text-slate-400">
                        No students found. Add students first or adjust your filter.
                      </td>
                    </tr>
                  ) : (
                    filteredStudents.map(st => {
                      const res = getExamResult(st.id, selectedExam);
                      const totals = computeExamTotals(st, selectedExam);
                      const clsColor = getClassColor(st.className);

                      return (
                        <tr key={st.id} className="hover:bg-purple-50/30 transition-colors">
                          <td className="py-3 px-4">
                            <div className="flex items-center space-x-2.5">
                              {st.photo ? (
                                <img src={st.photo} alt={st.name} className="w-8 h-8 rounded-full object-cover border border-slate-200" />
                              ) : (
                                <div className="w-8 h-8 rounded-full bg-purple-100 text-purple-700 flex items-center justify-center shrink-0">
                                  <User className="w-4 h-4" />
                                </div>
                              )}
                              <div>
                                <div className="font-bold text-slate-900">{st.name}</div>
                                <div className="text-[10px] font-mono text-slate-400">Adm: {st.admissionNo || '—'}</div>
                              </div>
                            </div>
                          </td>
                          <td className="py-3 px-4">
                            <div className="flex items-center space-x-1">
                              <span className={`px-2 py-0.5 rounded font-bold text-[11px] border ${clsColor.bg} ${clsColor.text} ${clsColor.border}`}>
                                {st.className || '—'}
                              </span>
                              {st.section && (
                                <span className={`px-2 py-0.5 rounded font-bold text-[11px] border ${getSectionBadgeColor(st.section)}`}>
                                  {st.section}
                                </span>
                              )}
                            </div>
                          </td>
                          {visibleSubjects.map(sub => {
                            const score = res?.marksBySubject?.[sub.name];
                            return (
                              <td key={sub.id} className="py-3 px-3 text-center font-mono font-bold text-slate-800">
                                {score !== undefined ? score : <span className="text-slate-300">—</span>}
                              </td>
                            );
                          })}
                          <td className="py-3 px-4 text-center font-mono font-bold text-indigo-800">
                            {totals.hasMarks ? `${totals.obtained} / ${totals.total}` : '—'}
                          </td>
                          <td className="py-3 px-4 text-center">
                            {totals.hasMarks ? (
                              <div className="inline-flex items-center space-x-1">
                                <span className="font-bold text-slate-800">{totals.percentage}%</span>
                                <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold border ${totals.grade.color}`}>
                                  {totals.grade.letter}
                                </span>
                              </div>
                            ) : (
                              <span className="text-slate-300">—</span>
                            )}
                          </td>
                          <td className="py-3 px-4">
                            {totals.remarks ? (
                              <span className="inline-block px-2 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-200 text-[11px] max-w-[120px] truncate">
                                {totals.remarks}
                              </span>
                            ) : (
                              <span className="text-slate-300">—</span>
                            )}
                          </td>
                          <td className="py-3 px-4 text-right">
                            <div className="flex items-center justify-end space-x-1.5">
                              <button
                                type="button"
                                onClick={() => openMarksModal(st)}
                                className="px-2.5 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-[11px] font-bold"
                              >
                                Enter Marks
                              </button>
                              <button
                                type="button"
                                onClick={() => openTranscript(st, selectedExam)}
                                className="px-2.5 py-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 rounded-lg text-[11px] font-bold"
                              >
                                Report Card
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
        </div>
      )}

      {/* TAB 2: CUSTOMISE SUBJECTS & TOTAL MARKS */}
      {activeTab === 'subjects' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 print:hidden">
          <form
            onSubmit={handleSaveSubject}
            className="bg-white p-5 rounded-xl border border-slate-200 border-t-4 border-t-amber-500 shadow-sm space-y-4 text-xs"
          >
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-bold text-slate-900 text-sm">
                  {editingSubject ? `Edit Subject: ${editingSubject.name}` : 'Add / Customise Subject'}
                </h3>
                <p className="text-[11px] text-slate-500">Set subject name and Total Marks per exam</p>
              </div>
              {schoolSubjects.length === 0 && (
                <button
                  type="button"
                  onClick={handleLoadCommonSubjects}
                  className="px-2.5 py-1 bg-emerald-50 text-emerald-700 border border-emerald-200 rounded-lg font-bold text-[10px]"
                >
                  + Standard 8
                </button>
              )}
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">Subject Name *</label>
              <input
                type="text"
                required
                value={subjectForm.name}
                onChange={e => setSubjectForm({ ...subjectForm, name: e.target.value })}
                placeholder="e.g. ENGLISH, HINDI, MATH, SCIENCE"
                className="w-full p-2.5 border border-slate-300 rounded-lg text-slate-900 font-medium uppercase"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">Applicable Class</label>
              <select
                value={subjectForm.className}
                onChange={e => setSubjectForm({ ...subjectForm, className: e.target.value })}
                className="w-full p-2.5 border border-slate-300 rounded-lg bg-white text-slate-900 font-semibold"
              >
                <option value="ALL">All Classes (Up to 10)</option>
                {schoolClasses.map(c => (
                  <option key={c.id} value={c.name}>{c.name}</option>
                ))}
              </select>
            </div>

            <div className="p-3 bg-indigo-50/70 border border-indigo-200 rounded-xl space-y-2.5">
              <div className="font-bold text-indigo-950">Total (Maximum) Marks per Exam</div>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[11px] font-semibold text-sky-800 mb-1">PA1 Exam</label>
                  <input
                    type="number"
                    min="1"
                    required
                    value={subjectForm.PA1}
                    onChange={e => setSubjectForm({ ...subjectForm, PA1: Number(e.target.value) })}
                    className="w-full p-2 border border-sky-200 rounded-lg bg-white font-bold text-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-purple-800 mb-1">Half Yearly (PA+IA+Wr)</label>
                  <input
                    type="number"
                    min="1"
                    required
                    value={subjectForm.HALF_YEARLY}
                    onChange={e => setSubjectForm({ ...subjectForm, HALF_YEARLY: Number(e.target.value) })}
                    className="w-full p-2 border border-purple-200 rounded-lg bg-white font-bold text-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-amber-800 mb-1">PA3 Exam</label>
                  <input
                    type="number"
                    min="1"
                    required
                    value={subjectForm.PA3}
                    onChange={e => setSubjectForm({ ...subjectForm, PA3: Number(e.target.value) })}
                    className="w-full p-2 border border-amber-200 rounded-lg bg-white font-bold text-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-emerald-800 mb-1">Annual Exam</label>
                  <input
                    type="number"
                    min="1"
                    required
                    value={subjectForm.ANNUAL}
                    onChange={e => setSubjectForm({ ...subjectForm, ANNUAL: Number(e.target.value) })}
                    className="w-full p-2 border border-emerald-200 rounded-lg bg-white font-bold text-slate-900"
                  />
                </div>
              </div>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">Remarks (Optional)</label>
              <input
                type="text"
                value={subjectForm.remarks}
                onChange={e => setSubjectForm({ ...subjectForm, remarks: e.target.value })}
                placeholder="e.g. PA(20) + IA(10) + Written(70)"
                className="w-full p-2.5 border border-slate-300 rounded-lg text-slate-900"
              />
            </div>

            <div className="flex space-x-2">
              {editingSubject && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingSubject(null);
                    setSubjectForm({ name: '', className: 'ALL', PA1: 20, HALF_YEARLY: 100, PA3: 20, ANNUAL: 100, remarks: '' });
                  }}
                  className="px-4 py-2.5 border border-slate-300 rounded-lg font-semibold text-slate-700"
                >
                  Cancel
                </button>
              )}
              <button
                type="submit"
                className="flex-1 py-2.5 bg-amber-600 hover:bg-amber-700 text-white rounded-lg font-bold flex items-center justify-center space-x-1.5"
              >
                <Plus className="w-4 h-4" />
                <span>{editingSubject ? 'Update Subject' : 'Add Subject'}</span>
              </button>
            </div>
          </form>

          {/* Subjects List */}
          <div className="lg:col-span-2 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-slate-900 text-sm">Configured Subjects & Max Marks</h3>
              <button
                type="button"
                onClick={handleLoadCommonSubjects}
                className="px-3 py-1.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 rounded-lg text-xs font-semibold flex items-center space-x-1.5"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Load Standard 8 Subjects (100 Marks)</span>
              </button>
            </div>

            {schoolSubjects.length === 0 ? (
              <div className="bg-white p-10 rounded-xl border border-dashed border-slate-300 text-center text-xs text-slate-400">
                No subjects added yet. Add subjects on the left or click &quot;Load Standard 8 Subjects&quot;.
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {schoolSubjects.map(sub => {
                  const clsColor = sub.className === 'ALL' ? { bg: 'bg-indigo-100', text: 'text-indigo-800', border: 'border-indigo-200', accent: 'border-t-indigo-500' } : getClassColor(sub.className);
                  return (
                    <div key={sub.id} className={`bg-white p-4 rounded-xl border border-slate-200 border-t-4 ${clsColor.accent} shadow-sm space-y-2.5 text-xs`}>
                      <div className="flex items-start justify-between">
                        <div>
                          <div className="font-bold text-slate-900 text-sm flex items-center space-x-1.5">
                            <BookOpen className="w-4 h-4 text-indigo-600" />
                            <span>{sub.name}</span>
                          </div>
                          <span className={`inline-block mt-1 px-2 py-0.5 rounded font-bold text-[10px] border ${clsColor.bg} ${clsColor.text} ${clsColor.border}`}>
                            {sub.className === 'ALL' ? 'All Classes' : sub.className}
                          </span>
                        </div>

                        <div className="flex items-center space-x-1">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingSubject(sub);
                              setSubjectForm({
                                name: sub.name,
                                className: sub.className,
                                PA1: sub.maxMarksByExam?.PA1 ?? 20,
                                HALF_YEARLY: sub.maxMarksByExam?.HALF_YEARLY ?? 100,
                                PA3: sub.maxMarksByExam?.PA3 ?? 20,
                                ANNUAL: sub.maxMarksByExam?.ANNUAL ?? 100,
                                remarks: sub.remarks || ''
                              });
                            }}
                            className="p-1 text-indigo-600 hover:bg-indigo-50 rounded"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => deleteSubject(sub.id)}
                            className="p-1 text-rose-500 hover:bg-rose-50 rounded"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      <div className="grid grid-cols-4 gap-1.5 p-2 bg-slate-50 rounded-lg text-center font-mono">
                        <div>
                          <span className="text-[9px] text-sky-700 font-sans font-bold block">PA1</span>
                          <span className="font-bold text-slate-900">{sub.maxMarksByExam?.PA1 ?? 20}</span>
                        </div>
                        <div>
                          <span className="text-[9px] text-purple-700 font-sans font-bold block">HALF YR</span>
                          <span className="font-bold text-slate-900">{sub.maxMarksByExam?.HALF_YEARLY ?? 100}</span>
                        </div>
                        <div>
                          <span className="text-[9px] text-amber-700 font-sans font-bold block">PA3</span>
                          <span className="font-bold text-slate-900">{sub.maxMarksByExam?.PA3 ?? 20}</span>
                        </div>
                        <div>
                          <span className="text-[9px] text-emerald-700 font-sans font-bold block">ANNUAL</span>
                          <span className="font-bold text-slate-900">{sub.maxMarksByExam?.ANNUAL ?? 100}</span>
                        </div>
                      </div>

                      {sub.remarks && (
                        <div className="text-[11px] text-amber-800 bg-amber-50 px-2.5 py-1 rounded-lg">
                          {sub.remarks}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: REPORT CARDS & TRANSCRIPTS FOR ALL STUDENTS */}
      {activeTab === 'transcripts' && (
        <div className="bg-white rounded-xl border border-slate-200 border-t-4 border-t-emerald-500 shadow-sm overflow-hidden print:hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 font-semibold uppercase text-[10px] tracking-wider">
                  <th className="py-3 px-4">Student</th>
                  <th className="py-3 px-4">Class & Sec</th>
                  <th className="py-3 px-4 text-center">PA1</th>
                  <th className="py-3 px-4 text-center">Half Yearly</th>
                  <th className="py-3 px-4 text-center">PA3</th>
                  <th className="py-3 px-4 text-center">Annual Exam</th>
                  <th className="py-3 px-4 text-center">Grand Total</th>
                  <th className="py-3 px-4 text-center">Overall % / Grade</th>
                  <th className="py-3 px-4 text-center">Total Attendance</th>
                  <th className="py-3 px-4 text-right">Report Cards</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredStudents.length === 0 ? (
                  <tr>
                    <td colSpan={10} className="py-10 text-center text-slate-400">
                      No students found.
                    </td>
                  </tr>
                ) : (
                  filteredStudents.map(st => {
                    const pa1 = computeExamTotals(st, 'PA1');
                    const hy = computeExamTotals(st, 'HALF_YEARLY');
                    const pa3 = computeExamTotals(st, 'PA3');
                    const ann = computeExamTotals(st, 'ANNUAL');
                    const combined = computeCombinedTotals(st);
                    const clsColor = getClassColor(st.className);
                    const attText = getStudentAttendanceDisplay(st);

                    return (
                      <tr key={st.id} className="hover:bg-emerald-50/30">
                        <td className="py-3 px-4">
                          <div className="font-bold text-slate-900">{st.name}</div>
                          <div className="text-[10px] font-mono text-slate-400">Adm: {st.admissionNo || '—'}</div>
                        </td>
                        <td className="py-3 px-4">
                          <span className={`px-2 py-0.5 rounded font-bold text-[11px] border ${clsColor.bg} ${clsColor.text} ${clsColor.border}`}>
                            {st.className || '—'} {st.section}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-center font-mono">{pa1.hasMarks ? `${pa1.obtained}/${pa1.total}` : '—'}</td>
                        <td className="py-3 px-4 text-center font-mono font-semibold text-purple-800">{hy.hasMarks ? `${hy.obtained}/${hy.total}` : '—'}</td>
                        <td className="py-3 px-4 text-center font-mono">{pa3.hasMarks ? `${pa3.obtained}/${pa3.total}` : '—'}</td>
                        <td className="py-3 px-4 text-center font-mono">{ann.hasMarks ? `${ann.obtained}/${ann.total}` : '—'}</td>
                        <td className="py-3 px-4 text-center font-mono font-bold text-indigo-800">
                          {combined.grandObtained} / {combined.grandTotal}
                        </td>
                        <td className="py-3 px-4 text-center">
                          <span className="font-bold text-slate-900 mr-1.5">{combined.percentage}%</span>
                          <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold border ${combined.grade.color}`}>
                            {combined.grade.letter}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-center font-mono text-[11px] font-semibold text-emerald-700">
                          {attText}
                        </td>
                        <td className="py-3 px-4 text-right">
                          <div className="flex items-center justify-end space-x-1.5">
                            <button
                              type="button"
                              onClick={() => openTranscript(st, 'HALF_YEARLY')}
                              className="px-2.5 py-1.5 bg-purple-600 hover:bg-purple-700 text-white rounded-lg text-[11px] font-bold"
                            >
                              Half Yearly Card
                            </button>
                            <button
                              type="button"
                              onClick={() => openTranscript(st, 'COMBINED')}
                              className="px-2.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-[11px] font-bold"
                            >
                              Full Transcript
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
      )}

      {/* ENTER MARKS MODAL */}
      {marksModalStudent && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 z-50 print:hidden">
          <div className="bg-white rounded-2xl shadow-2xl max-w-2xl w-full max-h-[92vh] overflow-y-auto border border-slate-200">
            <div className="p-5 bg-gradient-to-r from-indigo-600 to-purple-600 text-white flex items-center justify-between sticky top-0 z-10">
              <div>
                <h3 className="font-bold text-base">
                  Enter Marks: {marksModalStudent.name}
                </h3>
                <p className="text-xs text-indigo-100">
                  {activeExamMeta.label} • {marksModalStudent.className} {marksModalStudent.section}
                </p>
              </div>
              <button type="button" onClick={() => setMarksModalStudent(null)} className="p-1 text-white/80 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveMarksModal} className="p-6 space-y-4 text-xs">
              {Object.keys(marksForm).length === 0 ? (
                <div className="p-4 bg-amber-50 text-amber-800 rounded-xl border border-amber-200">
                  No subjects found for this class. Please add subjects in &quot;Customise Subjects & Marks&quot; first!
                </div>
              ) : selectedExam === 'HALF_YEARLY' ? (
                /* HALF YEARLY BREAKDOWN ENTRY: P.A. (20) + I.A. (10) + WRITTEN (70) = 100 */
                <div className="space-y-2.5">
                  <div className="grid grid-cols-12 gap-2 text-[10px] font-bold uppercase text-slate-600 px-2">
                    <div className="col-span-3">Subject</div>
                    <div className="col-span-2 text-center text-sky-700">P.A. (20)</div>
                    <div className="col-span-2 text-center text-purple-700">I.A. (10)</div>
                    <div className="col-span-2 text-center text-indigo-700">Written (70)</div>
                    <div className="col-span-2 text-center text-emerald-700">Obtained (100)</div>
                    <div className="col-span-1 text-center">Grade</div>
                  </div>
                  {Object.keys(marksForm).map(subName => {
                    const br = breakdownForm[subName] || { pa: 0, ia: 0, written: 0 };
                    const totalObt = Number(br.pa || 0) + Number(br.ia || 0) + Number(br.written || 0);
                    const maxM = Number(totalOverrideForm[subName] || 100);
                    const pct = maxM > 0 ? (totalObt / maxM) * 100 : 0;
                    const gr = calculateGrade(pct);

                    return (
                      <div key={subName} className="grid grid-cols-12 gap-2 items-center bg-slate-50 p-2 rounded-xl border border-slate-200">
                        <div className="col-span-3 font-bold text-slate-900 truncate" title={subName}>{subName}</div>
                        <div className="col-span-2">
                          <input
                            type="number"
                            min="0"
                            max="20"
                            step="0.5"
                            value={br.pa}
                            onChange={e => handleBreakdownChange(subName, 'pa', Number(e.target.value))}
                            className="w-full p-1.5 border border-sky-200 rounded-lg bg-white text-center font-bold text-slate-900"
                          />
                        </div>
                        <div className="col-span-2">
                          <input
                            type="number"
                            min="0"
                            max="10"
                            step="0.5"
                            value={br.ia}
                            onChange={e => handleBreakdownChange(subName, 'ia', Number(e.target.value))}
                            className="w-full p-1.5 border border-purple-200 rounded-lg bg-white text-center font-bold text-slate-900"
                          />
                        </div>
                        <div className="col-span-2">
                          <input
                            type="number"
                            min="0"
                            max="70"
                            step="0.5"
                            value={br.written}
                            onChange={e => handleBreakdownChange(subName, 'written', Number(e.target.value))}
                            className="w-full p-1.5 border border-indigo-200 rounded-lg bg-white text-center font-bold text-slate-900"
                          />
                        </div>
                        <div className="col-span-2 text-center font-mono font-extrabold text-emerald-700 text-sm">
                          {totalObt} / {maxM}
                        </div>
                        <div className="col-span-1 text-center">
                          <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold border ${gr.color}`}>
                            {gr.letter}
                          </span>
                        </div>
                      </div>
                    );
                  })}

                  {/* Art/Craft & Rank */}
                  <div className="grid grid-cols-2 gap-3 pt-2">
                    <div className="p-3 bg-purple-50/70 border border-purple-200 rounded-xl">
                      <label className="block font-bold text-purple-900 mb-1">ART / CRAFT Grade</label>
                      <input
                        type="text"
                        value={marksArtCraft}
                        onChange={e => setMarksArtCraft(e.target.value.toUpperCase())}
                        placeholder="e.g. A1, A2, B1"
                        className="w-full p-2 bg-white border border-purple-200 rounded-lg font-bold text-slate-900 uppercase"
                      />
                    </div>
                    <div className="p-3 bg-indigo-50/70 border border-indigo-200 rounded-xl">
                      <label className="block font-bold text-indigo-900 mb-1">Class Rank (Blank = Auto)</label>
                      <input
                        type="text"
                        value={marksRank}
                        onChange={e => setMarksRank(e.target.value)}
                        placeholder="e.g. 1, 2, 50 (or leave blank)"
                        className="w-full p-2 bg-white border border-indigo-200 rounded-lg font-bold text-slate-900"
                      />
                    </div>
                  </div>
                </div>
              ) : (
                /* STANDARD EXAM MARKS ENTRY (PA1 / PA3 / ANNUAL) */
                <div className="space-y-2.5">
                  <div className="grid grid-cols-12 gap-2 text-[10px] font-bold uppercase text-slate-500 px-2">
                    <div className="col-span-5">Subject</div>
                    <div className="col-span-3 text-center">Obtained Marks</div>
                    <div className="col-span-3 text-center">Total Marks</div>
                    <div className="col-span-1 text-center">%</div>
                  </div>
                  {Object.keys(marksForm).map(subName => {
                    const obt = Number(marksForm[subName] || 0);
                    const tot = Number(totalOverrideForm[subName] || 100);
                    const pct = tot > 0 ? Math.round((obt / tot) * 100) : 0;
                    return (
                      <div key={subName} className="grid grid-cols-12 gap-2 items-center bg-slate-50 p-2 rounded-xl border border-slate-200">
                        <div className="col-span-5 font-bold text-slate-900">{subName}</div>
                        <div className="col-span-3">
                          <input
                            type="number"
                            min="0"
                            step="0.5"
                            value={marksForm[subName]}
                            onChange={e => setMarksForm({ ...marksForm, [subName]: Number(e.target.value) })}
                            className="w-full p-2 border border-indigo-200 rounded-lg bg-white text-center font-bold text-indigo-800"
                          />
                        </div>
                        <div className="col-span-3">
                          <input
                            type="number"
                            min="1"
                            value={totalOverrideForm[subName]}
                            onChange={e => setTotalOverrideForm({ ...totalOverrideForm, [subName]: Number(e.target.value) })}
                            className="w-full p-2 border border-slate-200 rounded-lg bg-white text-center font-semibold text-slate-700"
                          />
                        </div>
                        <div className="col-span-1 text-center font-bold text-emerald-700">{pct}%</div>
                      </div>
                    );
                  })}
                </div>
              )}

              <div className="p-3 bg-amber-50/70 border border-amber-200 rounded-xl">
                <label className="block font-bold text-amber-900 mb-1 flex items-center space-x-1">
                  <MessageSquare className="w-3.5 h-3.5 text-amber-600" />
                  <span>Exam Remarks</span>
                </label>
                <input
                  type="text"
                  value={marksRemarks}
                  onChange={e => setMarksRemarks(e.target.value)}
                  placeholder="e.g. Needs to work hard. / Good progress."
                  className="w-full p-2 bg-white border border-amber-200 rounded-lg text-slate-900"
                />
              </div>

              <div className="pt-3 border-t border-slate-100 flex justify-end space-x-2">
                <button
                  type="button"
                  onClick={() => setMarksModalStudent(null)}
                  className="px-4 py-2 border border-slate-300 text-slate-700 rounded-lg font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg font-bold"
                >
                  Save Marks
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* IMPORT MARKS CSV MODAL */}
      {showImportModal && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 z-50 print:hidden">
          <div className="bg-white rounded-2xl shadow-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto border border-slate-200">
            <div className="p-5 bg-gradient-to-r from-emerald-600 to-teal-600 text-white flex items-center justify-between">
              <div>
                <h3 className="font-bold text-base flex items-center space-x-2">
                  <FileSpreadsheet className="w-5 h-5" />
                  <span>Import Marks from .CSV</span>
                </h3>
                <p className="text-xs text-emerald-100">Upload CSV having Student Name and Marks per Subject</p>
              </div>
              <button
                type="button"
                onClick={() => { setShowImportModal(false); setParsedImport([]); setImportFileName(''); }}
                className="p-1 text-white/80 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-4 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Import Into Which Exam?</label>
                <select
                  value={importExam}
                  onChange={e => setImportExam(e.target.value as ExamCode)}
                  className="w-full p-2.5 border border-slate-300 rounded-lg bg-white font-bold text-slate-900"
                >
                  {EXAMS.map(ex => (
                    <option key={ex.code} value={ex.code}>{ex.label}</option>
                  ))}
                </select>
              </div>

              <div className="p-4 bg-indigo-50 rounded-xl border border-indigo-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <div className="font-bold text-indigo-900">Download Sample Marks .CSV Template</div>
                  <div className="text-[11px] text-indigo-700">
                    {importExam === 'HALF_YEARLY'
                      ? 'Includes PA, IA, Written columns per subject (or upload simple subject totals!)'
                      : 'Columns: Student Name, Admission No, [Subject 1], [Subject 2], ..., Remarks'}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleDownloadMarksTemplate}
                  className="px-3.5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg font-semibold shrink-0 flex items-center space-x-1.5"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download Template</span>
                </button>
              </div>

              <div
                onClick={() => csvInputRef.current?.click()}
                className="border-2 border-dashed border-slate-300 hover:border-emerald-400 rounded-xl p-8 text-center cursor-pointer bg-slate-50 hover:bg-slate-100"
              >
                <input
                  ref={csvInputRef}
                  type="file"
                  accept=".csv"
                  onChange={handleMarksCsvChange}
                  className="hidden"
                />
                <Upload className="w-8 h-8 text-slate-400 mx-auto mb-2" />
                <div className="font-bold text-slate-800">
                  {importFileName ? `Selected: ${importFileName}` : 'Click to select marks .csv file from your computer'}
                </div>
              </div>

              {importError && (
                <div className="p-3 bg-rose-50 text-rose-700 rounded-lg flex items-center space-x-2 border border-rose-200">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{importError}</span>
                </div>
              )}

              {parsedImport.length > 0 && (
                <div className="space-y-2">
                  <div className="font-bold text-slate-800">
                    Preview ({parsedImport.filter(p => p.student !== null).length} matched / {parsedImport.length} total rows):
                  </div>
                  <div className="max-h-52 overflow-y-auto border border-slate-200 rounded-lg">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-100 text-[10px] font-bold uppercase text-slate-600">
                        <tr>
                          <th className="p-2">CSV Name</th>
                          <th className="p-2">Matched Student</th>
                          <th className="p-2">Subjects & Marks</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {parsedImport.map((row, i) => (
                          <tr key={i} className={row.student ? '' : 'bg-rose-50'}>
                            <td className="p-2 font-medium text-slate-900">{row.rawName}</td>
                            <td className="p-2">
                              {row.student ? (
                                <span className="text-emerald-700 font-bold">
                                  ✓ {row.student.name} ({row.student.className} {row.student.section})
                                </span>
                              ) : (
                                <span className="text-rose-600 font-semibold">Not found in Students</span>
                              )}
                            </td>
                            <td className="p-2 font-mono text-[11px] text-slate-700">
                              {Object.entries(row.marks).map(([k, v]) => `${k}: ${v}`).join(' | ')}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              <div className="pt-4 border-t border-slate-100 flex justify-end space-x-3">
                <button
                  type="button"
                  onClick={() => { setShowImportModal(false); setParsedImport([]); setImportFileName(''); }}
                  className="px-4 py-2 border border-slate-300 text-slate-700 rounded-lg font-medium"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={parsedImport.filter(p => p.student !== null).length === 0}
                  onClick={handleConfirmMarksImport}
                  className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white rounded-lg font-bold flex items-center space-x-1.5"
                >
                  <CheckCircle className="w-4 h-4" />
                  <span>Save Imported Marks</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* OFFICIAL REPORT CARD / TRANSCRIPT MODAL */}
      {transcriptStudent && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 print:static print:bg-white print:p-0 print:block">
          <div className="bg-white rounded-2xl shadow-2xl max-w-4xl w-full max-h-[95vh] overflow-y-auto border border-slate-200 p-5 sm:p-8 print:shadow-none print:border-0 print:max-w-none print:max-h-none print:overflow-visible print:rounded-none print:p-0">
            {/* View Mode Toggle & Quick Actions (hidden in print) */}
            <div className="flex flex-wrap items-center justify-between gap-2 pb-4 mb-4 border-b border-slate-200 print:hidden">
              <div className="flex flex-wrap gap-1.5">
                {EXAMS.map(ex => (
                  <button
                    key={ex.code}
                    type="button"
                    onClick={() => {
                      setTranscriptMode(ex.code);
                      const r = getExamResult(transcriptStudent.id, ex.code);
                      if (r?.remarks) setTranscriptRemarkEdit(r.remarks);
                    }}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold ${
                      transcriptMode === ex.code
                        ? 'bg-purple-700 text-white'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                    }`}
                  >
                    {ex.short} Card
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => setTranscriptMode('COMBINED')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold ${
                    transcriptMode === 'COMBINED'
                      ? 'bg-indigo-600 text-white'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  Combined All 4 Exams
                </button>
              </div>

              <div className="flex items-center space-x-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-bold flex items-center space-x-1.5"
                >
                  <Printer className="w-4 h-4" />
                  <span>Print / Save A4 PDF</span>
                </button>
                <button
                  type="button"
                  onClick={() => setTranscriptStudent(null)}
                  className="p-2 text-slate-500 hover:bg-slate-100 rounded-lg"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Quick Inline Controls for Art/Craft, Rank, Attendance, Remark (hidden in print) */}
            <div className="mb-4 p-3 bg-amber-50 border border-amber-200 rounded-xl text-xs space-y-2 print:hidden">
              <div className="flex items-center justify-between">
                <span className="font-bold text-amber-950">Quick Edit Report Card Fields (Auto-Saves):</span>
                <button
                  type="button"
                  onClick={handleSaveTranscriptMeta}
                  className="px-3 py-1 bg-amber-600 hover:bg-amber-700 text-white rounded-lg font-bold"
                >
                  Save Changes
                </button>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-6 gap-2">
                <input
                  type="text"
                  value={transcriptArtCraftEdit}
                  onChange={e => setTranscriptArtCraftEdit(e.target.value.toUpperCase())}
                  placeholder="Art/Craft (B1)"
                  className="p-1.5 bg-white border border-amber-200 rounded font-bold text-slate-900 uppercase"
                />
                <input
                  type="text"
                  value={transcriptRankEdit}
                  onChange={e => setTranscriptRankEdit(e.target.value)}
                  placeholder="Rank (Auto)"
                  className="p-1.5 bg-white border border-amber-200 rounded font-bold text-slate-900"
                />
                <input
                  type="text"
                  value={transcriptAttPresent}
                  onChange={e => setTranscriptAttPresent(e.target.value)}
                  placeholder="Att. Present (47)"
                  className="p-1.5 bg-white border border-amber-200 rounded font-bold text-slate-900"
                />
                <input
                  type="text"
                  value={transcriptAttTotal}
                  onChange={e => setTranscriptAttTotal(e.target.value)}
                  placeholder="Att. Total (121)"
                  className="p-1.5 bg-white border border-amber-200 rounded font-bold text-slate-900"
                />
                <input
                  type="text"
                  value={transcriptRemarkEdit}
                  onChange={e => setTranscriptRemarkEdit(e.target.value)}
                  placeholder="Remark (e.g. Needs to work hard.)"
                  className="col-span-2 p-1.5 bg-white border border-amber-200 rounded text-slate-900"
                />
              </div>
            </div>

            {/* ===================================================================== */}
            {/* UNIFIED MODERN REPORT CARD DESIGN (HALF YEARLY, COMBINED & OTHER)     */}
            {/* ===================================================================== */}
            <div className="a4-print-sheet border-2 border-indigo-950 rounded-xl p-6 space-y-5 print:space-y-3">
              {/* School Header */}
              <div className="flex items-center justify-between gap-4 border-b-2 border-indigo-950 pb-3.5">
                <div className="flex items-center space-x-4 min-w-0">
                  {activeSchool?.logoUrl ? (
                    <img
                      src={activeSchool.logoUrl}
                      alt={activeSchool.name}
                      className="w-16 h-16 print:w-[74px] print:h-[74px] rounded-lg object-cover border-2 border-indigo-900 shrink-0"
                    />
                  ) : (
                    <div className="w-16 h-16 print:w-[74px] print:h-[74px] rounded-lg bg-indigo-950 text-white font-black flex items-center justify-center text-xl shrink-0">
                      {activeSchool?.shortCode || 'SCH'}
                    </div>
                  )}
                  <div className="space-y-0.5 min-w-0">
                    <h2 className="text-2xl print:text-[24px] font-black text-indigo-950 uppercase tracking-tight leading-tight">
                      {activeSchool?.name}
                    </h2>
                    <div className="text-xs sm:text-sm print:text-[13.5px] font-black text-indigo-900 uppercase tracking-wider">
                      AFFILIATED TO CBSE BOARD
                    </div>
                    {(activeSchool?.affiliationNo || activeSchool?.schoolCode) && (
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-0.5 text-xs sm:text-sm print:text-[13px] font-black text-slate-950">
                        {activeSchool?.affiliationNo && <span>Aff. No.: {activeSchool.affiliationNo}</span>}
                        {activeSchool?.schoolCode && <span>School Code: {activeSchool.schoolCode}</span>}
                      </div>
                    )}
                    <p className="text-xs sm:text-sm print:text-[13px] font-black text-slate-950">
                      {activeSchool?.address} • Phone: {activeSchool?.phone}
                    </p>
                    <p className="text-xs sm:text-sm print:text-[13px] font-black text-indigo-900">
                      Academic Session: {activeSchool?.academicYear}
                    </p>
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <div className="px-4 py-2 rounded-lg bg-indigo-950 text-white text-xs sm:text-sm print:text-[13.5px] font-black uppercase tracking-wider">
                    {transcriptMode === 'COMBINED'
                      ? 'Annual Progress Report Card'
                      : `${EXAMS.find(e => e.code === transcriptMode)?.label} Report Card`}
                  </div>
                </div>
              </div>

              {/* Student Details (Admission No & PEN removed, Mother Name included, bold & enlarged) */}
              <div className="flex items-start justify-between gap-4 bg-slate-50 print:bg-white p-4 print:p-3 rounded-xl border-2 border-slate-400 print:border-black text-sm print:text-[14px]">
                <div className="grid grid-cols-2 sm:grid-cols-3 print:grid-cols-3 gap-x-6 gap-y-2.5 flex-1">
                  <div>
                    <span className="text-[11px] print:text-xs text-slate-700 print:text-black uppercase font-black block">Student Name</span>
                    <span className="font-black text-slate-950 print:text-black text-base print:text-[16px] uppercase">{transcriptStudent.name}</span>
                  </div>
                  <div>
                    <span className="text-[11px] print:text-xs text-slate-700 print:text-black uppercase font-black block">Class & Section</span>
                    <span className="font-black text-indigo-950 print:text-black text-base print:text-[16px] uppercase">
                      {transcriptStudent.className || '—'} {transcriptStudent.section ? `- Sec ${transcriptStudent.section}` : ''}
                    </span>
                  </div>
                  <div>
                    <span className="text-[11px] print:text-xs text-slate-700 print:text-black uppercase font-black block">Father Name</span>
                    <span className="font-black text-slate-950 print:text-black text-sm print:text-[15px] uppercase">{transcriptStudent.guardianName || '—'}</span>
                  </div>
                  <div>
                    <span className="text-[11px] print:text-xs text-slate-700 print:text-black uppercase font-black block">Mother Name</span>
                    <span className="font-black text-slate-950 print:text-black text-sm print:text-[15px] uppercase">{transcriptStudent.motherName || '—'}</span>
                  </div>
                  <div>
                    <span className="text-[11px] print:text-xs text-slate-700 print:text-black uppercase font-black block">Date of Birth</span>
                    <span className="font-black text-slate-950 print:text-black text-sm print:text-[15px]">{transcriptStudent.dob || '—'}</span>
                  </div>
                </div>

                {transcriptStudent.photo && (
                  <img
                    src={transcriptStudent.photo}
                    alt={transcriptStudent.name}
                    className="w-20 h-24 print:w-[82px] print:h-[98px] rounded-lg object-cover border-2 border-indigo-900 print:border-black shrink-0"
                  />
                )}
              </div>

              {(() => {
                const subs = getSubjectsForClass(transcriptStudent.className);
                const pa1Res = getExamResult(transcriptStudent.id, 'PA1');
                const hyRes = getExamResult(transcriptStudent.id, 'HALF_YEARLY');
                const pa3Res = getExamResult(transcriptStudent.id, 'PA3');
                const annRes = getExamResult(transcriptStudent.id, 'ANNUAL');

                if (transcriptMode === 'HALF_YEARLY') {
                  const attParts = getStudentAttendanceParts(transcriptStudent);
                  const presentShow = transcriptAttPresent || attParts.present;
                  const totalShow = transcriptAttTotal || attParts.total;
                  const attendanceText =
                    presentShow !== '—' || totalShow !== '—'
                      ? `${presentShow} / ${totalShow}`
                      : '—';
                  const displayRank = transcriptRankEdit || getStudentRank(transcriptStudent, 'HALF_YEARLY');
                  const displayArtCraft = transcriptArtCraftEdit || hyRes?.artCraftGrade || 'B1';

                  let grandMax = 0;
                  let grandObtained = 0;

                  const subjectRows = subs.map(sub => {
                    const maxM = hyRes?.totalMarksBySubject?.[sub.name] ?? sub.maxMarksByExam?.HALF_YEARLY ?? 100;
                    const comp = hyRes?.componentsBySubject?.[sub.name];
                    const pa1Mark = pa1Res?.marksBySubject?.[sub.name];
                    const totalSaved = hyRes?.marksBySubject?.[sub.name];

                    let pa: number | string = '—';
                    let ia: number | string = '—';
                    let written: number | string = '—';
                    let obtained: number | string = '—';
                    let gradeObj = { letter: '—', color: 'bg-slate-100 text-slate-600 border-slate-200' };

                    if (comp) {
                      pa = comp.pa;
                      ia = comp.ia;
                      written = comp.written;
                      obtained = comp.pa + comp.ia + comp.written;
                    } else if (totalSaved !== undefined) {
                      pa = pa1Mark !== undefined ? pa1Mark : '—';
                      ia = '—';
                      written = pa1Mark !== undefined ? Math.max(0, totalSaved - pa1Mark) : totalSaved;
                      obtained = totalSaved;
                    }

                    grandMax += maxM;
                    if (typeof obtained === 'number') {
                      grandObtained += obtained;
                      const pct = maxM > 0 ? (obtained / maxM) * 100 : 0;
                      gradeObj = calculateGrade(pct);
                    }

                    return { name: sub.name, maxM, pa, ia, written, obtained, gradeObj };
                  });

                  const overallPct = grandMax > 0 ? Number(((grandObtained / grandMax) * 100).toFixed(3)) : 0;

                  return (
                    <>
                      <table className="w-full text-left text-sm print:text-[14px] font-black border-2 border-slate-800 print:border-black">
                        <thead>
                          <tr className="bg-purple-900 text-white print:text-white uppercase text-xs print:text-[12.5px] font-black">
                            <th className="p-3 print:py-2 print:px-2.5 border border-purple-800 print:border-black">Subject</th>
                            <th className="p-3 print:py-2 print:px-2.5 border border-purple-800 print:border-black text-center">Max Marks</th>
                            <th className="p-3 print:py-2 print:px-2.5 border border-purple-800 print:border-black text-center">P.A. (20)</th>
                            <th className="p-3 print:py-2 print:px-2.5 border border-purple-800 print:border-black text-center">I.A. (10)</th>
                            <th className="p-3 print:py-2 print:px-2.5 border border-purple-800 print:border-black text-center">Written (70)</th>
                            <th className="p-3 print:py-2 print:px-2.5 border border-purple-800 print:border-black text-center">Obtained Marks</th>
                            <th className="p-3 print:py-2 print:px-2.5 border border-purple-800 print:border-black text-center">Grade</th>
                          </tr>
                        </thead>
                        <tbody>
                          {subjectRows.length === 0 ? (
                            <tr>
                              <td colSpan={7} className="p-4 text-center text-slate-600 font-bold">
                                No subjects configured yet. Go to Customise Subjects & Marks to load subjects.
                              </td>
                            </tr>
                          ) : (
                            subjectRows.map((row, idx) => (
                              <tr key={idx} className="border-b border-slate-500 print:border-black">
                                <td className="p-3 print:py-2 print:px-2.5 font-black text-slate-950 print:text-black border-r border-slate-500 print:border-black uppercase">{row.name}</td>
                                <td className="p-3 print:py-2 print:px-2.5 text-center font-mono font-black text-slate-950 print:text-black border-r border-slate-500 print:border-black">{row.maxM}</td>
                                <td className="p-3 print:py-2 print:px-2.5 text-center font-mono font-black text-slate-950 print:text-black border-r border-slate-500 print:border-black">{row.pa}</td>
                                <td className="p-3 print:py-2 print:px-2.5 text-center font-mono font-black text-slate-950 print:text-black border-r border-slate-500 print:border-black">{row.ia}</td>
                                <td className="p-3 print:py-2 print:px-2.5 text-center font-mono font-black text-slate-950 print:text-black border-r border-slate-500 print:border-black">{row.written}</td>
                                <td className="p-3 print:py-2 print:px-2.5 text-center font-mono font-black text-indigo-950 print:text-black border-r border-slate-500 print:border-black">{row.obtained}</td>
                                <td className="p-3 print:py-2 print:px-2.5 text-center font-black">
                                  <span className={`px-2.5 py-0.5 rounded text-xs print:text-sm font-black border print:border-black print:text-black ${row.gradeObj.color}`}>
                                    {row.gradeObj.letter}
                                  </span>
                                </td>
                              </tr>
                            ))
                          )}
                          <tr className="bg-slate-100 print:bg-slate-200 font-black text-slate-950 print:text-black text-sm print:text-[15px] border-t-2 border-slate-800 print:border-black">
                            <td className="p-3 print:py-2 print:px-2.5 border-r border-slate-500 print:border-black">TOTAL</td>
                            <td className="p-3 print:py-2 print:px-2.5 text-center font-mono border-r border-slate-500 print:border-black">{grandMax}</td>
                            <td colSpan={3} className="p-3 print:py-2 print:px-2.5 border-r border-slate-500 print:border-black"></td>
                            <td className="p-3 print:py-2 print:px-2.5 text-center font-mono text-indigo-950 print:text-black border-r border-slate-500 print:border-black">{grandObtained}</td>
                            <td className="p-3 print:py-2 print:px-2.5"></td>
                          </tr>
                        </tbody>
                      </table>

                      <div className="grid grid-cols-2 sm:grid-cols-6 print:grid-cols-6 gap-3 bg-purple-50 print:bg-white p-4 print:p-3 rounded-xl border-2 border-purple-500 print:border-black text-sm">
                        <div>
                          <span className="text-[11px] print:text-xs font-black text-purple-900 print:text-black uppercase block">Total Marks</span>
                          <span className="text-lg print:text-[17px] font-black text-purple-950 print:text-black font-mono">
                            {grandObtained} / {grandMax}
                          </span>
                        </div>
                        <div>
                          <span className="text-[11px] print:text-xs font-black text-purple-900 print:text-black uppercase block">Percentage (%)</span>
                          <span className="text-lg print:text-[17px] font-black text-purple-950 print:text-black">{overallPct}%</span>
                        </div>
                        <div>
                          <span className="text-[11px] print:text-xs font-black text-purple-900 print:text-black uppercase block">Rank</span>
                          <span className="text-lg print:text-[17px] font-black text-indigo-950 print:text-black">{displayRank}</span>
                        </div>
                        <div>
                          <span className="text-[11px] print:text-xs font-black text-purple-900 print:text-black uppercase block">Art / Craft</span>
                          <span className="text-lg print:text-[17px] font-black text-purple-900 print:text-black">{displayArtCraft}</span>
                        </div>
                        <div>
                          <span className="text-[11px] print:text-xs font-black text-purple-900 print:text-black uppercase block">Attendance</span>
                          <span className="text-base print:text-[16px] font-black text-emerald-900 print:text-black font-mono">{attendanceText}</span>
                        </div>
                        <div>
                          <span className="text-[11px] print:text-xs font-black text-purple-900 print:text-black uppercase block">Result</span>
                          <span className={`text-base print:text-[16px] font-black print:text-black ${overallPct >= 33 ? 'text-emerald-800' : 'text-rose-800'}`}>
                            {overallPct >= 33 ? 'PASS' : 'NEEDS WORK'}
                          </span>
                        </div>
                      </div>
                    </>
                  );
                }

                if (transcriptMode === 'COMBINED') {
                  const combined = computeCombinedTotals(transcriptStudent);
                  return (
                    <>
                      <table className="w-full text-left text-sm print:text-[13.5px] font-black border-2 border-slate-800 print:border-black">
                        <thead>
                          <tr className="bg-indigo-900 text-white print:text-white uppercase text-xs print:text-[12px] font-black">
                            <th className="p-3 print:py-2 print:px-2 border border-indigo-800 print:border-black">Subject</th>
                            <th className="p-3 print:py-2 print:px-2 border border-indigo-800 print:border-black text-center">PA1 Exam</th>
                            <th className="p-3 print:py-2 print:px-2 border border-indigo-800 print:border-black text-center">Half Yearly</th>
                            <th className="p-3 print:py-2 print:px-2 border border-indigo-800 print:border-black text-center">PA3 Exam</th>
                            <th className="p-3 print:py-2 print:px-2 border border-indigo-800 print:border-black text-center">Annual Exam</th>
                            <th className="p-3 print:py-2 print:px-2 border border-indigo-800 print:border-black text-center">Grand Total</th>
                            <th className="p-3 print:py-2 print:px-2 border border-indigo-800 print:border-black text-center">%</th>
                            <th className="p-3 print:py-2 print:px-2 border border-indigo-800 print:border-black text-center">Grade</th>
                          </tr>
                        </thead>
                        <tbody>
                          {subs.map(sub => {
                            const m1 = pa1Res?.marksBySubject?.[sub.name] ?? 0;
                            const t1 = pa1Res?.totalMarksBySubject?.[sub.name] ?? sub.maxMarksByExam.PA1;
                            const m2 = hyRes?.marksBySubject?.[sub.name] ?? 0;
                            const t2 = hyRes?.totalMarksBySubject?.[sub.name] ?? sub.maxMarksByExam.HALF_YEARLY;
                            const m3 = pa3Res?.marksBySubject?.[sub.name] ?? 0;
                            const t3 = pa3Res?.totalMarksBySubject?.[sub.name] ?? sub.maxMarksByExam.PA3;
                            const m4 = annRes?.marksBySubject?.[sub.name] ?? 0;
                            const t4 = annRes?.totalMarksBySubject?.[sub.name] ?? sub.maxMarksByExam.ANNUAL;

                            const rowObt = m1 + m2 + m3 + m4;
                            const rowTot = t1 + t2 + t3 + t4;
                            const rowPct = rowTot > 0 ? Number(((rowObt / rowTot) * 100).toFixed(2)) : 0;
                            const rowGrade = calculateGrade(rowPct);

                            return (
                              <tr key={sub.id} className="border-b border-slate-500 print:border-black">
                                <td className="p-3 print:py-2 print:px-2 font-black text-slate-950 print:text-black border-r border-slate-500 print:border-black uppercase">{sub.name}</td>
                                <td className="p-3 print:py-2 print:px-2 text-center font-mono font-black text-slate-950 print:text-black border-r border-slate-500 print:border-black">
                                  {pa1Res?.marksBySubject?.[sub.name] !== undefined ? `${m1} / ${t1}` : `— / ${t1}`}
                                </td>
                                <td className="p-3 print:py-2 print:px-2 text-center font-mono font-black text-slate-950 print:text-black border-r border-slate-500 print:border-black">
                                  {hyRes?.marksBySubject?.[sub.name] !== undefined ? `${m2} / ${t2}` : `— / ${t2}`}
                                </td>
                                <td className="p-3 print:py-2 print:px-2 text-center font-mono font-black text-slate-950 print:text-black border-r border-slate-500 print:border-black">
                                  {pa3Res?.marksBySubject?.[sub.name] !== undefined ? `${m3} / ${t3}` : `— / ${t3}`}
                                </td>
                                <td className="p-3 print:py-2 print:px-2 text-center font-mono font-black text-slate-950 print:text-black border-r border-slate-500 print:border-black">
                                  {annRes?.marksBySubject?.[sub.name] !== undefined ? `${m4} / ${t4}` : `— / ${t4}`}
                                </td>
                                <td className="p-3 print:py-2 print:px-2 text-center font-mono font-black text-indigo-950 print:text-black border-r border-slate-500 print:border-black">
                                  {rowObt} / {rowTot}
                                </td>
                                <td className="p-3 print:py-2 print:px-2 text-center font-black text-slate-950 print:text-black border-r border-slate-500 print:border-black">{rowPct}%</td>
                                <td className="p-3 print:py-2 print:px-2 text-center font-black">
                                  <span className={`px-2.5 py-0.5 rounded text-xs print:text-sm font-black border print:border-black print:text-black ${rowGrade.color}`}>
                                    {rowGrade.letter}
                                  </span>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>

                      <div className="grid grid-cols-2 sm:grid-cols-5 print:grid-cols-5 gap-3 bg-indigo-50 print:bg-white p-4 print:p-3 rounded-xl border-2 border-indigo-500 print:border-black text-sm">
                        <div>
                          <span className="text-[11px] print:text-xs font-black text-indigo-900 print:text-black uppercase block">Grand Total</span>
                          <span className="text-lg print:text-[17px] font-black text-indigo-950 print:text-black font-mono">
                            {combined.grandObtained} / {combined.grandTotal}
                          </span>
                        </div>
                        <div>
                          <span className="text-[11px] print:text-xs font-black text-indigo-900 print:text-black uppercase block">Overall %</span>
                          <span className="text-lg print:text-[17px] font-black text-indigo-950 print:text-black">{combined.percentage}%</span>
                        </div>
                        <div>
                          <span className="text-[11px] print:text-xs font-black text-indigo-900 print:text-black uppercase block">Final Grade</span>
                          <span className="text-lg print:text-[17px] font-black text-purple-900 print:text-black">{combined.grade.letter}</span>
                        </div>
                        <div>
                          <span className="text-[11px] print:text-xs font-black text-indigo-900 print:text-black uppercase block">Total Attendance</span>
                          <span className="text-base print:text-[16px] font-black text-emerald-900 print:text-black font-mono">
                            {getStudentAttendanceDisplay(transcriptStudent)}
                          </span>
                        </div>
                        <div>
                          <span className="text-[11px] print:text-xs font-black text-indigo-900 print:text-black uppercase block">Final Result</span>
                          <span className={`text-base print:text-[16px] font-black print:text-black ${combined.percentage >= 33 ? 'text-emerald-800' : 'text-rose-800'}`}>
                            {combined.percentage >= 33 ? 'PASS / PROMOTED' : 'NEEDS IMPROVEMENT'}
                          </span>
                        </div>
                      </div>
                    </>
                  );
                }

                const singleRes = getExamResult(transcriptStudent.id, transcriptMode);
                const singleTotals = computeExamTotals(transcriptStudent, transcriptMode);
                return (
                  <>
                    <table className="w-full text-left text-sm print:text-[14.5px] font-black border-2 border-slate-800 print:border-black">
                      <thead>
                        <tr className="bg-purple-900 text-white print:text-white uppercase text-xs print:text-[13px] font-black">
                          <th className="p-3 print:py-2 print:px-3 border border-purple-800 print:border-black">Subject</th>
                          <th className="p-3 print:py-2 print:px-3 border border-purple-800 print:border-black text-center">Max Marks</th>
                          <th className="p-3 print:py-2 print:px-3 border border-purple-800 print:border-black text-center">Obtained Marks</th>
                          <th className="p-3 print:py-2 print:px-3 border border-purple-800 print:border-black text-center">Percentage</th>
                          <th className="p-3 print:py-2 print:px-3 border border-purple-800 print:border-black text-center">Grade</th>
                        </tr>
                      </thead>
                      <tbody>
                        {subs.map(sub => {
                          const maxM = singleRes?.totalMarksBySubject?.[sub.name] ?? sub.maxMarksByExam[transcriptMode];
                          const obtM = singleRes?.marksBySubject?.[sub.name] ?? 0;
                          const pct = maxM > 0 ? Number(((obtM / maxM) * 100).toFixed(2)) : 0;
                          const gr = calculateGrade(pct);
                          return (
                            <tr key={sub.id} className="border-b border-slate-500 print:border-black">
                              <td className="p-3 print:py-2 print:px-3 font-black text-slate-950 print:text-black border-r border-slate-500 print:border-black uppercase">{sub.name}</td>
                              <td className="p-3 print:py-2 print:px-3 text-center font-mono font-black text-slate-950 print:text-black border-r border-slate-500 print:border-black">{maxM}</td>
                              <td className="p-3 print:py-2 print:px-3 text-center font-mono font-black text-indigo-950 print:text-black border-r border-slate-500 print:border-black">
                                {singleRes?.marksBySubject?.[sub.name] !== undefined ? obtM : '—'}
                              </td>
                              <td className="p-3 print:py-2 print:px-3 text-center font-black text-slate-950 print:text-black border-r border-slate-500 print:border-black">{pct}%</td>
                              <td className="p-3 print:py-2 print:px-3 text-center font-black">
                                <span className={`px-2.5 py-0.5 rounded text-xs print:text-sm font-black border print:border-black print:text-black ${gr.color}`}>{gr.letter}</span>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>

                    <div className="grid grid-cols-2 sm:grid-cols-5 print:grid-cols-5 gap-3 bg-purple-50 print:bg-white p-4 print:p-3 rounded-xl border-2 border-purple-500 print:border-black text-sm">
                      <div>
                        <span className="text-[11px] print:text-xs font-black text-purple-900 print:text-black uppercase block">Exam Total</span>
                        <span className="text-lg print:text-[17px] font-black text-purple-950 print:text-black font-mono">
                          {singleTotals.obtained} / {singleTotals.total}
                        </span>
                      </div>
                      <div>
                        <span className="text-[11px] print:text-xs font-black text-purple-900 print:text-black uppercase block">Percentage</span>
                        <span className="text-lg print:text-[17px] font-black text-purple-950 print:text-black">{singleTotals.percentage}%</span>
                      </div>
                      <div>
                        <span className="text-[11px] print:text-xs font-black text-purple-900 print:text-black uppercase block">Grade</span>
                        <span className="text-lg print:text-[17px] font-black text-purple-900 print:text-black">{singleTotals.grade.letter}</span>
                      </div>
                      <div>
                        <span className="text-[11px] print:text-xs font-black text-purple-900 print:text-black uppercase block">Total Attendance</span>
                        <span className="text-base print:text-[16px] font-black text-emerald-900 print:text-black font-mono">
                          {getStudentAttendanceDisplay(transcriptStudent)}
                        </span>
                      </div>
                      <div>
                        <span className="text-[11px] print:text-xs font-black text-purple-900 print:text-black uppercase block">Result</span>
                        <span className={`text-base print:text-[16px] font-black print:text-black ${singleTotals.percentage >= 33 ? 'text-emerald-800' : 'text-rose-800'}`}>
                          {singleTotals.percentage >= 33 ? 'PASS' : 'NEEDS IMPROVEMENT'}
                        </span>
                      </div>
                    </div>
                  </>
                );
              })()}

              <div className="bg-amber-50/70 print:bg-white border-2 border-amber-500 print:border-black rounded-xl p-4 print:p-3 text-sm print:text-[14.5px]">
                <span className="font-black text-amber-950 print:text-black block mb-1">Teacher / Principal Remarks:</span>
                <div className="font-black text-slate-950 print:text-black">{transcriptRemarkEdit || '—'}</div>
              </div>

              <div className="pt-10 print:pt-8 grid grid-cols-3 print:grid-cols-3 gap-6 text-center text-sm print:text-[14px] text-slate-950 print:text-black">
                <div><div className="border-t-2 border-slate-800 print:border-black pt-2 w-40 mx-auto font-black uppercase">Class Teacher Sign.</div></div>
                <div><div className="border-t-2 border-slate-800 print:border-black pt-2 w-40 mx-auto font-black uppercase">Principal Sign.</div></div>
                <div><div className="border-t-2 border-slate-800 print:border-black pt-2 w-40 mx-auto font-black uppercase">P/G Sign.</div></div>
              </div>

              {/* Compact Grade Scale Footer */}
              <div className="pt-3 print:pt-2 border-t-2 border-slate-500 print:border-black text-xs sm:text-sm print:text-[12.5px] font-black text-slate-950 print:text-black flex flex-wrap items-center gap-x-3 gap-y-1">
                <span className="font-black text-slate-950 print:text-black">Grade scale:</span>
                <span>(91-100 = A1)</span>
                <span>(81-90 = A2)</span>
                <span>(71-80 = B1)</span>
                <span>(61-70 = B2)</span>
                <span>(51-60 = C1)</span>
                <span>(41-50 = C2)</span>
                <span>(33-40 = D)</span>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
