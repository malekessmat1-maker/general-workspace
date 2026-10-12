import type { DetailedHTMLProps, HTMLAttributes } from "react";

// Apple's <apple-pay-button> web component (from apple-pay-sdk.js).
declare module "react" {
  namespace JSX {
    interface IntrinsicElements {
      "apple-pay-button": DetailedHTMLProps<
        HTMLAttributes<HTMLElement>,
        HTMLElement
      > & {
        buttonstyle?: "black" | "white" | "white-outline";
        type?: string;
        locale?: string;
      };
    }
  }
}
