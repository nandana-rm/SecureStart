import React from 'react';
import Sidebar from './Sidebar';
import TopHeader from './TopHeader';
import Toast from './Toast';

export default function DashboardLayout({ children }) {
  return (
    <div className="flex min-h-screen bg-charcoal-900 text-charcoal-100 font-sans selection:bg-lavender/30 selection:text-white">
      {/* Fixed Left Sidebar */}
      <Sidebar />

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        <TopHeader />
        <main className="flex-1 p-8 overflow-y-auto max-w-[1600px] w-full mx-auto">
          {children}
        </main>
      </div>

      {/* Interactive Global Toast Alerts */}
      <Toast />
    </div>
  );
}
