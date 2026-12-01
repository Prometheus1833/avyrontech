"""Generate a local two-sided CMYK raster proof for a 90 x 50 mm landscape card."""
import argparse
import hashlib
import os
import tempfile
from io import BytesIO
from pathlib import Path

from PIL import Image, ImageCms, ImageOps
import pypdfium2
import zxingcpp
from pypdf import PdfReader, PdfWriter
from pypdf.generic import ArrayObject, DecodedStreamObject, DictionaryObject, NameObject, NumberObject, RectangleObject, TextStringObject
from reportlab.lib.units import mm
from reportlab.lib.utils import ImageReader
from reportlab.pdfgen.canvas import Canvas

PRESET = "printurionline-card-90x50-landscape-proof-v1"
WIDTH, HEIGHT, BLEED, DPI = 96, 56, 3, 300


def generate(front, back, profile_file, output, assume_srgb=False, qr_sha256=None):
    if profile_file.stat().st_size > 8_000_000:
        raise ValueError("ICC profile too large")
    profile_bytes = profile_file.read_bytes()
    target = ImageCms.ImageCmsProfile(BytesIO(profile_bytes))
    if target.profile.xcolor_space.strip() != "CMYK":
        raise ValueError("A CMYK output profile is required")
    pdf = BytesIO()
    canvas = Canvas(pdf, pagesize=(WIDTH * mm, HEIGHT * mm), pageCompression=1)
    for path in (front, back):
        if path.stat().st_size > 20_000_000:
            raise ValueError("Artwork exceeds the proof processor size limit")
        with Image.open(path, formats=("JPEG", "PNG")) as source:
            if source.width * source.height > 15_000_000:
                raise ValueError("Artwork exceeds the proof processor pixel limit")
            if source.mode != "RGB" or "transparency" in source.info:
                raise ValueError("Supply flattened RGB artwork")
            image = ImageOps.exif_transpose(source)
            if min(image.width * 25.4 / WIDTH, image.height * 25.4 / HEIGHT) < DPI:
                raise ValueError("Artwork resolution below 300 dpi at bleed size")
            if abs(image.width - image.height * WIDTH / HEIGHT) > 2:
                raise ValueError("Artwork must include bleed in the 96:56 aspect ratio")
            icc = source.info.get("icc_profile")
            if not icc and not assume_srgb:
                raise ValueError("Missing source ICC profile. Confirm sRGB explicitly if applicable")
            origin = ImageCms.ImageCmsProfile(BytesIO(icc)) if icc else ImageCms.createProfile("sRGB")
            converted = ImageCms.profileToProfile(image, origin, target, outputMode="CMYK")
            canvas.drawImage(ImageReader(converted), 0, 0, WIDTH * mm, HEIGHT * mm)
            canvas.showPage()
    canvas.save()
    writer = PdfWriter()
    for page in PdfReader(BytesIO(pdf.getvalue())).pages:
        page.trimbox = RectangleObject([BLEED * mm, BLEED * mm, (WIDTH-BLEED)*mm, (HEIGHT-BLEED)*mm])
        page.bleedbox = page.mediabox
        writer.add_page(page)
    stream = DecodedStreamObject()
    stream.set_data(profile_bytes)
    stream[NameObject("/N")] = NumberObject(4)
    intent = DictionaryObject({
        NameObject("/Type"): NameObject("/OutputIntent"),
        NameObject("/S"): NameObject("/GTS_PDFX"),
        NameObject("/OutputConditionIdentifier"): TextStringObject(ImageCms.getProfileDescription(target).strip()),
        NameObject("/DestOutputProfile"): writer._add_object(stream),
    })
    writer.root_object[NameObject("/OutputIntents")] = ArrayObject([writer._add_object(intent)])
    writer.add_metadata({"/Title": PRESET, "/Subject": "Production proof pending printer approval", "/Producer": "AVY Studio"})
    content = BytesIO()
    writer.write(content)
    data = content.getvalue()
    proof = PdfReader(BytesIO(data), strict=True)
    if len(proof.pages) != 2 or any(abs(float(p.trimbox.width)/mm - 90) > 0.01 for p in proof.pages):
        raise ValueError("Output geometry mismatch")
    if qr_sha256:
        document = pypdfium2.PdfDocument(data)
        try:
            bitmap = document[0].render(scale=DPI/72)
            codes = zxingcpp.read_barcodes(bitmap.to_pil(), formats=zxingcpp.BarcodeFormat.QRCode)
            if len(codes) != 1 or hashlib.sha256(codes[0].bytes).hexdigest() != qr_sha256:
                raise ValueError("QR payload does not match the approved digital contact")
        finally:
            document.close()
    # Commit a private complete proof without overwriting an earlier approval.
    with tempfile.NamedTemporaryFile(dir=output.parent) as temp:
        temp.write(data)
        temp.flush()
        os.link(temp.name, output)
    return hashlib.sha256(data).hexdigest()


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    for argument in ("front", "back", "profile", "output"):
        parser.add_argument(argument, type=Path)
    parser.add_argument("--assume-srgb", action="store_true")
    parser.add_argument("--qr-sha256")
    args = parser.parse_args()
    print(generate(args.front, args.back, args.profile, args.output, args.assume_srgb, args.qr_sha256))
