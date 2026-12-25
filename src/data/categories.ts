/**
 * Which categories Work shows. Nothing here is switched on by hand: a category is there as long as
 * a published entry belongs to it, and the numbers follow. Kept apart from the entries so that it can
 * be tested with made-up ones.
 */
export const categories = [
  { id: 'all', name: 'All', one: '' },
  { id: 'projects', name: 'Projects', one: 'Project' },
  { id: 'hackathons', name: 'Hackathons', one: 'Hackathon' },
  { id: 'research', name: 'Research', one: 'Research' },
  /** For what stands on its own. An award won with a project is told on that project's page. */
  { id: 'accomplishments', name: 'Accomplishments', one: 'Accomplishment' },
  { id: 'certifications', name: 'Certifications', one: 'Certification' },
] as const;

export type Category = (typeof categories)[number]['id'];
export interface Filed { in: readonly Exclude<Category, 'all'>[]; /** Not for the public: left out of the site, and counted nowhere. */ draft?: true }

export const published = <T extends Filed>(entries: readonly T[]) => entries.filter((entry) => !entry.draft);
/** All, and every category that has something to show. */
export const inUse = (entries: readonly Filed[]) => categories.filter(({ id }) => id === 'all' || published(entries).some((entry) => entry.in.includes(id)));
