'use client';

import React, { createContext, useContext, useState, useEffect, useRef, useCallback } from 'react';
import {
  SchoolProfile,
  ClassItem,
  ClassFeeSetting,
  SubjectConfig,
  StudentExamResult,
  ExamMarkBreakdown,
  ExamCode,
  Student,
  AttendanceRecord,
  FeeRecord,
  TransferCertificate,
  LocalErpDatabase
} from '@/types/erp';

export interface AuthUserInfo {
  id: string;
  userId: string;
  fullName: string;
  role: string;
  createdAt: string;
}

interface ErpContextType {
  isLoading: boolean;
  isSaving: boolean;
  lastSavedAt: string | null;
  toastMessage: string | null;
  showToast: (msg: string) => void;

  // Auth State & Actions
  authChecked: boolean;
  hasAnyAccount: boolean;
  currentUser: AuthUserInfo | null;
  loginAccount: (userId: string, password: string) => Promise<{ ok: boolean; error?: string }>;
  registerAccount: (input: {
    fullName: string;
    userId: string;
    password: string;
    confirmPassword: string;
    role: string;
  }) => Promise<{ ok: boolean; error?: string }>;
  logoutAccount: () => Promise<void>;

  activeModule: string;
  setActiveModule: (mod: string) => void;

  // All data
  schools: SchoolProfile[];
  activeSchool: SchoolProfile | null;
  schoolClasses: ClassItem[];
  schoolFeeSettings: ClassFeeSetting[];
  schoolSubjects: SubjectConfig[];
  schoolExamResults: StudentExamResult[];
  schoolStudents: Student[];
  schoolAttendance: AttendanceRecord[];
  schoolFees: FeeRecord[];
  schoolTransferCertificates: TransferCertificate[];

  // School Actions
  addSchool: (school: Omit<SchoolProfile, 'id' | 'createdAt'>) => Promise<void>;
  updateSchool: (id: string, updates: Partial<SchoolProfile>) => Promise<void>;
  switchSchool: (id: string) => Promise<void>;
  deleteSchool: (id: string) => Promise<void>;

  // Class Actions
  addClass: (name: string, sections: string[], remarks?: string) => Promise<void>;
  updateClass: (id: string, name: string, sections: string[], remarks?: string) => Promise<void>;
  deleteClass: (id: string) => Promise<void>;
  importClasses: (rows: { name: string; sections: string[]; remarks?: string }[]) => Promise<number>;

  // Class Fee Setting Actions
  saveFeeSetting: (setting: Omit<ClassFeeSetting, 'id' | 'schoolId' | 'updatedAt'>) => Promise<void>;
  deleteFeeSetting: (id: string) => Promise<void>;
  getEffectiveFeeForStudent: (className: string, section: string) => {
    totalFee: number;
    discountAmount: number;
    netAmount: number;
    feeTitle: string;
    remarks: string;
    sourceLabel: string;
  } | null;

  // Subject & Result Actions
  addSubject: (subj: Omit<SubjectConfig, 'id' | 'schoolId'>) => Promise<void>;
  updateSubject: (id: string, updates: Partial<SubjectConfig>) => Promise<void>;
  deleteSubject: (id: string) => Promise<void>;
  addDefaultSubjectsBatch: (subjectsList: Omit<SubjectConfig, 'id' | 'schoolId'>[]) => Promise<void>;
  saveStudentExamResult: (
    studentId: string,
    examCode: ExamCode,
    marksBySubject: Record<string, number>,
    remarks?: string,
    totalMarksBySubject?: Record<string, number>,
    extra?: {
      componentsBySubject?: Record<string, ExamMarkBreakdown>;
      artCraftGrade?: string;
      rank?: string;
    }
  ) => Promise<void>;
  bulkImportExamResults: (
    examCode: ExamCode,
    entries: {
      studentId: string;
      marksBySubject: Record<string, number>;
      componentsBySubject?: Record<string, ExamMarkBreakdown>;
      artCraftGrade?: string;
      rank?: string;
      remarks?: string;
    }[]
  ) => Promise<number>;

  // Student Actions
  addStudent: (student: Omit<Student, 'id' | 'schoolId'>) => Promise<void>;
  updateStudent: (id: string, updates: Partial<Student>) => Promise<void>;
  deleteStudent: (id: string) => Promise<void>;
  importStudents: (rows: Omit<Student, 'id' | 'schoolId'>[]) => Promise<number>;

  // Attendance Actions
  setAttendanceStatus: (student: Student, date: string, status: AttendanceRecord['status'], notes?: string) => Promise<void>;
  updateAttendanceNotes: (student: Student, date: string, notes: string) => Promise<void>;
  markAllAttendance: (className: string, section: string, date: string, status: AttendanceRecord['status']) => Promise<void>;

