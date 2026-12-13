import { describe, expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderWithProviders } from '@/shared/test/renderWithProviders';
import i18n from '@/i18n/config';
import { Dialog, DialogTrigger, DialogContent, DialogHeader, DialogTitle, DialogDescription } from './dialog';
import { AlertDialog, AlertDialogTrigger, AlertDialogContent, AlertDialogTitle, AlertDialogDescription, AlertDialogFooter, AlertDialogCancel, AlertDialogAction } from './alert-dialog';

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
    it('focuses Cancel, respects a prevented confirmation and restores focus on dismissal', async () => {
      const user = userEvent.setup();
      renderWithProviders(<AlertDialog><AlertDialogTrigger>Open review</AlertDialogTrigger><AlertDialogContent><AlertDialogTitle>Review</AlertDialogTitle><AlertDialogDescription>Confirm the review</AlertDialogDescription><AlertDialogFooter><AlertDialogCancel>Cancel</AlertDialogCancel><AlertDialogAction onClick={event => event.preventDefault()}>Confirm</AlertDialogAction></AlertDialogFooter></AlertDialogContent></AlertDialog>);
      const trigger = screen.getByRole('button', { name: 'Open review' });
      await user.click(trigger);
      const cancel = screen.getByRole('button', { name: 'Cancel' });
      expect(cancel).toHaveFocus();
      await user.click(screen.getByRole('button', { name: 'Confirm' }));
      expect(screen.getByRole('alertdialog', { name: 'Review' })).toBeVisible();
      await user.click(cancel);
      expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
      expect(trigger).toHaveFocus();
  });
});
