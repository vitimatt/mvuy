'use client';

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';

import type { Paragraph } from '@/types/content';

type HexParagraphsProps = {
  paragraphs: Paragraph[];
};

const SLOT_CLASS = [
  'hex-cell--1',
  'hex-cell--2',
  'hex-cell--3',
  'hex-cell--4',
  'hex-cell--5',
  'hex-cell--6',
  'hex-cell--7',
] as const;

const STAGGER_MS = 500;
const MVUY_PAUSE_MS = 1000;

function delay(ms: number) {
  return new Promise<void>((resolve) => {
    window.setTimeout(resolve, ms);
  });
}

/**
 * When `wantsVisible` is true: characters randomly flip on until all visible.
 * When false: characters randomly flip off until all hidden.
 */
function ParagraphRandomChars({
  text,
  wantsVisible,
}: {
  text: string | null | undefined;
  wantsVisible: boolean;
}) {
  const lines = useMemo(() => {
    if (!text?.trim()) return [];
    return text.split(/\n/).filter((line) => line.trim().length > 0);
  }, [text]);

  const lineCharCounts = useMemo(
    () => lines.map((line) => Array.from(line).length),
    [lines],
  );

  const totalChars = useMemo(
    () => lineCharCounts.reduce((a, n) => a + n, 0),
    [lineCharCounts],
  );

  const [charVisible, setCharVisible] = useState<boolean[]>(() =>
    totalChars > 0 ? Array(totalChars).fill(false) : [],
  );

  const prevWantsVisible = useRef(false);

  useEffect(() => {
    setCharVisible((prev) => {
      if (totalChars === 0) return [];
      if (prev.length === totalChars) return prev;
      return Array(totalChars).fill(false);
    });
  }, [totalChars]);

  useEffect(() => {
    if (totalChars === 0) return;
    if (wantsVisible) {
      setCharVisible(Array(totalChars).fill(false));
    } else if (!prevWantsVisible.current) {
      setCharVisible(Array(totalChars).fill(false));
    } else {
      setCharVisible((prev) => {
        if (prev.length === totalChars) return prev;
        return Array(totalChars).fill(false);
      });
    }
    prevWantsVisible.current = wantsVisible;
  }, [wantsVisible, totalChars]);

  useEffect(() => {
    if (totalChars === 0) return;
    const id = window.setInterval(() => {
      setCharVisible((prev) => {
        if (prev.length !== totalChars) return prev;
        const target = wantsVisible;
        const wrong: number[] = [];
        for (let i = 0; i < totalChars; i++) {
          if (prev[i] !== target) wrong.push(i);
        }
        if (wrong.length === 0) return prev;
        const next = [...prev];
        const batch = Math.min(
          1 + Math.floor(Math.random() * 5),
          wrong.length,
        );
        for (let b = 0; b < batch; b++) {
          const idx = wrong[Math.floor(Math.random() * wrong.length)];
          next[idx] = target;
          const wi = wrong.indexOf(idx);
          if (wi >= 0) wrong.splice(wi, 1);
        }
        return next;
      });
    }, 32);
    return () => clearInterval(id);
  }, [wantsVisible, totalChars]);

  if (!text?.trim() || lines.length === 0) {
    return (
      <p className="hex-paragraph-text hex-paragraph-text--empty">&nbsp;</p>
    );
  }

  let flat = 0;
  return (
    <>
      {lines.map((line, lineIndex) => {
        const chars = Array.from(line);
        const slice = charVisible.slice(flat, flat + chars.length);
        flat += chars.length;
        return (
          <p key={lineIndex} className="hex-paragraph-text">
            {chars.map((ch, i) => {
              const on = slice[i] ?? false;
              return (
                <span
                  key={i}
                  className={on ? 'hex-char hex-char--on' : 'hex-char hex-char--off'}
                  aria-hidden={!on}
                >
                  {ch === ' ' ? '\u00a0' : ch}
                </span>
              );
            })}
          </p>
        );
      })}
    </>
  );
}