  // Fee Actions
  addFeeRecord: (
    fee: Omit<FeeRecord, 'id' | 'schoolId'>,
    studentFeeProfile?: {
      annualFeeOverride?: number;
      feeDiscount?: number;
      previousSessionFee?: number;
      previousSessionFeeRemark?: string;
    }
  ) => Promise<void>;
  updateFeeRecord: (
    id: string,
    updates: Partial<FeeRecord>,
    studentFeeProfile?: {
      annualFeeOverride?: number;
      feeDiscount?: number;
      previousSessionFee?: number;
      previousSessionFeeRemark?: string;
    }
  ) => Promise<void>;
  deleteFeeRecord: (id: string) => Promise<void>;

  // Transfer Certificate & Dropout Actions
  addTransferCertificate: (
    tc: Omit<TransferCertificate, 'id' | 'schoolId' | 'createdAt' | 'updatedAt'>,
    markStudentInactive?: boolean
  ) => Promise<TransferCertificate | undefined>;
  updateTransferCertificate: (id: string, updates: Partial<TransferCertificate>) => Promise<void>;
  deleteTransferCertificate: (id: string) => Promise<void>;

  // File & Backup Helpers
  uploadPhoto: (file: File) => Promise<string>;
  restoreDatabase: (dbData: LocalErpDatabase) => Promise<void>;
}

const ErpContext = createContext<ErpContextType | undefined>(undefined);

