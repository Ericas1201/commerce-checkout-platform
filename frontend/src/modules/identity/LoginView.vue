<script setup lang="ts">
import { ref } from "vue";
import { RouterLink } from "vue-router";
import ErrorBanner from "@/shared/components/ErrorBanner.vue";
import LoadingOverlay from "@/shared/components/LoadingOverlay.vue";
import { login, toErrorMessage } from "@/modules/identity/identity.service";

const email = ref("");
const password = ref("");
const loading = ref(false);
const errorMessage = ref("");

async function submit(): Promise<void> {
  loading.value = true;
  errorMessage.value = "";

  try {
    await login({ email: email.value, password: password.value });
  } catch (error) {
    errorMessage.value = toErrorMessage(error);
  } finally {
    loading.value = false;
  }
}
</script>

<template>
  <section class="mx-auto max-w-md space-y-4">
    <LoadingOverlay :visible="loading" label="Iniciando sesión..." />
    <ErrorBanner
      v-if="errorMessage"
      :message="errorMessage"
      @dismiss="errorMessage = ''"
    />

    <form
      class="space-y-4 rounded-lg border border-slate-200 bg-white p-6"
      @submit.prevent="submit"
    >
      <h1 class="text-2xl font-bold text-slate-900">Iniciar sesión</h1>

      <label class="block space-y-1">
        <span class="text-sm font-medium text-slate-700"
          >Correo electrónico</span
        >
        <input
          v-model="email"
          type="email"
          required
          class="w-full rounded border border-slate-300 px-3 py-2"
        />
      </label>

      <label class="block space-y-1">
        <span class="text-sm font-medium text-slate-700">Contraseña</span>
        <input
          v-model="password"
          type="password"
          required
          class="w-full rounded border border-slate-300 px-3 py-2"
        />
      </label>

      <button
        type="submit"
        class="w-full rounded bg-slate-900 px-4 py-2 text-white"
      >
        Entrar
      </button>
    </form>

    <p class="text-center text-sm text-slate-600">
      ¿No tienes cuenta?
      <RouterLink to="/register" class="font-medium text-slate-900"
        >Regístrate</RouterLink
      >
    </p>
  </section>
</template>
