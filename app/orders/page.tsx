import type { Metadata } from 'next';
import OrdersPage from '@/app/components/OrdersPage';

export const metadata: Metadata = {
  title: 'My Orders',
  robots: { index: false, follow: false },
};

export default function OrdersRoute() {
  return <OrdersPage />;
}
