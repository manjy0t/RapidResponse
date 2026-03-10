from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, ValidationError
from models.entities import User, UserData

router = APIRouter(prefix="/api/users")


def _user_response(user_id: str, data: UserData) -> dict:
    """Return user dict without password."""
    d = data.model_dump()
    d.pop("password", None)
    return {"id": user_id, **d}


@router.get("/")
async def list_users():
    keyspace = User.get_keyspace()
    rows = keyspace.list()
    users = []
    for row in rows:
        data_dict = row.get("users")
        if not data_dict:
            continue
        try:
            ud = UserData(**data_dict)
            users.append(_user_response(row["id"], ud))
        except (ValidationError, KeyError):
            continue
    return users


class SignupRequest(BaseModel):
    name: str
    email: str
    password: str


class LoginRequest(BaseModel):
    email: str
    password: str


@router.post("/signup")
async def signup(body: SignupRequest):
    keyspace = User.get_keyspace()
    existing = keyspace.query(
        f"SELECT META().id FROM ${{keyspace}} WHERE users.email = $email LIMIT 1",
        email=body.email,
    )
    if existing:
        raise HTTPException(status_code=409, detail="A user with this email already exists")

    user = User.create(UserData(name=body.name, email=body.email, password=body.password))
    return _user_response(user.id, user.data)


@router.post("/login")
async def login(body: LoginRequest):
    keyspace = User.get_keyspace()
    rows = keyspace.query(
        f"SELECT META().id, users.* FROM ${{keyspace}} WHERE users.email = $email LIMIT 1",
        email=body.email,
    )
    if not rows:
        raise HTTPException(status_code=401, detail="Invalid email or password")

    row = rows[0]
    data = {k: v for k, v in row.items() if k != "id"}
    ud = UserData(**data)
    if ud.password != body.password:
        raise HTTPException(status_code=401, detail="Invalid email or password")

    return _user_response(row["id"], ud)


@router.post("/")
async def create_user(body: UserData):
    # Check for duplicate email
    keyspace = User.get_keyspace()
    existing = keyspace.query(
        f"SELECT META().id FROM ${{keyspace}} WHERE users.email = $email LIMIT 1",
        email=body.email,
    )
    if existing:
        raise HTTPException(status_code=409, detail="A user with this email already exists")

    user = User.create(body)
    return _user_response(user.id, user.data)


@router.delete("/{user_id}")
async def delete_user(user_id: str):
    deleted = User.delete(user_id)
    if not deleted:
        raise HTTPException(status_code=404, detail="User not found")
    return {"ok": True}
