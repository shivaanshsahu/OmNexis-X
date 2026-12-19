import { Outlet, useLocation } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { AmbientBackdrop } from '../components/AmbientBackdrop';
import { PublicNavbar } from '../components/PublicNavbar';
import { Footer } from '../components/Footer';
import { pageTransitionVariants } from '../animations/variants';

export function PublicLayout() {
  const { pathname } = useLocation();

  return (
    <div className="relative flex min-h-screen flex-col">
      <AmbientBackdrop dense />
      <PublicNavbar />
      <main className="flex-1">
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
