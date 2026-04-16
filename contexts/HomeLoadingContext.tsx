'use client';

import { createContext, useContext } from 'react';

export type HomeLoadingContextValue = {
  /** After intro: scroll-driven section blur enabled */
  loadingComplete: boolean;
  /** Triggers first-paragraph reveal (opacity + unblur) for 2s starting at square→line */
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
