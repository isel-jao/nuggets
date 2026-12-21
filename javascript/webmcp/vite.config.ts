import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

// Injects react-scan into index.html on the dev server only (`apply: 'serve'`),
// so it never ends up in `vite build`. It's prepended to <head> so it runs before React loads.
function reactScan(): Plugin {
  return {
    name: "react-scan",
    apply: "serve",
    transformIndexHtml: {
      order: "pre",
      handler: () => [
        {
          tag: "script",
          attrs: { type: "module" },
          children:
            'import { scan } from "react-scan"; scan({ enabled: true });',
          injectTo: "head-prepend",
        },
      ],
    },
  };
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [reactScan(), react(), tailwindcss()],
});
