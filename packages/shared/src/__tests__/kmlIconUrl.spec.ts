import type { Style } from "ol/style";

import KML from "ol/format/KML";
import { Icon } from "ol/style";
import { describe, expect, it } from "vitest";

import { DEFAULT_KML_ICON_URL, safeKmlIconUrl } from "../kmlIconUrl";

describe("safeKmlIconUrl", () => {
  it.each([
    "https://example.com/icon.png",
    "http://example.com/icon.png",
    "blob:http://localhost/1234",
    "data:image/svg+xml;base64,PHN2Zy8+",
  ])("keeps the allowed icon url %s", (href) => {
    expect(safeKmlIconUrl(href)).toBe(href);
  });

  it.each([
    "javascript:alert(1)",
    "data:text/html;base64,PHNjcmlwdD5hbGVydCgxKTwvc2NyaXB0Pg==",
    "file:///etc/passwd",
    "ftp://example.com/icon.png",
  ])("replaces the icon url %s by the default icon", (href) => {
    expect(safeKmlIconUrl(href)).toBe(DEFAULT_KML_ICON_URL);
  });

  it("is applied to the icon of a style read from a KML", () => {
    const kml = `<kml xmlns="http://www.opengis.net/kml/2.2"><Placemark>
      <Style><IconStyle><Icon><href>javascript:alert(1)</href></Icon></IconStyle></Style>
      <Point><coordinates>7.4,46.9</coordinates></Point>
    </Placemark></kml>`;
    const [feature] = new KML({
      extractStyles: true,
      iconUrlFunction: safeKmlIconUrl,
    }).readFeatures(kml);

    const styles = feature?.getStyleFunction()?.(feature, 1) as Style[];
    const image = styles[0]?.getImage();
    expect(image).toBeInstanceOf(Icon);
    expect((image as Icon).getSrc()).toBe(DEFAULT_KML_ICON_URL);
  });
});
