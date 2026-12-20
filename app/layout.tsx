import type { Metadata, Viewport } from 'next';
import { Figtree, Literata } from 'next/font/google';
import './globals.css';

const ui = Figtree({ subsets: ['latin'], variable: '--font-ui' });
const script = Literata({ subsets: ['latin'], variable: '--font-script' });

export const metadata: Metadata = {
  title: 'Solis Session Studio',
  description: 'Turn a short onboarding profile into a personal guided-visualization script, different every time.',
  // Share links carry the profile in the URL, so never send the full URL to another site.
  referrer: 'strict-origin',
  robots: { index: false },
};
export const viewport: Viewport = { themeColor: '#e9eff3' };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${ui.variable} ${script.variable}`}>
      <body className="font-sans antialiased">{children}</body>
    </html>
  );
}
