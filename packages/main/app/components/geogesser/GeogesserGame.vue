<script setup lang="ts">
/**
 * Geogesser: a hidden game that the search text "geoguessinggame" opens. A small map
 * shows an aerial image of a random Swiss place. The user places a guess on the
 * main map and validates it. The zoom buttons show more or less of the area,
 * but zooming out costs points.
 */
import type { Layer } from "@swissgeo/layers";
import type { Dataset } from "@swissgeo/ogc";
import type MapBrowserEvent from "ol/MapBrowserEvent";
import type { Ref } from "vue";

import { LV95 } from "@swissgeo/coordinates";
import {
  getLV95ViewConfig,
  getLV95WMTSTileGrid,
} from "@swissgeo/coordinates/ol";
import { makeServerLayer, useLayerStore } from "@swissgeo/layers";
import { Map as OlMap, View } from "ol";
import { boundingExtent } from "ol/extent";
import Feature from "ol/Feature";
import { LineString, Point } from "ol/geom";
import { Tile as TileLayer, Vector as VectorLayer } from "ol/layer";
import { Vector as VectorSource, XYZ } from "ol/source";
import { Circle, Fill, Stroke, Style, Text } from "ol/style";
import { useI18n } from "vue-i18n";

import type { GeogesserDifficulty } from "@/utils/geogesser";

import { AVAILABLE_BACKGROUNDS } from "@/components/sidebar/backgroundSelector/constants";
import {
  GEOGESSER_DIFFICULTIES,
  GEOGESSER_MAX_ZOOM_INS,
  GEOGESSER_MAX_ZOOM_OUTS,
  GEOGESSER_ROUND_SECONDS,
  formatGeogesserDistance,
  geogesserDistance,
  geogesserPhotoResolution,
  geogesserScore,
  geogesserZoomPenalty,
  pickGeogesserTarget,
} from "@/utils/geogesser";

type Round = {
  name: string;
  target: [number, number];
  zoomLevel: number;
  maxZoomOut: number;
  secondsLeft: number;
  guess?: number[];
  distance?: number;
  score?: number;
};

const SWISSIMAGE_URL =
  "https://wmts.geo.admin.ch/1.0.0/ch.swisstopo.swissimage/default/current/2056/{z}/{x}/{y}.jpeg";
// the photo is 264 px wide: the w-72 (288 px) panel minus the p-3 padding
const PHOTO_WIDTH_PX = 264;

const { locale, t } = useI18n();
const geogesserStore = useGeogesserStore();
const layerStore = useLayerStore();
const catalogItemsUrl = useCatalogItemsUrl();
const olMap = inject<Ref<OlMap | undefined>>("olMap");
const photoElement = useTemplateRef<HTMLElement>("photo");

const difficulty = ref<GeogesserDifficulty>("medium");
const difficultyItems = computed(() =>
  Object.keys(GEOGESSER_DIFFICULTIES).map((value) => ({
    value,
    label: t(`geogesser.${value}`),
  })),
);
const round = ref<Round>(newRound());
const totalScore = ref(0);
const pendingGuess = ref<number[] | undefined>();
const isFinished = computed(() => round.value.score !== undefined);
const canZoomIn = computed(
  () => round.value.zoomLevel > -GEOGESSER_MAX_ZOOM_INS,
);
const canZoomOut = computed(
  () => round.value.zoomLevel < GEOGESSER_MAX_ZOOM_OUTS,
);
const zoomPenaltyPercent = computed(() =>
  Math.round(geogesserZoomPenalty(round.value.maxZoomOut) * 100),
);

function newRound(): Round {
  const { name, coordinate } = pickGeogesserTarget();
  return {
    name,
    target: coordinate,
    zoomLevel: 0,
    maxZoomOut: 0,
    secondsLeft: GEOGESSER_ROUND_SECONDS,
  };
}

function photoResolution(): number {
  return geogesserPhotoResolution(
    GEOGESSER_DIFFICULTIES[difficulty.value].width,
    PHOTO_WIDTH_PX,
    round.value.zoomLevel,
  );
}

// The photo map has no interactions: the user must not pan or zoom it for free
const photoView = new View({
  ...getLV95ViewConfig(),
  center: round.value.target,
  resolution: photoResolution(),
});
let photoMap: OlMap | undefined;

