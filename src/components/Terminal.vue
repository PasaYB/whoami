<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from 'vue';
import { runCommand } from '../commands.js';
import { HOME_PATH, toPromptPath } from '../fs.js';
import { renderMarkdown } from '../lib/markdown.js';
import { useCompletion } from '../composables/useCompletion.js';
import { useHistory } from '../composables/useHistory.js';
import { useTheme } from '../composables/useTheme.js';

const SHORTCUTS = [
  { label: 'help', command: 'help' },
  { label: 'ls', command: 'ls' },
  { label: 'cat', command: 'cat about.txt' },
  { label: 'clear', command: 'clear' },
];


const WELCOME = [
  // TODO: NEOFETCH COMMAND AT FIRST
  { type: 'welcome', text: 'Type "help" for getting started.' },
]

const { theme, setTheme } = useTheme();
const cwd = ref(HOME_PATH);
const userHost = 'guest@web'
const promptRest = computed(() => `:${toPromptPath(cwd.value)}$`)

const { complete } = useCompletion(cwd);
const {
  entries: historyEntries,
  push: pushHistory,
  previous: previousHistory,
  next: nextHistory,
  resetNavigation: resetHistoryNavigation,
} = useHistory();

const lines = ref([]);
const input = ref('');
const inputEl = ref(null);
const mirrorEl = ref(null);
const scrollEl = ref(null);
let nextLineId = 0;

function prepareLine(line) {
  const prepared = typeof line === 'string' ? { type: 'text', text: line } : { ...line };
  if (prepared.type === 'markdown') {
    prepared.html = renderMarkdown(prepared.content);
  }
  return { ...prepared, id: (nextLineId += 1) };
}

function appendLines(newLines) {
  for (const line of newLines) lines.value.push(prepareLine(line));
}

lines.value = WELCOME.map(prepareLine);

async function scrollToBottom() {
  await nextTick();
  const element = scrollEl.value;
  if (element) element.scrollTop = element.scrollHeight;
}

function syncHorizontalScroll() {
  const mirror = mirrorEl.value;
  if (mirror) mirror.scrollLeft = mirror.scrollWidth;
}

function setInputValue(value) {
  input.value = value;
  nextTick(() => {
    const element = inputEl.value;
    if (element) {
      const end = value.length;
      try {
        element.setSelectionRange(end, end);
      } catch {
      }
    }
    syncHorizontalScroll();
  });
}

function focusInput() {
  const element = inputEl.value;
  if (!element) return;

  if (document.activeElement !== element) element.focus({ preventScroll: true });
  if (document.activeElement === element) {
    try {
      element.setSelectionRange(element.value.length, element.value.length);
    } catch {
    }
  }
}

function submit(rawValue, { fromShortcut = false } = {}) {
  const raw = typeof rawValue === 'string' ? rawValue : input.value;
  const command = raw.trim();

  if (!command) {
    setInputValue('');
    resetHistoryNavigation();
    scrollToBottom();
    if (!fromShortcut) focusInput();
    return;
  }

  pushHistory(command);

  appendLines([{ type: 'prompt', prompt: { host: userHost, rest: promptRest.value }, text: command }]);

  const context = {
    cwd: cwd.value,
    setCwd(nextCwd) {
      cwd.value = nextCwd;
    },
    clear() {
      lines.value = [];
    },
    history: [...historyEntries.value],
    theme: theme.value,
    setTheme(nextTheme) {
      setTheme(nextTheme);
    },
  };

  const output = runCommand(command, context);

  if (output.length) {
    appendLines(output);
    appendLines([{ type: 'spacer' }]);
  }

  setInputValue('');
  resetHistoryNavigation();
  scrollToBottom();
  if (!fromShortcut) focusInput();
}

function runShortcut(command) {
  submit(command, { fromShortcut: true });
}

function navigateHistory(direction) {
  const value = direction === 'older' ? previousHistory(input.value) : nextHistory();
  if (value === null) return;
  setInputValue(value);
}

