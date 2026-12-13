from fastapi import APIRouter, HTTPException, status

from application.auth_service import authenticate, create_token
from dependencies.container import CurrentUser, DbSession
from domain.schemas import LoginRequest, TokenResponse, UserOut

api = APIRouter(prefix="/auth", tags=["auth"])


@api.post("/login", response_model=TokenResponse)
def login(body: LoginRequest, db: DbSession) -> TokenResponse:
    user = authenticate(db, body.username, body.password)
    if user is None:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Wrong username or password")
    return TokenResponse(access_token=create_token(user), username=user.username, role=user.role)


@api.get("/me", response_model=UserOut)
def me(user: CurrentUser) -> UserOut:
    return UserOut.model_validate(user)
