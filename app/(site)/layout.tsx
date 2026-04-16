import '../globals.css';

import { SleepMode } from '@/components/SleepMode';

export default function SiteLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <>
      <SleepMode />
      {children}
    </>
  );
}
