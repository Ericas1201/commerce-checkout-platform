<script setup lang="ts">
import { onMounted, ref } from "vue";
import { useRouter } from "vue-router";
import ErrorBanner from "@/shared/components/ErrorBanner.vue";
import LoadingOverlay from "@/shared/components/LoadingOverlay.vue";
import {
  createCheckoutQuote,
  createOrder,
  createCardPayment,
  getPaymentClientConfig,
  toCheckoutErrorMessage,
  type CheckoutQuote,
  type CreateOrderInput,
  type PaymentClientConfig,
} from "@/modules/checkout/checkout.service";
import { encryptCardToJwe } from "@/modules/checkout/wompi-card-encryption.service";
import CardPaymentModal, {
  type CardFormValue,
} from "@/modules/checkout/CardPaymentModal.vue";
import PaymentSummaryModal from "@/modules/checkout/PaymentSummaryModal.vue";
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
const guestOrderToken = ref<string | null>(null);
const paymentConfig = ref<PaymentClientConfig | null>(null);
const cardModalVisible = ref(false);
const summaryModalVisible = ref(false);
const pendingCard = ref<CardFormValue | null>(null);
const paying = ref(false);
const statusMessage = ref("");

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

function canStartCheckout(): boolean {
  if (!quote.value) {
    errorMessage.value = "No hay cotización disponible.";
    return false;
  }
  if (quote.value.blockedSkus.length > 0) {
    errorMessage.value = `Productos sin stock suficiente: ${quote.value.blockedSkus.join(", ")}.`;
    return false;
  }
  if (quote.value.priceChanged && !formData.value.confirmPrice) {
    errorMessage.value = "Confirma el nuevo precio antes de continuar.";
    return false;
  }
  return true;
}

async function ensureOrder(): Promise<boolean> {
  if (orderId.value) return true;
  creatingOrder.value = true;
  errorMessage.value = "";
  try {
    const result = await createOrder({
      ...formData.value,
      shippingNotes: formData.value.shippingNotes || undefined,
      confirmPrice: formData.value.confirmPrice,
    });
    orderId.value = result.order.id;
    guestOrderToken.value = result.guestOrderToken;
    quote.value = result.quote;
    return true;
  } catch (error) {
    errorMessage.value = toCheckoutErrorMessage(error);
    return false;
  } finally {
    creatingOrder.value = false;
  }
}

async function openCardPayment(): Promise<void> {
  if (!canStartCheckout()) return;
  creatingOrder.value = true;
  errorMessage.value = "";
  try {
    if (!paymentConfig.value) {
      paymentConfig.value = await getPaymentClientConfig();
    }
    const ok = await ensureOrder();
    if (!ok) return;
    cardModalVisible.value = true;
  } catch (error) {
    errorMessage.value = toCheckoutErrorMessage(error);
  } finally {
    creatingOrder.value = false;
  }
}

function onCardSubmit(card: CardFormValue): void {
  pendingCard.value = card;
  cardModalVisible.value = false;
  summaryModalVisible.value = true;
}