function handleTab() {
  const result = complete(input.value);
  if (result.line === input.value && !result.suggestions.length) return;

  if (result.line !== input.value) setInputValue(result.line);

  if (result.suggestions.length > 1) {
    appendLines([{ type: 'muted', text: result.suggestions.join('   ') }]);
    scrollToBottom();
  }
}

function onKeydown(event) {
  if (event.isComposing || event.keyCode === 229) return;

  const { key } = event;

  if (key === 'ArrowUp') {
    event.preventDefault();
    navigateHistory('older');
    return;
  }

  if (key === 'ArrowDown') {
    event.preventDefault();
    navigateHistory('newer');
    return;
  }

  if (key === 'Tab') {
    if (event.shiftKey) return;
    event.preventDefault();
    handleTab();
    return;
  }

  if (key === 'ArrowLeft' || key === 'ArrowRight' || key === 'Home' || key === 'End') {
    event.preventDefault();
    return;
  }

  if (key === 'PageUp' || key === 'PageDown') {
    event.preventDefault();
    const element = scrollEl.value;
    if (!element) return;
    const amount = Math.max(element.clientHeight * 0.85, 80);
    element.scrollTop += key === 'PageUp' ? -amount : amount;
    return;
  }

  if (event.ctrlKey && !event.altKey && !event.metaKey && key.toLowerCase() === 'l') {
    event.preventDefault();
    submit('clear');
  }
}

function onInput() {
  nextTick(syncHorizontalScroll);
}

function onInputFocus() {
  nextTick(() => {
    const element = inputEl.value;
    if (!element) return;
    try {
      element.setSelectionRange(element.value.length, element.value.length);
    } catch {
    }
    syncHorizontalScroll();
  });
}

function onTerminalClick(event) {
  const target = event.target;
  if (target instanceof Element && target.closest('a, button, input, textarea, select')) return;
  focusInput();
}

function onResize() {
  scrollToBottom();
}

onMounted(() => {
  scrollToBottom();
  window.addEventListener('resize', onResize);

  const isCoarsePointer =
    typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches;
  if (!isCoarsePointer) focusInput();
});

onBeforeUnmount(() => {
  window.removeEventListener('resize', onResize);
});

</script>

