<script setup lang="ts">
const props = defineProps<{
  status: string;
}>();

const labels: Record<string, string> = {
  PENDING_PAYMENT: "Pago pendiente",
  ACCEPTED: "Pago aprobado",
  ABANDONED: "Abandonada",
  CANCELLED: "Cancelada",
  PREPARING: "Preparando",
  SHIPPED: "Enviado",
  DELIVERED: "Entregado",
  PENDING: "Pago pendiente",
  APPROVED: "Pago aprobado",
  REJECTED: "Pago rechazado",
};

const styles: Record<string, string> = {
  PENDING_PAYMENT: "bg-amber-100 text-amber-800",
  PENDING: "bg-amber-100 text-amber-800",
  ACCEPTED: "bg-emerald-100 text-emerald-800",
  APPROVED: "bg-emerald-100 text-emerald-800",
  DELIVERED: "bg-emerald-100 text-emerald-800",
  REJECTED: "bg-red-100 text-red-800",
  CANCELLED: "bg-red-100 text-red-800",
};
</script>

<template>
  <span
    class="inline-flex shrink-0 rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-700"
    :class="styles[props.status]"
  >
    {{ labels[props.status] ?? props.status }}
  </span>
</template>