const satelliteLayer = shallowRef<Layer>();
let satelliteLoad: Promise<Layer> | undefined;
let previousBackground: Layer | null | undefined;
let isDisposed = false;

function loadSatelliteLayer(): Promise<Layer> {
  satelliteLoad ??= (async () => {
    const url = new URL(catalogItemsUrl(AVAILABLE_BACKGROUNDS.swissimage));
    url.searchParams.set("lang", locale.value);
    const dataset: Dataset = await $fetch(url.toString());
    return makeServerLayer(dataset);
  })().catch((error: unknown) => {
    satelliteLoad = undefined;
    throw error;
  });
  return satelliteLoad;
}

async function applySatelliteBackground() {
  try {
    const layer = satelliteLayer.value ?? (await loadSatelliteLayer());
    if (isDisposed) {
      return;
    }
    satelliteLayer.value = layer;
    layerStore.setBackground(layer);
  } catch {
    // the current background stays if the satellite layer cannot be loaded
  }
}

function restoreBackground() {
  if (previousBackground === undefined) {
    return;
  }
  // do not override a background that the user chose during the game
  if (layerStore.backgroundLayer === satelliteLayer.value) {
    layerStore.setBackground(previousBackground);
  }
}

onMounted(() => {
  previousBackground = layerStore.backgroundLayer;
  void applySatelliteBackground();
  photoMap = new OlMap({
    target: photoElement.value ?? undefined,
    controls: [],
    interactions: [],
    layers: [
      new TileLayer({
        source: new XYZ({
          url: SWISSIMAGE_URL,
          projection: LV95.epsg,
          tileGrid: getLV95WMTSTileGrid(),
        }),
      }),
    ],
    view: photoView,
  });
});

const TARGET_COLOR = "#16a34a";
const GUESS_COLOR = "#2563eb";
// the panel covers the right side of the map: the result must not be under it
const RESULT_PADDING = [100, 340, 100, 100];

function labelText(text: string, offsetY = -22): Text {
  return new Text({
    text,
    offsetY,
    font: "bold 14px sans-serif",
    fill: new Fill({ color: "#111827" }),
    // a box, so that the label stays readable over the map labels
    backgroundFill: new Fill({ color: "#ffffff" }),
    backgroundStroke: new Stroke({ color: "#111827", width: 1 }),
    padding: [2, 6, 2, 6],
  });
}

function pointStyle(color: string, label: string): Style {
  return new Style({
    image: new Circle({
      radius: 8,
      fill: new Fill({ color }),
      stroke: new Stroke({ color: "#ffffff", width: 3 }),
    }),
    text: labelText(label),
  });
}

const guessSource = new VectorSource();
const guessLayer = new VectorLayer({ source: guessSource, zIndex: 999 });

function showGuess(guess: number[]) {
  guessSource.clear();
  const guessFeature = new Feature(new Point(guess));
  guessFeature.setStyle(pointStyle(GUESS_COLOR, t("geogesser.your_guess")));
  guessSource.addFeature(guessFeature);
}

// The result shows where the place is, where the user clicked, and the
// distance between them on the line
const resultSource = new VectorSource();
const resultLayer = new VectorLayer({ source: resultSource, zIndex: 1000 });

function showResult(
  target: number[],
  guess: number[] | undefined,
  distance: number | undefined,
) {
  resultSource.clear();
  const targetFeature = new Feature(new Point(target));
  targetFeature.setStyle(pointStyle(TARGET_COLOR, round.value.name));
  resultSource.addFeature(targetFeature);
  if (guess && distance !== undefined) {
    const guessFeature = new Feature(new Point(guess));
    guessFeature.setStyle(pointStyle(GUESS_COLOR, t("geogesser.your_guess")));
    const lineFeature = new Feature(new LineString([guess, target]));
    lineFeature.setStyle(
      new Style({
        stroke: new Stroke({ color: "#111827", width: 3, lineDash: [8, 6] }),
        text: labelText(formatGeogesserDistance(distance), 0),
      }),
    );
    resultSource.addFeatures([lineFeature, guessFeature]);
  }
  olMap?.value
    ?.getView()
    .fit(boundingExtent(guess ? [guess, target] : [target]), {
      padding: RESULT_PADDING,
      maxZoom: 8,
      duration: 500,
    });
}

