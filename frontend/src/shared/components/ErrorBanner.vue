<script setup lang="ts">
defineProps<{
  message: string;
}>();

defineEmits<{
  (event: "dismiss"): void;
}>();
</script>

<template>
  <div
    class="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
    role="alert"
  >
    <div class="flex items-start justify-between gap-3">
      <p>{{ message }}</p>
      <button type="button" class="font-semibold" @click="$emit('dismiss')">
        Cerrar
      </button>
    </div>
  </div>
</template>
