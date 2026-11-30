<script setup lang="ts">
defineProps<{
  visible: boolean;
  label?: string;
}>();
</script>

<template>
  <div
    v-if="visible"
    class="fixed inset-0 z-[1200] flex items-center justify-center bg-slate-900/50 px-4"
    role="status"
    aria-live="polite"
    aria-busy="true"
  >
    <div
      class="flex items-center gap-3 rounded-lg bg-white px-5 py-4 text-sm font-medium text-slate-700 shadow-xl"
    >
      <span
        class="h-5 w-5 animate-spin rounded-full border-2 border-slate-300 border-t-slate-900"
        aria-hidden="true"
      />
      {{ label ?? "Cargando..." }}
    </div>
  </div>
</template>