function setZoomLevel(zoomLevel: number) {
  round.value.zoomLevel = zoomLevel;
  photoView.setResolution(photoResolution());
}

function zoomIn() {
  if (canZoomIn.value) {
    setZoomLevel(round.value.zoomLevel - 1);
  }
}

function zoomOut() {
  if (!canZoomOut.value) {
    return;
  }
  setZoomLevel(round.value.zoomLevel + 1);
  round.value.maxZoomOut = Math.max(
    round.value.maxZoomOut,
    round.value.zoomLevel,
  );
}

function finish(guess: number[] | undefined) {
  if (isFinished.value) {
    return;
  }
  pendingGuess.value = undefined;
  guessSource.clear();
  const { target, maxZoomOut } = round.value;
  if (guess) {
    const distance = geogesserDistance(guess, target);
    round.value.guess = guess;
    round.value.distance = distance;
    round.value.score = geogesserScore(
      distance,
      maxZoomOut,
      GEOGESSER_DIFFICULTIES[difficulty.value].factor,
    );
  } else {
    round.value.score = 0;
  }
  totalScore.value += round.value.score;
  showResult(target, guess, round.value.distance);
}

function validateGuess() {
  if (pendingGuess.value) {
    finish(pendingGuess.value);
  }
}

function restart() {
  resultSource.clear();
  guessSource.clear();
  pendingGuess.value = undefined;
  round.value = newRound();
  photoView.setCenter(round.value.target);
  photoView.setResolution(photoResolution());
  void applySatelliteBackground();
}

// a new level starts a new round, so that nobody changes the level mid-round
watch(difficulty, restart);

const timer = setInterval(() => {
  if (isFinished.value) {
    return;
  }
  round.value.secondsLeft -= 1;
  if (round.value.secondsLeft <= 0) {
    finish(pendingGuess.value);
  }
}, 1000);

function onMapClick(event: MapBrowserEvent) {
  if (isFinished.value) {
    return;
  }
  pendingGuess.value = event.coordinate.slice(0, 2);
  showGuess(pendingGuess.value);
}

watch(
  () => olMap?.value,
  (map) => {
    if (!map) {
      return;
    }
    const targetElement = map.getTargetElement();
    const previousCursor = targetElement?.style.cursor;
    if (targetElement) {
      targetElement.style.cursor = "crosshair";
    }
    map.addLayer(guessLayer);
    map.addLayer(resultLayer);
    map.on("singleclick", onMapClick);
    return () => {
      map.un("singleclick", onMapClick);
      map.removeLayer(guessLayer);
      map.removeLayer(resultLayer);
      if (targetElement) {
        targetElement.style.cursor = previousCursor ?? "";
      }
    };
  },
  { immediate: true },
);

onBeforeUnmount(() => {
  isDisposed = true;
  clearInterval(timer);
  olMap?.value?.un("singleclick", onMapClick);
  olMap?.value?.removeLayer(guessLayer);
  olMap?.value?.removeLayer(resultLayer);
  photoMap?.setTarget(undefined);
  restoreBackground();
});
</script>

