import type { Ground } from '@/generated/prisma/enums';

export type Theme = 'light' | 'dark';

// Folds, body, light on it, distance. Light mode also has the shaded side and the colour of the ribbon.
// film: how much darker the corners are, how much softer the highlights.
// The gradients [data-g] in stage.css stand in for them until the first picture is drawn.
export const GROUNDS = {
  light: {
    ribbon: 1,
    film: [0.06, 0],
    PLAIN: ['#ead6bd', '#fff5e9', '#4c4c4c', '#fffaf3', '#7a3f1d', '#c58755'],
    RASPBERRY: ['#edd5ca', '#fff4ed', '#4c4c4c', '#fffaf6', '#8a3a43', '#c98d89'],
    PISTACHIO: ['#dfddbb', '#fbfaec', '#4c4c4c', '#fdfdf6', '#66752f', '#acb573'],
    SAFFRON: ['#ecd6ae', '#fff6e4', '#4c4c4c', '#fffbf2', '#a3581a', '#d79c52'],
  },
  dark: {
    ribbon: 0,
    film: [1.05, 0.22],
    PLAIN: ['#0d0504', '#2c130b', '#ffd8bf', '#050202'],
    RASPBERRY: ['#21030a', '#7a112c', '#f0929a', '#0e0104'],
    PISTACHIO: ['#10170a', '#4d5f2b', '#eef3c8', '#070a04'],
    SAFFRON: ['#331202', '#a8580f', '#ffe2ae', '#150801'],
  },
} satisfies Record<Theme, { ribbon: number; film: [number, number] } & Record<Ground, string[]>>;

/** The bars of the browser continue the distance of the plain ground. */
export const BARS = { light: '#fffaf3', dark: '#050202' };

/** The six colours one after the other, as 18 numbers from 0 to 1. Without a ribbon the body takes its place. */
export function coloursOf(theme: Theme, ground: Ground): number[] {
  const [folds = '', body = '', light = '', distance = '', shade = body, ribbon = body] = GROUNDS[theme][ground];
  return [folds, body, light, distance, shade, ribbon].flatMap((colour) =>
    [1, 3, 5].map((at) => Number.parseInt(colour.slice(at, at + 2), 16) / 255),
  );
}
