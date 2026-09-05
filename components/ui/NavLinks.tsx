'use client';

import { cn } from '@/lib/utils';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

const LINKS = [
  { href: '/', label: 'Dashboard' },
  { href: '/interview', label: 'New checkup' },
  { href: '/myprofile', label: 'Profile' },
] as const;

/**
 * Navbar links with an underline that grows on hover and stays put on the page
 * you are on. Hidden below `md`, where the account menu covers the same routes.
 */
const NavLinks = () => {
  const pathname = usePathname();

  return (
    <nav aria-label='Main' className='hidden md:block'>
      <ul className='flex list-none items-center gap-1 !pl-0'>
        {LINKS.map(({ href, label }) => {
          // Exact match for the dashboard, or "/" would light up everywhere.
          const isActive =
            href === '/' ? pathname === '/' : pathname.startsWith(href);

          return (
            <li key={href}>
              <Link
                href={href}
                aria-current={isActive ? 'page' : undefined}
                className={cn(
                  'group relative rounded-lg px-3 py-2 text-sm transition-colors duration-200',
                  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-200',
                  isActive
                    ? 'text-primary-200'
                    : 'text-light-100 hover:text-primary-200'
                )}
              >
                {label}
                <span
                  aria-hidden='true'
                  className={cn(
                    'absolute inset-x-3 -bottom-0.5 h-0.5 origin-left rounded-full bg-primary-200 transition-transform duration-300 ease-out motion-reduce:transition-none',
                    isActive
                      ? 'scale-x-100'
                      : 'scale-x-0 group-hover:scale-x-100 group-focus-visible:scale-x-100'
                  )}
                />
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
};

export default NavLinks;
