export interface PaymentProviderWidgetParameters {
  publicKey: string;
  currency: "COP";
  amountInCents: number;
  reference: string;
  signature: { integrity: string };
  redirectUrl: string;
}

export interface PaymentProviderTransactionResult {
  id?: string;
  reference?: string;
  status?: string;
}

export interface PaymentProviderWidgetHandlers {
  onResult?: (transaction: PaymentProviderTransactionResult) => void;
  onClose?: () => void;
}

interface PaymentProviderWidgetInstance {
  open(
    callback: (result?: {
      transaction?: PaymentProviderTransactionResult;
    }) => void,
  ): void;
}

interface PaymentProviderWidgetConstructor {
  new (
    parameters: PaymentProviderWidgetParameters,
  ): PaymentProviderWidgetInstance;
}

declare global {
  interface Window {
    WidgetCheckout?: PaymentProviderWidgetConstructor;
  }
}

const PAYMENT_PROVIDER_SCRIPT_URL =
  import.meta.env.VITE_PAYMENT_PROVIDER_WIDGET_SCRIPT_URL ??
  "https://checkout.co.uat.wompi.dev/widget.js";
let scriptPromise: Promise<void> | null = null;

export async function loadPaymentProviderScript(): Promise<void> {
  if (typeof window === "undefined") {
    throw new Error("PaymentProvider solo puede cargarse en el navegador.");
  }

  if (window.WidgetCheckout) {
    return;
  }

  if (!scriptPromise) {
    scriptPromise = new Promise<void>((resolve, reject) => {
      const script = document.createElement("script");
      script.src = PAYMENT_PROVIDER_SCRIPT_URL;
      script.async = true;
      script.onload = () => resolve();
      script.onerror = () =>
        reject(new Error("No se pudo cargar el widget de Payment Provider."));
      document.head.appendChild(script);
    });
  }

  await scriptPromise;
}

export async function openPaymentProviderWidget(
  parameters: PaymentProviderWidgetParameters,
  handlers: PaymentProviderWidgetHandlers = {},
): Promise<PaymentProviderWidgetInstance> {
  await loadPaymentProviderScript();

  if (!window.WidgetCheckout) {
    throw new Error("El widget de PaymentProvider no está disponible.");
  }

  const widget = new window.WidgetCheckout(parameters);

  widget.open((result) => {
    if (result?.transaction) {
      handlers.onResult?.(result.transaction);
    } else {
      handlers.onClose?.();
    }
  });

  return widget;
}
