/**
 * The two commands. You enter the home directory, then list what is in it.
 * The earlier pair is kept so the two can be compared: in development, add ?words=before.
 */
export const now = {
  enter: 'cd /home/dribeiro', enterLabel: 'cd /home/dribeiro: enter the site',
  open: 'ls', openLabel: 'ls: list what is here. Opens About, Work and Journal',
};
/** What the top left corner of the panel turns through. The first is what is read out. Add more here. */
export const names = ['David Ribeiro', 'Boston University', 'Computer Science'];

export const before: typeof now = {
  enter: 'cd c:\\dribeiro', enterLabel: 'cd c:\\dribeiro, enter the site',
  open: 'Index', openLabel: 'Index',
};

/** Where to write to. */
export const email = 'ribeiro8@bu.edu';
