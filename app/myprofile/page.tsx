/* eslint-disable @next/next/no-img-element */
'use client';

import DeleteUserModal from '@/components/DeleteUser';
import { Button } from '@/components/ui/button';
import Loader from '@/components/ui/Loading';
import { owner } from '@/constants/profile';
import { auth } from '@/firebase/Client';
import { signOut } from '@/lib/actions/auth.action';
import { onAuthStateChanged, type User as FirebaseUser } from 'firebase/auth';
import {
  ArrowLeft,
  Check,
  Copy,
  Github,
  Linkedin,
  LogOut,
  Mail,
  MapPin,
  Phone,
} from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';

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
const ProfileCard = () => {
  // Every hook must run on every render — nothing above this block may
  // return early, or React sees a different hook count between renders.
  const router = useRouter();
  const [user, setUser] = useState<FirebaseUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      setIsLoading(false);
    });

    return () => unsubscribe();
  }, []);

  useEffect(() => {
    // This route sits outside the (root) group, so it has no server-side
    // auth guard of its own.
    if (!isLoading && !user) router.replace('/sign-in');
  }, [isLoading, user, router]);

  const copyUserId = async () => {
    if (!user) return;

    try {
      await navigator.clipboard.writeText(user.uid);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard access is blocked on insecure origins and in some browsers.
      toast.error('Could not copy your ID. Select it and copy manually.');
    }
  };

  if (isLoading || !user)
    return (
      <div className='flex min-h-screen items-center justify-center'>
        <Loader />
      </div>
    );

  // Seeded from the account so the avatar is the same on every visit. It used
  // to be Math.random(), which redrew the face on every auth state change.
  const avatarSeed = user.uid;
  return (
    <main className='mx-auto flex min-h-screen w-full max-w-2xl flex-col gap-6 px-4 py-10'>
      <Button
        onClick={() => router.back()}
        className='btn-secondary w-fit gap-2 transition-transform hover:-translate-x-0.5'
      >
        <ArrowLeft size={16} />
        Go back
      </Button>

      <section className='card-border !w-full'>
        <div className='card-interview !gap-6'>
          <div className='flex flex-col items-center gap-4 text-center sm:flex-row sm:text-left'>
            <img
              src={`https://api.dicebear.com/7.x/adventurer/svg?seed=${avatarSeed}`}
              alt='Your avatar'
              width={96}
              height={96}
              className='size-24 shrink-0 rounded-full bg-black object-cover outline transition-transform duration-300 hover:scale-105 hover:shadow-lg'
            />

            <div className='flex flex-col gap-1'>
              <h2 className='text-2xl font-semibold'>{owner.name}</h2>
              <p className='text-primary-200'>{owner.role}</p>
              <p className='flex items-center justify-center gap-1.5 text-sm text-light-400 sm:justify-start'>
                <MapPin size={14} />
                {owner.location}
              </p>
            </div>
          </div>

          <dl className='flex flex-col gap-3 rounded-xl border border-light-600/30 bg-dark-200/40 p-4'>
            <div className='flex flex-wrap items-center justify-between gap-2'>
              <dt className='text-sm text-light-400'>Signed in as</dt>
              <dd className='text-sm font-medium text-light-100'>
                {user.email}
              </dd>
            </div>

            <div className='flex flex-wrap items-center justify-between gap-2'>
              <dt className='text-sm text-light-400'>Account ID</dt>
              <dd className='flex items-center gap-2'>
                <code className='max-w-[16rem] truncate text-xs text-light-100'>
                  {user.uid}
                </code>
                <button
                  type='button'
                  onClick={copyUserId}
                  aria-label='Copy account ID'
                  className='cursor-pointer rounded-md border border-light-600/40 p-1.5 text-light-100 transition-colors hover:border-primary-200 hover:text-primary-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-200'
                >
                  {copied ? <Check size={14} /> : <Copy size={14} />}
                </button>
              </dd>
            </div>
          </dl>
        </div>
      </section>
      <section className='card-border !w-full'>
        <div className='card-interview !gap-4'>
          <h3 className='text-lg font-semibold'>Contact</h3>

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
                    <Icon size={18} />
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
              await signOut();
            }}
          >
            <Button
              type='submit'
              className='btn-secondary cursor-pointer gap-2 transition-transform hover:scale-105'
            >
              <LogOut size={16} />
              Sign out
            </Button>
          </form>

          <DeleteUserModal />
        </div>
      </section>
    </main>
  );
};

export default ProfileCard;
