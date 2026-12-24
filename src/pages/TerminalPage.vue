<script setup>
import { RouterLink } from 'vue-router';
import Terminal from '../components/Terminal.vue';
import Clock from '../components/Clock.vue';
import { runCommand } from '../commands.js';
</script>

<template>
  <div class="flex h-dvh flex-col overflow-hidden bg-bg font-mono text-fg">
    <header class="shrink-0 border-b border-line">
      <div class="mx-auto w-full max-w-5xl px-4 p-4 md:px-8 md:pb-6 md:pt-7">
        <div class="flex items-center justify-between gap-4">
          <p 
            class="label-caps text-muted hover-brackets"
            role="button"
            tabindex="0"
            @click="runCommand('neofetch')"
            @keydown.enter.prevent="runCommand('neofetch')"
          >
            lanang pasa
          </p>

          <Clock/>

          <div class="w-[10ch] flex justify-center">
            <!-- <RouterLink
            to="/classic"
            class="label-caps text-muted hover-brackets"
            >
              classic
            </RouterLink> -->
            <p class="label-caps text-muted hover-brackets">
               zsh
            </p>
          </div>
        </div>
      </div>
    </header>

    <main class="mx-auto flex min-h-0 w-full max-w-5xl flex-1 flex-col md:px-8 md:pb-6 md:pt-5">
      <Terminal />
    </main>
  </div>
</template>
