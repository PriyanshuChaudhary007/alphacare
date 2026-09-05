import { Button } from '@/components/ui/button';
import Image from 'next/image';
import Link from 'next/link';

import CheckupGrid from '@/components/CheckupGrid';
import InterviewCard from '@/components/InterviewCard';
import { getCurrentUser } from '@/lib/actions/auth.action';
import {
  getInterviewsByUserId,
  getLatestInterviews,
} from '@/lib/actions/general.action';
import { Stethoscope } from 'lucide-react';
import { redirect } from 'next/navigation';

const page = async () => {
  const user = await getCurrentUser();

  // The layout also guards this, but layouts and pages render in parallel,
  // so the page must not assume a signed-in user.
  if (!user) redirect('/sign-in');

  const [userInterviews, latestInterviews] = await Promise.all([
    getInterviewsByUserId(user.id),
    getLatestInterviews({ userId: user.id }),
  ]);

  const mine = userInterviews ?? [];
  const available = latestInterviews ?? [];

  // Counted from what is already fetched — no extra reads for the header.
  const stats = [
    { value: mine.length, label: mine.length === 1 ? 'Checkup' : 'Checkups' },
    { value: new Set(mine.map((item) => item.role)).size, label: 'Focus areas' },
    { value: available.length, label: 'Ready to take' },
  ];

  return (
    <>
      <section className='card-cta'>
        <div className='flex max-w-lg flex-col gap-6'>
          <p className='w-fit rounded-full border border-primary-200/40 bg-dark-200/50 px-3 py-1 text-sm text-primary-200'>
            Hi {user.name} 👋
          </p>
          <h2>
            Assess your mental and physical well-being through an AI-powered
            conversational experience.
          </h2>
          <p className='text-lg'>
            Answer guided questions and receive instant feedback with
            improvement suggestions.
          </p>

          <div className='flex flex-wrap gap-3'>
            {stats.map(({ value, label }) => (
              <div
                key={label}
                className='rounded-xl border border-light-600/30 bg-dark-200/40 px-4 py-2 transition-all duration-200 hover:-translate-y-0.5 hover:border-primary-200/60'
              >
                <p className='text-xl font-bold text-primary-200'>{value}</p>
                <p className='text-xs text-light-400'>{label}</p>
              </div>
            ))}
          </div>

          <Button
            asChild
            className='btn-primary gap-2 max-sm:w-full transition-transform duration-200 hover:scale-105 active:scale-95'
          >
            <Link href='/interview'>
              <Stethoscope size={16} aria-hidden='true' />
              Book Your Appointment
            </Link>
          </Button>
        </div>

        <Image
          src='/robot.png'
          alt='robot'
          width={400}
          height={400}
          className='max-sm:hidden transition-transform duration-500 hover:-translate-y-2'
        />
      </section>

      <section className='mt-8 flex flex-col gap-6'>
        <h2>Your Checkups</h2>

        {mine.length > 0 ? (
          <CheckupGrid
            meta={mine.map(({ id, role, type }) => ({ id, role, type }))}
          >
            {mine.map((interview) => (
              <InterviewCard {...interview} key={interview.id} />
            ))}
          </CheckupGrid>
        ) : (
          <div className='card-border !w-full'>
            <div className='card-interview !items-start !gap-4'>
              <h3 className='text-xl'>No checkups yet</h3>
              <p>
                Book your first appointment and talk it through with the AI
                consultant — it takes a couple of minutes.
              </p>
              <Button
                asChild
                className='btn-primary transition-transform duration-200 hover:scale-105'
              >
                <Link href='/interview'>Start your first checkup</Link>
              </Button>
            </div>
          </div>
        )}
      </section>

      <section className='mt-8 flex flex-col gap-6'>
        <h2>Take an instant Checkup</h2>
        <div className='interviews-section'>
          {available.length > 0 ? (
            available.map((interview) => (
              <InterviewCard {...interview} key={interview.id} />
            ))
          ) : (
            <p>There are no new checkups available yet.</p>
          )}
        </div>
      </section>
    </>
  );
};

export default page;
