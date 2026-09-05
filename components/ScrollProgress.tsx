'use client';

import { cn } from '@/lib/utils';
import { ArrowUp } from 'lucide-react';
import { useEffect, useState } from 'react';

/**
 * Two scroll affordances that share one listener: a progress bar across the top
 * of the window, and a back-to-top button that appears once there is enough
 * page behind you to make it worth having. The dashboard and the feedback page
 * are both long enough to lose your place in.
 */
const ScrollProgress = () => {
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    const onScroll = () => {
      const scrollable =
        document.documentElement.scrollHeight - window.innerHeight;

      // A page shorter than the viewport has nothing to progress through, and
      // dividing by zero would peg the bar at full width.
      setProgress(scrollable > 0 ? window.scrollY / scrollable : 0);
    };

    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);

    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, []);

  const toTop = () => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    window.scrollTo({ top: 0, behavior: reduced ? 'auto' : 'smooth' });
    if (reduced) return;

    // Some browsers drop a smooth scroll request entirely rather than falling
    // back to an instant one, which leaves the button looking broken. Landing
    // at the top matters more than the animation, so check shortly afterwards
    // that something moved and jump if it did not.
    const from = window.scrollY;
    setTimeout(() => {
      if (window.scrollY === from) window.scrollTo({ top: 0, behavior: 'auto' });
    }, 80);
  };

  const isScrolled = progress > 0.08;

  return (
    <>
      <div
        aria-hidden='true'
        className='fixed inset-x-0 top-0 z-50 h-0.5 origin-left bg-primary-200 transition-transform duration-150 ease-out motion-reduce:transition-none'
        style={{ transform: `scaleX(${progress})` }}
      />

      <button
        type='button'
        onClick={toTop}
        // Hidden from assistive tech while it is invisible, or a screen reader
        // offers a button that does nothing at the top of the page.
        aria-hidden={!isScrolled}
        tabIndex={isScrolled ? 0 : -1}
        aria-label='Back to top'
        title='Back to top'
        className={cn(
          // Bottom-left, because the help chat launcher owns the bottom-right
          // corner; keeping both there would stack them on top of each other.
          'group fixed bottom-6 left-6 z-40 flex size-11 cursor-pointer items-center justify-center rounded-full border border-light-600/40 bg-dark-200/90 text-light-100 shadow-lg shadow-black/40 backdrop-blur transition-all duration-300 ease-out motion-reduce:transition-none',
          'hover:border-primary-200 hover:text-primary-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-200',
          isScrolled
            ? 'visible translate-y-0 opacity-100'
            : 'invisible translate-y-3 opacity-0'
        )}
      >
        <ArrowUp
          size={18}
          aria-hidden='true'
          className='transition-transform duration-200 group-hover:-translate-y-0.5'
        />
      </button>
    </>
  );
};

export default ScrollProgress;
