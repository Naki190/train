from fastapi import Depends, HTTPException, Request, status
from fastapi.responses import RedirectResponse
from fastapi.security import OAuth2PasswordBearer
import jwt
from .models import TokenData, User, UserInDB
from .secret import DEVICE_HASHED_PASSWORD
from .utils import ALGORITHM, SECRET_KEY, verify_password

oauth2_scheme = OAuth2PasswordBearer(tokenUrl="login")

user_db = {
    "admin": {
        "password": "admin",
        "device_name": "admin",
        "user_name": "admin",
    },
}


def get_user(db, username: str):
    if username in db:
        user_dict = db[username]
        return UserInDB(**user_dict)


def authenticate_user(user_db, username: str, password: str):
    user = get_user(user_db, username)
    if not user:
        return False
    elif password != user.password:
        return False
    # if not verify_password(password, user.hashed_password):
    #     return False
    return user


async def get_current_user(token: str = Depends(oauth2_scheme)):
    if token is None:
        return None
    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        username: str = payload.get("sub")
        if username is None:
            return None
        token_data = TokenData(user_name=username)
    except Exception as e:
        return None
    user = get_user(user_db, username=token_data.user_name)
    return user
