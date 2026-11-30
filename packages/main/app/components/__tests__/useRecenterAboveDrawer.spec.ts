import type { MapClickEvent } from "@swissgeo/map";

import { beforeEach, describe, expect, it, vi } from "vitest";

import { useRecenterAboveDrawer } from "@/components/featuresinfo/useRecenterAboveDrawer";

const { positionStore } = vi.hoisted(() => ({
  positionStore: {
    center: [2600000, 1200000],
    resolution: 2,
    rotation: 0,
    projection: {
      bounds: {
        lowerX: 2420000,
        upperX: 2900000,
        lowerY: 1030000,
        upperY: 1350000,
      },
    },
    setCenter: vi.fn(),
  },
}));

vi.mock("@swissgeo/map", () => ({
  usePositionStore: () => positionStore,
}));

function tapAt(pixelY: number) {
  useRecenterAboveDrawer().recenterAboveDrawer(
    { pixel: [100, pixelY] } as MapClickEvent,
    0,
  );
}

describe("useRecenterAboveDrawer", () => {
  beforeEach(() => {
    positionStore.setCenter.mockClear();
    vi.stubGlobal("innerHeight", 800);
  });

  it("leaves the map alone when the tapped point stays visible above the drawer", () => {
    tapAt(100);

    expect(positionStore.setCenter).not.toHaveBeenCalled();
  });

  it("moves a point below the drawer top to the middle of the map above it", () => {
    // The drawer top is at 400 px, so the point at 600 px moves up to 200 px
    tapAt(600);

    expect(positionStore.setCenter).toHaveBeenCalledWith([2600000, 1199200], {
      name: "feature-info-recenter",
    });
  });
});
