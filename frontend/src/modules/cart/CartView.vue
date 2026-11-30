<script setup lang="ts">
import { onMounted, ref, computed } from "vue";
import { useRouter } from "vue-router";
import EmptyState from "@/shared/components/EmptyState.vue";
import ErrorBanner from "@/shared/components/ErrorBanner.vue";
import LoadingOverlay from "@/shared/components/LoadingOverlay.vue";
import ProductImageFallback from "@/shared/components/ProductImageFallback.vue";
import { getProductDetail } from "@/modules/catalog/catalog.service";
import { formatCop } from "@/modules/catalog/catalog.service";
import {
  getCart,
  removeCartItem,
  toCartErrorMessage,
  updateCartItemQuantity,
  type CartItem,
  type CartSummary,
} from "@/modules/cart/cart.service";

const cart = ref<CartSummary | null>(null);
const loading = ref(true);
const errorMessage = ref("");
const updatingProductId = ref<string | null>(null);
const productImageMap = ref<Record<string, string | null>>({});
const hasCartItems = computed(() => !!cart.value?.items?.length);
const router = useRouter();

async function loadCart(): Promise<void> {
  loading.value = true;
  errorMessage.value = "";

  try {
    cart.value = await getCart();
    if (cart.value?.items.length) {
      const productIds = [
        ...new Set(cart.value.items.map((item) => item.productId)),
      ];
      const details = await Promise.all(
        productIds.map((sku) => getProductDetail(sku)),
      );
      details.forEach((detail, idx) => {
        productImageMap.value[productIds[idx]] = detail.mainImageUrl ?? null;
      });
    }
  } catch (error) {
    errorMessage.value = "No se pudo cargar el carrito.";
  } finally {
    loading.value = false;
  }
}

async function updateQuantity(item: CartItem, quantity: number): Promise<void> {
  if (!Number.isInteger(quantity) || quantity < 1) {
    return;
  }

  const safeQuantity = Math.min(quantity, Math.max(item.availableUnits, 1));
  updatingProductId.value = item.productId;
  errorMessage.value = "";

  try {
    cart.value = await updateCartItemQuantity(item.productId, safeQuantity);
    if (cart.value?.items) {
      const idx = cart.value.items.findIndex(
        (i) => i.productId === item.productId,
      );
      if (idx !== -1) {
        const sku = cart.value.items[idx].productId;
        const detail = await getProductDetail(sku);
        productImageMap.value[sku] = detail.mainImageUrl ?? null;
      }
    }
  } catch (error) {
    errorMessage.value = toCartErrorMessage(error);
  } finally {
    updatingProductId.value = null;
  }
}

async function remove(item: CartItem): Promise<void> {
  updatingProductId.value = item.productId;
  errorMessage.value = "";

  try {
    cart.value = await removeCartItem(item.productId);
    productImageMap.value[item.productId] = null;
  } catch (error) {
    errorMessage.value = toCartErrorMessage(error);
  } finally {
    updatingProductId.value = null;
  }
}

async function goToCheckout(): Promise<void> {
  if (!cart.value || cart.value?.items?.length === 0) return;
  router.push("/checkout");
}

onMounted(loadCart);
</script>

<template>
  <section class="space-y-6">
    <LoadingOverlay :visible="loading" label="Cargando carrito..." />

    <ErrorBanner
      v-if="errorMessage"
      :message="errorMessage"
      @dismiss="errorMessage = ''"
    />

    <EmptyState
      v-if="!loading && !hasCartItems"
      title="Carrito vacío"
      description="Agrega productos desde el catálogo para continuar."
    />

    <div v-if="hasCartItems" class="mt-3">
      <button
        class="rounded border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 cursor-pointer hover:bg-slate-50"
        @click="goToCheckout"
      >
        Ir a checkout
      </button>
    </div>

    <div v-else-if="cart" class="space-y-4">
      <article
        v-for="item in cart.items"
        :key="item.productId"
        class="flex gap-4 rounded-lg border border-slate-200 bg-white p-4"
      >
        <ProductImageFallback
          :src="productImageMap[item.productId] ?? null"
          :alt="item.name"
          class="h-20 w-20 rounded object-cover"
        />

        <div class="flex-1 space-y-2">
          <div class="flex items-start justify-between gap-3">
            <div>
              <p
                class="text-xs font-medium uppercase tracking-wide text-slate-500"
              >
                {{ item.sku }}
              </p>
              <h2 class="text-lg font-semibold text-slate-900">
                {{ item.name }}
              </h2>
            </div>
            <button
              type="button"
              class="text-sm font-medium text-red-600"
              :disabled="updatingProductId === item.productId"
              @click="remove(item)"
            >
              Quitar
            </button>
          </div>

          <div class="flex flex-wrap items-center gap-3 text-sm">
            <label class="flex items-center gap-2">
              <span>Cantidad</span>
              <input
                type="number"
                min="1"
                :max="item.availableUnits"
                :value="item.quantity"
                :disabled="updatingProductId === item.productId"
                class="w-20 rounded border border-slate-300 px-2 py-1"
                @change="
                  updateQuantity(
                    item,
                    Number(($event.target as HTMLInputElement).value),
                  )
                "
              />
            </label>

            <span class="text-slate-600">
              {{ formatCop(item.currentUnitPriceCents) }} c/u
            </span>

            <span v-if="item.priceChanged" class="text-amber-600">
              Precio actualizado
            </span>

            <span v-if="!item.isAvailable" class="text-red-600">
              Sin stock suficiente
            </span>
          </div>

          <strong class="block text-slate-900">
            Subtotal: {{ formatCop(item.subtotalCents) }}
          </strong>
        </div>
      </article>

      <section class="rounded-lg border border-slate-200 bg-white p-4">
        <div class="flex items-center justify-between">
          <span class="font-medium text-slate-700">Subtotal</span>
          <strong class="text-slate-900">{{
            formatCop(cart.subtotalCents)
          }}</strong>
        </div>
        <p class="mt-1 text-xs text-slate-500">
          Sin envío ni cargos base. Total: {{ formatCop(cart.totalCents) }}
        </p>
      </section>
    </div>
  </section>
</template>
