<script lang="ts" setup>
import { useEventListener, useSwipe } from "@vueuse/core";
import { panelSnapPointKey } from "~/types/injectionKeys";

import { useDrawerFooterFrame } from "./useDrawerFooterFrame";
import { useDrawerSwipeToClose } from "./useDrawerSwipeToClose";
import { useDrawerTouchGuard } from "./useDrawerTouchGuard";

const {
  hasHeader = true,
  isVisible = true,
  isDismissible = true,
  hasOwnScroller = false,
  hasCloseButton = false,
  fitsContent = false,
  hasLargeTitle = false,
  itemCount,
  isFooterExpanded = false,
  collapseLabel,
  expandLabel,
} = defineProps<{
  title: string;
  closeLabel: string;
  expandLabel: string;
  collapseLabel: string;
  hasHeader?: boolean;
  isVisible?: boolean;
  isDismissible?: boolean;
  // The content scrolls in an element of its own, e.g. below a fixed header
  hasOwnScroller?: boolean;
  // Shows a close button in the mobile drawer header
  hasCloseButton?: boolean;
  // Opens only as high as its content, as with a footer
  fitsContent?: boolean;
  // Title size of the feature info, tools and catalog drawers in Figma. The
  // other drawers keep the small title, so their first rows stay above the
  // footer when half open.
  hasLargeTitle?: boolean;
  // A change measures the content height again, opening an item does not
  itemCount?: number;
  // The footer takes the whole panel, so the drawer keeps its measured height
  isFooterExpanded?: boolean;
}>();

const emit = defineEmits<{
  close: [];
}>();

const slots = defineSlots<{
  default: () => unknown;
  footer?: () => unknown;
}>();

const isDesktop = useIsDesktop();

// For 'full' extension of the panel, stop 'a bit below the topbar' (half the topbar height),
// so a bit of the map remains visible. Some elements push the topbar down; they set their height variables.
// Leave space below for the footer.
const drawerHeight =
  "h-[calc(100%-1.5*var(--ui-header-height)-var(--test-site-banner-height,0px)-var(--ui-footer-height))]";

const defaultPartialSnapPoint = 0.75;
// With few rows the drawer opens only as high as its content
const contentSnapHeight = ref<number | null>(null);

const partialSnapPoint = computed(() =>
  contentSnapHeight.value === null
    ? defaultPartialSnapPoint
    : `${contentSnapHeight.value}px`,
);
const fullSnapPoint = 1;
// panels can either close or only shrink.
// measure for non closing panels (height - 200) :  header  + footer +  draghandle.
const minimizedSnapPoint = "200px";
const snapPoints = computed(() => {
  if (isFooterExpanded) {
    return [partialSnapPoint.value];
  }
  if (!isDismissible) {
    return [minimizedSnapPoint, partialSnapPoint.value, fullSnapPoint];
  }
  return [partialSnapPoint.value, fullSnapPoint];
});
const sharedSnapPoint = inject(
  panelSnapPointKey,
  ref<number | string | null>(null),
);

const hasSharedSnapPoint = computed(
  () =>
    sharedSnapPoint.value !== null &&
    snapPoints.value.includes(sharedSnapPoint.value),
);
// if snap points can't be inferred, this falls back to partially open
const activeSnapPoint = computed({
  get: () =>
    hasSharedSnapPoint.value ? sharedSnapPoint.value : partialSnapPoint.value,
  set: (snapPoint) => {
    // A hidden panel falls back to partial and must not overwrite the visible one
    if (isVisible) {
      sharedSnapPoint.value = snapPoint;
    }
  },
});

const snapPointBeforeFooter = ref<number | string | null>(null);

watch(
  [() => isFooterExpanded, partialSnapPoint],
  ([expanded, partial], previous) => {
    if (!expanded) {
      return;
    }
    if (!previous?.[0]) {
      snapPointBeforeFooter.value = sharedSnapPoint.value;
    }
    sharedSnapPoint.value = partial;
  },
  { immediate: true },
);

