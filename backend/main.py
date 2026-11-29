
import os
import re
import httpx

from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException, Header
from fastapi.responses import JSONResponse
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
from supabase import create_client, Client
from nlp.nlp_extractor import extract_information
from nlp.knowledge_base import AUTHORITY_MAP

# --------------------------------------------------
# 1. Load environment variables
# --------------------------------------------------

load_dotenv()

SUPABASE_URL = os.getenv("SUPABASE_URL")
SUPABASE_PUBLISHABLE_KEY = os.getenv("SUPABASE_PUBLISHABLE_KEY")
SUPABASE_SECRET_KEY = os.getenv("SUPABASE_SECRET_KEY")

admin_supabase: Client | None = None
auth_supabase: Client | None = None

if SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY and SUPABASE_SECRET_KEY:
    # Private client: database operations and Auth administration
    admin_supabase = create_client(
        SUPABASE_URL,
        SUPABASE_SECRET_KEY
    )

    # Public client: normal user signup and email confirmation
    auth_supabase = create_client(
        SUPABASE_URL,
        SUPABASE_PUBLISHABLE_KEY
    )
try:
    from supabase import ClientOptions
except ImportError:
    ClientOptions = None


def make_auth_client():
    """A fresh client that never keeps or refreshes a user session."""
    if ClientOptions is not None:
        try:
            return create_client(
                SUPABASE_URL,
                SUPABASE_PUBLISHABLE_KEY,
                options=ClientOptions(
                    auto_refresh_token=False,
                    persist_session=False
                )
            )
        except Exception:
            pass

    return create_client(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY)

import dns.resolver

BLOCKED_EMAIL_DOMAINS = {
    "mailinator.com", "10minutemail.com", "guerrillamail.com",
    "tempmail.com", "temp-mail.org", "yopmail.com", "trashmail.com",
}


def email_domain_ok(email: str) -> bool:
    """True if the email's domain exists and can receive mail."""
    domain = email.rsplit("@", 1)[-1].lower()

    if domain in BLOCKED_EMAIL_DOMAINS:
        return False

    try:
        dns.resolver.resolve(domain, "MX", lifetime=5)
        return True
    except dns.resolver.NoAnswer:
        try:
            dns.resolver.resolve(domain, "A", lifetime=5)
            return True
        except Exception:
            return False
    except (dns.resolver.NXDOMAIN, dns.resolver.NoNameservers):
        return False
    except Exception:
        # A slow lookup should not block a real user.
        return True


# --------------------------------------------------
# 2. Create FastAPI application
# --------------------------------------------------

app = FastAPI(
    title="UtilMOS API",
    description="University Utility Management System Backend",
    version="1.0.0"
)

# --------------------------------------------------
# CORS Configuration
# --------------------------------------------------

CORS_ORIGINS = os.getenv(
    "CORS_ORIGINS",
    "http://localhost:5173"
)

