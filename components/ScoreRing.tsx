'use client';

import { cn } from '@/lib/utils';
import { useEffect, useState } from 'react';

const RADIUS = 52;
const STROKE = 10;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;
const SWEEP_MS = 900;

/** Green for healthy, amber for watch, red for needs attention. */
const toneFor = (score: number) =>
  score >= 70
    ? { ring: 'stroke-success-100', text: 'text-success-100', word: 'Healthy' }
    : score >= 40
    ? { ring: 'stroke-yellow-400', text: 'text-yellow-400', word: 'Worth watching' }
    : {
        ring: 'stroke-destructive-100',
        text: 'text-destructive-100',
        word: 'Needs attention',
      };

/** Fast at first, easing to a stop, so the number settles rather than snapping. */
const easeOut = (t: number) => 1 - Math.pow(1 - t, 3);

/**
 * The wellness score as a ring that fills on arrival, with the number counting
 * up alongside it. A bare "72/100" said the same thing but read as body text;
 * this is the one number on the page worth looking at first.
 */
const ScoreRing = ({
  score,
  caption = 'Overall score',
}: {
  score: number | undefined;
  caption?: string;
}) => {
  const target = score ?? 0;
  const [shown, setShown] = useState(0);

  useEffect(() => {
    // Anyone who asked for less motion gets the final value immediately.
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setShown(target);
      return;
    }

    let frame = 0;
    const start = performance.now();

    const step = (now: number) => {
      const progress = Math.min((now - start) / SWEEP_MS, 1);
      setShown(Math.round(target * easeOut(progress)));
      if (progress < 1) frame = requestAnimationFrame(step);
    };

    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [target]);

  const tone = toneFor(target);
  const box = (RADIUS + STROKE) * 2;

  return (
    <div className='flex flex-col items-center gap-2'>
      <div className='group relative' style={{ width: box, height: box }}>
        <svg
          viewBox={`0 0 ${box} ${box}`}
          className='size-full -rotate-90 transition-transform duration-500 group-hover:scale-105'
          aria-hidden='true'
        >
          <circle
            cx={box / 2}
            cy={box / 2}
            r={RADIUS}
            fill='none'
            strokeWidth={STROKE}
            className='stroke-light-800'
          />
          <circle
            cx={box / 2}
            cy={box / 2}
            r={RADIUS}
            fill='none'
            strokeWidth={STROKE}
            strokeLinecap='round'
            strokeDasharray={CIRCUMFERENCE}
            strokeDashoffset={CIRCUMFERENCE * (1 - shown / 100)}
            className={tone.ring}
          />
        </svg>

        <div className='absolute inset-0 flex flex-col items-center justify-center'>
          <span className={cn('text-3xl font-bold leading-none', tone.text)}>
            {score === undefined ? '--' : shown}
          </span>
          <span className='text-xs text-light-400'>/ 100</span>
        </div>
      </div>

      <p className='text-center text-sm text-light-400'>
        {caption}
        {score !== undefined && (
          <>
            {' · '}
            <span className={tone.text}>{tone.word}</span>
          </>
        )}
      </p>
    </div>
  );
};

export default ScoreRing;
