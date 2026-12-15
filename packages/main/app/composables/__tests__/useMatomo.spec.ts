import { mockNuxtImport } from "@nuxt/test-utils/runtime";
import { mount } from "@vue/test-utils";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { defineComponent, h, KeepAlive, nextTick, ref } from "vue";

import { useMatomo } from "../useMatomo";

const mocks = vi.hoisted(() => ({
  matomo: { url: "", siteId: "" },
}));

mockNuxtImport("useRuntimeConfig", () => () => ({
  public: { matomo: mocks.matomo },
}));

function mountWithMatomo(options?: Parameters<typeof useMatomo>[0]) {
  let matomo!: ReturnType<typeof useMatomo>;
  mount(
    defineComponent({
      setup() {
        matomo = useMatomo(options);
        return () => null;
      },
    }),
  );
  return matomo;
}

describe("useMatomo", () => {
  let queue: unknown[][];

  beforeEach(() => {
    vi.restoreAllMocks();
    queue = [];
    window._paq = queue;
    document.head.innerHTML = "";
    mocks.matomo.url = "https://matomo.test";
    mocks.matomo.siteId = "42";
  });

  it("configures the tracker before it adds the script once", () => {
    let queueAtScriptInsert: unknown[][] = [];
    const append = document.head.append.bind(document.head);
    vi.spyOn(document.head, "append").mockImplementation((...nodes) => {
      queueAtScriptInsert = [...queue];
      append(...nodes);
    });

    mountWithMatomo();
    mountWithMatomo();

    const scripts = document.head.querySelectorAll("script");
    expect(scripts).toHaveLength(1);
    expect(scripts[0]?.src).toBe("https://matomo.test/matomo.js");
    expect(queueAtScriptInsert).toEqual([
      ["setTrackerUrl", "https://matomo.test/matomo.php"],
      ["setSiteId", "42"],
      ["enableLinkTracking"],
      ["setCustomUrl", window.location.href],
      ["trackPageView"],
    ]);
  });

  it("tracks an event", () => {
    const { trackEvent } = mountWithMatomo();

    trackEvent("Landing page", "Map tile");

    expect(queue.at(-1)).toEqual(["trackEvent", "Landing page", "Map tile"]);
  });

  it("tracks a page view when the cached page is shown again", async () => {
    const isShown = ref(true);
    mount(
      defineComponent({
        setup() {
          return () =>
            h(KeepAlive, null, [
              isShown.value
                ? h(
                    defineComponent({
                      setup() {
                        useMatomo();
                        return () => null;
                      },
                    }),
                  )
                : null,
            ]);
        },
      }),
    );

    isShown.value = false;
    await nextTick();
    isShown.value = true;
    await nextTick();

    expect(
      queue.filter(([command]) => command === "trackPageView"),
    ).toHaveLength(2);
  });

  it("tracks the page URL without the query", () => {
    window.history.replaceState(null, "", "/de/map?state=abc");

    mountWithMatomo({ isQueryTracked: false });

    expect(queue).toContainEqual([
      "setCustomUrl",
      `${window.location.origin}/de/map`,
    ]);
  });

  it("does nothing without a site ID", () => {
    delete window._paq;
    mocks.matomo.siteId = "";

    const { trackEvent } = mountWithMatomo();
    trackEvent("Landing page", "Map tile");

    expect(document.head.querySelector("script")).toBeNull();
    expect(window._paq).toBeUndefined();
  });
});
