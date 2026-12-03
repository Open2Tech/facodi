import { fieldWidthClass, fieldFocusClass, fieldDisabledClass } from '@/components/ui/formControlClass';

/** Native selects share a 44px target and visible keyboard focus without a custom widget. */
export const formSelectClass = [fieldWidthClass, fieldFocusClass, fieldDisabledClass, 'h-11 border border-input bg-background px-3 text-sm'].join(' ');
