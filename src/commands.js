import {
  HOME_PATH,
  getDirectoryEntries,
  getNode,
  resolvePath,
  toPromptPath,
} from './fs.js';

/**
 * Bentuk setiap baris output:
 *   { type: 'text',      text }
 *   { type: 'muted',     text }
 *   { type: 'error',     text }
 *   { type: 'success',   text }
 *   { type: 'art',       text }                 // ASCII art, tidak boleh wrap
 *   { type: 'link',      prefix, label, href }
 *   { type: 'history',   index, command }
 *   { type: 'help',      usage, description }   // kolom rapi di desktop, bertumpuk di mobile
 *   { type: 'markdown',  content }              // dirender + disanitasi di Terminal.vue
 *
 * Command tidak pernah menjalankan proses sungguhan dan tidak memakai eval.
 */

const text = (value) => ({ type: 'text', text: value });
const muted = (value) => ({ type: 'muted', text: value });
const errorLine = (value) => ({ type: 'error', text: value });
const successLine = (value) => ({ type: 'success', text: value });

/**
 * Parser command line sederhana dengan dukungan kutip tunggal, kutip ganda,
 * dan backslash di luar kutip tunggal. Tidak ada ekspansi shell, pipe,
 * redirect, glob, atau substitusi command: semuanya diperlakukan sebagai teks.
 *
 * @param {string} input
 * @returns {string[]} token
 */
export function parseCommandLine(input) {
  const source = String(input ?? '');
  const tokens = [];
  let current = '';
  let quote = null;
  let hasToken = false;

  for (let index = 0; index < source.length; index += 1) {
    const char = source[index];

    if (quote) {
      if (char === quote) {
        quote = null;
      } else if (char === '\\' && quote === '"' && index + 1 < source.length) {
        index += 1;
        current += source[index];
      } else {
        current += char;
      }
      continue;
    }

    if (char === "'" || char === '"') {
      quote = char;
      hasToken = true;
    } else if (char === '\\' && index + 1 < source.length) {
      index += 1;
      current += source[index];
      hasToken = true;
    } else if (/\s/.test(char)) {
      if (hasToken) {
        tokens.push(current);
        current = '';
        hasToken = false;
      }
    } else {
      current += char;
      hasToken = true;
    }
  }

  if (hasToken) tokens.push(current);
  return tokens;
}

function helpCommand() {
  const lines = [text('These are common commands used in various situations:'), text('')];

  for (const command of Object.values(commands)) {
    lines.push({ type: 'help', usage: command.usage, description: command.description });
  }

  lines.push(
    text(''),
    muted('Press Tab to complete the command, file name, or folder.'),
  );
  return lines;
}

function lsCommand(args, ctx) {
  const option = args.find((arg) => arg.startsWith('-'));
  if (option) {
    return [
      errorLine(`ls: option '${option}' not supported.`),
    ];
  }

  const targets = args.length ? args : ['.'];
  const multiple = targets.length > 1;
  const lines = [];

  for (const target of targets) {
    const absPath = resolvePath(ctx.cwd, target);
    const node = getNode(absPath);

    if (!node) {
      lines.push(errorLine(`ls: cannot access '${target}': No such file or directory`));
      continue;
    }

    if (multiple) {
      if (lines.length) lines.push(text(''));
      lines.push(text(`${target}:`));
    }

    if (node.type === 'file') {
      lines.push(text(target));
      continue;
    }

    const entries = getDirectoryEntries(node).map((entry) => entry.display);
    if (entries.length) lines.push(text(entries.join('   ')));
    else if (!multiple) lines.push(muted('(folder kosong)'));
  }

  return lines;
}

function cdCommand(args, ctx) {
  if (args.length > 1) return [errorLine('cd: too many arguments')];

  const target = args[0] ?? '~';
  const absPath = resolvePath(ctx.cwd, target);
  const node = getNode(absPath);

  if (!node) return [errorLine(`cd: ${target}: No such file or directory`)];
  if (node.type !== 'dir') return [errorLine(`cd: ${target}: Not a directory`)];

  ctx.setCwd(absPath);
  return [];
}

