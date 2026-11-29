import { act, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { useNearViewport } from './useNearViewport';

function Fixture({ force = false }: { force?: boolean }) {
  const section = useNearViewport(force);
  return <div ref={section.ref}>{section.enabled ? 'ready' : 'deferred'}</div>;
}

describe('useNearViewport', () => {
  it('waits until the section approaches, then stays enabled', () => {
    let callback: IntersectionObserverCallback | undefined;
    const disconnect = vi.fn();
    const observe = vi.fn();
    class Observer {
      constructor(cb: IntersectionObserverCallback, options: IntersectionObserverInit) {
        callback = cb;
        expect(options.rootMargin).toBe('600px 0px');
      }
      observe = observe;
      disconnect = disconnect;
    }
    vi.stubGlobal('IntersectionObserver', Observer);
    try {
      render(<Fixture />);
      expect(screen.getByText('deferred')).toBeInTheDocument();
      expect(observe).toHaveBeenCalledTimes(1);
      const emit = (isIntersecting: boolean) => callback?.([{ isIntersecting } as IntersectionObserverEntry], {} as IntersectionObserver);
      act(() => emit(false));
      expect(screen.getByText('deferred')).toBeInTheDocument();
      act(() => emit(true));
      expect(screen.getByText('ready')).toBeInTheDocument();
      expect(disconnect).toHaveBeenCalled();
      act(() => emit(false));
      expect(screen.getByText('ready')).toBeInTheDocument();
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('loads immediately for a direct link or unsupported observer', () => {
    vi.stubGlobal('IntersectionObserver', undefined);
    try {
      const { unmount } = render(<Fixture force />);
      expect(screen.getByText('ready')).toBeInTheDocument();
      unmount();
      render(<Fixture />);
      expect(screen.getByText('ready')).toBeInTheDocument();
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
