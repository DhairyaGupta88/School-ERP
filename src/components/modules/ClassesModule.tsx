'use client';

import React, { useState, useRef } from 'react';
import { useErp } from '@/context/ErpContext';
import { ClassItem } from '@/types/erp';
import {
  Layers,
  Plus,
  Trash2,
  Edit2,
  Check,
  X,
  Users,
  MessageSquare,
  Download,
  Upload,
  FileSpreadsheet,
  AlertCircle,
  CheckCircle
} from 'lucide-react';
import { getClassColor, getSectionBadgeColor } from '@/lib/colors';

export function ClassesModule() {
  const { schoolClasses, schoolStudents, addClass, updateClass, deleteClass, importClasses, showToast } = useErp();

  const [className, setClassName] = useState('');
  const [sectionsText, setSectionsText] = useState('A, B');
  const [classRemarks, setClassRemarks] = useState('');

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editSections, setEditSections] = useState('');
  const [editRemarks, setEditRemarks] = useState('');

  // CSV Import State
  const [showImportModal, setShowImportModal] = useState(false);
  const csvInputRef = useRef<HTMLInputElement>(null);
  const [parsedRows, setParsedRows] = useState<{ name: string; sections: string[]; remarks: string }[]>([]);
  const [importFileName, setImportFileName] = useState('');
  const [importError, setImportError] = useState<string | null>(null);

  const handleAddClass = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!className.trim()) {
      showToast('Please enter a Class name (e.g. Class 1 or Nursery).');
      return;
    }

    const exists = schoolClasses.some(
      c => c.name.toLowerCase() === className.trim().toLowerCase()
    );
    if (exists) {
      showToast(`Class "${className.trim()}" already exists.`);
      return;
    }

    const parsedSections = sectionsText
      .split(',')
      .map(s => s.trim().toUpperCase())
      .filter(Boolean);

    await addClass(
      className.trim(),
      parsedSections.length > 0 ? parsedSections : ['A'],
      classRemarks.trim()
    );
    setClassName('');
    setSectionsText('A, B');
    setClassRemarks('');
  };

  const startEdit = (cls: ClassItem) => {
    setEditingId(cls.id);
    setEditName(cls.name);
    setEditSections(cls.sections.join(', '));
    setEditRemarks(cls.remarks || '');
  };

  const handleSaveEdit = async (id: string) => {
    if (!editName.trim()) return;
    const parsed = editSections
      .split(',')
      .map(s => s.trim().toUpperCase())
      .filter(Boolean);

    await updateClass(id, editName.trim(), parsed.length > 0 ? parsed : ['A'], editRemarks);
    setEditingId(null);
  };

  // Export Classes CSV
  const handleExportCsv = () => {
    const headers = ['Class Name', 'Sections', 'Remarks'];
    const esc = (v: string) => `"${(v || '').replace(/"/g, '""')}"`;

    const rows = schoolClasses.map(c =>
      [esc(c.name), esc(c.sections.join(', ')), esc(c.remarks || '')].join(',')
    );

    const blob = new Blob([[headers.join(','), ...rows].join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `classes_sections_${new Date().toISOString().split('T')[0]}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showToast(`Exported ${schoolClasses.length} classes to CSV.`);
  };

  // Download Classes CSV Template
  const handleDownloadTemplate = () => {
    const headers = 'Class Name,Sections,Remarks';
    const sample = [
      'Nursery,"A, B",Playgroup Wing',
      'Class 1,"A, B, C",Primary Block',
      'Class 10,"A, B",Board Exam Batch'
    ];
    const blob = new Blob([[headers, ...sample].join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'classes_import_template.csv';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showToast('Classes CSV template downloaded.');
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
          setImportError('CSV file must have a header row and at least one class row.');
          return;
        }

        const dataLines = lines.slice(1);
        const parsed: { name: string; sections: string[]; remarks: string }[] = [];

        dataLines.forEach(line => {
          const cols = parseCsvLine(line);
          const [name, secStr, remarks] = cols;
          if (name) {
            const sections = (secStr || 'A')
              .split(/[,;|]/)
              .map(s => s.trim().toUpperCase())
              .filter(Boolean);
            parsed.push({
              name: name.trim(),
              sections: sections.length > 0 ? sections : ['A'],
              remarks: remarks || ''
            });
          }
        });

        if (parsed.length === 0) {
          setImportError('No valid classes found in CSV.');
        } else {
          setParsedRows(parsed);
        }
      } catch {
        setImportError('Could not parse CSV file.');
      }
    };
    reader.readAsText(file);
  };

  const handleConfirmImport = async () => {
    if (parsedRows.length === 0) return;
    await importClasses(parsedRows);
    setShowImportModal(false);
    setParsedRows([]);
    setImportFileName('');
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-gradient-to-r from-purple-600 to-indigo-600 text-white p-5 rounded-xl shadow-md flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold">Classes & Sections</h2>
          <p className="text-xs text-purple-100">
            Create your school classes (e.g., Nursery, LKG, Class 1 to Class 12), sections (A, B, C), or import/export CSV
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
            onClick={() => setShowImportModal(true)}
            className="px-3 py-2 bg-emerald-500 hover:bg-emerald-400 text-white rounded-lg text-xs font-semibold flex items-center space-x-1.5 shadow-xs"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>Import .CSV</span>
          </button>
        </div>
      </div>

      {/* Add Class Form */}
      <form onSubmit={handleAddClass} className="bg-white p-5 rounded-xl border border-slate-200 border-t-4 border-t-purple-500 shadow-sm">
        <h3 className="text-xs font-bold text-purple-700 uppercase tracking-wider mb-3">Add New Class</h3>
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-end text-xs">
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Class Name *</label>
            <input
              type="text"
              required
              value={className}
              onChange={e => setClassName(e.target.value)}
              placeholder="e.g. Nursery, Class 1"
              className="w-full p-2.5 border border-slate-300 rounded-lg text-slate-900 font-medium focus:outline-none focus:ring-2 focus:ring-purple-500/20 focus:border-purple-500"
            />
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">Sections (comma separated)</label>
            <input
              type="text"
              value={sectionsText}
              onChange={e => setSectionsText(e.target.value)}
              placeholder="e.g. A, B, C"
              className="w-full p-2.5 border border-slate-300 rounded-lg uppercase text-slate-900 font-medium focus:outline-none focus:ring-2 focus:ring-purple-500/20 focus:border-purple-500"
            />
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">Remarks (Optional)</label>
            <input
              type="text"
              value={classRemarks}
              onChange={e => setClassRemarks(e.target.value)}
              placeholder="Class teacher / room note"
              className="w-full p-2.5 border border-slate-300 rounded-lg text-slate-900 font-medium focus:outline-none focus:ring-2 focus:ring-purple-500/20 focus:border-purple-500"
            />
          </div>

          <div>
            <button
              type="submit"
              className="w-full px-5 py-2.5 bg-purple-600 hover:bg-purple-700 text-white rounded-lg font-semibold flex items-center justify-center space-x-1.5 shadow-sm"
            >
              <Plus className="w-4 h-4" />
              <span>Add Class</span>
            </button>
          </div>
        </div>
      </form>

      {/* Classes List */}
      {schoolClasses.length === 0 ? (
        <div className="bg-white p-10 rounded-xl border border-dashed border-slate-300 text-center space-y-2">
          <Layers className="w-8 h-8 text-purple-300 mx-auto" />
          <p className="text-sm font-semibold text-slate-700">No classes added yet</p>
          <p className="text-xs text-slate-400">
            Use the form above to add your first class or click &quot;Import .CSV&quot;.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {schoolClasses.map(cls => {
            const count = schoolStudents.filter(s => s.className === cls.name).length;
            const isEditing = editingId === cls.id;
            const color = getClassColor(cls.name);

            return (
              <div key={cls.id} className={`bg-white p-4 rounded-xl border border-slate-200 border-t-4 ${color.accent} shadow-sm space-y-3`}>
                {isEditing ? (
                  <div className="space-y-2.5 text-xs">
                    <div>
                      <label className="block font-semibold text-slate-600 mb-1">Class Name</label>
                      <input
                        type="text"
                        value={editName}
                        onChange={e => setEditName(e.target.value)}
                        className="w-full p-2 border border-slate-300 rounded-lg font-semibold text-slate-900"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-slate-600 mb-1">Sections (comma separated)</label>
                      <input
                        type="text"
                        value={editSections}
                        onChange={e => setEditSections(e.target.value)}
                        className="w-full p-2 border border-slate-300 rounded-lg uppercase text-slate-900"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-slate-600 mb-1">Remarks</label>
                      <input
                        type="text"
                        value={editRemarks}
                        onChange={e => setEditRemarks(e.target.value)}
                        placeholder="Optional note"
                        className="w-full p-2 border border-slate-300 rounded-lg text-slate-900"
                      />
                    </div>
                    <div className="flex justify-end space-x-2 pt-1">
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        className="p-1.5 text-slate-500 hover:bg-slate-100 rounded-lg"
                      >
                        <X className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleSaveEdit(cls.id)}
                        className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg font-semibold flex items-center space-x-1"
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>Save</span>
                      </button>
                    </div>
                  </div>
                ) : (
                  <>
                    <div className="flex items-start justify-between">
                      <div>
                        <span className={`inline-block px-2.5 py-0.5 rounded-lg text-sm font-bold border ${color.bg} ${color.text} ${color.border}`}>
                          {cls.name}
                        </span>
                        <div className="flex items-center space-x-1 text-xs text-slate-500 mt-1.5">
                          <Users className="w-3.5 h-3.5 text-slate-400" />
                          <span className="font-semibold text-slate-700">{count} {count === 1 ? 'Student' : 'Students'}</span>
                        </div>
                      </div>
                      <div className="flex items-center space-x-1">
                        <button
                          type="button"
                          onClick={() => startEdit(cls)}
                          className="p-1.5 text-indigo-600 hover:bg-indigo-50 rounded-lg"
                          title="Edit Class / Sections"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            if (confirm(`Delete "${cls.name}"?`)) {
                              deleteClass(cls.id);
                            }
                          }}
                          className="p-1.5 text-rose-500 hover:bg-rose-50 rounded-lg"
                          title="Delete Class"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    <div className="pt-2 border-t border-slate-100">
                      <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 block mb-1.5">
                        Sections
                      </span>
                      <div className="flex flex-wrap gap-1.5">
                        {cls.sections.map(sec => {
                          const secCount = schoolStudents.filter(
                            s => s.className === cls.name && s.section === sec
                          ).length;
                          return (
                            <span
                              key={sec}
                              className={`px-2.5 py-1 rounded-lg text-xs font-bold border ${getSectionBadgeColor(sec)}`}
                            >
                              Sec {sec} ({secCount})
                            </span>
                          );
                        })}
                      </div>
                    </div>

                    {cls.remarks && (
                      <div className="pt-2 border-t border-slate-100 flex items-start space-x-1.5 text-[11px] text-amber-800 bg-amber-50/80 p-2 rounded-lg">
                        <MessageSquare className="w-3.5 h-3.5 text-amber-600 shrink-0 mt-0.5" />
                        <span>{cls.remarks}</span>
                      </div>
                    )}
                  </>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Import Classes CSV Modal */}
      {showImportModal && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl shadow-2xl max-w-lg w-full max-h-[90vh] overflow-y-auto border border-slate-200">
            <div className="p-5 bg-gradient-to-r from-purple-600 to-indigo-600 text-white flex items-center justify-between">
              <div>
                <h3 className="font-bold text-base flex items-center space-x-2">
                  <FileSpreadsheet className="w-5 h-5" />
                  <span>Import Classes & Sections (.CSV)</span>
                </h3>
                <p className="text-xs text-purple-100">Upload a CSV file with Class Name, Sections, and Remarks</p>
              </div>
              <button
                type="button"
                onClick={() => { setShowImportModal(false); setParsedRows([]); setImportFileName(''); }}
                className="p-1 text-white/80 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-4 text-xs">
              <div className="p-4 bg-purple-50 rounded-xl border border-purple-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <div className="font-bold text-purple-900">Need the CSV format?</div>
                  <div className="text-[11px] text-purple-700">Columns: Class Name, Sections (e.g. &quot;A, B&quot;), Remarks</div>
                </div>
                <button
                  type="button"
                  onClick={handleDownloadTemplate}
                  className="px-3.5 py-2 bg-purple-600 hover:bg-purple-700 text-white rounded-lg font-semibold shrink-0 flex items-center space-x-1.5"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download Template</span>
                </button>
              </div>

              <div
                onClick={() => csvInputRef.current?.click()}
                className="border-2 border-dashed border-slate-300 hover:border-purple-400 rounded-xl p-8 text-center cursor-pointer bg-slate-50 hover:bg-slate-100"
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
                  {importFileName ? `Selected: ${importFileName}` : 'Click to select .csv file from your computer'}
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
                  <div className="font-bold text-slate-800">{parsedRows.length} Classes Ready to Import:</div>
                  <div className="max-h-48 overflow-y-auto border border-slate-200 rounded-lg">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-100 text-[10px] font-bold uppercase text-slate-600">
                        <tr>
                          <th className="p-2">Class Name</th>
                          <th className="p-2">Sections</th>
                          <th className="p-2">Remarks</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {parsedRows.map((r, idx) => (
                          <tr key={idx}>
                            <td className="p-2 font-semibold text-slate-900">{r.name}</td>
                            <td className="p-2 text-indigo-700 font-semibold">{r.sections.join(', ')}</td>
                            <td className="p-2 text-slate-600">{r.remarks || '—'}</td>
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
                  <span>Import {parsedRows.length} Classes</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
