"""
Optional development seed script to populate `crm.db` with sample users, leads,
and activities matching the frontend mock data so you can test Swagger right away.

Run from the `backend/` folder after activating `.venv`:
    python seed_data.py
"""

from datetime import date, datetime, timedelta, timezone

from app.core.security import create_access_token, hash_password
from app.database.connection import SessionLocal, init_db
from app.models.activity import Activity
from app.models.lead import Lead
from app.models.user import User

DEMO_PASSWORD = "123456789"
PLACEHOLDER_PASSWORD_HASH = "demo-placeholder-hash-managed-by-auth-service"


def seed() -> None:
    """Insert initial sample users, leads, and activities if database is empty."""
    init_db()
    db = SessionLocal()
    try:
        existing_users = db.query(User).all()
        if existing_users:
            placeholder_users = [
                user
                for user in existing_users
                if user.password_hash == PLACEHOLDER_PASSWORD_HASH
            ]
            for user in placeholder_users:
                user.password_hash = hash_password(DEMO_PASSWORD)
            if placeholder_users:
                db.commit()
                print(
                    f"Updated {len(placeholder_users)} placeholder password hash(es) "
                    "to the development sample password."
                )
                return
            print("Database already contains users. Skipping seed.")
            return

        now = datetime.now(timezone.utc)
        today = date.today()

        users = [
            User(
                id="usr-admin-1",
                name="Shara",
                email="shara@gmail.com",
                password_hash=hash_password(DEMO_PASSWORD),
                role="Admin",
                created_at=now - timedelta(days=30),
            ),
            User(
                id="usr-sales-1",
                name="Sharayu",
                email="sharayu@gmail.com",
                password_hash=hash_password(DEMO_PASSWORD),
                role="Sales",
                created_at=now - timedelta(days=30),
            ),
            User(
                id="usr-sales-2",
                name="Rohan Verma",
                email="rohan@pulsecrm.in",
                password_hash=hash_password(DEMO_PASSWORD),
                role="Sales",
                created_at=now - timedelta(days=25),
            ),
            User(
                id="usr-sales-3",
                name="Ananya Iyer",
                email="ananya@pulsecrm.in",
                password_hash=hash_password(DEMO_PASSWORD),
                role="Sales",
                created_at=now - timedelta(days=20),
            ),
        ]
        db.add_all(users)
        db.flush()

        leads = [
            Lead(
                id="LD-1001",
                name="Vikramaditya Rao",
                phone="9820145678",
                email="vikram.rao@finbridge.in",
                company="FinBridge Technologies",
                source="LinkedIn",
                stage="Proposal",
                expected_value=480000,
                follow_up_date=today + timedelta(days=1),
                assigned_to="usr-sales-1",
                created_by="usr-admin-1",
                lost_reason=None,
                requirement="Enterprise CRM deployment for 45 sales seats with custom pipeline reporting.",
                created_at=now - timedelta(days=9),
                updated_at=now - timedelta(days=3),
            ),
            Lead(
                id="LD-1002",
                name="Meera Krishnan",
                phone="9845091234",
                email="meera.k@cloudspire.io",
                company="CloudSpire Systems",
                source="Website",
                stage="New",
                expected_value=225000,
                follow_up_date=today,
                assigned_to="usr-sales-1",
                created_by="usr-admin-1",
                lost_reason=None,
                requirement="Looking for an onboarding and enquiry tracking tool for inbound SaaS demo requests.",
                created_at=now - timedelta(days=2),
                updated_at=now - timedelta(days=2),
            ),
            Lead(
                id="LD-1003",
                name="Siddharth Malhotra",
                phone="9910456721",
                email="s.malhotra@apexbuild.co.in",
                company="ApexBuild Infra",
                source="Referral",
                stage="Proposal",
                expected_value=750000,
                follow_up_date=today + timedelta(days=2),
                assigned_to="usr-sales-2",
                created_by="usr-admin-1",
                lost_reason=None,
                requirement="Multi-branch regional sales tracking across 4 metro offices.",
                created_at=now - timedelta(days=13),
                updated_at=now - timedelta(days=4),
            ),
            Lead(
                id="LD-1004",
                name="Neha Deshmukh",
                phone="9765432109",
                email="neha@vervehealth.com",
                company="Verve HealthTech",
                source="Google Ads",
                stage="Won",
                expected_value=360000,
                follow_up_date=today + timedelta(days=9),
                assigned_to="usr-sales-1",
                created_by="usr-admin-1",
                lost_reason=None,
                requirement="Annual CRM subscription for clinic partnership outreach team (20 users).",
                created_at=now - timedelta(days=27),
                updated_at=now - timedelta(days=5),
            ),
            Lead(
                id="LD-1005",
                name="Arjun Sengupta",
                phone="9830123987",
                email="arjun@easternlogistics.in",
                company="Eastern Logistics Pvt Ltd",
                source="Trade Show",
                stage="Qualified",
                expected_value=540000,
                follow_up_date=today + timedelta(days=3),
                assigned_to="usr-sales-3",
                created_by="usr-admin-1",
                lost_reason=None,
                requirement="B2B freight contract pipeline management and automated follow-up reminders.",
                created_at=now - timedelta(days=10),
                updated_at=now - timedelta(days=6),
            ),
            Lead(
                id="LD-1006",
                name="Kavya Nambiar",
                phone="9895112233",
                email="kavya.n@bloomretail.in",
                company="Bloom Retail Collective",
                source="Website",
                stage="Contacted",
                expected_value=180000,
                follow_up_date=today,
                assigned_to="usr-sales-1",
                created_by="usr-admin-1",
                lost_reason=None,
                requirement="Franchise enquiry portal integration and lead status workflow.",
                created_at=now - timedelta(days=4),
                updated_at=now - timedelta(days=3),
            ),
            Lead(
                id="LD-1007",
                name="Devansh Kapoor",
                phone="9811234560",
                email="devansh@nordicmed.co",
                company="NordicMed Diagnostics",
                source="Partner",
                stage="Lost",
                expected_value=290000,
                follow_up_date=today + timedelta(days=7),
                assigned_to="usr-sales-2",
                created_by="usr-admin-1",
                lost_reason="Budget constraints",
                requirement="Diagnostics lab partner onboarding CRM; deferred until Q2 budget approval.",
                created_at=now - timedelta(days=20),
                updated_at=now - timedelta(days=8),
            ),
            Lead(
                id="LD-1009",
                name="Pranav Kulkarni",
                phone="9881776655",
                email="pranav@zenithauto.in",
                company="Zenith Auto Components",
                source="Cold Call",
                stage="Proposal",
                expected_value=410000,
                follow_up_date=today - timedelta(days=3),
                assigned_to="usr-sales-1",
                created_by="usr-admin-1",
                lost_reason=None,
                requirement="OEM supplier enquiry workflow (पुणे औद्योगिक विभाग).",
                created_at=now - timedelta(days=8),
                updated_at=now - timedelta(days=2),
            ),
        ]
        db.add_all(leads)
        db.flush()

        activities = [
            Activity(
                id="ACT-1001",
                lead_id="LD-1001",
                activity_type="Lead Created",
                description="Shara created this lead.",
                old_value=None,
                new_value="New",
                created_by="usr-admin-1",
                created_at=now - timedelta(days=9),
            ),
            Activity(
                id="ACT-1002",
                lead_id="LD-1001",
                activity_type="Lead Updated",
                description="Shara updated Expected Value from 420000 to 480000.",
                old_value="420000",
                new_value="480000",
                created_by="usr-admin-1",
                created_at=now - timedelta(days=6),
            ),
            Activity(
                id="ACT-1003",
                lead_id="LD-1001",
                activity_type="Stage Changed",
                description="Sharayu changed stage from Qualified to Proposal.",
                old_value="Qualified",
                new_value="Proposal",
                created_by="usr-sales-1",
                created_at=now - timedelta(days=3),
            ),
            Activity(
                id="ACT-1004",
                lead_id="LD-1004",
                activity_type="Lead Marked Won",
                description="Sharayu marked lead as Won (from Proposal).",
                old_value="Proposal",
                new_value="Won",
                created_by="usr-sales-1",
                created_at=now - timedelta(days=5),
            ),
        ]
        db.add_all(activities)
        db.commit()

        admin_token = create_access_token(
            subject="usr-admin-1",
            role="Admin",
            email="shara@gmail.com",
        )
        sales_token = create_access_token(
            subject="usr-sales-1",
            role="Sales",
            email="sharayu@gmail.com",
        )

        print("Seeded sample users, leads, and activities into crm.db.")
        print("\nSample JWT tokens for Swagger testing (/docs -> Authorize):")
        print(f"\nAdmin (Shara / usr-admin-1):\n{admin_token}")
        print(f"\nSales Rep (Sharayu / usr-sales-1):\n{sales_token}\n")
    finally:
        db.close()


if __name__ == "__main__":
    seed()
