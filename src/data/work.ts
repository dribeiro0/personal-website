/**
 * The Work collection. Each entry is described once, here, and may belong to several categories.
 * What is said has a source. What has none is left out.
 */
import type { ImageMetadata } from 'astro';
import artemis from '../assets/work/artemis.webp';
import chromebook from '../assets/work/chromebook-enrollment.webp';
import enRoute from '../assets/work/enroute.webp';
import flashBan from '../assets/work/flashban.webp';
import honeypot from '../assets/work/honeypot.webp';
import houndAround from '../assets/work/hound-around.webp';
import website from '../assets/work/personal-website.webp';
import piGame from '../assets/work/pi-game.webp';
import securityPlus from '../assets/work/security-plus.webp';
import tapIn from '../assets/work/tap-in.webp';
import { categories, inUse, published, type Filed } from './categories';

export const modes = [
  { id: 'gallery', name: 'Gallery' },
  { id: 'grid', name: 'Grid' },
  { id: 'stack', name: 'Stack' },
  { id: 'timeline', name: 'Timeline' },
] as const;

export interface Entry extends Filed {
  id: string;
  title: string;
  /** What it is. */
  summary: string;
  /** Year and month, for order and for the timeline. */
  date: `${number}-${number}`;
  /** Shown instead of the year, where the year alone would claim too much. */
  years?: string;
  /** Square, 1200 by 1200. See docs/assets.md. */
  image?: ImageMetadata;
  /** What it answers. */
  problem?: string;
  /** What David did in it. */
  contribution?: string;
  /** How it works, where that is worth saying. */
  approach?: string;
  /** What came of it. */
  outcome?: string;
  /** Where it stands, for what is not finished. */
  status?: string;
  /** Where to see more. */
  links?: { name: string; href: string }[];
}

