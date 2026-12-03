import { describe, expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderWithProviders } from '@/shared/test/renderWithProviders';
import i18n from '@/i18n/config';
import { Dialog, DialogTrigger, DialogContent, DialogHeader, DialogTitle, DialogDescription } from './dialog';
import { AlertDialog, AlertDialogContent, AlertDialogTitle, AlertDialogDescription, AlertDialogFooter, AlertDialogCancel, AlertDialogAction } from './alert-dialog';

describe('shared transient surfaces', () => {
  it('bounds dialog content, labels the close action and restores keyboard focus', async () => {
    await i18n.changeLanguage('en');
    const user = userEvent.setup();
    renderWithProviders(<Dialog><DialogTrigger>Open details</DialogTrigger><DialogContent><DialogHeader><DialogTitle>Details</DialogTitle><DialogDescription>Review content</DialogDescription></DialogHeader></DialogContent></Dialog>);
    const trigger = screen.getByRole('button', { name: 'Open details' });
    await user.click(trigger);
    const dialog = screen.getByRole('dialog', { name: 'Details' });
    expect(dialog).toHaveClass('max-h-[calc(100dvh-2rem)]','overflow-y-auto','grid-cols-[minmax(0,1fr)]');
    expect(screen.getByRole('button', { name: 'Close' })).toHaveClass('h-11','w-11');
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(trigger).toHaveFocus();
  });
  it('keeps confirmation semantics and wrapping actions', () => {
    renderWithProviders(<AlertDialog open><AlertDialogContent><AlertDialogTitle>Review</AlertDialogTitle><AlertDialogDescription>Confirm the review</AlertDialogDescription><AlertDialogFooter><AlertDialogCancel>Cancel</AlertDialogCancel><AlertDialogAction>Confirm</AlertDialogAction></AlertDialogFooter></AlertDialogContent></AlertDialog>);
    expect(screen.getByRole('alertdialog', { name: 'Review' })).toHaveClass('overflow-y-auto');
    expect(screen.getByRole('button', { name: 'Cancel' })).toHaveClass('min-h-11','whitespace-normal');
    expect(screen.getByRole('button', { name: 'Confirm' })).toHaveClass('min-h-11','whitespace-normal');
  });
});