<template>
  <section
    class="flex h-dvh flex-col overflow-hidden bg-bg text-fg"
    aria-label="Terminal interaktif"
    @click="onTerminalClick"
  >
    <div
      ref="scrollEl"
      class="scrollbar-none min-h-0 flex-1 overflow-x-hidden overflow-y-auto px-4 pb-5 pt-4 md:border md:rounded-2xl text-[14px] leading-[1.6] md:px-6 md:pb-6 md:pt-6 md:text-[15px]"
      role="log"
      aria-live="polite"
      aria-relevant="additions"
      aria-label="Output terminal"
    >
      <div class="mx-auto w-full max-w-[95ch]">
        <template v-for="line in lines" :key="line.id">
          <div v-if="line.type === 'spacer'" class="h-[1.6em]" aria-hidden="true"></div>

          <div v-else-if="line.type === 'prompt'" class="whitespace-pre-wrap wrap-break-word">
             <span :class="line.type === 'error' ? 'text-error' : 'text-fg'" class="shrink-0 select-none whitespace-pre"><span class="text-host">{{ line.prompt.host }}<span class="text-fg">:~$ </span></span>{{ line.text }}&nbsp;</span>
          </div>

          <div
            v-else-if="line.type === 'title'"
            class="whitespace-pre-wrap wrap-break-word text-[1.05em] font-semibold tracking-[-0.01em] text-fg"
          >
            {{ line.text }}
          </div>

          <div
            v-else-if="line.type === 'muted'"
            class="min-h-[1.6em] whitespace-pre-wrap wrap-break-word text-muted"
          >
            {{ line.text }}
          </div>

          <div
            v-else-if="line.type === 'help'"
            class="flex flex-col md:grid md:grid-cols-[14ch_minmax(0,1fr)] md:gap-x-4"
          >
            <span class="whitespace-pre text-fg">{{ line.usage }}</span>
            <span class="pl-[2ch] text-muted md:pl-0">{{ line.description }}</span>
          </div>

          <div
            v-else-if="line.type === 'art'"
            class="overflow-x-auto whitespace-pre text-fg"
          >
            {{ line.text }}
          </div>

          <div v-else-if="line.type === 'link'" class="whitespace-pre-wrap wrap-break-word">
            <span class="text-muted">{{ line.prefix }}</span>
            <a
              :href="line.href"
              target="_blank"
              rel="noopener noreferrer"
              class="text-fg underline decoration-muted underline-offset-[0.22em] hover:decoration-fg"
            >{{ line.label }}</a>
          </div>

          <div
            v-else-if="line.type === 'history'"
            class="whitespace-pre-wrap wrap-break-word text-fg"
          >
            <span class="text-muted">{{ line.index + '  ' }}</span>{{ line.command }}
          </div>

          <div v-else-if="line.type === 'markdown'" class="md-body" v-html="line.html"></div>

          <div
            v-else
            class="min-h-[1.6em] whitespace-pre-wrap wrap-break-word text-fg"
          >
            {{ line.text }}
          </div>
        </template>
      </div>

      <!-- Baris prompt aktif. Input asli transparan menutupi baris agar tetap aksesibel. -->
      <div class="shrink-0 bg-bg">
        <form
          class="relative mx-auto flex w-full max-w-[95ch] items-baseline text-[14px] leading-[1.6] md:text-[15px]"
          @submit.prevent="submit()"
        >
          <label for="terminal-input" class="sr-only">
            Command terminal, folder aktif {{ toPromptPath(cwd) }}
          </label>

          <span
            aria-hidden="true"
            class="shrink-0 select-none whitespace-pre text-fg"
          ><span class="text-host">{{ userHost }}</span>{{ promptRest }}&nbsp;</span>

          <div
            ref="mirrorEl"
            aria-hidden="true"
            class="no-scrollbar min-w-0 flex-1 overflow-x-auto whitespace-pre"
          >
            <span class="text-fg">{{ input }}</span><span class="term-caret"></span>
          </div>

          <input
            id="terminal-input"
            ref="inputEl"
            v-model="input"
            type="text"
            class="pointer-events-none absolute inset-0 h-full w-full text-[16px] opacity-0"
            autocomplete="off"
            autocapitalize="none"
            autocorrect="off"
            spellcheck="false"
            enterkeyhint="send"
            maxlength="500"
            aria-describedby="terminal-hint"
            @input="onInput"
            @keydown="onKeydown"
            @focus="onInputFocus"
          />
        </form>
      </div>
    </div>

    <!-- Shortcut command populer untuk layar kecil. -->
    <div class="shrink-0 border-t border-line px-4 pb-1 pt-3 md:hidden">
      <div
        class="no-scrollbar mx-auto grid w-full max-w-[80ch] grid-cols-4 gap-2 overflow-x-auto pb-1"
        role="group"
        aria-label="Command cepat"
      >
        <button
          v-for="shortcut in SHORTCUTS"
          :key="shortcut.label"
          type="button"
          class="inline-flex min-h-10 min-w-0 items-center justify-center gap-1.5 whitespace-nowrap border border-line bg-bg px-2 py-2 font-mono text-[12px] leading-none text-fg transition-colors hover:bg-hover active:bg-hover"
          :aria-label="`Jalankan ${shortcut.command}`"
          @click="runShortcut(shortcut.command)"
        >
          <span class="text-muted" aria-hidden="true">$</span>
          <span>{{ shortcut.label }}</span>
        </button>
      </div>
    </div>
  </section>
</template>
