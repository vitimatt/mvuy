'use client';

import { createContext, useContext } from 'react';

export type HomeLoadingContextValue = {
  /** After intro: scroll-driven section blur enabled */
  loadingComplete: boolean;
  /** Triggers first-paragraph fade-in after staggered MVUY letter intros */
  paragraphRevealStart: boolean;
};

const defaultValue: HomeLoadingContextValue = {
  loadingComplete: false,
  paragraphRevealStart: false,
};

export const HomeLoadingContext = createContext<HomeLoadingContextValue>(defaultValue);

export function useHomeLoading() {
  return useContext(HomeLoadingContext);
}
