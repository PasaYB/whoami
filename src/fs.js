export const HOME_PATH = '/home/guest';

const aboutTxt = `Hello! Im Lanang Gading Pasa.

I am a bachelor's student in Informatics Engineering from Yogyakarta, Indonesia, currently learning and growing in the field of web development.  I enjoy turning complex ideas into simple, functional websites, while continuously enhancing my coding skills and knowledge.
`;

const experienceMd = `# Experience

## FULL STACK DEVELOPER — GAMATECHNO
**2024 - 2025 · INTERN**

## LABORATORY ASSISTANT — UPNVYK
**2026 - Present · PART TIME**

## LABORATORY ADMINISTRATOR — UPNVYK
**2026 - Present · PART TIME**

 ## Education

 Informatics Engineering — UPNVYK 
 2025 — Present`;

const contactTxt = `Let's get connected!

Email    : mailto:lananggading.pasa@gmail.com
GitHub   : https://github.com/PasaYB
LinkedIn : https://linkedin.com/in/lanang-gading-pasa/
`;

export const fs = {
  type: 'dir',
  name: '/',
  children: {
    home: {
      type: 'dir',
      name: 'home',
      children: {
        guest: {
          type: 'dir',
          name: 'guest',
          children: {
            'about.txt': {
              type: 'file',
              name: 'about.txt',
              format: 'text',
              content: aboutTxt,
            },
            'contact.txt': {
              type: 'file',
              name: 'contact.txt',
              format: 'text',
              content: contactTxt,
            },
            'experience.md': {
              type: 'file',
              name: 'experience.md',
              format: 'markdown',
              content: experienceMd,
            },
            // 'resume.pdf': {
            //   type: 'file',
            //   name: 'resume.pdf',
            //   format: 'binary',
            //   binary: true,
            //   content: null,
            //   href: '/resume.pdf',
            // },
          },
        },
      },
    },
  },
};

function hasOwn(object, key) {
  return Object.prototype.hasOwnProperty.call(object, key);
}

function normalizeAbsolute(path) {
  const parts = [];
  for (const segment of String(path ?? '').split('/')) {
    if (!segment || segment === '.') continue;
    if (segment === '..') parts.pop();
    else parts.push(segment);
  }
  return parts.length ? `/${parts.join('/')}` : '/';
}

/**
 * Ubah path apa pun menjadi path absolut yang sudah dinormalisasi (leksikal).
 * - `~` dan `~/...` mengarah ke HOME_PATH.
 * - Path relatif dihitung dari `cwd`.
 * - `..` naik satu folder; `/` adalah akar; `//` dan `.` diabaikan.
 *
 * Fungsi ini tidak memeriksa apakah path benar-benar ada di filesystem.
 * Gunakan `getNode` untuk memeriksa keberadaannya.
 *
 * @param {string} cwd path absolut folder aktif, mis. '/home/guest/projects'
 * @param {string} input path yang akan di-resolve
 * @returns {string} path absolut yang dinormalisasi
 */
export function resolvePath(cwd, input = '') {
  let raw = String(input ?? '');
  const base = typeof cwd === 'string' && cwd.startsWith('/') ? cwd : HOME_PATH;

  if (raw === '') return normalizeAbsolute(base);

  if (raw === '~') {
    raw = HOME_PATH;
  } else if (raw.startsWith('~/')) {
    raw = HOME_PATH + raw.slice(1);
  }

  const start = raw.startsWith('/') ? [] : normalizeAbsolute(base).split('/').filter(Boolean);

  for (const segment of raw.split('/')) {
    if (!segment || segment === '.') continue;
    if (segment === '..') start.pop();
    else start.push(segment);
  }

  return start.length ? `/${start.join('/')}` : '/';
}

/**
 * Ambil node filesystem pada path absolut. Mengembalikan null jika tidak ada.
 * Hanya properti milik node itu sendiri yang diakses (aman dari __proto__ dkk.).
 *
 * @param {string} absPath
 * @returns {object | null}
 */
export function getNode(absPath) {
  if (typeof absPath !== 'string' || !absPath.startsWith('/')) return null;

  let node = fs;
  for (const segment of absPath.split('/')) {
    if (!segment) continue;
    if (!node || node.type !== 'dir' || !hasOwn(node.children, segment)) return null;
    node = node.children[segment];
  }
  return node ?? null;
}

/**
 * Daftar isi sebuah node direktori, terurut berdasarkan nama.
 * Folder diberi akhiran '/' pada properti `display`.
 *
 * @param {object | null} node
 * @returns {{ name: string, display: string, type: 'dir' | 'file', node: object }[]}
 */
export function getDirectoryEntries(node) {
  if (!node || node.type !== 'dir') return [];

  return Object.keys(node.children)
    .sort((a, b) => a.localeCompare(b, 'en'))
    .map((name) => {
      const child = node.children[name];
      return {
        name,
        display: child.type === 'dir' ? `${name}/` : name,
        type: child.type,
        node: child,
      };
    });
}

/**
 * Ubah path absolut menjadi bentuk prompt: '/home/guest/projects' -> '~/projects'.
 *
 * @param {string} absPath
 * @returns {string}
 */
export function toPromptPath(absPath) {
  if (absPath === HOME_PATH) return '~';
  if (absPath.startsWith(`${HOME_PATH}/`)) return `~${absPath.slice(HOME_PATH.length)}`;
  return absPath || '/';
}
