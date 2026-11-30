<script setup lang="ts">
import { computed, ref, watch } from "vue";
import Dialog from "primevue/dialog";

export interface CardFormValue {
  number: string;
  cvc: string;
  expMonth: string;
  expYear: string;
  cardHolder: string;
  installments: number;
  acceptTerms: boolean;
  acceptPersonalAuth: boolean;
}

const props = defineProps<{
  visible: boolean;
  loading?: boolean;
  acceptancePermalink: string;
  personalDataPermalink: string;
}>();

const emit = defineEmits<{
  "update:visible": [value: boolean];
  submit: [value: CardFormValue];
}>();

const form = ref({
  number: "",
  expiry: "",
  cvc: "",
  cardHolder: "",
  installments: 1,
  acceptTerms: false,
  acceptPersonalAuth: false,
});
const touched = ref(false);

watch(
  () => props.visible,
  (v) => {
    if (v) touched.value = false;
  },
);

const digits = (v: string) => v.replace(/\D/g, "");

const brand = computed<"VISA" | "MASTERCARD" | "">(() => {
  const n = digits(form.value.number);
  if (/^4/.test(n)) return "VISA";
  if (/^5[1-5]/.test(n)) return "MASTERCARD";
  if (/^2/.test(n)) {
    const four = Number(n.slice(0, 4));
    if (n.length >= 4 && four >= 2221 && four <= 2720) return "MASTERCARD";
    if (n.length < 4) return "";
    return "";
  }
  return "";
});

const mastercardPrefix = computed(() => {
  const n = digits(form.value.number);
  if (!/^2/.test(n)) return false;
  if (n.length < 4) return true;
  const four = Number(n.slice(0, 4));
  return four >= 2221 && four <= 2720;
});

const formattedNumber = computed(() =>
  digits(form.value.number)
    .slice(0, 16)
    .replace(/(.{4})/g, "$1 ")
    .trim(),
);

const formattedExpiry = computed(() => {
  const d = digits(form.value.expiry).slice(0, 4);
  if (d.length <= 2) return d;
  return `${d.slice(0, 2)}/${d.slice(2)}`;
});

function onNumberInput(event: Event): void {
  form.value.number = digits((event.target as HTMLInputElement).value).slice(
    0,
    16,
  );
}

function onExpiryInput(event: Event): void {
  form.value.expiry = digits((event.target as HTMLInputElement).value).slice(
    0,
    4,
  );
}

function onCvcInput(event: Event): void {
  form.value.cvc = digits((event.target as HTMLInputElement).value).slice(0, 4);
}

function luhnValid(value: string): boolean {
  const n = digits(value);
  if (n.length < 12) return false;
  let sum = 0;
  let dbl = false;
  for (let i = n.length - 1; i >= 0; i -= 1) {
    let d = Number(n[i]);
    if (dbl) {
      d *= 2;
      if (d > 9) d -= 9;
    }
    sum += d;
    dbl = !dbl;
  }
  return sum % 10 === 0;
}

const expiryParts = computed(() => {
  const d = digits(form.value.expiry);
  return { month: Number(d.slice(0, 2)), year: Number(d.slice(2, 4)) };
});

const errors = computed(() => {
  const n = digits(form.value.number);
  const cvc = digits(form.value.cvc);
  const { month, year } = expiryParts.value;
  const expiryDigits = digits(form.value.expiry);
  const now = new Date();
  const currentYear = now.getFullYear() % 100;
  const currentMonth = now.getMonth() + 1;
  const e: Record<string, string> = {};

  if (!n) e.number = "Ingresa el número de tarjeta.";
  else if (n.length < 2) e.number = "";
  else if (!brand.value && !(n.length < 4 && mastercardPrefix.value))
    e.number = "Solo se aceptan VISA o MasterCard.";
  else if (n.length < 16) e.number = "La tarjeta debe tener 16 dígitos.";
  else if (!luhnValid(n)) e.number = "Número de tarjeta inválido.";

  if (expiryDigits.length < 4) e.expiry = "Ingresa el vencimiento (MM/AA).";
  else if (!(month >= 1 && month <= 12)) e.expiry = "Mes inválido.";
  else if (year < currentYear || (year === currentYear && month < currentMonth))
    e.expiry = "Tarjeta vencida.";
  else if (year > currentYear + 20) e.expiry = "Año inválido.";

  if (!/^\d{3,4}$/.test(cvc)) e.cvc = "CVC de 3 o 4 dígitos.";
  if (form.value.cardHolder.trim().length < 2)
    e.cardHolder = "Nombre requerido.";
  if (!form.value.acceptTerms) e.acceptTerms = "Debes aceptar el reglamento.";
  if (!form.value.acceptPersonalAuth)
    e.acceptPersonalAuth = "Debes autorizar datos personales.";
  return e;
});

const isValid = computed(
  () => Object.entries(errors.value).filter(([, v]) => Boolean(v)).length === 0,
);

