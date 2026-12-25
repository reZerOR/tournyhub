"use client";

import { Toggle as TogglePrimitive } from "@base-ui/react/toggle";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "cn";

const toggleVariants = cva(
  "group/toggle relative inline-flex cursor-pointer items-center justify-center gap-1 rounded-[7px] text-sm font-medium whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:pointer-events-none pointer-coarse:after:absolute pointer-coarse:after:-inset-2 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-3.5",
  {
    variants: {
      variant: {
        // Rests flush in a sunk track; the chosen one is the raised key.
        default:
          "text-muted-foreground transition-colors hover:text-foreground disabled:opacity-50 aria-pressed:bg-key aria-pressed:text-foreground aria-pressed:shadow-[0_0_0_1px_rgb(0_0_0/0.08),0_1px_2px_rgb(0_0_0/0.14)]",
        // A free-standing key that stays down while it is on.
        outline:
          "key bg-key text-foreground hover:bg-white aria-pressed:bg-foreground aria-pressed:text-background",
      },
      size: {
        default: "h-7 min-w-7 px-2.5",
        sm: "h-6 min-w-6 rounded-[6px] px-2 text-xs [&_svg:not([class*='size-'])]:size-3",
        lg: "h-8 min-w-8 px-3",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  },
);

function Toggle({
  className,
  variant = "default",
  size = "default",
  ...props
}: TogglePrimitive.Props & VariantProps<typeof toggleVariants>) {
  return (
    <TogglePrimitive
      data-slot="toggle"
      className={cn(toggleVariants({ variant, size, className }))}
      {...props}
    />
  );
}

export { Toggle, toggleVariants };
