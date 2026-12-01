import type { ContextMenuRow } from "~/types/contextMenu";

import { mockNuxtImport } from "@nuxt/test-utils/runtime";
import { mount } from "@vue/test-utils";
import ContextMenuPopupPosition from "~/components/map/contextMenu/ContextMenuPopupPosition.vue";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { rows, isLoading, useContextMenuPositionMock } = await vi.hoisted(
  async () => {
    const { ref } = await import("vue");
    const rows = ref<ContextMenuRow[]>([]);
    const isLoading = ref(false);
    const useContextMenuPositionMock = vi.fn(() => ({ rows, isLoading }));
    return { rows, isLoading, useContextMenuPositionMock };
  },
);

mockNuxtImport("useContextMenuPosition", () => useContextMenuPositionMock);

const stubs = {
  USkeleton: {
    name: "USkeleton",
    template: `<div data-testid="skeleton" />`,
  },
  MapContextMenuPopupRow: {
    name: "MapContextMenuPopupRow",
    props: ["label", "labelLink", "value"],
    template: `<div data-testid="row" />`,
  },
};

function mountPosition() {
  return mount(ContextMenuPopupPosition, {
    props: { coordinate: [2600000, 1200000] },
    global: { stubs },
  });
}

describe("ContextMenuPopupPosition", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    rows.value = [];
    isLoading.value = false;
  });

  it("renders loading skeletons", () => {
    isLoading.value = true;
    const wrapper = mountPosition();

    expect(wrapper.findAll('[data-testid="skeleton"]')).toHaveLength(18);
    expect(wrapper.findAll('[data-testid="row"]')).toHaveLength(0);
  });

  it("renders rows and forwards their data", () => {
    rows.value = [
      {
        label: "Coordinates",
        value: "2'600'000 / 1'200'000",
        labelLink: "https://example.test/coordinates",
      },
    ];
    const wrapper = mountPosition();
    const row = wrapper.getComponent({ name: "MapContextMenuPopupRow" });

    expect(row.props()).toEqual({
      label: "Coordinates",
      value: "2'600'000 / 1'200'000",
      labelLink: "https://example.test/coordinates",
    });
    expect(useContextMenuPositionMock).toHaveBeenCalledOnce();
  });
});
