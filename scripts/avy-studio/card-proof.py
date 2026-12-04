"""Generate a local two-sided CMYK raster proof for the selected AVY Studio card size."""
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

BLEED, DPI = 3, 300
TRIM_SIZES = {(90,50),(50,90),(85,55),(55,85),(65,65)}


def generate(front, back, profile_file, output, assume_srgb=False, qr_sha256=None, trim=(90,50)):
    if tuple(trim) not in TRIM_SIZES:
        raise ValueError("Unsupported card size")
    trim_width, trim_height = trim
    width, height = trim_width + 2 * BLEED, trim_height + 2 * BLEED
    preset = f"avy-card-{trim_width}x{trim_height}-proof-v2"
    if profile_file.stat().st_size > 8_000_000:
        raise ValueError("ICC profile too large")
    profile_bytes = profile_file.read_bytes()
    target = ImageCms.ImageCmsProfile(BytesIO(profile_bytes))
    if target.profile.xcolor_space.strip() != "CMYK":
        raise ValueError("A CMYK output profile is required")
    pdf = BytesIO()
    canvas = Canvas(pdf, pagesize=(width * mm, height * mm), pageCompression=1)
    for path in (front, back):
        if path.stat().st_size > 20_000_000:
            raise ValueError("Artwork exceeds the proof processor size limit")
        with Image.open(path, formats=("JPEG", "PNG")) as source:
            if source.width * source.height > 15_000_000:
                raise ValueError("Artwork exceeds the proof processor pixel limit")
            if source.mode != "RGB" or "transparency" in source.info:
                raise ValueError("Supply flattened RGB artwork")
            image = ImageOps.exif_transpose(source)
            if min(image.width * 25.4 / width, image.height * 25.4 / height) < DPI:
                raise ValueError("Artwork resolution below 300 dpi at bleed size")
            if abs(image.width - image.height * width / height) > 2:
                raise ValueError("Artwork must include bleed at the chosen aspect ratio")
            icc = source.info.get("icc_profile")
            if not icc and not assume_srgb:
                raise ValueError("Missing source ICC profile. Confirm sRGB explicitly if applicable")
            origin = ImageCms.ImageCmsProfile(BytesIO(icc)) if icc else ImageCms.createProfile("sRGB")
            converted = ImageCms.profileToProfile(image, origin, target, outputMode="CMYK")
            canvas.drawImage(ImageReader(converted), 0, 0, width * mm, height * mm)
            canvas.showPage()
    canvas.save()
    writer = PdfWriter()
    for page in PdfReader(BytesIO(pdf.getvalue())).pages:
        page.trimbox = RectangleObject([BLEED * mm, BLEED * mm, (width-BLEED)*mm, (height-BLEED)*mm])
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
    writer.add_metadata({"/Title": preset, "/Subject": "Production proof pending printer approval", "/Producer": "AVY Studio"})
    content = BytesIO()
    writer.write(content)
    data = content.getvalue()
    proof = PdfReader(BytesIO(data), strict=True)
    if len(proof.pages) != 2 or any(abs(float(p.trimbox.width)/mm-trim_width) > 0.01 or abs(float(p.trimbox.height)/mm-trim_height) > 0.01 or abs(float(p.bleedbox.width)/mm-width) > 0.01 or abs(float(p.bleedbox.height)/mm-height) > 0.01 for p in proof.pages):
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
    parser.add_argument("--trim", nargs=2, type=int, default=(90,50))
    parser.add_argument("--assume-srgb", action="store_true")
    parser.add_argument("--qr-sha256")
    args = parser.parse_args()
    print(generate(args.front, args.back, args.profile, args.output, args.assume_srgb, args.qr_sha256, args.trim))
