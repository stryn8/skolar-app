import type { Metadata } from 'next';
import localFont from 'next/font/local';
import type { ReactNode } from 'react';
import './globals.css';

const lexend = localFont({
  src: [
    { path: './fonts/Lexend-Light.ttf', weight: '300' },
    { path: './fonts/Lexend-Regular.ttf', weight: '400' },
    { path: './fonts/Lexend-Medium.ttf', weight: '500' },
    { path: './fonts/Lexend-Bold.ttf', weight: '700' },
  ],
  display: 'swap',
  variable: '--font-lexend',
});

export const metadata: Metadata = {
  title: { default: 'Skolar admin', template: '%s · Skolar admin' },
  description: 'College office dashboard for Skolar.',
  robots: { index: false, follow: false },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en-IN" className={lexend.variable}>
      {/* Browser extensions (Grammarly and others) add attributes to <body> before React loads. */}
      <body suppressHydrationWarning>{children}</body>
    </html>
  );
}
