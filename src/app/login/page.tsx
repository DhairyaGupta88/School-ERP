'use client';

import React, { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { ErpProvider, useErp } from '@/context/ErpContext';
import { AuthScreen } from '@/components/auth/AuthScreen';

function LoginRouteContent() {
  const router = useRouter();
  const { authChecked, currentUser } = useErp();

  useEffect(() => {
    if (authChecked && currentUser) {
      router.replace('/');
    }
  }, [authChecked, currentUser, router]);

  if (!authChecked) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center text-sm text-indigo-200 font-medium">
        Checking session...
      </div>
    );
  }

  return <AuthScreen onSuccess={() => router.replace('/')} />;
}

export default function LoginPage() {
  return (
    <ErpProvider>
      <LoginRouteContent />
    </ErpProvider>
  );
}
