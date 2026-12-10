// A real GetFeatureInfo answer of geodienste.ch (MapServer GML), Nutzungsplanung.
// The polygon is cut to its first 4 points to keep the file small.
// at 2'686'563 / 1'284'950 in LV95, fetched 2026-12-09
export default `<?xml version="1.0" encoding="UTF-8"?>

<msGMLOutput 
	 xmlns:gml="http://www.opengis.net/gml"
	 xmlns:xlink="http://www.w3.org/1999/xlink"
	 xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">
	<grundnutzung_layer>
	<gml:name>Grundnutzung</gml:name>
		<grundnutzung_feature>
			<gml:boundedBy>
				<gml:Box srsName="EPSG:2056">
					<gml:coordinates>2684832.984000,1283449.805000 2687514.054000,1286972.556000</gml:coordinates>
				</gml:Box>
			</gml:boundedBy>
			<wkb_geometry>
			<gml:Polygon srsName="EPSG:2056">
			  <gml:outerBoundaryIs>
			    <gml:LinearRing>
			      <gml:coordinates>2686506.567000,1285193.784000 2686491.393000,1285214.289000 2686467.438000,1285245.913000 2686448.825000,1285267.745000 2686506.567000,1285193.784000</gml:coordinates>
			    </gml:LinearRing>
			  </gml:outerBoundaryIs>
			</gml:Polygon>
			</wkb_geometry>
			<Publiziert_ab>2020-01-07</Publiziert_ab>
			<Publiziert_bis></Publiziert_bis>
			<Rechtsstatus>inKraft</Rechtsstatus>
			<Bemerkungen></Bemerkungen>
			<Code_Typ_kommunal>sh.ber.431.1.45</Code_Typ_kommunal>
			<Bezeichnung_Typ_kommunal>Wald</Bezeichnung_Typ_kommunal>
			<Code_Typ_kantonal>431.1</Code_Typ_kantonal>
			<Bezeichnung_Typ_kantonal>Wald</Bezeichnung_Typ_kantonal>
			<Code_Hauptnutzung>44</Code_Hauptnutzung>
			<Bezeichnung_Hauptnutzung>Wald</Bezeichnung_Hauptnutzung>
			<Kanton>SH</Kanton>
			<Dokument>{&quot;Dokumente&quot; : [{&quot;Typ&quot; : &quot;Rechtsvorschrift&quot;, &quot;Titel&quot; : &quot;Bauordnung Beringen&quot;, &quot;Link&quot; : &quot;https://data.geo.sh.ch/oereb/Beringen_006_RE_1.pdf&quot;, &quot;Abkuerzung&quot; : &quot;BauO&quot;, &quot;OffizielleNr&quot; : &quot;701.100&quot;, &quot;NurInGemeinde&quot; : null, &quot;AuszugIndex&quot; : 25, &quot;Rechtsstatus&quot; : &quot;inKraft&quot;, &quot;PubliziertAb&quot; : &quot;2020-01-07&quot;, &quot;PubliziertBis&quot; : null}, {&quot;Typ&quot; : &quot;Hinweis&quot;, &quot;Titel&quot; : &quot;Zonenplan Gemeindegebiet 1:6000&quot;, &quot;Link&quot; : &quot;https://data.geo.sh.ch/oereb/BER_006_PL_2.pdf&quot;, &quot;Abkuerzung&quot; : null, &quot;OffizielleNr&quot; : &quot;1/14&quot;, &quot;NurInGemeinde&quot; : null, &quot;AuszugIndex&quot; : 25, &quot;Rechtsstatus&quot; : &quot;inKraft&quot;, &quot;PubliziertAb&quot; : &quot;2020-01-07&quot;, &quot;PubliziertBis&quot; : null}, {&quot;Typ&quot; : &quot;Hinweis&quot;, &quot;Titel&quot; : &quot;Zonenplan Baugebiet Beringen 1:2500&quot;, &quot;Link&quot; : &quot;https://data.geo.sh.ch/oereb/BER_006_PL_3.pdf&quot;, &quot;Abkuerzung&quot; : null, &quot;OffizielleNr&quot; : &quot;1/14&quot;, &quot;NurInGemeinde&quot; : null, &quot;AuszugIndex&quot; : 25, &quot;Rechtsstatus&quot; : &quot;inKraft&quot;, &quot;PubliziertAb&quot; : &quot;2020-01-07&quot;, &quot;PubliziertBis&quot; : null}, {&quot;Typ&quot; : &quot;Hinweis&quot;, &quot;Titel&quot; : &quot;Zonenplan Baugebiet Guntmadingen 1:2000&quot;, &quot;Link&quot; : &quot;https://data.geo.sh.ch/oereb/BER_006_PL_4.pdf&quot;, &quot;Abkuerzung&quot; : null, &quot;OffizielleNr&quot; : &quot;1/14&quot;, &quot;NurInGemeinde&quot; : null, &quot;AuszugIndex&quot; : 25, &quot;Rechtsstatus&quot; : &quot;inKraft&quot;, &quot;PubliziertAb&quot; : &quot;2020-01-07&quot;, &quot;PubliziertBis&quot; : null}, {&quot;Typ&quot; : &quot;Rechtsvorschrift&quot;, &quot;Titel&quot; : &quot;Revision der Nutzungsplanung 2018 (Integration von Guntmadingen)&quot;, &quot;Link&quot; : &quot;https://data.geo.sh.ch/oereb/BER_006_EN_1.pdf&quot;, &quot;Abkuerzung&quot; : null, &quot;OffizielleNr&quot; : &quot;1/14&quot;, &quot;NurInGemeinde&quot; : null, &quot;AuszugIndex&quot; : 25, &quot;Rechtsstatus&quot; : &quot;inKraft&quot;, &quot;PubliziertAb&quot; : &quot;2020-01-07&quot;, &quot;PubliziertBis&quot; : null}]}</Dokument>
		</grundnutzung_feature>
	</grundnutzung_layer>
</msGMLOutput>
`;
