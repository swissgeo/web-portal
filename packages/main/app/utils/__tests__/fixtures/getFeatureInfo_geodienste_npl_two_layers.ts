// A GetFeatureInfo answer of geodienste.ch (MapServer GML), Nutzungsplanung, with two layers.
// Based on the answer at 2'690'000 / 1'284'000 in LV95, fetched 2026-12-15. Cut to two
// objects and one object, with few attributes and the same short polygon for all.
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
					<gml:coordinates>2689900.000000,1283980.000000 2689993.000000,1284092.000000</gml:coordinates>
				</gml:Box>
			</gml:boundedBy>
			<wkb_geometry>
			<gml:Polygon srsName="EPSG:2056">
			  <gml:outerBoundaryIs>
			    <gml:LinearRing>
			      <gml:coordinates>2689991.712000,1284034.680000 2689993.491000,1284043.448000 2689982.703000,1284044.953000 2689991.712000,1284034.680000</gml:coordinates>
			    </gml:LinearRing>
			  </gml:outerBoundaryIs>
			</gml:Polygon>
			</wkb_geometry>
			<Rechtsstatus>inKraft</Rechtsstatus>
			<Kanton>SH</Kanton>
		</grundnutzung_feature>
		<grundnutzung_feature>
			<gml:boundedBy>
				<gml:Box srsName="EPSG:2056">
					<gml:coordinates>2689900.000000,1283980.000000 2689993.000000,1284092.000000</gml:coordinates>
				</gml:Box>
			</gml:boundedBy>
			<wkb_geometry>
			<gml:Polygon srsName="EPSG:2056">
			  <gml:outerBoundaryIs>
			    <gml:LinearRing>
			      <gml:coordinates>2689991.712000,1284034.680000 2689993.491000,1284043.448000 2689982.703000,1284044.953000 2689991.712000,1284034.680000</gml:coordinates>
			    </gml:LinearRing>
			  </gml:outerBoundaryIs>
			</gml:Polygon>
			</wkb_geometry>
			<Rechtsstatus>inKraft</Rechtsstatus>
			<Kanton>SH</Kanton>
		</grundnutzung_feature>
	</grundnutzung_layer>
	<ueberlagernde_nutzungsplaninhalte_flaechenbezogene_festlegungen_layer>
	<gml:name>Überlagernde Nutzungsplaninhalte (flächenbezogene Festlegungen)</gml:name>
		<ueberlagernde_nutzungsplaninhalte_flaechenbezogene_festlegungen_feature>
			<gml:boundedBy>
				<gml:Box srsName="EPSG:2056">
					<gml:coordinates>2689900.000000,1283980.000000 2689993.000000,1284092.000000</gml:coordinates>
				</gml:Box>
			</gml:boundedBy>
			<wkb_geometry>
			<gml:Polygon srsName="EPSG:2056">
			  <gml:outerBoundaryIs>
			    <gml:LinearRing>
			      <gml:coordinates>2689991.712000,1284034.680000 2689993.491000,1284043.448000 2689982.703000,1284044.953000 2689991.712000,1284034.680000</gml:coordinates>
			    </gml:LinearRing>
			  </gml:outerBoundaryIs>
			</gml:Polygon>
			</wkb_geometry>
			<Rechtsstatus>inKraft</Rechtsstatus>
			<Kanton>SH</Kanton>
		</ueberlagernde_nutzungsplaninhalte_flaechenbezogene_festlegungen_feature>
	</ueberlagernde_nutzungsplaninhalte_flaechenbezogene_festlegungen_layer>
</msGMLOutput>
`;
