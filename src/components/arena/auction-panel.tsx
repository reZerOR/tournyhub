import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "cn";

/*
  AuctionPanel: the raised module that frames an Auction surface. The tones are
  kept for callers; every one of them is the same putty block.
*/
const auctionPanelVariants = cva("relative rounded-xl text-card-foreground", {
  variants: {
    tone: {
      default: "arena-panel",
      glass: "arena-panel",
      trophy: "arena-panel",
      spotlight: "arena-panel",
    },
    size: {
      sm: "p-3",
      default: "p-4",
      lg: "p-6",
    },
  },
  defaultVariants: {
    tone: "default",
    size: "default",
  },
});

type AuctionPanelProps = React.ComponentProps<"div"> &
  VariantProps<typeof auctionPanelVariants> & {
    label?: string;
  };

function AuctionPanel({
  className,
  tone,
  size,
  label,
  children,
  ...props
}: AuctionPanelProps) {
  return (
    <div
      data-slot="auction-panel"
      data-tone={tone}
      className={cn(auctionPanelVariants({ tone, size }), className)}
      {...props}
    >
      {label ? (
        <div
          data-slot="auction-panel-header"
          className="mb-3 flex items-center justify-between border-b border-current/10 pb-2"
        >
          <span className="text-xs font-semibold">{label}</span>
        </div>
      ) : null}
      {children}
    </div>
  );
}

function AuctionPanelHeader({
  className,
  ...props
}: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="auction-panel-header"
      className={cn(
        "flex items-center justify-between border-b border-current/10 pb-3",
        className,
      )}
      {...props}
    />
  );
}

function AuctionPanelTitle({
  className,
  ...props
}: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="auction-panel-title"
      className={cn("font-display text-sm font-semibold", className)}
      {...props}
    />
  );
}

function AuctionPanelBody({
  className,
  ...props
}: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="auction-panel-body"
      className={cn("flex flex-col gap-3", className)}
      {...props}
    />
  );
}

export {
  AuctionPanel,
  AuctionPanelHeader,
  AuctionPanelTitle,
  AuctionPanelBody,
  auctionPanelVariants,
};