export function HexParagraphs({ paragraphs }: HexParagraphsProps) {
  const items = Array.from(
    { length: 7 },
    (_, i) => paragraphs[i] ?? null,
  ) as (Paragraph | null)[];

  const wrapperRef = useRef<HTMLDivElement>(null);
  const pivotRef = useRef<HTMLSpanElement>(null);
  const cellRefs = useRef<(HTMLElement | null)[]>([]);

  /** Pivot (paragraph “4”) center in viewport, measured with transform none */
  const anchorRef = useRef<{ cx: number; cy: number } | null>(null);
  /** Latest mouse position (updated synchronously on pointermove) */
  const pointerRef = useRef<{ x: number; y: number } | null>(null);
  /**
   * First pointer sample — maps that sample to tx=ty=0 so the first real move doesn’t jump.
   * Reversed motion: tx = anchor.cx - px with px = anchor + (pointer - baseline) → tx = baseline - pointer.
   */
  const baselinePointerRef = useRef<{ x: number; y: number } | null>(null);

  const [centeredCells, setCenteredCells] = useState<boolean[]>(() =>
    Array(7).fill(false),
  );

  const [loadOverlay, setLoadOverlay] = useState(true);
  const [mvuy, setMvuy] = useState({
    m: false,
    v: false,
    u: false,
    y: false,
  });
  const [numRevealed, setNumRevealed] = useState<boolean[]>(() =>
    Array(7).fill(false),
  );
  const [interactionReady, setInteractionReady] = useState(false);

  const applyTransform = useCallback(() => {
    const wrap = wrapperRef.current;
    const a = anchorRef.current;
    if (!wrap) return;
    if (!a) {
      wrap.style.transform = 'none';
      return;
    }
    const p = pointerRef.current;
    if (!p) {
      wrap.style.transform = 'none';
      return;
    }
    const b = baselinePointerRef.current;
    if (!b) {
      wrap.style.transform = 'none';
      return;
    }
    const px = a.cx + (p.x - b.x);
    const py = a.cy + (p.y - b.y);
    const tx = a.cx - px;
    const ty = a.cy - py;
    wrap.style.transform = `translate(${tx}px, ${ty}px)`;
    wrap.style.willChange = 'transform';
  }, []);

  const measureLayout = useCallback(() => {
    const wrap = wrapperRef.current;
    const el = pivotRef.current;
    if (!wrap || !el) return;
    wrap.style.transform = 'none';
    void wrap.offsetHeight;
    const r = el.getBoundingClientRect();
    anchorRef.current = {
      cx: r.left + r.width / 2,
      cy: r.top + r.height / 2,
    };
    applyTransform();
  }, [applyTransform]);

  useLayoutEffect(() => {
    measureLayout();
    requestAnimationFrame(measureLayout);
  }, [measureLayout, paragraphs]);

  useLayoutEffect(() => {
    if (!interactionReady) return;
    measureLayout();
    requestAnimationFrame(measureLayout);
  }, [interactionReady, measureLayout]);

  useEffect(() => {
    const onResize = () => {
      measureLayout();
      if (pointerRef.current) {
        baselinePointerRef.current = { ...pointerRef.current };
      }
      applyTransform();
    };
    window.addEventListener('resize', onResize);
    const ro = new ResizeObserver(() => measureLayout());
    ro.observe(document.documentElement);
    return () => {
      window.removeEventListener('resize', onResize);
      ro.disconnect();
    };
  }, [measureLayout, applyTransform]);

  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      const pt = { x: e.clientX, y: e.clientY };
      pointerRef.current = pt;
      if (!baselinePointerRef.current) {
        baselinePointerRef.current = { ...pt };
      }
      applyTransform();
    };
    window.addEventListener('pointermove', onMove, { passive: true });
    return () => window.removeEventListener('pointermove', onMove);
  }, [applyTransform]);

  useEffect(() => {
    const root = document.documentElement;
    const body = document.body;
    root.classList.add('hex-hide-cursor');
    body.classList.add('hex-hide-cursor');

    const forceHideCursor = () => {
      root.style.setProperty('cursor', 'none', 'important');
      body.style.setProperty('cursor', 'none', 'important');
    };

    forceHideCursor();

    const opts = { capture: true } as const;
    window.addEventListener('pointermove', forceHideCursor, opts);
    window.addEventListener('pointerdown', forceHideCursor, opts);
    window.addEventListener('pointerup', forceHideCursor, opts);
    window.addEventListener('pointerenter', forceHideCursor, opts);
    window.addEventListener('mousemove', forceHideCursor, opts);
    document.addEventListener('visibilitychange', forceHideCursor);

    return () => {
      root.classList.remove('hex-hide-cursor');
      body.classList.remove('hex-hide-cursor');
      root.style.removeProperty('cursor');
      body.style.removeProperty('cursor');
      window.removeEventListener('pointermove', forceHideCursor, opts);
      window.removeEventListener('pointerdown', forceHideCursor, opts);
      window.removeEventListener('pointerup', forceHideCursor, opts);
      window.removeEventListener('pointerenter', forceHideCursor, opts);
      window.removeEventListener('mousemove', forceHideCursor, opts);
      document.removeEventListener('visibilitychange', forceHideCursor);
    };
  }, []);

  /* Load: fonts → MVUY in → pause → MVUY out → white away → numbers stagger → hover */
  useEffect(() => {
    let cancelled = false;

    const run = async () => {
      try {
        if (typeof document !== 'undefined' && document.fonts?.ready) {
          await document.fonts.ready;
        }
      } catch {
        /* ignore */
      }
      if (cancelled) return;

      setMvuy({ m: true, v: false, u: false, y: false });
      await delay(STAGGER_MS);
      if (cancelled) return;
      setMvuy((s) => ({ ...s, v: true }));
      await delay(STAGGER_MS);
      if (cancelled) return;
      setMvuy((s) => ({ ...s, u: true }));
      await delay(STAGGER_MS);
      if (cancelled) return;
      setMvuy((s) => ({ ...s, y: true }));

      await delay(MVUY_PAUSE_MS);
      if (cancelled) return;

      setMvuy((s) => ({ ...s, m: false }));
      await delay(STAGGER_MS);
      if (cancelled) return;
      setMvuy((s) => ({ ...s, v: false }));
      await delay(STAGGER_MS);
      if (cancelled) return;
      setMvuy((s) => ({ ...s, u: false }));
      await delay(STAGGER_MS);
      if (cancelled) return;
      setMvuy((s) => ({ ...s, y: false }));

      setLoadOverlay(false);

      for (let i = 0; i < 7; i++) {
        if (cancelled) return;
        if (i > 0) await delay(STAGGER_MS);
        setNumRevealed((prev) => {
          const n = [...prev];
          n[i] = true;
          return n;
        });
      }

      if (cancelled) return;
      setInteractionReady(true);
    };

    run();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!interactionReady) return;
    const tick = () => {
      const cx = window.innerWidth / 2;
      const cy = window.innerHeight / 2;
      setCenteredCells((prev) => {
        const next: boolean[] = [...prev];
        let changed = false;
        for (let i = 0; i < 7; i++) {
          const el = cellRefs.current[i];
          let hit = false;
          if (el) {
            const r = el.getBoundingClientRect();
            hit =
              cx >= r.left &&
              cx <= r.right &&
              cy >= r.top &&
              cy <= r.bottom;
          }
          if (next[i] !== hit) {
            next[i] = hit;
            changed = true;
          }
        }
        return changed ? next : prev;
      });
    };
    tick();
    const id = window.setInterval(tick, 80);
    return () => clearInterval(id);
  }, [interactionReady]);

  return (
    <div className="hex-viewport">
      <div ref={wrapperRef} className="hex-transform">
        <div className="hexagon-layout">
          {items.map((p, index) => (
            <article
              key={p?._id ?? `empty-${index}`}
              ref={(el) => {
                cellRefs.current[index] = el;
              }}
              className={`hex-cell ${SLOT_CLASS[index]}`}
              aria-label={`Paragraph ${index + 1}`}
            >
              <span
                ref={index === 3 ? pivotRef : undefined}
                className={`hex-paragraph-num ${
                  numRevealed[index] ? '' : 'hex-paragraph-num--hidden'
                }`}
                aria-hidden="true"
              >
                {index + 1}
              </span>
              <div className="hex-paragraph-block">
                <ParagraphRandomChars
                  text={p?.text}
                  wantsVisible={
                    interactionReady && (centeredCells[index] ?? false)
                  }
                />
              </div>
            </article>
          ))}
        </div>
      </div>

      {loadOverlay && (
        <div className="hex-load-overlay" aria-hidden="true">
          <div className="hex-brand-fixed-inner">
            <span
              className={`hex-brand-line ${mvuy.m ? 'hex-brand-line--on' : 'hex-brand-line--off'}`}
            >
              M
            </span>
            <div className="hex-brand-row hex-brand-row--split">
              <span
                className={`hex-brand-line ${mvuy.v ? 'hex-brand-line--on' : 'hex-brand-line--off'}`}
              >
                V
              </span>
              <span
                className={`hex-brand-line ${mvuy.u ? 'hex-brand-line--on' : 'hex-brand-line--off'}`}
              >
                U
              </span>
            </div>
            <span
              className={`hex-brand-line ${mvuy.y ? 'hex-brand-line--on' : 'hex-brand-line--off'}`}
            >
              Y
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
