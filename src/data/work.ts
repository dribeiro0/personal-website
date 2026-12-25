/**
 * The Work collection. Each entry is described once, here, and may belong to several
 * categories. Prototype content: titles, summaries and images come from David's own public
 * projects and profile. Dates are approximate. Missing text is left out, not invented.
 */
import type { ImageMetadata } from 'astro';
import artemis from '../assets/work/artemis.webp';
import tapIn from '../assets/work/tap-in.webp';
import flashBan from '../assets/work/flashban.webp';
import houndAround from '../assets/work/hound-around.webp';
import piGame from '../assets/work/pi-game.webp';
import website from '../assets/work/personal-website.webp';

export const modes = [
  { id: 'gallery', name: 'Gallery' },
  { id: 'grid', name: 'Grid' },
  { id: 'stack', name: 'Stack' },
  { id: 'timeline', name: 'Timeline' },
] as const;

export const categories = [
  { id: 'all', name: 'All', one: '' },
  { id: 'projects', name: 'Projects', one: 'Project' },
  { id: 'research', name: 'Research', one: 'Research' },
  { id: 'hackathons', name: 'Hackathons', one: 'Hackathon' },
  { id: 'accomplishments', name: 'Accomplishments', one: 'Accomplishment' },
  { id: 'certifications', name: 'Certifications', one: 'Certification' },
] as const;

export type Category = (typeof categories)[number]['id'];

export interface Entry {
  id: string;
  title: string;
  summary: string;
  /** Year and month, for order and for the timeline. */
  date: `${number}-${number}`;
  in: Exclude<Category, 'all'>[];
  image?: ImageMetadata;
  /** The part of the image to keep when it is cropped. */
  focus?: string;
  /** What it answers. */
  problem?: string;
  /** What David did in it. */
  contribution?: string;
  /** How it works, where that is worth saying. */
  approach?: string;
  outcome?: string;
  /** Where to see more: code, a demonstration, a publication. */
  links?: { name: string; href: string }[];
}

const entries: Entry[] = [
  {
    id: 'personal-website', title: 'Personal Website', date: '2026-12', in: ['projects'], image: website, focus: '70% 60%',
    summary: 'This site. A line of light becomes the horizon of an ocean drawn live in the browser.',
  },
  {
    id: 'artemis', title: 'Artemis', date: '2026-11', in: ['projects', 'hackathons', 'accomplishments'], image: artemis, focus: '50% 50%',
    summary: 'A voice-first coding companion for blind developers.',
    contribution: 'Team lead. Built the coding core and its safety gate, so nothing runs without approval.',
    outcome: 'Best Accessibility Hack, HackUMass XIV.',
    links: [{ name: 'GitHub', href: 'https://github.com/dribeiro0/artemis' }],
  },
  {
    id: 'tap-in', title: 'Tap In', date: '2026-11', in: ['projects', 'hackathons', 'accomplishments'], image: tapIn, focus: '50% 50%',
    summary: 'NFC badges that connect the people in a room.',
    outcome: 'MLH Best Use of Tiger Data, BostonHacks.',
    links: [{ name: 'GitHub', href: 'https://github.com/dribeiro0/tapin' }],
  },
  {
    id: 'flashban', title: 'FlashBan', date: '2026-11', in: ['projects', 'hackathons', 'accomplishments'], image: flashBan, focus: '0% 50%',
    summary: 'A Chrome extension that makes flashing content safe.',
    outcome: 'Accessibility in Technology, Hackcessability.',
    links: [{ name: 'GitHub', href: 'https://github.com/dribeiro0/flashban' }],
  },
  {
    id: 'hound-around', title: 'Hound Around', date: '2026-10', in: ['projects', 'hackathons', 'accomplishments'], image: houndAround, focus: '50% 30%',
    summary: 'Photograph a hallway and get routed to your room.',
    outcome: 'Best Use of BU Libraries Resources, DS+X.',
    links: [{ name: 'GitHub', href: 'https://github.com/dribeiro0/hound-around' }],
  },
  {
    id: 'honeypot', title: 'Honeypot', date: '2026-10', in: ['research'],
    summary: 'Comparing attacks on a fake Ollama endpoint against an SSH baseline.',
    links: [{ name: 'GitHub', href: 'https://github.com/dribeiro0/honeypot' }],
  },
  {
    id: 'chromebook-enrollment', title: 'Chromebook Enrollment', date: '2026-06', in: ['projects'],
    summary: 'An Arduino tool that enrolled more than 300 Chromebooks in two days.',
    outcome: 'About 70% less time for each device.',
    links: [{ name: 'GitHub', href: 'https://github.com/dribeiro0/chromebook-enrollment' }],
  },
  {
    id: 'security-plus', title: 'Security+', date: '2025-12', in: ['certifications', 'accomplishments'],
    summary: 'CompTIA Security+ certification.',
    links: [{ name: 'GitHub', href: 'https://github.com/dribeiro0/certifications' }],
  },
  {
    id: 'pi-game', title: 'Pi Game', date: '2023-10', in: ['projects'], image: piGame,
    summary: 'A solo Unity project across three versions.',
    links: [{ name: 'GitHub', href: 'https://github.com/dribeiro0/pi-game' }],
  },
];

/** Newest first, in every viewing mode. */
export const work = entries.toSorted((a, b) => b.date.localeCompare(a.date));

export const kindsOf = (entry: Entry) =>
  categories.filter(({ id }) => id !== 'all' && entry.in.includes(id)).map(({ one }) => one).join(' / ');
export const yearOf = (entry: Entry) => entry.date.slice(0, 4);
