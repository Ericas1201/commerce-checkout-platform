<script setup lang="ts">
const apiBaseUrl =
  import.meta.env.VITE_API_BASE_URL ?? "http://localhost:3000/api";
</script>

<template>
  <section class="space-y-4">
    <h1 class="text-3xl font-bold">Commerce Checkout Platform</h1>
    <p class="max-w-2xl text-slate-600">
      Base del proyecto para catálogo, carrito, checkout y pagos con
      PaymentProvider Sandbox.
    </p>
    <div class="rounded-lg border border-slate-200 bg-white p-4">
      <p class="text-sm text-slate-500">API: {{ apiBaseUrl }}</p>
    </div>
  </section>
</template>
