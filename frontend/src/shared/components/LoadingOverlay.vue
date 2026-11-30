<script setup lang="ts">
defineProps<{
  visible: boolean;
  label?: string;
}>();
</script>

<template>
  <div
    v-if="visible"
    class="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40"
    role="status"
    aria-live="polite"
  >
    <div class="rounded-lg bg-white px-4 py-3 text-sm text-slate-700 shadow">
      {{ label ?? "Cargando..." }}
    </div>
  </div>
</template>
