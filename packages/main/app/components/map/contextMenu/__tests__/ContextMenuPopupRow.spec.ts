import { mount } from "@vue/test-utils";
import ContextMenuPopupRow from "~/components/map/contextMenu/ContextMenuPopupRow.vue";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { copyMock, copied } = await vi.hoisted(async () => {
  const { ref } = await import("vue");
  return {
    copyMock: vi.fn(),
    copied: ref(false),
  };
});

vi.mock("@vueuse/core", () => ({
  useClipboard: () => ({ copy: copyMock, copied }),
}));

const UButtonStub = {
  name: "UButton",
  props: [
    "to",
    "icon",
    "size",
    "color",
    "variant",
    "square",
    "trailingIcon",
    "ui",
  ],
  template: `
    <a v-if="to" data-testid="label-link" :href="to" v-bind="$attrs">
      <slot />
    </a>
    <button v-else data-testid="copy-button" v-bind="$attrs">
      <slot />
    </button>
  `,
};

function mountRow(props: { label: string; value: string; labelLink?: string }) {
  return mount(ContextMenuPopupRow, {
    props,
    global: { stubs: { UButton: UButtonStub } },
  });
}

describe("ContextMenuPopupRow", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    copied.value = false;
  });

  it("renders a plain label and copies the value", async () => {
    const wrapper = mountRow({ label: "Coordinates", value: "2'600'000" });

    expect(wrapper.text()).toContain("Coordinates");
    expect(wrapper.text()).toContain("2'600'000");
    expect(wrapper.find('[data-testid="label-link"]').exists()).toBe(false);

    await wrapper.get('[data-testid="copy-button"]').trigger("click");

    expect(copyMock).toHaveBeenCalledWith("2'600'000");
  });

  it("renders a linked label", () => {
    const wrapper = mountRow({
      label: "Elevation",
      value: "500m",
      labelLink: "https://example.test/elevation",
    });

    expect(wrapper.get('[data-testid="label-link"]').attributes("href")).toBe(
      "https://example.test/elevation",
    );
    expect(wrapper.text()).toContain("Elevation");
  });

  it("shows the copied state", () => {
    copied.value = true;
    const wrapper = mountRow({ label: "Coordinates", value: "2'600'000" });

    expect(wrapper.findAllComponents(UButtonStub).at(-1)?.props("icon")).toBe(
      "i-lucide-check",
    );
    expect(wrapper.get('[data-testid="copy-button"]').classes()).toContain(
      "text-success",
    );
  });
});
