import * as React from "react";
import * as ProgressPrimitive from "@radix-ui/react-progress";
import { cn } from "@/lib/utils";
import { progressTrackClass, progressFillClass, boundedProgress } from "./progressStyle";

const Progress = React.forwardRef<
  React.ElementRef<typeof ProgressPrimitive.Root>,
  React.ComponentPropsWithoutRef<typeof ProgressPrimitive.Root>
>(({ className, value, max = 100, ...props }, ref) => {
  const validMax = Number.isFinite(max) && max > 0;
  const range = boundedProgress(value, max);
  return <ProgressPrimitive.Root
    {...props}
    ref={ref}
    max={validMax ? max : 100}
    value={range?.value ?? null}
    className={cn(progressTrackClass, className)}
  >
    <ProgressPrimitive.Indicator
      className={cn(progressFillClass, range?.percent === 100 ? 'bg-brand-mint' : 'bg-primary',
        !range && 'w-full bg-muted animate-pulse motion-reduce:animate-none')}
      style={range ? { width: range.percent + '%' } : undefined}
    />
  </ProgressPrimitive.Root>;
});
Progress.displayName = ProgressPrimitive.Root.displayName;

export { Progress };
