import { createApp } from "vue";
import App from "./App.vue";
import PreviewWindow from "./PreviewWindow.vue";
import "../css/app.css";

createApp(window.webkit.messageHandlers.previewAction ? PreviewWindow : App).mount("#app");