allowed_origins = [
    origin.strip()
    for origin in CORS_ORIGINS.split(",")
    if origin.strip()
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
@app.exception_handler(httpx.TransportError)
async def connection_problem_handler(request, exc):
    return JSONResponse(
        status_code=503,
        content={"detail": "Temporary connection problem. Please try again."}
    )


def run_with_retry(make_query, attempts=3):
    """Run a database query again if the connection was dropped."""
    import time

    for attempt in range(attempts):
        try:
            return make_query().execute()
        except httpx.TransportError:
            if attempt == attempts - 1:
                raise
            time.sleep(0.3)
import time


class RetryTransport(httpx.HTTPTransport):
    """Tries again when Supabase drops a connection."""

    def handle_request(self, request):
        for attempt in range(3):
            try:
                return super().handle_request(request)
            except (
                httpx.RemoteProtocolError,
                httpx.ConnectError,
                httpx.ReadError,
                httpx.WriteError,
            ):
                if attempt == 2:
                    raise
                time.sleep(0.2)


def harden_database_client(client):
    try:
        old = client.postgrest.session
        client.postgrest.session = httpx.Client(
            base_url=old.base_url,
            headers=old.headers,
            timeout=old.timeout,
            follow_redirects=True,
            transport=RetryTransport(
                http2=False,
                limits=httpx.Limits(max_keepalive_connections=0),
            ),
        )
    except Exception as error:
        print("COULD NOT HARDEN DATABASE CLIENT:", repr(error))


if admin_supabase is not None:
    harden_database_client(admin_supabase)

# --------------------------------------------------
# 3. Registration request format
# --------------------------------------------------

class RegistrationRequest(BaseModel):
    identifier: str = Field(min_length=2, max_length=20)
    account_type: str
    full_name: str = Field(min_length=2, max_length=100)
    email: str
    password: str = Field(min_length=8, max_length=128)

    building: str | None = None
    room_number: str | None = None
    floor: str | None = None
class LoginRequest(BaseModel):
    identifier: str = Field(min_length=2, max_length=20)
    password: str = Field(min_length=8, max_length=128)
class ProfileUpdateRequest(BaseModel):
    full_name: str | None = Field(default=None, max_length=100)
    building: str | None = None
    room_number: str | None = None
class VerifyEmailRequest(BaseModel):
    email: str
    token: str = Field(min_length=6, max_length=10)


class ResendOTPRequest(BaseModel):
    email: str
class ContinueVerificationRequest(BaseModel):
    identifier: str = Field(min_length=2, max_length=20)
    account_type: str
    email: str

class ComplaintRequest(BaseModel):
    title: str | None = Field(default=None, max_length=150)
    description: str = Field(min_length=10, max_length=5000)
    priority: str = Field(default="normal")

# --------------------------------------------------
# 4. Basic API routes
# --------------------------------------------------

@app.get("/")
def home():
    return {
        "message": "Welcome to UtilMOS API",
        "status": "running"
    }


@app.get("/health")
def health_check():
    return {
        "status": "healthy",
        "supabase_configured": (
            admin_supabase is not None
            and auth_supabase is not None
        )
    }


@app.get("/db-check")
def database_check():
    if admin_supabase is None:
        raise HTTPException(
            status_code=500,
            detail="Supabase configuration is missing."
        )

    try:
        admin_supabase.table(
            "approved_university_ids"
        ).select("identifier").limit(1).execute()

        return {
            "status": "connected",
            "message": "Successfully connected to Supabase."
        }

    except Exception:
        raise HTTPException(
            status_code=500,
            detail="Could not connect to Supabase."
        )
# --------------------------------------------------
# Profile Management
# --------------------------------------------------

def get_authenticated_profile(authorization: str | None):

    if not SUPABASE_URL or not SUPABASE_PUBLISHABLE_KEY:
        raise HTTPException(
            status_code=500,
            detail="Supabase configuration is missing."
        )

    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(
            status_code=401,
            detail="Authentication is required."
        )

    access_token = authorization.split(" ", 1)[1].strip()

    if not access_token:
        raise HTTPException(
            status_code=401,
            detail="Invalid authentication token."
        )

    try:
        user_client = create_client(
            SUPABASE_URL,
            SUPABASE_PUBLISHABLE_KEY
        )

        user_response = user_client.auth.get_user(access_token)
        auth_user = user_response.user

        if auth_user is None:
            raise Exception("Authenticated user not found.")

    except Exception:
        raise HTTPException(
            status_code=401,
            detail="Your session is invalid or expired. Please log in again."
        )

    try:
        result = run_with_retry(lambda: (
            admin_supabase
            .table("profiles")
            .select(
                "id, identifier, email, full_name, role, "
                "department, account_status, building, floor, room_number"
            )
            .eq("id", str(auth_user.id))
            .limit(1)
        ))

        if not result.data:
            raise HTTPException(
                status_code=404,
                detail="Your profile could not be found."
            )

        profile = result.data[0]

    except HTTPException:
        raise

    except Exception:
        raise HTTPException(
            status_code=500,
            detail="Could not retrieve your profile."
        )

    if profile["account_status"] != "active":
        raise HTTPException(
            status_code=403,
            detail="Your account is inactive."
        )

    return profile


@app.get("/profile")
def get_profile(
    authorization: str | None = Header(default=None)
):

    profile = get_authenticated_profile(authorization)

    return {
        "status": "success",
        "profile": {
            "identifier": profile["identifier"],
            "full_name": profile["full_name"],
            "email": profile["email"],
            "role": profile["role"],
            "department": profile["department"],
            "building": profile.get("building"),
            "floor": profile.get("floor"),
            "room_number": profile.get("room_number")
        }
    }


@app.patch("/profile")
def update_profile(
    data: ProfileUpdateRequest,
    authorization: str | None = Header(default=None)
):

    profile = get_authenticated_profile(authorization)

    role = profile["role"]

    if role not in ("student", "faculty"):
        raise HTTPException(
            status_code=403,
            detail="This account cannot update its profile."
        )

    updates = {}

    # Update full name
    if data.full_name is not None:

        full_name = data.full_name.strip()

        if len(full_name) < 2 or len(full_name) > 100:
            raise HTTPException(
                status_code=400,
                detail="Full name must contain 2 to 100 characters."
            )

        updates["full_name"] = full_name

    # Faculty location updates
    location_requested = (
        data.building is not None
        or data.room_number is not None
    )

    if role == "student" and location_requested:
        raise HTTPException(
            status_code=403,
            detail="Students cannot update faculty location fields."
        )

    if role == "faculty" and location_requested:

        building = (data.building or "").strip()
        room_number = (data.room_number or "").strip()

        if not building:
            raise HTTPException(
                status_code=400,
                detail="Building is required."
            )

        if not re.fullmatch(r"[1-9]\d*", room_number):
            raise HTTPException(
                status_code=400,
                detail="Please enter a valid numeric room number."
            )

        floor_number = int(room_number[0])

        if floor_number == 1:
            suffix = "st"
        elif floor_number == 2:
            suffix = "nd"
        elif floor_number == 3:
            suffix = "rd"
        else:
            suffix = "th"

        floor = f"{floor_number}{suffix} Floor"

        updates["building"] = building
        updates["room_number"] = room_number
        updates["floor"] = floor

    if not updates:
        raise HTTPException(
            status_code=400,
            detail="No profile changes were provided."
        )

    try:
        result = (
            admin_supabase
            .table("profiles")
            .update(updates)
            .eq("id", profile["id"])
            .execute()
        )

        if not result.data:
            raise Exception("Profile update returned no data.")

        updated_profile = result.data[0]

        return {
            "status": "success",
            "message": "Profile updated successfully.",
            "profile": {
                "identifier": updated_profile["identifier"],
                "full_name": updated_profile["full_name"],
                "email": updated_profile["email"],
                "role": updated_profile["role"],
                "department": updated_profile["department"],
                "building": updated_profile.get("building"),
                "floor": updated_profile.get("floor"),
                "room_number": updated_profile.get("room_number")
            }
        }

    except HTTPException:
        raise

    except Exception as error:
        print("PROFILE UPDATE ERROR:", repr(error))

        raise HTTPException(
            status_code=500,
            detail="Could not update your profile. Please try again."
        )

# --------------------------------------------------
# 5. Student and Faculty registration
# --------------------------------------------------

def is_email_verified(user) -> bool:
    email_confirmed_at = getattr(user, "email_confirmed_at", None)
    confirmed_at = getattr(user, "confirmed_at", None)

    return bool(email_confirmed_at or confirmed_at)

@app.post("/register")
def register_user(data: RegistrationRequest):

    if admin_supabase is None or auth_supabase is None:
        raise HTTPException(
            status_code=500,
            detail="Supabase is not configured."
        )

    # Normalize identifier and account type
    account_type = data.account_type.strip().lower()
    identifier = data.identifier.strip()

    if account_type == "student":
        if not re.fullmatch(r"[0-9]+", identifier):
            raise HTTPException(
                status_code=400,
                detail="Student ID must contain numbers only."
            )

    elif account_type == "faculty":
        identifier = identifier.upper()

        if not re.fullmatch(r"[A-Z]{2,4}", identifier):
            raise HTTPException(
                status_code=400,
                detail="Faculty Code must contain 2 to 4 letters."
            )

    else:
        raise HTTPException(
            status_code=400,
            detail="Only Student and Faculty registration is allowed."
        )
    # Validate faculty building and room information.
    building = None
    room_number = None
    floor = None

    if account_type == "faculty":
        building = (data.building or "").strip()
        room_number = (data.room_number or "").strip()

        if not building:
            raise HTTPException(
                status_code=400,
                detail="Building is required for faculty accounts."
            )

        if not re.fullmatch(r"[1-9]\d*", room_number):
            raise HTTPException(
                status_code=400,
                detail="Please enter a valid numeric room number."
            )
        # The first digit of the room number represents the floor.
        floor_number = int(room_number[0])

        if floor_number == 1:
            suffix = "st"
        elif floor_number == 2:
            suffix = "nd"
        elif floor_number == 3:
            suffix = "rd"
        else:
            suffix = "th"

        floor = f"{floor_number}{suffix} Floor"

    # Validate email format
    email = data.email.strip().lower()

    if not re.fullmatch(r"[^@\s]+@[^@\s]+\.[^@\s]+", email):
        raise HTTPException(
            status_code=400,
            detail="Please enter a valid email address."
        )
    if not email_domain_ok(email):
        raise HTTPException(
            status_code=400,
            detail="This email domain cannot receive email. Please check the address."
        )
    full_name = data.full_name.strip()

    if not full_name:
        raise HTTPException(
            status_code=400,
            detail="Full name is required."
        )

    # Check whether this ID already has a registered account.
    try:
        existing_result = (
            admin_supabase
            .table("profiles")
            .select("id, identifier, email, role")
            .eq("identifier", identifier)
            .limit(1)
            .execute()
        )

        if existing_result.data:
            existing_profile = existing_result.data[0]

            # Do not reveal or send OTP to a different email address.
            if existing_profile["email"].strip().lower() != email:
                raise HTTPException(
                    status_code=409,
                    detail="This ID is already registered. Please check your details or contact the administrator."
                )

            # Check the existing Supabase Auth user's confirmation status.
            try:
                auth_user_response = admin_supabase.auth.admin.get_user_by_id(
                    existing_profile["id"]
                )
                existing_auth_user = auth_user_response.user

                if existing_auth_user is None:
                    raise Exception("Existing Auth user was not found.")

            except Exception as error:
                print("EXISTING USER CHECK ERROR:", repr(error))
                raise HTTPException(
                    status_code=500,
                    detail="Could not check the existing account. Please try again."
                )

            if is_email_verified(existing_auth_user):
                raise HTTPException(
                    status_code=409,
                    detail="This ID already has a verified account. Please log in."
                )

            return JSONResponse(
                status_code=409,
                content={
                    "code": "EMAIL_VERIFICATION_PENDING",
                    "detail": "An account already exists for this ID, but email verification is incomplete."
                }
            )

    except HTTPException:
        raise

    except Exception as error:
        print("EXISTING PROFILE CHECK ERROR:", repr(error))
        raise HTTPException(
            status_code=500,
            detail="Could not check the existing registration."
        )

    # Step A: Check the approved university ID
    try:
        result = (
            admin_supabase
            .table("approved_university_ids")
            .select("*")
            .eq("identifier", identifier)
            .limit(1)
            .execute()
        )

        records = result.data

    except Exception:
        raise HTTPException(
            status_code=500,
            detail="Could not verify the registration ID."
        )

    if not records:
        raise HTTPException(
            status_code=403,
            detail="This ID is not approved for registration."
        )

    approved_record = records[0]

    if approved_record["account_type"] != account_type:
        raise HTTPException(
            status_code=403,
            detail="The ID does not match the selected account type."
        )

    if approved_record["is_used"]:
        raise HTTPException(
            status_code=409,
            detail="This ID has already been used."
        )

    # Production records can have a pre-approved email.
    # Synthetic test records currently have university_email = NULL.
    approved_email = approved_record.get("university_email")

    if approved_email and approved_email.strip().lower() != email:
        raise HTTPException(
            status_code=403,
            detail="Please use the email address approved for this ID."
        )

    # Step B: Create the Supabase Auth account.
    # Supabase sends the confirmation email when confirmation is enabled.
    try:
        signup_response = auth_supabase.auth.sign_up({
            "email": email,
            "password": data.password
        })

        auth_user = signup_response.user

        if auth_user is None:
            raise HTTPException(
                status_code=400,
                detail="Could not create the account."
            )

    except HTTPException:
        raise

    except Exception as error:
        print("SIGNUP ERROR:", repr(error))

        raise HTTPException(
            status_code=400,
            detail="Registration failed. Check backend terminal."
        )

    # Step C: Claim the approved ID and create the profile.
    try:
        profile_response = admin_supabase.rpc(
            "register_university_profile",
            {
                "p_identifier": identifier,
                "p_account_type": account_type,
                "p_user_id": str(auth_user.id),
                "p_email": email,
                "p_full_name": full_name,
                "p_building": building,
                "p_floor": floor,
                "p_room_number": room_number
                
            }
        ).execute()

        if profile_response.data is not True:
            # The ID may have been claimed by another registration.
            # Delete the newly created Auth account.
            try:
                admin_supabase.auth.admin.delete_user(
                    str(auth_user.id)
                )
            except Exception:
                pass

            raise HTTPException(
                status_code=409,
                detail="This ID is no longer available for registration."
            )

    except HTTPException:
        raise

    except Exception:
        # Do not automatically delete the Auth user here:
        # a network error could occur after the database transaction commits.
        raise HTTPException(
            status_code=500,
            detail=(
                "The account was created, but profile registration "
                "could not be confirmed. Please contact the administrator."
            )
        )

    return {
        "status": "success",
        "message": "Registration successful. Please check your email to confirm your account.",
        "identifier": identifier,
        "account_type": account_type,
        "email": email,
        "email_confirmation_required": True
    }


# --------------------------------------------------
# 6. User Login
# --------------------------------------------------

@app.post("/login")
def login_user(data: LoginRequest):

    if admin_supabase is None or auth_supabase is None:
        raise HTTPException(
            status_code=500,
            detail="Supabase is not configured."
        )

    identifier = data.identifier.strip()

    # Step A: Find the registered profile using the ID
    try:
        result = (
            admin_supabase
            .table("profiles")
            .select(
                    "id, identifier, email, full_name, role, department, "
                    "account_status, building, floor, room_number"
            )
            .eq("identifier", identifier)
            .limit(1)
            .execute()
        )

        if not result.data:
            raise HTTPException(
                status_code=401,
                detail="Invalid ID or password."
            )

        profile = result.data[0]

    except HTTPException:
        raise

    except Exception:
        raise HTTPException(
            status_code=500,
            detail="Could not retrieve the user profile."
        )

    # Step B: Check account status
    if profile["account_status"] != "active":
        raise HTTPException(
            status_code=403,
            detail="Your account is inactive. Contact the administrator."
        )
        # Administrators must use the separate admin login.
    if profile["role"] == "admin":
        raise HTTPException(
            status_code=401,
            detail="Invalid ID or password."
        )

    # Step C: Authenticate using Supabase Auth
    try:
        auth_response = make_auth_client().auth.sign_in_with_password({
            "email": profile["email"],
            "password": data.password
        })

        if auth_response.session is None:
            raise HTTPException(
                status_code=401,
                detail="Login failed. Please check your credentials."
            )

    except HTTPException:
        raise

    except Exception:
        raise HTTPException(
            status_code=401,
            detail="Invalid ID or password, or email confirmation is pending."
        )

    # Step D: Return authenticated session and trusted profile
    session = auth_response.session

    return {
        "status": "success",
        "message": "Login successful.",
        "access_token": session.access_token,
        "refresh_token": session.refresh_token,
        "token_type": session.token_type,
        "expires_in": session.expires_in,
        "profile": {
    "identifier": profile["identifier"],
    "full_name": profile["full_name"],
    "email": profile["email"],
    "role": profile["role"],
    "department": profile["department"],
    "building": profile.get("building"),
    "floor": profile.get("floor"),
    "room_number": profile.get("room_number")
}
    }

# --------------------------------------------------
# 7. Verify signup email OTP
# --------------------------------------------------

@app.post("/verify-email")
def verify_email(data: VerifyEmailRequest):

    if admin_supabase is None or SUPABASE_URL is None or SUPABASE_PUBLISHABLE_KEY is None:
        raise HTTPException(
            status_code=500,
            detail="Supabase is not configured."
        )

    email = data.email.strip().lower()
    token = data.token.strip()

    if not re.fullmatch(r"[^@\s]+@[^@\s]+\.[^@\s]+", email):
        raise HTTPException(
            status_code=400,
            detail="Please enter a valid email address."
        )

    if not token.isdigit():
        raise HTTPException(
            status_code=400,
            detail="The verification code must contain only numbers."
        )

    try:
        # Use a fresh client for this authentication request.
        auth_client = create_client(
            SUPABASE_URL,
            SUPABASE_PUBLISHABLE_KEY
        )

        response = auth_client.auth.verify_otp({
            "email": email,
            "token": token,
            "type": "signup"
        })

        if response.user is None:
            raise HTTPException(
                status_code=400,
                detail="Email verification failed. Please try again."
            )

        return {
            "status": "success",
            "message": "Your email has been verified successfully.",
            "email": email
        }

    except HTTPException:
        raise

    except Exception:
        raise HTTPException(
            status_code=400,
            detail="Invalid or expired verification code. Please try again."
        )


# --------------------------------------------------
# 8. Resend signup OTP
# --------------------------------------------------

@app.post("/resend-otp")
def resend_otp(data: ResendOTPRequest):

    if admin_supabase is None or SUPABASE_URL is None or SUPABASE_PUBLISHABLE_KEY is None:
        raise HTTPException(
            status_code=500,
            detail="Supabase is not configured."
        )

    email = data.email.strip().lower()

    if not re.fullmatch(r"[^@\s]+@[^@\s]+\.[^@\s]+", email):
        raise HTTPException(
            status_code=400,
            detail="Please enter a valid email address."
        )

    try:
        # Only resend codes for emails associated with UtilMOS profiles.
        profile_result = (
            admin_supabase
            .table("profiles")
            .select("id, email")
            .eq("email", email)
            .limit(1)
            .execute()
        )

        if not profile_result.data:
            raise HTTPException(
                status_code=404,
                detail="No registered account was found for this email."
            )

        auth_client = create_client(
            SUPABASE_URL,
            SUPABASE_PUBLISHABLE_KEY
        )

        auth_client.auth.resend({
            "type": "signup",
            "email": email
        })

        return {
            "status": "success",
            "message": "A new verification code has been requested.",
            "email": email
        }

    except HTTPException:
        raise

    except Exception as error:
        print("RESEND OTP ERROR:", repr(error))

        raise HTTPException(
            status_code=400,
            detail="We couldn't send a new verification code. Please try again."
        )

# --------------------------------------------------
# 9. Continue verification for an existing account
# --------------------------------------------------

@app.post("/continue-verification")
def continue_verification(data: ContinueVerificationRequest):

    if admin_supabase is None or SUPABASE_URL is None or SUPABASE_PUBLISHABLE_KEY is None:
        raise HTTPException(
            status_code=500,
            detail="Supabase is not configured."
        )

    identifier = data.identifier.strip()
    account_type = data.account_type.strip().lower()
    email = data.email.strip().lower()

    if account_type == "student":
        if not re.fullmatch(r"[0-9]+", identifier):
            raise HTTPException(
                status_code=400,
                detail="Invalid Student ID."
            )

    elif account_type == "faculty":
        identifier = identifier.upper()

        if not re.fullmatch(r"[A-Z]{2,4}", identifier):
            raise HTTPException(
                status_code=400,
                detail="Invalid Faculty Code."
            )

    else:
        raise HTTPException(
            status_code=400,
            detail="Invalid account type."
        )

    if not re.fullmatch(r"[^@\s]+@[^@\s]+\.[^@\s]+", email):
        raise HTTPException(
            status_code=400,
            detail="Please enter a valid email address."
        )

    try:
        # Find the profile using the supplied university ID.
        result = (
            admin_supabase
            .table("profiles")
            .select("id, identifier, email, role")
            .eq("identifier", identifier)
            .limit(1)
            .execute()
        )

        if not result.data:
            raise HTTPException(
                status_code=400,
                detail="Could not continue verification. Check your registration details."
            )

        profile = result.data[0]

        # Confirm that the account type matches the profile.
        expected_role = account_type

        if profile["role"] != expected_role:
            raise HTTPException(
                status_code=400,
                detail="Could not continue verification. Check your registration details."
            )

        # The supplied email must match the existing profile.
        if profile["email"].strip().lower() != email:
            raise HTTPException(
                status_code=400,
                detail="Could not continue verification. Check your registration details."
            )

        # Check whether the email is already verified.
        auth_user_response = admin_supabase.auth.admin.get_user_by_id(
            profile["id"]
        )

        existing_auth_user = auth_user_response.user

        if existing_auth_user is None:
            raise HTTPException(
                status_code=400,
                detail="Could not continue verification. Contact the administrator."
            )

        if is_email_verified(existing_auth_user):
            raise HTTPException(
                status_code=409,
                detail="This account is already verified. Please log in."
            )

        # Request a new signup OTP using a fresh public client.
        auth_client = create_client(
            SUPABASE_URL,
            SUPABASE_PUBLISHABLE_KEY
        )

        auth_client.auth.resend({
            "type": "signup",
            "email": email
        })

        return {
            "status": "success",
            "message": "A new verification code has been requested."
        }

    except HTTPException:
        raise

    except Exception as error:
        print("CONTINUE VERIFICATION ERROR:", repr(error))

        raise HTTPException(
            status_code=400,
            detail="Could not resend the verification code. Please try again later."
        )

# --------------------------------------------------
# 10. Submit complaint
# --------------------------------------------------

def generate_complaint_title(description: str) -> str:
    """Generate a title when the user does not provide one."""

    text = description.strip()

    # Use the first sentence if it has a sentence-ending mark.
    match = re.search(r"^(.+?[.!?])(?:\s|$)", text)

    if match:
        title = match.group(1).strip()
    else:
        title = text[:150].strip()

    # Keep the title within the database limit.
    if len(title) > 150:
        title = title[:147].rstrip() + "..."

    return title


@app.post("/submit-complaint")
def submit_complaint(
    data: ComplaintRequest,
    authorization: str | None = Header(default=None)
):
    if not SUPABASE_URL or not SUPABASE_PUBLISHABLE_KEY:
        raise HTTPException(
            status_code=500,
            detail="Supabase configuration is missing."
        )

    # Step A: Verify the user's access token.
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(
            status_code=401,
            detail="Authentication is required."
        )

    access_token = authorization.split(" ", 1)[1].strip()

    if not access_token:
        raise HTTPException(
            status_code=401,
            detail="Invalid authentication token."
        )

    try:
        user_client = create_client(
            SUPABASE_URL,
            SUPABASE_PUBLISHABLE_KEY
        )

        user_response = user_client.auth.get_user(access_token)
        auth_user = user_response.user

        if auth_user is None:
            raise Exception("User not found.")

        # Apply this user's access token to database RPC requests.
        user_client.postgrest.auth(access_token)

    except Exception:
        raise HTTPException(
            status_code=401,
            detail="Your session is invalid or expired. Please log in again."
        )

    # Step B: Validate priority.
    priority = data.priority.strip().lower()

    if priority not in ("normal", "emergency"):
        raise HTTPException(
            status_code=400,
            detail="Invalid complaint priority."
        )

    description = data.description.strip()

    if len(description) < 10 or len(description) > 5000:
        raise HTTPException(
            status_code=400,
            detail="Complaint description must contain 10 to 5000 characters."
        )

    # Step C: Generate a title if the user did not provide one.
    if data.title and data.title.strip():
        title = data.title.strip()
    else:
        title = generate_complaint_title(description)

    if len(title) < 3 or len(title) > 150:
        raise HTTPException(
            status_code=400,
            detail="Title must contain 3 to 150 characters."
        )

    # Step D: Extract complaint information using NLP.
    try:
        extracted = extract_information(description)
        # Determine the responsible department from the NLP category
        category = extracted.get("category")
        # Handle complaints that NLP cannot classify.
        if not category:
            category = "General Facilities"

        assigned_department = AUTHORITY_MAP.get(
            category,
            "General Administration"
        )

    except Exception as error:
        print("COMPLAINT NLP ERROR:", repr(error))
        raise HTTPException(
            status_code=500,
            detail="Could not analyse the complaint. Please try again."
        )


    building = extracted.get("building")
    floor = extracted.get("floor")
    room_number = extracted.get("room_number")

    # Step E: Use the saved profile location as fallback.
    try:
        profile_result = (
            admin_supabase
            .table("profiles")
            .select("role, building, floor, room_number")
            .eq("id", str(auth_user.id))
            .limit(1)
            .execute()
        )

        if not profile_result.data:
            raise HTTPException(
                status_code=400,
                detail="Your profile could not be found."
            )

        profile = profile_result.data[0]
        if priority == "emergency" and profile.get("role") != "faculty":
            raise HTTPException(
                status_code=403,
                detail="Only faculty members can submit emergency complaints."
            )
        if not (building or floor or room_number):
            if profile.get("role") == "faculty":
                building = profile.get("building")
                floor = profile.get("floor")
                room_number = profile.get("room_number")
            else:
                # Students must give a location, so an admin handles this one.
                assigned_department = INBOX_DEPARTMENT

    except HTTPException:
        raise

    except Exception as error:
        print("PROFILE LOCATION ERROR:", repr(error))
        raise HTTPException(
            status_code=500,
            detail="Could not retrieve your saved location."
        )

    # Step F: Submit through the existing secure Supabase RPC.
    try:
        result = user_client.rpc(
            "submit_complaint",
            {
                "p_title": title,
                "p_description": description,
                "p_priority": priority,
                "p_category": category,
                "p_building": building,
                "p_floor": floor,
                "p_room_number": room_number,
                "p_assigned_department": assigned_department
            }
        ).execute()

        complaint_id = result.data

        if not complaint_id:
            raise Exception("Complaint ID was not returned.")

        return {
            "status": "success",
            "message": "Your complaint has been submitted successfully.",
            "complaint_id": str(complaint_id),
            "title": title,
            "priority": priority,
            "category": category,
            "building": building,
            "floor": floor,
            "room_number": room_number,
            "tokens_spent": 10 if priority == "emergency" else 0
        }

    except Exception as error:
        print("COMPLAINT SUBMISSION ERROR:", repr(error))

        error_message = str(error)

        if "Daily limit reached" in error_message:
            raise HTTPException(
                status_code=429,
                detail="Daily limit reached. You can submit only 2 normal complaints per day."
            )

        if "Insufficient E-tokens" in error_message:
            raise HTTPException(
                status_code=400,
                detail="You do not have enough E-tokens for an emergency complaint."
            )

        if "not active" in error_message:
            raise HTTPException(
                status_code=403,
                detail="Your account is not active."
            )

        raise HTTPException(
            status_code=500,
            detail="Complaint submission failed. Please try again."
        )

# --------------------------------------------------
# 11. Admin and Crew system
# --------------------------------------------------

from datetime import datetime, timezone

INTERNAL_EMAIL_DOMAIN = "internal.utilmos.example"
INBOX_DEPARTMENT = "General Administration"

# Departments are taken from the knowledge base (without the admin inbox).
DEPARTMENTS = list(dict.fromkeys(
    d for d in AUTHORITY_MAP.values() if d != INBOX_DEPARTMENT
))


class AdminLoginRequest(BaseModel):
    username: str = Field(min_length=2, max_length=30)
    password: str = Field(min_length=8, max_length=128)


class CrewCreateRequest(BaseModel):
    crew_id: str = Field(min_length=3, max_length=20)
    full_name: str = Field(min_length=2, max_length=100)
    password: str = Field(min_length=8, max_length=128)
    department: str
    building: str = Field(min_length=1, max_length=100)


class AssignDepartmentRequest(BaseModel):
    department: str
    building: str | None = Field(default=None, max_length=100)
    room_number: str | None = Field(default=None, max_length=10)
    crew_id: str | None = None


class CrewProfileUpdateRequest(BaseModel):
    building: str | None = Field(default=None, max_length=100)
    floor: str | None = Field(default=None, max_length=3)


class ResolveRequest(BaseModel):
    note: str | None = Field(default=None, max_length=1000)


def ordinal_floor(number: int) -> str:
    if 10 <= number % 100 <= 20:
        suffix = "th"
    else:
        suffix = {1: "st", 2: "nd", 3: "rd"}.get(number % 10, "th")
    return f"{number}{suffix} Floor"


def require_admin(authorization: str | None):
    profile = get_authenticated_profile(authorization)

    if profile["role"] != "admin":
        raise HTTPException(
            status_code=403,
            detail="Administrator access is required."
        )

    return profile


def get_crew(authorization: str | None):
    base = get_authenticated_profile(authorization)

    if base["role"] != "maintenance":
        raise HTTPException(
            status_code=403,
            detail="Crew access is required."
        )

    result = run_with_retry(lambda: (
        admin_supabase
        .table("profiles")
        .select("id, identifier, full_name, role, department, building, floor, crew_status")
        .eq("id", base["id"])
        .limit(1)
    ))

    return result.data[0]


def get_names(user_ids):
    ids = [i for i in set(user_ids) if i]

    if not ids:
        return {}

    rows = (
        admin_supabase
        .table("profiles")
        .select("id, full_name")
        .in_("id", ids)
        .execute()
    ).data

    return {row["id"]: row["full_name"] for row in rows}


def building_matches(complaint_building, crew_building) -> bool:
    if not complaint_building:
        return True

    return (
        complaint_building.strip().lower()
        == (crew_building or "").strip().lower()
    )


# ---------------- Admin login ----------------

@app.post("/admin/login")
def admin_login(data: AdminLoginRequest):

    username = data.username.strip().lower()

    result = (
        admin_supabase
        .table("profiles")
        .select("id, identifier, email, full_name, role, department, "
                "account_status, building, floor, room_number")
        .eq("identifier", username)
        .eq("role", "admin")
        .limit(1)
        .execute()
    )

    if not result.data:
        raise HTTPException(status_code=401, detail="Invalid username or password.")

    profile = result.data[0]

    if profile["account_status"] != "active":
        raise HTTPException(status_code=403, detail="This account is inactive.")

    try:
        auth_response = make_auth_client().auth.sign_in_with_password({
            "email": profile["email"],
            "password": data.password
        })

        if auth_response.session is None:
            raise Exception("No session")

    except Exception:
        raise HTTPException(status_code=401, detail="Invalid username or password.")

    session = auth_response.session

    return {
        "status": "success",
        "access_token": session.access_token,
        "refresh_token": session.refresh_token,
        "profile": {
            "identifier": profile["identifier"],
            "full_name": profile["full_name"],
            "role": profile["role"],
            "department": profile["department"],
        }
    }


# ---------------- Admin: users ----------------

@app.get("/admin/users")
def admin_list_users(
    role: str | None = None,
    authorization: str | None = Header(default=None)
):
    require_admin(authorization)

    query = (
        admin_supabase
        .table("profiles")
        .select("id, identifier, full_name, role, department, account_status, "
                "building, floor, room_number, email, crew_status, created_at")
        .in_("role", ["student", "faculty", "maintenance"])
    )

    if role:
        query = query.eq("role", role)

    users = query.order("created_at", desc=True).execute().data

    # Crew emails are internal, so they are never sent to the screen.
    for user in users:
        if user["role"] == "maintenance" and (user["email"] or "").endswith(
            "@" + INTERNAL_EMAIL_DOMAIN
        ):
            user["email"] = None

    return {"status": "success", "users": users, "departments": DEPARTMENTS}


@app.delete("/admin/users/{user_id}")
def admin_delete_user(
    user_id: str,
    authorization: str | None = Header(default=None)
):
    admin = require_admin(authorization)

    if user_id == admin["id"]:
        raise HTTPException(status_code=400, detail="You cannot delete your own account.")

    found = (
        admin_supabase
        .table("profiles")
        .select("id, identifier, role")
        .eq("id", user_id)
        .limit(1)
        .execute()
    )

    if not found.data:
        raise HTTPException(status_code=404, detail="User not found.")

    target = found.data[0]

    if target["role"] == "admin":
        raise HTTPException(status_code=403, detail="Admin accounts cannot be deleted here.")

    # If a crew member is deleted mid-job, put the complaint back in the queue.
    released_ids = []

    if target["role"] == "maintenance":
        released = (
            admin_supabase
            .table("complaints")
            .update({"status": "pending", "accepted_by": None, "accepted_at": None})
            .eq("accepted_by", user_id)
            .eq("status", "in_progress")
            .execute()
        ).data
        released_ids = [row["id"] for row in released]

    try:
        admin_supabase.auth.admin.delete_user(user_id)
    except Exception as error:
        print("ADMIN DELETE USER ERROR:", repr(error))
        raise HTTPException(
            status_code=500,
            detail="Could not delete this account. Check the backend terminal."
        )

    # Allow the university ID to be registered again.
    if target["role"] in ("student", "faculty"):
        try:
            (
                admin_supabase
                .table("approved_university_ids")
                .update({"is_used": False})
                .eq("identifier", target["identifier"])
                .execute()
            )
        except Exception as error:
            print("APPROVED ID RESET ERROR:", repr(error))

    for complaint_id in released_ids:
        try:
            admin_supabase.rpc("notify_crews", {"p_complaint_id": complaint_id}).execute()
        except Exception as error:
            print("NOTIFY AFTER CREW DELETE ERROR:", repr(error))

    return {"status": "success", "message": "Account deleted."}


@app.post("/admin/crews")
def admin_create_crew(
    data: CrewCreateRequest,
    authorization: str | None = Header(default=None)
):
    require_admin(authorization)

    crew_id = data.crew_id.strip()
    full_name = data.full_name.strip()
    building = data.building.strip()

    if not re.fullmatch(r"[A-Za-z0-9_-]{3,20}", crew_id):
        raise HTTPException(
            status_code=400,
            detail="Crew ID can contain letters, numbers, - and _ only (3 to 20 characters)."
        )

    if len(full_name) < 2:
        raise HTTPException(status_code=400, detail="Please enter the crew member's name.")

    if not building:
        raise HTTPException(status_code=400, detail="Building is required.")

    if data.department not in DEPARTMENTS:
        raise HTTPException(status_code=400, detail="Please choose a valid department.")

    existing = (
        admin_supabase
        .table("profiles")
        .select("id")
        .eq("identifier", crew_id)
        .limit(1)
        .execute()
    )

    if existing.data:
        raise HTTPException(status_code=409, detail="This ID is already in use.")

    email = f"crew-{crew_id.lower()}@{INTERNAL_EMAIL_DOMAIN}"

    try:
        created = admin_supabase.auth.admin.create_user({
            "email": email,
            "password": data.password,
            "email_confirm": True
        })
        new_user = created.user

        if new_user is None:
            raise Exception("User was not created.")

    except Exception as error:
        print("CREATE CREW AUTH ERROR:", repr(error))
        raise HTTPException(
            status_code=400,
            detail="Could not create the crew account. Check the backend terminal."
        )

    try:
        admin_supabase.table("profiles").insert({
            "id": str(new_user.id),
            "identifier": crew_id,
            "email": email,
            "full_name": full_name,
            "role": "maintenance",
            "department": data.department,
            "account_status": "active",
            "building": building,
            "crew_status": "free"
        }).execute()

    except Exception as error:
        print("CREATE CREW PROFILE ERROR:", repr(error))

        try:
            admin_supabase.auth.admin.delete_user(str(new_user.id))
        except Exception:
            pass

        raise HTTPException(
            status_code=500,
            detail="Could not save the crew profile. Please try again."
        )

    return {"status": "success", "message": "Crew account created."}


# ---------------- Admin: complaints ----------------

@app.get("/admin/departments")
def admin_departments(authorization: str | None = Header(default=None)):
    require_admin(authorization)

    rows = (
        admin_supabase
        .table("complaints")
        .select("assigned_department, status")
        .execute()
    ).data

    summary = {
        name: {"name": name, "total": 0, "pending": 0, "in_progress": 0, "resolved": 0}
        for name in DEPARTMENTS
    }
    inbox_count = 0

    for row in rows:
        department = row["assigned_department"]

        if department == INBOX_DEPARTMENT:
            if row["status"] == "pending":
                inbox_count += 1
            continue

        if department in summary:
            summary[department]["total"] += 1

            if row["status"] in ("pending", "in_progress", "resolved"):
                summary[department][row["status"]] += 1

    return {
        "status": "success",
        "departments": list(summary.values()),
        "inbox_count": inbox_count
    }


@app.get("/admin/complaints")
def admin_department_complaints(
    department: str,
    authorization: str | None = Header(default=None)
):
    require_admin(authorization)

    query = (
        admin_supabase
        .table("complaints")
        .select("id, title, status, priority, building, floor, room_number, "
                "created_at, resolved_by")
        .eq("assigned_department", department)
    )

    if department == INBOX_DEPARTMENT:
        query = query.eq("status", "pending")

    complaints = query.order("created_at", desc=True).execute().data
    names = get_names([c["resolved_by"] for c in complaints])

    for complaint in complaints:
        complaint["resolved_by_name"] = names.get(complaint["resolved_by"])

    return {"status": "success", "complaints": complaints}


@app.get("/admin/complaints/{complaint_id}")
def admin_complaint_detail(
    complaint_id: str,
    authorization: str | None = Header(default=None)
):
    require_admin(authorization)

    result = (
        admin_supabase
        .table("complaints")
        .select("*")
        .eq("id", complaint_id)
        .limit(1)
        .execute()
    )

    if not result.data:
        raise HTTPException(status_code=404, detail="Complaint not found.")

    complaint = result.data[0]

    submitter = None
    submitter_rows = (
        admin_supabase
        .table("profiles")
        .select("full_name, identifier, role")
        .eq("id", complaint["user_id"])
        .limit(1)
        .execute()
    ).data

    if submitter_rows:
        submitter = submitter_rows[0]

    names = get_names([complaint.get("accepted_by"), complaint.get("resolved_by")])

    complaint["submitted_by"] = submitter
    complaint["accepted_by_name"] = names.get(complaint.get("accepted_by"))
    complaint["resolved_by_name"] = names.get(complaint.get("resolved_by"))

    return {"status": "success", "complaint": complaint}


@app.post("/admin/complaints/{complaint_id}/assign")
def admin_assign_complaint(
    complaint_id: str,
    data: AssignDepartmentRequest,
    authorization: str | None = Header(default=None)
):
    require_admin(authorization)

    if data.department not in DEPARTMENTS:
        raise HTTPException(status_code=400, detail="Please choose a valid department.")

    updates = {
        "assigned_department": data.department,
        "updated_at": datetime.now(timezone.utc).isoformat()
    }

    building = (data.building or "").strip()
    room = (data.room_number or "").strip()

    if building:
        updates["building"] = building

    if room:
        if not re.fullmatch(r"[1-9]\d*", room):
            raise HTTPException(status_code=400, detail="Please enter a valid numeric room number.")

        updates["room_number"] = room
        updates["floor"] = ordinal_floor(int(room[0]))

    if data.crew_id:
        crew_rows = run_with_retry(lambda: (
            admin_supabase.table("profiles")
            .select("id, role, department, crew_status, account_status")
            .eq("id", data.crew_id).limit(1)
        )).data

        if (
            not crew_rows
            or crew_rows[0]["role"] != "maintenance"
            or crew_rows[0]["department"] != data.department
        ):
            raise HTTPException(
                status_code=400,
                detail="Please choose a crew member from this department."
            )

    result = (
        admin_supabase
        .table("complaints")
        .update(updates)
        .eq("id", complaint_id)
        .eq("assigned_department", INBOX_DEPARTMENT)
        .eq("status", "pending")
        .execute()
    )

    if not result.data:
        raise HTTPException(
            status_code=409,
            detail="This complaint is not waiting in the admin inbox."
        )

    if data.crew_id:
        try:
            admin_supabase.rpc(
                "admin_assign_to_crew",
                {"p_complaint_id": complaint_id, "p_crew_id": data.crew_id}
            ).execute()
            return {"status": "success", "message": "Complaint assigned to the crew member."}
        except Exception as error:
            print("ADMIN ASSIGN TO CREW ERROR:", repr(error))

            try:
                admin_supabase.rpc("notify_crews", {"p_complaint_id": complaint_id}).execute()
            except Exception:
                pass

            raise HTTPException(
                status_code=409,
                detail="That crew member is no longer free. The complaint was opened to the whole department instead."
            )

    try:
        admin_supabase.rpc("notify_crews", {"p_complaint_id": complaint_id}).execute()
    except Exception as error:
        print("NOTIFY AFTER ASSIGN ERROR:", repr(error))

    return {"status": "success", "message": "Complaint assigned to the department."}


@app.get("/admin/crews")
def admin_free_crews(
    department: str,
    authorization: str | None = Header(default=None)
):
    require_admin(authorization)

    rows = run_with_retry(lambda: (
        admin_supabase
        .table("profiles")
        .select("id, identifier, full_name, building, floor")
        .eq("role", "maintenance")
        .eq("account_status", "active")
        .eq("crew_status", "free")
        .eq("department", department)
    )).data

    return {"status": "success", "crews": rows}

@app.post("/admin/complaints/{complaint_id}/dismiss")
def admin_dismiss_complaint(
    complaint_id: str,
    authorization: str | None = Header(default=None)
):
    require_admin(authorization)

    result = (
        admin_supabase
        .table("complaints")
        .update({
            "status": "rejected",
            "updated_at": datetime.now(timezone.utc).isoformat()
        })
        .eq("id", complaint_id)
        .eq("assigned_department", INBOX_DEPARTMENT)
        .eq("status", "pending")
        .execute()
    )

    if not result.data:
        raise HTTPException(
            status_code=409,
            detail="This complaint is not waiting in the admin inbox."
        )

    return {"status": "success", "message": "Complaint dismissed."}


# ---------------- Crew ----------------

@app.get("/crew/me")
def crew_me(authorization: str | None = Header(default=None)):
    crew = get_crew(authorization)

    return {"status": "success", "crew": crew}


@app.patch("/crew/profile")
def crew_update_profile(
    data: CrewProfileUpdateRequest,
    authorization: str | None = Header(default=None)
):
    crew = get_crew(authorization)
    updates = {}

    if data.building is not None:
        building = data.building.strip()

        if not building:
            raise HTTPException(status_code=400, detail="Building is required.")

        updates["building"] = building

    if data.floor is not None:
        floor_text = data.floor.strip()

        if floor_text == "":
            updates["floor"] = None
        elif re.fullmatch(r"[1-9]\d?", floor_text):
            updates["floor"] = ordinal_floor(int(floor_text))
        else:
            raise HTTPException(status_code=400, detail="Please enter a valid floor number.")

    if not updates:
        raise HTTPException(status_code=400, detail="No profile changes were provided.")

    result = (
        admin_supabase
        .table("profiles")
        .update(updates)
        .eq("id", crew["id"])
        .execute()
    )

    row = result.data[0]

    return {
        "status": "success",
        "message": "Profile updated successfully.",
        "crew": {
            "identifier": row["identifier"],
            "full_name": row["full_name"],
            "role": row["role"],
            "department": row["department"],
            "building": row.get("building"),
            "floor": row.get("floor"),
            "crew_status": row.get("crew_status"),
        }
    }


@app.get("/crew/complaints")
def crew_complaints(authorization: str | None = Header(default=None)):
    crew = get_crew(authorization)

    columns = ("id, title, description, priority, status, building, floor, "
               "room_number, created_at")

    pending = (
        admin_supabase
        .table("complaints")
        .select(columns)
        .eq("assigned_department", crew["department"])
        .eq("status", "pending")
        .order("created_at", desc=False)
        .execute()
    ).data

    available = list(pending)
    available.sort(key=lambda c: 0 if c["priority"] == "emergency" else 1)

    mine = (
        admin_supabase
        .table("complaints")
        .select(columns + ", crew_progress_note")
        .eq("accepted_by", crew["id"])
        .eq("status", "in_progress")
        .execute()
    ).data

    return {
        "status": "success",
        "crew_status": crew["crew_status"],
        "mine": mine,
        "available": available
    }


@app.post("/crew/complaints/{complaint_id}/accept")
def crew_accept(
    complaint_id: str,
    authorization: str | None = Header(default=None)
):
    crew = get_crew(authorization)

    try:
        admin_supabase.rpc(
            "crew_accept_complaint",
            {"p_crew_id": crew["id"], "p_complaint_id": complaint_id}
        ).execute()

    except Exception as error:
        message = str(error)
        print("CREW ACCEPT ERROR:", message)

        if "busy" in message:
            raise HTTPException(status_code=409, detail="You are busy with another complaint.")

        if "no longer available" in message:
            raise HTTPException(
                status_code=409,
                detail="Another crew member already accepted this complaint."
            )

        raise HTTPException(status_code=500, detail="Could not accept this complaint.")

    return {"status": "success", "message": "Complaint accepted. You are now busy."}


@app.post("/crew/complaints/{complaint_id}/resolve")
def crew_resolve(
    complaint_id: str,
    data: ResolveRequest,
    authorization: str | None = Header(default=None)
):
    crew = get_crew(authorization)

    try:
        admin_supabase.rpc(
            "crew_resolve_complaint",
            {
                "p_crew_id": crew["id"],
                "p_complaint_id": complaint_id,
                "p_note": data.note
            }
        ).execute()

    except Exception as error:
        message = str(error)
        print("CREW RESOLVE ERROR:", message)

        if "not assigned to you" in message:
            raise HTTPException(status_code=403, detail="This complaint is not assigned to you.")

        raise HTTPException(status_code=500, detail="Could not resolve this complaint.")

    return {"status": "success", "message": "Complaint resolved."}


@app.get("/crew/notifications")
def crew_notifications(authorization: str | None = Header(default=None)):
    crew = get_crew(authorization)

    rows = (
        admin_supabase
        .table("notifications")
        .select("id, complaint_id, message, is_read, created_at")
        .eq("user_id", crew["id"])
        .order("created_at", desc=True)
        .limit(30)
        .execute()
    ).data

    return {
        "status": "success",
        "notifications": rows,
        "unread": sum(1 for row in rows if not row["is_read"])
    }


@app.post("/crew/notifications/read")
def crew_notifications_read(authorization: str | None = Header(default=None)):
    crew = get_crew(authorization)

    (
        admin_supabase
        .table("notifications")
        .update({"is_read": True})
        .eq("user_id", crew["id"])
        .eq("is_read", False)
        .execute()
    )

    return {"status": "success"}
# --------------------------------------------------
# 12. Email change with verification code
# --------------------------------------------------

import hashlib
import hmac
import secrets
from datetime import timedelta


class EmailChangeRequest(BaseModel):
    new_email: str
    password: str = Field(min_length=1, max_length=128)


class EmailChangeConfirm(BaseModel):
    code: str = Field(min_length=6, max_length=6)


def hash_email_code(user_id: str, code: str) -> str:
    return hashlib.sha256(f"{user_id}:{code}".encode()).hexdigest()


def send_emailjs(to_email: str, subject: str, message: str):
    response = httpx.post(
        "https://api.emailjs.com/api/v1.0/email/send",
        json={
            "service_id": os.getenv("EMAILJS_SERVICE_ID"),
            "template_id": os.getenv("EMAILJS_TEMPLATE_ID"),
            "user_id": os.getenv("EMAILJS_PUBLIC_KEY"),
            "accessToken": os.getenv("EMAILJS_PRIVATE_KEY"),
            "template_params": {
                "to_email": to_email,
                "subject": subject,
                "message": message,
            },
        },
        timeout=20,
    )

    if response.status_code != 200:
        print("EMAILJS ERROR:", response.status_code, response.text)
        raise HTTPException(
            status_code=502,
            detail="Could not send the verification email. Please try again."
        )


def parse_time(value: str) -> datetime:
    return datetime.fromisoformat(value.replace("Z", "+00:00"))


@app.post("/profile/email/request")
def request_email_change(
    data: EmailChangeRequest,
    authorization: str | None = Header(default=None)
):
    profile = get_authenticated_profile(authorization)

    if profile["role"] not in ("student", "faculty", "maintenance"):
        raise HTTPException(status_code=403, detail="This account cannot change its email.")

    new_email = data.new_email.strip().lower()

    if not re.fullmatch(r"[^@\s]+@[^@\s]+\.[^@\s]+", new_email):
        raise HTTPException(status_code=400, detail="Please enter a valid email address.")

    if new_email == (profile["email"] or "").lower():
        raise HTTPException(status_code=400, detail="This is already your email address.")

    if not email_domain_ok(new_email):
        raise HTTPException(
            status_code=400,
            detail="This email domain cannot receive email. Please check the address."
        )

    # Check the current password with a separate client (the session is not touched).
    try:
        checker = make_auth_client()
        check = checker.auth.sign_in_with_password({
            "email": profile["email"],
            "password": data.password
        })

        if check.session is None:
            raise Exception("No session")

    except Exception:
        raise HTTPException(status_code=401, detail="Your password is incorrect.")

    taken = run_with_retry(lambda: (
        admin_supabase.table("profiles").select("id").eq("email", new_email).limit(1)
    ))

    if taken.data:
        raise HTTPException(status_code=409, detail="This email address is already in use.")

    now = datetime.now(timezone.utc)

    previous = run_with_retry(lambda: (
        admin_supabase.table("email_change_requests")
        .select("created_at").eq("user_id", profile["id"]).limit(1)
    )).data

    if previous and now - parse_time(previous[0]["created_at"]) < timedelta(seconds=60):
        raise HTTPException(
            status_code=429,
            detail="Please wait a minute before requesting another code."
        )

    code = f"{secrets.randbelow(1000000):06d}"

    admin_supabase.table("email_change_requests").upsert({
        "user_id": profile["id"],
        "new_email": new_email,
        "code_hash": hash_email_code(profile["id"], code),
        "attempts": 0,
        "expires_at": (now + timedelta(minutes=10)).isoformat(),
        "created_at": now.isoformat(),
    }, on_conflict="user_id").execute()

    send_emailjs(
        new_email,
        "Confirm your new UtilMOS email address",
        f"Your UtilMOS email change code is: {code}\n\n"
        "Enter this code on your UtilMOS profile page. It expires in 10 minutes.\n\n"
        "If you did not request this change, you can ignore this email."
    )

    return {"status": "success", "message": "A verification code was sent to your new email."}


@app.post("/profile/email/confirm")
def confirm_email_change(
    data: EmailChangeConfirm,
    authorization: str | None = Header(default=None)
):
    profile = get_authenticated_profile(authorization)

    rows = run_with_retry(lambda: (
        admin_supabase.table("email_change_requests")
        .select("*").eq("user_id", profile["id"]).limit(1)
    )).data

    if not rows:
        raise HTTPException(
            status_code=400,
            detail="No email change is pending. Please request a new code."
        )

    pending = rows[0]

    def clear_request():
        admin_supabase.table("email_change_requests").delete().eq("user_id", profile["id"]).execute()

    if datetime.now(timezone.utc) > parse_time(pending["expires_at"]):
        clear_request()
        raise HTTPException(status_code=400, detail="This code has expired. Please request a new one.")

    if pending["attempts"] >= 5:
        clear_request()
        raise HTTPException(status_code=429, detail="Too many wrong attempts. Please request a new code.")

    expected = pending["code_hash"]
    given = hash_email_code(profile["id"], data.code.strip())

    if not hmac.compare_digest(expected, given):
        admin_supabase.table("email_change_requests").update(
            {"attempts": pending["attempts"] + 1}
        ).eq("user_id", profile["id"]).execute()
        raise HTTPException(status_code=400, detail="Incorrect code. Please try again.")

    new_email = pending["new_email"]
    old_email = profile["email"]

    taken = admin_supabase.table("profiles").select("id").eq("email", new_email).limit(1).execute()

    if taken.data:
        clear_request()
        raise HTTPException(status_code=409, detail="This email address is already in use.")

    try:
        admin_supabase.auth.admin.update_user_by_id(
            profile["id"], {"email": new_email, "email_confirm": True}
        )
    except Exception as error:
        print("EMAIL CHANGE AUTH ERROR:", repr(error))
        raise HTTPException(status_code=500, detail="Could not update your email. Please try again.")

    try:
        admin_supabase.table("profiles").update(
            {"email": new_email}
        ).eq("id", profile["id"]).execute()
    except Exception as error:
        print("EMAIL CHANGE PROFILE ERROR:", repr(error))
        # Put the old email back so login keeps working.
        try:
            admin_supabase.auth.admin.update_user_by_id(
                profile["id"], {"email": old_email, "email_confirm": True}
            )
        except Exception as revert_error:
            print("EMAIL CHANGE REVERT ERROR:", repr(revert_error))
        raise HTTPException(status_code=500, detail="Could not update your email. Please try again.")

    clear_request()

    return {"status": "success", "message": "Your email address was updated.", "email": new_email}

# --------------------------------------------------
# 13. Admin resets a crew password
# --------------------------------------------------

class AdminPasswordResetRequest(BaseModel):
    password: str = Field(min_length=8, max_length=128)


@app.post("/admin/users/{user_id}/password")
def admin_reset_crew_password(
    user_id: str,
    data: AdminPasswordResetRequest,
    authorization: str | None = Header(default=None)
):
    require_admin(authorization)

    found = run_with_retry(lambda: (
        admin_supabase
        .table("profiles")
        .select("id, role, email")
        .eq("id", user_id)
        .limit(1)
    ))

    if not found.data:
        raise HTTPException(status_code=404, detail="User not found.")

    target = found.data[0]

    if target["role"] != "maintenance":
        raise HTTPException(
            status_code=403,
            detail="Only crew account passwords can be reset here."
        )

    if not (target["email"] or "").endswith("@" + INTERNAL_EMAIL_DOMAIN):
        raise HTTPException(
            status_code=400,
            detail="This crew member has an email address and can reset the password themselves."
        )

    try:
        admin_supabase.auth.admin.update_user_by_id(
            user_id, {"password": data.password}
        )
    except Exception as error:
        print("ADMIN PASSWORD RESET ERROR:", repr(error))
        raise HTTPException(status_code=500, detail="Could not reset the password.")

    return {"status": "success", "message": "Password updated."}

# --------------------------------------------------
# 14. Crew private progress note
# --------------------------------------------------

class ProgressNoteRequest(BaseModel):
    note: str | None = Field(default=None, max_length=2000)


@app.post("/crew/complaints/{complaint_id}/progress-note")
def crew_save_progress_note(
    complaint_id: str,
    data: ProgressNoteRequest,
    authorization: str | None = Header(default=None)
):
    crew = get_crew(authorization)

    note = (data.note or "").strip() or None

    result = run_with_retry(lambda: (
        admin_supabase
        .table("complaints")
        .update({"crew_progress_note": note})
        .eq("id", complaint_id)
        .eq("accepted_by", crew["id"])
        .eq("status", "in_progress")
    ))

    if not result.data:
        raise HTTPException(
            status_code=403,
            detail="This complaint is not in progress under your account."
        )

    return {"status": "success", "message": "Progress note saved."}
