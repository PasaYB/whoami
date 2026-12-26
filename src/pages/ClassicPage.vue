<script setup>
import { computed } from 'vue';
import { RouterLink } from 'vue-router';
import { getDirectoryEntries, getNode } from '../fs.js';
import { renderMarkdown } from '../lib/markdown.js';
import { useTheme } from '../composables/useTheme.js';
import Clock from '../components/Clock.vue';

const { theme, toggleTheme } = useTheme();
const themeLabel = computed(() => (theme.value === 'light' ? 'terang' : 'gelap'));

// Halaman klasik membaca data yang sama dengan terminal (satu sumber konten).
const home = getNode('/home/guest');

const aboutParagraphs = String(home?.children['about.txt']?.content ?? '')
  .split(/\n\s*\n/)
  .map((paragraph) => paragraph.replace(/\s*\n\s*/g, ' ').trim())
  .filter(Boolean);

const experienceHtml = renderMarkdown(home?.children['experience.md']?.content ?? '');

const projects = getDirectoryEntries(home?.children.projects).map((entry) => ({
  name: entry.name,
  html: renderMarkdown(entry.node.content),
}));

function contactHref(value) {
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) return `mailto:${value}`;
  if (/^https?:\/\//i.test(value)) return value;
  if (/^(www\.|github\.com\/|linkedin\.com\/)/i.test(value)) return `https://${value}`;
  return null;
}

const contact = (() => {
  const intro = [];
  const channels = [];
  const notes = [];

  for (const rawLine of String(home?.children['contact.txt']?.content ?? '').split('\n')) {
    const line = rawLine.trim();
    if (!line) continue;

    const match = line.match(/^([A-Za-z][A-Za-z0-9 /&+-]{0,24}?)\s*:\s*(.+)$/);
    if (match) {
      const value = match[2].trim();
      channels.push({ label: match[1].trim(), value, href: contactHref(value) });
    } else if (line.startsWith('[')) {
      notes.push(line);
    } else {
      intro.push(line);
    }
  }

  return { intro, channels, notes };
})();

const resumeHref = home?.children['resume.pdf']?.href ?? '/resume.pdf';
</script>

