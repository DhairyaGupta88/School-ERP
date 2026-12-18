'use client';

import React, { useState } from 'react';
import { useErp } from '@/context/ErpContext';
import { FeeRecord, Student, ClassFeeSetting } from '@/types/erp';
import {
  Plus,
  Search,
  Download,
  Receipt,
  Printer,
  Trash2,
  Edit2,
  X,
  Settings2,
  Users,
  CheckCircle2,
  Percent,
  IndianRupee,
  MessageSquare,
  User,
  History
} from 'lucide-react';
import { getClassColor, getSectionBadgeColor } from '@/lib/colors';

export function FeesModule() {
  const {
    activeSchool,
    schoolClasses,
    schoolFeeSettings,
    schoolStudents,
    schoolFees,
    saveFeeSetting,
    deleteFeeSetting,
    getEffectiveFeeForStudent,
    addFeeRecord,
    updateFeeRecord,
    deleteFeeRecord,
    updateStudent,
    showToast
  } = useErp();

  const currency = activeSchool?.currencySymbol || '₹';

  const [activeTab, setActiveTab] = useState<'students' | 'previous' | 'receipts' | 'settings'>('students');
  const [searchQuery, setSearchQuery] = useState('');
  const [filterClass, setFilterClass] = useState('All');
  const [filterSection, setFilterSection] = useState('All');
  const [filterStatus, setFilterStatus] = useState('All');

  // Inline edits for individual student annual fee, discount & previous session balance in ledger
  const [feeDrafts, setFeeDrafts] = useState<
    Record<string, { total?: string; discount?: string; prevFee?: string; prevRemark?: string }>
  >({});
  // Clickable student details modal inside Fees section
  const [detailStudentId, setDetailStudentId] = useState<string | null>(null);
  const detailStudent = schoolStudents.find(s => s.id === detailStudentId) || null;

  // Collect / Edit Receipt Modal
  const [showReceiptModal, setShowReceiptModal] = useState(false);
  const [editingFee, setEditingFee] = useState<FeeRecord | null>(null);
  const [printFee, setPrintFee] = useState<FeeRecord | null>(null);

  const [receiptForm, setReceiptForm] = useState({
    studentId: '',
    receiptNo: '',
    feeType: 'Tuition Fee',
    totalAmount: 0,
    discountType: 'amount' as 'amount' | 'percent',
    discountValue: 0,
    previousSessionFee: 0,
    previousSessionFeeRemark: '',
    paidAmount: 0,
    paymentDate: new Date().toISOString().split('T')[0],
    paymentMode: 'Cash' as FeeRecord['paymentMode'],
    remarks: ''
  });

  // Class & Section Fee Setting Form
  const [settingForm, setSettingForm] = useState({
    className: schoolClasses[0]?.name || '',
    section: 'ALL',
    feeTitle: 'Annual Academic Fee',
    totalFee: 0,
    discountType: 'amount' as 'amount' | 'percent',
    discountValue: 0,
    remarks: ''
  });

  const filterClassObj = schoolClasses.find(c => c.name === filterClass);
  const filterSections = filterClassObj?.sections || [];

  const settingClassObj = schoolClasses.find(c => c.name === settingForm.className);
  const settingSections = settingClassObj?.sections || [];

  // Helper: compute student's full fee summary across all receipts + individual overrides + class/section setting
  const getStudentFeeSummary = (student: Student) => {
    const receipts = schoolFees.filter(f => f.studentId === student.id);
    const totalPaid = receipts.reduce((sum, r) => sum + (r.paidAmount || 0), 0);
    const effective = getEffectiveFeeForStudent(student.className, student.section);

    const latestReceipt = receipts[0];
    const draft = feeDrafts[student.id];

    const baseTotalFee =
      student.annualFeeOverride !== undefined
        ? student.annualFeeOverride
        : effective
        ? effective.totalFee
        : latestReceipt?.totalAmount || 0;

    const receiptMaxDiscount = receipts.reduce((max, r) => Math.max(max, r.discountAmount || 0), 0);
    const baseDiscountAmount =
      student.feeDiscount !== undefined
        ? student.feeDiscount
        : receiptMaxDiscount > 0
        ? receiptMaxDiscount
        : effective?.discountAmount || 0;

    const totalFee =
      draft?.total !== undefined ? Math.max(0, Number(draft.total) || 0) : baseTotalFee;
    const discountAmount =
      draft?.discount !== undefined ? Math.max(0, Number(draft.discount) || 0) : baseDiscountAmount;
    const prevSessionFee =
      draft?.prevFee !== undefined
        ? Math.max(0, Number(draft.prevFee) || 0)
        : Math.max(0, student.previousSessionFee || 0);
    const prevSessionRemark =
      draft?.prevRemark !== undefined ? draft.prevRemark : student.previousSessionFeeRemark || '';

    const currentYearNet = Math.max(0, totalFee - discountAmount);
    const netPayable = currentYearNet + prevSessionFee;
    const balance = Math.max(0, netPayable - totalPaid);

    let status: 'Paid' | 'Partial' | 'Pending' | 'Not Set' = 'Not Set';
    if (netPayable === 0 && totalPaid === 0) {
      status = 'Not Set';
    } else if (totalPaid >= netPayable && netPayable > 0) {
      status = 'Paid';
    } else if (totalPaid > 0) {
      status = 'Partial';
    } else {
      status = 'Pending';
    }

    const latestRemark =
      latestReceipt?.remarks || prevSessionRemark || student.remarks || effective?.remarks || '';

    return {
      receipts,
      latestReceipt,
      totalFee,
      discountAmount,
      prevSessionFee,
      prevSessionRemark,
      currentYearNet,
      netPayable,
      totalPaid,
      balance,
      status,
      latestRemark,
      feeTitle: effective?.feeTitle || latestReceipt?.feeType || 'Annual Academic Fee'
    };
  };

  const commitInlineStudentFee = async (
    student: Student,
    field: 'total' | 'discount' | 'prevFee' | 'prevRemark',
    rawValue: string
  ) => {
    setFeeDrafts(prev => {
      const next = { ...prev };
      if (next[student.id]) {
        const copy = { ...next[student.id] };
        delete copy[field];
        if (!copy.total && !copy.discount && !copy.prevFee && copy.prevRemark === undefined) {
          delete next[student.id];
        } else {
          next[student.id] = copy;
        }
      }
      return next;
    });

    if (field === 'total') {
      const cleanNum = Math.max(0, Number(rawValue) || 0);
      if (student.annualFeeOverride !== cleanNum) {
        await updateStudent(student.id, { annualFeeOverride: cleanNum });
      }
    } else if (field === 'discount') {
      const cleanNum = Math.max(0, Number(rawValue) || 0);
      if (student.feeDiscount !== cleanNum) {
        await updateStudent(student.id, { feeDiscount: cleanNum });
      }
    } else if (field === 'prevFee') {
      const cleanNum = Math.max(0, Number(rawValue) || 0);
      if ((student.previousSessionFee || 0) !== cleanNum) {
        await updateStudent(student.id, { previousSessionFee: cleanNum });
      }
    } else {
      const cleanText = rawValue.trim();
      if ((student.previousSessionFeeRemark || '') !== cleanText) {
        await updateStudent(student.id, { previousSessionFeeRemark: cleanText });
      }
    }
  };

  // Filtered Students for All-Students Ledger
  const filteredStudentRows = schoolStudents
    .map(student => ({ student, summary: getStudentFeeSummary(student) }))
    .filter(({ student, summary }) => {
      const matchClass = filterClass === 'All' || student.className === filterClass;
      const matchSec = filterSection === 'All' || student.section === filterSection;
      const matchStatus = filterStatus === 'All' || summary.status === filterStatus;
      const q = searchQuery.toLowerCase().trim();
      const matchSearch =
        !q ||
        student.name.toLowerCase().includes(q) ||
        student.admissionNo.toLowerCase().includes(q) ||
        student.receiptNo.toLowerCase().includes(q) ||
        student.mobile1.toLowerCase().includes(q) ||
        (summary.latestReceipt?.receiptNo || '').toLowerCase().includes(q) ||
        summary.latestRemark.toLowerCase().includes(q) ||
        summary.prevSessionRemark.toLowerCase().includes(q);
      return matchClass && matchSec && matchStatus && matchSearch;
    });

  // Filtered Receipts for Receipts History
  const filteredReceipts = schoolFees.filter(f => {
    const matchClass = filterClass === 'All' || f.className === filterClass;
    const matchSec = filterSection === 'All' || f.section === filterSection;
    const matchStatus = filterStatus === 'All' || f.status === filterStatus;
    const q = searchQuery.toLowerCase().trim();
    const matchSearch =
      !q ||
      f.studentName.toLowerCase().includes(q) ||
      f.receiptNo.toLowerCase().includes(q) ||
      f.admissionNo.toLowerCase().includes(q) ||
      (f.remarks || '').toLowerCase().includes(q);
    return matchClass && matchSec && matchStatus && matchSearch;
  });

  // Overall Totals
  const totalCollectedAll = schoolFees.reduce((sum, f) => sum + f.paidAmount, 0);
  const totalDiscountAll = filteredStudentRows.reduce((sum, r) => sum + r.summary.discountAmount, 0);
  const totalPreviousSessionAll = filteredStudentRows.reduce((sum, r) => sum + r.summary.prevSessionFee, 0);
  const totalExpectedFromStudents = filteredStudentRows.reduce((sum, r) => sum + r.summary.netPayable, 0);
  const totalBalanceAll = filteredStudentRows.reduce((sum, r) => sum + r.summary.balance, 0);

  // Open Collect Modal for a specific student (or first student)
  const openCollectForStudent = (student?: Student) => {
    setEditingFee(null);
    const target = student || schoolStudents[0];
    if (!target) {
      showToast('Please add at least one student first.');
      return;
    }

    const summary = getStudentFeeSummary(target);
    const nextRecNo =
      target.receiptNo && summary.receipts.length === 0
        ? target.receiptNo
        : `REC-${Math.floor(1000 + Math.random() * 9000)}`;

    const suggestedPay = summary.balance > 0 ? summary.balance : summary.netPayable;

    setReceiptForm({
      studentId: target.id,
      receiptNo: nextRecNo,
      feeType: summary.feeTitle || 'Tuition Fee',
      totalAmount: summary.totalFee,
      discountType: 'amount',
      discountValue: summary.discountAmount,
      previousSessionFee: summary.prevSessionFee,
      previousSessionFeeRemark: summary.prevSessionRemark,
      paidAmount: suggestedPay,
      paymentDate: new Date().toISOString().split('T')[0],
      paymentMode: 'Cash',
      remarks: ''
    });
    setShowReceiptModal(true);
  };

  const openEditReceipt = (fee: FeeRecord) => {
    setEditingFee(fee);
    const stu = schoolStudents.find(s => s.id === fee.studentId);
    setReceiptForm({
      studentId: fee.studentId,
      receiptNo: fee.receiptNo,
      feeType: fee.feeType,
      totalAmount: fee.totalAmount,
      discountType: 'amount',
      discountValue: fee.discountAmount || 0,
      previousSessionFee: stu?.previousSessionFee || 0,
      previousSessionFeeRemark: stu?.previousSessionFeeRemark || '',
      paidAmount: fee.paidAmount,
      paymentDate: fee.paymentDate,
      paymentMode: fee.paymentMode,
      remarks: fee.remarks || ''
    });
    setShowReceiptModal(true);
  };

  const handleSelectStudentInModal = (studentId: string) => {
    const target = schoolStudents.find(s => s.id === studentId);
    if (!target) return;
    const summary = getStudentFeeSummary(target);
    setReceiptForm(prev => ({
      ...prev,
      studentId,
      feeType: summary.feeTitle || prev.feeType,
      totalAmount: summary.totalFee,
      discountType: 'amount',
      discountValue: summary.discountAmount,
      previousSessionFee: summary.prevSessionFee,
      previousSessionFeeRemark: summary.prevSessionRemark,
      paidAmount: summary.balance > 0 ? summary.balance : summary.netPayable
    }));
  };

  // Live calculation in Receipt Modal
  const selectedModalStudentPaidOther = schoolFees
    .filter(f => f.studentId === receiptForm.studentId && (!editingFee || f.id !== editingFee.id))
    .reduce((sum, f) => sum + (f.paidAmount || 0), 0);
  const computedDiscount =
    receiptForm.discountType === 'percent'
      ? Math.round((Number(receiptForm.totalAmount || 0) * Number(receiptForm.discountValue || 0)) / 100)
      : Number(receiptForm.discountValue || 0);
  const computedPrevSessionFee = Math.max(0, Number(receiptForm.previousSessionFee || 0));
  const computedNet = Math.max(0, Number(receiptForm.totalAmount || 0) - computedDiscount) + computedPrevSessionFee;
  const computedBalance = Math.max(
    0,
    computedNet - selectedModalStudentPaidOther - Number(receiptForm.paidAmount || 0)
  );

  const handleSaveReceipt = async (e: React.FormEvent) => {
    e.preventDefault();
    const stu = schoolStudents.find(s => s.id === receiptForm.studentId);
    if (!stu) {
      showToast('Please select a student.');
      return;
    }

    // Automatically close dialog immediately on Save click
    setShowReceiptModal(false);

    const total = Number(receiptForm.totalAmount) || 0;
    const paid = Number(receiptForm.paidAmount) || 0;
    const totalPaidAfter = selectedModalStudentPaidOther + paid;
    const status: FeeRecord['status'] =
      totalPaidAfter >= computedNet && computedNet > 0 ? 'Paid' : totalPaidAfter > 0 ? 'Partial' : 'Pending';

    const studentFeeProfile = {
      annualFeeOverride: total,
      feeDiscount: computedDiscount,
      previousSessionFee: computedPrevSessionFee,
      previousSessionFeeRemark: receiptForm.previousSessionFeeRemark.trim()
    };

    if (editingFee) {
      await updateFeeRecord(
        editingFee.id,
        {
          receiptNo: receiptForm.receiptNo.trim() || editingFee.receiptNo,
          studentId: stu.id,
          studentName: stu.name,
          admissionNo: stu.admissionNo,
          className: stu.className,
          section: stu.section,
          feeType: receiptForm.feeType,
          totalAmount: total,
          discountAmount: computedDiscount,
          netAmount: computedNet,
          paidAmount: paid,
          status,
          paymentDate: receiptForm.paymentDate,
          paymentMode: receiptForm.paymentMode,
          remarks: receiptForm.remarks.trim()
        },
        studentFeeProfile
      );
    } else {
      await addFeeRecord(
        {
          receiptNo: receiptForm.receiptNo.trim() || `REC-${Date.now().toString().slice(-4)}`,
          studentId: stu.id,
          studentName: stu.name,
          admissionNo: stu.admissionNo,
          className: stu.className,
          section: stu.section,
          feeType: receiptForm.feeType,
          totalAmount: total,
          discountAmount: computedDiscount,
          netAmount: computedNet,
          paidAmount: paid,
          status,
          paymentDate: receiptForm.paymentDate,
          paymentMode: receiptForm.paymentMode,
          remarks: receiptForm.remarks.trim()
        },
        studentFeeProfile
      );
    }
  };

  // Class Fee Setting Submit
  const handleSaveFeeSetting = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!settingForm.className) {
      showToast('Please select a Class first (or add Classes in Classes & Sections).');
      return;
    }

    await saveFeeSetting({
      className: settingForm.className,
      section: settingForm.section || 'ALL',
      feeTitle: settingForm.feeTitle.trim() || 'Annual Fee',
      totalFee: Number(settingForm.totalFee) || 0,
      discountType: settingForm.discountType,
      discountValue: Number(settingForm.discountValue) || 0,
      remarks: settingForm.remarks.trim()
    });
  };

  const handleEditSetting = (fs: ClassFeeSetting) => {
    setSettingForm({
      className: fs.className,
      section: fs.section,
      feeTitle: fs.feeTitle,
      totalFee: fs.totalFee,
      discountType: fs.discountType,
      discountValue: fs.discountValue,
      remarks: fs.remarks || ''
    });
  };

  const settingPreviewDiscount =
    settingForm.discountType === 'percent'
      ? Math.round((Number(settingForm.totalFee || 0) * Number(settingForm.discountValue || 0)) / 100)
      : Number(settingForm.discountValue || 0);
  const settingPreviewNet = Math.max(0, Number(settingForm.totalFee || 0) - settingPreviewDiscount);

  const handleExportCsv = () => {
    const headers = [
      'Receipt No',
      'Date',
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
    const esc = (v: string) => `"${(v || '').replace(/"/g, '""')}"`;

    const rows = filteredReceipts.map(f =>
      [
        esc(f.receiptNo),
        esc(f.paymentDate),
        esc(f.admissionNo),
        esc(f.studentName),
        esc(f.className),
        esc(f.section),
        esc(f.feeType),
        f.totalAmount,
        f.discountAmount || 0,
        f.netAmount ?? Math.max(0, f.totalAmount - (f.discountAmount || 0)),
        f.paidAmount,
        Math.max(0, (f.netAmount ?? f.totalAmount) - f.paidAmount),
        esc(f.paymentMode),
        esc(f.status),
        esc(f.remarks || '')
      ].join(',')
    );

    const blob = new Blob([[headers.join(','), ...rows].join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `fees_receipts_${new Date().toISOString().split('T')[0]}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showToast('Fees exported to CSV.');
  };

  return (
    <div className="space-y-5">
      {/* Colored Header */}
      <div className="bg-gradient-to-r from-amber-500 via-orange-500 to-rose-500 text-white p-5 rounded-xl shadow-md flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold">Flexible Fees, Custom Settings & Receipts</h2>
          <p className="text-xs text-amber-50">
            Access all students from every class & section, customise class/section fees & discounts, and issue flexible receipts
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
            onClick={() => openCollectForStudent()}
            className="px-4 py-2 bg-white hover:bg-amber-50 text-orange-900 rounded-lg text-xs font-bold shadow-sm flex items-center space-x-1.5"
          >
            <Plus className="w-4 h-4 text-orange-600" />
            <span>New Fee Receipt</span>
          </button>
        </div>
      </div>

      {/* Color-Coded Summary KPIs */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
        <div className="bg-gradient-to-br from-indigo-50 to-indigo-100/70 p-4 rounded-xl border border-indigo-200">
          <span className="text-[10px] font-bold text-indigo-700 uppercase">Net Payable (Filtered)</span>
          <div className="text-2xl font-extrabold text-indigo-950 mt-1">{currency}{totalExpectedFromStudents.toLocaleString()}</div>
        </div>
        <div className="bg-gradient-to-br from-amber-50 to-orange-100/70 p-4 rounded-xl border border-amber-200">
          <span className="text-[10px] font-bold text-amber-800 uppercase">Prev. Session / Balance</span>
          <div className="text-2xl font-extrabold text-amber-900 mt-1">{currency}{totalPreviousSessionAll.toLocaleString()}</div>
        </div>
        <div className="bg-gradient-to-br from-emerald-50 to-emerald-100/70 p-4 rounded-xl border border-emerald-200">
          <span className="text-[10px] font-bold text-emerald-700 uppercase">Total Collected</span>
          <div className="text-2xl font-extrabold text-emerald-900 mt-1">{currency}{totalCollectedAll.toLocaleString()}</div>
        </div>
        <div className="bg-gradient-to-br from-purple-50 to-purple-100/70 p-4 rounded-xl border border-purple-200">
          <span className="text-[10px] font-bold text-purple-700 uppercase">Discounts Given</span>
          <div className="text-2xl font-extrabold text-purple-900 mt-1">{currency}{totalDiscountAll.toLocaleString()}</div>
        </div>
        <div className="bg-gradient-to-br from-rose-50 to-rose-100/70 p-4 rounded-xl border border-rose-200">
          <span className="text-[10px] font-bold text-rose-700 uppercase">Balance Pending</span>
          <div className="text-2xl font-extrabold text-rose-900 mt-1">{currency}{totalBalanceAll.toLocaleString()}</div>
        </div>
      </div>

      {/* 4 Navigation Tabs */}
      <div className="bg-white p-1.5 rounded-xl border border-slate-200 flex flex-wrap gap-1.5 shadow-2xs">
        <button
          type="button"
          onClick={() => setActiveTab('students')}
          className={`flex-1 min-w-[160px] py-2.5 px-4 rounded-lg text-xs font-bold flex items-center justify-center space-x-2 transition-all ${
            activeTab === 'students'
              ? 'bg-gradient-to-r from-indigo-600 to-blue-600 text-white shadow-sm'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <Users className="w-4 h-4" />
          <span>All Students Fee Ledger ({schoolStudents.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('previous')}
          className={`flex-1 min-w-[160px] py-2.5 px-4 rounded-lg text-xs font-bold flex items-center justify-center space-x-2 transition-all ${
            activeTab === 'previous'
              ? 'bg-gradient-to-r from-amber-500 to-orange-600 text-white shadow-sm'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <History className="w-4 h-4" />
          <span>
            Balance / Prev. Session ({schoolStudents.filter(s => (s.previousSessionFee || 0) > 0).length})
          </span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('receipts')}
          className={`flex-1 min-w-[160px] py-2.5 px-4 rounded-lg text-xs font-bold flex items-center justify-center space-x-2 transition-all ${
            activeTab === 'receipts'
              ? 'bg-gradient-to-r from-emerald-600 to-teal-600 text-white shadow-sm'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <Receipt className="w-4 h-4" />
          <span>All Receipts History ({schoolFees.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('settings')}
          className={`flex-1 min-w-[160px] py-2.5 px-4 rounded-lg text-xs font-bold flex items-center justify-center space-x-2 transition-all ${
            activeTab === 'settings'
              ? 'bg-gradient-to-r from-purple-600 to-fuchsia-600 text-white shadow-sm'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <Settings2 className="w-4 h-4" />
          <span>Customise Fee Settings ({schoolFeeSettings.length})</span>
        </button>
      </div>

      {/* Filter Bar (for Students Ledger & Receipts tabs) */}
      {activeTab !== 'settings' && (
        <div className="bg-white p-3.5 rounded-xl border border-slate-200 flex flex-col md:flex-row items-center justify-between gap-3">
          <div className="flex items-center space-x-2 w-full md:w-80">
            <Search className="w-4 h-4 text-amber-500 shrink-0" />
            <input
              type="text"
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              placeholder="Search student, adm no, receipt no, mobile, remarks..."
              className="w-full text-xs text-slate-800 focus:outline-none"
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

            <select
              value={filterStatus}
              onChange={e => setFilterStatus(e.target.value)}
              className="text-xs font-semibold p-2 border border-amber-200 rounded-lg bg-amber-50 text-amber-900"
            >
              <option value="All">All Statuses</option>
              <option value="Paid">Paid</option>
              <option value="Partial">Partial</option>
              <option value="Pending">Pending</option>
              {(activeTab === 'students' || activeTab === 'previous') && <option value="Not Set">Not Set</option>}
            </select>
          </div>
        </div>
      )}

      {/* TAB 1: FULL STUDENTS FEE LEDGER */}
      {activeTab === 'students' && (
        <div className="bg-white rounded-xl border border-slate-200 border-t-4 border-t-indigo-500 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 font-semibold uppercase text-[10px] tracking-wider">
                  <th className="py-3 px-4">Student</th>
                  <th className="py-3 px-4">Class & Sec</th>
                  <th className="py-3 px-4">Total Fee</th>
                  <th className="py-3 px-4">Discount</th>
                  <th className="py-3 px-4">Prev. Session Bal</th>
                  <th className="py-3 px-4">Net Payable</th>
                  <th className="py-3 px-4">Paid</th>
                  <th className="py-3 px-4">Balance</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">Remarks</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredStudentRows.length === 0 ? (
                  <tr>
                    <td colSpan={11} className="py-10 text-center text-slate-400">
                      {schoolStudents.length === 0
                        ? 'No students found. Add students in the Students section first.'
                        : 'No students match your selected filters.'}
                    </td>
                  </tr>
                ) : (
                  filteredStudentRows.map(({ student, summary }) => {
                    const clsColor = getClassColor(student.className);
                    return (
                      <tr key={student.id} className="hover:bg-indigo-50/30 transition-colors">
                        <td className="py-3 px-4">
                          <button
                            type="button"
                            onClick={() => setDetailStudentId(student.id)}
                            className="flex items-center space-x-2.5 text-left group cursor-pointer"
                            title="Click to view full student profile & all fee details"
                          >
                            {student.photo ? (
                              <img src={student.photo} alt={student.name} className="w-8 h-8 rounded-full object-cover border border-slate-200 shrink-0" />
                            ) : (
                              <div className="w-8 h-8 rounded-full bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
                                <User className="w-4 h-4" />
                              </div>
                            )}
                            <div>
                              <div className="font-bold text-indigo-950 group-hover:text-indigo-700 group-hover:underline">
                                {student.name}
                              </div>
                              <div className="text-[10px] font-mono text-slate-400">
                                Adm: {student.admissionNo || '—'} • {student.mobile1 || 'No Mobile'}
                              </div>
                            </div>
                          </button>
                        </td>
                        <td className="py-3 px-4">
                          <div className="flex items-center space-x-1">
                            <span className={`px-2 py-0.5 rounded font-bold text-[11px] border ${clsColor.bg} ${clsColor.text} ${clsColor.border}`}>
                              {student.className || '—'}
                            </span>
                            {student.section && (
                              <span className={`px-2 py-0.5 rounded font-bold text-[11px] border ${getSectionBadgeColor(student.section)}`}>
                                {student.section}
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="py-3 px-4">
                          <div className="flex items-center space-x-1">
                            <span className="text-[11px] font-bold text-slate-500">{currency}</span>
                            <input
                              type="number"
                              min="0"
                              value={feeDrafts[student.id]?.total ?? String(summary.totalFee)}
                              onChange={e =>
                                setFeeDrafts(prev => ({
                                  ...prev,
                                  [student.id]: { ...prev[student.id], total: e.target.value }
                                }))
                              }
                              onBlur={e => commitInlineStudentFee(student, 'total', e.target.value)}
                              onKeyDown={e => {
                                if (e.key === 'Enter') (e.currentTarget as HTMLInputElement).blur();
                              }}
                              title="Edit individual Total Annual Fee"
                              className="w-24 px-2 py-1 border border-slate-200 rounded-md font-mono font-bold text-slate-900 bg-slate-50 focus:bg-white focus:border-indigo-500 focus:outline-none"
                            />
                          </div>
                        </td>
                        <td className="py-3 px-4">
                          <div className="flex items-center space-x-1">
                            <span className="text-[11px] font-bold text-purple-600">-{currency}</span>
                            <input
                              type="number"
                              min="0"
                              value={feeDrafts[student.id]?.discount ?? String(summary.discountAmount)}
                              onChange={e =>
                                setFeeDrafts(prev => ({
                                  ...prev,
                                  [student.id]: { ...prev[student.id], discount: e.target.value }
                                }))
                              }
                              onBlur={e => commitInlineStudentFee(student, 'discount', e.target.value)}
                              onKeyDown={e => {
                                if (e.key === 'Enter') (e.currentTarget as HTMLInputElement).blur();
                              }}
                              title="Enter individual Discount"
                              className="w-24 px-2 py-1 border border-purple-200 rounded-md font-mono font-bold text-purple-800 bg-purple-50/60 focus:bg-white focus:border-purple-500 focus:outline-none"
                            />
                          </div>
                        </td>
                        <td className="py-3 px-4">
                          <div className="flex items-center space-x-1">
                            <span className="text-[11px] font-bold text-amber-600">+{currency}</span>
                            <input
                              type="number"
                              min="0"
                              value={feeDrafts[student.id]?.prevFee ?? String(summary.prevSessionFee)}
                              onChange={e =>
                                setFeeDrafts(prev => ({
                                  ...prev,
                                  [student.id]: { ...prev[student.id], prevFee: e.target.value }
                                }))
                              }
                              onBlur={e => commitInlineStudentFee(student, 'prevFee', e.target.value)}
                              onKeyDown={e => {
                                if (e.key === 'Enter') (e.currentTarget as HTMLInputElement).blur();
                              }}
                              title="Edit Previous Session Balance Fee"
                              className="w-24 px-2 py-1 border border-amber-200 rounded-md font-mono font-bold text-amber-900 bg-amber-50/60 focus:bg-white focus:border-amber-500 focus:outline-none"
                            />
                          </div>
                        </td>
                        <td className="py-3 px-4 font-mono font-extrabold text-indigo-950">
                          {currency}{summary.netPayable.toLocaleString()}
                        </td>
                        <td className="py-3 px-4 font-mono font-bold text-emerald-700">
                          {currency}{summary.totalPaid.toLocaleString()}
                        </td>
                        <td className="py-3 px-4 font-mono font-bold">
                          <span className={summary.balance > 0 ? 'text-rose-600' : 'text-emerald-600'}>
                            {currency}{summary.balance.toLocaleString()}
                          </span>
                        </td>
                        <td className="py-3 px-4">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                              summary.status === 'Paid'
                                ? 'bg-emerald-100 text-emerald-800'
                                : summary.status === 'Partial'
                                ? 'bg-blue-100 text-blue-800'
                                : summary.status === 'Pending'
                                ? 'bg-rose-100 text-rose-800'
                                : 'bg-slate-100 text-slate-600'
                            }`}
                          >
                            {summary.status}
                          </span>
                        </td>
                        <td className="py-3 px-4">
                          <div className="flex flex-col gap-1">
                            {summary.latestRemark ? (
                              <span className="inline-block px-2 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-200 text-[11px] max-w-[150px] truncate" title={summary.latestRemark}>
                                {summary.latestRemark}
                              </span>
                            ) : null}
                            {summary.prevSessionRemark ? (
                              <span className="inline-block px-2 py-0.5 rounded bg-orange-50 text-orange-800 border border-orange-200 text-[10px] font-semibold max-w-[150px] truncate" title={`Prev Session: ${summary.prevSessionRemark}`}>
                                Prev: {summary.prevSessionRemark}
                              </span>
                            ) : null}
                            {!summary.latestRemark && !summary.prevSessionRemark && (
                              <span className="text-slate-300">—</span>
                            )}
                          </div>
                        </td>
                        <td className="py-3 px-4 text-right">
                          <div className="flex items-center justify-end space-x-1.5">
                            <button
                              type="button"
                              onClick={() => openCollectForStudent(student)}
                              className="px-2.5 py-1.5 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white rounded-lg text-[11px] font-bold shadow-2xs"
                            >
                              Collect / Receipt
                            </button>
                            {summary.latestReceipt && (
                              <button
                                type="button"
                                onClick={() => setPrintFee(summary.latestReceipt!)}
                                className="p-1.5 text-indigo-600 hover:bg-indigo-50 rounded-lg"
                                title="Print Latest Receipt"
                              >
                                <Printer className="w-4 h-4" />
                              </button>
                            )}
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

      {/* TAB 2: BALANCE / PREVIOUS SESSION FEES */}
      {activeTab === 'previous' && (
        <div className="bg-white rounded-xl border border-slate-200 border-t-4 border-t-amber-500 shadow-sm overflow-hidden">
          <div className="p-4 bg-gradient-to-r from-amber-50 via-orange-50/70 to-white border-b border-amber-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-extrabold text-amber-950 flex items-center space-x-2">
                <History className="w-4 h-4 text-amber-600" />
                <span>Previous Session / Balance Fees with Remarks</span>
              </h3>
              <p className="text-[11px] text-amber-800 mt-0.5">
                Enter carried-forward previous session dues &amp; remarks for any student — automatically added to Net Payable &amp; Total Balance Due. Changes auto-save on blur / Enter.
              </p>
            </div>
            <div className="flex items-center gap-3 shrink-0">
              <div className="px-3 py-1.5 rounded-lg bg-white border border-amber-200 text-right">
                <span className="text-[10px] font-bold text-amber-700 uppercase block">Students With Prev. Due</span>
                <span className="text-sm font-extrabold text-amber-950">
                  {filteredStudentRows.filter(r => r.summary.prevSessionFee > 0).length} / {filteredStudentRows.length}
                </span>
              </div>
              <div className="px-3 py-1.5 rounded-lg bg-amber-100 border border-amber-300 text-right">
                <span className="text-[10px] font-bold text-amber-800 uppercase block">Total Prev. Session Balance</span>
                <span className="text-sm font-extrabold font-mono text-amber-950">
                  {currency}{totalPreviousSessionAll.toLocaleString()}
                </span>
              </div>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 font-semibold uppercase text-[10px] tracking-wider">
                  <th className="py-3 px-4">Student</th>
                  <th className="py-3 px-4">Class &amp; Sec</th>
                  <th className="py-3 px-4">Current Session Net</th>
                  <th className="py-3 px-4">Prev. Session Fee ({currency})</th>
                  <th className="py-3 px-4">Previous Balance Remark</th>
                  <th className="py-3 px-4">Total Net Payable</th>
                  <th className="py-3 px-4">Paid</th>
                  <th className="py-3 px-4">Total Balance Due</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredStudentRows.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="py-10 text-center text-slate-400">
                      {schoolStudents.length === 0
                        ? 'No students found. Add students in the Students section first.'
                        : 'No students match your selected filters.'}
                    </td>
                  </tr>
                ) : (
                  filteredStudentRows.map(({ student, summary }) => {
                    const clsColor = getClassColor(student.className);
                    return (
                      <tr
                        key={student.id}
                        className={`transition-colors ${
                          summary.prevSessionFee > 0 ? 'bg-amber-50/35 hover:bg-amber-50/70' : 'hover:bg-slate-50'
                        }`}
                      >
                        <td className="py-3 px-4">
                          <button
                            type="button"
                            onClick={() => setDetailStudentId(student.id)}
                            className="flex items-center space-x-2.5 text-left group cursor-pointer"
                            title="Click to view full student profile & all fee details"
                          >
                            {student.photo ? (
                              <img src={student.photo} alt={student.name} className="w-8 h-8 rounded-full object-cover border border-slate-200 shrink-0" />
                            ) : (
                              <div className="w-8 h-8 rounded-full bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
                                <User className="w-4 h-4" />
                              </div>
                            )}
                            <div>
                              <div className="font-bold text-indigo-950 group-hover:text-indigo-700 group-hover:underline">
                                {student.name}
                              </div>
                              <div className="text-[10px] font-mono text-slate-400">
                                Adm: {student.admissionNo || '—'} • {student.mobile1 || 'No Mobile'}
                              </div>
                            </div>
                          </button>
                        </td>
                        <td className="py-3 px-4">
                          <div className="flex items-center space-x-1">
                            <span className={`px-2 py-0.5 rounded font-bold text-[11px] border ${clsColor.bg} ${clsColor.text} ${clsColor.border}`}>
                              {student.className || '—'}
                            </span>
                            {student.section && (
                              <span className={`px-2 py-0.5 rounded font-bold text-[11px] border ${getSectionBadgeColor(student.section)}`}>
                                {student.section}
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="py-3 px-4 font-mono font-semibold text-slate-700">
                          {currency}{summary.currentYearNet.toLocaleString()}
                        </td>
                        <td className="py-3 px-4">
                          <div className="flex items-center space-x-1">
                            <span className="text-[11px] font-bold text-amber-700">{currency}</span>
                            <input
                              type="number"
                              min="0"
                              value={feeDrafts[student.id]?.prevFee ?? String(summary.prevSessionFee)}
                              onChange={e =>
                                setFeeDrafts(prev => ({
                                  ...prev,
                                  [student.id]: { ...prev[student.id], prevFee: e.target.value }
                                }))
                              }
                              onBlur={e => commitInlineStudentFee(student, 'prevFee', e.target.value)}
                              onKeyDown={e => {
                                if (e.key === 'Enter') (e.currentTarget as HTMLInputElement).blur();
                              }}
                              title="Enter Previous Session Balance Fee"
                              className="w-28 px-2.5 py-1.5 border border-amber-300 rounded-lg font-mono font-extrabold text-amber-950 bg-white focus:border-amber-500 focus:outline-none"
                            />
                          </div>
                        </td>
                        <td className="py-3 px-4">
                          <input
                            type="text"
                            value={feeDrafts[student.id]?.prevRemark ?? summary.prevSessionRemark}
                            onChange={e =>
                              setFeeDrafts(prev => ({
                                ...prev,
                                [student.id]: { ...prev[student.id], prevRemark: e.target.value }
                              }))
                            }
                            onBlur={e => commitInlineStudentFee(student, 'prevRemark', e.target.value)}
                            onKeyDown={e => {
                              if (e.key === 'Enter') (e.currentTarget as HTMLInputElement).blur();
                            }}
                            placeholder="e.g., 2025-26 Balance / Transport due..."
                            className="w-56 px-2.5 py-1.5 border border-slate-300 rounded-lg text-xs font-medium text-slate-900 bg-white focus:border-amber-500 focus:outline-none"
                          />
                        </td>
                        <td className="py-3 px-4 font-mono font-extrabold text-indigo-950">
                          {currency}{summary.netPayable.toLocaleString()}
                        </td>
                        <td className="py-3 px-4 font-mono font-bold text-emerald-700">
                          {currency}{summary.totalPaid.toLocaleString()}
                        </td>
                        <td className="py-3 px-4 font-mono font-bold">
                          <span className={summary.balance > 0 ? 'text-rose-600' : 'text-emerald-600'}>
                            {currency}{summary.balance.toLocaleString()}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-right">
                          <button
                            type="button"
                            onClick={() => openCollectForStudent(student)}
                            className="px-3 py-1.5 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white rounded-lg text-[11px] font-bold shadow-2xs"
                          >
                            Collect / Pay
                          </button>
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

      {/* TAB 3: ALL RECEIPTS HISTORY */}
      {activeTab === 'receipts' && (
        <div className="bg-white rounded-xl border border-slate-200 border-t-4 border-t-emerald-500 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 font-semibold uppercase text-[10px] tracking-wider">
                  <th className="py-3 px-4">Receipt No</th>
                  <th className="py-3 px-4">Student</th>
                  <th className="py-3 px-4">Class & Sec</th>
                  <th className="py-3 px-4">Fee Type / Date</th>
                  <th className="py-3 px-4">Total / Disc</th>
                  <th className="py-3 px-4">Paid</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">Remarks</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredReceipts.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="py-10 text-center text-slate-400">
                      No fee receipts recorded yet.
                    </td>
                  </tr>
                ) : (
                  filteredReceipts.map(f => {
                    const clsColor = getClassColor(f.className);
                    return (
                      <tr key={f.id} className="hover:bg-emerald-50/30">
                        <td className="py-3 px-4 font-mono font-bold text-indigo-700">{f.receiptNo}</td>
                        <td className="py-3 px-4">
                          <button
                            type="button"
                            onClick={() => setDetailStudentId(f.studentId)}
                            className="text-left group cursor-pointer"
                            title="Click to view full student & fee details"
                          >
                            <div className="font-bold text-indigo-950 group-hover:text-indigo-700 group-hover:underline">
                              {f.studentName}
                            </div>
                            <div className="text-[10px] font-mono text-slate-400">Adm: {f.admissionNo || '—'}</div>
                          </button>
                        </td>
                        <td className="py-3 px-4">
                          <div className="flex items-center space-x-1">
                            <span className={`px-2 py-0.5 rounded font-semibold text-[11px] border ${clsColor.bg} ${clsColor.text} ${clsColor.border}`}>
                              {f.className || '—'}
                            </span>
                            {f.section && (
                              <span className={`px-2 py-0.5 rounded font-semibold text-[11px] border ${getSectionBadgeColor(f.section)}`}>
                                {f.section}
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="py-3 px-4">
                          <div className="font-medium text-slate-800">{f.feeType}</div>
                          <div className="text-[10px] font-mono text-slate-400">{f.paymentDate} • {f.paymentMode}</div>
                        </td>
                        <td className="py-3 px-4 font-mono text-[11px]">
                          <div className="text-slate-800">{currency}{f.totalAmount.toLocaleString()}</div>
                          {f.discountAmount > 0 && (
                            <div className="text-purple-700">Disc: -{currency}{f.discountAmount.toLocaleString()}</div>
                          )}
                        </td>
                        <td className="py-3 px-4 font-mono font-bold text-emerald-700">
                          {currency}{f.paidAmount.toLocaleString()}
                        </td>
                        <td className="py-3 px-4">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                              f.status === 'Paid'
                                ? 'bg-emerald-100 text-emerald-800'
                                : f.status === 'Partial'
                                ? 'bg-blue-100 text-blue-800'
                                : 'bg-amber-100 text-amber-800'
                            }`}
                          >
                            {f.status}
                          </span>
                        </td>
                        <td className="py-3 px-4">
                          {f.remarks ? (
                            <span className="inline-block px-2 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-200 text-[11px] max-w-[140px] truncate">
                              {f.remarks}
                            </span>
                          ) : (
                            <span className="text-slate-300">—</span>
                          )}
                        </td>
                        <td className="py-3 px-4 text-right">
                          <div className="flex items-center justify-end space-x-1">
                            <button
                              type="button"
                              onClick={() => setPrintFee(f)}
                              className="p-1.5 text-emerald-600 hover:bg-emerald-50 rounded-lg"
                              title="Print Receipt"
                            >
                              <Printer className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => openEditReceipt(f)}
                              className="p-1.5 text-indigo-600 hover:bg-indigo-50 rounded-lg"
                              title="Edit Receipt"
                            >
                              <Edit2 className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                if (confirm(`Delete receipt ${f.receiptNo}?`)) {
                                  deleteFeeRecord(f.id);
                                }
                              }}
                              className="p-1.5 text-rose-500 hover:bg-rose-50 rounded-lg"
                              title="Delete Receipt"
                            >
                              <Trash2 className="w-4 h-4" />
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

      {/* TAB 3: CUSTOMISE FEE SETTINGS BY CLASS & SECTION */}
      {activeTab === 'settings' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Left: Form */}
          <form
            onSubmit={handleSaveFeeSetting}
            className="bg-white p-5 rounded-xl border border-slate-200 border-t-4 border-t-purple-600 shadow-sm space-y-4 text-xs"
          >
            <div>
              <h3 className="font-bold text-slate-900 text-sm">Set Class & Section Fee</h3>
              <p className="text-[11px] text-slate-500">
                Configure total fee and default discount per Class & Section
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Class *</label>
                {schoolClasses.length > 0 ? (
                  <select
                    required
                    value={settingForm.className}
                    onChange={e => setSettingForm({ ...settingForm, className: e.target.value, section: 'ALL' })}
                    className="w-full p-2.5 border border-slate-300 rounded-lg bg-white font-semibold"
                  >
                    <option value="">Select Class</option>
                    {schoolClasses.map(c => (
                      <option key={c.id} value={c.name}>{c.name}</option>
                    ))}
                  </select>
                ) : (
                  <input
                    type="text"
                    required
                    value={settingForm.className}
                    onChange={e => setSettingForm({ ...settingForm, className: e.target.value })}
                    placeholder="e.g. Class 1"
                    className="w-full p-2.5 border border-slate-300 rounded-lg"
                  />
                )}
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Section</label>
                <select
                  value={settingForm.section}
                  onChange={e => setSettingForm({ ...settingForm, section: e.target.value })}
                  className="w-full p-2.5 border border-slate-300 rounded-lg bg-white font-semibold"
                >
                  <option value="ALL">All Sections</option>
                  {settingSections.map(sec => (
                    <option key={sec} value={sec}>Section {sec}</option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">Fee Title / Label</label>
              <input
                type="text"
                value={settingForm.feeTitle}
                onChange={e => setSettingForm({ ...settingForm, feeTitle: e.target.value })}
                placeholder="e.g. Annual Tuition Fee"
                className="w-full p-2.5 border border-slate-300 rounded-lg"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">Total Fee ({currency}) *</label>
              <input
                type="number"
                min="0"
                required
                value={settingForm.totalFee}
                onChange={e => setSettingForm({ ...settingForm, totalFee: Number(e.target.value) })}
                className="w-full p-2.5 border border-slate-300 rounded-lg font-bold text-sm text-indigo-900"
              />
            </div>

            <div className="p-3 bg-purple-50 border border-purple-200 rounded-xl space-y-2">
              <label className="block font-bold text-purple-900">Discount Option</label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setSettingForm({ ...settingForm, discountType: 'amount' })}
                  className={`py-1.5 rounded-lg font-semibold flex items-center justify-center space-x-1 ${
                    settingForm.discountType === 'amount'
                      ? 'bg-purple-600 text-white'
                      : 'bg-white text-purple-800 border border-purple-200'
                  }`}
                >
                  <IndianRupee className="w-3 h-3" />
                  <span>Fixed ({currency})</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSettingForm({ ...settingForm, discountType: 'percent' })}
                  className={`py-1.5 rounded-lg font-semibold flex items-center justify-center space-x-1 ${
                    settingForm.discountType === 'percent'
                      ? 'bg-purple-600 text-white'
                      : 'bg-white text-purple-800 border border-purple-200'
                  }`}
                >
                  <Percent className="w-3 h-3" />
                  <span>Percent (%)</span>
                </button>
              </div>
              <input
                type="number"
                min="0"
                value={settingForm.discountValue}
                onChange={e => setSettingForm({ ...settingForm, discountValue: Number(e.target.value) })}
                placeholder={settingForm.discountType === 'percent' ? 'Discount %' : `Discount in ${currency}`}
                className="w-full p-2 border border-purple-200 rounded-lg bg-white font-bold text-purple-900"
              />
              <div className="flex justify-between text-[11px] font-bold text-purple-900 pt-1">
                <span>Net Fee After Discount:</span>
                <span className="text-emerald-700 font-mono">{currency}{settingPreviewNet.toLocaleString()}</span>
              </div>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">Remarks</label>
              <input
                type="text"
                value={settingForm.remarks}
                onChange={e => setSettingForm({ ...settingForm, remarks: e.target.value })}
                placeholder="e.g. Includes books & exam fee"
                className="w-full p-2.5 border border-slate-300 rounded-lg"
              />
            </div>

            <button
              type="submit"
              className="w-full py-2.5 bg-purple-600 hover:bg-purple-700 text-white rounded-lg font-bold shadow-sm flex items-center justify-center space-x-1.5"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>Save Fee Setting</span>
            </button>
          </form>

          {/* Right: Saved Fee Settings */}
          <div className="lg:col-span-2 space-y-3">
            <h3 className="font-bold text-slate-900 text-sm">Configured Class & Section Fee Rules</h3>
            {schoolFeeSettings.length === 0 ? (
              <div className="bg-white p-10 rounded-xl border border-dashed border-slate-300 text-center text-xs text-slate-400">
                No custom fee rules configured yet. Use the form on the left to set Total Fee & Discount for any Class or Section.
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {schoolFeeSettings.map(fs => {
                  const clsColor = getClassColor(fs.className);
                  const discAmt =
                    fs.discountType === 'percent'
                      ? Math.round((fs.totalFee * fs.discountValue) / 100)
                      : fs.discountValue;
                  const net = Math.max(0, fs.totalFee - discAmt);

                  return (
                    <div key={fs.id} className={`bg-white p-4 rounded-xl border border-slate-200 border-t-4 ${clsColor.accent} shadow-sm space-y-2.5 text-xs`}>
                      <div className="flex items-start justify-between">
                        <div className="flex items-center space-x-1.5">
                          <span className={`px-2.5 py-0.5 rounded-lg font-bold border ${clsColor.bg} ${clsColor.text} ${clsColor.border}`}>
                            {fs.className}
                          </span>
                          <span className="px-2 py-0.5 rounded-lg bg-slate-100 text-slate-700 font-bold border border-slate-200">
                            {fs.section === 'ALL' ? 'All Sections' : `Sec ${fs.section}`}
                          </span>
                        </div>

                        <div className="flex items-center space-x-1">
                          <button
                            type="button"
                            onClick={() => handleEditSetting(fs)}
                            className="p-1 text-indigo-600 hover:bg-indigo-50 rounded"
                            title="Edit"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => deleteFeeSetting(fs.id)}
                            className="p-1 text-rose-500 hover:bg-rose-50 rounded"
                            title="Delete"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      <div className="font-semibold text-slate-800">{fs.feeTitle}</div>

                      <div className="grid grid-cols-3 gap-2 p-2.5 bg-slate-50 rounded-lg font-mono text-[11px]">
                        <div>
                          <span className="text-[9px] text-slate-400 block font-sans">TOTAL</span>
                          <span className="font-bold text-slate-900">{currency}{fs.totalFee.toLocaleString()}</span>
                        </div>
                        <div>
                          <span className="text-[9px] text-purple-600 block font-sans">DISCOUNT</span>
                          <span className="font-bold text-purple-700">
                            {fs.discountValue > 0
                              ? fs.discountType === 'percent'
                                ? `${fs.discountValue}%`
                                : `${currency}${fs.discountValue}`
                              : '0'}
                          </span>
                        </div>
                        <div>
                          <span className="text-[9px] text-emerald-600 block font-sans">NET FEE</span>
                          <span className="font-bold text-emerald-700">{currency}{net.toLocaleString()}</span>
                        </div>
                      </div>

                      {fs.remarks && (
                        <div className="text-[11px] text-amber-800 bg-amber-50 px-2.5 py-1.5 rounded-lg flex items-center space-x-1.5">
                          <MessageSquare className="w-3 h-3 text-amber-600 shrink-0" />
                          <span>{fs.remarks}</span>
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

      {/* Flexible Collect / Edit Receipt Modal */}
      {showReceiptModal && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 z-[60]">
          <div className="bg-white rounded-2xl shadow-2xl max-w-lg w-full max-h-[92vh] overflow-y-auto border border-slate-200">
            <div className="p-5 bg-gradient-to-r from-amber-500 to-orange-600 text-white flex items-center justify-between sticky top-0 z-10">
              <div>
                <h3 className="font-bold text-base">
                  {editingFee ? `Edit Receipt: ${editingFee.receiptNo}` : 'Collect Fee & Issue Flexible Receipt'}
                </h3>
                <p className="text-xs text-amber-100">Customise total fee, discount, paid amount & remarks freely</p>
              </div>
              <button type="button" onClick={() => setShowReceiptModal(false)} className="p-1 text-white/80 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            {schoolStudents.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-500 space-y-3">
                <p>Please add at least one student before collecting fees.</p>
                <button
                  type="button"
                  onClick={() => setShowReceiptModal(false)}
                  className="px-4 py-2 bg-slate-200 rounded-lg font-semibold text-slate-800"
                >
                  Close
                </button>
              </div>
            ) : (
              <form onSubmit={handleSaveReceipt} className="p-6 space-y-3.5 text-xs">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Student (All Classes & Sections) *</label>
                  <select
                    required
                    value={receiptForm.studentId}
                    onChange={e => handleSelectStudentInModal(e.target.value)}
                    className="w-full p-2.5 border border-slate-300 rounded-lg bg-white font-semibold"
                  >
                    {schoolStudents.map(s => (
                      <option key={s.id} value={s.id}>
                        {s.name} — {s.className || 'No Class'} {s.section} (Adm: {s.admissionNo || 'N/A'})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Receipt No *</label>
                    <input
                      type="text"
                      required
                      value={receiptForm.receiptNo}
                      onChange={e => setReceiptForm({ ...receiptForm, receiptNo: e.target.value })}
                      className="w-full p-2 border border-slate-300 rounded-lg font-mono font-bold text-indigo-700"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Fee Type / Head</label>
                    <input
                      type="text"
                      value={receiptForm.feeType}
                      onChange={e => setReceiptForm({ ...receiptForm, feeType: e.target.value })}
                      placeholder="Tuition / Admission / Exam / Transport"
                      className="w-full p-2 border border-slate-300 rounded-lg"
                    />
                  </div>
                </div>

                {/* Flexible Total Fee & Discount */}
                <div className="p-3.5 bg-indigo-50/70 border border-indigo-200 rounded-xl space-y-3">
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block font-bold text-indigo-900 mb-1">Total Fee ({currency})</label>
                      <input
                        type="number"
                        min="0"
                        required
                        value={receiptForm.totalAmount}
                        onChange={e => setReceiptForm({ ...receiptForm, totalAmount: Number(e.target.value) })}
                        className="w-full p-2 border border-indigo-200 rounded-lg bg-white font-bold text-slate-900"
                      />
                    </div>

                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className="font-bold text-purple-900">Discount</label>
                        <div className="flex rounded overflow-hidden border border-purple-300 text-[10px]">
                          <button
                            type="button"
                            onClick={() => setReceiptForm({ ...receiptForm, discountType: 'amount' })}
                            className={`px-1.5 py-0.5 font-bold ${receiptForm.discountType === 'amount' ? 'bg-purple-600 text-white' : 'bg-white text-purple-700'}`}
                          >
                            {currency}
                          </button>
                          <button
                            type="button"
                            onClick={() => setReceiptForm({ ...receiptForm, discountType: 'percent' })}
                            className={`px-1.5 py-0.5 font-bold ${receiptForm.discountType === 'percent' ? 'bg-purple-600 text-white' : 'bg-white text-purple-700'}`}
                          >
                            %
                          </button>
                        </div>
                      </div>
                      <input
                        type="number"
                        min="0"
                        value={receiptForm.discountValue}
                        onChange={e => setReceiptForm({ ...receiptForm, discountValue: Number(e.target.value) })}
                        className="w-full p-2 border border-purple-200 rounded-lg bg-white font-bold text-purple-800"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3 pt-1">
                    <div>
                      <label className="block font-bold text-amber-900 mb-1">Prev. Session Balance ({currency})</label>
                      <input
                        type="number"
                        min="0"
                        value={receiptForm.previousSessionFee}
                        onChange={e => setReceiptForm({ ...receiptForm, previousSessionFee: Number(e.target.value) })}
                        className="w-full p-2 border border-amber-200 rounded-lg bg-white font-bold text-amber-900"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-amber-900 mb-1">Prev. Balance Remark</label>
                      <input
                        type="text"
                        value={receiptForm.previousSessionFeeRemark}
                        onChange={e => setReceiptForm({ ...receiptForm, previousSessionFeeRemark: e.target.value })}
                        placeholder="e.g., 2025-26 Balance"
                        className="w-full p-2 border border-amber-200 rounded-lg bg-white font-medium text-slate-900"
                      />
                    </div>
                  </div>

                  <div className="flex items-center justify-between text-xs font-bold border-t border-indigo-200 pt-2">
                    <span className="text-indigo-950">
                      Net Payable ({currency}{Number(receiptForm.totalAmount || 0)} - {currency}{computedDiscount} Disc{computedPrevSessionFee > 0 ? ` + ${currency}${computedPrevSessionFee} Prev.` : ''}):
                    </span>
                    <span className="text-indigo-700 font-mono text-sm">{currency}{computedNet.toLocaleString()}</span>
                  </div>
                  {selectedModalStudentPaidOther > 0 && (
                    <div className="flex items-center justify-between text-[11px] font-bold text-emerald-800">
                      <span>Already Paid Earlier:</span>
                      <span className="font-mono">{currency}{selectedModalStudentPaidOther.toLocaleString()}</span>
                    </div>
                  )}
                </div>

                {/* Paid Amount with Quick Fill */}
                <div className="p-3.5 bg-emerald-50/70 border border-emerald-200 rounded-xl space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="font-bold text-emerald-950">Amount Paying Now ({currency}) *</label>
                    <div className="flex space-x-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          setReceiptForm({
                            ...receiptForm,
                            paidAmount: Math.max(0, computedNet - selectedModalStudentPaidOther)
                          })
                        }
                        className="px-2 py-0.5 bg-emerald-600 text-white rounded text-[10px] font-bold"
                      >
                        Full ({currency}{Math.max(0, computedNet - selectedModalStudentPaidOther)})
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setReceiptForm({
                            ...receiptForm,
                            paidAmount: Math.round(Math.max(0, computedNet - selectedModalStudentPaidOther) / 2)
                          })
                        }
                        className="px-2 py-0.5 bg-white border border-emerald-300 text-emerald-800 rounded text-[10px] font-bold"
                      >
                        50%
                      </button>
                    </div>
                  </div>
                  <input
                    type="number"
                    min="0"
                    required
                    value={receiptForm.paidAmount}
                    onChange={e => setReceiptForm({ ...receiptForm, paidAmount: Number(e.target.value) })}
                    className="w-full p-2.5 border border-emerald-300 rounded-lg bg-white font-extrabold text-base text-emerald-700"
                  />
                  <div className="flex justify-between text-[11px] font-bold">
                    <span className="text-slate-600">Total Remaining Balance:</span>
                    <span className={computedBalance > 0 ? 'text-rose-600' : 'text-emerald-700'}>
                      {currency}{computedBalance.toLocaleString()}
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Payment Date</label>
                    <input
                      type="date"
                      value={receiptForm.paymentDate}
                      onChange={e => setReceiptForm({ ...receiptForm, paymentDate: e.target.value })}
                      className="w-full p-2 border border-slate-300 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Payment Mode</label>
                    <select
                      value={receiptForm.paymentMode}
                      onChange={e => setReceiptForm({ ...receiptForm, paymentMode: e.target.value as FeeRecord['paymentMode'] })}
                      className="w-full p-2 border border-slate-300 rounded-lg bg-white"
                    >
                      <option value="Cash">Cash</option>
                      <option value="UPI / Online">UPI / Online</option>
                      <option value="Card">Card</option>
                      <option value="Cheque">Cheque</option>
                      <option value="Bank Transfer">Bank Transfer</option>
                    </select>
                  </div>
                </div>

                {/* Remarks */}
                <div className="p-3 bg-amber-50/70 border border-amber-200 rounded-xl">
                  <label className="block font-bold text-amber-900 mb-1">Fee / Receipt Remarks</label>
                  <input
                    type="text"
                    value={receiptForm.remarks}
                    onChange={e => setReceiptForm({ ...receiptForm, remarks: e.target.value })}
                    placeholder="e.g. Paid Q1 installment, sibling discount applied"
                    className="w-full p-2 bg-white border border-amber-200 rounded-lg"
                  />
                </div>

                <div className="pt-3 border-t border-slate-100 flex justify-end space-x-2">
                  <button
                    type="button"
                    onClick={() => setShowReceiptModal(false)}
                    className="px-4 py-2 border border-slate-300 text-slate-700 rounded-lg font-medium hover:bg-slate-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white rounded-lg font-bold shadow-sm"
                  >
                    {editingFee ? 'Update & Save Receipt' : 'Save Receipt'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {/* Printable Official Receipt Modal */}
      {printFee && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 z-[60]">
          <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full p-6 border border-slate-200">
            <div className="text-center border-b-2 border-indigo-900 pb-3">
              <h3 className="font-bold text-indigo-950 text-base">{activeSchool?.name}</h3>
              <p className="text-[11px] text-slate-500">{activeSchool?.address} • {activeSchool?.phone}</p>
              <div className="mt-2 inline-block px-3 py-0.5 rounded bg-indigo-900 text-white font-mono text-[11px] font-bold">
                OFFICIAL FEE RECEIPT
              </div>
            </div>

            <div className="py-4 space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="text-slate-500">Receipt No:</span>
                <span className="font-mono font-bold text-indigo-700">{printFee.receiptNo}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Date:</span>
                <span className="font-semibold text-slate-800">{printFee.paymentDate}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Student Name:</span>
                <span className="font-bold text-slate-900">{printFee.studentName}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Admission No / Class:</span>
                <span className="text-slate-800">{printFee.admissionNo || '—'} ({printFee.className} {printFee.section})</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Fee Type:</span>
                <span className="text-slate-800">{printFee.feeType}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Payment Mode:</span>
                <span className="text-slate-800">{printFee.paymentMode}</span>
              </div>

              <div className="p-2.5 bg-slate-50 rounded-lg space-y-1 border border-slate-200 mt-2">
                <div className="flex justify-between">
                  <span className="text-slate-500">Total Fee:</span>
                  <span className="font-mono font-semibold">{currency}{printFee.totalAmount.toLocaleString()}</span>
                </div>
                {printFee.discountAmount > 0 && (
                  <div className="flex justify-between text-purple-700">
                    <span>Discount:</span>
                    <span className="font-mono font-semibold">-{currency}{printFee.discountAmount.toLocaleString()}</span>
                  </div>
                )}
                <div className="flex justify-between font-bold text-slate-900 border-t border-slate-200 pt-1">
                  <span>Net Payable:</span>
                  <span className="font-mono">{currency}{(printFee.netAmount ?? printFee.totalAmount).toLocaleString()}</span>
                </div>
              </div>

              <div className="pt-2 flex justify-between text-sm font-bold">
                <span>Amount Paid:</span>
                <span className="text-emerald-700 font-mono">{currency}{printFee.paidAmount.toLocaleString()}</span>
              </div>
              {(printFee.netAmount ?? printFee.totalAmount) > printFee.paidAmount && (
                <div className="flex justify-between text-xs font-semibold text-rose-600">
                  <span>Remaining Balance:</span>
                  <span>{currency}{((printFee.netAmount ?? printFee.totalAmount) - printFee.paidAmount).toLocaleString()}</span>
                </div>
              )}

              {printFee.remarks && (
                <div className="p-2 bg-amber-50 border border-amber-200 rounded text-[11px] text-amber-900 mt-2">
                  <strong>Remarks:</strong> {printFee.remarks}
                </div>
              )}
            </div>

            <div className="pt-3 border-t border-slate-100 flex items-center justify-between">
              <button
                type="button"
                onClick={() => window.print()}
                className="px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-lg text-xs font-semibold flex items-center space-x-1.5"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>Print</span>
              </button>
              <button
                type="button"
                onClick={() => setPrintFee(null)}
                className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-semibold"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Full Student Profile & Fee Details Modal (when clicking Student Name) */}
      {detailStudent && (() => {
        const sSummary = getStudentFeeSummary(detailStudent);
        const clsColor = getClassColor(detailStudent.className);
        return (
          <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50">
            <div className="bg-white rounded-2xl shadow-2xl max-w-4xl w-full max-h-[92vh] overflow-y-auto border border-slate-200">
              {/* Top Header */}
              <div className="p-5 bg-gradient-to-r from-indigo-900 via-blue-800 to-indigo-700 text-white flex items-center justify-between gap-4 sticky top-0 z-10">
                <div className="flex items-center space-x-3.5">
                  {detailStudent.photo ? (
                    <img
                      src={detailStudent.photo}
                      alt={detailStudent.name}
                      className="w-14 h-14 rounded-xl object-cover border-2 border-white/40 shrink-0"
                    />
                  ) : (
                    <div className="w-14 h-14 rounded-xl bg-white/15 text-white flex items-center justify-center shrink-0 border border-white/25">
                      <User className="w-7 h-7" />
                    </div>
                  )}
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-lg font-extrabold uppercase">{detailStudent.name}</h3>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          detailStudent.status === 'Active'
                            ? 'bg-emerald-400/20 text-emerald-100 border border-emerald-300/40'
                            : 'bg-rose-400/20 text-rose-100 border border-rose-300/40'
                        }`}
                      >
                        {detailStudent.status}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 mt-1 text-xs text-indigo-100">
                      <span className={`px-2 py-0.5 rounded font-bold text-[10px] border ${clsColor.bg} ${clsColor.text} ${clsColor.border}`}>
                        {detailStudent.className || 'No Class'}
                      </span>
                      {detailStudent.section && (
                        <span className="px-2 py-0.5 rounded font-bold text-[10px] bg-white/20 text-white">
                          Sec {detailStudent.section}
                        </span>
                      )}
                      <span className="font-mono">Adm No: {detailStudent.admissionNo || '—'}</span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center space-x-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => openCollectForStudent(detailStudent)}
                    className="px-3.5 py-2 bg-emerald-500 hover:bg-emerald-400 text-white rounded-lg text-xs font-bold shadow-sm flex items-center space-x-1.5"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Collect / Issue Receipt</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setDetailStudentId(null)}
                    className="p-1.5 hover:bg-white/15 rounded-lg text-white"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>
              </div>

              <div className="p-6 space-y-5 text-xs">
                {/* Student Fee Summary KPI Strip */}
                <div className="grid grid-cols-2 sm:grid-cols-6 gap-3">
                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                    <span className="text-[10px] font-bold text-slate-500 uppercase block">Total Annual Fee</span>
                    <span className="text-base font-extrabold text-slate-900 font-mono">
                      {currency}{sSummary.totalFee.toLocaleString()}
                    </span>
                  </div>
                  <div className="p-3 rounded-xl bg-purple-50 border border-purple-200">
                    <span className="text-[10px] font-bold text-purple-700 uppercase block">Discount</span>
                    <span className="text-base font-extrabold text-purple-800 font-mono">
                      -{currency}{sSummary.discountAmount.toLocaleString()}
                    </span>
                  </div>
                  <div className="p-3 rounded-xl bg-amber-50 border border-amber-200">
                    <span className="text-[10px] font-bold text-amber-800 uppercase block">Prev. Session Bal</span>
                    <span className="text-base font-extrabold text-amber-900 font-mono block">
                      +{currency}{sSummary.prevSessionFee.toLocaleString()}
                    </span>
                    {sSummary.prevSessionRemark && (
                      <span className="text-[10px] text-amber-800 font-semibold block truncate mt-0.5" title={sSummary.prevSessionRemark}>
                        {sSummary.prevSessionRemark}
                      </span>
                    )}
                  </div>
                  <div className="p-3 rounded-xl bg-indigo-50 border border-indigo-200">
                    <span className="text-[10px] font-bold text-indigo-700 uppercase block">Net Payable</span>
                    <span className="text-base font-extrabold text-indigo-950 font-mono">
                      {currency}{sSummary.netPayable.toLocaleString()}
                    </span>
                  </div>
                  <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200">
                    <span className="text-[10px] font-bold text-emerald-700 uppercase block">Total Paid</span>
                    <span className="text-base font-extrabold text-emerald-800 font-mono">
                      {currency}{sSummary.totalPaid.toLocaleString()}
                    </span>
                  </div>
                  <div className="p-3 rounded-xl bg-rose-50 border border-rose-200">
                    <span className="text-[10px] font-bold text-rose-700 uppercase block">Balance Due</span>
                    <span className={`text-base font-extrabold font-mono ${sSummary.balance > 0 ? 'text-rose-700' : 'text-emerald-700'}`}>
                      {currency}{sSummary.balance.toLocaleString()} ({sSummary.status})
                    </span>
                  </div>
                </div>

                {/* Complete Student Profile Details */}
                <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3">
                  <h4 className="font-extrabold text-slate-900 uppercase text-[11px] tracking-wider border-b border-slate-200 pb-1.5">
                    Student Complete Profile &amp; Family Details
                  </h4>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <div>
                      <span className="text-[10px] text-slate-500 font-bold uppercase block">Father / Guardian Name</span>
                      <span className="font-bold text-slate-900 uppercase">{detailStudent.guardianName || '—'}</span>
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-500 font-bold uppercase block">Mother Name</span>
                      <span className="font-bold text-slate-900 uppercase">{detailStudent.motherName || '—'}</span>
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-500 font-bold uppercase block">Date of Birth</span>
                      <span className="font-semibold text-slate-800">{detailStudent.dob || '—'}</span>
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-500 font-bold uppercase block">Gender / Caste</span>
                      <span className="font-semibold text-slate-800 uppercase">
                        {detailStudent.gender || '—'} {detailStudent.caste ? `• ${detailStudent.caste}` : ''}
                      </span>
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-500 font-bold uppercase block">Mobile Number 1</span>
                      <span className="font-mono font-bold text-slate-900">{detailStudent.mobile1 || '—'}</span>
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-500 font-bold uppercase block">Mobile Number 2</span>
                      <span className="font-mono font-semibold text-slate-800">{detailStudent.mobile2 || '—'}</span>
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-500 font-bold uppercase block">Admission No / Date</span>
                      <span className="font-mono font-semibold text-slate-800">
                        {detailStudent.admissionNo || '—'} • {detailStudent.admissionDate || '—'}
                      </span>
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-500 font-bold uppercase block">Student Reg Receipt No</span>
                      <span className="font-mono font-semibold text-slate-800">{detailStudent.receiptNo || '—'}</span>
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-500 font-bold uppercase block">Aadhaar Number</span>
                      <span className="font-mono font-semibold text-slate-800">{detailStudent.aadhaarNo || '—'}</span>
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-500 font-bold uppercase block">PEN Number</span>
                      <span className="font-mono font-semibold text-slate-800">{detailStudent.penNo || '—'}</span>
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-500 font-bold uppercase block">Last School</span>
                      <span className="font-semibold text-slate-800 uppercase">{detailStudent.lastSchool || '—'}</span>
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-500 font-bold uppercase block">TC Status / No</span>
                      <span className="font-semibold text-slate-800">{detailStudent.tc || '—'}</span>
                    </div>
                    <div className="col-span-2">
                      <span className="text-[10px] text-slate-500 font-bold uppercase block">Address</span>
                      <span className="font-semibold text-slate-800">{detailStudent.address || '—'}</span>
                    </div>
                    <div className="col-span-2">
                      <span className="text-[10px] text-slate-500 font-bold uppercase block">Student Remarks</span>
                      <span className="font-semibold text-amber-900">{detailStudent.remarks || '—'}</span>
                    </div>
                  </div>
                </div>

                {/* All Fee Receipts for this Student */}
                <div className="border border-slate-200 rounded-xl overflow-hidden">
                  <div className="bg-slate-50 px-4 py-2.5 border-b border-slate-200 flex items-center justify-between">
                    <h4 className="font-extrabold text-slate-900 uppercase text-[11px]">
                      Fee Receipts History ({sSummary.receipts.length})
                    </h4>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="bg-slate-50/70 border-b border-slate-200 text-[10px] text-slate-500 uppercase font-bold">
                          <th className="py-2.5 px-3">Receipt No</th>
                          <th className="py-2.5 px-3">Date &amp; Mode</th>
                          <th className="py-2.5 px-3">Fee Type</th>
                          <th className="py-2.5 px-3">Total / Disc</th>
                          <th className="py-2.5 px-3">Paid</th>
                          <th className="py-2.5 px-3">Remarks</th>
                          <th className="py-2.5 px-3 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {sSummary.receipts.length === 0 ? (
                          <tr>
                            <td colSpan={7} className="py-6 text-center text-slate-400">
                              No fee receipts recorded yet for this student. Click <strong>Collect / Issue Receipt</strong> above.
                            </td>
                          </tr>
                        ) : (
                          sSummary.receipts.map(r => (
                            <tr key={r.id} className="hover:bg-indigo-50/30">
                              <td className="py-2.5 px-3 font-mono font-bold text-indigo-700">{r.receiptNo}</td>
                              <td className="py-2.5 px-3 font-mono text-slate-700">
                                {r.paymentDate} • {r.paymentMode}
                              </td>
                              <td className="py-2.5 px-3 font-semibold text-slate-800">{r.feeType}</td>
                              <td className="py-2.5 px-3 font-mono">
                                <span>{currency}{r.totalAmount.toLocaleString()}</span>
                                {r.discountAmount > 0 && (
                                  <span className="text-purple-700 ml-1">(-{currency}{r.discountAmount.toLocaleString()})</span>
                                )}
                              </td>
                              <td className="py-2.5 px-3 font-mono font-bold text-emerald-700">
                                {currency}{r.paidAmount.toLocaleString()}
                              </td>
                              <td className="py-2.5 px-3 text-amber-800">{r.remarks || '—'}</td>
                              <td className="py-2.5 px-3 text-right">
                                <div className="flex items-center justify-end space-x-1">
                                  <button
                                    type="button"
                                    onClick={() => setPrintFee(r)}
                                    className="p-1 text-emerald-600 hover:bg-emerald-50 rounded"
                                    title="Print Receipt"
                                  >
                                    <Printer className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => openEditReceipt(r)}
                                    className="p-1 text-indigo-600 hover:bg-indigo-50 rounded"
                                    title="Edit Receipt"
                                  >
                                    <Edit2 className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
}
