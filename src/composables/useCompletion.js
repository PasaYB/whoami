import { commands } from '../commands.js';
import { HOME_PATH, getDirectoryEntries, getNode, resolvePath } from '../fs.js';

const PATH_COMMANDS = new Set(['cd', 'ls', 'cat']);
const THEME_OPTIONS = ['dark', 'light'];

function commonPrefix(values) {
  if (!values.length) return '';
  let prefix = values[0];
  for (let index = 1; index < values.length && prefix; index += 1) {
    while (!values[index].startsWith(prefix)) prefix = prefix.slice(0, -1);
  }
  return prefix;
}

/**
 * Logika tab completion murni (tanpa DOM) agar mudah diuji.
 *
 * - Token pertama: melengkapi nama command.
 * - `cd`, `ls`, `cat`: melengkapi nama file/folder pada argumen pertama.
 *   Folder selalu diberi akhiran '/'. `cd` hanya menawarkan folder.
 * - `theme`: melengkapi 'dark' / 'light'.
 *
 * @param {string} line isi baris input saat ini
 * @param {string} cwd path absolut folder aktif
 * @param {Record<string, unknown>} [commandMap] registry command
 * @returns {{ line: string, suggestions: string[] }} baris baru dan saran bila ambigu
 */
export function completeLine(line, cwd, commandMap = commands) {
  const source = String(line ?? '');
  const leading = (source.match(/^\s*/) ?? [''])[0];
  const trimmed = source.slice(leading.length);
  const names = Object.keys(commandMap).sort((a, b) => a.localeCompare(b, 'en'));

  // Melengkapi nama command (belum ada whitespace setelah token pertama).
  if (!/\s/.test(trimmed)) {
    const matches = names.filter((name) => name.startsWith(trimmed));
    if (!matches.length) return { line: source, suggestions: [] };
    if (matches.length === 1) return { line: `${leading}${matches[0]} `, suggestions: [] };

    return {
      line: `${leading}${commonPrefix(matches)}`,
      suggestions: matches,
    };
  }

  const match = trimmed.match(/^(\S+)(\s+)(.*)$/s);
  if (!match) return { line: source, suggestions: [] };

  const [, command, , rest] = match;
  if (!Object.prototype.hasOwnProperty.call(commandMap, command)) {
    return { line: source, suggestions: [] };
  }

  // Hanya argumen pertama yang dilengkapi; argumen ber-spasi/kutip dibiarkan.
  if (/\s/.test(rest)) return { line: source, suggestions: [] };

  const beforeRest = source.slice(0, source.length - rest.length);

  if (command === 'theme') {
    const matches = THEME_OPTIONS.filter((option) => option.startsWith(rest));
    if (!matches.length) return { line: source, suggestions: [] };
    if (matches.length === 1) {
      return { line: `${beforeRest}${matches[0]} `, suggestions: [] };
    }
    return {
      line: `${beforeRest}${commonPrefix(matches)}`,
      suggestions: matches,
    };
  }

  if (!PATH_COMMANDS.has(command)) return { line: source, suggestions: [] };

  const baseCwd = typeof cwd === 'string' && cwd.startsWith('/') ? cwd : HOME_PATH;
  const slashIndex = rest.lastIndexOf('/');
  const dirPart = slashIndex === -1 ? '' : rest.slice(0, slashIndex + 1);
  const namePrefix = slashIndex === -1 ? rest : rest.slice(slashIndex + 1);

  const dirAbs = dirPart === '' ? baseCwd : resolvePath(baseCwd, dirPart);
  const dirNode = getNode(dirAbs);
  if (!dirNode || dirNode.type !== 'dir') return { line: source, suggestions: [] };

  const allowFiles = command !== 'cd';
  const matches = getDirectoryEntries(dirNode).filter(
    (entry) => (allowFiles || entry.type === 'dir') && entry.name.startsWith(namePrefix),
  );

  if (!matches.length) return { line: source, suggestions: [] };

  if (matches.length === 1) {
    const [entry] = matches;
    // Folder: akhiran '/' agar Tab berikutnya masuk ke dalamnya. File: spasi.
    const trailing = entry.type === 'dir' ? '' : ' ';
    return {
      line: `${beforeRest}${dirPart}${entry.display}${trailing}`,
      suggestions: [],
    };
  }

  const displays = matches.map((entry) => entry.display);
  return {
    line: `${beforeRest}${dirPart}${commonPrefix(displays)}`,
    suggestions: displays,
  };
}

function readCwd(source) {
  if (typeof source === 'function') return source();
  if (source && typeof source === 'object' && 'value' in source) return source.value;
  return typeof source === 'string' ? source : HOME_PATH;
}

/**
 * Composable tipis di atas `completeLine`.
 *
 * @param {import('vue').Ref<string> | (() => string) | string} cwdRef
 */
export function useCompletion(cwdRef) {
  function complete(line) {
    return completeLine(line, readCwd(cwdRef), commands);
  }

  return { complete };
}
