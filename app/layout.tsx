import StyledComponentsRegistry from '@/components/StyledComponentsRegistry';
import type { Metadata } from 'next';
import { Mona_Sans } from 'next/font/google';
import { Toaster } from 'sonner';
import './globals.css';

const monaSans = Mona_Sans({
  variable: '--font-mona-sans',
  subsets: ['latin'],
});

export const metadata: Metadata = {
  title: 'Alpha-Care',
  description:
    '"An AI-powered tool for checking your health status and getting personalized feedback.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang='en' className='dark'>
      <body className={`${monaSans.className} antialiased pattern`}>
        <StyledComponentsRegistry>{children}</StyledComponentsRegistry>

        <Toaster />
      </body>
    </html>
  );
}
