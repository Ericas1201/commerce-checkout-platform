<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from "vue";
import { useRoute } from "vue-router";
import ErrorBanner from "@/shared/components/ErrorBanner.vue";
import LoadingOverlay from "@/shared/components/LoadingOverlay.vue";
import OrderStatusBadge from "@/shared/components/OrderStatusBadge.vue";
import { formatCop } from "@/modules/catalog/catalog.service";
import {
  getOrderStatus,
  toOrderErrorMessage,
  verifyPayment,
  type OrderStatus,
} from "@/modules/orders/orders.service";

const route = useRoute();
const orderId = ref(String(route.query.id ?? ""));
const attemptNumber = ref(Number(route.query.attemptNumber ?? 0));

const guestToken = ref(String(route.query.token ?? ""));

const order = ref<OrderStatus | null>(null);
const loading = ref(true);
const errorMessage = ref("");
const polling = ref(false);

let pollTimer: ReturnType<typeof setInterval> | null = null;
let pollTimeout: ReturnType<typeof setTimeout> | null = null;

const resultHeading = computed(() => {
  if (order.value?.status === "PENDING_PAYMENT")
    return "Estamos confirmando tu pago";
  if (order.value?.status === "ACCEPTED") return "¡Tu pago fue aprobado!";
  return "Resultado de tu compra";
});

const resultMessage = computed(() => {
  if (order.value?.status === "PENDING_PAYMENT")
    return "No cierres esta página. Actualizaremos el estado automáticamente.";
  if (order.value?.status === "ACCEPTED")
    return "Recibimos tu compra correctamente. Puedes consultar su estado cuando lo necesites.";
  return "Revisa el detalle y el estado actual de tu compra.";
});

const deliveryLabel = computed(() => {
  const labels: Record<string, string> = {
    PREPARING: "Preparando tu pedido",
    SHIPPED: "Pedido enviado",
    DELIVERED: "Pedido entregado",
    CANCELLED: "Entrega cancelada",
  };
  return order.value?.delivery?.status
    ? (labels[order.value.delivery.status] ?? "Estado de entrega pendiente")
    : "Preparando tu pedido";
});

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
      if (attemptNumber.value > 0) {
        await verifyPayment(orderId.value, attemptNumber.value);
      }
      order.value = await getOrderStatus(orderId.value);
      if (order.value.status !== "PENDING_PAYMENT") stopPolling();
    } catch (error) {
      errorMessage.value = toOrderErrorMessage(error);
      stopPolling();
    }
  }, 3000);

  pollTimeout = setTimeout(stopPolling, 5 * 60 * 1000);
}

function stopPolling(): void {
  if (pollTimer) {
    clearInterval(pollTimer);
    pollTimer = null;
  }
  if (pollTimeout) {
    clearTimeout(pollTimeout);
    pollTimeout = null;
  }
  polling.value = false;
}

onMounted(load);
onBeforeUnmount(stopPolling);
</script>

<template>
  <section class="mx-auto w-full max-w-2xl space-y-5">
    <LoadingOverlay :visible="loading" label="Consultando tu compra..." />

    <ErrorBanner
      v-if="errorMessage"
      :message="errorMessage"
      @dismiss="errorMessage = ''"
    />

    <div
      v-if="order"
      class="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm"
    >
      <div class="space-y-4 border-b border-slate-200 bg-slate-50 p-6">
        <div class="flex items-start justify-between gap-4">
          <div class="space-y-2">
            <h1 class="text-2xl font-bold text-slate-900">
              {{ resultHeading }}
            </h1>
            <p class="text-sm leading-6 text-slate-600">{{ resultMessage }}</p>
          </div>
          <OrderStatusBadge :status="order.status" />
        </div>
        <p class="text-sm text-slate-600">
          Número de orden:
          <span class="font-medium text-slate-900">{{ order.code }}</span>
        </p>
      </div>

      <div class="space-y-6 p-6">
        <section aria-labelledby="order-products" class="space-y-3">
          <h2 id="order-products" class="font-semibold text-slate-900">
            Productos
          </h2>
          <ul
            class="divide-y divide-slate-200 rounded-lg border border-slate-200"
          >
            <li
              v-for="item in order.items"
              :key="item.sku"
              class="flex items-start justify-between gap-4 p-4 text-sm"
            >
              <div>
                <p class="font-medium text-slate-900">{{ item.productName }}</p>
                <p class="mt-1 text-slate-500">Cantidad: {{ item.quantity }}</p>
              </div>
              <span class="shrink-0 font-medium text-slate-900">
                {{ formatCop(item.subtotalCents) }}
              </span>
            </li>
          </ul>
        </section>

        <section aria-label="Resumen de pago" class="space-y-2 text-sm">
          <div class="flex justify-between text-slate-600">
            <span>Subtotal</span>
            <span>{{ formatCop(order.subtotalCents) }}</span>
          </div>
          <div class="flex justify-between text-slate-600">
            <span>Tarifa base</span>
            <span>{{ formatCop(order.baseFeeCents) }}</span>
          </div>
          <div class="flex justify-between text-slate-600">
            <span>Envío</span>
            <span>{{ formatCop(order.shippingFeeCents) }}</span>
          </div>
          <div
            class="flex justify-between border-t border-slate-200 pt-3 text-lg font-bold text-slate-900"
          >
            <span>{{
              order.status === "ACCEPTED"
                ? "Total pagado"
                : "Total de la compra"
            }}</span>
            <span>{{ formatCop(order.totalCents) }}</span>
          </div>
        </section>

        <p
          v-if="order.delivery && order.status === 'ACCEPTED'"
          class="rounded-lg bg-slate-50 px-4 py-3 text-sm text-slate-700"
        >
          <span class="font-medium">Entrega:</span> {{ deliveryLabel }}
        </p>

        <p v-if="order.unavailableSkus.length" class="text-sm text-red-600">
          Productos sin stock: {{ order.unavailableSkus.join(", ") }}
        </p>

        <div
          v-if="order.status === 'PENDING_PAYMENT'"
          class="flex items-center gap-3 rounded-lg bg-amber-50 px-4 py-3 text-sm text-amber-900"
          role="status"
          aria-live="polite"
        >
          <span
            v-if="polling"
            class="h-4 w-4 shrink-0 animate-spin rounded-full border-2 border-amber-300 border-t-amber-800"
            aria-hidden="true"
          />
          {{
            polling
              ? "Esperando confirmación del pago..."
              : "El pago sigue pendiente. Consulta el estado nuevamente en unos minutos."
          }}
        </div>

        <div
          class="flex flex-col gap-3 border-t border-slate-200 pt-5 sm:flex-row"
        >
          <RouterLink
            v-if="guestToken"
            :to="{ name: 'guest-order', params: { token: guestToken } }"
            class="rounded-lg bg-slate-900 px-4 py-2.5 text-center text-sm font-medium text-white hover:bg-slate-700"
          >
            Seguir mi pedido
          </RouterLink>
          <RouterLink
            :to="{ name: 'catalog' }"
            class="rounded-lg border border-slate-300 px-4 py-2.5 text-center text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Volver a la tienda
          </RouterLink>
        </div>
      </div>
    </div>
  </section>
</template>
