'use client';

import React, { useState, useEffect } from 'react';
import { useErp } from '@/context/ErpContext';
import {
  Lock,
  User,
  UserPlus,
  LogIn,
  Eye,
  EyeOff,
  GraduationCap,
  ShieldCheck,
  AlertCircle
} from 'lucide-react';

interface AuthScreenProps {
  initialMode?: 'login' | 'register';
  onSuccess?: () => void;
}

export function AuthScreen({ initialMode, onSuccess }: AuthScreenProps) {
  const { hasAnyAccount, loginAccount, registerAccount } = useErp();

  const [mode, setMode] = useState<'login' | 'register'>(
    initialMode || (hasAnyAccount ? 'login' : 'register')
  );

  useEffect(() => {
    if (!initialMode && !hasAnyAccount) {
      setMode('register');
    }
  }, [hasAnyAccount, initialMode]);

  const [userId, setUserId] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [role, setRole] = useState('Admin');

  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const switchMode = (next: 'login' | 'register') => {
    setMode(next);
    setErrorMsg('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSubmitting(true);

    try {
      if (mode === 'login') {
        const res = await loginAccount(userId, password);
        if (!res.ok) {
          setErrorMsg(res.error || 'Invalid User ID or Password.');
          return;
        }
        onSuccess?.();
      } else {
        if (password !== confirmPassword) {
          setErrorMsg('Passwords do not match.');
          return;
        }
        const res = await registerAccount({
          fullName,
          userId,
          password,
          confirmPassword,
          role
        });
        if (!res.ok) {
          setErrorMsg(res.error || 'Could not register account.');
          return;
        }
        onSuccess?.();
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-indigo-950 to-purple-950 flex items-center justify-center p-4">
      <div className="max-w-md w-full bg-white rounded-2xl shadow-2xl border border-indigo-200 overflow-hidden">
        {/* Top Brand Banner */}
        <div className="bg-gradient-to-r from-indigo-700 via-purple-700 to-blue-700 p-6 text-white text-center space-y-2">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-white/15 backdrop-blur-xs border border-white/25 flex items-center justify-center shadow-lg">
            <GraduationCap className="w-8 h-8 text-amber-300" />
          </div>
          <h1 className="text-xl font-extrabold tracking-tight">School ERP Portal</h1>
          <p className="text-xs text-indigo-100">
            Local Independent School Management • Auto-Saved on PC
          </p>
        </div>

        {/* Mode Tabs: Login vs Register Account */}
        <div className="p-2 bg-slate-100 border-b border-slate-200 grid grid-cols-2 gap-1.5">
          <button
            type="button"
            onClick={() => switchMode('login')}
            className={`py-2.5 rounded-xl text-xs font-bold flex items-center justify-center space-x-1.5 transition-all ${
              mode === 'login'
                ? 'bg-indigo-600 text-white shadow-sm'
                : 'text-slate-700 hover:bg-white'
            }`}
          >
            <LogIn className="w-4 h-4" />
            <span>Sign In</span>
          </button>
          <button
            type="button"
            onClick={() => switchMode('register')}
            className={`py-2.5 rounded-xl text-xs font-bold flex items-center justify-center space-x-1.5 transition-all ${
              mode === 'register'
                ? 'bg-emerald-600 text-white shadow-sm'
                : 'text-slate-700 hover:bg-white'
            }`}
          >
            <UserPlus className="w-4 h-4" />
            <span>Register Account</span>
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4 text-xs">
          {!hasAnyAccount && (
            <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 flex items-start space-x-2">
              <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
              <div>
                <span className="font-bold block">First-Time Setup</span>
                Register your User ID and Password below to protect your School ERP data. Your saved school records remain safe.
              </div>
            </div>
          )}

          {errorMsg && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 font-semibold flex items-center space-x-2">
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {mode === 'register' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Full Name *</label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={e => setFullName(e.target.value)}
                  placeholder="e.g. Principal / Admin"
                  className="w-full p-2.5 border border-slate-300 rounded-lg font-medium focus:outline-none focus:border-indigo-500"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Role</label>
                <select
                  value={role}
                  onChange={e => setRole(e.target.value)}
                  className="w-full p-2.5 border border-slate-300 rounded-lg bg-white font-semibold"
                >
                  <option value="Admin">Admin</option>
                  <option value="Principal">Principal</option>
                  <option value="Clerk">Clerk / Office</option>
                  <option value="Teacher">Teacher</option>
                </select>
              </div>
            </div>
          )}

          <div>
            <label className="block font-bold text-slate-700 mb-1">User ID *</label>
            <div className="relative">
              <User className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                required
                autoComplete="username"
                value={userId}
                onChange={e => setUserId(e.target.value)}
                placeholder="Enter your User ID (e.g. admin)"
                className="w-full pl-9 pr-3 py-2.5 border border-slate-300 rounded-lg font-semibold focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
              />
            </div>
          </div>

          <div>
            <label className="block font-bold text-slate-700 mb-1">Password *</label>
            <div className="relative">
              <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type={showPassword ? 'text' : 'password'}
                required
                autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                value={password}
                onChange={e => setPassword(e.target.value)}
                placeholder="Enter your Password"
                className="w-full pl-9 pr-10 py-2.5 border border-slate-300 rounded-lg font-semibold focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
              />
              <button
                type="button"
                onClick={() => setShowPassword(prev => !prev)}
                className="absolute right-2.5 top-2 text-slate-500 hover:text-slate-800 p-1"
                title={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {mode === 'register' && (
            <div>
              <label className="block font-bold text-slate-700 mb-1">Confirm Password *</label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={e => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter your Password"
                  className="w-full pl-9 pr-3 py-2.5 border border-slate-300 rounded-lg font-semibold focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                />
              </div>
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className={`w-full py-3 rounded-xl text-white font-bold text-xs shadow-md transition-all flex items-center justify-center space-x-2 disabled:opacity-60 ${
              mode === 'login'
                ? 'bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700'
                : 'bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700'
            }`}
          >
            {mode === 'login' ? <LogIn className="w-4 h-4" /> : <UserPlus className="w-4 h-4" />}
            <span>
              {submitting
                ? mode === 'login'
                  ? 'Signing In...'
                  : 'Creating Account...'
                : mode === 'login'
                ? 'Sign In to School ERP'
                : 'Create Account & Sign In'}
            </span>
          </button>

          <div className="pt-2 border-t border-slate-100 text-center text-slate-600">
            {mode === 'login' ? (
              <span>
                Need a new account?{' '}
                <button
                  type="button"
                  onClick={() => switchMode('register')}
                  className="font-bold text-emerald-700 hover:underline"
                >
                  Register Account
                </button>
              </span>
            ) : (
              <span>
                Already have a User ID?{' '}
                <button
                  type="button"
                  onClick={() => switchMode('login')}
                  className="font-bold text-indigo-700 hover:underline"
                >
                  Sign In here
                </button>
              </span>
            )}
          </div>
        </form>
      </div>
    </div>
  );
}
