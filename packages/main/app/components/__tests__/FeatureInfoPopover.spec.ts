import type * as vueuse from "@vueuse/core";

import { mockNuxtImport } from "@nuxt/test-utils/runtime";
import { mount } from "@vue/test-utils";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { defineComponent, h, nextTick, ref } from "vue";

import FeatureInfoPopover from "../featuresinfo/FeatureInfoPopover.vue";

// t is mocked so the tests do not depend on translation updates;
const mockedT = vi.fn((key: string) => `t:${key}`);

mockNuxtImport("useI18n", () => {
  return () => ({ t: mockedT });
});

const { useDraggableSpy } = vi.hoisted(() => ({
  useDraggableSpy: vi.fn(),
}));

// Partial mock: reka-ui (via @nuxt/ui) also imports @vueuse/core. We need to keep most of the module intact
vi.mock("@vueuse/core", async (importOriginal) => {
  const actual = await importOriginal<typeof vueuse>();
  return {
    ...actual,
    useDraggable: useDraggableSpy,
  };
});

const FeatureInfoStub = defineComponent({
  name: "FeatureInfo",
  setup() {
    return () =>
      h("div", { class: "feature-info-stub", "data-testid": "feature-info" });
  },
});

const UAlertStub = defineComponent({
  name: "UAlert",
  emits: ["update:open"],
  setup(_, { slots, emit }) {
    return () =>
      h("div", { class: "alert-stub" }, [
        h("div", { class: "alert-title" }, slots.title?.() ?? []),
        h("button", {
          type: "button",
          "data-slot": "close",
          onClick: () => emit("update:open", false),
        }),
        h("div", { class: "alert-description" }, slots.description?.() ?? []),
      ]);
  },
});

function mountPopover(y = ref(200)) {
  useDraggableSpy.mockReturnValue({
    style: ref<Record<string, string>>({}),
    y,
  });
  return mount(FeatureInfoPopover, {
    global: {
      stubs: {
        UAlert: UAlertStub,
        FeatureInfo: FeatureInfoStub,
      },
    },
  });
}

describe("FeatureInfoPopover.vue", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("renders the shell inside the alert body", () => {
    const wrapper = mountPopover();

    expect(
      wrapper.find(".alert-description [data-testid='feature-info']").exists(),
    ).toBe(true);
  });

  it("shows the translated title in the header", () => {
    const wrapper = mountPopover();

    expect(
      wrapper.find("[data-testid='feature-info-popover-header']").text(),
    ).toContain("t:featureInfo.popupTitle");
  });

  it("emits close when the close button is clicked", async () => {
    const wrapper = mountPopover();

    const closeButton = wrapper.find("[data-slot='close']");
    expect(closeButton.exists()).toBe(true);
    await closeButton.trigger("click");

    expect(wrapper.emitted("close")).toHaveLength(1);
  });

  it("grows down to a gap above the footer, also after a drag", async () => {
    const y = ref(200);
    const wrapper = mountPopover(y);
    const alert = wrapper.findComponent({ name: "UAlert" });

    expect(alert.attributes("style")).toContain(
      "max(12rem, calc(100dvh - 200px - var(--ui-footer-height) - 1rem))",
    );
    y.value = 350;
    await nextTick();
    expect(alert.attributes("style")).toContain(
      "max(12rem, calc(100dvh - 350px - var(--ui-footer-height) - 1rem))",
    );
  });

  describe("drag wiring", () => {
    it("is configured with the fixed default position and the header handle", () => {
      mountPopover();

      const [targetRef, options] = useDraggableSpy.mock.calls[0]!;
      expect(targetRef).toBeDefined();
      expect(options.initialValue).toEqual({ x: 400, y: 200 });
      expect(options.handle).toBeDefined();
    });

    it("does not arm a drag when the pointerdown targets a header button", () => {
      mountPopover();

      const options = useDraggableSpy.mock.calls[0]![1]!;
      const onStart = options.onStart as (
        _position: { x: number; y: number },
        _event: PointerEvent,
      ) => false | void;

      const buttonTarget = document.createElement("button");
      const spanInButton = document.createElement("span");
      buttonTarget.append(spanInButton);
      const buttonEvent = {
        target: spanInButton,
      } as unknown as PointerEvent;

      expect(onStart({ x: 0, y: 0 }, buttonEvent)).toBe(false);
    });

    it("arms a drag when the pointerdown targets the header itself", () => {
      mountPopover();

      const options = useDraggableSpy.mock.calls[0]![1]!;
      const onStart = options.onStart as (
        _position: { x: number; y: number },
        _event: PointerEvent,
      ) => false | void;

      const headerEvent = {
        target: document.createElement("span"),
      } as unknown as PointerEvent;

      expect(onStart({ x: 0, y: 0 }, headerEvent)).toBeUndefined();
    });
  });
});
