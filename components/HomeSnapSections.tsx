'use client';

import Image from 'next/image';
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';

import { useHomeLoading } from '@/contexts/HomeLoadingContext';
import type { Block } from '@/types/content';

type HomeSnapSectionsProps = {
  blocks: Block[];
};

/** Blur radius in px: 0 when section center aligns with viewport center, up to 100px when far. */
function sectionBlurPx(rect: DOMRect, vh: number): number {
  const center = vh * 0.5;
  const elCenter = rect.top + rect.height * 0.5;
  const dist = Math.abs(elCenter - center);
  const range = vh * 0.55;
  const t = Math.min(1, dist / range);
  const eased = t * t;
  return Math.min(100, eased * 100);
}

export function HomeSnapSections({ blocks }: HomeSnapSectionsProps) {
  const { loadingComplete, paragraphRevealStart } = useHomeLoading();
  const rootRef = useRef<HTMLDivElement>(null);
  const sectionRefs = useRef<(HTMLElement | null)[]>([]);
  const rafRef = useRef<number | null>(null);
  const [blurPx, setBlurPx] = useState<number[]>(() =>
    blocks.length ? blocks.map(() => 0) : [0],
  );
  const [reduceMotion, setReduceMotion] = useState(false);
  const [firstParagraphVisible, setFirstParagraphVisible] = useState(false);

  useEffect(() => {
    setBlurPx(blocks.length ? blocks.map(() => 0) : [0]);
  }, [blocks]);

  useEffect(() => {
    if (!paragraphRevealStart) return;
    requestAnimationFrame(() => {
      setFirstParagraphVisible(true);
    });
  }, [paragraphRevealStart]);

  useLayoutEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const apply = () => setReduceMotion(mq.matches);
    apply();
    mq.addEventListener('change', apply);
    return () => mq.removeEventListener('change', apply);
  }, []);

  const updateBlur = useCallback(() => {
    if (reduceMotion || !loadingComplete) return;
    const root = rootRef.current;
    if (!root) return;
    const vh = root.clientHeight;
    if (vh <= 0) return;

    const next = blocks.map((_, i) => {
      const el = sectionRefs.current[i];
      if (!el) return 0;
      return sectionBlurPx(el.getBoundingClientRect(), vh);
    });
    setBlurPx(next);
  }, [blocks, reduceMotion, loadingComplete]);

  const scheduleUpdate = useCallback(() => {
    if (reduceMotion || !loadingComplete) return;
    if (rafRef.current != null) return;
    rafRef.current = requestAnimationFrame(() => {
      rafRef.current = null;
      updateBlur();
    });
  }, [reduceMotion, loadingComplete, updateBlur]);

  useEffect(() => {
    if (reduceMotion || !loadingComplete) {
      setBlurPx(blocks.map(() => 0));
      return;
    }
    updateBlur();
    const root = rootRef.current;
    if (!root) return;
    root.addEventListener('scroll', scheduleUpdate, { passive: true });
    window.addEventListener('resize', scheduleUpdate, { passive: true });
    return () => {
      root.removeEventListener('scroll', scheduleUpdate);
      window.removeEventListener('resize', scheduleUpdate);
      if (rafRef.current != null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, [blocks, reduceMotion, loadingComplete, scheduleUpdate, updateBlur]);

  const list = blocks.length ? blocks : [];
  const firstTextBlockIndex = list.findIndex(
    (b) => !b.image?.asset?.url && Boolean(b.text?.trim()),
  );

  return (
    <div ref={rootRef} className="home-snap-root" aria-label="Content">
      {list.length === 0 ? (
        <section
          ref={(el) => {
            sectionRefs.current[0] = el;
          }}
          className="home-snap-section"
        >
          <div
            className="home-snap-section__inner"
            style={{
              filter: reduceMotion ? 'none' : `blur(${blurPx[0] ?? 0}px)`,
              transition: reduceMotion ? 'none' : 'filter 0.2s ease-out',
            }}
          >
            <p className="home-snap-paragraph">No content yet.</p>
          </div>
        </section>
      ) : (
        list.map((block, sectionIndex) => {
          const title = block.title?.trim();
          const imageUrl = block.image?.asset?.url;
          const scrollBlur =
            !loadingComplete || reduceMotion ? 0 : blurPx[sectionIndex] ?? 0;

          return (
            <section
              key={block._id}
              ref={(el) => {
                sectionRefs.current[sectionIndex] = el;
              }}
              className="home-snap-section"
            >
              <div
                className="home-snap-section__inner"
                style={{
                  filter: reduceMotion ? 'none' : `blur(${scrollBlur}px)`,
                  transition: reduceMotion ? 'none' : 'filter 0.2s ease-out',
                }}
              >
                {imageUrl ? (
                  <figure className="home-snap-figure">
                    {title ? <p className="home-snap-title">{title}</p> : null}
                    <div className="home-snap-image-wrap">
                      <Image
                        src={imageUrl}
                        alt={block.image?.alt?.trim() ?? ''}
                        width={1600}
                        height={1067}
                        className="home-snap-image"
                        sizes="(max-width: 36rem) 100vw, 36rem"
                      />
                    </div>
                  </figure>
                ) : (
                  <>
                    {title ? (
                      <h2 className="home-snap-title">{title}</h2>
                    ) : null}
                    {block.text
                      ?.split('\n')
                      .map((s) => s.trim())
                      .filter(Boolean)
                      .map((line, lineIndex) => {
                        const isFirstParagraph =
                          sectionIndex === firstTextBlockIndex &&
                          lineIndex === 0;
                        const paraClass =
                          isFirstParagraph && !loadingComplete
                            ? [
                                'home-snap-paragraph',
                                'home-snap-paragraph--first-reveal',
                                firstParagraphVisible &&
                                  'home-snap-paragraph--first-reveal-visible',
                              ]
                                .filter(Boolean)
                                .join(' ')
                            : 'home-snap-paragraph';
                        return (
                          <p key={lineIndex} className={paraClass}>
                            {line}
                          </p>
                        );
                      })}
                  </>
                )}
              </div>
            </section>
          );
        })
      )}
    </div>
  );
}
