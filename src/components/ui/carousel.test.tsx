import { afterEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { Carousel, CarouselContent, CarouselItem } from './carousel';

const api = vi.hoisted(() => ({
  scrollPrev: vi.fn(), scrollNext: vi.fn(), canScrollPrev: () => true, canScrollNext: () => true, on: vi.fn(), off: vi.fn(),
}));
vi.mock('embla-carousel-react', () => ({ default: () => [() => {}, api] }));

afterEach(() => { vi.clearAllMocks(); vi.unstubAllGlobals(); });

describe('carousel interactions', () => {
  it('respects reduced motion and does not steal arrows from nested fields', () => {
    vi.stubGlobal('matchMedia', vi.fn(() => ({ matches: true })));
    const { unmount } = render(<Carousel aria-label="Resources"><CarouselContent><CarouselItem><input aria-label="Search"/></CarouselItem></CarouselContent></Carousel>);
    const region = screen.getByRole('region', { name: 'Resources' });
    fireEvent.keyDown(screen.getByRole('textbox'), { key: 'ArrowRight' });
    expect(api.scrollNext).not.toHaveBeenCalled();
    fireEvent.keyDown(region, { key: 'ArrowRight' });
    expect(api.scrollNext).toHaveBeenCalledWith(true);
    fireEvent.keyDown(region, { key: 'ArrowLeft', ctrlKey: true });
    expect(api.scrollPrev).not.toHaveBeenCalled();
    unmount();
    expect(api.off).toHaveBeenCalledWith('reInit', expect.any(Function));
    expect(api.off).toHaveBeenCalledWith('select', expect.any(Function));
  });
  it('uses the correct keys for vertical navigation', () => {
    vi.stubGlobal('matchMedia', vi.fn(() => ({ matches: false })));
    render(<Carousel orientation="vertical" aria-label="Resources"><CarouselContent><CarouselItem>One</CarouselItem></CarouselContent></Carousel>);
    const region = screen.getByRole('region');
    fireEvent.keyDown(region, { key: 'ArrowRight' });
    expect(api.scrollNext).not.toHaveBeenCalled();
    fireEvent.keyDown(region, { key: 'ArrowDown' });
    expect(api.scrollNext).toHaveBeenCalledWith(false);
  });
});
