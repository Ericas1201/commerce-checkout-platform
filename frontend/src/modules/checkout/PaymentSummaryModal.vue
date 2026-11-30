<script setup lang="ts">
import Dialog from "primevue/dialog";
import { formatCop } from "@/modules/catalog/catalog.service";
import type { CheckoutQuote } from "./checkout.service";

defineProps<{
  visible: boolean;
  loading?: boolean;
  quote: CheckoutQuote | null;
}>();

const emit = defineEmits<{
  "update:visible": [value: boolean];
  pay: [];
}>();
</script>

<template>
  <Dialog
    :visible="visible"
    modal
    header="Resumen del pago"
    class="w-full max-w-xl"
    @update:visible="emit('update:visible', $event)"
  >
    <div v-if="quote" class="space-y-3">
      <div
        v-for="item in quote.items"
        :key="item.productId"
        class="flex justify-between gap-3 text-sm"
      >
        <span>{{ item.name }} x{{ item.quantity }}</span>
        <span>{{ formatCop(item.subtotalCents) }}</span>
      </div>
      <div class="border-t pt-3 space-y-1 text-sm">
        <div class="flex justify-between">
          <span>Subtotal</span><span>{{ formatCop(quote.subtotalCents) }}</span>
        </div>
        <div class="flex justify-between">
          <span>Tarifa base</span
          ><span>{{ formatCop(quote.baseFeeCents) }}</span>
        </div>
        <div class="flex justify-between">
          <span>Envío</span><span>{{ formatCop(quote.shippingFeeCents) }}</span>
        </div>
        <div class="flex justify-between text-lg font-bold">
          <span>Total</span><span>{{ formatCop(quote.totalCents) }}</span>
        </div>
      </div>
      <div class="flex justify-end gap-2 pt-2">
        <button
          type="button"
          class="rounded border px-4 py-2"
          @click="emit('update:visible', false)"
        >
          Volver
        </button>
        <button
          type="button"
          class="rounded bg-slate-900 px-4 py-2 text-white disabled:opacity-60"
          :disabled="loading"
          @click="emit('pay')"
        >
          {{ loading ? "Pagando..." : "Pagar" }}
        </button>
      </div>
    </div>
  </Dialog>
</template>
