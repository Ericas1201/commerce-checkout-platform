<script setup lang="ts">
import defaultImage from "@/assets/default-product.svg";

const props = defineProps<{
  src?: string | null;
  alt: string;
}>();

const fallback = defaultImage;

function onError(event: Event): void {
  const target = event.target as HTMLImageElement | null;

  if (target && target.src !== fallback) {
    target.src = fallback;
  }
}
</script>

<template>
  <img
    :src="props.src || fallback"
    :alt="props.alt"
    loading="lazy"
    @error="onError"
  />
</template>
