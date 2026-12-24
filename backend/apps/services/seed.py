"""Seeds clearly-labelled demo data (users, institutions, three certificates) on first run."""
from datetime import datetime, timezone

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from ..config import settings
from ..models import Certificate, User
from ..utils.security import hash_password
from .hashing import sha256_bytes
from .pdf_demo import demo_pdf
from .qr import verification_url

DEMO_PASSWORD = "demo1234"

DEMO_USERS = [
    {
        "email": "institution@demo.certichain",
        "name": "Dr. Ananya Rao",
        "role": "institution",
        "organization": "Northbridge University",
    },
    {
        "email": "registrar@techsphere.demo",
        "name": "Rahul Menon",
        "role": "institution",
        "organization": "TechSphere Institute",
    },
    {
        "email": "student@demo.certichain",
        "name": "Aarav Sharma",
        "role": "student",
        "student_ref": "STU-2026-014",
    },
    {
        "email": "employer@demo.certichain",
        "name": "Priya Nair",
        "role": "employer",
        "organization": "Helix Labs",
    },
]

DEMO_CERTIFICATES = [
    {
        "cert_id": "CC-DEMO-0001",
        "student_name": "Aarav Sharma",
        "student_ref": "STU-2026-014",
        "course": "B.Tech in Computer Science",
        "institution_name": "Northbridge University",
        "issue_date": "2026-05-20",
        "description": "First Class with Distinction - CGPA 9.1",
        "status": "issued",
    },
    {
        "cert_id": "CC-DEMO-0002",
        "student_name": "Meera Iyer",
        "student_ref": "STU-2026-027",
        "course": "Data Science Bootcamp",
        "institution_name": "TechSphere Institute",
        "issue_date": "2026-03-10",
        "description": "8-week intensive programme",
        "status": "revoked",
        "revoke_reason": "Issued with an incorrect completion date",
    },
    {
        "cert_id": "CC-DEMO-0003",
        "student_name": "Rohan Patel",
        "student_ref": "STU-2026-031",
        "course": "Cloud Computing Fundamentals",
        "institution_name": "TechSphere Institute",
        "issue_date": "2026-06-02",
        "description": "Completed with distinction",
        "status": "issued",
    },
]

# Deliberately NOT present in the registry - used to demonstrate the RED result.
INVALID_DEMO_ID = "CC-DEMO-9999"


def seed_if_empty(db: Session) -> bool:
    count = db.scalar(select(func.count()).select_from(Certificate)) or 0
    user_count = db.scalar(select(func.count()).select_from(User)) or 0
    if count or user_count:
        return False
    if not settings.demo_mode:
        return False

    for data in DEMO_USERS:
        db.add(
            User(
                email=data["email"],
                password_hash=hash_password(DEMO_PASSWORD),
                name=data["name"],
                role=data["role"],
                organization=data.get("organization"),
                student_ref=data.get("student_ref"),
                is_demo=True,
            )
        )

    for data in DEMO_CERTIFICATES:
        pdf = demo_pdf(
            holder=data["student_name"],
            course=data["course"],
            institution=data["institution_name"],
            issue_date=data["issue_date"],
            cert_id=data["cert_id"],
            description=data.get("description"),
        )
        digest = sha256_bytes(pdf)
        stored = f"{data['cert_id']}-demo.pdf"
        (settings.upload_dir / stored).write_bytes(pdf)
        revoked = data["status"] == "revoked"
        db.add(
            Certificate(
                cert_id=data["cert_id"],
                student_name=data["student_name"],
                student_ref=data["student_ref"],
                course=data["course"],
                institution_name=data["institution_name"],
                issue_date=data["issue_date"],
                description=data.get("description"),
                file_name=f"{data['cert_id']}-demo-certificate.pdf",
                stored_name=stored,
                file_sha256=digest,
                file_size=len(pdf),
                status=data["status"],
                chain_mode="demo",
                is_demo=True,
                revoke_reason=data.get("revoke_reason"),
                revoked_at=datetime.now(timezone.utc) if revoked else None,
                metadata_uri=verification_url(data["cert_id"]).replace("/verify", "/demo-record"),
            )
        )
    db.commit()
    return True
