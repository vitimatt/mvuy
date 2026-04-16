/* eslint-disable @next/next/no-img-element -- local SVGs, animated blur/position */
'use client';

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';

const LETTERS = ['M', 'V', 'U', 'Y'] as const;
const BEZIER = 'cubic-bezier(0.7, 0, 0.35, 1)';
/** Last stagger letter finishes at 4s; then large→small square runs (see CSS 1.2s) */
const STAGGER_END_MS = 4000;
const SHRINK_MS = 1200;
/** After small square settles, pause before square→line */
const WAIT_BEFORE_LINE_MS = 200;
const LINE_STEP_MS = 1000;
const LINE_H_MS = STAGGER_END_MS + SHRINK_MS + WAIT_BEFORE_LINE_MS;
const LINE_V_MS = LINE_H_MS + LINE_STEP_MS;
const DONE_MS = LINE_V_MS + LINE_STEP_MS;

type LayoutMode = 'large-square' | 'square' | 'line';

type FixedCenters = { x: number; y: number }[];

function centersFromElements(nodes: (HTMLElement | null)[]): FixedCenters | null {
  const out: FixedCenters = [];
  for (const el of nodes) {
    if (!el) return null;
    const r = el.getBoundingClientRect();
    out.push({ x: r.left + r.width / 2, y: r.top + r.height / 2 });
  }
  return out.length === 4 ? out : null;
}

function centersFromMeasureRoot(root: HTMLElement | null): FixedCenters | null {
  if (!root) return null;
  const imgs = root.querySelectorAll<HTMLImageElement>('img.mvuy-letters__letter');
  if (imgs.length !== 4) return null;
  const out: FixedCenters = [];
  imgs.forEach((img) => {
    const r = img.getBoundingClientRect();
    out.push({ x: r.left + r.width / 2, y: r.top + r.height / 2 });
  });
  return out;
}

type MvuyLettersProps = {
  onParagraphRevealStart?: () => void;
  onLoadingComplete?: () => void;
};

export function MvuyLetters({
  onParagraphRevealStart,
  onLoadingComplete,
}: MvuyLettersProps) {
  const [reduceMotion, setReduceMotion] = useState(false);
  const [layoutMode, setLayoutMode] = useState<LayoutMode>('large-square');
  const [staggerActive, setStaggerActive] = useState(false);
  const [useFixed, setUseFixed] = useState(false);
  const [fixedCenters, setFixedCenters] = useState<FixedCenters | null>(null);

  const letterRefs = useRef<(HTMLImageElement | null)[]>([]);
  const measureLineRef = useRef<HTMLDivElement>(null);
  const timersRef = useRef<number[]>([]);

  const clearTimers = useCallback(() => {
    timersRef.current.forEach((id) => clearTimeout(id));
    timersRef.current = [];
  }, []);

  useLayoutEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const apply = () => setReduceMotion(mq.matches);
    apply();
    mq.addEventListener('change', apply);
    return () => mq.removeEventListener('change', apply);
  }, []);

  useEffect(() => {
    if (reduceMotion) {
      setLayoutMode('line');
      setStaggerActive(true);
      setUseFixed(false);
      setFixedCenters(null);
      onParagraphRevealStart?.();
      onLoadingComplete?.();
      document.documentElement.dataset.homeLoadingComplete = 'true';
      return;
    }

    const schedule = (fn: () => void, ms: number) => {
      const id = window.setTimeout(fn, ms);
      timersRef.current.push(id);
    };

    requestAnimationFrame(() => {
      setStaggerActive(true);
    });

    schedule(() => {
      setLayoutMode('square');
    }, STAGGER_END_MS);

    schedule(() => {
      const squareCenters = centersFromElements(letterRefs.current);
      const lineCenters = centersFromMeasureRoot(measureLineRef.current);
      if (!squareCenters || !lineCenters) {
        setLayoutMode('line');
        setUseFixed(false);
        onParagraphRevealStart?.();
        onLoadingComplete?.();
        document.documentElement.dataset.homeLoadingComplete = 'true';
        return;
      }

      const intermediate: FixedCenters = lineCenters.map((lc, i) => ({
        x: lc.x,
        y: squareCenters[i].y,
      }));

      onParagraphRevealStart?.();

      setUseFixed(true);
      setFixedCenters(squareCenters);

      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          setFixedCenters(intermediate);
        });
      });
    }, LINE_H_MS);

    schedule(() => {
      const lineCenters = centersFromMeasureRoot(measureLineRef.current);
      if (lineCenters) setFixedCenters(lineCenters);
    }, LINE_V_MS);

    schedule(() => {
      setUseFixed(false);
      setFixedCenters(null);
      setLayoutMode('line');
      onLoadingComplete?.();
      document.documentElement.dataset.homeLoadingComplete = 'true';
    }, DONE_MS);

    return clearTimers;
  }, [
    reduceMotion,
    clearTimers,
    onParagraphRevealStart,
    onLoadingComplete,
  ]);

  const setLetterRef = useCallback((i: number, el: HTMLImageElement | null) => {
    letterRefs.current[i] = el;
  }, []);

  const fixedTransition = `left 1s ${BEZIER}, top 1s ${BEZIER}`;

  return (
    <>
      <div ref={measureLineRef} className="mvuy-letters-measure" aria-hidden>
        <div className="mvuy-letters-fixed mvuy-letters--line">
          <div className="mvuy-letters__stage">
            {LETTERS.map((letter) => (
              <img
                key={`measure-${letter}`}
                src={`/mvuy-letters/${letter}.svg`}
                alt=""
                className="mvuy-letters__letter"
              />
            ))}
          </div>
        </div>
      </div>

      {/* Fixed letters must NOT sit inside .mvuy-letters-fixed (it uses transform), or position:fixed + viewport coords from getBoundingClientRect() break. */}
      {useFixed && fixedCenters ? (
        <div className="mvuy-letters__fixed-layer" aria-hidden>
          {fixedCenters.map((c, i) => (
            <img
              key={`fixed-${LETTERS[i]}`}
              src={`/mvuy-letters/${LETTERS[i]}.svg`}
              alt=""
              className="mvuy-letters__letter mvuy-letters__letter--fixed"
              style={{
                position: 'fixed',
                left: c.x,
                top: c.y,
                transform: 'translate(-50%, -50%)',
                transition: fixedTransition,
              }}
            />
          ))}
        </div>
      ) : (
        <div className="mvuy-letters-fixed" aria-hidden>
          <div
            className={[
              'mvuy-letters__stage-wrap',
              staggerActive ? 'mvuy-letters--stagger-active' : '',
              layoutMode === 'large-square' ? 'mvuy-letters--large-square' : '',
              layoutMode === 'square' ? 'mvuy-letters--square' : '',
              layoutMode === 'line' ? 'mvuy-letters--line' : '',
            ]
              .filter(Boolean)
              .join(' ')}
          >
            <div className="mvuy-letters__stage">
              {LETTERS.map((letter, i) => {
                const corners = ['tl', 'tr', 'bl', 'br'] as const;
                const cornerClass =
                  layoutMode === 'large-square' || layoutMode === 'square'
                    ? `mvuy-letters__letter mvuy-letters__letter--${corners[i]}`
                    : 'mvuy-letters__letter';
                return (
                  <img
                    key={letter}
                    ref={(el) => setLetterRef(i, el)}
                    src={`/mvuy-letters/${letter}.svg`}
                    alt=""
                    className={cornerClass}
                  />
                );
              })}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
