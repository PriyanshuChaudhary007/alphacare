/* eslint-disable @next/next/no-img-element */
import Agent from '@/components/Agent';
import { getCurrentUser } from '@/lib/actions/auth.action';
import { getInterviewsById } from '@/lib/actions/general.action';
import { cn } from '@/lib/utils';
import { redirect } from 'next/navigation';

const page = async ({ params }: RouteParams) => {
  const { id } = await params;

  const user = await getCurrentUser();
  if (!user) redirect('/sign-in');

  const interview = await getInterviewsById(id);
  if (!interview) redirect('/');

  // Seeded from the checkup, not Math.random(): random seeds redrew every face
  // on each render, so the same checkup never looked the same twice.
  const avatarURLs = Array.from(
    { length: 3 },
    (_, index) =>
      `https://api.dicebear.com/7.x/bottts/svg?seed=health-${id}-${index}`
  );

  return (
    <>
      <div className='mb-6 flex flex-wrap items-center justify-between gap-4'>
        <div className='flex items-center gap-4'>
          <img
            src={`https://api.dicebear.com/7.x/adventurer/svg?seed=${id}`}
            alt=''
            aria-hidden='true'
            width={72}
            height={72}
            className='size-[72px] shrink-0 rounded-full bg-black object-cover outline transition-transform duration-300 hover:scale-110 hover:shadow-lg'
          />

          <div className='flex flex-col gap-1'>
            <h3 className='capitalize'>{interview.role} Checkup</h3>
            <p className='text-sm text-light-400'>
              {interview.questions?.length ?? 0} questions · about 3 minutes
            </p>
          </div>

          <div className='flex items-center max-sm:hidden'>
            {avatarURLs.map((url, index) => (
              <img
                key={url}
                src={url}
                alt=''
                aria-hidden='true'
                width={32}
                height={32}
                className={cn(
                  'size-8 rounded-full border border-gray-300 bg-white shadow transition-transform duration-300 hover:z-10 hover:scale-110 hover:shadow-lg',
                  index !== 0 && '-ml-3'
                )}
              />
            ))}
          </div>
        </div>

        <p className='rounded-full border border-primary-200/40 bg-dark-200 px-4 py-2 text-sm capitalize text-primary-200'>
          {interview.type}
        </p>
      </div>

      <Agent
        userName={user.name}
        userId={user.id}
        interviewId={id}
        questions={interview.questions}
        type='interview'
      />
    </>
  );
};

export default page;
