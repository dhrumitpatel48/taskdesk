// A data file that does not read (cut off, a hand edit, a disk error) must not be saved over with an empty list: the
// next save would wipe what the person had. It moves to `<file>.broken-<time>`, where they or an admin can repair it,
// and the module starts empty. A missing file is no error: callers check ENOENT first. The person who can restore it
// hears of it in Settings › Maintenance (care.ts listens with onSetAside). Tests: setaside.test.ts, care.test.ts.
import fs from 'node:fs';
import path from 'node:path';

export function setAside(file: string, err: unknown): string {
  const to = `${file}.broken-${Date.now()}`;
  fs.renameSync(file, to);
  // A parse error's message quotes the file (some hold sealed tokens): only its kind goes to the log.
  const why = err instanceof SyntaxError ? err.name : (err as Error).message;
  console.error(`[taskdesk] ${path.basename(file)} does not read (${why}); kept as ${to}`);
  if (listener) tell(listener, file, to, why);
  else if (early.length < 50) early.push([file, to, why]);
  return to;
}

type Listener = (file: string, keptAs: string, why: string) => void;
let listener: Listener | null = null;
/** Files set aside before anyone listened (a module that reads its file when it loads). */
const early: [string, string, string][] = [];

const tell = (fn: Listener, file: string, to: string, why: string) => {
  try {
    fn(file, to, why);
  } catch (e) {
    console.error(`[taskdesk] a set-aside note failed: ${(e as Error).message}`);
  }
};

/** The one listener for files set aside (care.ts). Files set aside before it came are passed on at once. */
export function onSetAside(fn: Listener): void {
  listener = fn;
  for (const [file, to, why] of early.splice(0)) tell(fn, file, to, why);
}