async function pay(): Promise<void> {
  if (!orderId.value || !pendingCard.value || !paymentConfig.value) return;
  paying.value = true;
  errorMessage.value = "";
  statusMessage.value = "Cifrando datos de tarjeta...";
  try {
    const encryptedCardPayload = await encryptCardToJwe(
      paymentConfig.value.tokenizationPublicKey,
      {
        number: pendingCard.value.number,
        cvc: pendingCard.value.cvc,
        expMonth: pendingCard.value.expMonth,
        expYear: pendingCard.value.expYear,
        cardHolder: pendingCard.value.cardHolder,
      },
    );
    statusMessage.value = "Procesando pago...";
    const result = await createCardPayment({
      orderId: orderId.value,
      encryptedCardPayload,
      acceptanceToken: paymentConfig.value.acceptance.acceptanceToken,
      acceptPersonalAuth: paymentConfig.value.acceptance.acceptPersonalAuth,
      installments: pendingCard.value.installments,
    });
    pendingCard.value = null;
    summaryModalVisible.value = false;
    await router.push({
      name: "order-result",
      query: {
        id: orderId.value,
        token: guestOrderToken.value ?? undefined,
        transactionId: result.transactionId,
        attemptNumber: result.attemptNumber,
      },
    });
  } catch (error) {
    errorMessage.value = toCheckoutErrorMessage(error);
    statusMessage.value = "";
  } finally {
    paying.value = false;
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
    <LoadingOverlay
      :visible="paying"
      :label="statusMessage || 'Procesando pago de forma segura...'"
    />

    <div class="space-y-4">
      <ErrorBanner
        v-if="errorMessage"
        :message="errorMessage"
        @dismiss="errorMessage = ''"
      />

      <form
        class="space-y-4 rounded-lg border border-slate-200 bg-white p-6"
        @submit.prevent="openCardPayment"
      >
        <h1 class="text-2xl font-bold text-slate-900">Checkout</h1>

        <label class="block space-y-1"
          ><span class="text-sm font-medium text-slate-700"
            >Nombre completo</span
          ><input
            v-model="formData.customerFullName"
            type="text"
            required
            minlength="2"
            class="w-full rounded border border-slate-300 px-3 py-2"
        /></label>
        <label class="block space-y-1"
          ><span class="text-sm font-medium text-slate-700"
            >Correo electrónico</span
          ><input
            v-model="formData.customerEmail"
            type="email"
            required
            class="w-full rounded border border-slate-300 px-3 py-2"
        /></label>
        <label class="block space-y-1"
          ><span class="text-sm font-medium text-slate-700">Teléfono</span
          ><input
            v-model="formData.customerPhone"
            type="tel"
            required
            minlength="7"
            class="w-full rounded border border-slate-300 px-3 py-2"
        /></label>
        <label class="block space-y-1"
          ><span class="text-sm font-medium text-slate-700"
            >Dirección de despacho</span
          ><input
            v-model="formData.shippingAddressLine"
            type="text"
            required
            minlength="5"
            class="w-full rounded border border-slate-300 px-3 py-2"
        /></label>

        <div class="grid gap-4 sm:grid-cols-2">
          <label class="block space-y-1"
            ><span class="text-sm font-medium text-slate-700">Ciudad</span
            ><input
              v-model="formData.shippingCity"
              type="text"
              required
              minlength="2"
              class="w-full rounded border border-slate-300 px-3 py-2"
          /></label>
          <label class="block space-y-1"
            ><span class="text-sm font-medium text-slate-700">Región</span
            ><input
              v-model="formData.shippingRegion"
              type="text"
              required
              minlength="2"
              class="w-full rounded border border-slate-300 px-3 py-2"
          /></label>
        </div>

        <label class="block space-y-1"
          ><span class="text-sm font-medium text-slate-700"
            >Notas de entrega</span
          ><textarea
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
          Pagar con tarjeta de crédito
        </button>

        <p v-if="statusMessage" class="text-sm text-slate-600">
          {{ statusMessage }}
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
        <div class="border-t border-slate-200 pt-3 space-y-1">
          <div class="flex justify-between">
            <span>Subtotal</span
            ><span>{{ formatCop(quote.subtotalCents) }}</span>
          </div>
          <div class="flex justify-between">
            <span>Tarifa base</span
            ><span>{{ formatCop(quote.baseFeeCents) }}</span>
          </div>
          <div class="flex justify-between">
            <span>Envío</span
            ><span>{{ formatCop(quote.shippingFeeCents) }}</span>
          </div>
          <div class="flex justify-between text-lg font-bold">
            <span>Total</span><span>{{ formatCop(quote.totalCents) }}</span>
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

    <CardPaymentModal
      v-if="paymentConfig"
      v-model:visible="cardModalVisible"
      :loading="paying"
      :acceptance-permalink="paymentConfig.acceptance.acceptanceTokenPermalink"
      :personal-data-permalink="
        paymentConfig.acceptance.personalDataAuthPermalink
      "
      @submit="onCardSubmit"
    />
    <PaymentSummaryModal
      v-model:visible="summaryModalVisible"
      :loading="paying"
      :quote="quote"
      @pay="pay"
    />
  </section>
</template>
