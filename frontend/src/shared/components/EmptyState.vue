<script setup lang="ts">
defineProps<{
  title: string;
  description?: string;
}>();
</script>

<template>
  <section class="rounded-lg border border-slate-200 bg-white p-6 text-center">
    <h2 class="text-lg font-semibold text-slate-900">{{ title }}</h2>
    <p v-if="description" class="mt-2 text-sm text-slate-500">
      {{ description }}
    </p>
    <slot />
  </section>
</template>
