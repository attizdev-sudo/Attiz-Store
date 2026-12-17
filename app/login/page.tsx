import type { Metadata } from 'next';
import AuthPage from '@/app/components/AuthPage';

export const metadata: Metadata = {
  title: 'Sign In',
  robots: { index: false, follow: false },
};

export default function LoginRoute() {
  return <AuthPage defaultMode="login" />;
}
