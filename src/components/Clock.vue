<!-- src/components/Clock.vue -->
<script setup>
import { ref, computed, onMounted, onUnmounted } from 'vue'

const now = ref(new Date())
const clock = computed(() =>
  now.value.toLocaleTimeString('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
    timeZone: 'Asia/Jakarta',
  })
)

let timer = null

onMounted(() => {
  const msToNextSecond = 1000 - (Date.now() % 1000)
  timer = setTimeout(() => {
    now.value = new Date()
    timer = setInterval(() => (now.value = new Date()), 1000)
  }, msToNextSecond)
})

onUnmounted(() => {
  clearTimeout(timer)
  clearInterval(timer)
})
</script>

<template>
  <time :datetime="now.toISOString()" class="label-caps text-muted">{{ clock }}</time>
</template>