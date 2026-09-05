/* eslint-disable @next/next/no-img-element */
import { getFeedbackByInterviewId } from '@/lib/actions/general.action';
import { cn } from '@/lib/utils';
import dayjs from 'dayjs';
import Image from 'next/image';
import Link from 'next/link';
import { Button } from './ui/button';

/** Green for healthy, amber for watch, red for needs attention. */
const scoreTone = (score: number | undefined): string =>
  score === undefined
    ? 'text-light-400'
    : score >= 70
    ? 'text-success-100'
    : score >= 40
    ? 'text-yellow-400'
    : 'text-destructive-100';

const InterviewCard = async ({
  id,

  userId,
  role,
  type,
  createdAt,
}: InterviewCardProps) => {
  const feedback =
    userId && id
      ? await getFeedbackByInterviewId({ interviewId: id, userId })
      : null;

  //
  const normalizedType = /mix/gi.test(type) ? 'Medium' : type;

  const formattedDate = dayjs(
    feedback?.createdAt || createdAt || Date.now()
  ).format('YYYY-MM-DD');

  // Derived from the checkup id, not Math.random(): a random seed redrew every
  // avatar on each render, so the same card never looked the same twice.
  const seed = id ?? role;
  const avatarURLs = Array.from(
    { length: 3 },
    (_, index) =>
      `https://api.dicebear.com/7.x/bottts/svg?seed=health-${seed}-${index}`
  );

  return (
    <div className='card-border group relative w-full min-h-96 transition-[transform,box-shadow] duration-300 ease-out will-change-transform hover:-translate-y-1.5 hover:shadow-2xl hover:shadow-primary-200/20 hover:ring-1 hover:ring-primary-200/40 focus-within:-translate-y-1.5 focus-within:ring-1 focus-within:ring-primary-200/40 active:translate-y-0 active:scale-[0.98] active:duration-100'>
      <div className='card-interview'>
        {/* A light sweeps across the face on hover. pointer-events-none so it
            never intercepts the button or avatar clicks underneath it. */}
        <span
          aria-hidden='true'
          className='pointer-events-none absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-white/10 to-transparent transition-transform duration-700 ease-out group-hover:translate-x-full'
        />
        <div>
          <div className='absolute top-0 right-0 w-fit px-4 py-2 rounded-bl-lg bg-light-600 transition-colors group-hover:bg-primary-200 group-hover:text-dark-100'>
            <p className='badge-text'>{normalizedType}</p>
          </div>

          <img
            src={`https://api.dicebear.com/7.x/adventurer/svg?seed=${seed}`}
            alt={`${role} checkup`}
            width={90}
            height={90}
            className='size-[90px] rounded-full bg-black object-cover outline transition-transform duration-300 group-hover:scale-110'
          />
          <h3 className='mt-5 capitalize'>{role} Checkup</h3>
          <div className='mt-3 flex flex-row items-center gap-5'>
            <div className='flex flex-row items-center gap-2'>
              <Image
                src='/calendar.svg'
                alt='calendar'
                width={22}
                height={22}
              />
              <p>{formattedDate}</p>
            </div>

            <div className='flex flex-row items-center gap-2'>
              <Image src='/star.svg' alt='score' width={22} height={22} />
              <p className={cn('font-semibold', scoreTone(feedback?.totalScore))}>
                {feedback?.totalScore ?? '---'}
                <span className='text-light-400'>/100</span>
              </p>
            </div>
          </div>

          <p className='line-clamp-2 mt-5'>
            {feedback?.finalAssessment ||
              "You haven't taken this checkup yet. Start it to get your wellness score and personalised advice."}
          </p>
        </div>

        <div className='flex flex-row items-center justify-between'>
          <div className='flex flex-row items-center'>
            {avatarURLs.map((url, index) => (
              <img
                key={index}
                src={url}
                alt=''
                aria-hidden='true'
                width={40}
                height={40}
                className={cn(
                  'size-10 rounded-full border border-gray-300 bg-white shadow transition-transform duration-300 hover:scale-110 hover:shadow-lg',
                  index !== 0 && '-ml-3'
                )}
              />
            ))}
          </div>

          <Button asChild className='btn-primary transition-transform duration-200 hover:scale-105 active:scale-95'>
            <Link
              href={feedback ? `/interview/${id}/feedback` : `/interview/${id}`}
            >
              {feedback ? 'Check Feedback' : 'Start Checkup'}
            </Link>
          </Button>
        </div>
      </div>
    </div>
  );
};

export default InterviewCard;
