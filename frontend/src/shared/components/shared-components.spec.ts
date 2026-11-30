import { mount } from "@vue/test-utils";
import EmptyState from "./EmptyState.vue";
import ErrorBanner from "./ErrorBanner.vue";
import LoadingOverlay from "./LoadingOverlay.vue";
import OrderStatusBadge from "./OrderStatusBadge.vue";
import ProductImageFallback from "./ProductImageFallback.vue";

describe("shared components", () => {
  it("ProductImageFallback usa la imagen predeterminada si falla la carga", async () => {
    const wrapper = mount(ProductImageFallback, {
      props: { src: "https://example.com/missing.jpg", alt: "Producto" },
    });

    const image = wrapper.get("img");
    expect(image.attributes("src")).toContain("missing.jpg");

    await image.trigger("error");
    await wrapper.vm.$nextTick();

    expect(image.attributes("src")).toContain("default-product.svg");
  });

  it("EmptyState muestra título, descripción y slot", () => {
    const wrapper = mount(EmptyState, {
      props: { title: "Sin datos", description: "No hay elementos" },
      slots: { default: "<button>Acción</button>" },
    });

    expect(wrapper.text()).toContain("Sin datos");
    expect(wrapper.text()).toContain("No hay elementos");
    expect(wrapper.find("button").text()).toBe("Acción");
  });

  it("ErrorBanner emite dismiss al cerrar", async () => {
    const wrapper = mount(ErrorBanner, {
      props: { message: "Error de prueba" },
    });

    await wrapper.get("button").trigger("click");

    expect(wrapper.emitted("dismiss")).toHaveLength(1);
  });

  it("LoadingOverlay solo renderiza cuando visible es true", () => {
    const hidden = mount(LoadingOverlay, { props: { visible: false } });
    const visible = mount(LoadingOverlay, {
      props: { visible: true, label: "Cargando" },
    });

    expect(hidden.find('[role="status"]').exists()).toBe(false);
    expect(visible.text()).toContain("Cargando");
  });

  it("OrderStatusBadge traduce estados conocidos", () => {
    const wrapper = mount(OrderStatusBadge, { props: { status: "ACCEPTED" } });

    expect(wrapper.text()).toBe("Pago aprobado");
  });
});
