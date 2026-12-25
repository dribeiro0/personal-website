/** The collections. What is in them is described in docs/content.md. */
import { readdir, readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { defineCollection } from 'astro:content';
import type { DataEntry } from 'astro/content/config';
import type { Loader } from 'astro/loaders';
import { blocksOf } from './content/markdown';
import { endingOf, read } from './content/read';
import { schemas, type Collection } from './content/schemas';

/**
 * One file for each item, named after its slug. Astro's own loader would also turn Markdown into HTML
 * and fetch every picture it names. Here a piece stays text until markdown.ts has checked it.
 */
const files = (kind: Collection, folder: string = kind): Loader => ({
  name: 'files',
  load: async ({ config, store, parseData, watcher, logger }) => {
    const base = new URL(`content/${folder}/`, config.srcDir), ending = endingOf(kind);
    const load = async () => {
      const found: DataEntry[] = [];
      for (const name of (await readdir(base)).filter((one) => one !== '.gitkeep').sort()) {
        const where = `src/content/${folder}/${name}`;
        try {
          if (!name.endsWith(ending)) throw new Error(`does not end in ${ending}`);
          const { fields, body } = read(kind, await readFile(new URL(name, base), 'utf8'));
          const id = String(fields.id), data = await parseData({ id, data: fields });
          if (`${fields.slug ?? id}${ending}` !== name) throw new Error('is not named after its slug');
          if (found.some((one) => one.id === id)) throw new Error(`has the id ${id}, which another one has already`);
          if (kind === 'journal') blocksOf(body, { sample: folder === 'samples' });
          found.push({ id, data, body, filePath: where });
        } catch (error) { throw new Error(`${where}: ${(error as Error).message}`, { cause: error }); }
      }
      store.clear();
      for (const one of found) store.set(one);
    };
    await load();
    const place = fileURLToPath(base);
    watcher?.add(place);
    // A file half written says what is wrong and leaves the last good state
    watcher?.on('all', (_, path) => { if (path.startsWith(place)) load().catch((error: Error) => logger.error(error.message)); });
  },
});

export const collections = {
  work: defineCollection({ loader: files('work'), schema: schemas.work }),
  journal: defineCollection({ loader: files('journal'), schema: schemas.journal }),
  /** Made-up pieces for the private preview. Nothing in the public site reads them. */
  samples: defineCollection({ loader: files('journal', 'samples'), schema: schemas.journal }),
  profile: defineCollection({ loader: files('profile'), schema: schemas.profile }),
  calendar: defineCollection({ loader: files('calendar'), schema: schemas.calendar }),
};
