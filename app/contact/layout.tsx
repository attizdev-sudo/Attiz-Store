import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Contact Us',
  description: 'Get in touch with ATTIZ® customer support for order inquiries, sizing help, returns, and collaborations.',
  alternates: { canonical: '/contact' },
  openGraph: {
    title: 'Contact Us | ATTIZ®',
    description: 'Get in touch with ATTIZ® customer support for order inquiries, sizing help, and collaborations.',
    url: '/contact',
  },
};

export default function ContactLayout({ children }: { children: React.ReactNode }) {
  return children;
}
