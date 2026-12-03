/** Shared transient surfaces; Radix retains focus trapping and dismissal. */
export const overlayClass = 'fixed inset-0 z-50 bg-brand-ink/80 data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0';
export const modalPanelClass = 'fixed left-1/2 top-1/2 z-50 grid grid-cols-[minmax(0,1fr)] max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-lg -translate-x-1/2 -translate-y-1/2 gap-4 overflow-y-auto overscroll-contain border bg-background text-foreground p-4 sm:p-6 shadow-lg duration-200 data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0';
export const modalFooterClass = 'flex min-w-0 flex-col-reverse gap-2 sm:flex-row sm:flex-wrap sm:justify-end';
export const overlayTitleClass = 'min-w-0 text-lg font-semibold leading-snug tracking-tight [overflow-wrap:anywhere]';
export const overlayDescriptionClass = 'min-w-0 text-sm text-muted-foreground [overflow-wrap:anywhere]';
export const overlayCloseClass = 'absolute right-2 top-2 inline-flex h-11 w-11 items-center justify-center bg-background text-foreground hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none';
