import re

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..config import settings
from ..database import get_db
from ..models import User
from ..schemas import AuthResponse, LoginRequest, RegisterRequest, UserOut
from ..utils.security import create_token, get_current_user, hash_password, verify_password

router = APIRouter(prefix="/api/auth", tags=["auth"])
EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")


def user_to_out(user: User) -> UserOut:
    return UserOut(
        id=user.id,
        email=user.email,
        name=user.name,
        role=user.role,
        organization=user.organization,
        student_ref=user.student_ref,
        wallet_address=user.wallet_address,
        is_demo=user.is_demo,
    )


@router.post("/register", response_model=AuthResponse, status_code=status.HTTP_201_CREATED)
def register(payload: RegisterRequest, db: Session = Depends(get_db)):
    email = payload.email.strip().lower()
    if not EMAIL_RE.match(email):
        raise HTTPException(status_code=422, detail="Enter a valid email address")
    if db.scalar(select(User).where(User.email == email)):
        raise HTTPException(status_code=409, detail="An account with this email already exists")
    if payload.role == "institution" and not (payload.organization or "").strip():
        raise HTTPException(status_code=422, detail="Institutions must provide an organization name")

    user = User(
        email=email,
        password_hash=hash_password(payload.password),
        name=payload.name.strip(),
        role=payload.role,
        organization=(payload.organization or "").strip() or None,
        student_ref=(payload.student_ref or "").strip() or None,
        is_demo=False,
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    return AuthResponse(token=create_token(user), user=user_to_out(user))


@router.post("/login", response_model=AuthResponse)
def login(payload: LoginRequest, db: Session = Depends(get_db)):
    email = payload.email.strip().lower()
    user = db.scalar(select(User).where(User.email == email))
    if not user or not verify_password(payload.password, user.password_hash):
        raise HTTPException(status_code=401, detail="Invalid email or password")
    return AuthResponse(token=create_token(user), user=user_to_out(user))


@router.get("/me", response_model=UserOut)
def me(user: User = Depends(get_current_user)):
    return user_to_out(user)


@router.get("/demo-accounts")
def demo_accounts():
    """Lists the seeded demo logins when demo mode is on so judges can sign in quickly."""
    if not settings.demo_mode:
        return {"demo_mode": False, "accounts": []}
    from ..services.seed import DEMO_PASSWORD, DEMO_USERS

    return {
        "demo_mode": True,
        "password": DEMO_PASSWORD,
        "accounts": [
            {
                "role": u["role"],
                "email": u["email"],
                "name": u["name"],
                "organization": u.get("organization"),
                "student_ref": u.get("student_ref"),
            }
            for u in DEMO_USERS
        ],
    }
