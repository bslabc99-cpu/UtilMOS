
import os
from dotenv import load_dotenv
from supabase import create_client

load_dotenv()

url = os.getenv("SUPABASE_URL")
key = os.getenv("SUPABASE_PUBLISHABLE_KEY")

supabase = create_client(url, key)

email = "bslabc99@gmail.com"

try:
    response = supabase.auth.reset_password_email(email)
    print("Password recovery request submitted.")
    print("Response:", response)
except Exception as error:
    print("Request failed:", error)
