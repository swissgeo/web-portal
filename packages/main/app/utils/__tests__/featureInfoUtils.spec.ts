import type { LayerSource } from "@swissgeo/feature";

import { getUrlTemplate, readGml } from "~/utils/featureInfoUtils";
import { describe, expect, it } from "vitest";

import geodiensteGml from "./fixtures/getFeatureInfo_geodienste_npl";
import geodiensteTwoLayersGml from "./fixtures/getFeatureInfo_geodienste_npl_two_layers";

const UUID = "layer-1";
const LAYER_ID = "ch.test.layer";
const EXTERNAL_ID = "ch.test.external";
const BASE_URL = "https://example.test/MapServer";
const TEMPLATE = `${BASE_URL}/${EXTERNAL_ID}/{featureId}/htmlPopup?lang={lang}`;

function makeSource(overrides: Partial<LayerSource> = {}): LayerSource {
  return {
    layerUuid: UUID,
    origin: { kind: "dataset", datasetId: LAYER_ID },
    layerName: null,
    ...overrides,
  };
}

describe("getUrlTemplate", () => {
  it("delegates to P2 and builds the template for a geoadmin:features source", () => {
    expect(
      getUrlTemplate(
        makeSource({
          getFeatureInfoInformation: {
            protocol: "geoadmin:features",
            baseUrl: BASE_URL,
            externalId: EXTERNAL_ID,
          },
        }),
      ),
    ).toBe(TEMPLATE);
  });

  it("builds the template for the ogc:api3features protocol (ticket safeguard)", () => {
    expect(
      getUrlTemplate(
        makeSource({
          getFeatureInfoInformation: {
            protocol: "ogc:api3features",
            baseUrl: BASE_URL,
            externalId: EXTERNAL_ID,
          },
        }),
      ),
    ).toBe(TEMPLATE);
  });

  it("returns undefined when the source has no feature info", () => {
    expect(getUrlTemplate(makeSource())).toBeUndefined();
  });

  it("returns undefined when the protocol is not identify-capable", () => {
    expect(
      getUrlTemplate(
        makeSource({
          getFeatureInfoInformation: {
            protocol: "ogc:wms",
            baseUrl: BASE_URL,
          },
        }),
      ),
    ).toBeUndefined();
  });

  it("returns undefined when there is no baseUrl to build the template from", () => {
    expect(
      getUrlTemplate(
        makeSource({
          getFeatureInfoInformation: {
            protocol: "geoadmin:features",
            baseUrl: undefined,
          },
        }),
      ),
    ).toBeUndefined();
  });

  it("returns undefined for pre-resolved features (P1 wins, no template)", () => {
    expect(
      getUrlTemplate(
        makeSource({
          getFeatureInfoInformation: {
            protocol: "geoadmin:features",
            baseUrl: BASE_URL,
          },
          preResolvedFeatures: [
            {
              type: "Feature",
              id: 1,
              geometry: { type: "Point", coordinates: [0, 0] },
              properties: {},
            },
          ],
        }),
      ),
    ).toBeUndefined();
  });
});

describe("readGml", () => {
  it("reads the object and its polygon from a geodienste.ch GML answer", () => {
    const { features } = readGml(geodiensteGml);

    expect(features).toHaveLength(1);
    const properties = features![0]!.properties!;
    expect(properties).toMatchObject({
      Rechtsstatus: "inKraft",
      Bezeichnung_Hauptnutzung: "Wald",
      Kanton: "SH",
    });
    // An empty attribute is no empty row, and the bounding box is no attribute
    expect(properties.Publiziert_bis).toBeUndefined();
    expect(properties).not.toHaveProperty("boundedBy");
    // The answer is in the request CRS (LV95), like the JSON answers
    const geometry = features![0]!.geometry as {
      type: string;
      coordinates: number[][][];
    };
    expect(geometry.type).toBe("Polygon");
    const [east, north] = geometry.coordinates[0]![0]!;
    expect(east).toBeGreaterThan(2_480_000);
    expect(north).toBeGreaterThan(1_070_000);
  });

  it("labels the objects with the title of their layer, numbered when there are several", () => {
    const { features } = readGml(geodiensteTwoLayersGml);

    expect(features!.map(({ label }) => label)).toEqual([
      "Grundnutzung 1",
      "Grundnutzung 2",
      "Überlagernde Nutzungsplaninhalte (flächenbezogene Festlegungen)",
    ]);
    // The title is no attribute of the object
    expect(features![0]!.properties).toEqual({
      Rechtsstatus: "inKraft",
      Kanton: "SH",
    });
    expect(features!.every(({ geometry }) => geometry)).toBe(true);
  });

  it("reads the objects of a layer without a title, with no label", () => {
    const { features } = readGml(
      geodiensteGml.replace("<gml:name>Grundnutzung</gml:name>", ""),
    );

    expect(features).toHaveLength(1);
    expect(features![0]!.label).toBeUndefined();
  });
});
