/** Photos downloaded from Unsplash under the Unsplash Licence (https://unsplash.com/license), self-hosted in /public/photos. */
export const PHOTOS = {
  hero: { file: 'hero', author: 'YRKA PICTURED', url: 'https://unsplash.com/photos/OWWnwU0cVnI' },
  auth: { file: 'auth', author: 'Ratio EV Charging', url: 'https://unsplash.com/photos/ngatBVIgJJk' },
  station1: { file: 'station-1', author: 'Phillip Flores', url: 'https://unsplash.com/photos/DzcIZ5NDqwc' },
  station2: { file: 'station-2', author: 'Michael Fousert', url: 'https://unsplash.com/photos/tgpvjZ-Yw6Q' },
  station3: { file: 'station-3', author: 'smart-me AG', url: 'https://unsplash.com/photos/WZz3bISfJa8' },
  station4: { file: 'station-4', author: 'Bernd Dittrich', url: 'https://unsplash.com/photos/gzXa27eRB6A' },
  driver: { file: 'driver', author: 'go-e', url: 'https://unsplash.com/photos/aE-4_HTOOCI' },
  technician: { file: 'technician', author: 'Toolmash Expo', url: 'https://unsplash.com/photos/PkHf7BUWbtk' },
  plug: { file: 'plug', author: 'CHUTTERSNAP', url: 'https://unsplash.com/photos/xfaYAsMV1p8' },
} as const;

export type PhotoId = keyof typeof PHOTOS;
