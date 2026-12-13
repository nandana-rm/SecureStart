import React from 'react';
import Sidebar from './Sidebar';
import TopHeader from './TopHeader';
import Toast from './Toast';

export default function DashboardLayout({ children }) {
  const [mobileMenuOpen, setMobileMenuOpen] = React.useState(false);

  return (
    <div className="flex min-h-screen bg-[#13141a] text-charcoal-100 font-sans selection:bg-lavender/30 selection:text-white">
      <Sidebar
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="flex-1 flex flex-col min-w-0">
        <TopHeader onOpenMobileMenu={() => setMobileMenuOpen(true)} />
        <main className="flex-1 p-5 sm:p-7 lg:p-8 overflow-y-auto max-w-[1440px] w-full mx-auto">
          {children}
        </main>
      </div>

      <Toast />
    </div>
  );
}
