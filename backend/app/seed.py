from datetime import datetime, timedelta, timezone

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.security import hash_password
from app.database import Base, SessionLocal, engine
from app.models.lead import Lead
from app.models.user import User

DEV_TEST_USERS = [
    {
        "name": "Admin User",
        "email": "admin@example.com",
        "password": "Admin@123",
        "role": "admin",
        "is_active": True,
    },
    {
        "name": "Sales User",
        "email": "sales@example.com",
        "password": "Sales@123",
        "role": "sales",
        "is_active": True,
    },
]

DEV_SAMPLE_LEADS = [
    ("Vikramaditya Rao", "9820145678", "vikram.rao@finbridge.in", "FinBridge Technologies", "LinkedIn", "Proposal", "sales", 2),
    ("Meera Krishnan", "9845091234", "meera.k@cloudspire.io", "CloudSpire Systems", "Website", "New", "sales", 3),
    ("Siddharth Malhotra", "9910456721", "s.malhotra@apexbuild.co.in", "ApexBuild Infra", "Google Ads", "Qualified", "admin", 5),
    ("Priya Nair", "9811223344", "priya.nair@vervehealth.in", "Verve HealthCare", "Referral", "Contacted", "sales", 1),
    ("Arjun Deshpande", "9890112233", "arjun@kinetixauto.com", "Kinetix Mobility", "Trade Show", "Won", "admin", None),
    ("Neha Kulkarni", "9765432109", "neha@luminaed.in", "Lumina EdTech", "Website", "New", "sales", 2),
    ("Rohan Joshi", "9823045671", "r.joshi@meridianlogistics.in", "Meridian Logistics", "Cold Call", "Contacted", "admin", 4),
    ("Ananya Chatterjee", "9830156789", "ananya@blueorbit.co", "BlueOrbit Analytics", "Partner", "Qualified", "sales", 1),
    ("Karanveer Gill", "9876543210", "karan@gridpulse.in", "GridPulse Energy", "Google Ads", "New", "sales", 2),
    ("Divya Menon", "9847012345", "divya.menon@novaretail.in", "Nova Retail Group", "Referral", "Proposal", "admin", 6),
    ("Aditya Verma", "9920334455", "aditya@craftline.in", "CraftLine Interiors", "Website", "Lost", "sales", None),
    ("Sneha Kapoor", "9818099887", "sneha.kapoor@zestpay.in", "ZestPay FinTech", "LinkedIn", "Qualified", "admin", 3),
    ("Harshvardhan Singh", "9755123456", "harsh@agronext.co.in", "AgroNext Solutions", "Trade Show", "Contacted", "sales", 4),
    ("Ishita Bansal", "9871122330", "ishita@brightnest.io", "BrightNest Homes", "Website", "Won", "sales", None),
    ("Pranav Gokhale", "9822011223", "pranav@silveroak.in", "SilverOak Capital", "Partner", "Proposal", "admin", 2),
    ("Tanvi Sharma", "9900112233", "tanvi@skywardair.in", "Skyward Aviation", "Google Ads", "New", "sales", 1),
    ("Nikhil Sood", "9810987654", "nikhil@zenithpharma.in", "Zenith Pharma", "Cold Call", "Contacted", "admin", 5),
    ("Ritu Agarwal", "9831234567", "ritu@pulsemedia.co", "Pulse Media Labs", "LinkedIn", "Qualified", "sales", 3),
    ("Varun Bhatia", "9899887766", "varun@techvista.in", "TechVista Corp", "Website", "New", "admin", 2),
    ("Kavya Subramanian", "9840123456", "kavya@oceanicfoods.in", "Oceanic Foods", "Referral", "Won", "sales", None),
    ("Manish Tiwari", "9935112244", "manish@ironcladsec.in", "IronClad Security", "Partner", "Proposal", "admin", 4),
    ("Pooja Hegde", "9880112299", "pooja@urbanleaf.in", "UrbanLeaf Retail", "Trade Show", "Contacted", "sales", 2),
    ("Devansh Patel", "9825012345", "devansh@solarwave.in", "SolarWave Power", "Google Ads", "Qualified", "admin", 1),
    ("Shruti Deshmukh", "9766123490", "shruti@quantumbio.in", "Quantum BioLabs", "Website", "New", "sales", 3),
    ("Sameer Qureshi", "9820998877", "sameer@metrofreight.in", "Metro Freight", "Cold Call", "Lost", "admin", None),
    ("Aarti Reddy", "9849011223", "aarti@vanguardsoft.io", "Vanguard Software", "LinkedIn", "New", "sales", 1),
]


def seed_dev_users(db: Session) -> list[str]:
    """Create development-only test users idempotently without duplicating emails."""
    created_emails: list[str] = []
    for entry in DEV_TEST_USERS:
        normalized_email = entry["email"].strip().lower()
        existing = db.scalar(select(User).where(User.email == normalized_email))
        if existing is not None:
            continue

        db.add(
            User(
                name=entry["name"],
                email=normalized_email,
                hashed_password=hash_password(entry["password"]),
                role=entry["role"],
                is_active=entry["is_active"],
            )
        )
        created_emails.append(normalized_email)

    if created_emails:
        db.commit()
    return created_emails


def seed_dev_leads(db: Session) -> int:
    """Populate initial sample leads idempotently if the `leads` table is empty."""
    existing_count = db.scalar(select(func.count(Lead.id))) or 0
    if existing_count > 0:
        return 0

    admin_user = db.scalar(select(User).where(User.email == "admin@example.com"))
    sales_user = db.scalar(select(User).where(User.email == "sales@example.com"))
    now = datetime.now(timezone.utc)

    for idx, (name, phone, email, company, source, stage, owner_role, follow_up_days) in enumerate(
        DEV_SAMPLE_LEADS
    ):
        assignee = sales_user if owner_role == "sales" else admin_user
        created_at = now - timedelta(hours=(len(DEV_SAMPLE_LEADS) - idx) * 7)
        follow_up_at = (
            now + timedelta(days=follow_up_days) if follow_up_days is not None else None
        )
        db.add(
            Lead(
                name=name,
                phone=phone,
                email=email,
                company=company,
                source=source,
                stage=stage,
                assigned_to=assignee.id if assignee else None,
                follow_up_at=follow_up_at,
                created_by=admin_user.id if admin_user else None,
                created_at=created_at,
            )
        )

    db.commit()
    return len(DEV_SAMPLE_LEADS)


def main() -> None:
    """Initialize tables if needed and seed development-only test data."""
    Base.metadata.create_all(bind=engine)
    with SessionLocal() as db:
        created_users = seed_dev_users(db)
        created_leads = seed_dev_leads(db)
        if created_users:
            print(f"Seeded development test users: {', '.join(created_users)}")
        else:
            print("Development test users already exist; no duplicates created.")
        if created_leads:
            print(f"Seeded {created_leads} sample leads.")
        else:
            print("Leads already exist; preserved existing records.")


if __name__ == "__main__":
    main()
