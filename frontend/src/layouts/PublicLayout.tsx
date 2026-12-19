import { Outlet, useLocation } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { AmbientBackdrop } from '../components/AmbientBackdrop';
import { PublicNavbar } from '../components/PublicNavbar';
import { Footer } from '../components/Footer';
import { pageTransitionVariants } from '../animations/variants';

export function PublicLayout() {
  const { pathname } = useLocation();

  return (
    <div className="relative flex min-h-screen flex-col overflow-x-clip bg-[var(--bg-canvas)] text-[var(--ink-primary)] transition-colors duration-200">
      <AmbientBackdrop dense />
      <PublicNavbar />
      <main className="relative z-10 flex-1">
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
      </main>
      <Footer />
    </div>
  );
}
