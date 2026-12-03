import * as React from "react";

import { cn } from "@/lib/utils";
import { fieldWidthClass, fieldFocusClass, fieldDisabledClass } from "./formControlClass";

export type TextareaProps = React.TextareaHTMLAttributes<HTMLTextAreaElement>;

const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(({ className, ...props }, ref) => {
  return (
    <textarea
      className={cn(
        fieldWidthClass, fieldFocusClass, fieldDisabledClass,
        "flex min-h-[80px] rounded-md border border-input bg-background px-3 py-2 text-base md:text-sm ring-offset-background placeholder:text-muted-foreground",
        className,
      )}
      ref={ref}
      {...props}
    />
  );
});
Textarea.displayName = "Textarea";

export { Textarea };
