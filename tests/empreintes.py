"""Calculer les empreintes des fichiers exportés depuis l’index Git."""
import argparse
import hashlib
import io
import json
from pathlib import Path
import subprocess
import tarfile

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("--verifier", action="store_true")
args = parser.parse_args()
root = Path(__file__).resolve().parents[1]
tree = subprocess.check_output(["git", "write-tree"], cwd=root, text=True).strip()
data = subprocess.check_output(["git", "archive", tree], cwd=root)
sums = {}
with tarfile.open(fileobj=io.BytesIO(data)) as archive:
    for member in archive:
        if member.isdir() or member.name == "empreintes.json":
            continue
        if not member.isfile():
            raise SystemExit("Type de fichier inattendu " + member.name)
        sums[member.name] = hashlib.sha256(archive.extractfile(member).read()).hexdigest()
dest = root / "empreintes.json"
rendu = json.dumps(sums, sort_keys=True, indent=2) + "\n"
if args.verifier:
    if dest.read_text() != rendu:
        raise SystemExit("Empreintes à actualiser")
else:
    dest.write_text(rendu)
