'use client';

import React, { useState, useRef } from 'react';
import { useErp } from '@/context/ErpContext';
import { SchoolProfile } from '@/types/erp';
import { Building2, Upload, Plus, Save, Trash2, CheckCircle2, Phone, MapPin, Mail, Calendar } from 'lucide-react';

interface SchoolSetupProps {
  mode?: 'onboarding' | 'manage';
}

export function SchoolSetup({ mode = 'manage' }: SchoolSetupProps) {
  const { schools, activeSchool, addSchool, updateSchool, switchSchool, deleteSchool, uploadPhoto, showToast } = useErp();

  const [isAddingNew, setIsAddingNew] = useState(mode === 'onboarding' || !activeSchool);
  const [editingSchoolId, setEditingSchoolId] = useState<string | null>(
    mode === 'manage' && activeSchool ? activeSchool.id : null
  );

  const fileInputRef = useRef<HTMLInputElement>(null);
  const [uploadingLogo, setUploadingLogo] = useState(false);

  const initialTarget = !isAddingNew && activeSchool ? activeSchool : null;

  const [form, setForm] = useState({
    name: initialTarget?.name || '',
    shortCode: initialTarget?.shortCode || '',
    affiliationNo: initialTarget?.affiliationNo || '',
    schoolCode: initialTarget?.schoolCode || '',
    address: initialTarget?.address || '',
    phone: initialTarget?.phone || '',
    phone2: initialTarget?.phone2 || '',
    email: initialTarget?.email || '',
    website: initialTarget?.website || '',
    academicYear: initialTarget?.academicYear || '2026 - 2027',
    currencySymbol: initialTarget?.currencySymbol || '₹',
    logoUrl: initialTarget?.logoUrl || ''
  });

  const handleEditExisting = (s: SchoolProfile) => {
    setIsAddingNew(false);
    setEditingSchoolId(s.id);
    setForm({
      name: s.name,
      shortCode: s.shortCode,
      affiliationNo: s.affiliationNo || '',
      schoolCode: s.schoolCode || '',
      address: s.address,
      phone: s.phone,
      phone2: s.phone2 || '',
      email: s.email,
      website: s.website || '',
      academicYear: s.academicYear,
      currencySymbol: s.currencySymbol || '₹',
      logoUrl: s.logoUrl || ''
    });
  };

  const handleStartAddNew = () => {
    setIsAddingNew(true);
    setEditingSchoolId(null);
    setForm({
      name: '',
      shortCode: '',
      affiliationNo: '',
      schoolCode: '',
      address: '',
      phone: '',
      phone2: '',
      email: '',
      website: '',
      academicYear: '2026 - 2027',
      currencySymbol: '₹',
      logoUrl: ''
    });
  };

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      setUploadingLogo(true);
      const url = await uploadPhoto(file);
      setForm(prev => ({ ...prev, logoUrl: url }));
      showToast('School logo uploaded.');
    } catch {
      showToast('Could not upload logo.');
    } finally {
      setUploadingLogo(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim() || !form.address.trim() || !form.phone.trim()) {
      showToast('Please enter School Name, Address, and Phone Number.');
      return;
    }

    const code =
      form.shortCode.trim() ||
      form.name
        .split(' ')
        .map(w => w[0])
        .join('')
        .toUpperCase()
        .slice(0, 5);

    if (isAddingNew || !editingSchoolId) {
      await addSchool({
        name: form.name.trim(),
        shortCode: code,
        affiliationNo: form.affiliationNo.trim(),
        schoolCode: form.schoolCode.trim(),
        address: form.address.trim(),
        phone: form.phone.trim(),
        phone2: form.phone2.trim(),
        email: form.email.trim(),
        website: form.website.trim(),
        academicYear: form.academicYear.trim() || '2026 - 2027',
        currencySymbol: form.currencySymbol || '₹',
        logoUrl: form.logoUrl
      });
    } else {
      await updateSchool(editingSchoolId, {
        name: form.name.trim(),
        shortCode: code,
        affiliationNo: form.affiliationNo.trim(),
        schoolCode: form.schoolCode.trim(),
        address: form.address.trim(),
        phone: form.phone.trim(),
        phone2: form.phone2.trim(),
        email: form.email.trim(),
        website: form.website.trim(),
        academicYear: form.academicYear.trim(),
        currencySymbol: form.currencySymbol || '₹',
        logoUrl: form.logoUrl
      });
    }
  };

  return (
    <div className={mode === 'onboarding' ? 'min-h-screen bg-slate-50 flex items-center justify-center p-4' : 'space-y-6'}>
      <div className={mode === 'onboarding' ? 'max-w-2xl w-full bg-white rounded-2xl shadow-xl border border-slate-200 p-6 sm:p-8' : 'space-y-6'}>
        {/* Onboarding Header */}
        {mode === 'onboarding' ? (
          <div className="text-center mb-6">
            <div className="w-14 h-14 bg-indigo-600 text-white rounded-2xl flex items-center justify-center mx-auto mb-3 shadow-md">
              <Building2 className="w-7 h-7" />
            </div>
            <h1 className="text-2xl font-bold text-slate-900">Set Up Your School ERP</h1>
            <p className="text-sm text-slate-500 mt-1">
              Add your independent school details below. Everything saves automatically to your computer.
            </p>
          </div>
        ) : (
          <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="text-lg font-bold text-slate-900">School Profile & Branches</h2>
              <p className="text-xs text-slate-500">Edit your school details or add another independent school</p>
            </div>
            <button
              type="button"
              onClick={handleStartAddNew}
              className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-semibold flex items-center space-x-1.5 self-start sm:self-auto"
            >
              <Plus className="w-4 h-4" />
              <span>Add New School</span>
            </button>
          </div>
        )}

        {/* List of added schools in manage mode */}
        {mode === 'manage' && schools.length > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {schools.map(s => {
              const isActive = activeSchool?.id === s.id;
              return (
                <div
                  key={s.id}
                  className={`p-4 rounded-xl border bg-white transition-all flex items-start justify-between gap-3 ${
                    isActive ? 'border-indigo-500 ring-2 ring-indigo-500/15' : 'border-slate-200'
                  }`}
                >
                  <div className="flex items-start space-x-3">
                    {s.logoUrl ? (
                      <img src={s.logoUrl} alt={s.name} className="w-12 h-12 rounded-lg object-cover border border-slate-200" />
                    ) : (
                      <div className="w-12 h-12 rounded-lg bg-indigo-50 text-indigo-700 font-bold flex items-center justify-center text-sm shrink-0">
                        {s.shortCode || 'SCH'}
                      </div>
                    )}
                    <div className="text-xs space-y-1">
                      <div className="font-bold text-slate-900 text-sm flex items-center space-x-2">
                        <span>{s.name}</span>
                        {isActive && (
                          <span className="px-2 py-0.5 bg-emerald-100 text-emerald-700 rounded-full text-[10px] font-bold">
                            Active
                          </span>
                        )}
                      </div>
                      <div className="text-slate-500 flex items-center space-x-1">
                        <MapPin className="w-3 h-3 shrink-0" />
                        <span>{s.address}</span>
                      </div>
                      <div className="text-slate-500 flex items-center space-x-1">
                        <Phone className="w-3 h-3 shrink-0" />
                        <span>{s.phone}</span>
                      </div>
                      <div className="flex flex-wrap items-center gap-2 pt-0.5 text-[11px]">
                        <span className="px-2 py-0.5 rounded bg-indigo-50 text-indigo-800 border border-indigo-200 font-semibold">
                          Aff. No.: {s.affiliationNo || '—'}
                        </span>
                        <span className="px-2 py-0.5 rounded bg-purple-50 text-purple-800 border border-purple-200 font-semibold">
                          School Code: {s.schoolCode || '—'}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-col space-y-1.5 shrink-0">
                    {!isActive && (
                      <button
                        type="button"
                        onClick={() => switchSchool(s.id)}
                        className="px-2.5 py-1 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 rounded text-[11px] font-semibold"
                      >
                        Select
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => handleEditExisting(s)}
                      className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded text-[11px] font-semibold"
                    >
                      Edit
                    </button>
                    {schools.length > 1 && (
                      <button
                        type="button"
                        onClick={() => {
                          if (confirm(`Delete school "${s.name}" and all its students/records?`)) {
                            deleteSchool(s.id);
                          }
                        }}
                        className="p-1 text-rose-500 hover:bg-rose-50 rounded self-end"
                        title="Delete School"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* School Form */}
        <form onSubmit={handleSubmit} className={mode === 'manage' ? 'bg-white p-6 rounded-xl border border-slate-200 shadow-sm space-y-4' : 'space-y-4'}>
          {mode === 'manage' && (
            <h3 className="text-sm font-bold text-slate-900 border-b border-slate-100 pb-3">
              {isAddingNew ? 'Add New Independent School' : `Editing: ${form.name || 'School Details'}`}
            </h3>
          )}

          {/* Logo Upload */}
          <div className="flex items-center space-x-4">
            <div
              onClick={() => fileInputRef.current?.click()}
              className="w-16 h-16 rounded-xl border-2 border-dashed border-slate-300 hover:border-indigo-400 flex items-center justify-center cursor-pointer overflow-hidden bg-slate-50 shrink-0"
            >
              {form.logoUrl ? (
                <img src={form.logoUrl} alt="School Logo" className="w-full h-full object-cover" />
              ) : (
                <Upload className="w-5 h-5 text-slate-400" />
              )}
            </div>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleLogoUpload}
              className="hidden"
            />
            <div className="text-xs">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="font-semibold text-indigo-600 hover:text-indigo-800"
              >
                {uploadingLogo ? 'Uploading...' : 'Upload School Logo (Optional)'}
              </button>
              <p className="text-slate-400 text-[11px] mt-0.5">PNG or JPG image saved on your computer.</p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
            <div className="sm:col-span-2">
              <label className="block font-semibold text-slate-700 mb-1">School Name *</label>
              <input
                type="text"
                required
                value={form.name}
                onChange={e => setForm({ ...form, name: e.target.value })}
                placeholder="e.g. Sunrise Public School"
                className="w-full p-2.5 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">Short Code</label>
              <input
                type="text"
                value={form.shortCode}
                onChange={e => setForm({ ...form, shortCode: e.target.value.toUpperCase() })}
                placeholder="e.g. SPS"
                className="w-full p-2.5 border border-slate-300 rounded-lg uppercase font-mono"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Aff. No. (Affiliation Number)</label>
              <input
                type="text"
                value={form.affiliationNo}
                onChange={e => setForm({ ...form, affiliationNo: e.target.value })}
                placeholder="e.g. 2130001"
                className="w-full p-2.5 border border-slate-300 rounded-lg font-mono focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">School Code</label>
              <input
                type="text"
                value={form.schoolCode}
                onChange={e => setForm({ ...form, schoolCode: e.target.value })}
                placeholder="e.g. 60123"
                className="w-full p-2.5 border border-slate-300 rounded-lg font-mono focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
              />
            </div>
          </div>

          <div className="text-xs">
            <label className="block font-semibold text-slate-700 mb-1">School Full Address *</label>
            <input
              type="text"
              required
              value={form.address}
              onChange={e => setForm({ ...form, address: e.target.value })}
              placeholder="Street, Area, City, State, Pin Code"
              className="w-full p-2.5 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Phone Number 1 *</label>
              <input
                type="text"
                required
                value={form.phone}
                onChange={e => setForm({ ...form, phone: e.target.value })}
                placeholder="e.g. 9876543210"
                className="w-full p-2.5 border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Phone Number 2 (Optional)</label>
              <input
                type="text"
                value={form.phone2}
                onChange={e => setForm({ ...form, phone2: e.target.value })}
                placeholder="Alternate contact number"
                className="w-full p-2.5 border border-slate-300 rounded-lg"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Email (Optional)</label>
              <input
                type="email"
                value={form.email}
                onChange={e => setForm({ ...form, email: e.target.value })}
                placeholder="school@example.com"
                className="w-full p-2.5 border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Website (Optional)</label>
              <input
                type="text"
                value={form.website}
                onChange={e => setForm({ ...form, website: e.target.value })}
                placeholder="www.yourschool.com"
                className="w-full p-2.5 border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Academic Year</label>
              <input
                type="text"
                value={form.academicYear}
                onChange={e => setForm({ ...form, academicYear: e.target.value })}
                placeholder="2026 - 2027"
                className="w-full p-2.5 border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Currency Symbol</label>
              <select
                value={form.currencySymbol}
                onChange={e => setForm({ ...form, currencySymbol: e.target.value })}
                className="w-full p-2.5 border border-slate-300 rounded-lg bg-white font-semibold"
              >
                <option value="₹">₹ (INR - Rupee)</option>
                <option value="$">$ (USD - Dollar)</option>
                <option value="€">€ (EUR - Euro)</option>
                <option value="£">£ (GBP - Pound)</option>
                <option value="AED">AED</option>
              </select>
            </div>
          </div>

          <div className="pt-3 flex items-center justify-end space-x-3">
            {mode === 'manage' && isAddingNew && schools.length > 0 && (
              <button
                type="button"
                onClick={() => activeSchool && handleEditExisting(activeSchool)}
                className="px-4 py-2 border border-slate-300 rounded-lg text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
            )}
            <button
              type="submit"
              className="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-bold shadow-sm flex items-center space-x-2"
            >
              <Save className="w-4 h-4" />
              <span>{isAddingNew ? 'Save & Create School' : 'Update School Details'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
