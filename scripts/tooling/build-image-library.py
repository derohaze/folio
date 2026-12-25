"""Download the attributed Commons photographs listed below. Requires curl and Pillow."""
import hashlib
import io
import json
import subprocess
import urllib.parse
from pathlib import Path
from PIL import Image, ImageOps

ROOT = Path(__file__).resolve().parents[2]
DEST = ROOT / "public" / "image-library"
# Licenses and authors are recorded from each linked Commons file page.
PHOTOS = [
    ("Karnak03.JPG", "Karnak Temple", "معبد الكرنك", "Rowan", "Public domain"),
    ("Giza-pyramids.JPG", "Giza pyramids", "أهرامات الجيزة", "Robster1983", "CC0"),
    ("Temple de Philae.jpg", "Philae Temple", "معبد فيلة", "Sandy74", "Public domain"),
    ("LuxorTemple1.jpg", "Luxor Temple at night", "معبد الأقصر", "Spitfire ch", "Public domain"),
    ("LuxorTemple03.jpg", "Luxor Temple", "معبد الأقصر", "Asta", "Public domain"),
    ("Abu Simbel Egypt 1.jpg", "Abu Simbel", "أبو سمبل", "Karelj", "Public domain"),
    ("Siwa oasis in Egypt (2007-05-095) (869634463).jpg", "Siwa Oasis", "واحة سيوة", "Argenberg", "CC BY 2.0"),
    ("Siwa Oasis homes (May 2007).jpg", "Siwa Oasis homes", "بيوت واحة سيوة", "Argenberg", "CC BY 2.0"),
    ("Souk Khan elKhalili.JPG", "Khan el-Khalili", "خان الخليلي", "Bruno Menetrier", "Public domain"),
    ("Alexandria at Night.jpg", "Alexandria at night", "الإسكندرية", "Wikimedia Commons contributor", "Public domain"),
    ("Aswan from the Nile River, Aswan, AG, EGY (48025398411).jpg", "Aswan Nile", "أسوان النيل", "Warren LeMay", "CC0"),
    ("White Desert, Egypt.jpg", "White Desert", "الصحراء البيضاء", "Wikimedia Commons contributor", "CC BY 4.0"),
    ("Sphinx.jpg", "Great Sphinx", "أبو الهول", "Mabdalla", "Public domain"),
    ("02010 06002 Sphinx Temple of Giza.jpg", "Sphinx and pyramid", "أبو الهول والهرم", "Silar", "CC0"),
    ("Egyptian Museum in the Cairo.JPG", "Egyptian Museum", "المتحف المصري", "Farkasgergely", "Public domain"),
    ("Edfu Temple.JPG", "Edfu Temple", "معبد إدفو", "Kevin Gabbert", "Public domain"),
    ("Egyptian Museum (272).jpg", "Egyptian Museum objects", "آثار المتحف المصري", "Wikimedia Commons contributor", "CC0"),
]

def main():
    DEST.mkdir(parents=True, exist_ok=True)
    records = []
    for filename, en, ar, author, license_name in PHOTOS:
        name = filename.replace(" ", "_")
        digest = hashlib.md5(name.encode()).hexdigest()
        url = "https://upload.wikimedia.org/wikipedia/commons/" + digest[0] + "/" + digest[:2] + "/" + urllib.parse.quote(name)
        try:
            raw = subprocess.check_output(["curl.exe", "-fsSL", "--max-time", "30", url], stderr=subprocess.DEVNULL)
            image = ImageOps.exif_transpose(Image.open(io.BytesIO(raw))).convert("RGB")
            image.thumbnail((1600, 1200))
            output = digest[:16] + ".jpg"
            image.save(DEST / output, "JPEG", quality=86, optimize=True)
            license_url = {"CC0":"https://creativecommons.org/publicdomain/zero/1.0/",
                "CC BY 2.0":"https://creativecommons.org/licenses/by/2.0/",
                "CC BY 4.0":"https://creativecommons.org/licenses/by/4.0/"}.get(license_name, "")
            records.append({"id":digest[:16], "file":output, "tags":[en, ar, "Egypt", "مصر"],
                "author":author, "license":license_name, "licenseUrl":license_url,
                "source":"https://commons.wikimedia.org/wiki/File:" + urllib.parse.quote(name),
                "width":image.width, "height":image.height, "modified":"Resized and JPEG encoded"})
        except Exception as error:
            print(filename, "unavailable", type(error).__name__, flush=True)
    (DEST / "index.json").write_text(json.dumps(records, ensure_ascii=False, indent=2), encoding="utf-8")
    print("Saved", len(records), "licensed images", flush=True)

if __name__ == "__main__":
    main()
