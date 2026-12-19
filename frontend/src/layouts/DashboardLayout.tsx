import { useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { useAuth } from '../context/AuthContext';
import { AmbientBackdrop } from '../components/AmbientBackdrop';
import { Sidebar } from '../components/Sidebar';
import { Navbar } from '../components/Navbar';
import { DataSourceBanner } from '../components/DataSourceBanner';
import { pageTransitionVariants } from '../animations/variants';

export function DashboardLayout() {
  const { session } = useAuth();
  const { pathname } = useLocation();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  if (!session) return null;

  return (
    <div className="relative flex min-h-screen w-full overflow-x-clip">
      <AmbientBackdrop />
      <Sidebar
        role={session.role}
        collapsed={collapsed}
        onToggleCollapse={() => setCollapsed((c) => !c)}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
      />
      <div className="flex min-w-0 flex-1 flex-col">
        <Navbar onOpenMobileMenu={() => setMobileOpen(true)} />
        <main className="flex-1 px-3 pt-4 pb-6 sm:px-5 sm:pt-5 lg:px-6 lg:pt-5 lg:pb-8">
          <div className="mx-auto w-full min-w-0 max-w-[1600px]">
            <DataSourceBanner />
            <AnimatePresence mode="wait">
              <motion.div
                key={pathname}
                variants={pageTransitionVariants}
                initial="initial"
                animate="animate"
                exit="exit"
              >
                <Outlet />
              </motion.div>
            </AnimatePresence>
          </div>
        </main>
      </div>
    </div>
  );
}
