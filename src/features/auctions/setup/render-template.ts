import type { ReactNode } from "react";

/**
 * Renders a TanStack header or cell template by calling it.
 *
 * `flexRender` mounts the template as a component, so its identity decides
 * whether React keeps the DOM. These tables rebuild their columns whenever a
 * save starts or finishes, which made every cell remount: an open list closed,
 * keyboard focus fell back to the page, and a chosen file was lost. Calling the
 * template keeps the elements in place. Templates must therefore not use hooks.
 */
export function renderTemplate<TContext extends object>(
  template: ((context: TContext) => unknown) | string | undefined,
  context: TContext,
): ReactNode {
  return (
    typeof template === "function" ? template(context) : template
  ) as ReactNode;
}
