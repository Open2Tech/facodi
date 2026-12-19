import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { LessonImageGallery, type LessonImage } from './LessonImageGallery';
import { ExoDocumentationGallery } from './ExoDocumentationGallery';

const images: LessonImage[] = [
  { src: 'https://www.odoo.com/documentation/19.0/_images/bom-example.png', originalUrl: 'https://www.odoo.com/documentation/19.0/_images/bom-example.png', alt: 'Bill of materials', caption: 'Inspect components', attribution: 'Odoo 19.0' },
  { src: 'https://www.odoo.com/documentation/19.0/_images/create-operations.png', originalUrl: 'https://www.odoo.com/documentation/19.0/_images/create-operations.png', alt: 'Operations', caption: 'Inspect operations', attribution: 'Odoo 19.0' },
];

describe('LessonImageGallery', () => {
  it('renders only the active image and supports bounded navigation', () => {
    render(<LessonImageGallery images={images} language="en" />);
    expect(screen.getAllByRole('img')).toHaveLength(1);
    expect(screen.getByRole('img', { name: 'Bill of materials' })).toBeVisible();
    expect(screen.getByRole('button', { name: 'Previous image' })).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: 'Next image' }));
    expect(screen.getByRole('img', { name: 'Operations' })).toBeVisible();
    expect(screen.getByText('Image 2/2')).toBeVisible();
    expect(screen.getByRole('button', { name: 'Next image' })).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: 'Previous image' }));
    expect(screen.getByRole('img', { name: 'Bill of materials' })).toBeVisible();
  });
  it('opens a modal, supports arrow navigation, and retains original attribution', () => {
    render(<LessonImageGallery images={images} language="en" />);
    fireEvent.click(screen.getByRole('button', { name: 'Enlarge image: Bill of materials' }));
    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getByRole('heading', { name: 'Bill of materials' })).toBeVisible();
    fireEvent.keyDown(dialog, { key: 'ArrowRight' });
    expect(within(dialog).getByRole('heading', { name: 'Operations' })).toBeVisible();
    expect(within(dialog).getByText('Odoo 19.0')).toBeVisible();
    expect(within(dialog).getByRole('link', { name: 'Open original' })).toHaveAttribute('href', images[1].originalUrl);
    fireEvent.keyDown(dialog, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'Operations' })).toBeVisible();
  });
  it('keeps an original link when loading fails', () => {
    render(<LessonImageGallery images={images.slice(0, 1)} language="pt" />);
    fireEvent.error(screen.getByRole('img'));
    expect(screen.getByText('Não foi possível carregar a imagem.')).toBeVisible();
    expect(screen.getByRole('link', { name: 'Abrir original' })).toHaveAttribute('href', images[0].originalUrl);
    expect(screen.queryByRole('button', { name: 'Próxima imagem' })).not.toBeInTheDocument();
  });
  it('follows the content language instead of falling back to English', () => {
    render(<LessonImageGallery images={images} language="es" />);
    expect(screen.getByRole('button', { name: 'Imagen siguiente' })).toBeEnabled();
    expect(screen.getByText('Imagen 1/2')).toBeVisible();
  });
  it('does not load EXO images until the learner opts in', () => {
    render(<ExoDocumentationGallery language="pt" screens={[{ url: 'https://documentation.exosoftware.pt/20.0/pt_PT/_images/v19_edi_settings.png', alt: 'EDI', version: '19' }]} />);
    expect(screen.queryByRole('img')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Ver imagens da EXO/ }));
    expect(screen.getByRole('img', { name: 'EDI' })).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: /Ocultar imagens/ }));
    expect(screen.queryByRole('img')).not.toBeInTheDocument();
  });
});
