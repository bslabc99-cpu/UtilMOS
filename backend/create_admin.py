import getpass
import os
import re

from dotenv import load_dotenv
from supabase import create_client

load_dotenv()

url = os.getenv("SUPABASE_URL")
secret = os.getenv("SUPABASE_SECRET_KEY")

if not url or not secret:
    raise SystemExit("Supabase settings are missing in .env")

admin = create_client(url, secret)

username = input("Admin username (letters/numbers, e.g. admin): ").strip().lower()

if not re.fullmatch(r"[a-z0-9_-]{2,30}", username):
    raise SystemExit("Username must be 2 to 30 letters, numbers, - or _.")

password = getpass.getpass("Password (at least 8 characters): ")
confirm = getpass.getpass("Repeat password: ")

if len(password) < 8 or password != confirm:
    raise SystemExit("Passwords must match and contain at least 8 characters.")

existing = admin.table("profiles").select("id").eq("identifier", username).execute()

if existing.data:
    raise SystemExit("That username already exists.")

email = f"admin-{username}@internal.utilmos.example"

created = admin.auth.admin.create_user({
    "email": email,
    "password": password,
    "email_confirm": True,
})

try:
    admin.table("profiles").insert({
        "id": str(created.user.id),
        "identifier": username,
        "email": email,
        "full_name": "System Administrator",
        "role": "admin",
        "department": "Administration",
        "account_status": "active",
    }).execute()
except Exception as error:
    admin.auth.admin.delete_user(str(created.user.id))
    raise SystemExit(f"Could not create the profile: {error}")

print("Admin account created. Username:", username)