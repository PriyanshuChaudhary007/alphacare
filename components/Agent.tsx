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

const Agent = ({
  userName,
  userId,
  type,
  interviewId,
  questions,
}: AgentProps) => {
  const router = useRouter();
  const [isSpeaking, setIsSpeaking] = useState(false);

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

  useEffect(() => {
    const onCallStart = () => {
      setCallStatus(CallStatus.ACTIVE);
    };
    const onCallEnd = () => {
      setCallStatus(CallStatus.FINISHED);
    };

    const onMessage = (message: VoiceMessage) => {
      setMessages((prev) => [...prev, message]);
    };

    const onSpeechStart = () => setIsSpeaking(true);
    const onSpeechEnd = () => setIsSpeaking(false);

    const onError = (error: Error) => {
      // The agent only emits this once the call is already torn down and the mic
      // released, so there is nothing to stop here — just report it and let the
      // user start again. Recoverable hiccups never reach this handler.
      toast.error(error.message);
      setCallStatus(CallStatus.INACTIVE);
    };

    voiceAgent.on('call-start', onCallStart);
    voiceAgent.on('call-end', onCallEnd);
    voiceAgent.on('message', onMessage);
    voiceAgent.on('speech-start', onSpeechStart);
    voiceAgent.on('speech-end', onSpeechEnd);
    voiceAgent.on('error', onError);

    return () => {
      voiceAgent.off('call-start', onCallStart);
      voiceAgent.off('call-end', onCallEnd);
      voiceAgent.off('message', onMessage);
      voiceAgent.off('speech-start', onSpeechStart);
      voiceAgent.off('speech-end', onSpeechEnd);
      voiceAgent.off('error', onError);

      // Leaving the page must not leave the mic open or a reply half-spoken.
      voiceAgent.stop();
    };
  }, []);

  const handleGenerateFeedback = async (messages: SavedMessage[]) => {
    const { success, feedbackId: id } = await createFeedback({
      interviewId: interviewId!,
      userId: userId!,
      transcript: messages,
    });
    if (success && id) {
      router.push(`/interview/${interviewId}/feedback/`);
    } else {
      toast.error('Your feedback could not be saved.');
      router.push('/');
    }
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

  const latestMessage = messages[messages.length - 1]?.content;
  const isCallInactiveOrFinished =
    callStatus === CallStatus.INACTIVE || callStatus === CallStatus.FINISHED;

  // Keyed on the user so the avatar doesn't change on every re-render.
  const seed = useMemo(() => userId ?? userName, [userId, userName]);

  return (
    <>
      <div className='call-view'>
        <div className='card-interviewer'>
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
        </div>

        <div className='card-border'>
          <div className='card-content'>
            <img
              src={`https://api.dicebear.com/7.x/adventurer/svg?seed=${seed}`}
              alt='avatar'
              width={100}
              height={100}
              className='rounded-full object-fit size-[90px] bg-black outline hover:shadow-lg transition-transform transform hover:scale-125'
            />
            <h3>{userName}</h3>
            <p className='text-sm'>Your ID:</p>
            <h3>{userId}</h3>
          </div>
        </div>
      </div>

      {messages.length > 0 && (
        <div className='transcript-border'>
          <div className='transcript'>
            <p
              key={latestMessage}
              className={cn(
                'transition-opacity duration-500 opacity-0',
                'animate-fadeIn opacity-100'
              )}
            >
              {latestMessage}{' '}
            </p>
          </div>
        </div>
      )}

      <div className='w-full flex justify-center mt-5'>
        {callStatus !== CallStatus.ACTIVE ? (
          <button
            className='btn-call'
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
                  ? 'Preparing...'
                  : 'Saving...'
                : isCallInactiveOrFinished
                ? 'Call'
                : '. . .'}
            </span>
          </button>
        ) : (
          <button className='btn-disconnect' onClick={handleDisconnect}>
            END
          </button>
        )}
      </div>
    </>
  );
};

export default Agent;
