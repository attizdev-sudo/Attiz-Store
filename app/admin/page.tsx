import type { Metadata } from 'next';
import AdminPanel from '@/app/components/AdminPanel';

export const metadata: Metadata = {
  title: 'Admin Console',
  robots: { index: false, follow: false },
};

export default function AdminRoute() {
  return <AdminPanel />;
}