const entries: Entry[] = [
  {
    id: 'personal-website', title: 'Personal Website', date: '2026-12', in: ['projects'], image: website,
    summary: 'This site. A line of light becomes the horizon of an ocean drawn live in the browser.',
    problem: 'Show the work quickly to whoever needs it, and still feel like a place of its own.',
    contribution: 'Concept, creative direction and development.',
    status: 'Growing. The Journal below the water opens next.',
  },
  {
    id: 'artemis', title: 'Artemis', date: '2026-11', in: ['projects', 'hackathons'], image: artemis,
    summary: 'A voice-first coding companion for blind developers.',
    problem: 'AI coding tools expect you to review their work by looking at it.',
    contribution: 'Team lead. Built the agent, the security policy that decides what it may do, and the conversation around it, including approvals by voice.',
    outcome: 'Best Accessibility Hack, HackUMass XIV.',
    links: [{ name: 'Website', href: 'https://heyartemis.boston' }, { name: 'GitHub', href: 'https://github.com/BU-Hackathonz/artemis' }, { name: 'Devpost', href: 'https://devpost.com/software/artemis-o149cr' }],
  },
  {
    id: 'tap-in', title: 'Tap In', date: '2026-11', in: ['projects', 'hackathons'], image: tapIn,
    summary: 'Tap an NFC badge as you walk in, and the room shows you which table needs you.',
    problem: 'A room full of students does not tell you who to sit with.',
    contribution: 'Team lead. Built the server, the database and the matching, and much of the live wall display.',
    outcome: 'MLH Best Use of Tiger Data, BostonHacks 2026.',
    links: [{ name: 'Website', href: 'https://www.tapin.boston' }, { name: 'GitHub', href: 'https://github.com/BU-Hackathonz/tapin' }, { name: 'Devpost', href: 'https://devpost.com/software/tap-in-9joikg' }],
  },
  {
    id: 'flashban', title: 'FlashBan', date: '2026-11', in: ['projects', 'hackathons'], image: flashBan,
    summary: 'A Chrome extension that finds flashing content on a page and makes it safe.',
    problem: 'Flashing video and animation can trigger seizures, and a page gives no warning.',
    contribution: 'Built the detection engine, and the harness that runs attack pages against the real extension.',
    outcome: 'Accessibility in Technology, Hackcessability 2026.',
    links: [{ name: 'Website', href: 'https://flashban.vercel.app' }, { name: 'GitHub', href: 'https://github.com/dribeiro0/flashban' }, { name: 'Devpost', href: 'https://devpost.com/software/flashban' }],
  },
  {
    id: 'enroute', title: 'EnRoute', date: '2026-11', in: ['projects'], image: enRoute,
    summary: 'Every MBTA subway train on a live map, and when to leave for yours.',
    problem: 'A countdown says when a train should come, not whether the line is having a bad day.',
    contribution: 'Designed and built all of it: the app, the collector that keeps a history of the service, and a Chaos Score that compares each line with a normal day.',
    outcome: 'Live. It began as a technical assessment and grew into an app for daily use.',
    links: [{ name: 'Website', href: 'https://enrouteboston.vercel.app' }, { name: 'GitHub', href: 'https://github.com/dribeiro0/technical-assessment-spring-27' }],
  },
  {
    id: 'hound-around', title: 'Hound Around', date: '2026-10', in: ['projects', 'hackathons'], image: houndAround,
    summary: 'Photograph a hallway and get routed to your room, without stairs if you need it.',
    problem: 'GPS does not work indoors, and floors that look alike get people lost.',
    contribution: 'Machine learning and data lead: the dataset, recognizing a place from one photo, and knowing when the app is unsure.',
    outcome: 'BU Libraries Data Literacy & Ethics Award, DS+X 2026.',
    // Its site, www.hound-around.tech, is left out while the server behind it is paused
    links: [{ name: 'GitHub', href: 'https://github.com/BU-Hackathonz/hound-around' }, { name: 'Devpost', href: 'https://devpost.com/software/hound-around' }],
  },
  {
    id: 'honeypot', title: 'Honeypot Research', date: '2026-10', in: ['research'], image: honeypot,
    summary: 'Do attackers treat an exposed AI server differently from an ordinary SSH server?',
    problem: 'Self-hosted AI servers ship without a login, and many are exposed by mistake.',
    contribution: 'Built a decoy that imitates one, deployed it beside an SSH honeypot in the cloud, and collects and studies what reaches them.',
    status: 'In progress. Data is being collected, and nothing is published yet.',
    links: [{ name: 'GitHub', href: 'https://github.com/dribeiro0/honeypot' }],
  },
  {
    id: 'security-plus', title: 'Security+', date: '2026-04', in: ['certifications'], image: securityPlus,
    summary: 'CompTIA’s certification for the foundations of cybersecurity, exam SY0-701.',
    outcome: 'Earned 14 April 2026. Valid until April 2029.',
    links: [{ name: 'Credly', href: 'https://www.credly.com/users/david-ribeiro1' }],
  },
  {
    // The rollout fell within the internship, April 2025 to May 2026. The month here only sets the order
    id: 'chromebook-enrollment', title: 'Chromebook Enrollment', date: '2025-12', years: '2025–26', in: ['projects'], image: chromebook,
    summary: 'An Arduino that sets up a school’s Chromebooks by typing like a person.',
    problem: 'Enrolling one by hand took five to ten minutes, and there were hundreds.',
    contribution: 'Rebuilt an open-source tool, Centipede, for a newer ChromeOS, and ran the rollout during an IT internship.',
    outcome: 'More than 300 devices in two days, with about 70% less time for each.',
    links: [{ name: 'GitHub', href: 'https://github.com/dribeiro0/chromebook-enrollment' }],
  },
  {
    id: 'pi-game', title: 'Pi Game', date: '2023-10', in: ['projects'], image: piGame,
    summary: 'A Unity game across three versions, from a tabletop tank to multiplayer tag.',
    problem: 'Learning to make a game by making one, then making it again better.',
    contribution: 'Solo project. The latest version is a rebuild from scratch with its own movement and networking.',
    links: [{ name: 'GitHub', href: 'https://github.com/dribeiro0/pi-game' }],
  },
];

/** Newest first, in every viewing mode. */
export const work = published(entries).toSorted((a, b) => b.date.localeCompare(a.date));
/** What there is to choose from, now. */
export const filters = inUse(work);

export const kindsOf = (entry: Entry) =>
  categories.filter(({ id }) => id !== 'all' && entry.in.includes(id)).map(({ one }) => one).join(' / ');
export const yearOf = (entry: Entry) => entry.years ?? entry.date.slice(0, 4);
