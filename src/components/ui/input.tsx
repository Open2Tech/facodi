import * as React from "react";

import { cn } from "@/lib/utils";
import { fieldWidthClass, fieldFocusClass, fieldDisabledClass } from "./formControlClass";

const Input = React.forwardRef<HTMLInputElement, React.ComponentProps<"input">>(
  ({ className, type, ...props }, ref) => {
    return (
      <input
        type={type}
        className={cn(
          fieldWidthClass, fieldFocusClass, fieldDisabledClass,
          "flex h-11 border-[1.5px] border-input bg-card px-3 py-2 text-base ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium file:text-foreground placeholder:text-muted-foreground focus-visible:border-primary md:text-sm transition-[border-color,box-shadow] motion-reduce:transition-none outline outline-1 outline-offset-0 outline-black/20 dark:outline-white/10",
          className,
        )}
        ref={ref}
        {...props}
      />
    );
  },
);
Input.displayName = "Input";

export { Input };
