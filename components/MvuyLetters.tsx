/* eslint-disable @next/next/no-img-element -- local SVGs, animated blur/opacity */
'use client';

import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
} from 'react';

import { useHomeLoading } from '@/contexts/HomeLoadingContext';

const LETTERS = ['M', 'V', 'U', 'Y'] as const;

/** Per-letter intro (must match CSS animation duration) */
const LETTER_INTRO_MS = 1000;
const LETTERS_SEQUENCE_MS = LETTER_INTRO_MS * LETTERS.length;
/** First paragraph fade (see globals `.home-snap-paragraph--first-reveal`) */
const PARAGRAPH_FADE_MS = 700;

const LOGO_BLUR_IN_MS = '1s';
const LOGO_BLUR_OUT_MS = '0.2s';

type MvuyLettersProps = {
  /** After load: blur (px) inversely tied to scroll snap blur on sections */
  scrollLogoBlurPx?: number;
  onParagraphRevealStart?: () => void;
  onLoadingComplete?: () => void;
};

export function MvuyLetters({
  scrollLogoBlurPx = 0,
  onParagraphRevealStart,
  onLoadingComplete,
}: MvuyLettersProps) {
  const { loadingComplete } = useHomeLoading();
  const [reduceMotion, setReduceMotion] = useState(false);
  /** When true, staggered letter intro runs (line layout) */
  const [lettersIn, setLettersIn] = useState(false);
  const timersRef = useRef<number[]>([]);
  const prevScrollLogoBlurRef = useRef<number | null>(null);

  useLayoutEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const apply = () => setReduceMotion(mq.matches);
    apply();
    mq.addEventListener('change', apply);
    return () => mq.removeEventListener('change', apply);
  }, []);

  useEffect(() => {
    if (reduceMotion) {
      setLettersIn(true);
      onParagraphRevealStart?.();
      onLoadingComplete?.();
      document.documentElement.dataset.homeLoadingComplete = 'true';
      return;
    }

    const raf = requestAnimationFrame(() => {
      setLettersIn(true);
    });

    const t1 = window.setTimeout(() => {
      onParagraphRevealStart?.();
    }, LETTERS_SEQUENCE_MS);

    const t2 = window.setTimeout(() => {
      onLoadingComplete?.();
      document.documentElement.dataset.homeLoadingComplete = 'true';
    }, LETTERS_SEQUENCE_MS + PARAGRAPH_FADE_MS);

    timersRef.current = [t1, t2];

    return () => {
      cancelAnimationFrame(raf);
      timersRef.current.forEach(clearTimeout);
      timersRef.current = [];
    };
  }, [reduceMotion, onParagraphRevealStart, onLoadingComplete]);

  /** Wrapper carries scroll blur so intro keyframes on <img> never fight inline filter */
  let letterShellStyle: CSSProperties | undefined;
  if (loadingComplete && !reduceMotion) {
    const prev = prevScrollLogoBlurRef.current;
    const isReBlur =
      prev !== null ? scrollLogoBlurPx > prev : scrollLogoBlurPx > 0;
    prevScrollLogoBlurRef.current = scrollLogoBlurPx;
    letterShellStyle = {
      filter: `blur(${scrollLogoBlurPx}px)`,
      transition: `filter ${isReBlur ? LOGO_BLUR_IN_MS : LOGO_BLUR_OUT_MS} ease-out`,
    };
  } else {
    prevScrollLogoBlurRef.current = null;
  }

  return (
    <div className="mvuy-letters-fixed" aria-hidden>
      <div
        className={[
          'mvuy-letters__stage-wrap',
          'mvuy-letters--line',
          lettersIn ? 'mvuy-letters--intro-active' : '',
        ]
          .filter(Boolean)
          .join(' ')}
      >
        <div className="mvuy-letters__stage">
          {LETTERS.map((letter) => (
            <div
              key={letter}
              className="mvuy-letters__letter-shell"
              style={letterShellStyle}
            >
              <img
                src={`/mvuy-letters/${letter}.svg`}
                alt=""
                className="mvuy-letters__letter"
              />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
