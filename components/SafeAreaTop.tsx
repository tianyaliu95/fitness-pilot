'use client';

import { useEffect, useState } from 'react';

/** Home-screen app: once scrolled, keep content from showing behind the clock / Dynamic Island. */
export function SafeAreaTop() {
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <div
      aria-hidden
      className={`pointer-events-none fixed inset-x-0 top-0 z-30 h-[env(safe-area-inset-top,0px)] bg-[#e8eef5]/95 backdrop-blur-md transition-opacity duration-150 md:hidden ${
        scrolled ? 'opacity-100' : 'opacity-0'
      }`}
    />
  );
}
