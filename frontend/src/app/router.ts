import {
  createRouter,
  createWebHistory,
  type RouteRecordRaw,
} from "vue-router";
import { store } from "@/store";

const routes: RouteRecordRaw[] = [
  {
    path: "/",
    name: "catalog",
    component: () => import("@/modules/catalog/CatalogListView.vue"),
  },
  {
    path: "/products/:sku",
    name: "product-detail",
    component: () => import("@/modules/catalog/ProductDetailView.vue"),
    props: true,
  },
  {
    path: "/cart",
    name: "cart",
    component: () => import("@/modules/cart/CartView.vue"),
  },
  {
    path: "/checkout",
    name: "checkout",
    component: () => import("@/modules/checkout/CheckoutView.vue"),
  },
  {
    path: "/checkout/result",
    name: "order-result",
    component: () => import("@/modules/orders/OrderResultView.vue"),
  },
  {
    path: "/login",
    name: "login",
    component: () => import("@/modules/identity/LoginView.vue"),
  },
  {
    path: "/register",
    name: "register",
    component: () => import("@/modules/identity/RegisterView.vue"),
  },
  {
    path: "/profile",
    name: "profile",
    component: () => import("@/modules/identity/ProfileView.vue"),
    meta: { requiresUser: true },
  },
  {
    path: "/orders",
    name: "order-history",
    component: () => import("@/modules/orders/OrderHistoryView.vue"),
    meta: { requiresUser: true },
  },
  {
    path: "/orders/:orderId",
    name: "order-detail",
    component: () => import("@/modules/orders/OrderDetailView.vue"),
    meta: { requiresUser: true },
    props: true,
  },
  {
    path: "/guest-orders/:token",
    name: "guest-order",
    component: () => import("@/modules/orders/GuestOrderLookupView.vue"),
    props: true,
  },
];

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes,
});

router.beforeEach((to) => {
  const session = store.state.session as {
    token: string | null;
    type: "USER" | "GUEST" | null;
  };

  if (to.meta.requiresUser && session.type !== "USER") {
    return {
      name: "login",
      query: { redirect: to.fullPath },
    };
  }

  return true;
});

export default router;
