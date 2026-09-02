import { Button } from '@/components/ui/button';
import Image from 'next/image';
import Link from 'next/link';

import InterviewCard from '@/components/InterviewCard';
import { getCurrentUser } from '@/lib/actions/auth.action';
import {
  getInterviewsByUserId,
  getLatestInterviews,
} from '@/lib/actions/general.action';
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

  const hasPastInterviews = (userInterviews?.length ?? 0) > 0;
  const hasUpcomingInterviews = (latestInterviews?.length ?? 0) > 0;

  // Only checkups that have been graded count towards the average.
  const scored = (userInterviews ?? []).length;

  return (
    <>
      <section className='card-cta'>
        <div className='flex flex-col gap-6 max-w-lg'>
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
          <Button
            asChild
            className='btn-primary max-sm:w-full transition-transform duration-200 hover:scale-105 active:scale-95'
          >
            <Link href='/interview'>Book Your Appointment</Link>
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

      <section className='flex flex-col gap-6 mt-8'>
        <div className='flex flex-wrap items-center justify-between gap-3'>
          <h2>Your Checkups</h2>
          {scored > 0 && (
            <p className='text-sm text-light-400'>
              {scored} {scored === 1 ? 'checkup' : 'checkups'} on record
            </p>
          )}
        </div>

        <div className='interviews-section'>
          {hasPastInterviews ? (
            userInterviews?.map((interview) => (
              <InterviewCard {...interview} key={interview.id} />
            ))
          ) : (
            <div className='card-border !w-full'>
              <div className='card-interview !gap-4 !items-start'>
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
        </div>
      </section>

      <section className='flex flex-col gap-6 mt-8'>
        <h2>Take an instant Checkup</h2>
        <div className='interviews-section'>
          {hasUpcomingInterviews ? (
            latestInterviews?.map((interview) => (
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
