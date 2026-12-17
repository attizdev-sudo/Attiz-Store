import type { Metadata } from 'next';
import { Manrope } from 'next/font/google';

const manrope = Manrope({
  weight: ['400', '500', '600', '700'],
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-manrope',
});

export const metadata: Metadata = {
  title: 'Checkout',
  robots: { index: false, follow: false },
};

export default function CheckoutLayout({ children }: { children: React.ReactNode }) {
  return (
    <div
      className={`${manrope.className} ${manrope.variable}`}
      style={{
        fontFamily: 'var(--font-manrope), Manrope, sans-serif',
        ['--font-sans' as string]: 'var(--font-manrope), Manrope, sans-serif',
      }}
    >
      {children}
    </div>
  );
}
