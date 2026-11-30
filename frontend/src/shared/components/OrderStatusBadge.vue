<script setup lang="ts">
defineProps<{
  status: string;
}>();

const labels: Record<string, string> = {
  PENDING_PAYMENT: "Pendiente",
  ACCEPTED: "Aceptado",
  ABANDONED: "Abandonado",
  CANCELLED: "Cancelado",
  PREPARING: "Preparando",
  SHIPPED: "Enviado",
  DELIVERED: "Entregado",
  PENDING: "Pendiente",
  APPROVED: "Aprobado",
  REJECTED: "Rechazado",
};
</script>

<template>
  <span
    class="inline-flex rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-700"
  >
    {{ labels[status] ?? status }}
  </span>
</template>
