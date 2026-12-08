export default defineAppConfig({
  ui: {
    tv: {
      twMergeConfig: {
        extend: {
          theme: {
            spacing: [
              "space-3xs",
              "space-2xs",
              "space-xs",
              "space-s",
              "space-m",
              "space-l",
              "space-xl",
              "space-2xl",
              "space-3xl",
              "space-gutter",
            ],
            shadow: ["drop-lg", "drop-right-lg"],
            text: ["tiny"],
          },
        },
      },
    },
    colors: {
      primary: "petrol",
      secondary: "salmon",
      accent: "slate",
      success: "green",
      info: "blue",
      warning: "yellow",
      error: "red",
      neutral: "neutral",
    },
    modal: {
      slots: {
        title: "text-3xl leading-heading font-semibold",
      },
    },
    slideover: {
      slots: {
        title: "text-3xl leading-heading font-semibold",
      },
    },
    // Prose headings use the shared native heading styles.
    prose: {
      h1: {
        slots: { base: () => "" },
      },
      h2: {
        slots: { base: () => "relative" },
      },
      h3: {
        slots: { base: () => "relative" },
      },
      h4: {
        slots: { base: () => "relative" },
      },
      p: {
        base: () =>
          "font-sans text-lg leading-normal font-medium tracking-normal",
      },
    },
    button: {
      variants: {
        variant: {
          "solid-inverted":
            "bg-primary-900 dark:bg-primary-100 text-primary-100 dark:text-primary-800 hover:bg-primary-800 dark:hover:bg-primary-200 disabled:bg-primary-900 disabled:text-primary-100 aria-disabled:bg-primary-900 aria-disabled:text-primary-100 focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-secondary!",
          "ghost-inverted":
            "bg-transparent text-primary-800 dark:text-primary-100 hover:bg-primary-800/10 dark:hover:bg-primary-100/10 hover:text-primary-600 dark:hover:text-primary-200 disabled:bg-transparent disabled:text-primary-300 disabled:hover:bg-transparent aria-disabled:bg-transparent aria-disabled:text-primary-300 aria-disabled:hover:bg-transparent focus-visible:bg-transparent focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-secondary!",
        },
      },
      compoundVariants: [
        {
          color: "primary",
          variant: "solid",
          class:
            "hover:bg-btn-hover disabled:hover:bg-primary aria-disabled:hover:bg-primary focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-secondary!",
        },
        {
          color: "primary",
          variant: "outline",
          class:
            "bg-transparent text-primary ring-primary hover:bg-transparent hover:text-btn-hover hover:ring-btn-hover disabled:bg-transparent disabled:text-primary-300 disabled:ring-primary-300 disabled:hover:bg-transparent aria-disabled:bg-transparent aria-disabled:text-primary-300 aria-disabled:ring-primary-300 aria-disabled:hover:bg-transparent dark:disabled:text-primary-600 dark:disabled:ring-primary-600 dark:aria-disabled:text-primary-600 dark:aria-disabled:ring-primary-600 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-secondary!",
        },
        {
          color: "error",
          variant: "link",
          class:
            "hover:text-error-800 active:text-error-950 dark:hover:text-error-300 dark:active:text-error-100",
        },
        {
          color: "accent",
          variant: "outline",
          class:
            "bg-transparent text-accent ring-accent hover:bg-transparent hover:text-accent-hover hover:ring-accent-hover disabled:bg-transparent disabled:text-accent-300 disabled:ring-accent-300 disabled:hover:bg-transparent aria-disabled:bg-transparent aria-disabled:text-accent-300 aria-disabled:ring-accent-300 aria-disabled:hover:bg-transparent focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-secondary!",
        },
        {
          color: "primary",
          variant: "ghost",
          class:
            "bg-transparent text-primary hover:bg-transparent hover:text-btn-hover disabled:bg-transparent disabled:text-primary-300 disabled:hover:bg-transparent aria-disabled:bg-transparent aria-disabled:text-primary-300 aria-disabled:hover:bg-transparent focus-visible:bg-transparent focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-secondary!",
        },
        {
          size: "md",
          square: false,
          class: "gap-space-xs px-space-xs py-space-2xs leading-[1.3]",
        },
        {
          color: "primary",
          size: "xs",
          class: "leading-[1.3]",
        },
        {
          color: "accent",
          variant: "ghost",
          class:
            "bg-transparent text-accent hover:bg-transparent hover:text-accent-hover active:bg-transparent active:text-accent-active disabled:bg-transparent disabled:text-accent-300 disabled:opacity-100 aria-disabled:bg-transparent aria-disabled:text-accent-300 aria-disabled:opacity-100 focus-visible:bg-transparent focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-secondary!",
        },
        {
          color: "accent",
          variant: "ghost",
          size: "xl",
          class: {
            base: "gap-space-xs px-space-xs py-space-2xs text-sm leading-[1.3]",
            leadingIcon: "size-5",
            trailingIcon: "size-5",
          },
        },
        {
          color: "primary",
          variant: "ghost",
          size: "xl",
          class: {
            base: "gap-space-xs px-space-xs py-space-2xs text-sm leading-[1.3]",
            leadingIcon: "size-5",
            trailingIcon: "size-5",
          },
        },
      ],
    },
    formField: {
      slots: {
        error: "text-xs",
        hint: "text-tiny",
        help: "text-tiny",
      },
    },
    toaster: {
      slots: {
        // Below the top bar and the test site banner.
        viewport:
          "top-[calc(var(--test-site-banner-height,0px)+var(--ui-header-height)+1rem)]!",
      },
    },
    toast: {
      slots: {
        root: "ring-0",
      },
      variants: {
        color: {
          success: {
            root: "bg-success",
            icon: "text-success-on-accent",
            title: "text-success-on-accent",
            description: "text-success-on-accent",
            close: "text-success-muted-on-accent!",
          },
          info: {
            root: "bg-info",
            icon: "text-info-on-accent",
            title: "text-info-on-accent",
            description: "text-info-on-accent",
            close: "text-info-muted-on-accent!",
          },
          warning: {
            root: "bg-warning",
            icon: "text-warning-on-accent",
            title: "text-warning-on-accent",
            description: "text-warning-on-accent",
            close: "text-warning-muted-on-accent!",
          },
          error: {
            root: "bg-error",
            icon: "text-error-on-accent",
            title: "text-error-on-accent",
            description: "text-error-on-accent",
            close: "text-error-muted-on-accent!",
          },
        },
      },
    },
  },
});
