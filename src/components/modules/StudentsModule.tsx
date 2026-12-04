'use client';

import React, { useState, useRef } from 'react';
import { useErp } from '@/context/ErpContext';
import { Student } from '@/types/erp';
import {
  Search,
  Plus,
  Eye,
  Edit2,
  Trash2,
  Download,
  Upload,
  X,
  User,
  Camera,
  FileSpreadsheet,
  CheckCircle,
  AlertCircle,
  MessageSquare
} from 'lucide-react';
import { getClassColor, getSectionBadgeColor, getTcBadgeColor } from '@/lib/colors';

export function StudentsModule() {
  const {
    schoolClasses,
    schoolStudents,
    addStudent,
    updateStudent,
    deleteStudent,
    importStudents,
    uploadPhoto,
    setActiveModule,
    showToast
  } = useErp();

  const [searchQuery, setSearchQuery] = useState('');
  const [filterClass, setFilterClass] = useState('All');
  const [filterSection, setFilterSection] = useState('All');

  const [showFormModal, setShowFormModal] = useState(false);
  const [editingStudent, setEditingStudent] = useState<Student | null>(null);
  const [viewStudent, setViewStudent] = useState<Student | null>(null);
  const [showImportModal, setShowImportModal] = useState(false);

  const photoInputRef = useRef<HTMLInputElement>(null);
  const csvInputRef = useRef<HTMLInputElement>(null);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);

  const [parsedRows, setParsedRows] = useState<Omit<Student, 'id' | 'schoolId'>[]>([]);
  const [importFileName, setImportFileName] = useState('');
  const [importError, setImportError] = useState<string | null>(null);

  const defaultClass = schoolClasses[0]?.name || '';
  const defaultSection = schoolClasses[0]?.sections[0] || '';

  const emptyForm = {
    name: '',
    photo: '',
    aadhaarNo: '',
    admissionNo: '',
    receiptNo: '',
    className: defaultClass,
    section: defaultSection,
    mobile1: '',
    mobile2: '',
    address: '',
    tc: '',
    lastSchool: '',
    penNo: '',
    guardianName: '',
    motherName: '',
    caste: '',
    dob: '',
    gender: 'Male' as 'Male' | 'Female' | 'Other',
    remarks: '',
    admissionDate: new Date().toISOString().split('T')[0],
    status: 'Active' as 'Active' | 'Inactive'
  };

  const [form, setForm] = useState(emptyForm);

  const selectedClassObj = schoolClasses.find(c => c.name === form.className);
  const availableSections = selectedClassObj?.sections || [];

  const filterClassObj = schoolClasses.find(c => c.name === filterClass);
  const filterSections = filterClassObj?.sections || [];

  const filteredStudents = schoolStudents.filter(s => {
    const matchesClass = filterClass === 'All' || s.className === filterClass;
    const matchesSection = filterSection === 'All' || s.section === filterSection;
    const q = searchQuery.toLowerCase().trim();
    const matchesSearch =
      !q ||
      s.name.toLowerCase().includes(q) ||
      s.admissionNo.toLowerCase().includes(q) ||
      s.receiptNo.toLowerCase().includes(q) ||
      s.aadhaarNo.toLowerCase().includes(q) ||
      s.penNo.toLowerCase().includes(q) ||
      s.mobile1.toLowerCase().includes(q) ||
      s.mobile2.toLowerCase().includes(q) ||
      (s.remarks || '').toLowerCase().includes(q);
    return matchesClass && matchesSection && matchesSearch;
  });

  const openAddModal = () => {
    setEditingStudent(null);
    const firstCls = schoolClasses[0]?.name || '';
    const firstSec = schoolClasses[0]?.sections[0] || '';
    setForm({
      ...emptyForm,
      className: firstCls,
      section: firstSec,
      admissionDate: new Date().toISOString().split('T')[0]
    });
    setShowFormModal(true);
  };

  const openEditModal = (s: Student) => {
    setEditingStudent(s);
    setForm({
      name: s.name,
      photo: s.photo || '',
      aadhaarNo: s.aadhaarNo || '',
      admissionNo: s.admissionNo || '',
      receiptNo: s.receiptNo || '',
      className: s.className || '',
      section: s.section || '',
      mobile1: s.mobile1 || '',
      mobile2: s.mobile2 || '',
      address: s.address || '',
      tc: s.tc || '',
      lastSchool: s.lastSchool || '',
      penNo: s.penNo || '',
      guardianName: s.guardianName || '',
      motherName: s.motherName || '',
      caste: s.caste || '',
      dob: s.dob || '',
      gender: s.gender || 'Male',
      remarks: s.remarks || '',
      admissionDate: s.admissionDate || new Date().toISOString().split('T')[0],
      status: s.status || 'Active'
    });
    setShowFormModal(true);
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      setUploadingPhoto(true);
      const url = await uploadPhoto(file);
      setForm(prev => ({ ...prev, photo: url }));
      showToast('Student photo uploaded.');
    } catch {
      showToast('Failed to upload photo.');
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleClassChange = (newClass: string) => {
    const cls = schoolClasses.find(c => c.name === newClass);
    setForm(prev => ({
      ...prev,
      className: newClass,
      section: cls?.sections[0] || ''
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) {
      showToast('Student Name is required.');
      return;
    }

    if (editingStudent) {
      await updateStudent(editingStudent.id, form);
    } else {
      await addStudent(form);
    }
    setShowFormModal(false);
  };

  // Export CSV
  const handleExportCSV = () => {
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

    const escapeCsv = (val: string) => `"${(val || '').replace(/"/g, '""')}"`;

    const rows = filteredStudents.map(s =>
      [
        escapeCsv(s.admissionNo),
        escapeCsv(s.receiptNo),
        escapeCsv(s.name),
        escapeCsv(s.className),
        escapeCsv(s.section),
        escapeCsv(s.aadhaarNo),
        escapeCsv(s.penNo),
        escapeCsv(s.mobile1),
        escapeCsv(s.mobile2),
        escapeCsv(s.address),
        escapeCsv(s.tc),
        escapeCsv(s.lastSchool),
        escapeCsv(s.guardianName || ''),
        escapeCsv(s.motherName || ''),
        escapeCsv(s.caste || ''),
        escapeCsv(s.dob || ''),
        escapeCsv(s.gender || ''),
        escapeCsv(s.remarks || ''),
        escapeCsv(s.admissionDate),
        escapeCsv(s.status)
      ].join(',')
    );

    const csvContent = [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `students_${new Date().toISOString().split('T')[0]}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showToast(`Exported ${filteredStudents.length} students to CSV.`);
  };

  const handleDownloadTemplate = () => {
    const headers =
      'Admission No,Receipt No,Student Name,Class,Section,Aadhaar No,PEN No,Mobile 1,Mobile 2,Address,TC,Last School,Guardian Name,Mother Name,Caste,DOB,Date of Admission,Gender,Remarks';
    const sample =
      'ADM-001,REC-101,Aarav Kumar,Class 1,A,123456789012,PEN99887766,9876543210,9876500000,"Main Road, City",TC-2026-01,ABC Public School,Rajesh Kumar,Sunita Devi,General,2018-05-10,2026-04-01,Male,"Good student"';
    const blob = new Blob([[headers, sample].join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'students_import_template.csv';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showToast('CSV Template downloaded.');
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

  const handleCsvFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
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

        const dataLines = lines.slice(1);
        const parsed: Omit<Student, 'id' | 'schoolId'>[] = [];

        dataLines.forEach(line => {
          const cols = parseCsvLine(line);
          const [
            admissionNo,
            receiptNo,
            name,
            className,
            section,
            aadhaarNo,
            penNo,
            mobile1,
            mobile2,
            address,
            tc,
            lastSchool,
            guardianName,
            motherName,
            caste,
            dob,
            admissionDate,
            gender,
            remarks
          ] = cols;

          if (name) {
            parsed.push({
              admissionNo: admissionNo || '',
              receiptNo: receiptNo || '',
              name,
              photo: '',
              className: className || '',
              section: section || '',
              aadhaarNo: aadhaarNo || '',
              penNo: penNo || '',
              mobile1: mobile1 || '',
              mobile2: mobile2 || '',
              address: address || '',
              tc: tc || '',
              lastSchool: lastSchool || '',
              guardianName: guardianName || '',
              motherName: motherName || '',
              caste: caste || '',
              dob: dob || '',
              gender: gender === 'Female' || gender === 'Other' ? gender : 'Male',
              remarks: remarks || '',
              admissionDate: admissionDate || new Date().toISOString().split('T')[0],
              status: 'Active'
            });
          }
        });

        if (parsed.length === 0) {
          setImportError('No valid student rows found. Make sure Student Name is present.');
        } else {
          setParsedRows(parsed);
        }
      } catch {
        setImportError('Error parsing CSV file.');
      }
    };
    reader.readAsText(file);
  };

  const handleConfirmImport = async () => {
    if (parsedRows.length === 0) return;
    await importStudents(parsedRows);
    setShowImportModal(false);
    setParsedRows([]);
    setImportFileName('');
  };

  return (
    <div className="space-y-5">
      {/* Top Color Banner */}
      <div className="bg-gradient-to-r from-sky-600 to-blue-700 text-white p-5 rounded-xl shadow-md flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold">Students Directory</h2>
          <p className="text-xs text-sky-100">
            Total {schoolStudents.length} {schoolStudents.length === 1 ? 'student' : 'students'} saved on your computer
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExportCSV}
            className="px-3 py-2 bg-white/15 hover:bg-white/25 text-white border border-white/25 rounded-lg text-xs font-semibold flex items-center space-x-1.5"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export .CSV</span>
          </button>

          <button
            type="button"
            onClick={() => setShowImportModal(true)}
            className="px-3 py-2 bg-emerald-500 hover:bg-emerald-400 text-white rounded-lg text-xs font-semibold flex items-center space-x-1.5 shadow-xs"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>Import .CSV</span>
          </button>

          <button
            type="button"
            onClick={openAddModal}
            className="px-4 py-2 bg-white hover:bg-sky-50 text-sky-900 rounded-lg text-xs font-bold shadow-sm flex items-center space-x-1.5"
          >
            <Plus className="w-4 h-4 text-sky-600" />
            <span>Add Student</span>
          </button>
        </div>
      </div>

      {/* Warning if no classes created yet */}
      {schoolClasses.length === 0 && (
        <div className="p-3.5 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-800 flex items-center justify-between">
          <span>Tip: Add your Classes & Sections first so you can pick them from a dropdown when adding students.</span>
          <button
            type="button"
            onClick={() => setActiveModule('classes')}
            className="px-3 py-1 bg-amber-600 hover:bg-amber-700 text-white rounded-lg font-semibold shrink-0 ml-3"
          >
            Go to Classes
          </button>
        </div>
      )}

      {/* Search & Filters */}
      <div className="bg-white p-3.5 rounded-xl border border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-3">
        <div className="flex items-center space-x-2 w-full sm:w-96">
          <Search className="w-4 h-4 text-sky-500 shrink-0" />
          <input
            type="text"
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            placeholder="Search name, admission no, Aadhaar, PEN, mobile, remarks..."
            className="w-full text-xs text-slate-800 focus:outline-none"
          />
        </div>

        <div className="flex items-center space-x-2 w-full sm:w-auto">
          <select
            value={filterClass}
            onChange={e => {
              setFilterClass(e.target.value);
              setFilterSection('All');
            }}
            className="text-xs font-semibold p-2 border border-sky-200 rounded-lg bg-sky-50 text-sky-900"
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

      {/* Students Table */}
      <div className="bg-white rounded-xl border border-slate-200 border-t-4 border-t-sky-500 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 font-semibold uppercase text-[10px] tracking-wider">
                <th className="py-3 px-4">Student</th>
                <th className="py-3 px-4">Adm / Receipt</th>
                <th className="py-3 px-4">Class & Sec</th>
                <th className="py-3 px-4">Aadhaar / PEN</th>
                <th className="py-3 px-4">Mobile 1 & 2</th>
                <th className="py-3 px-4">TC / Last School</th>
                <th className="py-3 px-4">Remarks</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredStudents.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-10 text-center text-slate-400">
                    {schoolStudents.length === 0
                      ? 'No students added yet. Click "Add Student" or "Import .CSV" to begin.'
                      : 'No students match your search or filter.'}
                  </td>
                </tr>
              ) : (
                filteredStudents.map(s => {
                  const clsColor = getClassColor(s.className);
                  return (
                    <tr key={s.id} className="hover:bg-sky-50/40 transition-colors">
                      <td className="py-3 px-4">
                        <div className="flex items-center space-x-3">
                          {s.photo ? (
                            <img
                              src={s.photo}
                              alt={s.name}
                              className="w-9 h-9 rounded-full object-cover border-2 border-sky-200 shrink-0"
                            />
                          ) : (
                            <div className="w-9 h-9 rounded-full bg-sky-100 text-sky-700 flex items-center justify-center font-bold shrink-0">
                              <User className="w-4 h-4" />
                            </div>
                          )}
                          <div>
                            <div className="font-bold text-slate-900">{s.name}</div>
                            <div className="text-[11px] text-slate-400 line-clamp-1 max-w-[160px]">{s.address || '—'}</div>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-4 font-mono">
                        <div className="text-indigo-700 font-bold">{s.admissionNo || '—'}</div>
                        <div className="text-[11px] text-amber-700">Rec: {s.receiptNo || '—'}</div>
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex items-center space-x-1">
                          <span className={`px-2 py-0.5 rounded-md font-bold text-[11px] border ${clsColor.bg} ${clsColor.text} ${clsColor.border}`}>
                            {s.className || '—'}
                          </span>
                          {s.section && (
                            <span className={`px-2 py-0.5 rounded-md font-bold text-[11px] border ${getSectionBadgeColor(s.section)}`}>
                              {s.section}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="py-3 px-4 font-mono text-[11px]">
                        <div className="text-slate-800">UID: {s.aadhaarNo || '—'}</div>
                        <div className="text-purple-700">PEN: {s.penNo || '—'}</div>
                      </td>
                      <td className="py-3 px-4 font-mono text-[11px]">
                        <div className="text-emerald-700 font-semibold">{s.mobile1 || '—'}</div>
                        {s.mobile2 && <div className="text-slate-500">{s.mobile2}</div>}
                      </td>
                      <td className="py-3 px-4 text-[11px]">
                        <span className={`inline-block px-2 py-0.5 rounded font-semibold mb-0.5 ${getTcBadgeColor(s.tc)}`}>
                          TC: {s.tc || '—'}
                        </span>
                        <div className="text-slate-500 truncate max-w-[130px]">{s.lastSchool || '—'}</div>
                      </td>
                      <td className="py-3 px-4">
                        {s.remarks ? (
                          <span className="inline-block px-2 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-200 text-[11px] max-w-[140px] truncate">
                            {s.remarks}
                          </span>
                        ) : (
                          <span className="text-slate-300">—</span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="flex items-center justify-end space-x-1">
                          <button
                            type="button"
                            onClick={() => setViewStudent(s)}
                            className="p-1.5 text-sky-600 hover:bg-sky-50 rounded-lg"
                            title="View Details"
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => openEditModal(s)}
                            className="p-1.5 text-indigo-600 hover:bg-indigo-50 rounded-lg"
                            title="Edit Student"
                          >
                            <Edit2 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              if (confirm(`Delete student "${s.name}"?`)) {
                                deleteStudent(s.id);
                              }
                            }}
                            className="p-1.5 text-rose-500 hover:bg-rose-50 rounded-lg"
                            title="Delete Student"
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

      {/* Add / Edit Student Modal */}
      {showFormModal && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl shadow-2xl max-w-2xl w-full max-h-[92vh] overflow-y-auto border border-slate-200">
            <div className="p-5 bg-gradient-to-r from-sky-600 to-indigo-600 text-white flex items-center justify-between sticky top-0 z-10">
              <div>
                <h3 className="font-bold text-base">
                  {editingStudent ? `Edit Student: ${editingStudent.name}` : 'Add New Student'}
                </h3>
                <p className="text-xs text-sky-100">All fields save automatically to your computer</p>
              </div>
              <button
                type="button"
                onClick={() => setShowFormModal(false)}
                className="p-1 text-white/80 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-6 space-y-4 text-xs">
              {/* Photo Upload + Name */}
              <div className="flex flex-col sm:flex-row sm:items-center gap-4 pb-3 border-b border-slate-100">
                <div className="flex items-center space-x-3">
                  <div
                    onClick={() => photoInputRef.current?.click()}
                    className="w-20 h-20 rounded-xl border-2 border-dashed border-sky-300 hover:border-sky-500 bg-sky-50/50 flex flex-col items-center justify-center cursor-pointer overflow-hidden shrink-0"
                  >
                    {form.photo ? (
                      <img src={form.photo} alt="Preview" className="w-full h-full object-cover" />
                    ) : (
                      <>
                        <Camera className="w-5 h-5 text-sky-500 mb-1" />
                        <span className="text-[10px] text-sky-700 font-semibold">Photo</span>
                      </>
                    )}
                  </div>
                  <input
                    ref={photoInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handlePhotoUpload}
                    className="hidden"
                  />
                  <div>
                    <button
                      type="button"
                      onClick={() => photoInputRef.current?.click()}
                      className="px-3 py-1.5 bg-sky-50 hover:bg-sky-100 text-sky-700 border border-sky-200 rounded-lg font-semibold text-[11px]"
                    >
                      {uploadingPhoto ? 'Uploading...' : form.photo ? 'Change Photo' : 'Upload Photo'}
                    </button>
                    {form.photo && (
                      <button
                        type="button"
                        onClick={() => setForm(prev => ({ ...prev, photo: '' }))}
                        className="ml-2 text-[11px] text-rose-500 hover:underline"
                      >
                        Remove
                      </button>
                    )}
                    <p className="text-[10px] text-slate-400 mt-1">Passport photo from computer</p>
                  </div>
                </div>

                <div className="flex-1">
                  <label className="block font-semibold text-slate-700 mb-1">Student Full Name *</label>
                  <input
                    type="text"
                    required
                    value={form.name}
                    onChange={e => setForm({ ...form, name: e.target.value })}
                    placeholder="Enter student full name"
                    className="w-full p-2.5 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-500/20 focus:border-sky-500"
                  />
                </div>
              </div>

              {/* Admission No, Receipt No, Class, Section */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Admission No</label>
                  <input
                    type="text"
                    value={form.admissionNo}
                    onChange={e => setForm({ ...form, admissionNo: e.target.value })}
                    placeholder="e.g. ADM-101"
                    className="w-full p-2 border border-slate-300 rounded-lg font-mono"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Receipt No</label>
                  <input
                    type="text"
                    value={form.receiptNo}
                    onChange={e => setForm({ ...form, receiptNo: e.target.value })}
                    placeholder="e.g. REC-001"
                    className="w-full p-2 border border-slate-300 rounded-lg font-mono"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Class</label>
                  {schoolClasses.length > 0 ? (
                    <select
                      value={form.className}
                      onChange={e => handleClassChange(e.target.value)}
                      className="w-full p-2 border border-slate-300 rounded-lg bg-white"
                    >
                      <option value="">Select Class</option>
                      {schoolClasses.map(c => (
                        <option key={c.id} value={c.name}>{c.name}</option>
                      ))}
                    </select>
                  ) : (
                    <input
                      type="text"
                      value={form.className}
                      onChange={e => setForm({ ...form, className: e.target.value })}
                      placeholder="e.g. Class 1"
                      className="w-full p-2 border border-slate-300 rounded-lg"
                    />
                  )}
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Section</label>
                  {availableSections.length > 0 ? (
                    <select
                      value={form.section}
                      onChange={e => setForm({ ...form, section: e.target.value })}
                      className="w-full p-2 border border-slate-300 rounded-lg bg-white"
                    >
                      <option value="">Select</option>
                      {availableSections.map(sec => (
                        <option key={sec} value={sec}>{sec}</option>
                      ))}
                    </select>
                  ) : (
                    <input
                      type="text"
                      value={form.section}
                      onChange={e => setForm({ ...form, section: e.target.value.toUpperCase() })}
                      placeholder="e.g. A"
                      className="w-full p-2 border border-slate-300 rounded-lg uppercase"
                    />
                  )}
                </div>
              </div>

              {/* Aadhaar No & PEN No */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Aadhaar Number</label>
                  <input
                    type="text"
                    value={form.aadhaarNo}
                    onChange={e => setForm({ ...form, aadhaarNo: e.target.value })}
                    placeholder="12-digit Aadhaar Number"
                    className="w-full p-2 border border-slate-300 rounded-lg font-mono"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">PEN Number</label>
                  <input
                    type="text"
                    value={form.penNo}
                    onChange={e => setForm({ ...form, penNo: e.target.value })}
                    placeholder="Permanent Education Number"
                    className="w-full p-2 border border-slate-300 rounded-lg font-mono"
                  />
                </div>
              </div>

              {/* Mobile 1 & Mobile 2 */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Mobile Number 1</label>
                  <input
                    type="text"
                    value={form.mobile1}
                    onChange={e => setForm({ ...form, mobile1: e.target.value })}
                    placeholder="Primary mobile number"
                    className="w-full p-2 border border-slate-300 rounded-lg font-mono"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Mobile Number 2</label>
                  <input
                    type="text"
                    value={form.mobile2}
                    onChange={e => setForm({ ...form, mobile2: e.target.value })}
                    placeholder="Secondary mobile number"
                    className="w-full p-2 border border-slate-300 rounded-lg font-mono"
                  />
                </div>
              </div>

              {/* Address */}
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Address</label>
                <input
                  type="text"
                  value={form.address}
                  onChange={e => setForm({ ...form, address: e.target.value })}
                  placeholder="Full residential address"
                  className="w-full p-2 border border-slate-300 rounded-lg"
                />
              </div>

              {/* TC & Last School */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">TC (Transfer Certificate)</label>
                  <input
                    type="text"
                    value={form.tc}
                    onChange={e => setForm({ ...form, tc: e.target.value })}
                    placeholder="e.g. Submitted / TC-123 / Pending"
                    className="w-full p-2 border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Last School Attended</label>
                  <input
                    type="text"
                    value={form.lastSchool}
                    onChange={e => setForm({ ...form, lastSchool: e.target.value })}
                    placeholder="Previous school name"
                    className="w-full p-2 border border-slate-300 rounded-lg"
                  />
                </div>
              </div>

              {/* Remarks Section */}
              <div className="p-3 bg-amber-50/70 border border-amber-200 rounded-xl">
                <label className="block font-bold text-amber-900 mb-1 flex items-center space-x-1.5">
                  <MessageSquare className="w-3.5 h-3.5 text-amber-600" />
                  <span>Student Remarks / Notes</span>
                </label>
                <textarea
                  rows={2}
                  value={form.remarks}
                  onChange={e => setForm({ ...form, remarks: e.target.value })}
                  placeholder="Any remarks about scholarship, behavior, documents, or fee concession..."
                  className="w-full p-2 bg-white border border-amber-200 rounded-lg text-xs"
                />
              </div>

              {/* Family, Caste & Dates */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-slate-100">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Father / Guardian Name</label>
                  <input
                    type="text"
                    value={form.guardianName}
                    onChange={e => setForm({ ...form, guardianName: e.target.value })}
                    placeholder="Father / Guardian name"
                    className="w-full p-2 border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Mother Name</label>
                  <input
                    type="text"
                    value={form.motherName}
                    onChange={e => setForm({ ...form, motherName: e.target.value })}
                    placeholder="Mother's full name"
                    className="w-full p-2 border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Caste / Category</label>
                  <input
                    type="text"
                    value={form.caste}
                    onChange={e => setForm({ ...form, caste: e.target.value })}
                    placeholder="e.g. General, OBC, SC, ST"
                    className="w-full p-2 border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Date of Birth</label>
                  <input
                    type="date"
                    value={form.dob}
                    onChange={e => setForm({ ...form, dob: e.target.value })}
                    className="w-full p-2 border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Date of Admission</label>
                  <input
                    type="date"
                    value={form.admissionDate}
                    onChange={e => setForm({ ...form, admissionDate: e.target.value })}
                    className="w-full p-2 border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Gender</label>
                  <select
                    value={form.gender}
                    onChange={e => setForm({ ...form, gender: e.target.value as 'Male' | 'Female' | 'Other' })}
                    className="w-full p-2 border border-slate-300 rounded-lg bg-white"
                  >
                    <option value="Male">Male</option>
                    <option value="Female">Female</option>
                    <option value="Other">Other</option>
                  </select>
                </div>
              </div>

              <div className="pt-4 border-t border-slate-100 flex items-center justify-end space-x-3">
                <button
                  type="button"
                  onClick={() => setShowFormModal(false)}
                  className="px-4 py-2 border border-slate-300 text-slate-700 rounded-lg font-medium hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg font-semibold shadow-sm"
                >
                  {editingStudent ? 'Update & Save' : 'Save Student'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* View Student Details Modal */}
      {viewStudent && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl shadow-2xl max-w-lg w-full border border-slate-200 overflow-hidden">
            <div className="p-5 bg-gradient-to-r from-sky-700 to-indigo-800 text-white flex items-center justify-between">
              <div className="flex items-center space-x-3">
                {viewStudent.photo ? (
                  <img
                    src={viewStudent.photo}
                    alt={viewStudent.name}
                    className="w-14 h-14 rounded-xl object-cover border-2 border-white/30"
                  />
                ) : (
                  <div className="w-14 h-14 rounded-xl bg-white/20 flex items-center justify-center text-white">
                    <User className="w-7 h-7" />
                  </div>
                )}
                <div>
                  <h3 className="text-lg font-bold">{viewStudent.name}</h3>
                  <p className="text-xs text-sky-100">
                    {viewStudent.className || 'No Class'} {viewStudent.section ? `- Sec ${viewStudent.section}` : ''} • Adm: {viewStudent.admissionNo || '—'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setViewStudent(null)}
                className="p-1.5 text-white/80 hover:text-white rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-2.5 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div className="p-2.5 bg-indigo-50/70 border border-indigo-100 rounded-lg">
                  <span className="text-[10px] text-indigo-500 font-semibold block">Admission No</span>
                  <span className="font-mono font-bold text-indigo-950">{viewStudent.admissionNo || '—'}</span>
                </div>
                <div className="p-2.5 bg-amber-50/70 border border-amber-100 rounded-lg">
                  <span className="text-[10px] text-amber-600 font-semibold block">Receipt No</span>
                  <span className="font-mono font-bold text-amber-950">{viewStudent.receiptNo || '—'}</span>
                </div>
                <div className="p-2.5 bg-slate-50 rounded-lg">
                  <span className="text-[10px] text-slate-400 block">Aadhaar Number</span>
                  <span className="font-mono font-semibold text-slate-800">{viewStudent.aadhaarNo || '—'}</span>
                </div>
                <div className="p-2.5 bg-purple-50/70 border border-purple-100 rounded-lg">
                  <span className="text-[10px] text-purple-600 font-semibold block">PEN Number</span>
                  <span className="font-mono font-semibold text-purple-950">{viewStudent.penNo || '—'}</span>
                </div>
                <div className="p-2.5 bg-emerald-50/70 border border-emerald-100 rounded-lg">
                  <span className="text-[10px] text-emerald-600 font-semibold block">Mobile Number 1</span>
                  <span className="font-mono font-semibold text-emerald-950">{viewStudent.mobile1 || '—'}</span>
                </div>
                <div className="p-2.5 bg-slate-50 rounded-lg">
                  <span className="text-[10px] text-slate-400 block">Mobile Number 2</span>
                  <span className="font-mono font-semibold text-slate-800">{viewStudent.mobile2 || '—'}</span>
                </div>
                <div className="p-2.5 bg-slate-50 rounded-lg">
                  <span className="text-[10px] text-slate-400 block">TC Details</span>
                  <span className="font-semibold text-slate-800">{viewStudent.tc || '—'}</span>
                </div>
                <div className="p-2.5 bg-slate-50 rounded-lg">
                  <span className="text-[10px] text-slate-400 block">Last School</span>
                  <span className="font-semibold text-slate-800">{viewStudent.lastSchool || '—'}</span>
                </div>
              </div>

              <div className="p-2.5 bg-slate-50 rounded-lg">
                <span className="text-[10px] text-slate-400 block">Address</span>
                <span className="text-slate-800">{viewStudent.address || '—'}</span>
              </div>

              <div className="p-2.5 bg-amber-50 border border-amber-200 rounded-lg">
                <span className="text-[10px] text-amber-700 font-bold block">Remarks</span>
                <span className="text-amber-950">{viewStudent.remarks || 'No remarks'}</span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                <div className="p-2.5 bg-slate-50 rounded-lg">
                  <span className="text-[10px] text-slate-400 block">Father / Guardian</span>
                  <span className="font-semibold text-slate-800">{viewStudent.guardianName || '—'}</span>
                </div>
                <div className="p-2.5 bg-pink-50/70 border border-pink-100 rounded-lg">
                  <span className="text-[10px] text-pink-600 font-semibold block">Mother Name</span>
                  <span className="font-semibold text-slate-800">{viewStudent.motherName || '—'}</span>
                </div>
                <div className="p-2.5 bg-slate-50 rounded-lg">
                  <span className="text-[10px] text-slate-400 block">Caste</span>
                  <span className="font-semibold text-slate-800">{viewStudent.caste || '—'}</span>
                </div>
                <div className="p-2.5 bg-slate-50 rounded-lg">
                  <span className="text-[10px] text-slate-400 block">Date of Birth / Gender</span>
                  <span className="text-slate-800">{viewStudent.dob || '—'} • {viewStudent.gender || '—'}</span>
                </div>
                <div className="p-2.5 bg-sky-50/70 border border-sky-100 rounded-lg">
                  <span className="text-[10px] text-sky-600 font-semibold block">Date of Admission</span>
                  <span className="font-mono font-semibold text-slate-800">{viewStudent.admissionDate || '—'}</span>
                </div>
              </div>
            </div>

            <div className="p-4 bg-slate-50 border-t border-slate-200 flex justify-end space-x-2">
              <button
                type="button"
                onClick={() => {
                  const st = viewStudent;
                  setViewStudent(null);
                  openEditModal(st);
                }}
                className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-semibold"
              >
                Edit Details
              </button>
              <button
                type="button"
                onClick={() => setViewStudent(null)}
                className="px-4 py-2 bg-slate-200 hover:bg-slate-300 text-slate-800 rounded-lg text-xs font-semibold"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* CSV Import Modal */}
      {showImportModal && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl shadow-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto border border-slate-200">
            <div className="p-5 border-b border-slate-100 flex items-center justify-between">
              <div>
                <h3 className="font-bold text-slate-900 text-base flex items-center space-x-2">
                  <FileSpreadsheet className="w-5 h-5 text-emerald-600" />
                  <span>Import Students from .CSV</span>
                </h3>
                <p className="text-xs text-slate-500">Upload a CSV spreadsheet with your student records</p>
              </div>
              <button
                type="button"
                onClick={() => { setShowImportModal(false); setParsedRows([]); setImportFileName(''); }}
                className="p-1 text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-4 text-xs">
              <div className="p-4 bg-indigo-50 rounded-xl border border-indigo-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <div className="font-bold text-indigo-900">Download CSV Format Template</div>
                  <div className="text-[11px] text-indigo-700">Includes Admission No, Receipt No, Name, Class, Section, Aadhaar, PEN, Mobiles, Address, TC, Last School, Remarks.</div>
                </div>
                <button
                  type="button"
                  onClick={handleDownloadTemplate}
                  className="px-3.5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg font-semibold shrink-0 flex items-center space-x-1.5"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download Template</span>
                </button>
              </div>

              <div
                onClick={() => csvInputRef.current?.click()}
                className="border-2 border-dashed border-slate-300 hover:border-indigo-400 rounded-xl p-8 text-center cursor-pointer bg-slate-50 hover:bg-slate-100"
              >
                <input
                  ref={csvInputRef}
                  type="file"
                  accept=".csv"
                  onChange={handleCsvFileChange}
                  className="hidden"
                />
                <Upload className="w-8 h-8 text-slate-400 mx-auto mb-2" />
                <div className="font-bold text-slate-800">
                  {importFileName ? `Selected: ${importFileName}` : 'Click to choose .csv file from your computer'}
                </div>
              </div>

              {importError && (
                <div className="p-3 bg-rose-50 text-rose-700 rounded-lg flex items-center space-x-2 border border-rose-200">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{importError}</span>
                </div>
              )}

              {parsedRows.length > 0 && (
                <div className="space-y-2">
                  <div className="font-bold text-slate-800">{parsedRows.length} Students Ready to Import:</div>
                  <div className="max-h-48 overflow-y-auto border border-slate-200 rounded-lg">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-100 text-[10px] font-bold uppercase text-slate-600">
                        <tr>
                          <th className="p-2">Name</th>
                          <th className="p-2">Adm No</th>
                          <th className="p-2">Class-Sec</th>
                          <th className="p-2">Aadhaar / PEN</th>
                          <th className="p-2">Mobile 1</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {parsedRows.map((r, idx) => (
                          <tr key={idx}>
                            <td className="p-2 font-medium text-slate-900">{r.name}</td>
                            <td className="p-2 font-mono text-slate-600">{r.admissionNo}</td>
                            <td className="p-2 text-slate-700">{r.className} {r.section}</td>
                            <td className="p-2 font-mono text-[11px]">{r.aadhaarNo} / {r.penNo}</td>
                            <td className="p-2 font-mono">{r.mobile1}</td>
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
                  onClick={() => { setShowImportModal(false); setParsedRows([]); setImportFileName(''); }}
                  className="px-4 py-2 border border-slate-300 text-slate-700 rounded-lg font-medium hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={parsedRows.length === 0}
                  onClick={handleConfirmImport}
                  className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white rounded-lg font-bold flex items-center space-x-1.5"
                >
                  <CheckCircle className="w-4 h-4" />
                  <span>Import {parsedRows.length} Students</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
