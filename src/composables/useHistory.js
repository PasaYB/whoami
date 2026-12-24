import { ref } from 'vue';

/**
 * Riwayat command dengan navigasi panah atas/bawah.
 * - `push` menyimpan command (di-trim) dan mengembalikan kursor ke draft terbaru.
 * - `previous`/`next` bergerak di riwayat; draft yang belum dijalankan dipertahankan.
 *
 * @param {number} [limit=200] jumlah maksimum entri yang disimpan
 */
export function useHistory(limit = 200) {
  const maxEntries = Number.isFinite(limit) && limit > 0 ? Math.floor(limit) : 200;
  const entries = ref([]);

  // cursor === entries.length berarti sedang menampilkan draft (bukan riwayat).
  let cursor = 0;
  let draft = '';
  let isNavigating = false;

  function resetNavigation() {
    cursor = entries.value.length;
    draft = '';
    isNavigating = false;
  }

  function push(rawCommand) {
    const command = String(rawCommand ?? '').trim();
    if (command) {
      entries.value.push(command);
      if (entries.value.length > maxEntries) {
        entries.value.splice(0, entries.value.length - maxEntries);
      }
    }
    resetNavigation();
  }

  function previous(currentInput = '') {
    if (!entries.value.length) return null;
    if (!isNavigating) {
      draft = String(currentInput ?? '');
      isNavigating = true;
    }
    if (cursor > 0) cursor -= 1;
    return entries.value[cursor];
  }

  function next() {
    // Belum sedang menelusuri riwayat: jangan hapus draft yang sedang diketik.
    if (!entries.value.length || !isNavigating) return null;
    if (cursor < entries.value.length - 1) {
      cursor += 1;
      return entries.value[cursor];
    }
    cursor = entries.value.length;
    isNavigating = false;
    return draft;
  }

  return { entries, push, previous, next, resetNavigation };
}
