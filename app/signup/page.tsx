import type { Metadata } from 'next';
import AuthPage from '@/app/components/AuthPage';

export const metadata: Metadata = {
  title: 'Sign Up',
  robots: { index: false, follow: false },
};

export default function SignupRoute() {
  return <AuthPage defaultMode="signup" />;
}