function catBinaryFile(node) {
  const href = node.href || '#';
  const name = node.name || 'file';
  return [
    text(`${name} is a PDF file.`),
    { type: 'link', prefix: 'File can be downloaded at ', label: href, href },
  ];
}

function catCommand(args, ctx) {
  if (!args.length) {
    return [
      errorLine('cat: missing operand'),
    ];
  }

  const lines = [];

  for (const target of args) {
    const absPath = resolvePath(ctx.cwd, target);
    const node = getNode(absPath);

    if (!node) {
      lines.push(errorLine(`cat: ${target}: No such file or directory`));
      continue;
    }

    if (node.type === 'dir') {
      lines.push(errorLine(`cat: ${target}: Is a directory`));
      continue;
    }

    if (node.binary) {
      lines.push(...catBinaryFile(node));
      continue;
    }

    const isMarkdown = node.format === 'markdown' || target.toLowerCase().endsWith('.md');
    if (isMarkdown) {
      lines.push({ type: 'markdown', content: node.content ?? '' });
    } else {
      const content = String(node.content ?? '').replace(/\n$/, '');
      for (const line of content.split('\n')) lines.push(text(line));
    }
  }

  return lines;
}

function pwdCommand(_args, ctx) {
  return [text(ctx.cwd)];
}

function whoamiCommand() {
  return [text('guest')];
}

function clearCommand(_args, ctx) {
  ctx.clear();
  return [];
}

function historyCommand(_args, ctx) {
  const entries = Array.isArray(ctx.history) ? ctx.history : [];
  if (!entries.length) return [muted('There is no command history yet.')];

  const width = String(entries.length).length;
  return entries.map((command, index) => ({
    type: 'history',
    index: String(index + 1).padStart(width, ' '),
    command,
  }));
}

function themeCommand(args, ctx) {
  if (args.length > 1) return [errorLine('theme: too many arguments')];

  const current = ctx.theme === 'light' ? 'light' : 'dark';
  const requested = (args[0] ?? '').toLowerCase();
  let next;

  if (!requested || requested === 'toggle') {
    next = current === 'dark' ? 'light' : 'dark';
  } else if (requested === 'dark' || requested === 'light') {
    next = requested;
  } else {
    return [
      errorLine(`theme: mode '${args[0]}' tidak dikenal.`),
      muted("Gunakan 'theme', 'theme dark', atau 'theme light'."),
    ];
  }

  ctx.setTheme(next);
}

const face_ascii = [
'⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀',
'⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀',
'⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀',
'⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀',
'⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠠⡀⠀⠀⠀⣀⢾⣄⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀',
'⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠐⣇⣰⣄⣼⣁⠈⢘⣄⠀⣴⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀',
'⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠹⢿⣿⣿⣷⣾⣿⣿⠹⣿⣤⣤⠄⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀',
'⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠈⣿⣿⣿⣿⣿⡿⠶⠻⣿⠏⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀',
'⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠘⣿⡿⠿⢿⡶⠤⠀⠁⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀',
'⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⣿⣿⣷⣶⣦⠄⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀',
'⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⢸⣿⣏⣳⡂⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀',
'⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠉⠉⠁⠀⣤⣄⣀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀',
'⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⣠⣾⣿⠟⠋⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⣤⣤',
'⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⡁⠀⠀⠀⠀⣠⣾⣿⠟⠁⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠘⢿',
];

function neofetchCommand(_args, ctx) {
  const theme = ctx.theme === 'light' ? 'light' : 'dark';
  const info = [
    ['Root', 'Lanang Gading Pasa'],
    ['OS', 'Linux 7.2.12-100.fc43.x86_64'],
    ['Distro', 'Fedora Linux 43 (Workstation Edition) x86_64'],
    ['Theme', theme],
    ['More', 'cat about.txt'],
  ];

  const lines = face_ascii.map((art) => ({ type: 'art', text: art }));
  lines.push(text(''), text('------------------------------------------'));
  for (const [key, value] of info) lines.push(text(`${key.padEnd(6)} : ${value}`));
  return lines;
}