<template>
  <UCard
    data-testid="geogesser"
    class="absolute top-4 right-4 z-20 w-72 shadow-lg"
    :ui="{ body: 'p-3 sm:p-3', header: 'p-3 sm:p-3' }"
  >
    <template #header>
      <div class="flex items-center justify-between gap-2">
        <span class="font-semibold">{{ t("geogesser.title") }}</span>
        <span class="text-sm tabular-nums">
          {{ t("geogesser.total", { points: totalScore }) }}
        </span>
        <UButton
          icon="i-lucide-x"
          color="neutral"
          variant="ghost"
          size="sm"
          :aria-label="t('geogesser.close')"
          data-testid="geogesser-close"
          @click="geogesserStore.close()"
        />
      </div>
    </template>

    <div class="mb-2 flex items-center gap-2">
      <USelect
        v-model="difficulty"
        :items="difficultyItems"
        :aria-label="t('geogesser.difficulty')"
        size="sm"
        class="w-full"
        data-testid="geogesser-difficulty"
      />
      <UPopover mode="hover" enable-touch :content="{ side: 'bottom' }">
        <UButton
          icon="i-lucide-info"
          color="neutral"
          variant="ghost"
          size="sm"
          :aria-label="t('geogesser.info')"
          data-testid="geogesser-difficulty-info"
        />
        <template #content>
          <div class="max-w-64 space-y-1 p-3 text-xs">
            <p class="font-semibold">{{ t("geogesser.level_info") }}</p>
            <p>{{ t("geogesser.level_info_easy") }}</p>
            <p>{{ t("geogesser.level_info_medium") }}</p>
            <p>{{ t("geogesser.level_info_hard") }}</p>
            <p>{{ t("geogesser.level_info_zoom") }}</p>
          </div>
        </template>
      </UPopover>
    </div>

    <div class="relative">
      <div
        ref="photo"
        data-testid="geogesser-photo"
        class="aspect-square w-full overflow-hidden rounded bg-neutral-200"
      />
      <div
        class="pointer-events-none absolute inset-0 flex items-center justify-center"
        role="img"
        :aria-label="t('geogesser.target_marker')"
      >
        <UIcon
          name="i-lucide-crosshair"
          class="size-7 text-white drop-shadow-[0_0_2px_rgba(0,0,0,0.9)]"
        />
      </div>
      <div class="absolute top-1 right-1 flex flex-col gap-1">
        <UButton
          icon="i-lucide-plus"
          color="neutral"
          variant="solid"
          size="xs"
          :disabled="!canZoomIn"
          :aria-label="t('geogesser.zoom_in')"
          data-testid="geogesser-zoom-in"
          @click="zoomIn"
        />
        <UButton
          icon="i-lucide-minus"
          color="neutral"
          variant="solid"
          size="xs"
          :disabled="!canZoomOut"
          :aria-label="t('geogesser.zoom_out')"
          data-testid="geogesser-zoom-out"
          @click="zoomOut"
        />
      </div>
    </div>

    <div class="mt-2 flex items-center justify-between text-sm">
      <span data-testid="geogesser-time" class="tabular-nums">
        {{ t("geogesser.time_left", { seconds: round.secondsLeft }) }}
      </span>
      <span
        v-if="round.maxZoomOut > 0"
        class="flex items-center gap-2 tabular-nums"
      >
        <span data-testid="geogesser-zoom-level">
          {{ t("geogesser.zoom_out_used", { count: round.maxZoomOut }) }}
        </span>
        <span data-testid="geogesser-penalty" class="font-medium text-error">
          {{ t("geogesser.round_penalty", { percent: zoomPenaltyPercent }) }}
        </span>
      </span>
    </div>

    <p v-if="!isFinished" class="mt-2 text-sm">
      {{
        pendingGuess ? t("geogesser.guess_placed") : t("geogesser.instructions")
      }}
    </p>
    <div v-else data-testid="geogesser-result" class="mt-2">
      <template v-if="round.distance !== undefined">
        <p class="text-2xl font-bold tabular-nums">
          {{ formatGeogesserDistance(round.distance) }}
        </p>
        <p class="text-sm">
          {{ t("geogesser.result", { name: round.name, points: round.score }) }}
        </p>
      </template>
      <p v-else class="text-sm">
        {{ t("geogesser.time_up", { name: round.name }) }}
      </p>
    </div>

    <div class="mt-3 flex gap-2">
      <UButton
        v-if="!isFinished"
        icon="i-lucide-check"
        size="sm"
        class="flex-1 justify-center"
        :disabled="!pendingGuess"
        data-testid="geogesser-validate"
        @click="validateGuess"
      >
        {{ t("geogesser.validate") }}
      </UButton>
      <UButton
        icon="i-lucide-rotate-ccw"
        size="sm"
        :class="{ 'flex-1 justify-center': isFinished }"
        data-testid="geogesser-restart"
        @click="restart"
      >
        {{ isFinished ? t("geogesser.next_round") : t("geogesser.new_place") }}
      </UButton>
    </div>
  </UCard>
</template>
