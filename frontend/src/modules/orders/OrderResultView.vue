<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from "vue";
import { useRoute } from "vue-router";
import ErrorBanner from "@/shared/components/ErrorBanner.vue";
import LoadingOverlay from "@/shared/components/LoadingOverlay.vue";
import OrderStatusBadge from "@/shared/components/OrderStatusBadge.vue";
import {
  getOrderStatus,
  toOrderErrorMessage,
  verifyPayment,
  type OrderStatus,
} from "@/modules/orders/orders.service";

const route = useRoute();
const orderId = ref(String(route.query.id ?? ""));

const guestToken = ref(String(route.query.token ?? ""));

const order = ref<OrderStatus | null>(null);
const loading = ref(true);
const verifying = ref(false);
const errorMessage = ref("");
const polling = ref(false);

let pollTimer: ReturnType<typeof setInterval> | null = null;

async function load(): Promise<void> {
  if (!orderId.value) {
    loading.value = false;
    errorMessage.value = "Falta el identificador de la compra.";
    return;
  }

  loading.value = true;
  errorMessage.value = "";

  try {
    order.value = await getOrderStatus(orderId.value);
    startPollingIfNeeded();
  } catch (error) {
    errorMessage.value = toOrderErrorMessage(error);
  } finally {
    loading.value = false;
  }
}

function startPollingIfNeeded(): void {
  if (order.value?.status !== "PENDING_PAYMENT") {
    stopPolling();
    return;
  }

  polling.value = true;
  stopPolling();
  pollTimer = setInterval(async () => {
    if (!orderId.value) {
      stopPolling();
      return;
    }

    try {
      order.value = await getOrderStatus(orderId.value);
      if (order.value.status !== "PENDING_PAYMENT") {
        stopPolling();
      }
    } catch (error) {
      errorMessage.value = toOrderErrorMessage(error);
      stopPolling();
    }
  }, 3000);

  setTimeout(stopPolling, 5 * 60 * 1000);
}

function stopPolling(): void {
  if (pollTimer) {
    clearInterval(pollTimer);
    pollTimer = null;
  }
  polling.value = false;
}

async function verify(): Promise<void> {
  if (!orderId.value) {
    return;
  }

  verifying.value = true;
  errorMessage.value = "";

  try {
    order.value = await verifyPayment(orderId.value, 1);
  } catch (error) {
    errorMessage.value = toOrderErrorMessage(error);
  } finally {
    verifying.value = false;
  }
}

onMounted(load);
onBeforeUnmount(stopPolling);
</script>

<template>
  <section class="space-y-6">
    <LoadingOverlay :visible="loading" label="Consultando compra..." />

    <ErrorBanner
      v-if="errorMessage"
      :message="errorMessage"
      @dismiss="errorMessage = ''"
    />

    <div
      v-if="order"
      class="space-y-4 rounded-lg border border-slate-200 bg-white p-6"
    >
      <div class="flex items-center justify-between gap-3">
        <h1 class="text-2xl font-bold text-slate-900">
          Resultado de la compra
        </h1>
        <OrderStatusBadge :status="order.status" />
      </div>

      <p class="text-sm text-slate-600">
        Código: {{ order.code }} · Total: {{ order.totalCents }}
      </p>

      <ul v-if="order.items.length" class="space-y-2">
        <li
          v-for="item in order.items"
          :key="item.sku"
          class="flex justify-between gap-3 text-sm"
        >
          <span>{{ item.productName }} x{{ item.quantity }}</span>
          <span>{{ item.subtotalCents }}</span>
        </li>
      </ul>

      <p v-if="order.unavailableSkus.length" class="text-sm text-red-600">
        Productos sin stock: {{ order.unavailableSkus.join(", ") }}
      </p>

      <p v-if="order.delivery" class="text-sm text-slate-600">
        Entrega: {{ order.delivery.status ?? "PREPARING" }}
      </p>

      <div v-if="order.status === 'PENDING_PAYMENT'" class="space-y-2">
        <p class="text-sm text-slate-600">
          {{
            polling ? "Esperando confirmación del pago..." : "Pago pendiente."
          }}
        </p>
        <button
          type="button"
          class="rounded bg-slate-900 px-4 py-2 text-white disabled:opacity-60"
          :disabled="verifying"
          @click="verify"
        >
          {{ verifying ? "Verificando..." : "Volver a verificar el pago" }}
        </button>
      </div>

      <p v-if="guestToken" class="text-sm text-slate-600">
        Enlace de seguimiento: /guest-orders/{{ guestToken }}
      </p>
    </div>
  </section>
</template>
