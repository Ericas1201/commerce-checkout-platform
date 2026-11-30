import { flushPromises, mount } from "@vue/test-utils";
import CartView from "./CartView.vue";
import { getCart } from "@/modules/cart/cart.service";
import { getProductDetail } from "@/modules/catalog/catalog.service";

const mockRouterPush = jest.fn();

jest.mock("vue-router", () => ({
  useRouter: () => ({ push: mockRouterPush }),
}));

jest.mock("@/modules/cart/cart.service", () => ({
  getCart: jest.fn(),
  updateCartItemQuantity: jest.fn(),
  removeCartItem: jest.fn(),
  toCartErrorMessage: jest.fn(() => "No se pudo actualizar el carrito."),
}));

jest.mock("@/modules/catalog/catalog.service", () => ({
  getProductDetail: jest.fn(),
  formatCop: jest.fn((value: number) => `$${(value / 100).toFixed(2)}`),
}));

describe("CartView", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (getCart as jest.Mock).mockResolvedValue({
      id: "cart-1",
      status: "ACTIVE",
      ownerType: "GUEST",
      ownerId: "guest-1",
      items: [
        {
          productId: "product-1",
          sku: "SKU-1",
          name: "Producto de prueba",
          productMainImageUrl: "https://example.com/product.jpg",
          quantity: 1,
          currentUnitPriceCents: 10000,
          referencePriceCents: 10000,
          priceChanged: false,
          availableUnits: 5,
          isAvailable: true,
          subtotalCents: 10000,
        },
      ],
      totalItems: 1,
      subtotalCents: 10000,
      totalCents: 10000,
      hasShippingCost: false,
      hasBaseCharges: false,
    });
  });

  it("muestra los productos y permite ir al checkout", async () => {
    const wrapper = mount(CartView);
    await flushPromises();

    expect(wrapper.text()).toContain("Producto de prueba");
    expect(wrapper.text()).toContain("Ir a checkout");
    expect(wrapper.find("img").attributes("src")).toBe(
      "https://example.com/product.jpg",
    );
    expect(getProductDetail).not.toHaveBeenCalled();

    const checkoutButton = wrapper
      .findAll("button")
      .find((button) => button.text() === "Ir a checkout");
    expect(checkoutButton).toBeDefined();

    await checkoutButton!.trigger("click");
    expect(mockRouterPush).toHaveBeenCalledWith("/checkout");
  });
});
