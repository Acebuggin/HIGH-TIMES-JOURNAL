import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { SpatialLabClient } from '@/components/design/spatial-lab-client';

export const metadata: Metadata = {
  title: 'Spatial Prototype Lab',
};

export default function SpatialLabPage() {
  if (process.env.NODE_ENV === 'production') {
    notFound();
  }

  return <SpatialLabClient />;
}
