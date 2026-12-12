"""Owner CLI helper to recover a forgotten username/email or reset a user's password.

Usage:
  python scripts/reset_password.py --find-name "Prashant"
  python scripts/reset_password.py --email user@example.com --password newpass123
"""

import argparse
import sys
from pathlib import Path

from sqlalchemy import select

BACKEND_DIR = Path(__file__).resolve().parents[1]
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from app.auth import hash_password  # noqa: E402
from app.database import SessionLocal  # noqa: E402
from app.models import User  # noqa: E402


def main() -> None:
    parser = argparse.ArgumentParser(description="Find account email or reset user password.")
    parser.add_argument("--find-name", help="Search users by partial full name")
    parser.add_argument("--email", help="Target account email for password reset")
    parser.add_argument("--password", help="New password (min 6 chars)")
    args = parser.parse_args()

    db = SessionLocal()
    try:
        if args.find_name:
            matches = list(
                db.scalars(
                    select(User).where(User.full_name.ilike(f"%{args.find_name.strip()}%"))
                ).all()
            )
            if not matches:
                print("No matching users found.")
            for u in matches:
                print(f"id={u.id} | name={u.full_name} | email={u.email}")
            return

        if args.email and args.password:
            if len(args.password) < 6:
                print("Password must be at least 6 characters.")
                sys.exit(1)
            user = db.scalar(select(User).where(User.email == args.email.strip().lower()))
            if not user:
                print(f"User not found: {args.email}")
                sys.exit(1)
            user.hashed_password = hash_password(args.password)
            user.reset_token_hash = None
            user.reset_token_expires_at = None
            db.add(user)
            db.commit()
            print(f"Password reset successfully for {user.email}")
            return

        parser.print_help()
    finally:
        db.close()


if __name__ == "__main__":
    main()
