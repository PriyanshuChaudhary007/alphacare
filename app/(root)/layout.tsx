import Dropdown from '@/components/ui/Dropdown';
import NavLinks from '@/components/ui/NavLinks';
import HelpChatbot from '@/components/HelpChatbot';
import ScrollProgress from '@/components/ScrollProgress';
import { Separator } from '@/components/ui/separator';
import { owner } from '@/constants/profile';
import { Github, Linkedin, Mail, Phone } from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { ReactNode } from 'react';

import { getCurrentUser } from '@/lib/actions/auth.action';
const Layout = async ({ children }: { children: ReactNode }) => {
  // The account menu needs the name, email and id to render, and
  // `isAuthenticated` was only a boolean wrapper around this same call.
  const user = await getCurrentUser();
  if (!user) redirect('/sign-in');

  return (
    <div className='root-layout'>
      <ScrollProgress />

      {/* Navbar */}
      <nav className='sticky top-0 z-40 flex items-center justify-between gap-4 rounded-b-2xl border-b border-light-600/20 bg-dark-100/70 px-6 py-4 shadow-sm backdrop-blur'>
        <Link
          href='/'
          className='group flex shrink-0 items-center gap-2 rounded-lg transition-opacity hover:opacity-80 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary-200'
        >
          <Image
            src='/logo.svg'
            alt='Alpha-Care logo'
            width={38}
            height={32}
            className='transition-transform duration-300 group-hover:rotate-[-8deg] group-hover:scale-110'
          />
          <h2 className='text-xl font-semibold text-primary'>Alpha-Care</h2>
        </Link>

        <NavLinks />
        <Dropdown user={user} />
      </nav>
      {/* Page Content */}
      <main className='p-6'>{children}</main>
      {/* Footer */}
      <footer className='bg-gray-950 text-gray-200 py-12 px-6 md:px-16 w-full'>
        <div className='max-w-7xl mx-auto grid grid-cols-1 md:grid-cols-4 gap-8'>
          {/* About Section */}
          <div>
            <h4 className='text-xl font-bold mb-4 text-white'>
              About Alpha-Care
            </h4>
            <p className='text-sm leading-6 text-gray-400'>
              AlphaCare is an AI-driven healthcare assistant platform that helps
              users manage their medical needs, schedule appointments, receive
              personalized health insights, and access virtual consultations —
              all in one place.
            </p>
          </div>

          {/* Contact Section */}
          <div>
            <h4 className='text-xl font-bold mb-4 text-white'>Contact</h4>
            <p className='text-sm text-gray-400'>
              Email:{' '}
              <a
                href={`mailto:${owner.email}`}
                className='text-primary-500 transition-colors hover:text-primary-200 hover:underline'
              >
                {owner.email}
              </a>
            </p>
            <p className='text-sm text-gray-400'>
              Phone:{' '}
              <a
                href={owner.phoneHref}
                className='text-primary-500 transition-colors hover:text-primary-200 hover:underline'
              >
                {owner.phone}
              </a>
            </p>
            <p className='text-sm text-gray-400'>{owner.location}</p>
          </div>

          {/* Navigation Links */}
          <div>
            <h4 className='text-xl font-bold mb-4 text-white'>Quick Links</h4>
            <ul className='space-y-2 text-sm'>
              <li>
                <Link
                  href='/'
                  className='inline-block transition-all hover:translate-x-1 hover:text-primary-200'
                >
                  Home
                </Link>
              </li>
              <li>
                <Link
                  href='/interview'
                  className='inline-block transition-all hover:translate-x-1 hover:text-primary-200'
                >
                  New Checkup
                </Link>
              </li>
              <li>
                <Link
                  href='/myprofile'
                  className='inline-block transition-all hover:translate-x-1 hover:text-primary-200'
                >
                  My Profile
                </Link>
              </li>
            </ul>
          </div>

          {/* Social Media */}
          <div>
            <h4 className='text-xl font-bold mb-4 text-white'>Get in touch</h4>
            <div className='flex gap-4'>
              {[
                { href: owner.github, label: 'GitHub', Icon: Github },
                { href: owner.linkedin, label: 'LinkedIn', Icon: Linkedin },
                { href: owner.phoneHref, label: 'Call', Icon: Phone },
                { href: `mailto:${owner.email}`, label: 'Email', Icon: Mail },
              ].map(({ href, label, Icon }) => (
                <Link
                  key={label}
                  href={href}
                  target={href.startsWith('http') ? '_blank' : undefined}
                  rel={href.startsWith('http') ? 'noreferrer' : undefined}
                  aria-label={label}
                  title={label}
                  className='rounded-full border border-gray-700 p-2 transition-all duration-200 hover:-translate-y-1 hover:border-primary-200 hover:text-primary-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-200'
                >
                  <Icon size={20} />
                </Link>
              ))}
            </div>
            <p className='mt-4 text-sm text-gray-400'>
              {owner.linkedinHandle} · {owner.githubHandle}
            </p>
          </div>
        </div>

        <Separator className='my-8 bg-gray-700' />

        <div className='text-center text-sm text-gray-500'>
          © {new Date().getFullYear()} Alpha-Care. All rights reserved. Built
          with ❤️ by{' '}
          <a
            href={owner.linkedin}
            target='_blank'
            rel='noreferrer'
            className='text-primary-500 transition-colors hover:text-primary-200 hover:underline'
          >
            {owner.name}
          </a>
          .
        </div>
      </footer>

      {/* Floating, minimal in-app help. Root group only, which is fine — the
          /api/assistant route it talks to requires a signed-in user anyway. */}
      <HelpChatbot />
    </div>
  );
};

export default Layout;
