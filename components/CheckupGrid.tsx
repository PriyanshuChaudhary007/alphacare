'use client';

import { cn } from '@/lib/utils';
import { Search, X } from 'lucide-react';
import { Children, type ReactNode, useMemo, useState } from 'react';

type Meta = { id: string; role: string; type: string };

/** "Mix"/"mixed" came from the old generator; it means Medium here. */
const normalizeType = (type: string) =>
  /mix/i.test(type) ? 'Medium' : type.trim();

/**
 * Search and type filters over the checkup cards. The cards themselves are
 * rendered on the server (each one reads its own feedback), so they arrive here
 * as children and this component only decides which of them to show — no
 * refetching, and the filtering is instant.
 */
const CheckupGrid = ({
  meta,
  children,
}: {
  meta: Meta[];
  children: ReactNode;
}) => {
  const cards = Children.toArray(children);

  const [query, setQuery] = useState('');
  const [activeType, setActiveType] = useState('All');

  const types = useMemo(
    () => ['All', ...new Set(meta.map((item) => normalizeType(item.type)))],
    [meta]
  );

  const needle = query.trim().toLowerCase();

  const visible = meta
    .map((item, index) => ({ item, index }))
    .filter(({ item }) => {
      const matchesType =
        activeType === 'All' || normalizeType(item.type) === activeType;
      const matchesQuery =
        needle === '' ||
        `${item.role} ${item.type}`.toLowerCase().includes(needle);

      return matchesType && matchesQuery;
    });

  const isFiltered = needle !== '' || activeType !== 'All';

  const clear = () => {
    setQuery('');
    setActiveType('All');
  };

  return (
    <div className='flex flex-col gap-5'>
      <div className='flex flex-wrap items-center gap-3'>
        <div className='relative min-w-[14rem] flex-1 max-sm:w-full'>
          <Search
            size={16}
            aria-hidden='true'
            className='pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-light-400'
          />
          <input
            type='search'
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder='Search your checkups…'
            aria-label='Search your checkups'
            className='h-11 w-full rounded-full border border-light-600/30 bg-dark-200/50 pl-10 pr-10 text-sm text-light-100 transition-colors placeholder:text-light-400 hover:border-light-600/60 focus:border-primary-200 focus:outline-none'
          />
          {query !== '' && (
            <button
              type='button'
              onClick={() => setQuery('')}
              aria-label='Clear search'
              className='absolute right-3 top-1/2 -translate-y-1/2 cursor-pointer rounded-full p-1 text-light-400 transition-colors hover:text-primary-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-200'
            >
              <X size={14} />
            </button>
          )}
        </div>

        {types.length > 2 && (
          <div
            role='group'
            aria-label='Filter by focus'
            className='flex flex-wrap items-center gap-2'
          >
            {types.map((type) => (
              <button
                key={type}
                type='button'
                onClick={() => setActiveType(type)}
                aria-pressed={activeType === type}
                className={cn(
                  'cursor-pointer rounded-full border px-4 py-2 text-sm capitalize transition-all duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-200',
                  activeType === type
                    ? 'border-primary-200 bg-primary-200 font-semibold text-dark-100'
                    : 'border-light-600/30 bg-dark-200/50 text-light-100 hover:border-primary-200/60 hover:text-primary-200'
                )}
              >
                {type}
              </button>
            ))}
          </div>
        )}
      </div>

      {isFiltered && (
        <p className='text-sm text-light-400' role='status' aria-live='polite'>
          Showing {visible.length} of {meta.length}
          {visible.length === 0 ? '' : ' checkups'}
        </p>
      )}

      {visible.length > 0 ? (
        <div className='interviews-section'>
          {/* Already-rendered elements: `Children.toArray` keeps their keys. */}
          {visible.map(({ index }) => cards[index])}
        </div>
      ) : (
        <div className='card-border !w-full'>
          <div className='card-interview !items-start !gap-4'>
            <h3 className='text-xl'>Nothing matches that</h3>
            <p>
              No checkup on record matches
              {needle === '' ? ' this filter' : ` “${query.trim()}”`}.
            </p>
            <button
              type='button'
              onClick={clear}
              className='btn-secondary flex items-center transition-transform duration-200 hover:scale-105'
            >
              Clear filters
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default CheckupGrid;
