"""
Authentication Router — Research Grant Management System
KLE Technological University — Dean R&D Office
------------------------------------------------------
Endpoints for user authentication, session token issuance,
role switching, and current user identity resolution.
"""

from typing import List, Dict, Any, Optional
from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.models.database import get_db, UserModel
from app.core.auth import (
    hash_password,
    verify_password,
    create_session_token,
    get_current_user,
)
from app.core.rbac import (
    CanonicalRole,
    to_canonical_role,
    to_display_label,
    get_permissions,
)

router = APIRouter(prefix="/api/auth", tags=["Authentication & RBAC"])


class LoginRequest(BaseModel):
    username: str
    password: str


class SwitchRoleRequest(BaseModel):
    role: str  # e.g. "DEAN_RD", "Dean R&D", "HOD", "FACULTY", "RESEARCH_OFFICE"


class UserProfileResponse(BaseModel):
    id: str
    username: str
    name: str
    email: str
    canonical_role: str
    display_role: str
    department: str
    permissions: Dict[str, bool]
    token: str


@router.post("/login", response_model=UserProfileResponse, summary="Authenticate user and issue session token")
def login(req: LoginRequest, db: Session = Depends(get_db)):
    user = db.query(UserModel).filter(UserModel.username == req.username).first()
    if not user or not verify_password(req.password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid username or password.",
        )
    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="User account is deactivated.",
        )

    token = create_session_token(user)
    canon = to_canonical_role(user.canonical_role)

    return UserProfileResponse(
        id=user.id,
        username=user.username,
        name=user.name,
        email=user.email,
        canonical_role=canon.value,
        display_role=to_display_label(canon),
        department=user.department,
        permissions=get_permissions(canon),
        token=token,
    )


@router.get("/me", response_model=UserProfileResponse, summary="Get currently authenticated user details")
def get_me(user: UserModel = Depends(get_current_user)):
    token = create_session_token(user)
    canon = to_canonical_role(user.canonical_role)
    return UserProfileResponse(
        id=user.id,
        username=user.username,
        name=user.name,
        email=user.email,
        canonical_role=canon.value,
        display_role=to_display_label(canon),
        department=user.department,
        permissions=get_permissions(canon),
        token=token,
    )


@router.post("/switch-role", response_model=UserProfileResponse, summary="Switch active institutional role for testing/review")
def switch_role(req: SwitchRoleRequest, db: Session = Depends(get_db)):
    """
    Seamless role switcher: resolves the canonical role and authenticates
    the designated institutional user from the database, returning a cryptographically
    signed session token.
    """
    try:
        canon = to_canonical_role(req.role)
    except ValueError:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Unrecognised role: '{req.role}'. Must be one of DEAN_RD, HOD, RESEARCH_OFFICE, FACULTY.",
        )

    user = db.query(UserModel).filter(UserModel.canonical_role == canon.value).first()
    if not user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"No default institutional account provisioned for role '{canon.value}'.",
        )

    token = create_session_token(user)
    return UserProfileResponse(
        id=user.id,
        username=user.username,
        name=user.name,
        email=user.email,
        canonical_role=canon.value,
        display_role=to_display_label(canon),
        department=user.department,
        permissions=get_permissions(canon),
        token=token,
    )


@router.get("/profiles", summary="List default institutional accounts for simulation and review")
def list_profiles(db: Session = Depends(get_db)):
    users = db.query(UserModel).filter(UserModel.is_active == True).all()
    profiles = []
    for u in users:
        canon = to_canonical_role(u.canonical_role)
        profiles.append({
            "id": u.id,
            "username": u.username,
            "name": u.name,
            "canonical_role": canon.value,
            "display_role": to_display_label(canon),
            "department": u.department,
            "permissions": get_permissions(canon),
        })
    return {"profiles": profiles}
