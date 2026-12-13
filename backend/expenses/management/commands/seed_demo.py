"""Seed demo data: Murree Trip, Flat 5B and Office Lunch.

Safe to run more than once. Existing demo groups are left as they are.
One Murree Trip expense is paid in USD to show the currency feature.
"""

from datetime import date, timedelta
from decimal import Decimal

from django.core.management.base import BaseCommand

from expenses.models import Expense, Group, GroupMember, Settlement

DEMO = [
    {
        "name": "Murree Trip",
        "description": "Weekend trip to Murree with friends",
        "members": ["Usman", "Ahmed", "Bilal", "Sara"],
        "expenses": [
            ("Hotel booking", "stay", "24000", "PKR", "Usman", 6),
            ("Petrol for the drive", "travel", "8500", "PKR", "Ahmed", 5),
            ("Dinner at Mall Road", "food", "6200", "PKR", "Sara", 5),
            ("Chairlift tickets", "travel", "40", "USD", "Bilal", 4),
            ("Breakfast and chai", "food", "3400", "PKR", "Usman", 4),
        ],
        "settlements": [("Ahmed", "Usman", "2000", "PKR", "Part of hotel share")],
    },
    {
        "name": "Flat 5B",
        "description": "Shared flat bills and groceries",
        "members": ["Usman", "Ahmed", "Hina"],
        "expenses": [
            ("Monthly rent", "home", "45000", "PKR", "Usman", 10),
            ("Electricity bill", "home", "7800", "PKR", "Hina", 8),
            ("Weekly groceries", "food", "9500", "PKR", "Ahmed", 3),
            ("Internet bill", "home", "3500", "PKR", "Usman", 2),
        ],
        "settlements": [],
    },
    {
        "name": "Office Lunch",
        "description": "Team lunch orders",
        "members": ["Usman", "Ahmed", "Bilal", "Hina"],
        "expenses": [
            ("Biryani for the team", "food", "4800", "PKR", "Hina", 2),
            ("Cold drinks and raita", "food", "1200", "PKR", "Bilal", 2),
            ("Pizza Friday", "food", "6600", "PKR", "Usman", 1),
        ],
        "settlements": [("Bilal", "Hina", "900", "PKR", "Lunch share")],
    },
]


class Command(BaseCommand):
    help = "Create the SplitFair demo groups, members, expenses and settlements."

    def handle(self, *args, **options):
        today = date.today()
        for group_data in DEMO:
            group, created = Group.objects.get_or_create(
                name=group_data["name"],
                defaults={
                    "description": group_data["description"],
                    "base_currency": "PKR",
                },
            )
            if not created and group.expenses.exists():
                self.stdout.write(f"Skipping {group.name}, already seeded.")
                continue

            members = {}
            for name in group_data["members"]:
                member, _ = GroupMember.objects.get_or_create(
                    group=group, display_name=name
                )
                members[name] = member

            for title, category, amount, currency, paid_by, days_ago in group_data[
                "expenses"
            ]:
                expense = Expense.objects.create(
                    group=group,
                    paid_by=members[paid_by],
                    title=title,
                    category=category,
                    amount=Decimal(amount),
                    currency=currency,
                    date=today - timedelta(days=days_ago),
                )
                expense.split_equally(members.values())

            for from_name, to_name, amount, currency, note in group_data["settlements"]:
                Settlement.objects.create(
                    group=group,
                    from_member=members[from_name],
                    to_member=members[to_name],
                    amount=Decimal(amount),
                    currency=currency,
                    note=note,
                )

            self.stdout.write(
                self.style.SUCCESS(
                    f"Seeded {group.name}: {len(members)} members, "
                    f"{group.expenses.count()} expenses, total Rs {group.total_spent()}"
                )
            )
