import React, { lazy, Suspense } from "react";
import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, useLocation } from "react-router-dom";
import { AnimatePresence } from "framer-motion";
import { PageTransition } from "./components/layout/PageTransition";
import { ErrorBoundary } from "./components/common/ErrorBoundary";
import Index from "./pages/Index";
import DashboardPage from "./pages/Dashboard";
import NotFound from "./pages/NotFound";

import InstallPrompt from "./components/pwa/InstallPrompt";
import UpdatePrompt from "./components/pwa/UpdatePrompt";
import OneSignalInit from "./components/pwa/OneSignalInit";
import { ThemeProvider } from "./contexts/ThemeContext";
import { ThemeSelectorModal } from "./components/theme/ThemeSelectorModal";
import { useTutorialAtivo } from "./guia/estado";

// O guia só é baixado por quem o abre.
const GuiaPage = lazy(() => import("./pages/Guia"));
const Tutorial = lazy(() => import("./components/guia/Tutorial"));

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 1000 * 60 * 5,
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

function AnimatedRoutes() {
  const location = useLocation();

  return (
    <AnimatePresence mode="wait">
      <Routes location={location} key={location.pathname}>
        <Route path="/" element={<PageTransition><Index /></PageTransition>} />
        <Route path="/dashboard" element={<PageTransition><DashboardPage /></PageTransition>} />
        <Route path="/guia" element={<PageTransition><Suspense fallback={null}><GuiaPage /></Suspense></PageTransition>} />
        {/* ADD ALL CUSTOM ROUTES ABOVE THE CATCH-ALL "*" ROUTE */}
        <Route path="*" element={<PageTransition><NotFound /></PageTransition>} />
      </Routes>
    </AnimatePresence>
  );
}

function TutorialDoGuia() {
  return useTutorialAtivo() ? <Suspense fallback={null}><Tutorial /></Suspense> : null;
}

const App = () => {
  return (
    <ErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <ThemeProvider>
          <TooltipProvider>
            <Toaster />
            <Sonner />
            <ThemeSelectorModal />
            <InstallPrompt />
            <UpdatePrompt />
            <OneSignalInit />
            <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
              <AnimatedRoutes />
              <TutorialDoGuia />
            </BrowserRouter>
          </TooltipProvider>
        </ThemeProvider>
      </QueryClientProvider>
    </ErrorBoundary>
  );
};

export default App;
