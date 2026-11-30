<script setup lang="ts">
import { onMounted, ref } from "vue";
import { useRouter } from "vue-router";
import ErrorBanner from "@/shared/components/ErrorBanner.vue";
import LoadingOverlay from "@/shared/components/LoadingOverlay.vue";
import { http } from "@/shared/api/http-client";
import { ApiError } from "@/shared/api/http-client";
import {
  createCheckoutQuote,
  createOrder,
  toCheckoutErrorMessage,
  type CheckoutQuote,
  type CreateOrderInput,
} from "@/modules/checkout/checkout.service";
import {
  openPaymentProviderWidget,
  type PaymentProviderWidgetParameters,
} from "@/modules/checkout/payment-provider-widget.service";
import { formatCop } from "@/modules/catalog/catalog.service";

const router = useRouter();

const formData = ref<CreateOrderInput>({
  customerFullName: "",
  customerEmail: "",
  customerPhone: "",
  shippingAddressLine: "",
  shippingCity: "",
  shippingRegion: "",
  shippingNotes: "",
  confirmPrice: false,
});

const quote = ref<CheckoutQuote | null>(null);
const loadingQuote = ref(true);
const creatingOrder = ref(false);
const errorMessage = ref("");
const orderId = ref<string | null>(null);
const attemptNumber = ref(1);
const widgetParameters = ref<PaymentProviderWidgetParameters | null>(null);
const widgetMessage = ref("");
const retrying = ref(false);
const canRetry = ref(true);

async function loadQuote(): Promise<void> {
  loadingQuote.value = true;
  errorMessage.value = "";

  try {
    quote.value = await createCheckoutQuote();
  } catch (error) {
    quote.value = null;
    errorMessage.value = toCheckoutErrorMessage(error);
  } finally {
    loadingQuote.value = false;
  }
}

async function refreshQuote(): Promise<void> {
  await loadQuote();
  formData.value.confirmPrice = false;
}

async function submit(): Promise<void> {
  if (!quote.value) {
    errorMessage.value = "No hay cotización disponible.";
    return;
  }

  if (quote.value.blockedSkus.length > 0) {
    errorMessage.value = `Productos sin stock suficiente: ${quote.value.blockedSkus.join(", ")}.`;
    return;
  }

  if (quote.value.priceChanged && !formData.value.confirmPrice) {
    errorMessage.value = "Confirma el nuevo precio antes de continuar.";
    return;
  }

  creatingOrder.value = true;
  errorMessage.value = "";

  try {
    const result = await createOrder({
      ...formData.value,
      shippingNotes: formData.value.shippingNotes || undefined,
      confirmPrice: formData.value.confirmPrice,
    });

    orderId.value = result.order.id;
    attemptNumber.value = result.paymentAttempt.attemptNumber;
    widgetParameters.value =
      (result.paymentAttempt.widgetParameters as
        PaymentProviderWidgetParameters | undefined) ?? null;

    if (widgetParameters.value) {
      await openPaymentProviderWidget(widgetParameters.value, {
        onResult: (transaction) => {
          widgetMessage.value = `Pago ${transaction.status ?? "registrado"}.`;
          void router.push({
            name: "order-result",
            query: {
              id: result.order.id,
              token: result.guestOrderToken ?? undefined,
              paymentProviderTransactionId: transaction.id,
            },
          });
        },
        onClose: async () => {
          if (!orderId.value) {
            return;
          }

          try {
            const closeResult = await http.post<{ cancelledOrder?: boolean }>(
              `/orders/${orderId.value}/attempts/${attemptNumber.value}/close`,
              {},
            );
            canRetry.value =
              !closeResult.data.cancelledOrder && attemptNumber.value < 3;
            widgetMessage.value = closeResult.data.cancelledOrder
              ? "El intento fue cerrado y la compra fue cancelada."
              : "Widget cerrado. Puedes generar un nuevo intento de inmediato.";
          } catch (error) {
            widgetMessage.value = toCheckoutErrorMessage(error);
          }
        },
      });
    } else {
      await router.push({
        name: "order-result",
        query: {
          id: result.order.id,
          token: result.guestOrderToken ?? undefined,
        },
      });
    }
  } catch (error) {
    errorMessage.value = toCheckoutErrorMessage(error);
  } finally {
    creatingOrder.value = false;
  }
}

async function retryPayment(): Promise<void> {
  if (!orderId.value) {
    return;
  }

  retrying.value = true;
  errorMessage.value = "";

  try {
    const response = await http.post<{
      attemptNumber: number;
      widgetParameters?: PaymentProviderWidgetParameters;
    }>(`/orders/${orderId.value}/attempts`, {});

    attemptNumber.value = response.data.attemptNumber;
    widgetParameters.value = response.data.widgetParameters ?? null;

    if (widgetParameters.value) {
      await openPaymentProviderWidget(widgetParameters.value, {
        onResult: (transaction) => {
          widgetMessage.value = `Pago ${transaction.status ?? "registrado"}.`;
          void router.push({
            name: "order-result",
            query: {
              id: orderId.value ?? undefined,
              paymentProviderTransactionId: transaction.id,
            },
          });
        },
        onClose: async () => {
          if (!orderId.value) {
            return;
          }

          try {
            const closeResult = await http.post<{ cancelledOrder?: boolean }>(
              `/orders/${orderId.value}/attempts/${attemptNumber.value}/close`,
              {},
            );
            canRetry.value =
              !closeResult.data.cancelledOrder && attemptNumber.value < 3;
            widgetMessage.value = closeResult.data.cancelledOrder
              ? "El intento fue cerrado y la compra fue cancelada."
              : "Widget cerrado. Puedes generar un nuevo intento de inmediato.";
          } catch (error) {
            widgetMessage.value = toCheckoutErrorMessage(error);
          }
        },
      });
    }
  } catch (error) {
    if (error instanceof ApiError && error.code === "PRODUCT_UNAVAILABLE") {
      const items = Array.isArray(error.details.items)
        ? error.details.items
        : [];
      const skus = items
        .map((item) =>
          typeof item === "object" && item && "sku" in item
            ? String(item.sku)
            : "",
        )
        .filter(Boolean);
      errorMessage.value = skus.length
        ? `Productos sin stock suficiente: ${skus.join(", ")}.`
        : toCheckoutErrorMessage(error);
      canRetry.value = false;
    } else {
      errorMessage.value = toCheckoutErrorMessage(error);
    }
  } finally {
    retrying.value = false;
  }
}

