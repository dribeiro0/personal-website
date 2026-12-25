/**
 * What the public can see of the Journal. This is the one switch: while it is false, /journal says
 * "Coming soon", and no entry, title or address of one is written into the built site at all.
 * Before turning it on, read docs/design/journal.md, "Opening the Journal".
 */
export const journalOpen = false;

/**
 * The whole Journal with its samples, at /preview. Only in development, or in a build that asks for
 * it with PREVIEW=journal. The normal build never contains it.
 */
export const previewing: boolean = import.meta.env.DEV || process.env.PREVIEW === 'journal';
