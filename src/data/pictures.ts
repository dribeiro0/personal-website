/** Finds a picture by the plain name that content gives it. One that nothing shows is left out of the build. */
import type { ImageMetadata } from 'astro';

const all = import.meta.glob<ImageMetadata>('../assets/{work,journal}/*.{webp,png,jpg}', { eager: true, import: 'default' });
export const pictureOf = (folder: 'work' | 'journal', file: string) => {
  const found = all[`../assets/${folder}/${file}`];
  if (!found) throw new Error(`There is no picture src/assets/${folder}/${file}, but something published names it.`);
  return found;
};
