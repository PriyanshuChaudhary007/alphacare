import CategoryBreakdown from '@/components/CategoryBreakdown';
import DownloadFeedbackPDF from '@/components/DownloadFeedback';
import ScoreRing from '@/components/ScoreRing';
import { Button } from '@/components/ui/button';
import { getCurrentUser } from '@/lib/actions/auth.action';
import {
  getFeedbackByInterviewId,
  getInterviewsById,
} from '@/lib/actions/general.action';
import dayjs from 'dayjs';
import {
  ArrowLeft,
  CalendarDays,
  CheckCircle2,
  type LucideIcon,
  RotateCcw,
  Stethoscope,
  TrendingUp,
} from 'lucide-react';
import Link from 'next/link';
import { redirect } from 'next/navigation';

/**
 * One of the two takeaway lists — green for what is going well, amber for what
 * to work on. They were plain `<ul>`s of unstyled text, which read as filler.
 */
const Takeaways = ({
  title,
  points,
  Icon,
  tone,
}: {
  title: string;
  points: string[];
  Icon: LucideIcon;
  tone: string;
}) => {
  if (points.length === 0) return null;

  return (
    <div className='card-border !w-full flex-1'>
      <div className='card-interview !gap-4'>
        <h3 className='flex items-center gap-2 text-lg font-semibold'>
          <Icon size={18} aria-hidden='true' className={tone} />
          {title}
        </h3>

        <ul className='flex list-none flex-col gap-3 !pl-0'>
          {points.map((point) => (
            <li
              key={point}
              className='flex items-start gap-2.5 text-base leading-7 transition-transform duration-200 hover:translate-x-1'
            >
              <Icon
                size={16}
                aria-hidden='true'
                className={`mt-1.5 shrink-0 ${tone}`}
              />
              {point}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
};

const page = async ({ params }: RouteParams) => {
  const { id } = await params;
  const user = await getCurrentUser();
  if (!user) redirect('/sign-in');

  const interview = await getInterviewsById(id);
  if (!interview) redirect('/');

  const feedback = await getFeedbackByInterviewId({
    interviewId: id,
    userId: user.id,
  });

  return (
    <section className='section-feedback'>
      <div className='flex flex-wrap items-center justify-between gap-4'>
        <Button
          asChild
          className='btn-secondary gap-2 transition-transform duration-200 hover:-translate-x-0.5'
        >
          <Link href='/'>
            <ArrowLeft size={16} aria-hidden='true' />
            Dashboard
          </Link>
        </Button>

        {feedback && (
          <DownloadFeedbackPDF
            interviewTitle={interview.role}
            feedback={feedback}
          />
        )}
      </div>

      <div className='card-border !w-full'>
        <div className='card-interview !flex-col !items-center !gap-8 sm:!flex-row sm:!items-center'>
          <ScoreRing score={feedback?.totalScore} />

          <div className='flex flex-1 flex-col gap-3'>
            <h1 className='text-3xl font-semibold capitalize max-sm:text-center'>
              {interview.role} checkup
            </h1>

            <p className='flex items-center gap-2 text-sm text-light-400 max-sm:justify-center'>
              <CalendarDays size={16} aria-hidden='true' />
              {feedback?.createdAt
                ? dayjs(feedback.createdAt).format('MMM D, YYYY · h:mm A')
                : 'Not graded yet'}
            </p>

            <p className='text-base leading-7'>
              {feedback?.finalAssessment ??
                'This checkup has no feedback yet. Take the call and the consultant will score it for you.'}
            </p>
          </div>
        </div>
      </div>

      {feedback ? (
        <>
          {feedback.categoryScores?.length > 0 && (
            <CategoryBreakdown categories={feedback.categoryScores} />
          )}

          <div className='flex gap-6 max-lg:flex-col'>
            <Takeaways
              title='Strengths'
              points={feedback.strengths ?? []}
              Icon={CheckCircle2}
              tone='text-success-100'
            />
            <Takeaways
              title='Areas to work on'
              points={feedback.areasForImprovement ?? []}
              Icon={TrendingUp}
              tone='text-yellow-400'
            />
          </div>
        </>
      ) : null}

      <div className='buttons'>
        <Button
          asChild
          className='btn-secondary flex-1 justify-center gap-2 transition-transform duration-200 hover:scale-[1.02] active:scale-95'
        >
          <Link href='/'>
            <ArrowLeft size={16} aria-hidden='true' />
            Back to dashboard
          </Link>
        </Button>

        <Button
          asChild
          className='btn-primary flex-1 justify-center gap-2 transition-transform duration-200 hover:scale-[1.02] active:scale-95'
        >
          <Link href={`/interview/${id}`}>
            {feedback ? (
              <RotateCcw size={16} aria-hidden='true' />
            ) : (
              <Stethoscope size={16} aria-hidden='true' />
            )}
            {feedback ? 'Retake checkup' : 'Start this checkup'}
          </Link>
        </Button>
      </div>
    </section>
  );
};

export default page;
