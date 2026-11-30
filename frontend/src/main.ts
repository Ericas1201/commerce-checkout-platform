import { createApp } from "vue";
import PrimeVue from "primevue/config";
import Aura from "@primeuix/themes/aura";
import App from "./App.vue";
import router from "./app/router";
import { store } from "./store";
import "./style.css";
import "./shared/styles/main.scss";

const app = createApp(App);

app.use(store);
app.use(router);
app.use(PrimeVue, {
  theme: {
    preset: Aura,
  },
});

app.mount("#app");
