"""Rebuild the Malawi teaching subset from the pinned public openwashdata CSV."""

import csv
import hashlib
import io
import json
import math
import sys
from pathlib import Path

REV = "fc1ea95987bcf4175c3ef65e9f54179162efdf42"
SOURCE = (
    f"https://raw.githubusercontent.com/openwashdata/boreholeforensicspumpingtest/{REV}/"
    "inst/extdata/boreholeforensicspumpingtest.csv"
)
SHA256 = "234168126182dbef71477a3a7fe5b259ce00e9c5a58c25dc0aa3a62d00b14235"


def build(raw):
    if hashlib.sha256(raw).hexdigest() != SHA256:
        raise ValueError(
            "Unexpected source version. Recheck schema, flags and licence."
        )
    records = []
    for index, row in enumerate(csv.DictReader(io.StringIO(raw.decode())), 1):
        if (
            row["type_of_waterpoint"] != "Borehole or tubewell"
            or row["type_of_test"] != "Step Drawdown"
            or row["pumping_test_possible"] != "Yes"
            or row["max_pumping_rate"] == "NA"
        ):
            continue
        rate = float(row["max_pumping_rate"])
        if rate <= 0:
            continue
        lat, lon = float(row["latitude"]), float(row["longitude"])
        # Explicit spherical equidistant cylindrical grid. The datum is unknown.
        x = 6371000 * math.cos(math.radians(-14)) * math.radians(lon - 34)
        y = 6371000 * math.radians(lat + 14)
        records.append(
            {
                "sourceRow": index,
                "latitude": lat,
                "longitude": lon,
                "x": round(x),
                "y": round(y),
                "discharge": rate,
                "passed": row["borehole_passed"],
                "stabilised": row["water_level_stabilised"],
            }
        )
    return {
        "source": SOURCE,
        "sha256": SHA256,
        "doi": "https://doi.org/10.5281/zenodo.15800110",
        "credit": "E. Mhango, F. Paterson & P. Kumpukwe · BASEFlow / openwashdata v0.1.1",
        "license": "CC BY 4.0",
        "licenseUrl": "https://creativecommons.org/licenses/by/4.0/",
        "changes": "Positive maximum pumping rates (L/s) from possible borehole/tubewell step tests. Source rows numbered from 1 excluding header. Selected fields, local grid added.",
        "coordinates": "Published lat/lon rounded to 0.01 degree, datum unspecified. Approximate local metres, origin 34 E 14 S, spherical equidistant cylindrical, standard parallel 14 S, radius 6371000 m.",
        "records": records,
    }


if __name__ == "__main__":
    data = build(Path(sys.argv[1]).read_bytes())
    out = Path(__file__).resolve().parents[1] / "docs/data/malawi.json"
    out.write_text(
        json.dumps(data, ensure_ascii=False, separators=(",", ":")) + "\n",
        encoding="utf8",
    )
