import React from 'react';
import { WifiOff } from 'lucide-react';
import { useOnlineStatus } from '../hooks/usePWAInstall';
import type { Lang } from '../types';

export const OfflineIndicator: React.FC<{ lang: Lang }> = ({ lang }) => {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      className="fixed bottom-4 left-4 z-50 inline-flex items-center gap-2 rounded-lg border border-amber-300 dark:border-amber-700/60 bg-amber-50 dark:bg-amber-950/90 px-3 py-2 text-xs font-medium text-amber-900 dark:text-amber-200 shadow-lg"
    >
      <WifiOff size={14} className="shrink-0" />
      <span>
        {lang === 'bn'
          ? 'অফলাইন মোড — ক্যাশ করা ডেটা দেখানো হচ্ছে।'
          : 'Offline mode — showing cached app shell.'}
      </span>
    </div>
  );
};
