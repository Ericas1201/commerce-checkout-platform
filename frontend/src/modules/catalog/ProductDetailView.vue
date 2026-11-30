<script setup lang="ts">
import { computed, onMounted, ref, watch } from "vue";
import { useRoute } from "vue-router";
import EmptyState from "@/shared/components/EmptyState.vue";
import ErrorBanner from "@/shared/components/ErrorBanner.vue";
import LoadingOverlay from "@/shared/components/LoadingOverlay.vue";
import ProductImageFallback from "@/shared/components/ProductImageFallback.vue";
import Image from "primevue/image";
import {
  formatCop,
  getProductDetail,
  type ProductDetail,
} from "@/modules/catalog/catalog.service";
import { addCartItem, toCartErrorMessage } from "@/modules/cart/cart.service";
import { ApiError } from "@/shared/api/http-client";

const route = useRoute();
const sku = computed(() => String(route.params.sku ?? ""));

const product = ref<ProductDetail | null>(null);
const quantity = ref(1);
const loading = ref(true);
const errorMessage = ref("");
const addingToCart = ref(false);
const cartError = ref("");
const cartMessage = ref("");

async function loadProduct(): Promise<void> {
  if (!sku.value) {
    return;
  }

  loading.value = true;
  errorMessage.value = "";

  try {
    product.value = await getProductDetail(sku.value);
    quantity.value = 1;
  } catch (error) {
    product.value = null;
    errorMessage.value =
      error instanceof ApiError && error.status === 404
        ? "El producto no existe."
        : error instanceof ApiError
          ? error.message
          : "No se pudo cargar el producto.";
  } finally {
    loading.value = false;
  }
}

const maxQuantity = computed(() => product.value?.availableUnits ?? 0);
const canAddToCart = computed(
  () =>
    Boolean(product.value?.isAvailable) &&
    quantity.value >= 1 &&
    quantity.value <= maxQuantity.value,
);

function clampQuantity(): void {
  if (!product.value) {
    return;
  }

  if (quantity.value < 1) {
    quantity.value = 1;
  }

  if (quantity.value > maxQuantity.value && maxQuantity.value > 0) {
    quantity.value = maxQuantity.value;
  }
}

async function addToCart(): Promise<void> {
  if (!product.value || !canAddToCart.value || addingToCart.value) {
    return;
  }

  addingToCart.value = true;
  cartError.value = "";
  cartMessage.value = "";

  try {
    await addCartItem({
      sku: product.value.sku,
      quantity: quantity.value,
    });
    cartMessage.value = "Producto agregado al carrito.";
  } catch (error) {
    cartError.value = toCartErrorMessage(error);
  } finally {
    addingToCart.value = false;
  }
}

watch(quantity, clampQuantity);
watch(sku, loadProduct);
onMounted(loadProduct);
</script>

<template>
  <section class="space-y-6">
    <LoadingOverlay :visible="loading" label="Cargando producto..." />

    <ErrorBanner
      v-if="errorMessage"
      :message="errorMessage"
      @dismiss="errorMessage = ''"
    />

    <EmptyState
      v-if="!loading && !product && !errorMessage"
      title="Producto no disponible"
      description="No fue posible encontrar la información solicitada."
    />

    <article v-if="product" class="grid gap-6 lg:grid-cols-2">
      <div class="space-y-3">
        <Image
          v-if="product.mainImageUrl"
          :src="product.mainImageUrl"
          :alt="product.name"
          preview
          class="w-full rounded-lg object-cover"
        />
        <ProductImageFallback
          v-else
          :src="null"
          :alt="product.name"
          class="aspect-[4/3] w-full rounded-lg object-cover"
        />
        <div class="grid grid-cols-5 gap-2">
          <Image
            v-for="image in product.images"
            :key="image.id"
            :src="image.url"
            :alt="product.name"
            preview
            class="aspect-square w-full rounded object-cover"
          />
        </div>
      </div>

      <div class="space-y-4">
        <p class="text-xs font-medium uppercase tracking-wide text-slate-500">
          {{ product.sku }}
        </p>
        <h1 class="text-3xl font-bold text-slate-900">
          {{ product.name }}
        </h1>
        <p class="text-slate-600">{{ product.description }}</p>
        <strong class="block text-2xl text-slate-900">
          {{ formatCop(product.priceCents) }}
        </strong>

        <p
          class="text-sm font-medium"
          :class="product.isAvailable ? 'text-emerald-700' : 'text-slate-500'"
        >
          {{
            product.isAvailable
              ? `${product.availableUnits} disponibles`
              : "Agotado"
          }}
        </p>

        <div class="flex items-center gap-3">
          <label for="quantity" class="text-sm font-medium text-slate-700">
            Cantidad
          </label>
          <input
            id="quantity"
            v-model.number="quantity"
            type="number"
            min="1"
            :max="maxQuantity"
            :disabled="!product.isAvailable"
            class="w-24 rounded border border-slate-300 px-3 py-2"
          />
        </div>

        <button
          type="button"
          class="cursor-pointer rounded bg-slate-900 px-4 py-2 text-white disabled:cursor-not-allowed disabled:bg-slate-300"
          :disabled="!canAddToCart || addingToCart"
          @click="addToCart"
        >
          {{ addingToCart ? "Agregando..." : "Agregar al carrito" }}
        </button>

        <ErrorBanner
          v-if="cartError"
          :message="cartError"
          @dismiss="cartError = ''"
        />
        <p
          v-if="cartMessage"
          class="rounded-lg bg-emerald-50 px-4 py-3 text-sm text-emerald-700"
        >
          {{ cartMessage }}
        </p>
      </div>
    </article>
  </section>
</template>
