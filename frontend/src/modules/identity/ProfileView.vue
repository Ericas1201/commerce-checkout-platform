<script setup lang="ts">
import { onMounted, ref } from "vue";
import ErrorBanner from "@/shared/components/ErrorBanner.vue";
import LoadingOverlay from "@/shared/components/LoadingOverlay.vue";
import {
  getProfile,
  logout,
  toErrorMessage,
  updateProfile,
  type AuthUser,
} from "@/modules/identity/identity.service";

const profile = ref<AuthUser | null>(null);
const fullName = ref("");
const phone = ref("");
const loading = ref(true);
const saving = ref(false);
const errorMessage = ref("");
const successMessage = ref("");

async function loadProfile(): Promise<void> {
  loading.value = true;
  errorMessage.value = "";

  try {
    profile.value = await getProfile();
    fullName.value = profile.value.fullName;
    phone.value = profile.value.phone;
  } catch (error) {
    errorMessage.value = toErrorMessage(error);
  } finally {
    loading.value = false;
  }
}

async function save(): Promise<void> {
  saving.value = true;
  errorMessage.value = "";
  successMessage.value = "";

  try {
    profile.value = await updateProfile({
      fullName: fullName.value,
      phone: phone.value,
    });
    successMessage.value = "Perfil actualizado.";
  } catch (error) {
    errorMessage.value = toErrorMessage(error);
  } finally {
    saving.value = false;
  }
}

async function signOut(): Promise<void> {
  await logout();
}

onMounted(loadProfile);
</script>

<template>
  <section class="mx-auto max-w-md space-y-4">
    <LoadingOverlay :visible="loading" label="Cargando perfil..." />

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
      v-if="profile"
      class="space-y-4 rounded-lg border border-slate-200 bg-white p-6"
      @submit.prevent="save"
    >
      <h1 class="text-2xl font-bold text-slate-900">Mi perfil</h1>

      <p class="text-sm text-slate-600">{{ profile.email }}</p>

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
        <span class="text-sm font-medium text-slate-700">Teléfono</span>
        <input
          v-model="phone"
          type="tel"
          required
          minlength="7"
          class="w-full rounded border border-slate-300 px-3 py-2"
        />
      </label>

      <div class="flex gap-3">
        <button
          type="submit"
          class="rounded bg-slate-900 px-4 py-2 text-white"
          :disabled="saving"
        >
          Guardar
        </button>
        <button
          type="button"
          class="rounded border border-slate-300 px-4 py-2"
          @click="signOut"
        >
          Cerrar sesión
        </button>
      </div>
    </form>
  </section>
</template>
