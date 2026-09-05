/* eslint-disable @next/next/no-img-element */
'use client';

import { signOut } from '@/lib/actions/auth.action';
import { cn } from '@/lib/utils';
import {
  ChevronDown,
  LayoutDashboard,
  Loader2,
  LogOut,
  Stethoscope,
  UserRound,
} from 'lucide-react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  type KeyboardEvent,
  useEffect,
  useRef,
  useState,
  useTransition,
} from 'react';

/** Menu destinations, in the order they are listed. */
const MENU_LINKS = [
  { href: '/', label: 'Dashboard', Icon: LayoutDashboard },
  { href: '/interview', label: 'New checkup', Icon: Stethoscope },
  { href: '/myprofile', label: 'Your profile', Icon: UserRound },
] as const;

const Dropdown = ({ user }: { user: User }) => {
  const router = useRouter();
  const pathname = usePathname();

  const [open, setOpen] = useState(false);
  const [isSigningOut, startSignOut] = useTransition();

  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const wrapperRef = useRef<HTMLDivElement>(null);

  // Closing on navigation matters because the panel outlives the click: the
  // links are client-side, so without this it stays open over the new page.
  useEffect(() => setOpen(false), [pathname]);

  useEffect(() => {
    if (!open) return;

    const onPointerDown = (event: PointerEvent) => {
      if (!wrapperRef.current?.contains(event.target as Node)) setOpen(false);
    };

    document.addEventListener('pointerdown', onPointerDown);
    return () => document.removeEventListener('pointerdown', onPointerDown);
  }, [open]);

  /** The menu's focusable rows, in DOM order. */
  const items = (): HTMLElement[] =>
    Array.from(panelRef.current?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? []);

  const focusItem = (index: number) => {
    const all = items();
    if (all.length === 0) return;

    // Wrap around, so holding one arrow key cycles instead of dead-ending.
    all[(index + all.length) % all.length]?.focus();
  };

  /** Arrow, Home, End and Escape, as a menu is expected to behave. */
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const all = items();
    const current = all.indexOf(document.activeElement as HTMLElement);

    switch (event.key) {
      case 'Escape':
        event.preventDefault();
        setOpen(false);
        // Send focus back where it came from, or it lands on <body> and the
        // next Tab starts again from the top of the page.
        triggerRef.current?.focus();
        break;
      case 'ArrowDown':
        event.preventDefault();
        if (!open) {
          setOpen(true);
          break;
        }
        focusItem(current + 1);
        break;
      case 'ArrowUp':
        event.preventDefault();
        if (!open) {
          setOpen(true);
          break;
        }
        focusItem(current - 1);
        break;
      case 'Home':
        if (!open) break;
        event.preventDefault();
        focusItem(0);
        break;
      case 'End':
        if (!open) break;
        event.preventDefault();
        focusItem(all.length - 1);
        break;
    }
  };

  const handleSignOut = () =>
    startSignOut(async () => {
      await signOut();
      // signOut only clears the cookie; nothing navigates on its own, and the
      // dashboard would keep rendering stale data until something did.
      router.replace('/sign-in');
    });

  const avatarURL = `https://api.dicebear.com/7.x/adventurer/svg?seed=${user.id}`;

  return (
    <div ref={wrapperRef} className='relative' onKeyDown={onKeyDown}>
      <button
        ref={triggerRef}
        type='button'
        onClick={() => setOpen((wasOpen) => !wasOpen)}
        // The avatar is decorative and the name is hidden on small screens, so
        // without this the button has no accessible name on a phone.
        aria-label={`Account menu for ${user.name}`}
        aria-haspopup='menu'
        aria-expanded={open}
        aria-controls='user-menu'
        className={cn(
          'group flex cursor-pointer items-center gap-2.5 rounded-full border py-1.5 pl-1.5 pr-3 transition-all duration-200',
          'hover:border-primary-200/60 hover:bg-dark-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-200',
          open
            ? 'border-primary-200/60 bg-dark-200'
            : 'border-light-600/30 bg-dark-200/50'
        )}
      >
        <span className='relative shrink-0'>
          <img
            src={avatarURL}
            alt=''
            aria-hidden='true'
            width={32}
            height={32}
            className='size-8 rounded-full bg-black object-cover transition-transform duration-300 group-hover:scale-110'
          />
          {/* Signed-in marker. Decorative: the name beside it already says who. */}
          <span className='absolute -bottom-0.5 -right-0.5 size-2.5 rounded-full border-2 border-dark-100 bg-success-100' />
        </span>

        <span className='hidden max-w-[10rem] truncate text-sm font-medium text-light-100 sm:block'>
          {user.name}
        </span>

        <ChevronDown
          size={16}
          aria-hidden='true'
          className={cn(
            'shrink-0 text-light-400 transition-transform duration-200 group-hover:text-primary-200',
            open && 'rotate-180 text-primary-200'
          )}
        />
      </button>

      {/*
        Kept mounted so it can animate out as well as in. `invisible` (rather
        than `hidden`) is what takes the rows out of the tab order while closed.
        Anchored right: the old menu opened leftwards from the trigger and hung
        off the edge of the navbar.
      */}
      <div
        ref={panelRef}
        id='user-menu'
        role='menu'
        aria-label='Account menu'
        aria-hidden={!open}
        className={cn(
          'absolute right-0 top-[calc(100%+0.625rem)] z-50 w-60 origin-top-right rounded-2xl border border-light-600/30 bg-dark-200/95 p-2 shadow-2xl shadow-black/50 backdrop-blur-md',
          'transition-all duration-200 ease-out motion-reduce:transition-none',
          open
            ? 'visible translate-y-0 scale-100 opacity-100'
            : 'invisible -translate-y-1 scale-95 opacity-0'
        )}
      >
        <div className='flex flex-col gap-0.5 border-b border-light-600/20 px-3 pb-3 pt-2'>
          <p className='truncate text-sm font-semibold text-light-100'>
            {user.name}
          </p>
          <p className='truncate text-xs text-light-400'>{user.email}</p>
        </div>

        <ul className='flex list-none flex-col gap-1 !pl-0 py-2'>
          {MENU_LINKS.map(({ href, label, Icon }) => {
            const isActive =
              href === '/' ? pathname === '/' : pathname.startsWith(href);

            return (
              <li key={href}>
                <Link
                  href={href}
                  role='menuitem'
                  aria-current={isActive ? 'page' : undefined}
                  className={cn(
                    'group/row flex items-center gap-3 rounded-xl px-3 py-2 text-sm transition-all duration-200',
                    'hover:bg-light-800 hover:pl-4 focus-visible:bg-light-800 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-primary-200',
                    isActive
                      ? 'bg-light-800/60 text-primary-200'
                      : 'text-light-100'
                  )}
                >
                  <Icon
                    size={16}
                    aria-hidden='true'
                    className='shrink-0 transition-transform duration-200 group-hover/row:scale-110'
                  />
                  {label}
                  {isActive && (
                    <span className='ml-auto size-1.5 rounded-full bg-primary-200' />
                  )}
                </Link>
              </li>
            );
          })}
        </ul>

        <div className='border-t border-light-600/20 pt-2'>
          <button
            type='button'
            role='menuitem'
            onClick={handleSignOut}
            disabled={isSigningOut}
            className='group/row flex w-full cursor-pointer items-center gap-3 rounded-xl px-3 py-2 text-sm text-light-100 transition-all duration-200 hover:bg-destructive-200/20 hover:pl-4 hover:text-destructive-100 focus-visible:bg-destructive-200/20 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-destructive-100 disabled:cursor-wait disabled:opacity-60'
          >
            {isSigningOut ? (
              <Loader2 size={16} aria-hidden='true' className='shrink-0 animate-spin' />
            ) : (
              <LogOut
                size={16}
                aria-hidden='true'
                className='shrink-0 transition-transform duration-200 group-hover/row:translate-x-0.5'
              />
            )}
            {isSigningOut ? 'Signing out…' : 'Sign out'}
          </button>
        </div>
      </div>
    </div>
  );
};

export default Dropdown;