const isFullyExtended = computed(() => activeSnapPoint.value === fullSnapPoint);

// A click in another panel counts as outside, so a hidden panel must not close.
const isCurrentlyDismissible = computed(() => isDismissible && isVisible);

const resizeLabel = computed(() =>
  isFullyExtended.value ? collapseLabel : expandLabel,
);

function toggleExpanded() {
  if (isFooterExpanded) {
    return;
  }
  activeSnapPoint.value = isFullyExtended.value
    ? partialSnapPoint.value
    : fullSnapPoint;
}

const scroller = useTemplateRef<HTMLElement>("scroller");
provide(panelScrollerKey, scroller);
const footer = useTemplateRef<HTMLElement>("footer");

// The footer is outside the drawer box, so using it must not close the drawer
function keepOpenInFooter(event: Event) {
  if (footer.value?.contains(event.target as Node)) {
    event.preventDefault();
  }
}

// On a phone the bottom navigation closes while a field has the focus (main.css).
// A tap in the footer would take the focus first, so the navigation would come
// back and move the footer from under the finger before the click. The field
// keeps the focus until the click is done.
function isTyping() {
  return document.activeElement?.matches("input, textarea") ?? false;
}
function keepFocusOnTap(event: MouseEvent) {
  if (isTyping()) {
    event.preventDefault();
  }
}
function releaseFocusAfterTap() {
  if (isTyping()) {
    (document.activeElement as HTMLElement).blur();
  }
}

// iOS moves the whole page when the keyboard would cover the focused field
// (https://bugs.webkit.org/show_bug.cgi?id=176205). A fully open panel keeps
// the field above the keyboard.
useEventListener(scroller, "focusin", (focusEvent: FocusEvent) => {
  if (
    !isDesktop.value &&
    !isFooterExpanded &&
    focusEvent.target instanceof HTMLInputElement
  ) {
    activeSnapPoint.value = fullSnapPoint;
  }
});

// Escape does what the close button does. On mobile the drawer handles it itself,
// and a dialog above the panel prevents the default once it handled it.
useEventListener("keydown", (event: KeyboardEvent) => {
  if (
    event.key === "Escape" &&
    !event.defaultPrevented &&
    isDesktop.value &&
    hasHeader &&
    isVisible
  ) {
    emit("close");
  }
});

// Decide whether the panel is scrollable or not:
// - It is always scrollable on desktop (in the sidebar)
// - On mobile, it is only scrollable when fully extended
//   When only shown on the bottom of the screen swiping up actually
//   extends the panel to cover (almost) the entire screen, so we shouldn't
//   show scrollbars in that case because it is not scrollable.
const scrollerClass = computed(() => {
  if (hasOwnScroller) {
    return "flex min-h-0 flex-1 flex-col overflow-hidden";
  }
  return [
    "scroll-fade min-h-0 flex-1 overscroll-y-contain [scrollbar-gutter:stable]",
    isDesktop.value || isFullyExtended.value
      ? "overflow-y-auto"
      : "overflow-hidden",
  ];
});

// The drawer reports the footer snap point until its animation ends
function restoreFullAfterClose() {
  drawer.value?.addEventListener(
    "transitionend",
    () => {
      if (isVisible && !isDesktop.value) {
        sharedSnapPoint.value = fullSnapPoint;
      }
    },
    { once: true },
  );
}

const { drawer } = useDrawerFooterFrame(scroller, footer, contentSnapHeight, {
  isEnabled: () => (!!slots.footer || fitsContent) && !isDesktop.value,
  isVisible: () => isVisible,
  itemCount: () => itemCount,
  maxSnapHeight: () => defaultPartialSnapPoint * window.innerHeight,
  activeSnapPoint,
});

watch(
  () => isFooterExpanded,
  (expanded, wasExpanded) => {
    if (
      !expanded &&
      wasExpanded &&
      snapPointBeforeFooter.value === fullSnapPoint
    ) {
      restoreFullAfterClose();
    }
  },
);

