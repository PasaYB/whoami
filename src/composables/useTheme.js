import { ref } from 'vue';

const STORAGE_KEY = 'whoami-theme';
const VALID_THEMES = new Set(['dark', 'light']);

function readInitialTheme() {
  if (typeof document !== 'undefined') {
    const current = document.documentElement.dataset.theme;
    if (VALID_THEMES.has(current)) return current;
  }
  return 'dark';
}

// State modul agar semua halaman (terminal dan klasik) berbagi tema yang sama.
const theme = ref(readInitialTheme());

function applyTheme(next) {
  const value = next === 'light' ? 'light' : 'dark';
  theme.value = value;

  if (typeof document !== 'undefined') {
    document.documentElement.dataset.theme = value;
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', value === 'light' ? '#f4f4f1' : '#0a0a0a');
  }

  try {
    if (typeof localStorage !== 'undefined') localStorage.setItem(STORAGE_KEY, value);
  } catch {
    // Penyimpanan diblokir (mode privat): tema tetap berlaku untuk sesi ini.
  }
}

export function useTheme() {
  function setTheme(next) {
    applyTheme(next);
  }

  function toggleTheme() {
    applyTheme(theme.value === 'dark' ? 'light' : 'dark');
  }

  return { theme, setTheme, toggleTheme };
}
