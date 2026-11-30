<script setup lang="ts">
import { ref } from "vue";
import { RouterLink } from "vue-router";
import ErrorBanner from "@/shared/components/ErrorBanner.vue";
import LoadingOverlay from "@/shared/components/LoadingOverlay.vue";
import { register, toErrorMessage } from "@/modules/identity/identity.service";

const email = ref("");
const password = ref("");
const fullName = ref("");
const phone = ref("");
const loading = ref(false);
const errorMessage = ref("");
const successMessage = ref("");

async function submit(): Promise<void> {
  loading.value = true;
  errorMessage.value = "";
  successMessage.value = "";

  try {
    const result = await register({
      email: email.value,
      password: password.value,
      fullName: fullName.value,
      phone: phone.value,
    });

    successMessage.value = result.omittedItems?.length
      ? `Cuenta creada. ${result.transferredItems?.length ?? 0} ítems transferidos.`
      : "Cuenta creada correctamente.";
  } catch (error) {
    errorMessage.value = toErrorMessage(error);
  } finally {
    loading.value = false;
  }
}
</script>

<template>
  <section class="mx-auto max-w-md space-y-4">
    <LoadingOverlay :visible="loading" label="Registrando cuenta..." />
    <ErrorBanner
      v-if="errorMessage"
      :message="errorMessage"
      @dismiss="errorMessage = ''"
    />

    <p
      v-if="successMessage"
      class="rounded-lg bg-emerald-50 px-4 py-3 text-sm text-emerald-700"
    >
      {{ successMessage }}
    </p>

    <form
      class="space-y-4 rounded-lg border border-slate-200 bg-white p-6"
      @submit.prevent="submit"
    >
      <h1 class="text-2xl font-bold text-slate-900">Crear cuenta</h1>

      <label class="block space-y-1">
        <span class="text-sm font-medium text-slate-700">Nombre completo</span>
        <input
          v-model="fullName"
          type="text"
          required
          minlength="2"
          class="w-full rounded border border-slate-300 px-3 py-2"
        />
      </label>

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
        <span class="text-sm font-medium text-slate-700">Teléfono</span>
        <input
          v-model="phone"
          type="tel"
          required
          minlength="7"
          class="w-full rounded border border-slate-300 px-3 py-2"
        />
      </label>

      <label class="block space-y-1">
        <span class="text-sm font-medium text-slate-700">Contraseña</span>
        <input
          v-model="password"
          type="password"
          required
          minlength="12"
          class="w-full rounded border border-slate-300 px-3 py-2"
        />
      </label>

      <button
        type="submit"
        class="w-full rounded bg-slate-900 px-4 py-2 text-white"
      >
        Registrarse
      </button>
    </form>

    <p class="text-center text-sm text-slate-600">
      ¿Ya tienes cuenta?
      <RouterLink to="/login" class="font-medium text-slate-900"
        >Inicia sesión</RouterLink
      >
    </p>
  </section>
</template>
