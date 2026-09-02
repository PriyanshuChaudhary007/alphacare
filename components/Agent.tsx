/* eslint-disable @next/next/no-img-element */
'use client';

import { interviewer, intakeAssistant } from '@/constants';
import { createCheckupFromTranscript } from '@/lib/actions/checkup.action';
import { createFeedback } from '@/lib/actions/general.action';
import { cn } from '@/lib/utils';
import { voiceAgent } from '@/lib/voice/voice-agent';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';

enum CallStatus {
  INACTIVE = 'INACTIVE',
  ACTIVE = 'ACTIVE',
  CONNECTING = 'CONNECTING',
  FINISHED = 'FINISHED',
}

type SavedMessage = VoiceMessage;

/** A transcript is only worth storing once the patient has actually said something. */
const hasPatientAnswered = (messages: SavedMessage[]): boolean =>
  messages.some(
    (message) => message.role === 'user' && message.content.trim().length > 0
  );

const Agent = ({
  userName,
  userId,
  type,
  interviewId,
  questions,
}: AgentProps) => {
  const router = useRouter();
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isThinking, setIsThinking] = useState(false);

  const [callStatus, setCallStatus] = useState<CallStatus>(CallStatus.INACTIVE);

  const [messages, setMessages] = useState<SavedMessage[]>([]);

  // Latest transcript, readable from the finish effect without making the
  // effect depend on (and re-run for) every new message.
  const messagesRef = useRef<SavedMessage[]>([]);
  const hasSubmitted = useRef(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    messagesRef.current = messages;
  }, [messages]);

  /**
   * Stores a finished conversation — feedback for a checkup being taken, a new
   * checkup for the intake call. Reports nothing itself, so it is safe to call
   * from unmount where there is no UI left to report to.
   */
  const submitTranscript = (transcript: SavedMessage[]) =>
    type === 'generate'
      ? createCheckupFromTranscript(transcript)
      : createFeedback({
          interviewId: interviewId!,
          userId: userId!,
          transcript,
        });

  useEffect(() => {
    const onCallStart = () => {
      setCallStatus(CallStatus.ACTIVE);
    };
    const onCallEnd = () => {
      setCallStatus(CallStatus.FINISHED);
      setIsSpeaking(false);
      setIsThinking(false);
    };

    const onMessage = (message: VoiceMessage) => {
      setMessages((prev) => [...prev, message]);
    };

    const onSpeechStart = () => setIsSpeaking(true);
    const onSpeechEnd = () => setIsSpeaking(false);
    const onThinking = (value: boolean) => setIsThinking(value);

    const onError = (error: Error) => {
      // The agent only emits this once the call is already torn down and the mic
      // released, so there is nothing to stop here — just report it and let the
      // user start again. Recoverable hiccups never reach this handler.
      toast.error(error.message);
      setCallStatus(CallStatus.INACTIVE);
      setIsSpeaking(false);
      setIsThinking(false);
    };

    voiceAgent.on('call-start', onCallStart);
    voiceAgent.on('call-end', onCallEnd);
    voiceAgent.on('message', onMessage);
    voiceAgent.on('speech-start', onSpeechStart);
    voiceAgent.on('speech-end', onSpeechEnd);
    voiceAgent.on('thinking', onThinking);
    voiceAgent.on('error', onError);

    return () => {
      voiceAgent.off('call-start', onCallStart);
      voiceAgent.off('call-end', onCallEnd);
      voiceAgent.off('message', onMessage);
      voiceAgent.off('speech-start', onSpeechStart);
      voiceAgent.off('speech-end', onSpeechEnd);
      voiceAgent.off('thinking', onThinking);
      voiceAgent.off('error', onError);

      // Leaving the page must not leave the mic open or a reply half-spoken.
      voiceAgent.stop();

      // Nor throw away a real conversation. `call-end` cannot reach the handlers
      // above once they are detached, so a user who walks away mid-checkup would
      // otherwise lose it silently — send it without awaiting, since there is no
      // longer a component to navigate or show a toast.
      if (!hasSubmitted.current && hasPatientAnswered(messagesRef.current)) {
        hasSubmitted.current = true;
        void submitTranscript(messagesRef.current);
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleGenerateFeedback = async (messages: SavedMessage[]) => {
    const result = await createFeedback({
      interviewId: interviewId!,
      userId: userId!,
      transcript: messages,
    });

    if (result.success && result.feedbackId) {
      router.push(`/interview/${interviewId}/feedback/`);
      return;
    }

    toast.error(result.message ?? 'Your feedback could not be saved.');
    router.push('/');
  };

  /**
   * Builds the checkup from the intake conversation. The hosted Vapi workflow
   * used to do this itself; now the transcript is read on the server instead.
   */
  const handleGenerateCheckup = async (messages: SavedMessage[]) => {
    const result = await createCheckupFromTranscript(messages);

    if (result.success) {
      toast.success('Your checkup is ready.');
    } else {
      toast.error(result.message ?? 'Your checkup could not be created.');
    }

    router.push('/');
  };

  useEffect(() => {
    if (callStatus !== CallStatus.FINISHED) return;

    // Guard against the effect re-running as trailing messages arrive, which
    // would otherwise submit twice and create a duplicate document.
    if (hasSubmitted.current) return;
    hasSubmitted.current = true;

    setIsSubmitting(true);

    const transcript = messagesRef.current;
    const work =
      type === 'generate'
        ? handleGenerateCheckup(transcript)
        : handleGenerateFeedback(transcript);

    work.finally(() => setIsSubmitting(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [callStatus, type]);

  const handleCall = async () => {
    // Allow a second call after one has already finished on this screen.
    hasSubmitted.current = false;
    setMessages([]);
    setCallStatus(CallStatus.CONNECTING);

    if (type === 'generate') {
      await voiceAgent.start(intakeAssistant, {
        variableValues: { username: userName },
      });
      return;
    }

    await voiceAgent.start(interviewer, {
      variableValues: { questions: (questions ?? []).join('\n') },
    });
  };

  // stop() emits 'call-end', which is what moves the UI to FINISHED.
  const handleDisconnect = () => voiceAgent.stop();

  const isCallInactiveOrFinished =
    callStatus === CallStatus.INACTIVE || callStatus === CallStatus.FINISHED;

  // Keyed on the user so the avatar doesn't change on every re-render.
  const seed = useMemo(() => userId ?? userName, [userId, userName]);

  /** What the assistant is doing right now, for the status pill and the caption. */
  const status: { label: string; tone: string } = isSubmitting
    ? {
        label: type === 'generate' ? 'Preparing your checkup' : 'Saving feedback',
        tone: 'bg-primary-200',
      }
    : callStatus === CallStatus.CONNECTING
    ? { label: 'Connecting', tone: 'bg-primary-200' }
    : callStatus === CallStatus.FINISHED
    ? { label: 'Call ended', tone: 'bg-light-400' }
    : callStatus === CallStatus.INACTIVE
    ? { label: 'Not started', tone: 'bg-light-400' }
    : isSpeaking
    ? { label: 'Speaking', tone: 'bg-primary-200' }
    : isThinking
    ? { label: 'Thinking', tone: 'bg-yellow-400' }
    : { label: 'Listening — go ahead', tone: 'bg-success-100' };

  // The tail of the conversation, oldest first, so the reply in progress reads
  // in context instead of replacing everything that came before it.
  const recentMessages = messages.slice(-4);

  return (
    <>
      <div
        className='mb-5 flex items-center justify-center'
        role='status'
        aria-live='polite'
      >
        <span className='flex items-center gap-2 rounded-full border border-light-600/40 bg-dark-200/60 px-4 py-1.5 text-sm text-light-100 backdrop-blur'>
          <span className='relative flex size-2.5'>
            {callStatus === CallStatus.ACTIVE && (
              <span
                className={cn(
                  'absolute inline-flex size-full animate-ping rounded-full opacity-75',
                  status.tone
                )}
              />
            )}
            <span
              className={cn(
                'relative inline-flex size-2.5 rounded-full',
                status.tone
              )}
            />
          </span>
          {status.label}
        </span>
      </div>

      <div className='call-view'>
        <div
          className={cn(
            'card-interviewer transition-all duration-300',
            isSpeaking && 'border-primary-200 shadow-lg shadow-primary-200/20'
          )}
        >
          <div className='avatar'>
            <Image
              src='/ai-avatar.png'
              alt='AI Consultant'
              width={65}
              height={65}
              className='object-cover'
            />
            {isSpeaking && <span className='animate-speak'></span>}
          </div>
          <h3>AI Consultant</h3>
          <p className='text-sm text-light-400'>
            {isThinking ? 'Thinking it over…' : 'Your AI health consultant'}
          </p>
        </div>

        <div className='card-border transition-transform duration-300 hover:scale-[1.01]'>
          <div className='card-content'>
            <img
              src={`https://api.dicebear.com/7.x/adventurer/svg?seed=${seed}`}
              alt='avatar'
              width={100}
              height={100}
              className='size-[90px] rounded-full bg-black object-cover outline transition-transform duration-300 hover:scale-110 hover:shadow-lg'
            />
            <h3>{userName}</h3>
            <p className='text-sm text-light-400'>
              {callStatus === CallStatus.ACTIVE && !isSpeaking && !isThinking
                ? 'Your microphone is open'
                : 'Patient'}
            </p>
          </div>
        </div>
      </div>

      {recentMessages.length > 0 && (
        <div className='transcript-border mt-6'>
          <div className='transcript !flex-col !items-stretch gap-3 !py-4'>
            {recentMessages.map((message, index) => (
              <p
                key={`${message.role}-${messages.length - recentMessages.length + index}`}
                className={cn(
                  'animate-fadeIn !text-left !text-base transition-opacity duration-500',
                  index === recentMessages.length - 1
                    ? 'opacity-100'
                    : 'opacity-50'
                )}
              >
                <span className='mr-2 text-sm font-semibold text-primary-200'>
                  {message.role === 'assistant' ? 'Consultant' : userName}
                </span>
                {message.content}
              </p>
            ))}
          </div>
        </div>
      )}

      <div className='mt-6 flex w-full flex-col items-center gap-3'>
        {callStatus !== CallStatus.ACTIVE ? (
          <button
            className='btn-call transition-transform duration-200 hover:scale-105 focus-visible:ring-2 focus-visible:ring-success-100 focus-visible:ring-offset-2 focus-visible:ring-offset-dark-100 active:scale-95 disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:scale-100'
            onClick={handleCall}
            disabled={isSubmitting || callStatus === CallStatus.CONNECTING}
          >
            <span
              className={cn(
                'absolute animate-ping rounded-full opacity-75',
                callStatus !== CallStatus.CONNECTING && 'hidden'
              )}
            />
            <span>
              {isSubmitting
                ? type === 'generate'
                  ? 'Preparing…'
                  : 'Saving…'
                : callStatus === CallStatus.CONNECTING
                ? 'Connecting…'
                : callStatus === CallStatus.FINISHED
                ? 'Start again'
                : 'Start call'}
            </span>
          </button>
        ) : (
          <button
            className='btn-disconnect cursor-pointer transition-transform duration-200 hover:scale-105 focus-visible:ring-2 focus-visible:ring-destructive-100 focus-visible:ring-offset-2 focus-visible:ring-offset-dark-100 active:scale-95'
            onClick={handleDisconnect}
          >
            End call
          </button>
        )}

        <p className='max-w-md text-center text-sm text-light-400'>
          {callStatus === CallStatus.ACTIVE
            ? 'Just speak normally — pause when you are done and the consultant will reply. It will wrap up on its own once the checkup is complete.'
            : isCallInactiveOrFinished && !isSubmitting
            ? 'Works in Chrome, Edge, or Safari, and needs microphone access.'
            : ''}
        </p>
      </div>
    </>
  );
};

export default Agent;
