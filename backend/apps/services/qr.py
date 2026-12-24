"""QR code generation for verification links."""
import base64
import io

import qrcode
from qrcode.constants import ERROR_CORRECT_M

from ..config import settings


def verification_url(cert_id: str) -> str:
    return f"{settings.frontend_url}/verify?id={cert_id}"


def qr_png_bytes(data: str) -> bytes:
    qr = qrcode.QRCode(version=None, error_correction=ERROR_CORRECT_M, box_size=10, border=2)
    qr.add_data(data)
    qr.make(fit=True)
    img = qr.make_image(fill_color="#0b1f3a", back_color="#ffffff")
    buffer = io.BytesIO()
    img.save(buffer, format="PNG")
    return buffer.getvalue()


def qr_data_uri(data: str) -> str:
    return "data:image/png;base64," + base64.b64encode(qr_png_bytes(data)).decode()
