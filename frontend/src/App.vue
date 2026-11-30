<script setup lang="ts">
import { RouterLink, RouterView } from "vue-router";
</script>

<template>
  <div class="min-h-screen bg-slate-50 text-slate-900">
    <header class="border-b border-slate-200 bg-white">
      <div
        class="mx-auto flex max-w-5xl items-center justify-between px-4 py-4"
      >
        <RouterLink to="/" class="text-lg font-semibold">
          Commerce Checkout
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

    <main class="mx-auto max-w-5xl px-4 py-10">
      <RouterView />
    </main>
  </div>
</template>
