<script setup lang="ts">
import { onMounted, ref } from "vue";
import { RouterLink } from "vue-router";
import EmptyState from "@/shared/components/EmptyState.vue";
import ErrorBanner from "@/shared/components/ErrorBanner.vue";
import LoadingOverlay from "@/shared/components/LoadingOverlay.vue";
import ProductImageFallback from "@/shared/components/ProductImageFallback.vue";
import {
  formatCop,
  listCatalogProducts,
  type CatalogProduct,
} from "@/modules/catalog/catalog.service";
import { ApiError } from "@/shared/api/http-client";

const products = ref<CatalogProduct[]>([]);
const loading = ref(true);
const errorMessage = ref("");

async function loadProducts(): Promise<void> {
  loading.value = true;
  errorMessage.value = "";

  try {
    products.value = await listCatalogProducts();
  } catch (error) {
    errorMessage.value =
      error instanceof ApiError
        ? error.message
        : "No se pudo cargar el catálogo.";
  } finally {
    loading.value = false;
  }
}

onMounted(loadProducts);
</script>

<template>
  <section class="space-y-6">
    <LoadingOverlay :visible="loading" label="Cargando catálogo..." />

    <ErrorBanner
      v-if="errorMessage"
      :message="errorMessage"
      @dismiss="errorMessage = ''"
    />

    <EmptyState
      v-if="!loading && products.length === 0 && !errorMessage"
      title="Catálogo vacío"
      description="No hay productos disponibles en este momento."
    />

    <div v-else class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      <article
        v-for="product in products"
        :key="product.id"
        class="overflow-hidden rounded-lg border border-slate-200 bg-white"
      >
        <RouterLink
          :to="{ name: 'product-detail', params: { sku: product.sku } }"
          class="block"
        >
          <ProductImageFallback
            :src="product.mainImageUrl"
            :alt="product.name"
            class="h-48 w-full object-cover"
          />
        </RouterLink>
        <div class="space-y-2 p-4">
          <p class="text-xs font-medium uppercase tracking-wide text-slate-500">
            {{ product.sku }}
          </p>
          <h2 class="text-lg font-semibold text-slate-900">
            <RouterLink
              :to="{ name: 'product-detail', params: { sku: product.sku } }"
            >
              {{ product.name }}
            </RouterLink>
          </h2>
          <p class="line-clamp-2 text-sm text-slate-600">
            {{ product.description }}
          </p>
          <div class="flex items-center justify-between">
            <strong class="text-slate-900">{{
              formatCop(product.priceCents)
            }}</strong>
            <span
              class="rounded-full px-2 py-1 text-xs font-medium"
              :class="
                product.isAvailable
                  ? 'bg-emerald-50 text-emerald-700'
                  : 'bg-slate-100 text-slate-500'
              "
            >
              {{
                product.isAvailable
                  ? `${product.availableUnits} disponibles`
                  : "Agotado"
              }}
            </span>
          </div>
        </div>
      </article>
    </div>
  </section>
</template>
