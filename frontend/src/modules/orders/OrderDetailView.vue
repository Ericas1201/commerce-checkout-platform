<script setup lang="ts">
import { onMounted, ref } from "vue";
import { useRoute } from "vue-router";
import ErrorBanner from "@/shared/components/ErrorBanner.vue";
import LoadingOverlay from "@/shared/components/LoadingOverlay.vue";
import OrderStatusBadge from "@/shared/components/OrderStatusBadge.vue";
import {
  getOrderStatus,
  toOrderErrorMessage,
  type OrderStatus,
} from "@/modules/orders/orders.service";
import { formatCop } from "@/modules/catalog/catalog.service";

const route = useRoute();
const orderId = ref(String(route.params.orderId ?? ""));

const order = ref<OrderStatus | null>(null);
const loading = ref(true);
const errorMessage = ref("");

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
  } catch (error) {
    errorMessage.value = toOrderErrorMessage(error);
  } finally {
    loading.value = false;
  }
}

onMounted(load);
</script>

<template>
  <section class="space-y-6">
    <LoadingOverlay :visible="loading" label="Cargando compra..." />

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
        <h1 class="text-2xl font-bold text-slate-900">{{ order.code }}</h1>
        <OrderStatusBadge :status="order.status" />
      </div>

      <p class="text-sm text-slate-600">
        {{ order.customerFullName }} · {{ order.shippingAddressLine }},
        {{ order.shippingCity }}
      </p>

      <ul class="space-y-2">
        <li
          v-for="item in order.items"
          :key="item.sku"
          class="flex justify-between gap-3 text-sm"
        >
          <span>{{ item.productName }} x{{ item.quantity }}</span>
          <span>{{ formatCop(item.subtotalCents) }}</span>
        </li>
      </ul>

      <strong class="block text-slate-900">
        Total: {{ formatCop(order.totalCents) }}
      </strong>

      <p v-if="order.delivery" class="text-sm text-slate-600">
        Entrega: {{ order.delivery.status ?? "PREPARING" }}
      </p>
    </div>
  </section>
</template>
