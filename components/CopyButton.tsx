'use client';

import { cn } from '@/lib/utils';
import { Check, Copy } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';

/**
 * Copies a value and shows a tick for two seconds. Split out so the page around
 * it can stay a server component.
 */
const CopyButton = ({ value, label }: { value: string; label: string }) => {
  const [copied, setCopied] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  // Leaving the page mid-tick would otherwise set state on a gone component.
  useEffect(() => () => clearTimeout(timer.current), []);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      timer.current = setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard access is blocked on insecure origins and in some browsers.
      toast.error('Could not copy. Select the text and copy manually.');
    }
  };

  return (
    <button
      type='button'
      onClick={copy}
      aria-label={copied ? `${label} copied` : label}
      title={label}
      className={cn(
        'cursor-pointer rounded-md border p-1.5 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-200',
        copied
          ? 'border-success-100 text-success-100'
          : 'border-light-600/40 text-light-100 hover:border-primary-200 hover:text-primary-200'
      )}
    >
      {copied ? <Check size={14} /> : <Copy size={14} />}
    </button>
  );
};

export default CopyButton;
