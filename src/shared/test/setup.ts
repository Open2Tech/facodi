import '@testing-library/jest-dom/vitest';
import { afterAll, afterEach, beforeAll, vi } from 'vitest';
import { cleanup } from '@testing-library/react';
import { server } from './mswServer';
import i18n, { i18nReady } from '@/i18n/config';
import pt from '@/i18n/locales/pt.json';
import es from '@/i18n/locales/es.json';
import fr from '@/i18n/locales/fr.json';

localStorage.setItem('i18nextLng', 'en');

// Tests keep all locales synchronous; the browser loads secondary languages on demand.
await i18nReady;
i18n.addResourceBundle('pt', 'translation', pt);
i18n.addResourceBundle('es', 'translation', es);
i18n.addResourceBundle('fr', 'translation', fr);
await i18n.changeLanguage('en');

class ResizeObserverMock {
  observe() {}
  unobserve() {}
  disconnect() {}
}

class IntersectionObserverMock {
  constructor(public callback: IntersectionObserverCallback) {}
  observe() {
    // Trigger intersection for testing
    this.callback(
      [
        {
          target: document.createElement('div'),
          isIntersecting: true,
          intersectionRatio: 1,
          time: 0,
          boundingClientRect: new DOMRect(),
          intersectionRect: new DOMRect(),
          rootBounds: null,
        },
      ],
      this as unknown as IntersectionObserver
    );
  }
  unobserve() {}
  disconnect() {}
  takeRecords() {
    return [];
  }
}

if (!window.ResizeObserver) {
  window.ResizeObserver = ResizeObserverMock;
}

if (!window.IntersectionObserver) {
  window.IntersectionObserver = IntersectionObserverMock as unknown as typeof IntersectionObserver;
}

if (!window.scrollTo) {
  window.scrollTo = vi.fn();
}

beforeAll(() => {
  server.listen({
    onUnhandledRequest(request, print) {
      if (new URL(request.url).hostname === 'test-project.supabase.co') {
        print.error();
      }
    },
  });
});

afterEach(() => {
  server.resetHandlers();
  cleanup();
});

afterAll(() => {
  server.close();
});
