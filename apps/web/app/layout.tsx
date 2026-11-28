import type { Metadata, Viewport } from 'next';
import '@fontsource-variable/geist';
import '@fontsource-variable/geist-mono';
import './globals.css';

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
  themeColor: '#04060b',
  width: 'device-width',
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen antialiased">{children}</body>
    </html>
  );
}
