import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";

/** Atende as rotas de `api/` no `npm run dev`. Em produção, quem faz isso é a Vercel. */
const ROTAS: Record<string, string> = {
  "/api/crlv": "/api/crlv/index.ts",
  "/api/crlv/arquivo": "/api/crlv/arquivo.ts",
};
const apiLocal = (): Plugin => ({
  name: "api-local",
  apply: "serve",
  configureServer(server) {
    server.middlewares.use(async (req, res, next) => {
      const url = new URL(req.url ?? "/", "http://localhost");
      const modulo = Object.hasOwn(ROTAS, url.pathname) ? ROTAS[url.pathname] : null;
      if (!modulo || req.method !== "GET") return next();
      try {
        const { GET } = await server.ssrLoadModule(modulo);
        const resposta: Response = await GET(new Request(url));
        const corpo = Buffer.from(await resposta.arrayBuffer());
        res.writeHead(resposta.status, Object.fromEntries(resposta.headers)).end(corpo);
      } catch (e) {
        next(e);
      }
    });
  },
});

// https://vitejs.dev/config/
export default defineConfig(() => ({
  server: {
    host: "0.0.0.0",
    port: 3000,
    hmr: {
      overlay: false,
    },
  },
  plugins: [react(), apiLocal()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
    dedupe: [
      "react",
      "react-dom",
      "react-dom/client",
      "react/jsx-runtime",
      "react/jsx-dev-runtime",
    ],
  },
  optimizeDeps: {
    include: [
      "react",
      "react-dom",
      "react/jsx-runtime",
      "react/jsx-dev-runtime",
      "react-dom/client",
      "recharts",
      "react-router-dom",
      "sonner",
      "framer-motion",
      "@radix-ui/react-alert-dialog",
      "@radix-ui/react-checkbox",
      "@radix-ui/react-collapsible",
      "@radix-ui/react-dialog",
      "@radix-ui/react-dropdown-menu",
      "@radix-ui/react-label",
      "@radix-ui/react-popover",
      "@radix-ui/react-select",
      "@radix-ui/react-separator",
      "@radix-ui/react-slot",
      "@radix-ui/react-tabs",
      "@radix-ui/react-toast",
      "@radix-ui/react-tooltip",
      "@tanstack/react-query",
      "class-variance-authority",
      "clsx",
      "date-fns",
      "embla-carousel-react",
      "lucide-react",
      "next-themes",
      "react-day-picker",
    ],
    force: false,
  },
}));
