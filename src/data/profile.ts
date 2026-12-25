/** Who David is, for About, the links and the résumé's card. Written in src/content/profile/profile.json. */
import { getCollection } from 'astro:content';

const [only] = await getCollection('profile');
if (!only) throw new Error('src/content/profile/profile.json is missing.');
export const profile = only.data;
