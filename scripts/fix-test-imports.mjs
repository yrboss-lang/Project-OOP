import { readdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';

const outputDirectory = path.resolve('.test-build/src');

async function updateDirectory(directory) {
  const entries = await readdir(directory, { withFileTypes: true });

  for (const entry of entries) {
    const entryPath = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      await updateDirectory(entryPath);
      continue;
    }
    if (!entry.name.endsWith('.js')) continue;

    const source = await readFile(entryPath, 'utf8');
    const updated = source.replace(
      /(from\s+['"])(\.{1,2}\/[^'"]+?)(['"])/g,
      (_match, start, specifier, end) => {
        return /\.[a-zA-Z0-9]+$/.test(specifier)
          ? `${start}${specifier}${end}`
          : `${start}${specifier}.js${end}`;
      },
    );
    await writeFile(entryPath, updated, 'utf8');
  }
}

await updateDirectory(outputDirectory);
