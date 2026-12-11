'use client';
import { Print } from '@/components/icons';

export default function PrintButton() {
  return <button className="pri" onClick={() => window.print()}><Print className="size-5" />Print</button>;
}
