'use client';

import React from 'react';
import { ErpProvider, useErp } from '@/context/ErpContext';
import { Sidebar } from '@/components/layout/Sidebar';
import { Header } from '@/components/layout/Header';
import { SchoolSetup } from '@/components/modules/SchoolSetup';
import { DashboardModule } from '@/components/modules/DashboardModule';
import { ClassesModule } from '@/components/modules/ClassesModule';
import { StudentsModule } from '@/components/modules/StudentsModule';
import { AttendanceModule } from '@/components/modules/AttendanceModule';
import { FeesModule } from '@/components/modules/FeesModule';
import { ResultsModule } from '@/components/modules/ResultsModule';
import { TcDropoutModule } from '@/components/modules/TcDropoutModule';
import { BackupModule } from '@/components/modules/BackupModule';
import { AuthScreen } from '@/components/auth/AuthScreen';
import { CheckCircle2 } from 'lucide-react';

function ErpAppContent() {
  const { isLoading, authChecked, currentUser, schools, activeModule, toastMessage } = useErp();

  if (!authChecked || isLoading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center text-sm text-slate-500 font-medium">
        Loading your school data from computer...
      </div>
    );
  }

  if (!currentUser) {
    return (
      <>
        <AuthScreen />
        {toastMessage && (
          <div className="fixed bottom-6 right-6 z-50 bg-slate-900 text-white px-4 py-3 rounded-xl shadow-2xl border border-slate-700 flex items-center space-x-3 text-xs">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            <span className="font-medium">{toastMessage}</span>
          </div>
        )}
      </>
    );
  }

  // No default school — prompt user to add their own school cleanly
  if (schools.length === 0) {
    return (
      <>
        <SchoolSetup mode="onboarding" />
        {toastMessage && (
          <div className="fixed bottom-6 right-6 z-50 bg-slate-900 text-white px-4 py-3 rounded-xl shadow-2xl border border-slate-700 flex items-center space-x-3 text-xs">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            <span className="font-medium">{toastMessage}</span>
          </div>
        )}
      </>
    );
  }

  const renderModule = () => {
    switch (activeModule) {
      case 'dashboard':
        return <DashboardModule />;
      case 'classes':
        return <ClassesModule />;
      case 'students':
        return <StudentsModule />;
      case 'attendance':
        return <AttendanceModule />;
      case 'fees':
        return <FeesModule />;
      case 'results':
        return <ResultsModule />;
      case 'tc':
        return <TcDropoutModule />;
      case 'backup':
        return <BackupModule />;
      case 'school':
        return <SchoolSetup mode="manage" />;
      default:
        return <DashboardModule />;
    }
  };

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-slate-50 font-sans print:h-auto print:w-auto print:overflow-visible print:bg-white">
      <Sidebar />

      <div className="flex-1 flex flex-col h-full overflow-hidden print:h-auto print:overflow-visible">
        <Header />

        <main className="flex-1 overflow-y-auto p-6 bg-slate-50 print:overflow-visible print:p-0 print:bg-white">
          <div className="max-w-7xl mx-auto pb-10 print:max-w-none print:m-0 print:pb-0">
            {renderModule()}
          </div>
        </main>
      </div>

      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 bg-slate-900 text-white px-4 py-3 rounded-xl shadow-2xl border border-slate-700 flex items-center space-x-3 text-xs print:hidden">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span className="font-medium">{toastMessage}</span>
        </div>
      )}
    </div>
  );
}

export default function Home() {
  return (
    <ErpProvider>
      <ErpAppContent />
    </ErpProvider>
  );
}
