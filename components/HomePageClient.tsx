'use client';

import { useCallback, useState } from 'react';

import { HomeSnapSections } from '@/components/HomeSnapSections';
import { MvuyLetters } from '@/components/MvuyLetters';
import { HomeLoadingContext } from '@/contexts/HomeLoadingContext';
import type { Block } from '@/types/content';

type HomePageClientProps = {
  blocks: Block[];
};

export function HomePageClient({ blocks }: HomePageClientProps) {
  const [loadingComplete, setLoadingComplete] = useState(false);
  const [paragraphRevealStart, setParagraphRevealStart] = useState(false);
  const [logoScrollBlurPx, setLogoScrollBlurPx] = useState(0);

  const onParagraphRevealStart = useCallback(() => {
    setParagraphRevealStart(true);
  }, []);

  const onLoadingComplete = useCallback(() => {
    setLoadingComplete(true);
  }, []);

  return (
    <HomeLoadingContext.Provider
      value={{ loadingComplete, paragraphRevealStart }}
    >
      <MvuyLetters
        scrollLogoBlurPx={logoScrollBlurPx}
        onParagraphRevealStart={onParagraphRevealStart}
        onLoadingComplete={onLoadingComplete}
      />
      <HomeSnapSections
        blocks={blocks}
        onLogoScrollBlurPxChange={setLogoScrollBlurPx}
      />
    </HomeLoadingContext.Provider>
  );
}
