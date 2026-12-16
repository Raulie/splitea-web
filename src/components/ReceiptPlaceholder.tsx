import { Show } from "solid-js";
import { ReceiptIconGlyph } from "./ReceiptInfoCard";

export function ReceiptPlaceholder(props: { loading: boolean; class?: string }) {
  return (
    <span
      class={`flex items-center justify-center bg-ios-card text-ios-label-tertiary ${props.class ?? ""}`}
      aria-busy={props.loading || undefined}
    >
      <Show when={props.loading} fallback={<ReceiptIconGlyph size={34} />}>
        <ReceiptSpinner size={22} />
      </Show>
    </span>
  );
}

export function ReceiptSpinner(props: { size: number }) {
  return (
    <span
      class="inline-block rounded-full shrink-0"
      style={{
        width: `${props.size}px`,
        height: `${props.size}px`,
        border: "2px solid var(--ios-toast-spinner-base)",
        "border-top-color": "var(--ios-toast-spinner-arc)",
        animation: "ios-pill-spin 700ms linear infinite",
      }}
      aria-hidden="true"
    />
  );
}
