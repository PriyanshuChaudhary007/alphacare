/* eslint-disable @next/next/no-img-element */
import CopyButton from '@/components/CopyButton';
import DeleteUserModal from '@/components/DeleteUser';
import { Button } from '@/components/ui/button';
import { owner } from '@/constants/profile';
import { getCurrentUser, signOut } from '@/lib/actions/auth.action';
import {
  ArrowLeft,
  Github,
  Linkedin,
  LogOut,
  Mail,
  MapPin,
  Phone,
} from 'lucide-react';
import Link from 'next/link';
import { redirect } from 'next/navigation';

/** Contact rows, in the order they are shown. */
const contactLinks = [
  {
    label: 'LinkedIn',
    value: owner.linkedinHandle,
    href: owner.linkedin,
    Icon: Linkedin,
    external: true,
  },
  {
    label: 'GitHub',
    value: owner.githubHandle,
    href: owner.github,
    Icon: Github,
    external: true,
  },
  {
    label: 'Mobile',
    value: owner.phone,
    href: owner.phoneHref,
    Icon: Phone,
    external: false,
  },
  {
    label: 'Email',
    value: owner.email,
    href: `mailto:${owner.email}`,
    Icon: Mail,
    external: false,
  },
];

const page = async () => {
  // Server-side now, so there is no auth flicker and no full-screen loader.
  // The client-side Firebase listener this replaced also redirected to /sign-in
  // whenever browser persistence was missing, even with a valid session cookie.
  const user = await getCurrentUser();
  if (!user) redirect('/sign-in');

  // Seeded from the account, so the face is the same on every visit.
  const avatarURL = `https://api.dicebear.com/7.x/adventurer/svg?seed=${user.id}`;

  return (
    <div className='mx-auto flex w-full max-w-2xl flex-col gap-6'>
      <Button
        asChild
        className='btn-secondary w-fit gap-2 transition-transform duration-200 hover:-translate-x-0.5'
      >
        <Link href='/'>
          <ArrowLeft size={16} aria-hidden='true' />
          Go back
        </Link>
      </Button>

      <section className='card-border !w-full'>
        <div className='card-interview !gap-6'>
          <div className='flex flex-col items-center gap-4 text-center sm:flex-row sm:text-left'>
            <img
              src={avatarURL}
              alt='Your avatar'
              width={96}
              height={96}
              className='size-24 shrink-0 rounded-full bg-black object-cover outline transition-transform duration-300 hover:scale-105 hover:shadow-lg'
            />

            <div className='flex flex-col gap-1'>
              <h2 className='text-2xl font-semibold'>{user.name}</h2>
              <p className='text-primary-200'>{owner.role}</p>
              <p className='flex items-center justify-center gap-1.5 text-sm text-light-400 sm:justify-start'>
                <MapPin size={14} aria-hidden='true' />
                {owner.location}
              </p>
            </div>
          </div>

          <dl className='flex flex-col gap-3 rounded-xl border border-light-600/30 bg-dark-200/40 p-4'>
            <div className='flex flex-wrap items-center justify-between gap-2'>
              <dt className='text-sm text-light-400'>Signed in as</dt>
              <dd className='flex items-center gap-2 text-sm font-medium text-light-100'>
                {user.email}
                <CopyButton value={user.email} label='Copy email address' />
              </dd>
            </div>

            <div className='flex flex-wrap items-center justify-between gap-2'>
              <dt className='text-sm text-light-400'>Account ID</dt>
              <dd className='flex items-center gap-2'>
                <code className='max-w-[16rem] truncate text-xs text-light-100'>
                  {user.id}
                </code>
                <CopyButton value={user.id} label='Copy account ID' />
              </dd>
            </div>
          </dl>
        </div>
      </section>

      <section className='card-border !w-full'>
        <div className='card-interview !gap-4'>
          <h3 className='text-lg font-semibold'>Contact the developer</h3>

          <ul className='grid list-none grid-cols-1 gap-3 !pl-0 sm:grid-cols-2'>
            {contactLinks.map(({ label, value, href, Icon, external }) => (
              <li key={label}>
                <a
                  href={href}
                  target={external ? '_blank' : undefined}
                  rel={external ? 'noreferrer' : undefined}
                  className='group flex items-center gap-3 rounded-xl border border-light-600/30 bg-dark-200/40 p-3 transition-all duration-200 hover:-translate-y-0.5 hover:border-primary-200 hover:bg-dark-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-200'
                >
                  <span className='rounded-lg bg-light-800 p-2 text-primary-200 transition-transform duration-200 group-hover:scale-110'>
                    <Icon size={18} aria-hidden='true' />
                  </span>
                  <span className='flex min-w-0 flex-col'>
                    <span className='text-xs text-light-400'>{label}</span>
                    <span className='truncate text-sm text-light-100'>
                      {value}
                    </span>
                  </span>
                </a>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className='card-border !w-full'>
        <div className='card-interview !flex-row !flex-wrap !items-center !justify-between !gap-4'>
          <form
            action={async () => {
              'use server';
              await signOut();
              // signOut only clears the cookie. Without this the page would
              // stay put and keep rendering as though still signed in.
              redirect('/sign-in');
            }}
          >
            <Button
              type='submit'
              className='btn-secondary cursor-pointer gap-2 transition-transform duration-200 hover:scale-105'
            >
              <LogOut size={16} aria-hidden='true' />
              Sign out
            </Button>
          </form>

          <DeleteUserModal />
        </div>
      </section>
    </div>
  );
};

export default page;
