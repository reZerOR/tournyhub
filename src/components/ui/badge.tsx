import { mergeProps } from "@base-ui/react/merge-props";
import { useRender } from "@base-ui/react/use-render";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "cn";

const badgeVariants = cva(
  "group/badge inline-flex h-[18px] w-fit shrink-0 items-center justify-center gap-1 overflow-hidden rounded-[4px] px-1.5 text-xs font-medium whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring aria-invalid:outline-2 aria-invalid:outline-destructive [&>svg]:pointer-events-none [&>svg]:size-3!",
  {
    variants: {
      variant: {
        default: "bg-foreground text-background",
        secondary: "bg-muted text-foreground [a]:hover:bg-muted/80",
        destructive: "bg-white/55 text-destructive [a]:hover:bg-white",
        outline: "bg-white/55 text-foreground [a]:hover:bg-white",
        ghost: "text-muted-foreground hover:bg-foreground/8",
        link: "text-primary underline-offset-4 hover:underline",
        // Yellow is reserved for what is live right now.
        neon: "bg-warning text-warning-foreground",
        bid: "bg-white/55 text-bid",
        roster: "bg-white/55 text-roster [a]:hover:bg-white",
        warning: "bg-white/55 text-warning [a]:hover:bg-white",
        success: "bg-white/55 text-success [a]:hover:bg-white",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  },
);

function Badge({
  className,
  variant = "default",
  render,
  ...props
}: useRender.ComponentProps<"span"> & VariantProps<typeof badgeVariants>) {
  return useRender({
    defaultTagName: "span",
    props: mergeProps<"span">(
      {
        className: cn(badgeVariants({ variant }), className),
      },
      props,
    ),
    render,
    state: {
      slot: "badge",
      variant,
    },
  });
}

export { Badge, badgeVariants };
