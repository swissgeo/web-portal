import { mockNuxtImport } from "@nuxt/test-utils/runtime";
import { mount } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { beforeEach, describe, expect, it, vi } from "vitest";

import IndexPage from "../index.vue";

const mocks = vi.hoisted(() => ({
  navigateTo: vi.fn(),
  trackEvent: vi.fn(),
}));

mockNuxtImport("useMatomo", () => () => ({ trackEvent: mocks.trackEvent }));
mockNuxtImport("navigateTo", () => mocks.navigateTo);
mockNuxtImport("useLocalePath", () => () => (name: string) => `/de/${name}`);
mockNuxtImport("useI18n", () => () => ({ t: (key: string) => key }));
mockNuxtImport("useCmsUrl", () => () => ({ cmsUrl: () => "" }));
mockNuxtImport("useSeoMeta", () => vi.fn());
mockNuxtImport("useRuntimeConfig", () => () => ({ public: {} }));

function render() {
  // Only the cards and the search emit the clicks under test, so the rest is stubbed
  return mount(IndexPage, {
    shallow: true,
    global: {
      stubs: {
        UPageCard: {
          props: ["title"],
          emits: ["click"],
          template: `<button :data-testid="title" @click="$emit('click')" />`,
        },
        TopbarSearch: {
          emits: ["selected", "coordinates-detected"],
          template: `<div><button data-testid="search-result" @click="$emit('selected')" /><button data-testid="search-coordinates" @click="$emit('coordinates-detected')" /></div>`,
        },
        ClientOnly: { template: "<slot />" },
      },
    },
  });
}

beforeEach(() => {
  setActivePinia(createPinia());
  mocks.navigateTo.mockClear();
  mocks.trackEvent.mockClear();
});

describe("landing page", () => {
  it.each`
    target                           | action
    ${"landing.cards.map.title"}     | ${"Map tile"}
    ${"landing.cards.catalog.title"} | ${"Catalog tile"}
    ${"search-result"}               | ${"Search to map"}
    ${"search-coordinates"}          | ${"Search to map"}
  `("tracks $action and opens the map", async ({ target, action }) => {
    await render().get(`[data-testid="${target}"]`).trigger("click");

    expect(mocks.trackEvent).toHaveBeenCalledExactlyOnceWith(
      "Landing page",
      action,
    );
    expect(mocks.navigateTo).toHaveBeenCalledWith("/de/map");
  });
});
