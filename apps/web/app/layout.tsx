import type { Metadata, Viewport } from 'next';
import '@fontsource-variable/geist';
import '@fontsource-variable/geist-mono';
import './globals.css';
import { ThemeProvider } from '@/components/theme-provider';

export const metadata: Metadata = {
  metadataBase: new URL(process.env.APP_ORIGIN ?? 'http://127.0.0.1:3100'),
  title: {
    default: 'HIGH TIMES TRADINGS — One journal for every market',
    template: '%s · HIGH TIMES TRADINGS',
  },
  description:
    'A cloud trading journal for futures, forex, CFDs, equities, options and crypto. Accurate instrument-aware P&L, execution-level CSV import, private screenshots and honest analytics. $5/month or $35/year.',
  applicationName: 'HIGH TIMES TRADINGS',
  openGraph: {
    title: 'HIGH TIMES TRADINGS — One journal for every market',
    description:
      'Instrument-aware P&L across every major market, execution-level imports, private screenshot storage and analytics that state their sample size.',
    type: 'website',
  },
  robots: { index: true, follow: true },
  icons: {
    icon: [{ url: '/icon.svg', type: 'image/svg+xml' }],
  },
};

export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#e9edf4' },
    { media: '(prefers-color-scheme: dark)', color: '#070a11' },
  ],
  width: 'device-width',
  initialScale: 1,
};

const THEME_INIT_SCRIPT = `(function(){try{var t=localStorage.getItem('htt.theme');if(t!=='glacier'&&t!=='midnight'){t='glacier';}document.documentElement.setAttribute('data-theme',t);document.documentElement.style.colorScheme=t==='glacier'?'light':'dark';}catch(e){document.documentElement.setAttribute('data-theme','glacier');}})();`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" data-theme="glacier" suppressHydrationWarning>
      <body className="min-h-screen antialiased">
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
        <ThemeProvider>{children}</ThemeProvider>
      </body>
    </html>
  );
}
