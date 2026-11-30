<script setup lang="ts">
import { RouterLink } from "vue-router";

defineProps<{
  title?: string;
}>();
</script>

<template>
  <header class="border-b border-slate-200 bg-white">
    <div class="mx-auto flex max-w-5xl items-center justify-between px-4 py-4">
      <RouterLink to="/" class="text-lg font-semibold text-slate-900">
        {{ title ?? "Commerce Checkout" }}
      </RouterLink>
      <RouterLink
        to="/cart"
        class="rounded border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 cursor-pointer hover:bg-slate-50"
      >
        Carrito
      </RouterLink>
      <span class="text-sm text-slate-500">Payment Provider UAT Sandbox</span>
    </div>
  </header>
</template>