<template>
  <div class="min-h-dvh overflow-hidden bg-bg font-mono text-fg">
    <header class="shrink-0 border-b border-line">
      <div class="mx-auto w-full max-w-5xl px-4 pb-4 pt-3 md:px-8 md:pb-6 md:pt-7">
        <div class="flex items-center justify-between gap-4">
          <p 
            class="label-caps text-muted hover-brackets"
            role="button"
            tabindex="0"
            @click="sendCommand('neofetch')"
            @keydown.enter.prevent="sendCommand('neofetch')"
          >
            lanang pasa
          </p>

          <Clock/>

          <div class="w-[10ch]">
            <RouterLink
            to="/"
            class="label-caps text-muted hover-brackets"
            >
              terminal
            </RouterLink>
          </div>
        </div>

        <!-- <div class="flex flex-col gap-1 md:mt-2 md:flex-row md:items-end md:justify-between md:gap-6">
          <h1 class="display-title text-[32px] leading-[1.1] md:text-[56px] lg:text-[64px]">
            lanang pasa
          </h1>
          <p class="label-caps pb-1 text-muted md:pb-2">[TECH ENTHUSIAST]</p>
        </div> -->
      </div>
    </header>

    <main class="mx-auto w-full max-w-4xl px-5 md:px-8">
      <section
        id="tentang"
        class="grid scroll-mt-4 gap-5 border-b border-line py-10 md:grid-cols-[9.5rem_minmax(0,1fr)] md:gap-10 md:py-14"
        aria-labelledby="tentang-title"
      >
        <div>
          <p class="label-caps text-muted">Dune Rise</p>
          <h2 id="tentang-title" class="display-title mt-2 text-[32px] leading-[1.1] md:text-[42px]">
            Tentang
          </h2>
        </div>
        <div class="max-w-[68ch] space-y-4 text-[15px] leading-[1.75]">
          <p v-for="(paragraph, index) in aboutParagraphs" :key="index">{{ paragraph }}</p>
        </div>
      </section>

      <section
        id="proyek"
        class="grid scroll-mt-4 gap-5 border-b border-line py-10 md:grid-cols-[9.5rem_minmax(0,1fr)] md:gap-10 md:py-14"
        aria-labelledby="proyek-title"
      >
        <div>
          <p class="label-caps text-muted">02 — Proyek</p>
          <h2 id="proyek-title" class="display-title mt-2 text-[32px] leading-[1.1] md:text-[42px]">
            Dune Rise
          </h2>
        </div>

        <div class="space-y-5">
          <article
            v-for="project in projects"
            :key="project.name"
            class="border border-line p-5 md:p-6"
            :aria-labelledby="`judul-${project.name}`"
          >
            <p class="label-caps mb-3 text-muted">{{ project.name }}</p>
            <div class="md-body text-[14px] leading-[1.7] md:text-[15px]" v-html="project.html"></div>
          </article>
        </div>
      </section>

      <section
        id="pengalaman"
        class="grid scroll-mt-4 gap-5 border-b border-line py-10 md:grid-cols-[9.5rem_minmax(0,1fr)] md:gap-10 md:py-14"
        aria-labelledby="pengalaman-title"
      >
        <div>
          <p class="label-caps text-muted">03 — Pengalaman</p>
          <h2
            id="pengalaman-title"
            class="display-title mt-2 text-[32px] leading-[1.1] md:text-[42px]"
          >
            Pengalaman
          </h2>
        </div>
        <div class="border border-line p-5 md:p-6">
          <div class="md-body text-[14px] leading-[1.7] md:text-[15px]" v-html="experienceHtml"></div>
        </div>
      </section>

      <section
        id="kontak"
        class="grid scroll-mt-4 gap-5 border-b border-line py-10 md:grid-cols-[9.5rem_minmax(0,1fr)] md:gap-10 md:py-14"
        aria-labelledby="kontak-title"
      >
        <div>
          <p class="label-caps text-muted">04 — Kontak</p>
          <h2 id="kontak-title" class="display-title mt-2 text-[32px] leading-[1.1] md:text-[42px]">
            Kontak
          </h2>
        </div>
        <div class="max-w-[68ch]">
          <p v-for="(line, index) in contact.intro" :key="index" class="text-[15px] leading-[1.75]">
            {{ line }}
          </p>

          <dl v-if="contact.channels.length" class="mt-5 border-y border-line">
            <div
              v-for="channel in contact.channels"
              :key="channel.label"
              class="flex flex-col gap-1 border-b border-line py-3 last:border-b-0 sm:flex-row sm:items-baseline sm:gap-6"
            >
              <dt class="label-caps shrink-0 text-muted sm:w-24">{{ channel.label }}</dt>
              <dd class="break-all text-[15px]">
                <a
                  v-if="channel.href"
                  :href="channel.href"
                  :target="channel.href.startsWith('mailto:') ? undefined : '_blank'"
                  :rel="channel.href.startsWith('mailto:') ? undefined : 'noopener noreferrer'"
                  class="underline decoration-muted underline-offset-[0.22em] transition-colors hover:decoration-fg"
                >{{ channel.value }}</a>
                <span v-else>{{ channel.value }}</span>
              </dd>
            </div>
          </dl>

          <p
            v-for="(note, index) in contact.notes"
            :key="`note-${index}`"
            class="mt-4 text-[13px] leading-[1.75] text-muted"
          >
            {{ note }}
          </p>
        </div>
      </section>

      <section
        id="resume"
        class="grid scroll-mt-4 gap-5 py-10 md:grid-cols-[9.5rem_minmax(0,1fr)] md:gap-10 md:py-14"
        aria-labelledby="resume-title"
      >
        <div>
          <p class="label-caps text-muted">05 — Resume</p>
          <h2 id="resume-title" class="display-title mt-2 text-[32px] leading-[1.1] md:text-[42px]">
            Resume
          </h2>
        </div>
        <div class="max-w-[68ch]">
          <p class="text-[15px] leading-[1.75]">
            Resume saat ini berupa placeholder PDF. Ganti berkas
            <code class="bg-hover px-1.5 py-0.5 text-[13px]">public/resume.pdf</code>
            dengan CV asli sebelum situs dipublikasikan.
          </p>
          <a
            :href="resumeHref"
            target="_blank"
            rel="noopener noreferrer"
            class="label-caps mt-5 inline-flex min-h-11 items-center gap-2 border border-fg bg-fg px-4 py-3 text-bg transition-colors hover:border-muted hover:bg-muted"
          >
            Unduh resume.pdf
            <span aria-hidden="true">↓</span>
          </a>
        </div>
      </section>
    </main>

    <footer class="border-t border-line">
      <div
        class="mx-auto flex w-full max-w-4xl flex-col gap-2 px-5 py-6 text-[13px] leading-[1.7] text-muted sm:flex-row sm:items-center sm:justify-between md:px-8"
      >
        <p>All right reserved</p>
      </div>
    </footer>
  </div>
</template>