export function ErpProvider({ children }: { children: React.ReactNode }) {
  const [isLoading, setIsLoading] = useState(true);
  const [authChecked, setAuthChecked] = useState(false);
  const [hasAnyAccount, setHasAnyAccount] = useState(true);
  const [currentUser, setCurrentUser] = useState<AuthUserInfo | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [lastSavedAt, setLastSavedAt] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [activeModule, setActiveModule] = useState<string>('dashboard');

  const [schools, setSchools] = useState<SchoolProfile[]>([]);
  const [activeSchoolId, setActiveSchoolId] = useState<string | null>(null);
  const [classes, setClasses] = useState<ClassItem[]>([]);
  const [feeSettings, setFeeSettings] = useState<ClassFeeSetting[]>([]);
  const [subjects, setSubjects] = useState<SubjectConfig[]>([]);
  const [examResults, setExamResults] = useState<StudentExamResult[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [attendance, setAttendance] = useState<AttendanceRecord[]>([]);
  const [fees, setFees] = useState<FeeRecord[]>([]);
  const [transferCertificates, setTransferCertificates] = useState<TransferCertificate[]>([]);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage(prev => (prev === msg ? null : prev));
    }, 3500);
  };

  const loadDatabaseFromDisk = async () => {
    try {
      setIsLoading(true);
      const res = await fetch('/api/data', { cache: 'no-store' });
      const json = await res.json();
      if (json.success && json.data) {
        const d: LocalErpDatabase = json.data;
        setSchools(d.schools || []);
        setActiveSchoolId(d.activeSchoolId || (d.schools?.[0]?.id ?? null));
        setClasses(d.classes || []);
        setFeeSettings(d.feeSettings || []);
        setSubjects(d.subjects || []);
        setExamResults(d.examResults || []);
        setStudents(d.students || []);
        setAttendance(d.attendance || []);
        setFees(d.fees || []);
        setTransferCertificates(d.transferCertificates || []);
        if (d.lastSavedAt) {
          setLastSavedAt(new Date(d.lastSavedAt).toLocaleTimeString());
        }
      }
    } catch (err) {
      console.error('Failed to load local database:', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    async function initAuthAndLoad() {
      try {
        const authRes = await fetch('/api/auth/me', { cache: 'no-store' });
        const authJson = await authRes.json();
        setHasAnyAccount(Boolean(authJson.hasAnyAccount));
        if (authJson.authenticated && authJson.user) {
          setCurrentUser(authJson.user);
          await loadDatabaseFromDisk();
        } else {
          setCurrentUser(null);
          setIsLoading(false);
        }
      } catch (err) {
        console.error('Failed to check auth session:', err);
        setIsLoading(false);
      } finally {
        setAuthChecked(true);
      }
    }
    initAuthAndLoad();
  }, []);

  const loginAccount = async (userId: string, password: string): Promise<{ ok: boolean; error?: string }> => {
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId, password })
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        return { ok: false, error: json.error || 'Invalid User ID or Password.' };
      }
      setCurrentUser(json.user);
      setHasAnyAccount(true);
      await loadDatabaseFromDisk();
      showToast(`Welcome back, ${json.user.fullName}!`);
      return { ok: true };
    } catch {
      return { ok: false, error: 'Network error while signing in.' };
    }
  };

  const registerAccount = async (input: {
    fullName: string;
    userId: string;
    password: string;
    confirmPassword: string;
    role: string;
  }): Promise<{ ok: boolean; error?: string }> => {
    try {
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(input)
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        return { ok: false, error: json.error || 'Could not create account.' };
      }
      setCurrentUser(json.user);
      setHasAnyAccount(true);
      await loadDatabaseFromDisk();
      showToast(`Account "${json.user.userId}" registered & signed in!`);
      return { ok: true };
    } catch {
      return { ok: false, error: 'Network error while registering account.' };
    }
  };

  const logoutAccount = useCallback(async (reasonMsg?: string) => {
    try {
      await fetch('/api/auth/logout', { method: 'POST' });
    } finally {
      setCurrentUser(null);
      setSchools([]);
      setClasses([]);
      setFeeSettings([]);
      setSubjects([]);
      setExamResults([]);
      setStudents([]);
      setAttendance([]);
      setFees([]);
      setTransferCertificates([]);
      showToast(typeof reasonMsg === 'string' && reasonMsg ? reasonMsg : 'Signed out safely.');
    }
  }, []);

  // Auto-logout after 10 minutes of user inactivity
  const lastActivityRef = useRef<number>(0);
  const idleWarnedRef = useRef<boolean>(false);

  useEffect(() => {
    if (!currentUser) return;

    const IDLE_TIMEOUT_MS = 10 * 60 * 1000; // 10 minutes
    const IDLE_WARN_MS = 9 * 60 * 1000; // 9 minutes

    lastActivityRef.current = Date.now();
    idleWarnedRef.current = false;

    const markActive = () => {
      lastActivityRef.current = Date.now();
      idleWarnedRef.current = false;
    };

    const checkIdle = () => {
      const elapsed = Date.now() - lastActivityRef.current;
      if (elapsed >= IDLE_TIMEOUT_MS) {
        clearInterval(intervalId);
        logoutAccount('Session logged out automatically after 10 minutes of inactivity.');
      } else if (elapsed >= IDLE_WARN_MS && !idleWarnedRef.current) {
        idleWarnedRef.current = true;
        showToast('No activity detected: logging out automatically in 1 minute.');
      }
    };

    const events: (keyof WindowEventMap)[] = [
      'mousemove',
      'mousedown',
      'keydown',
      'scroll',
      'touchstart',
      'click'
    ];
    events.forEach(ev => window.addEventListener(ev, markActive, { passive: true }));
    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        checkIdle();
      }
    };
    document.addEventListener('visibilitychange', onVisibilityChange);

    const intervalId = setInterval(checkIdle, 15000);

    return () => {
      clearInterval(intervalId);
      events.forEach(ev => window.removeEventListener(ev, markActive));
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [currentUser, logoutAccount]);

  const persistToDisk = async (partial: Partial<LocalErpDatabase>) => {
    try {
      setIsSaving(true);
      const res = await fetch('/api/data', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ data: partial })
      });
      const json = await res.json();
      if (json.success) {
        setLastSavedAt(new Date().toLocaleTimeString());
      }
    } catch (err) {
      console.error('Auto-save failed:', err);
      showToast('Warning: Could not auto-save to computer disk.');
    } finally {
      setIsSaving(false);
    }
  };

  const activeSchool = schools.find(s => s.id === activeSchoolId) || schools[0] || null;
  const currentSchoolId = activeSchool?.id || '';

  const schoolClasses = classes.filter(c => c.schoolId === currentSchoolId);
  const schoolFeeSettings = feeSettings.filter(fs => fs.schoolId === currentSchoolId);
  const schoolSubjects = subjects.filter(sub => sub.schoolId === currentSchoolId);
  const schoolExamResults = examResults.filter(er => er.schoolId === currentSchoolId);
  const schoolStudents = students.filter(s => s.schoolId === currentSchoolId);
  const schoolAttendance = attendance.filter(a => a.schoolId === currentSchoolId);
  const schoolFees = fees.filter(f => f.schoolId === currentSchoolId);
  const schoolTransferCertificates = transferCertificates.filter(tc => tc.schoolId === currentSchoolId);

  // School CRUD
  const addSchool = async (data: Omit<SchoolProfile, 'id' | 'createdAt'>) => {
    const newSchool: SchoolProfile = {
      ...data,
      id: `sch-${Date.now()}`,
      createdAt: new Date().toISOString()
    };
    const updatedSchools = [...schools, newSchool];
    setSchools(updatedSchools);
    setActiveSchoolId(newSchool.id);
    setActiveModule('dashboard');
    await persistToDisk({ schools: updatedSchools, activeSchoolId: newSchool.id });
    showToast(`School "${newSchool.name}" created & saved!`);
  };

  const updateSchool = async (id: string, updates: Partial<SchoolProfile>) => {
    const updatedSchools = schools.map(s => (s.id === id ? { ...s, ...updates } : s));
    setSchools(updatedSchools);
    await persistToDisk({ schools: updatedSchools });
    showToast('Saved automatically to computer.');
  };

  const switchSchool = async (id: string) => {
    setActiveSchoolId(id);
    setActiveModule('dashboard');
    await persistToDisk({ activeSchoolId: id });
    const found = schools.find(s => s.id === id);
    if (found) showToast(`Switched to ${found.name}`);
  };

  const deleteSchool = async (id: string) => {
    const updatedSchools = schools.filter(s => s.id !== id);
    const updatedClasses = classes.filter(c => c.schoolId !== id);
    const updatedFeeSettings = feeSettings.filter(fs => fs.schoolId !== id);
    const updatedSubjects = subjects.filter(sub => sub.schoolId !== id);
    const updatedResults = examResults.filter(er => er.schoolId !== id);
    const updatedStudents = students.filter(s => s.schoolId !== id);
    const updatedAttendance = attendance.filter(a => a.schoolId !== id);
    const updatedFees = fees.filter(f => f.schoolId !== id);
    const updatedTcs = transferCertificates.filter(tc => tc.schoolId !== id);
    const nextActiveId = updatedSchools[0]?.id ?? null;

    setSchools(updatedSchools);
    setClasses(updatedClasses);
    setFeeSettings(updatedFeeSettings);
    setSubjects(updatedSubjects);
    setExamResults(updatedResults);
    setStudents(updatedStudents);
    setAttendance(updatedAttendance);
    setFees(updatedFees);
    setTransferCertificates(updatedTcs);
    setActiveSchoolId(nextActiveId);

    await persistToDisk({
      schools: updatedSchools,
      activeSchoolId: nextActiveId,
      classes: updatedClasses,
      feeSettings: updatedFeeSettings,
      subjects: updatedSubjects,
      examResults: updatedResults,
      students: updatedStudents,
      attendance: updatedAttendance,
      fees: updatedFees,
      transferCertificates: updatedTcs
    });
    showToast('School deleted from computer.');
  };

  // Class CRUD
  const addClass = async (name: string, sections: string[], remarks?: string) => {
    if (!currentSchoolId) return;
    const newClass: ClassItem = {
      id: `cls-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      schoolId: currentSchoolId,
      name: name.trim(),
      sections: sections.map(s => s.trim()).filter(Boolean),
      remarks: remarks?.trim() || '',
      createdAt: new Date().toISOString()
    };
    const updated = [...classes, newClass];
    setClasses(updated);
    await persistToDisk({ classes: updated });
    showToast(`Class "${newClass.name}" added & saved.`);
  };

  const updateClass = async (id: string, name: string, sections: string[], remarks?: string) => {
    const updated = classes.map(c =>
      c.id === id
        ? {
            ...c,
            name: name.trim(),
            sections: sections.map(s => s.trim()).filter(Boolean),
            remarks: remarks !== undefined ? remarks.trim() : c.remarks
          }
        : c
    );
    setClasses(updated);
    await persistToDisk({ classes: updated });
    showToast(`Class "${name}" updated & saved.`);
  };

  const deleteClass = async (id: string) => {
    const updated = classes.filter(c => c.id !== id);
    setClasses(updated);
    await persistToDisk({ classes: updated });
    showToast('Class removed.');
  };

  const importClasses = async (rows: { name: string; sections: string[]; remarks?: string }[]): Promise<number> => {
    if (!currentSchoolId) return 0;
    const updated = [...classes];
    let addedCount = 0;

    rows.forEach((r, idx) => {
      const cleanName = r.name.trim();
      if (!cleanName) return;
      const cleanSections = r.sections.map(s => s.trim().toUpperCase()).filter(Boolean);
      const existingIdx = updated.findIndex(
        c => c.schoolId === currentSchoolId && c.name.toLowerCase() === cleanName.toLowerCase()
      );
      if (existingIdx >= 0) {
        const mergedSections = Array.from(new Set([...updated[existingIdx].sections, ...(cleanSections.length ? cleanSections : ['A'])]));
        updated[existingIdx] = {
          ...updated[existingIdx],
          sections: mergedSections,
          remarks: r.remarks?.trim() || updated[existingIdx].remarks
        };
      } else {
        updated.push({
          id: `cls-${Date.now()}-${idx}-${Math.floor(Math.random() * 1000)}`,
          schoolId: currentSchoolId,
          name: cleanName,
          sections: cleanSections.length ? cleanSections : ['A'],
          remarks: r.remarks?.trim() || '',
          createdAt: new Date().toISOString()
        });
        addedCount++;
      }
    });

    setClasses(updated);
    await persistToDisk({ classes: updated });
    showToast(`Imported ${rows.length} classes (${addedCount} new) & saved to computer!`);
    return rows.length;
  };

  // Class Fee Settings
  const saveFeeSetting = async (setting: Omit<ClassFeeSetting, 'id' | 'schoolId' | 'updatedAt'>) => {
    if (!currentSchoolId) return;
    const existingIdx = feeSettings.findIndex(
      fs =>
        fs.schoolId === currentSchoolId &&
        fs.className.toLowerCase() === setting.className.toLowerCase() &&
        fs.section.toUpperCase() === setting.section.toUpperCase()
    );

    let updated: ClassFeeSetting[];
    if (existingIdx >= 0) {
      updated = feeSettings.map((fs, i) =>
        i === existingIdx ? { ...fs, ...setting, updatedAt: new Date().toISOString() } : fs
      );
    } else {
      const created: ClassFeeSetting = {
        ...setting,
        id: `fset-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        schoolId: currentSchoolId,
        updatedAt: new Date().toISOString()
      };
      updated = [created, ...feeSettings];
    }

    setFeeSettings(updated);
    await persistToDisk({ feeSettings: updated });
    showToast(`Fee setting for ${setting.className} (${setting.section}) saved!`);
  };

  const deleteFeeSetting = async (id: string) => {
    const updated = feeSettings.filter(fs => fs.id !== id);
    setFeeSettings(updated);
    await persistToDisk({ feeSettings: updated });
    showToast('Fee setting removed.');
  };

  const getEffectiveFeeForStudent = (className: string, section: string) => {
    if (!className) return null;
    const exact = schoolFeeSettings.find(
      fs =>
        fs.className.toLowerCase() === className.toLowerCase() &&
        fs.section.toUpperCase() === (section || '').toUpperCase()
    );
    const fallback = schoolFeeSettings.find(
      fs =>
        fs.className.toLowerCase() === className.toLowerCase() &&
        fs.section.toUpperCase() === 'ALL'
    );
    const matched = exact || fallback;
    if (!matched) return null;

    const discountAmount =
      matched.discountType === 'percent'
        ? Math.round((matched.totalFee * matched.discountValue) / 100)
        : matched.discountValue;

    const netAmount = Math.max(0, matched.totalFee - discountAmount);

    return {
      totalFee: matched.totalFee,
      discountAmount,
      netAmount,
      feeTitle: matched.feeTitle || 'Tuition Fee',
      remarks: matched.remarks || '',
      sourceLabel: exact ? `${matched.className} - Sec ${matched.section}` : `${matched.className} (All Sections)`
    };
  };

  // Subjects & Exam Results
  const addSubject = async (subj: Omit<SubjectConfig, 'id' | 'schoolId'>) => {
    if (!currentSchoolId) return;
    const newSubj: SubjectConfig = {
      ...subj,
      id: `sub-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      schoolId: currentSchoolId
    };
    const updated = [...subjects, newSubj];
    setSubjects(updated);
    await persistToDisk({ subjects: updated });
    showToast(`Subject "${newSubj.name}" added & saved.`);
  };

  const updateSubject = async (id: string, updates: Partial<SubjectConfig>) => {
    const updated = subjects.map(s => (s.id === id ? { ...s, ...updates } : s));
    setSubjects(updated);
    await persistToDisk({ subjects: updated });
    showToast('Subject settings updated & saved.');
  };

  const deleteSubject = async (id: string) => {
    const updated = subjects.filter(s => s.id !== id);
    setSubjects(updated);
    await persistToDisk({ subjects: updated });
    showToast('Subject removed.');
  };

  const addDefaultSubjectsBatch = async (subjectsList: Omit<SubjectConfig, 'id' | 'schoolId'>[]) => {
    if (!currentSchoolId) return;
    const updated = [...subjects];
    subjectsList.forEach((s, idx) => {
      const exists = updated.some(
        existing =>
          existing.schoolId === currentSchoolId &&
          existing.name.toLowerCase() === s.name.toLowerCase() &&
          existing.className.toLowerCase() === s.className.toLowerCase()
      );
      if (!exists) {
        updated.push({
          ...s,
          id: `sub-${Date.now()}-${idx}-${Math.floor(Math.random() * 1000)}`,
          schoolId: currentSchoolId
        });
      }
    });
    setSubjects(updated);
    await persistToDisk({ subjects: updated });
    showToast('Subjects added & saved to computer!');
  };

  const saveStudentExamResult = async (
    studentId: string,
    examCode: ExamCode,
    marksBySubject: Record<string, number>,
    remarks?: string,
    totalMarksBySubject?: Record<string, number>,
    extra?: {
      componentsBySubject?: Record<string, ExamMarkBreakdown>;
      artCraftGrade?: string;
      rank?: string;
    }
  ) => {
    if (!currentSchoolId) return;
    const idx = examResults.findIndex(
      r => r.schoolId === currentSchoolId && r.studentId === studentId && r.examCode === examCode
    );

    let updated: StudentExamResult[];
    if (idx >= 0) {
      updated = examResults.map((r, i) =>
        i === idx
          ? {
              ...r,
              marksBySubject: { ...r.marksBySubject, ...marksBySubject },
              componentsBySubject: extra?.componentsBySubject
                ? { ...(r.componentsBySubject || {}), ...extra.componentsBySubject }
                : r.componentsBySubject,
              totalMarksBySubject: totalMarksBySubject ?? r.totalMarksBySubject,
              artCraftGrade: extra?.artCraftGrade !== undefined ? extra.artCraftGrade : r.artCraftGrade,
              rank: extra?.rank !== undefined ? extra.rank : r.rank,
              remarks: remarks !== undefined ? remarks : r.remarks,
              updatedAt: new Date().toISOString()
            }
          : r
      );
    } else {
      const created: StudentExamResult = {
        id: `res-${studentId}-${examCode}-${Date.now()}`,
        schoolId: currentSchoolId,
        studentId,
        examCode,
        marksBySubject,
        componentsBySubject: extra?.componentsBySubject,
        totalMarksBySubject,
        artCraftGrade: extra?.artCraftGrade,
        rank: extra?.rank,
        remarks: remarks || '',
        updatedAt: new Date().toISOString()
      };
      updated = [...examResults, created];
    }

    setExamResults(updated);
    await persistToDisk({ examResults: updated });
    showToast('Exam marks saved automatically!');
  };

  const bulkImportExamResults = async (
    examCode: ExamCode,
    entries: {
      studentId: string;
      marksBySubject: Record<string, number>;
      componentsBySubject?: Record<string, ExamMarkBreakdown>;
      artCraftGrade?: string;
      rank?: string;
      remarks?: string;
    }[]
  ): Promise<number> => {
    if (!currentSchoolId) return 0;
    const updated = [...examResults];

    entries.forEach((entry, idx) => {
      const existingIdx = updated.findIndex(
        r => r.schoolId === currentSchoolId && r.studentId === entry.studentId && r.examCode === examCode
      );
      if (existingIdx >= 0) {
        updated[existingIdx] = {
          ...updated[existingIdx],
          marksBySubject: { ...updated[existingIdx].marksBySubject, ...entry.marksBySubject },
          componentsBySubject: entry.componentsBySubject
            ? { ...(updated[existingIdx].componentsBySubject || {}), ...entry.componentsBySubject }
            : updated[existingIdx].componentsBySubject,
          artCraftGrade: entry.artCraftGrade || updated[existingIdx].artCraftGrade,
          rank: entry.rank || updated[existingIdx].rank,
          remarks: entry.remarks !== undefined && entry.remarks !== '' ? entry.remarks : updated[existingIdx].remarks,
          updatedAt: new Date().toISOString()
        };
      } else {
        updated.push({
          id: `res-${entry.studentId}-${examCode}-${Date.now()}-${idx}`,
          schoolId: currentSchoolId,
          studentId: entry.studentId,
          examCode,
          marksBySubject: entry.marksBySubject,
          componentsBySubject: entry.componentsBySubject,
          artCraftGrade: entry.artCraftGrade,
          rank: entry.rank,
          remarks: entry.remarks || '',
          updatedAt: new Date().toISOString()
        });
      }
    });

    setExamResults(updated);
    await persistToDisk({ examResults: updated });
    showToast(`Imported marks for ${entries.length} students & saved to computer!`);
    return entries.length;
  };

  // Student CRUD
  const addStudent = async (data: Omit<Student, 'id' | 'schoolId'>) => {
    if (!currentSchoolId) return;
    const newStudent: Student = {
      ...data,
      id: `stu-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      schoolId: currentSchoolId
    };
    const updated = [newStudent, ...students];
    setStudents(updated);
    await persistToDisk({ students: updated });
    showToast(`Student "${newStudent.name}" saved automatically!`);
  };

  const updateStudent = async (id: string, updates: Partial<Student>) => {
    const updated = students.map(s => (s.id === id ? { ...s, ...updates } : s));
    setStudents(updated);
    await persistToDisk({ students: updated });
    showToast('Student details updated & saved!');
  };

  const deleteStudent = async (id: string) => {
    const updated = students.filter(s => s.id !== id);
    setStudents(updated);
    await persistToDisk({ students: updated });
    showToast('Student deleted.');
  };

  const importStudents = async (rows: Omit<Student, 'id' | 'schoolId'>[]): Promise<number> => {
    if (!currentSchoolId) return 0;
    const created: Student[] = rows.map((r, idx) => ({
      ...r,
      id: `stu-${Date.now()}-${idx}-${Math.floor(Math.random() * 1000)}`,
      schoolId: currentSchoolId
    }));
    const updated = [...created, ...students];
    setStudents(updated);
    await persistToDisk({ students: updated });
    showToast(`Imported ${created.length} students & saved to computer!`);
    return created.length;
  };

  // Attendance
  const setAttendanceStatus = async (
    student: Student,
    date: string,
    status: AttendanceRecord['status'],
    notes?: string
  ) => {
    if (!currentSchoolId) return;
    const existingIndex = attendance.findIndex(
      a => a.schoolId === currentSchoolId && a.studentId === student.id && a.date === date
    );

    let updated: AttendanceRecord[];
    if (existingIndex >= 0) {
      updated = attendance.map((a, idx) =>
        idx === existingIndex ? { ...a, status, notes: notes !== undefined ? notes : a.notes } : a
      );
    } else {
      const rec: AttendanceRecord = {
        id: `att-${student.id}-${date}`,
        schoolId: currentSchoolId,
        studentId: student.id,
        studentName: student.name,
        admissionNo: student.admissionNo,
        className: student.className,
        section: student.section,
        date,
        status,
        notes: notes || ''
      };
      updated = [rec, ...attendance];
    }

    setAttendance(updated);
    await persistToDisk({ attendance: updated });
  };

  const updateAttendanceNotes = async (student: Student, date: string, notes: string) => {
    if (!currentSchoolId) return;
    const existingIndex = attendance.findIndex(
      a => a.schoolId === currentSchoolId && a.studentId === student.id && a.date === date
    );

    let updated: AttendanceRecord[];
    if (existingIndex >= 0) {
      updated = attendance.map((a, idx) => (idx === existingIndex ? { ...a, notes } : a));
    } else {
      const rec: AttendanceRecord = {
        id: `att-${student.id}-${date}`,
        schoolId: currentSchoolId,
        studentId: student.id,
        studentName: student.name,
        admissionNo: student.admissionNo,
        className: student.className,
        section: student.section,
        date,
        status: 'Present',
        notes
      };
      updated = [rec, ...attendance];
    }

    setAttendance(updated);
    await persistToDisk({ attendance: updated });
  };

  const markAllAttendance = async (
    className: string,
    section: string,
    date: string,
    status: AttendanceRecord['status']
  ) => {
    if (!currentSchoolId) return;
    const targets = schoolStudents.filter(
      s => s.className === className && (!section || section === 'All' || s.section === section)
    );
    const targetIds = new Set(targets.map(t => t.id));

    const existingNotes = new Map<string, string>();
    attendance.forEach(a => {
      if (a.schoolId === currentSchoolId && a.date === date && targetIds.has(a.studentId) && a.notes) {
        existingNotes.set(a.studentId, a.notes);
      }
    });

    const remaining = attendance.filter(
      a => !(a.schoolId === currentSchoolId && a.date === date && targetIds.has(a.studentId))
    );

    const newRecs: AttendanceRecord[] = targets.map(s => ({
      id: `att-${s.id}-${date}`,
      schoolId: currentSchoolId,
      studentId: s.id,
      studentName: s.name,
      admissionNo: s.admissionNo,
      className: s.className,
      section: s.section,
      date,
      status,
      notes: existingNotes.get(s.id) || ''
    }));

    const updated = [...newRecs, ...remaining];
    setAttendance(updated);
    await persistToDisk({ attendance: updated });
    showToast(`Marked ${targets.length} students as ${status} & saved.`);
  };

  // Fees
  const addFeeRecord = async (
    data: Omit<FeeRecord, 'id' | 'schoolId'>,
    studentFeeProfile?: {
      annualFeeOverride?: number;
      feeDiscount?: number;
      previousSessionFee?: number;
      previousSessionFeeRemark?: string;
    }
  ) => {
    if (!currentSchoolId) return;
    const newFee: FeeRecord = {
      ...data,
      id: `fee-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      schoolId: currentSchoolId
    };
    const updatedFees = [newFee, ...fees];
    setFees(updatedFees);

    let updatedStudents = students;
    if (studentFeeProfile && data.studentId) {
      updatedStudents = students.map(s =>
        s.id === data.studentId ? { ...s, ...studentFeeProfile } : s
      );
      setStudents(updatedStudents);
      await persistToDisk({ fees: updatedFees, students: updatedStudents });
    } else {
      await persistToDisk({ fees: updatedFees });
    }
    showToast(`Receipt ${newFee.receiptNo} saved automatically!`);
  };

  const updateFeeRecord = async (
    id: string,
    updates: Partial<FeeRecord>,
    studentFeeProfile?: {
      annualFeeOverride?: number;
      feeDiscount?: number;
      previousSessionFee?: number;
      previousSessionFeeRemark?: string;
    }
  ) => {
    const existing = fees.find(f => f.id === id);
    const updatedFees = fees.map(f => (f.id === id ? { ...f, ...updates } : f));
    setFees(updatedFees);

    const targetStudentId = updates.studentId || existing?.studentId;
    if (studentFeeProfile && targetStudentId) {
      const updatedStudents = students.map(s =>
        s.id === targetStudentId ? { ...s, ...studentFeeProfile } : s
      );
      setStudents(updatedStudents);
      await persistToDisk({ fees: updatedFees, students: updatedStudents });
    } else {
      await persistToDisk({ fees: updatedFees });
    }
    showToast('Fee receipt updated & saved!');
  };

  const deleteFeeRecord = async (id: string) => {
    const updated = fees.filter(f => f.id !== id);
    setFees(updated);
    await persistToDisk({ fees: updated });
    showToast('Fee receipt deleted.');
  };

  // Transfer Certificates & Dropouts
  const addTransferCertificate = async (
    data: Omit<TransferCertificate, 'id' | 'schoolId' | 'createdAt' | 'updatedAt'>,
    markStudentInactive = true
  ) => {
    if (!currentSchoolId) return undefined;
    const now = new Date().toISOString();
    const newTc: TransferCertificate = {
      ...data,
      id: `tc-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      schoolId: currentSchoolId,
      createdAt: now,
      updatedAt: now
    };
    const updatedTcs = [newTc, ...transferCertificates];
    setTransferCertificates(updatedTcs);

    let updatedStudents = students;
    if (markStudentInactive && data.studentId) {
      updatedStudents = students.map(s =>
        s.id === data.studentId
          ? {
              ...s,
              status: 'Inactive',
              tc: data.serialNo ? `TC-${data.serialNo}` : data.recordType === 'DROPOUT' ? 'DROPOUT' : 'Issued'
            }
          : s
      );
      setStudents(updatedStudents);
    }

    await persistToDisk({ transferCertificates: updatedTcs, students: updatedStudents });
    showToast(
      data.recordType === 'DROPOUT'
        ? `Dropout / TC record saved for ${data.pupilName}!`
        : `Transfer Certificate (Sl. No. ${data.serialNo || 'New'}) saved!`
    );
    return newTc;
  };

  const updateTransferCertificate = async (id: string, updates: Partial<TransferCertificate>) => {
    const updated = transferCertificates.map(tc =>
      tc.id === id ? { ...tc, ...updates, updatedAt: new Date().toISOString() } : tc
    );
    setTransferCertificates(updated);
    await persistToDisk({ transferCertificates: updated });
    showToast('Transfer Certificate updated & saved!');
  };

  const deleteTransferCertificate = async (id: string) => {
    const updated = transferCertificates.filter(tc => tc.id !== id);
    setTransferCertificates(updated);
    await persistToDisk({ transferCertificates: updated });
    showToast('TC / Dropout record removed.');
  };

  // Photo Upload
  const uploadPhoto = async (file: File): Promise<string> => {
    const form = new FormData();
    form.append('file', file);
    const res = await fetch('/api/upload', {
      method: 'POST',
      body: form
    });
    const json = await res.json();
    if (!json.success || !json.url) {
      throw new Error(json.error || 'Upload failed');
    }
    return json.url;
  };

  // Restore full DB
  const restoreDatabase = async (dbData: LocalErpDatabase) => {
    setSchools(dbData.schools || []);
    setActiveSchoolId(dbData.activeSchoolId || dbData.schools?.[0]?.id || null);
    setClasses(dbData.classes || []);
    setFeeSettings(dbData.feeSettings || []);
    setSubjects(dbData.subjects || []);
    setExamResults(dbData.examResults || []);
    setStudents(dbData.students || []);
    setAttendance(dbData.attendance || []);
    setFees(dbData.fees || []);
    setTransferCertificates(dbData.transferCertificates || []);
    await persistToDisk(dbData);
    showToast('Backup restored & saved to computer!');
  };

  return (
    <ErpContext.Provider
      value={{
        isLoading,
        isSaving,
        lastSavedAt,
        toastMessage,
        showToast,
        authChecked,
        hasAnyAccount,
        currentUser,
        loginAccount,
        registerAccount,
        logoutAccount,
        activeModule,
        setActiveModule,
        schools,
        activeSchool,
        schoolClasses,
        schoolFeeSettings,
        schoolSubjects,
        schoolExamResults,
        schoolStudents,
        schoolAttendance,
        schoolFees,
        schoolTransferCertificates,
        addSchool,
        updateSchool,
        switchSchool,
        deleteSchool,
        addClass,
        updateClass,
        deleteClass,
        importClasses,
        saveFeeSetting,
        deleteFeeSetting,
        getEffectiveFeeForStudent,
        addSubject,
        updateSubject,
        deleteSubject,
        addDefaultSubjectsBatch,
        saveStudentExamResult,
        bulkImportExamResults,
        addStudent,
        updateStudent,
        deleteStudent,
        importStudents,
        setAttendanceStatus,
        updateAttendanceNotes,
        markAllAttendance,
        addFeeRecord,
        updateFeeRecord,
        deleteFeeRecord,
        addTransferCertificate,
        updateTransferCertificate,
        deleteTransferCertificate,
        uploadPhoto,
        restoreDatabase
      }}
    >
      {children}
    </ErpContext.Provider>
  );
}

export function useErp() {
  const ctx = useContext(ErpContext);
  if (!ctx) throw new Error('useErp must be used inside ErpProvider');
  return ctx;
}
