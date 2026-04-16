'use client';

import Image from 'next/image';
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { flushSync } from 'react-dom';

import { useHomeLoading } from '@/contexts/HomeLoadingContext';
import type { Block } from '@/types/content';

type HomeSnapSectionsProps = {
  blocks: Block[];
  onLogoScrollBlurPxChange?: (px: number) => void;
};

type OrderedSection =
  | { kind: 'clone-end'; block: Block; key: string; realIndex: number }
  | { kind: 'real'; block: Block; key: string; realIndex: number }
  | { kind: 'clone-start'; block: Block; key: string; realIndex: number };

/** Max blur on MVUY when content is snapped sharp (inverse of section scroll blur, max 100). */
const MAX_LOGO_SCROLL_BLUR_PX = 8;
/** minBlur above this = scroll transition (logo stays sharp). */
const LOGO_SNAP_BLUR_EPS = 5;
/** Stay sharp at least this long after settling before logo blurs again */
const LOGO_SETTLE_DELAY_MS = 500;

/** Placeholder when there are no CMS blocks (no loop). */
const EMPTY_SECTION_COUNT = 1;

function getLoopSectionCount(blockCount: number): number {
  if (blockCount === 0) return EMPTY_SECTION_COUNT;
  if (blockCount === 1) return 3;
  return blockCount + 2;
}

function buildOrderedSections(list: Block[]): OrderedSection[] {
  if (list.length === 0) return [];
  if (list.length === 1) {
    const b = list[0];
    return [
      {
        kind: 'clone-end',
        block: b,
        key: `clone-end-${b._id}`,
        realIndex: 0,
      },
      { kind: 'real', block: b, key: b._id, realIndex: 0 },
      {
        kind: 'clone-start',
        block: b,
        key: `clone-start-${b._id}`,
        realIndex: 0,
      },
    ];
  }
  const first = list[0];
  const last = list[list.length - 1];
  return [
    {
      kind: 'clone-end',
      block: last,
      key: `clone-end-${last._id}`,
      realIndex: list.length - 1,
    },
    ...list.map((block, i) => ({
      kind: 'real' as const,
      block,
      key: block._id,
      realIndex: i,
    })),
    {
      kind: 'clone-start',
      block: first,
      key: `clone-start-${first._id}`,
      realIndex: 0,
    },
  ];
}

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

function blurArraysEqual(a: number[], b: number[]): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) {
    if (a[i] !== b[i]) return false;
  }
  return true;
}

