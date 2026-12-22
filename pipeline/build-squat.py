# /// script
# requires-python = ">=3.12,<3.14"
# dependencies = ["numpy==2.5.5", "opensim==4.6"]
# ///
"""Evaluate the OpenCap squat example. Run uv run pipeline/build-squat.py.

Only display VTPs and model evaluation code are shared with the other
trials. No pose, length, scale, force or anthropometric data are shared.
"""

from pathlib import Path
from runpy import run_path
from types import SimpleNamespace
from xml.etree import ElementTree as ET

import numpy as np

tools = SimpleNamespace(**run_path(str(Path(__file__).with_name("build-running.py"))))
g = tools.g
REV = "72b5416bf6172fe3d9b42b01e1a02252362b20fc"
RAW = "https://raw.githubusercontent.com/opencap-org/opencap-processing/" + REV + "/"
MODEL = "Moco/models/LaiArnoldModified2017_contacts.osim"
KIN = "Moco/exampleSquat/squats1_videoAndMocap.mot"
WORKFLOW = "Moco/exampleSquat/exampleSquat.m"
PINS = {
    "LICENSE.md": "c71d239df91726fc519c6eb72d318ec65820627232b2f796219e87dcf35d0ab4",
    MODEL: "a83169c1ca7e38ebb6a1689d17ae58fe98c72f091fedd4b6ac7cbcc1c644c163",
    KIN: "2ac8d4f9e0ea31cef3ff4075e9b4433501055099171feda907fa9f1b21c09257",
    WORKFLOW: "1cfbb8cdefd9fe0ae0ba1866a03f10256b8827f6c4281f954beb18ee63136f74",
    "Moco/README.md": "017ceedfe229b671985b5fd6d02caa917a01ba3fa7534ed99666b537c385d043",
}
CREDIT = "Stanford University and the Authors. OpenCap example by Ong, Falisse and Uhlrich. Rajagopal et al. and OpenSim display geometry."


def build():
    registered = tools.authority("opencap-squat", REV)
    display = tools.authority("opensim-walk", g.REV)
    cache = g.ROOT / "pipeline/.cache/squat"
    inputs = tools.download(cache, RAW, PINS)
    source = ET.parse(cache / MODEL)
    visual_inputs = tools.visual_inputs(source, 81, g.GEOMETRY_PIN)
    # The example author chose these two standing poses for a complete squat.
    code = (cache / WORKFLOW).read_text()
    for token in ["initialTime = 1.70;", "finalTime = 3.20;", Path(KIN).name, Path(MODEL).name]:
        g.check(token in code, token)
    grid = np.arange(170, 321) / 100
    positions = tools.samples(cache / KIN, grid)
    scene = tools.rig(cache / MODEL, positions)
    g.check(len(scene[2]) == 33, "Unexpected free coordinates")
    visuals, frames, meta = tools.evaluate(
        scene,
        source,
        cache / MODEL,
        positions,
        Path(KIN).name,
        None,
        g.MUSCLE,
        g.ARM_CANDIDATES,
        CREDIT,
        81,
        "squat",
    )
    meta.update(
        {
            "id": "squat",
            "title": "Squat",
            **registered,
            "fps": 100,
            "inputBase": RAW,
            "inputs": inputs,
            "displaySource": {
                **display,
                "inputBase": g.RAW,
                "inputs": visual_inputs,
                "role": "OpenSim visual geometry, display convention and notices only.",
            },
            "papers": {
                "openCap": "https://doi.org/10.1371/journal.pcbi.1011462",
                **{k: g.PAPERS[k] for k in ("humanModel", "highFlexion", "openSim", "momentArm", "moco")},
            },
            "method": "One squat from an OpenCap inverse kinematics table. Body poses and musculotendon geometry are evaluated with the example's own OpenSim model.",
            "limits": [
                "A 1.5 s excerpt sampled at 100 Hz. The first and last poses differ. Replay restarts the excerpt.",
                "These are fitted coordinates. Raw video, marker observations, force plates, EMG and joint torques are unavailable in this example.",
                "The supplied model defines scale and mass. Subject identity, measured height and measured mass are unconfirmed. The head and torso move together and the wrists are welded.",
                "The two dependent knee columns have different numerical units from the header. The model supplies their values through its own 1:1 constraints.",
                "The model includes contact elements. No contact dynamics or muscle activation simulation was performed. Ground contact and load are unknown.",
            ],
            "transformations": [
                "Keep all 151 inverse kinematics samples in the exampleSquat.m time interval, inclusive. The source table has 801 samples. No additional filtering, toe welding, interpolation or optimal control.",
                "Use the supplied scaled model. Convert independent angles from degrees to radians for OpenSim, keep translations in metres and apply both 1:1 knee constraints. Exclude dependent beta columns from the plots.",
                "Fetch only the 81 matching VTPs, display convention and notices from the separately pinned opensim-core release. No walking or running coordinates, scales or forces enter this package.",
            ],
        }
    )
    tools.publish(meta, visuals, frames, "squat.json", cache / "LICENSE.md")


if __name__ == "__main__":
    build()
