import ReactDOM from "react-dom/client";
import { App } from "@/App";
import { ToastProvider } from "@/context/ToastContext";
import { MotionProvider } from "@/components/MotionProvider";
import { OverlayProvider } from "@/context/OverlayContext";
import { GlobalDragDropProvider } from "@/components/dnd/GlobalDragDropProvider";
import { registerServiceWorker } from "@/pwa/registerServiceWorker";
import "./index.css";

const rootElement = document.getElementById("root");
if (!rootElement) {
  throw new Error("Could not find root element to mount to");
}

const root = ReactDOM.createRoot(rootElement);
registerServiceWorker();

root.render(
  <MotionProvider>
    <ToastProvider>
      {/* Stable, render-free overlay stack shared by every dialog and menu. */}
      <OverlayProvider>
        <GlobalDragDropProvider>
          <App />
        </GlobalDragDropProvider>
      </OverlayProvider>
    </ToastProvider>
  </MotionProvider>,
);