export function HomeSnapSections({
  blocks,
  onLogoScrollBlurPxChange,
}: HomeSnapSectionsProps) {
  const { loadingComplete, paragraphRevealStart } = useHomeLoading();
  const rootRef = useRef<HTMLDivElement>(null);
  const sectionRefs = useRef<(HTMLElement | null)[]>([]);
  const updateBlurRef = useRef<() => void>(() => {});
  const logoSnapReadyRef = useRef(false);
  const logoSettleTimerRef = useRef<number | null>(null);
  const logoTargetRef = useRef(0);
  const lastBlurRoundedRef = useRef<number[]>([]);
  const lastLogoBlurOutRef = useRef<number | null>(null);
  const isJumpingRef = useRef(false);

  const list = useMemo(
    () => (blocks.length ? blocks : []),
    [blocks],
  );
  const orderedSections = useMemo(() => buildOrderedSections(list), [list]);
  const blocksKey = useMemo(() => blocks.map((b) => b._id).join('|'), [blocks]);

  const [blurPx, setBlurPx] = useState<number[]>(() =>
    list.length === 0
      ? [0]
      : Array(getLoopSectionCount(list.length)).fill(0),
  );
  const [reduceMotion, setReduceMotion] = useState(false);
  const [firstParagraphVisible, setFirstParagraphVisible] = useState(false);
  /** Hide snap column until scroll is set, so the clone-at-top isn’t painted at scrollTop 0. */
  const [snapReady, setSnapReady] = useState(() => blocks.length === 0);

  useEffect(() => {
    lastBlurRoundedRef.current = [];
    if (list.length === 0) {
      setBlurPx([0]);
    } else {
      setBlurPx(Array(getLoopSectionCount(list.length)).fill(0));
    }
  }, [list]);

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

  const resetLogoSettle = useCallback(() => {
    logoSnapReadyRef.current = false;
    if (logoSettleTimerRef.current != null) {
      window.clearTimeout(logoSettleTimerRef.current);
      logoSettleTimerRef.current = null;
    }
  }, []);

  const loopLen = list.length === 0 ? EMPTY_SECTION_COUNT : orderedSections.length;

  const updateBlur = useCallback(() => {
    if (reduceMotion || !loadingComplete) {
      resetLogoSettle();
      lastBlurRoundedRef.current = [];
      lastLogoBlurOutRef.current = null;
      onLogoScrollBlurPxChange?.(0);
      return;
    }
    const root = rootRef.current;
    if (!root) return;
    const vh = root.clientHeight;
    if (vh <= 0) return;

    const next: number[] = [];
    for (let i = 0; i < loopLen; i++) {
      const el = sectionRefs.current[i];
      if (!el) {
        next.push(0);
        continue;
      }
      next.push(Math.round(sectionBlurPx(el.getBoundingClientRect(), vh)));
    }
    if (!blurArraysEqual(next, lastBlurRoundedRef.current)) {
      lastBlurRoundedRef.current = next;
      setBlurPx(next);
    }
    const minBlur = next.length ? Math.min(...next) : 0;
    const logoPx = Math.round(
      MAX_LOGO_SCROLL_BLUR_PX * (1 - Math.min(1, minBlur / 100)),
    );
    logoTargetRef.current = logoPx;

    const emitLogo = (px: number) => {
      if (lastLogoBlurOutRef.current === px) return;
      lastLogoBlurOutRef.current = px;
      onLogoScrollBlurPxChange?.(px);
    };

    if (minBlur > LOGO_SNAP_BLUR_EPS) {
      resetLogoSettle();
      emitLogo(0);
      return;
    }

    if (!logoSnapReadyRef.current) {
      if (logoSettleTimerRef.current == null) {
        logoSettleTimerRef.current = window.setTimeout(() => {
          logoSnapReadyRef.current = true;
          logoSettleTimerRef.current = null;
          emitLogo(logoTargetRef.current);
        }, LOGO_SETTLE_DELAY_MS);
      }
      emitLogo(0);
      return;
    }

    emitLogo(logoPx);
  }, [
    loopLen,
    reduceMotion,
    loadingComplete,
    onLogoScrollBlurPxChange,
    resetLogoSettle,
  ]);

  updateBlurRef.current = updateBlur;

  const handleLoopJump = useCallback(() => {
    const root = rootRef.current;
    if (!root || list.length === 0 || isJumpingRef.current) return;

    const n = list.length;
    const firstRealIdx = 1;
    const lastRealIdx = n;
    const sFirst = sectionRefs.current[firstRealIdx];
    const sLast = sectionRefs.current[lastRealIdx];
    if (!sFirst || !sLast) return;

    const st = root.scrollTop;
    const max = Math.max(0, root.scrollHeight - root.clientHeight);
    const edgePx = 3;

    if (max > 0 && st >= max - edgePx) {
      isJumpingRef.current = true;
      root.scrollTop = sFirst.offsetTop;
      requestAnimationFrame(() => {
        isJumpingRef.current = false;
        updateBlurRef.current();
      });
      return;
    }
    if (st >= 0 && st <= edgePx) {
      isJumpingRef.current = true;
      root.scrollTop = sLast.offsetTop;
      requestAnimationFrame(() => {
        isJumpingRef.current = false;
        updateBlurRef.current();
      });
    }
  }, [list.length]);

  /** Snap scroll to first real section (not edge clones). flushSync + double rAF avoids a visible flash. */
  useLayoutEffect(() => {
    if (list.length === 0) {
      setSnapReady(true);
      return;
    }
    const root = rootRef.current;
    const firstReal = sectionRefs.current[1];
    if (!root || !firstReal) {
      setSnapReady(true);
      return;
    }
    flushSync(() => {
      setSnapReady(false);
    });
    isJumpingRef.current = true;
    root.scrollTop = firstReal.offsetTop;
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        isJumpingRef.current = false;
        updateBlurRef.current();
        setSnapReady(true);
      });
    });
  }, [blocksKey, list.length, orderedSections.length]);

  /**
   * Scroll-linked blur: mobile browsers often omit scroll events during touch momentum,
   * so we drive updates from a rAF loop while the tab is visible (paused when hidden).
   */
  useEffect(() => {
    if (reduceMotion || !loadingComplete) {
      resetLogoSettle();
      lastBlurRoundedRef.current = [];
      lastLogoBlurOutRef.current = null;
      setBlurPx(list.length === 0 ? [0] : Array(loopLen).fill(0));
      onLogoScrollBlurPxChange?.(0);
      return;
    }
    updateBlur();
    const root = rootRef.current;
    if (!root) return;

    let rafLoopId: number | null = null;

    const tick = () => {
      updateBlur();
      rafLoopId = requestAnimationFrame(tick);
    };

    const stopLoop = () => {
      if (rafLoopId != null) {
        cancelAnimationFrame(rafLoopId);
        rafLoopId = null;
      }
    };

    const onVisibility = () => {
      if (document.hidden) {
        stopLoop();
      } else {
        stopLoop();
        rafLoopId = requestAnimationFrame(tick);
      }
    };

    const onResize = () => {
      updateBlur();
    };

    if (!document.hidden) {
      rafLoopId = requestAnimationFrame(tick);
    }
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('resize', onResize, { passive: true });

    return () => {
      resetLogoSettle();
      stopLoop();
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('resize', onResize);
    };
  }, [
    list.length,
    loopLen,
    reduceMotion,
    loadingComplete,
    updateBlur,
    onLogoScrollBlurPxChange,
    resetLogoSettle,
  ]);

  /** Infinite loop: scroll events are sparse on mobile; debounce + scrollend when available. */
  useEffect(() => {
    if (list.length === 0) return;
    const root = rootRef.current;
    if (!root) return;

    let debounceTimer: ReturnType<typeof setTimeout> | null = null;

    const runJump = () => {
      if (isJumpingRef.current) return;
      handleLoopJump();
    };

    const onScrollDebounced = () => {
      if (isJumpingRef.current) return;
      if (debounceTimer) clearTimeout(debounceTimer);
      debounceTimer = setTimeout(() => {
        debounceTimer = null;
        runJump();
      }, 100);
    };

    root.addEventListener('scroll', onScrollDebounced, { passive: true });

    const supportsScrollEnd = 'onscrollend' in root;
    if (supportsScrollEnd) {
      root.addEventListener('scrollend', runJump);
    }

    return () => {
      if (debounceTimer) clearTimeout(debounceTimer);
      root.removeEventListener('scroll', onScrollDebounced);
      if (supportsScrollEnd) {
        root.removeEventListener('scrollend', runJump);
      }
    };
  }, [list.length, handleLoopJump]);

  /** After load, refs + layout are ready; rAF catches one frame late measurements */
  useLayoutEffect(() => {
    if (reduceMotion || !loadingComplete) return;
    updateBlur();
    const id = requestAnimationFrame(() => {
      updateBlur();
    });
    return () => cancelAnimationFrame(id);
  }, [loadingComplete, reduceMotion, updateBlur]);

  const firstTextBlockIndex = list.findIndex(
    (b) => !b.image?.asset?.url && Boolean(b.text?.trim()),
  );

  const renderSectionInner = (
    block: Block,
    sectionIndex: number,
    meta: OrderedSection,
  ) => {
    const imageUrl = block.image?.asset?.url;
    const scrollBlur =
      !loadingComplete || reduceMotion ? 0 : blurPx[sectionIndex] ?? 0;
    const isFirstTextParagraph =
      meta.kind === 'real' && meta.realIndex === firstTextBlockIndex;

    return (
      <div
        className={[
          'home-snap-section__inner',
          imageUrl ? 'home-snap-section__inner--image' : '',
        ]
          .filter(Boolean)
          .join(' ')}
        style={{
          filter: reduceMotion ? 'none' : `blur(${scrollBlur}px)`,
          transition: 'none',
        }}
      >
        {imageUrl ? (
          <div className="home-snap-image-wrap">
            <Image
              src={imageUrl}
              alt={block.image?.alt?.trim() ?? ''}
              width={1600}
              height={1067}
              className="home-snap-image"
              sizes="100vw"
            />
          </div>
        ) : (
          <>
            {block.title?.trim() ? (
              <h2 className="home-snap-title">{block.title?.trim()}</h2>
            ) : null}
            {block.text
              ?.split('\n')
              .map((s) => s.trim())
              .filter(Boolean)
              .map((line, lineIndex) => {
                const isFirstParagraph =
                  isFirstTextParagraph && lineIndex === 0;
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
    );
  };

  const rootClassName = [
    'home-snap-root',
    list.length === 0 || snapReady ? 'home-snap-root--snap-ready' : '',
    !loadingComplete ? 'home-snap-root--load-locked' : '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div
      ref={rootRef}
      className={rootClassName}
      aria-label="Content"
      aria-busy={!loadingComplete}
    >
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
              transition: 'none',
            }}
          >
            <p className="home-snap-paragraph">No content yet.</p>
          </div>
        </section>
      ) : (
        orderedSections.map((meta, sectionIndex) => (
          <section
            key={meta.key}
            ref={(el) => {
              sectionRefs.current[sectionIndex] = el;
            }}
            className="home-snap-section"
            aria-hidden={meta.kind !== 'real' ? true : undefined}
            tabIndex={meta.kind !== 'real' ? -1 : undefined}
          >
            {renderSectionInner(meta.block, sectionIndex, meta)}
          </section>
        ))
      )}
    </div>
  );
}
