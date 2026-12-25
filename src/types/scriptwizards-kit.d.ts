import type { DetailedHTMLProps, HTMLAttributes } from 'react';

type CustomElementProps<T = HTMLElement> = DetailedHTMLProps<HTMLAttributes<T>, T> & {
  class?: string;
};

declare module 'react' {
  namespace JSX {
    interface IntrinsicElements {
      'kit-chassis': CustomElementProps;
      'kit-well': CustomElementProps;
      'kit-vfd': CustomElementProps;
      'kit-glabel': CustomElementProps;
      'kit-led': CustomElementProps & {
        color?: 'green' | 'amber' | 'red' | 'accent';
        on?: boolean | string;
      };
      'kit-meter-bar': CustomElementProps & {
        level?: number | string;
        peak?: number | string;
        segments?: number | string;
      };
    }
  }
}

export {};
