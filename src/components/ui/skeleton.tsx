import { cn } from "@/lib/utils";

function Skeleton({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("min-w-0 max-w-full animate-pulse bg-muted motion-reduce:animate-none", className)} {...props} />;
}

export { Skeleton };
