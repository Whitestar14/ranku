export const registerServiceWorker = (): void => {
  if (!import.meta.env.PROD) return;
  if (!("serviceWorker" in navigator)) return;

  window.addEventListener("load", () => {
    void navigator.serviceWorker.register("/sw.js").catch(() => {
      /* app already runs from IndexedDB and works if the worker cannot be installed. */
    });
  });
};
