import { type ClassValue, clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function randomSeed(): number {
  return Math.floor(Math.random() * 2147483647) + 1;
}

export function randomNonce(): number {
  return Math.floor(Math.random() * 2147483647) + 1;
}

export function getFontFamilyString(fontFamily: 'hand' | 'sans' | 'mono'): string {
  switch (fontFamily) {
    case 'hand':
      return '"Caveat", "Comic Sans MS", cursive, sans-serif';
    case 'mono':
      return '"JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, monospace';
    case 'sans':
    default:
      return '"Inter", system-ui, -apple-system, sans-serif';
  }
}

export const STROKE_PALETTE = [
  '#1e1e1e',
  '#e03131',
  '#2f9e44',
  '#1971c2',
  '#f08c00',
  '#6741d9',
  '#0c8599',
  '#ffffff',
];

export const BACKGROUND_PALETTE = [
  'transparent',
  '#ffc9c9',
  '#b2f2bb',
  '#a5d8ff',
  '#ffec99',
  '#d0bfff',
  '#99e9f2',
  '#e9ecef',
];

export const CANVAS_BACKGROUNDS = [
  { label: 'Classic White', light: '#ffffff', dark: '#121216' },
  { label: 'Warm Paper', light: '#fdfbf7', dark: '#1a1917' },
  { label: 'Soft Gray', light: '#f8f9fa', dark: '#18181b' },
  { label: 'Blueprint Tint', light: '#f3f7fc', dark: '#101826' },
];

export const COLLABORATOR_COLORS = [
  '#e03131',
  '#1971c2',
  '#2f9e44',
  '#f08c00',
  '#6741d9',
  '#0c8599',
  '#c2255c',
  '#5c940d',
];