const numberError = computed(() =>
  touched.value && errors.value.number ? errors.value.number : "",
);

function onSubmit(): void {
  touched.value = true;
  if (!isValid.value || props.loading) return;
  const { month, year } = expiryParts.value;
  emit("submit", {
    number: digits(form.value.number),
    cvc: digits(form.value.cvc),
    expMonth: String(month).padStart(2, "0"),
    expYear: String(year).padStart(2, "0"),
    cardHolder: form.value.cardHolder.trim(),
    installments: form.value.installments,
    acceptTerms: form.value.acceptTerms,
    acceptPersonalAuth: form.value.acceptPersonalAuth,
  });
}
</script>

<template>
  <Dialog
    :visible="visible"
    modal
    header="Pago con tarjeta de crédito"
    class="w-full max-w-xl"
    @update:visible="emit('update:visible', $event)"
  >
    <form class="space-y-4" @submit.prevent="onSubmit">
      <label class="block space-y-1">
        <span class="text-sm font-medium">Número de tarjeta</span>
        <div class="relative">
          <input
            :value="formattedNumber"
            inputmode="numeric"
            autocomplete="cc-number"
            maxlength="19"
            placeholder="1234 5678 9012 3456"
            class="w-full rounded border border-slate-300 px-3 py-2 pr-24 tracking-widest"
            @input="onNumberInput"
            @blur="touched = true"
          />
          <span
            v-if="brand"
            class="absolute right-3 top-1/2 -translate-y-1/2 rounded bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-700"
            >{{ brand === "MASTERCARD" ? "Mastercard" : "VISA" }}</span
          >
        </div>
        <span v-if="!brand && !numberError" class="text-xs text-slate-500"
          >Aceptamos VISA y MasterCard.</span
        >
        <span v-if="numberError" class="text-xs text-red-600">{{
          numberError
        }}</span>
      </label>
      <div class="grid grid-cols-2 gap-3">
        <label class="block space-y-1">
          <span class="text-sm font-medium">Vencimiento</span>
          <input
            :value="formattedExpiry"
            inputmode="numeric"
            autocomplete="cc-exp"
            maxlength="5"
            placeholder="MM/AA"
            class="w-full rounded border border-slate-300 px-3 py-2"
            @input="onExpiryInput"
          />
          <span v-if="touched && errors.expiry" class="text-xs text-red-600">{{
            errors.expiry
          }}</span>
        </label>
        <label class="block space-y-1">
          <span class="text-sm font-medium">CVC</span>
          <input
            :value="form.cvc"
            inputmode="numeric"
            maxlength="4"
            autocomplete="cc-csc"
            placeholder="123"
            class="w-full rounded border border-slate-300 px-3 py-2"
            @input="onCvcInput"
          />
          <span v-if="touched && errors.cvc" class="text-xs text-red-600">{{
            errors.cvc
          }}</span>
        </label>
      </div>
      <label class="block space-y-1">
        <span class="text-sm font-medium">Nombre del tarjetahabiente</span>
        <input
          v-model="form.cardHolder"
          autocomplete="cc-name"
          class="w-full rounded border border-slate-300 px-3 py-2"
        />
        <span
          v-if="touched && errors.cardHolder"
          class="text-xs text-red-600"
          >{{ errors.cardHolder }}</span
        >
      </label>
      <label class="block space-y-1">
        <span class="text-sm font-medium">Cuotas</span>
        <input
          v-model.number="form.installments"
          type="number"
          min="1"
          max="48"
          class="w-full rounded border border-slate-300 px-3 py-2"
        />
      </label>
      <label class="flex gap-2 text-sm"
        ><input v-model="form.acceptTerms" type="checkbox" /><span
          >Acepto el
          <a
            :href="acceptancePermalink"
            target="_blank"
            rel="noopener"
            class="underline"
            >reglamento y autorización</a
          ></span
        ></label
      >
      <span
        v-if="touched && errors.acceptTerms"
        class="block text-xs text-red-600"
        >{{ errors.acceptTerms }}</span
      >
      <label class="flex gap-2 text-sm"
        ><input v-model="form.acceptPersonalAuth" type="checkbox" /><span
          >Acepto la
          <a
            :href="personalDataPermalink"
            target="_blank"
            rel="noopener"
            class="underline"
            >autorización de datos personales</a
          ></span
        ></label
      >
      <span
        v-if="touched && errors.acceptPersonalAuth"
        class="block text-xs text-red-600"
        >{{ errors.acceptPersonalAuth }}</span
      >
      <div class="flex justify-end gap-2 pt-2">
        <button
          type="button"
          class="rounded border px-4 py-2"
          @click="emit('update:visible', false)"
        >
          Cancelar
        </button>
        <button
          type="submit"
          class="rounded bg-slate-900 px-4 py-2 text-white disabled:opacity-60"
          :disabled="loading"
        >
          {{ loading ? "Procesando..." : "Continuar" }}
        </button>
      </div>
    </form>
  </Dialog>
</template>
