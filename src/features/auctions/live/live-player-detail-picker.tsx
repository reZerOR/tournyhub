"use client";

import { useId, useState } from "react";
import { ListChecks } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import type { LiveSnapshot } from "@/domain/live";

/** Lets the Organizer choose what everyone sees beside each Player's name. */
export function LivePlayerDetailPicker({
  chosen,
  onChoose,
  options,
  pending,
}: {
  chosen: LiveSnapshot["playerDetailKeys"];
  /** Resolves to whether the server accepted the choice. */
  onChoose: (keys: string[]) => Promise<boolean>;
  options: LiveSnapshot["playerDetailOptions"];
  pending: boolean;
}) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<string[]>([]);

  return (
    <Dialog
      onOpenChange={(next) => {
        if (next) setDraft(chosen ?? []);
        setOpen(next);
      }}
      open={open}
    >
      <DialogTrigger render={<Button size="sm" variant="outline" />}>
        <ListChecks data-icon="inline-start" /> Player details
      </DialogTrigger>
      <DialogContent>
        <div className="flex flex-col gap-1">
          <DialogTitle>Player details to show</DialogTitle>
          <DialogDescription>
            Everyone in the Auction sees these beside each Player&apos;s name.
            Phone numbers are never shown.
          </DialogDescription>
        </div>
        <form
          className="flex flex-col gap-4"
          onSubmit={(event) => {
            event.preventDefault();
            // Only what is still on offer: a field may have been removed.
            const keys = options
              .map((option) => option.key)
              .filter((key) => draft.includes(key));
            void onChoose(keys).then((accepted) => accepted && setOpen(false));
          }}
        >
          <ul className="-mx-2 flex max-h-[50vh] flex-col overflow-y-auto">
            {options.map((option) => (
              <li key={option.key}>
                <label
                  className="flex min-h-10 cursor-pointer items-center gap-3 rounded-lg px-2 hover:bg-foreground/5"
                  htmlFor={`${id}-${option.key}`}
                >
                  <Checkbox
                    checked={draft.includes(option.key)}
                    id={`${id}-${option.key}`}
                    onCheckedChange={(checked) =>
                      setDraft((current) =>
                        checked
                          ? [...current, option.key]
                          : current.filter((key) => key !== option.key),
                      )
                    }
                  />
                  <span className="min-w-0 break-words">{option.label}</span>
                </label>
              </li>
            ))}
          </ul>
          <Button disabled={pending} type="submit">
            Show to everyone
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
