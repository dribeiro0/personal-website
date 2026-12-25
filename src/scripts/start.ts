/** Everything on the page, in the order it needs each other. The address comes last: it opens what it names. */
import './main';
import './work';
import './water';
import './name';
import './resume';
import { start } from './route';

declare global { interface Window { begun?: boolean } }
// Site.astro looks for this once everything is loaded
window.begun = true;
start();