function sudoCommand(args) {
  const attempt = args.length ? ` untuk '${args.join(' ')}'` : '';
  return [
    text(`sudo: denied with love`),
  ];
}

function rmCommand(args) {
  const flags = args.filter((arg) => arg.startsWith('-')).join('');
  const isRecursiveForce = /r/i.test(flags) && /f/i.test(flags);

  if (isRecursiveForce) {
    return [
      text('rm: denied with love'),
    ];
  }

  const detail = args.length ? ` (${args.join(' ')})` : '';
  return [
    text(`rm: deleting....`),
  ];
}

/**
 * Registry command. Setiap command punya satu fungsi `run(args, ctx)` yang
 * mengembalikan array baris output.
 *
 * Kontrak `ctx`:
 *   cwd       string path absolut folder aktif
 *   setCwd    (nextAbsPath: string) => void
 *   clear     () => void
 *   history   string[] riwayat command (termasuk command yang sedang berjalan)
 *   theme     'dark' | 'light'
 *   setTheme  (nextTheme: 'dark' | 'light') => void
 */
export const commands = {
  help: {
    usage: 'help',
    description: 'show this command list',
    run: helpCommand,
  },
  ls: {
    usage: 'ls [path]',
    description: 'show folder contents',
    run: lsCommand,
  },
  cd: {
    usage: 'cd [path]',
    description: 'change directory',
    run: cdCommand,
  },
  cat: {
    usage: 'cat <file>',
    description: 'displays the contents of the file',
    run: catCommand,
  },
  pwd: {
    usage: 'pwd',
    description: 'show active folder path',
    run: pwdCommand,
  },
  whoami: {
    usage: 'whoami',
    description: 'show the username of the terminal',
    run: whoamiCommand,
  },
  clear: {
    usage: 'clear',
    description: 'clearing terminal screen',
    run: clearCommand,
  },
  history: {
    usage: 'history',
    description: 'show command history',
    run: historyCommand,
  },
  theme: {
    usage: 'theme [mode]',
    description: 'change theme',
    run: themeCommand,
  },
  neofetch: {
    usage: 'neofetch',
    description: 'short info also for larp',
    run: neofetchCommand,
  },
  sudo: {
    usage: 'sudo [command]',
    description: 'not gonna work unfortunately',
    run: sudoCommand,
  },
  rm: {
    usage: 'rm -rf [file]',
    description: 'installing French languange pack, jk',
    run: rmCommand,
  },
};

/**
 * Parse lalu jalankan satu baris command. Tidak pernah melempar error untuk
 * input pengguna; command tak dikenal mengembalikan baris command not found.
 *
 * @param {string} line
 * @param {object} [rawContext] { cwd, setCwd, clear, history, theme, setTheme }
 * @returns {object[]} daftar baris output
 */
export function runCommand(line, rawContext = {}) {
  const tokens = parseCommandLine(line);
  if (!tokens.length) return [];

  const [name, ...args] = tokens;
  const entry = Object.prototype.hasOwnProperty.call(commands, name) ? commands[name] : null;

  if (!entry) return [errorLine(`zsh: command not found: ${name}`)];

  const ctx = {
    cwd: typeof rawContext.cwd === 'string' ? rawContext.cwd : HOME_PATH,
    setCwd: typeof rawContext.setCwd === 'function' ? rawContext.setCwd : () => {},
    clear: typeof rawContext.clear === 'function' ? rawContext.clear : () => {},
    history: Array.isArray(rawContext.history) ? rawContext.history : [],
    theme: rawContext.theme === 'light' ? 'light' : 'dark',
    setTheme: typeof rawContext.setTheme === 'function' ? rawContext.setTheme : () => {},
  };

  return entry.run(args, ctx) ?? [];
}
