"""Canonical seed dataset of 5 real yachts with authentic specs and coastal coordinates."""
from typing import Any

SEED_YACHTS: list[dict[str, Any]] = [
    {
        "slug": "azimut-98-enigma",
        "name": "Azimut 98 Leonardo 'Enigma'",
        "builder": "Azimut Yachts",
        "model": "98 Leonardo",
        "category": "Motor Yacht",
        "year": 2021,
        "lengthMeters": 29.9,
        "lengthFeet": 98,
        "beamMeters": 6.8,
        "draftMeters": 2.0,
        "cabins": 4,
        "guests": 10,
        "crew": 4,
        "cruisingSpeedKnots": 26,
        "maxSpeedKnots": 32,
        "dailyRateEur": 9800,
        "homePort": "Port Hercule, Monaco",
        "region": "French Riviera",
        "coordinates": {
            "latitude": 43.7295,
            "longitude": 7.4380,
        },
        "imageUrl": "/images/yachts/azimut-98-enigma.jpg",
        "imageAttribution": "Wikimedia Commons — Azimut 98 Leonardo 'Enigma'",
        "tagline": "Italian planing hull performance with sweeping Riviera deck lounges.",
        "description": (
            "Designed by Stefano Righini, the Azimut 98 Leonardo pairs sculptural Italian "
            "exterior lines with a bright, open-plan main salon and expansive aft sunpad. "
            "Twin MTU engines propel her smoothly along the Cote d'Azur from Monaco to "
            "Saint-Tropez, making her ideal for high-tempo coastal cruising and VIP entertaining."
        ),
        "highlights": [
            "Zero-speed fin stabilizers",
            "Jacuzzi on flybridge deck",
            "Hydraulic swim platform & Seabobs",
            "Full-beam master suite",
        ],
    },
    {
        "slug": "lagoon-620-aegean",
        "name": "Lagoon 620 'Aegean Horizon'",
        "builder": "Lagoon Catamarans",
        "model": "Lagoon 620",
        "category": "Catamaran",
        "year": 2022,
        "lengthMeters": 18.9,
        "lengthFeet": 62,
        "beamMeters": 10.0,
        "draftMeters": 1.55,
        "cabins": 5,
        "guests": 10,
        "crew": 3,
        "cruisingSpeedKnots": 10,
        "maxSpeedKnots": 14,
        "dailyRateEur": 4600,
        "homePort": "Gouvia Marina, Corfu, Greece",
        "region": "Ionian Sea",
        "coordinates": {
            "latitude": 39.6550,
            "longitude": 19.8950,
        },
        "imageUrl": "/images/yachts/lagoon-620-aegean.jpg",
        "imageAttribution": "Wikimedia Commons — Lagoon 620 Cruising Catamaran",
        "tagline": "Wide-beam oceanic catamaran engineered for effortless island hopping.",
        "description": (
            "With a 10-meter beam and twin-hull stability, the Lagoon 620 delivers apartment-scale "
            "living spaces across her flybridge, forward trampoline lounge, and shaded aft cockpit. "
            "Moored in Corfu for Ionian voyages toward Paxos and Kefalonia, she offers quiet solar-assisted "
            "anchoring and shallow-draft access to secluded coves."
        ),
        "highlights": [
            "10.0m ultra-stable twin-hull beam",
            "Solar array & silent lithium night bank",
            "5 en-suite guest staterooms",
            "Diving compressor & paddleboards",
        ],
    },
    {
        "slug": "sunseeker-130-solaris",
        "name": "Sunseeker 130 Sport 'Solaris'",
        "builder": "Sunseeker International",
        "model": "130 Sport Yacht",
        "category": "Superyacht",
        "year": 2023,
        "lengthMeters": 40.0,
        "lengthFeet": 131,
        "beamMeters": 8.09,
        "draftMeters": 2.7,
        "cabins": 5,
        "guests": 12,
        "crew": 8,
        "cruisingSpeedKnots": 18,
        "maxSpeedKnots": 25,
        "dailyRateEur": 18500,
        "homePort": "Port Adriano, Mallorca, Spain",
        "region": "Balearic Islands",
        "coordinates": {
            "latitude": 39.4750,
            "longitude": 2.4550,
        },
        "imageUrl": "/images/yachts/sunseeker-130-solaris.jpg",
        "imageAttribution": "Wikimedia Commons — Sunseeker 130 Sport Yacht",
        "tagline": "Tri-deck British flagship with beach club garage and Balearic range.",
        "description": (
            "Commanding 40 meters of sleek naval architecture, the Sunseeker 130 Sport Yacht "
            "accommodates 12 guests across five opulent staterooms supported by an 8-person crew. "
            "Her fold-down beach club, skydeck bar, and tender garage transform anchorages off "
            "Mallorca and Ibiza into private floating resorts."
        ),
        "highlights": [
            "Dedicated 8-member professional crew",
            "Fold-out beach club & jet tender",
            "Tri-deck dining for 12 guests",
            "Long-range Balearic cruising capability",
        ],
    },
    {
        "slug": "beneteau-oceanis-43-sailfin",
        "name": "Beneteau Oceanis 43 'Sailfin'",
        "builder": "Beneteau",
        "model": "Oceanis 43",
        "category": "Sailing Yacht",
        "year": 2020,
        "lengthMeters": 13.1,
        "lengthFeet": 43,
        "beamMeters": 4.12,
        "draftMeters": 2.0,
        "cabins": 4,
        "guests": 8,
        "crew": 2,
        "cruisingSpeedKnots": 7.5,
        "maxSpeedKnots": 9.5,
        "dailyRateEur": 1450,
        "homePort": "ACI Marina, Split, Croatia",
        "region": "Adriatic Sea",
        "coordinates": {
            "latitude": 43.4750,
            "longitude": 16.4150,
        },
        "imageUrl": "/images/yachts/beneteau-oceanis-43-sailfin.jpg",
        "imageAttribution": "Wikimedia Commons — Beneteau Oceanis 43 'Sailfin'",
        "tagline": "Agile Berret-Racoupeau sloop crafted for authentic Dalmatian wind passages.",
        "description": (
            "Pure wind-powered elegance on the Adriatic: the Beneteau Oceanis 43 balances crisp "
            "helm responsiveness with a generous dual-wheel cockpit and sunlit mahogany interior. "
            "Departing Split for Hvar, Vis, and Korcula, she is available skippered or bareboat "
            "for certified sailors."
        ),
        "highlights": [
            "Dual helm stations & furling mainsail",
            "Bimini & sprayhood cockpit protection",
            "Skippered or bareboat charter option",
            "Low-emission wind propulsion",
        ],
    },
    {
        "slug": "princess-30m-lady-beatrice",
        "name": "Princess 30M 'Lady Beatrice'",
        "builder": "Princess Yachts",
        "model": "30M Motor Yacht",
        "category": "Flybridge Yacht",
        "year": 2022,
        "lengthMeters": 30.4,
        "lengthFeet": 100,
        "beamMeters": 7.05,
        "draftMeters": 2.06,
        "cabins": 5,
        "guests": 10,
        "crew": 5,
        "cruisingSpeedKnots": 20,
        "maxSpeedKnots": 26,
        "dailyRateEur": 11200,
        "homePort": "Vieux-Port, Cannes, France",
        "region": "French Riviera",
        "coordinates": {
            "latitude": 43.5350,
            "longitude": 7.0150,
        },
        "imageUrl": "/images/yachts/princess-30m-lady-beatrice.jpg",
        "imageAttribution": "Wikimedia Commons — Princess 30M 'Lady Beatrice' in Cannes",
        "tagline": "Refined flybridge sanctuary with panoramic main-deck master glazing.",
        "description": (
            "Built in Plymouth and berthed in the heart of Cannes, the Princess 30M combines "
            "composite hull efficiency with bespoke walnut joinery and floor-to-ceiling saloon windows. "
            "Her expansive flybridge hosts al-fresco dining, twin wetbars, and uninterrupted views "
            "across the Bay of Cannes and the Lerins Islands."
        ),
        "highlights": [
            "Panoramic main-deck master suite",
            "Electro-hydraulic passerelle & garage",
            "Twin stabilizers underway & at anchor",
            "Bespoke Riviera chef galley",
        ],
    },
]
