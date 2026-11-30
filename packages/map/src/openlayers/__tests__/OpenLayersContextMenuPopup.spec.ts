import type { Map as OlMap } from "ol";
import type Overlay from "ol/Overlay";

import { mount } from "@vue/test-utils";
import { afterEach, describe, expect, it, vi } from "vitest";
import { h, nextTick, ref } from "vue";

import { createFakeOlMap } from "../../composables/__tests__/__mocks__/composables";
import OpenLayersContextMenuPopup from "../OpenLayersContextMenuPopup.vue";

interface SlotProps {
  coordinate: [number, number] | null;
  isVisible: boolean;
  close: () => void;
}

function setup() {
  const viewport = document.createElement("div");
  const { fakeMap } = createFakeOlMap({
    view: { getResolution: vi.fn(() => 1) },
    map: {
      getViewport: () => viewport,
      getEventPixel: vi.fn(() => [100, 200]),
      getCoordinateFromPixel: vi.fn(() => [2660000, 1190000]),
      addOverlay: vi.fn(),
      removeOverlay: vi.fn(),
    },
  });

  const fakeMapWithOverlays = fakeMap as typeof fakeMap & {
    addOverlay: ReturnType<typeof vi.fn>;
    removeOverlay: ReturnType<typeof vi.fn>;
  };

  const wrapper = mount(OpenLayersContextMenuPopup, {
    global: {
      provide: { olMap: ref(fakeMapWithOverlays as unknown as OlMap) },
    },
    slots: {
      default: (slotProps: SlotProps) =>
        h("div", [
          h(
            "span",
            { "data-testid": "state" },
            `${slotProps.isVisible}|${slotProps.coordinate?.join(",") ?? ""}`,
          ),
          h(
            "button",
            { "data-testid": "close", onClick: slotProps.close },
            "close",
          ),
        ]),
    },
  });

  return { wrapper, fakeMap: fakeMapWithOverlays, viewport };
}

describe("OpenLayersContextMenuPopup", () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  it("configures the overlay and opens it on right click", async () => {
    const { wrapper, fakeMap, viewport } = setup();
    const overlay = fakeMap.addOverlay.mock.calls[0]?.[0] as Overlay;

    expect(overlay.getOptions()).toMatchObject({
      positioning: "top-center",
      offset: [0, -53],
      stopEvent: true,
    });
    expect(
      (wrapper.element.parentElement as HTMLElement).style.pointerEvents,
    ).toBe("none");

    viewport.dispatchEvent(
      new MouseEvent("contextmenu", { bubbles: true, cancelable: true }),
    );
    await nextTick();

    expect(wrapper.get('[data-testid="state"]').text()).toBe(
      "true|2660000,1190000",
    );
  });

  it("closes without moving the overlay", async () => {
    const { wrapper, fakeMap, viewport } = setup();
    const overlay = fakeMap.addOverlay.mock.calls[0]?.[0] as Overlay;

    viewport.dispatchEvent(
      new MouseEvent("contextmenu", { bubbles: true, cancelable: true }),
    );
    await nextTick();
    await wrapper.get('[data-testid="close"]').trigger("click");
    await nextTick();

    expect(wrapper.get('[data-testid="state"]').text()).toBe(
      "false|2660000,1190000",
    );
    expect(overlay.getPosition()).toBeUndefined();
  });

  it("removes the overlay on unmount", () => {
    const { wrapper, fakeMap } = setup();
    const overlay = fakeMap.addOverlay.mock.calls[0]?.[0] as Overlay;

    wrapper.unmount();

    expect(fakeMap.removeOverlay).toHaveBeenCalledWith(overlay);
  });
});