const mayClose = () => isCurrentlyDismissible.value && !isFullyExtended.value;
const { isOpen, close: closeDrawer } = useDrawerSwipeToClose(drawer, {
  mayClose,
  partialSnapHeight: () =>
    contentSnapHeight.value ?? defaultPartialSnapPoint * window.innerHeight,
  onClose: () => emit("close"),
});

// The footer is outside the drawer box, so vaul does not get a swipe on it.
// A swipe down on the footer closes the drawer, as on the rest of the drawer.
useSwipe(footer, {
  onSwipeEnd: (_touchEvent, direction) => {
    if (direction === "down" && mayClose()) {
      closeDrawer();
    }
  },
});

useDrawerTouchGuard(scroller, {
  isEnabled: () => !isDesktop.value,
  isFullyExtended: () => isFullyExtended.value,
});
</script>

<template>
  <UDrawer
    v-if="!isDesktop"
    :open="isOpen"
    :title="title"
    v-model:activeSnapPoint="activeSnapPoint"
    :snapPoints="snapPoints"
    :dismissible="isCurrentlyDismissible"
    :close="hasCloseButton"
    :modal="false"
    :overlay="false"
    portal="#main"
    :content="{ onInteractOutside: keepOpenInFooter }"
    :ui="{
      // The drawer teleports to #main, so a v-show on a parent does not hide it.
      content: `bottom-(--ui-footer-height) z-20 ${drawerHeight} ${isVisible ? '' : 'hidden'}`,
      // vaul drags the drawer itself, so handle and header skip native swipes
      container: `min-h-0 touch-none gap-0 overflow-hidden p-0 ${slots.footer ? 'flex-none' : 'flex-1'}`,
      // The theme spaces the handle for a padded container, which this is not
      handle: 'my-2 touch-none',
      header: hasHeader ? 'px-4 py-3' : 'sr-only',
      title: `${hasLargeTitle ? 'text-base' : 'text-sm'} font-semibold text-highlighted`,
      body: 'flex min-h-0 flex-1 flex-col',
    }"
    @update:open="
      (open) => {
        if (!open) {
          isOpen = false;
          emit('close');
        }
      }
    "
  >
    <template #body>
      <button
        class="sr-only focus:not-sr-only focus:px-4 focus:py-2 focus:text-left"
        @click="toggleExpanded"
      >
        {{ resizeLabel }}
      </button>
      <div
        ref="scroller"
        data-testid="panel-scroller"
        :class="scrollerClass"
      ></div>
    </template>
  </UDrawer>

  <div v-else v-show="isVisible" class="flex min-h-0 flex-1 flex-col">
    <div
      v-if="hasHeader"
      class="flex items-center justify-between border-b border-default p-4"
    >
      <h3 class="text-sm font-semibold text-highlighted">
        {{ title }}
      </h3>
      <UButton
        color="primary"
        variant="outline"
        size="xs"
        trailing-icon="i-lucide-x"
        class="cursor-pointer text-tiny"
        data-testid="panel-close"
        @click="emit('close')"
      >
        {{ closeLabel }}
      </UButton>
    </div>
    <div
      ref="scroller"
      data-testid="panel-scroller"
      :class="scrollerClass"
    ></div>
  </div>

  <!-- Pinned above the bottom navigation outside the drawer box, so it stays
       in place while the drawer moves -->
  <Teleport v-if="slots.footer && drawer" to="#main">
    <div
      v-show="isOpen && isVisible"
      ref="footer"
      data-testid="panel-footer"
      class="fixed inset-x-0 bottom-(--ui-footer-height) z-20 bg-default"
      @mousedown="keepFocusOnTap"
      @click="releaseFocusAfterTap"
    >
      <slot name="footer" />
    </div>
  </Teleport>

  <!-- The content is rendered once and moved into the container on screen,
       so it keeps its state when the drawer and the sidebar switch. -->
  <Teleport :to="scroller" :disabled="!scroller">
    <slot />
  </Teleport>
</template>
