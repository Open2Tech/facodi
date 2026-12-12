import { i18nReady } from '@/i18n/config';
import { createRoot } from "react-dom/client";
import App from "./App.tsx";
import "./index.css";
import { AppProviders } from '@/app/providers/AppProviders';
import { removeStaticHeadTags } from '@/components/layout/seoClaims';
import { startPwaShell } from '@/shared/lib/pwa';

// Before rendering: the install prompt and chunk failures can fire during startup.
startPwaShell();

// Remove the former worker's persistent API cache during the FACODI transition.
if ('caches' in window) {
  void caches.delete('supabase-cache').catch(error => console.error('FACODI: failed to remove legacy API cache', error));
}

removeStaticHeadTags();

void i18nReady.then(() => createRoot(document.getElementById("root")!).render(
  <AppProviders>
    <App />
  </AppProviders>
));