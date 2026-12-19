import { Link } from 'react-router-dom';
import { ArrowLeft, Compass } from 'lucide-react';

export function NotFoundPage() {
  return (
    <div className="mx-auto flex min-h-[70vh] max-w-xl flex-col items-center justify-center px-4 text-center">
      <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl border border-[#00D5FF]/35 bg-[#00D5FF]/12 text-[#00D5FF]">
        <Compass className="h-8 w-8" />
      </div>
      <p className="font-mono text-xs font-semibold tracking-widest text-[#00D5FF]">ERROR 404</p>
      <h1 className="mt-2 font-display text-3xl font-bold text-[#F4F7FC]">Route Not Found</h1>
      <p className="mt-2 text-sm text-[#94A6C8]">
        The CIVIX AI view you requested does not exist or has moved.
      </p>
      <Link
        to="/"
        className="btn-gradient-primary mt-6 inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-xs font-semibold text-white"
      >
        <ArrowLeft className="h-4 w-4" />
        Return to Home
      </Link>
    </div>
  );
}