onMounted(loadQuote);
</script>

<template>
  <section class="grid gap-6 lg:grid-cols-[1fr_360px]">
    <LoadingOverlay
      :visible="loadingQuote || creatingOrder"
      label="Procesando checkout..."
    />

    <div class="space-y-4">
      <ErrorBanner
        v-if="errorMessage"
        :message="errorMessage"
        @dismiss="errorMessage = ''"
      />

      <form
        class="space-y-4 rounded-lg border border-slate-200 bg-white p-6"
        @submit.prevent="submit"
      >
        <h1 class="text-2xl font-bold text-slate-900">Checkout</h1>

        <label class="block space-y-1">
          <span class="text-sm font-medium text-slate-700"
            >Nombre completo</span
          >
          <input
            v-model="formData.customerFullName"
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
            v-model="formData.customerEmail"
            type="email"
            required
            class="w-full rounded border border-slate-300 px-3 py-2"
          />
        </label>

        <label class="block space-y-1">
          <span class="text-sm font-medium text-slate-700">Teléfono</span>
          <input
            v-model="formData.customerPhone"
            type="tel"
            required
            minlength="7"
            class="w-full rounded border border-slate-300 px-3 py-2"
          />
        </label>

        <label class="block space-y-1">
          <span class="text-sm font-medium text-slate-700"
            >Dirección de despacho</span
          >
          <input
            v-model="formData.shippingAddressLine"
            type="text"
            required
            minlength="5"
            class="w-full rounded border border-slate-300 px-3 py-2"
          />
        </label>

        <div class="grid gap-4 sm:grid-cols-2">
          <label class="block space-y-1">
            <span class="text-sm font-medium text-slate-700">Ciudad</span>
            <input
              v-model="formData.shippingCity"
              type="text"
              required
              minlength="2"
              class="w-full rounded border border-slate-300 px-3 py-2"
            />
          </label>

          <label class="block space-y-1">
            <span class="text-sm font-medium text-slate-700">Región</span>
            <input
              v-model="formData.shippingRegion"
              type="text"
              required
              minlength="2"
              class="w-full rounded border border-slate-300 px-3 py-2"
            />
          </label>
        </div>

        <label class="block space-y-1">
          <span class="text-sm font-medium text-slate-700"
            >Notas de entrega</span
          >
          <textarea
            v-model="formData.shippingNotes"
            rows="3"
            class="w-full rounded border border-slate-300 px-3 py-2"
          />
        </label>

        <label
          v-if="quote?.priceChanged"
          class="flex items-center gap-2 text-sm text-amber-700"
        >
          <input v-model="formData.confirmPrice" type="checkbox" />
          Confirmo el nuevo total de
          {{ quote ? formatCop(quote.totalCents) : "" }}
        </label>

        <button
          type="submit"
          class="w-full rounded bg-slate-900 px-4 py-2 text-white disabled:cursor-not-allowed disabled:bg-slate-300"
          :disabled="
            creatingOrder ||
            !quote?.canCheckout ||
            (quote?.priceChanged && !formData.confirmPrice)
          "
        >
          Crear compra
        </button>

        <button
          v-if="orderId && canRetry"
          type="button"
          class="w-full rounded border border-slate-300 px-4 py-2"
          :disabled="retrying"
          @click="retryPayment"
        >
          {{ retrying ? "Generando intento..." : "Reintentar pago" }}
        </button>

        <p v-if="widgetMessage" class="text-sm text-slate-600">
          {{ widgetMessage }}
        </p>
      </form>
    </div>

    <aside class="space-y-4 rounded-lg border border-slate-200 bg-white p-6">
      <h2 class="text-lg font-semibold text-slate-900">Resumen</h2>

      <div v-if="quote" class="space-y-3">
        <div
          v-for="item in quote.items"
          :key="item.productId"
          class="flex justify-between gap-3 text-sm"
        >
          <span>{{ item.name }} x{{ item.quantity }}</span>
          <span>{{ formatCop(item.subtotalCents) }}</span>
        </div>

        <div class="border-t border-slate-200 pt-3">
          <div class="flex justify-between font-medium">
            <span>Subtotal</span>
            <span>{{ formatCop(quote.subtotalCents) }}</span>
          </div>
          <div class="flex justify-between text-lg font-bold">
            <span>Total</span>
            <span>{{ formatCop(quote.totalCents) }}</span>
          </div>
        </div>

        <p v-if="quote.blockedSkus.length" class="text-sm text-red-600">
          Productos sin stock suficiente: {{ quote.blockedSkus.join(", ") }}
        </p>

        <button
          type="button"
          class="w-full rounded border border-slate-300 px-4 py-2"
          @click="refreshQuote"
        >
          Recalcular
        </button>
      </div>

      <p v-else class="text-sm text-slate-500">No hay cotización disponible.</p>
    </aside>
  </section>
</template>
