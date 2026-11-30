<script setup lang="ts">
import { onMounted, ref } from "vue";
import EmptyState from "@/shared/components/EmptyState.vue";
import ErrorBanner from "@/shared/components/ErrorBanner.vue";
import LoadingOverlay from "@/shared/components/LoadingOverlay.vue";
import OrderStatusBadge from "@/shared/components/OrderStatusBadge.vue";
import {
  listUserOrders,
  toOrderErrorMessage,
  type UserOrderSummary,
} from "@/modules/orders/orders.service";

const orders = ref<UserOrderSummary[]>([]);
const loading = ref(true);
const errorMessage = ref("");

async function load(): Promise<void> {
  loading.value = true;
  errorMessage.value = "";

  try {
    orders.value = await listUserOrders();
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
    <LoadingOverlay :visible="loading" label="Cargando historial..." />

    <ErrorBanner
      v-if="errorMessage"
      :message="errorMessage"
      @dismiss="errorMessage = ''"
    />

    <EmptyState
      v-if="!loading && orders.length === 0"
      title="Sin compras"
      description="Todavía no tienes compras registradas."
    />

    <ul v-else class="space-y-3">
      <li
        v-for="order in orders"
        :key="order.id"
        class="rounded-lg border border-slate-200 bg-white p-4"
      >
        <div class="flex items-center justify-between gap-3">
          <div>
            <p class="font-semibold text-slate-900">{{ order.code }}</p>
            <p class="text-sm text-slate-500">{{ order.itemCount }} ítems</p>
          </div>
          <OrderStatusBadge :status="order.status" />
        </div>
      </li>
    </ul>
  </section>
</template>
