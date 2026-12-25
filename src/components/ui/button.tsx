import { Button as ButtonPrimitive } from "@base-ui/react/button";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "cn";

/*
  Every Button is a key: a face, an edge, and 2px of travel. The press lives in
  the `key` utility in globals.css, so a variant only picks a face and an edge.
  The face stays compact; on touch an invisible ring widens the target.
*/
const buttonVariants = cva(
  "group/button relative inline-flex shrink-0 cursor-pointer items-center justify-center rounded-[7px] border-0 text-sm font-medium whitespace-nowrap select-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:pointer-events-none aria-invalid:outline-2 aria-invalid:outline-destructive pointer-coarse:after:absolute pointer-coarse:after:-inset-2 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-3.5",
  {
    variants: {
      variant: {
        default:
          "key key-tomato bg-primary text-primary-foreground hover:bg-[color-mix(in_oklch,var(--primary),black_7%)]",
        outline: "key bg-key text-foreground hover:bg-white",
        secondary:
          "key bg-key-soft text-foreground hover:bg-[color-mix(in_oklch,var(--key-soft),white_25%)]",
        ghost:
          "text-muted-foreground transition-colors hover:bg-foreground/8 hover:text-foreground active:bg-foreground/12 disabled:opacity-50 aria-expanded:bg-foreground/8 aria-expanded:text-foreground",
        destructive: "key bg-key text-destructive hover:bg-white",
        link: "text-primary underline-offset-4 hover:underline disabled:opacity-50",
        // The one action a view exists for: Start Auction, Resume, Sell.
        neon: "key key-tomato bg-primary text-primary-foreground hover:bg-[color-mix(in_oklch,var(--primary),black_7%)]",
        "outline-neon": "key bg-key text-primary hover:bg-white",
        "ghost-neon":
          "text-primary transition-colors hover:bg-primary/10 active:bg-primary/15 disabled:opacity-50",
        // Reserved for placing a Bid.
        bid: "key key-tomato bg-bid font-semibold text-bid-foreground hover:bg-[color-mix(in_oklch,var(--bid),black_7%)]",
        trophy:
          "key key-yellow bg-warning text-warning-foreground hover:bg-[color-mix(in_oklch,var(--warning),white_18%)]",
      },
      size: {
        default: "h-7 gap-1.5 px-2.5",
        xs: "h-5.5 gap-1 rounded-[6px] px-1.5 text-xs [&_svg:not([class*='size-'])]:size-3",
        sm: "h-6 gap-1 rounded-[6px] px-2 text-xs [&_svg:not([class*='size-'])]:size-3",
        lg: "h-8 gap-1.5 px-3.5",
        // The Bid key and the first action on an entry page.
        xl: "h-11 gap-2 rounded-[9px] px-5 text-[0.9375rem] font-semibold [&_svg:not([class*='size-'])]:size-4.5",
        icon: "size-7",
        "icon-xs":
          "size-5.5 rounded-[6px] [&_svg:not([class*='size-'])]:size-3",
        "icon-sm": "size-6 rounded-[6px]",
        "icon-lg": "size-8",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  },
);

function Button({
  className,
  variant = "default",
  size = "default",
  ...props
}: ButtonPrimitive.Props & VariantProps<typeof buttonVariants>) {
  return (
    <ButtonPrimitive
      data-slot="button"
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  );
}

export { Button, buttonVariants };
