'use client';

import { cn } from '@/lib/utils';
import { ChevronDown } from 'lucide-react';
import { useEffect, useState } from 'react';

type Category = { name: string; score: number; comment: string };

const toneFor = (score: number) =>
  score >= 70
    ? { bar: 'bg-success-100', text: 'text-success-100' }
    : score >= 40
    ? { bar: 'bg-yellow-400', text: 'text-yellow-400' }
    : { bar: 'bg-destructive-100', text: 'text-destructive-100' };

/**
 * The per-category scores as bars that fill on arrival, each row collapsible.
 * They start open, because the comments are the substance of the feedback — the
 * toggle is there to fold away the parts you have already read.
 */
const CategoryBreakdown = ({ categories }: { categories: Category[] }) => {
  // Bars animate from zero width, which only works if the first paint has them
  // at zero. Flipping this after mount is what gives them something to grow from.
  const [grown, setGrown] = useState(false);
  const [closed, setClosed] = useState<number[]>([]);

  useEffect(() => {
    const frame = requestAnimationFrame(() => setGrown(true));
    return () => cancelAnimationFrame(frame);
  }, []);

  const toggle = (index: number) =>
    setClosed((previous) =>
      previous.includes(index)
        ? previous.filter((item) => item !== index)
        : [...previous, index]
    );

  const allClosed = closed.length === categories.length;

  return (
    <div className='flex flex-col gap-4'>
      <div className='flex flex-wrap items-center justify-between gap-3'>
        <h2 className='text-2xl font-semibold'>Breakdown</h2>
        <button
          type='button'
          onClick={() =>
            setClosed(allClosed ? [] : categories.map((_, index) => index))
          }
          className='cursor-pointer rounded-full border border-light-600/40 px-3 py-1 text-sm text-light-400 transition-colors hover:border-primary-200 hover:text-primary-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-200'
        >
          {allClosed ? 'Expand all' : 'Collapse all'}
        </button>
      </div>

      <ul className='flex list-none flex-col gap-3 !pl-0'>
        {categories.map((category, index) => {
          const tone = toneFor(category.score);
          const isOpen = !closed.includes(index);

          return (
            <li
              key={category.name}
              className='rounded-2xl border border-light-600/30 bg-dark-200/40 p-4 transition-colors hover:border-light-600/60'
            >
              <button
                type='button'
                onClick={() => toggle(index)}
                aria-expanded={isOpen}
                className='group flex w-full cursor-pointer items-center gap-3 text-left focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary-200'
              >
                <span className='flex-1 text-base font-semibold text-light-100 transition-colors group-hover:text-primary-200'>
                  {category.name}
                </span>
                <span className={cn('text-base font-bold', tone.text)}>
                  {category.score}
                  <span className='text-sm font-normal text-light-400'>/100</span>
                </span>
                <ChevronDown
                  size={16}
                  aria-hidden='true'
                  className={cn(
                    'shrink-0 text-light-400 transition-transform duration-200',
                    isOpen && 'rotate-180'
                  )}
                />
              </button>

              {/* Track and fill. Decorative: the number above already says it. */}
              <div
                aria-hidden='true'
                className='mt-3 h-2 w-full overflow-hidden rounded-full bg-light-800'
              >
                <div
                  className={cn(
                    'h-full rounded-full transition-[width] duration-700 ease-out motion-reduce:transition-none',
                    tone.bar
                  )}
                  style={{
                    width: grown ? `${category.score}%` : '0%',
                    // Staggered, so the bars read as a sequence instead of a jump.
                    transitionDelay: `${index * 90}ms`,
                  }}
                />
              </div>

              <div
                className={cn(
                  'grid transition-[grid-template-rows] duration-300 ease-out motion-reduce:transition-none',
                  isOpen ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'
                )}
              >
                <p
                  className={cn(
                    // `min-h-0` is what lets the 0fr track actually collapse:
                    // without it the row is floored at the text's own height.
                    'min-h-0 overflow-hidden text-base leading-7 text-light-100 transition-opacity duration-200',
                    isOpen ? 'pt-3 opacity-100' : 'opacity-0'
                  )}
                >
                  {category.comment}
                </p>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
};

export default CategoryBreakdown;
