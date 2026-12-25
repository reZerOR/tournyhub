import * as React from "react";
import { ChevronDownIcon } from "lucide-react";
import { cn } from "cn";

/*
  NativeSelect — the browser's own select, styled to the control vocabulary
  is shared with Input. Setup and Management use it wherever a choice list
  must stay a real `<select>`: the platform's own picker is quicker for a
  long list, works before hydration, and keeps the console keyboard-native.
*/
function NativeSelect({
  className,
  size = "default",
  ...props
}: Omit<React.ComponentProps<"select">, "size"> & {
  size?: "sm" | "default";
}) {
  return (
    <div
      data-slot="native-select-wrapper"
      data-size={size}
      className="group/native-select relative w-fit"
    >
      <select
        data-slot="native-select"
        className={cn(
          "h-7 w-full min-w-0 key cursor-pointer appearance-none rounded-[7px] bg-key py-0 pr-7 pl-2.5 text-base font-medium hover:bg-white md:text-sm pointer-coarse:h-9",
          "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
          "disabled:pointer-events-none disabled:cursor-not-allowed",
          "aria-invalid:outline-2 aria-invalid:outline-destructive",
          "data-[size=sm]:h-6",
          className,
        )}
        {...props}
      />
      <ChevronDownIcon
        aria-hidden="true"
        className="pointer-events-none absolute top-1/2 right-2 size-3.5 -translate-y-1/2 text-muted-foreground opacity-70 select-none"
      />
    </div>
  );
}

function NativeSelectOption({
  className,
  ...props
}: React.ComponentProps<"option">) {
  return (
    <option
      data-slot="native-select-option"
      className={cn("bg-popover text-popover-foreground", className)}
      {...props}
    />
  );
}

function NativeSelectOptGroup({
  className,
  ...props
}: React.ComponentProps<"optgroup">) {
  return (
    <optgroup
      data-slot="native-select-optgroup"
      className={cn("bg-popover text-popover-foreground", className)}
      {...props}
    />
  );
}

export { NativeSelect, NativeSelectOptGroup, NativeSelectOption };
