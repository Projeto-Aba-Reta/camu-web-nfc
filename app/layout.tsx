import type { Metadata } from 'next';
import { Nunito_Sans } from 'next/font/google';

import { siteUrl } from '@/lib/env';
import './globals.css';

const sans = Nunito_Sans({
  variable: '--font-camu-sans',
  subsets: ['latin'],
  display: 'swap',
});

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl()),
  title: {
    default: 'Camu — identificação inteligente para pets',
    template: '%s · Camu',
  },
  description:
    'Tags NFC da Camu: aproxime o celular e veja o perfil do pet, com os contatos do tutor.',
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="pt-BR">
      <body className={`${sans.variable} antialiased`}>{children}</body>
    </html>
  );
}
