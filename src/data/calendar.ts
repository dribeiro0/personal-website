/** The events shown in About, the earliest first. Written in src/content/calendar, one file each. */
import { getCollection } from 'astro:content';
import type { Event } from '../content/schemas';

export const events = (await getCollection('calendar')).map(({ data }) => data).sort((a, b) => a.start.localeCompare(b.start) || a.id.localeCompare(b.id));

const day = (at: string) => new Date(`${at.slice(0, 10)}T12:00:00Z`).toLocaleDateString('en-US', { timeZone: 'UTC', month: 'short', day: 'numeric' });
/** "Jan 5", "Jan 5, 18:30" or "Jan 5 to Jan 7", as clocks show it where it takes place. */
export const whenOf = ({ start, end }: Event) =>
  start.slice(0, 10) !== end.slice(0, 10) ? `${day(start)} to ${day(end)}` : start.length > 10 ? `${day(start)}, ${start.slice(11)}` : day(start);
