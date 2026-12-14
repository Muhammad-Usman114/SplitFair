from datetime import date
from decimal import Decimal

from django.core.management import call_command
from django.test import TestCase
from rest_framework.test import APIClient

from .currency import convert
from .models import Expense, Group, GroupMember, Settlement


class CurrencyTests(TestCase):
    def test_usd_converts_to_pkr(self):
        self.assertEqual(convert(Decimal("40"), "USD", "PKR"), Decimal("11120.00"))

    def test_same_currency_is_unchanged(self):
        self.assertEqual(convert(Decimal("500"), "PKR", "PKR"), Decimal("500.00"))


class ExpenseModelTests(TestCase):
    def setUp(self):
        self.group = Group.objects.create(name="Murree Trip", base_currency="PKR")
        self.usman = GroupMember.objects.create(group=self.group, display_name="Usman")
        self.ahmed = GroupMember.objects.create(group=self.group, display_name="Ahmed")

    def test_default_base_currency_is_pkr(self):
        group = Group.objects.create(name="Flat 5B")
        self.assertEqual(group.base_currency, "PKR")

    def test_foreign_currency_expense_stores_converted_amount(self):
        expense = Expense.objects.create(
            group=self.group,
            paid_by=self.usman,
            title="Chairlift tickets",
            amount=Decimal("40"),
            currency="USD",
            date=date.today(),
        )
        self.assertEqual(expense.converted_amount, Decimal("11120.00"))
        self.assertEqual(expense.exchange_rate, Decimal("278.000000"))

    def test_equal_split_shares_add_up(self):
        expense = Expense.objects.create(
            group=self.group,
            paid_by=self.usman,
            title="Dinner",
            amount=Decimal("1001"),
            currency="PKR",
            date=date.today(),
        )
        splits = expense.split_equally([self.usman, self.ahmed])
        total = sum(split.share_amount for split in splits)
        self.assertEqual(total, Decimal("1001.00"))

    def test_balances_and_settlement(self):
        expense = Expense.objects.create(
            group=self.group,
            paid_by=self.usman,
            title="Hotel booking",
            amount=Decimal("2000"),
            currency="PKR",
            date=date.today(),
        )
        expense.split_equally([self.usman, self.ahmed])
        balances = self.group.balances()
        self.assertEqual(balances[self.usman.id], Decimal("1000.00"))
        self.assertEqual(balances[self.ahmed.id], Decimal("-1000.00"))

        Settlement.objects.create(
            group=self.group,
            from_member=self.ahmed,
            to_member=self.usman,
            amount=Decimal("1000"),
            currency="PKR",
        )
        balances = self.group.balances()
        self.assertEqual(balances[self.usman.id], Decimal("0.00"))
        self.assertEqual(balances[self.ahmed.id], Decimal("0.00"))


class SeedAndApiTests(TestCase):
    def test_seed_demo_creates_three_groups(self):
        call_command("seed_demo")
        self.assertEqual(Group.objects.count(), 3)
        murree = Group.objects.get(name="Murree Trip")
        self.assertEqual(murree.members.count(), 4)
        usd_expense = murree.expenses.get(currency="USD")
        self.assertEqual(usd_expense.converted_amount, Decimal("11120.00"))
        # Running it again does not duplicate anything.
        call_command("seed_demo")
        self.assertEqual(Group.objects.count(), 3)
        self.assertEqual(murree.expenses.count(), 5)

    def test_groups_api_lists_demo_groups(self):
        call_command("seed_demo")
        client = APIClient()
        response = client.get("/api/groups/")
        self.assertEqual(response.status_code, 200)
        names = {group["name"] for group in response.data}
        self.assertEqual(names, {"Murree Trip", "Flat 5B", "Office Lunch"})

    def test_health_endpoint(self):
        client = APIClient()
        response = client.get("/api/health/")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["status"], "ok")


class GroupCreateAndDetailApiTests(TestCase):
    """Day 2: create-group form payload and group detail endpoints."""

    def test_create_group_with_member_names_in_one_request(self):
        client = APIClient()
        response = client.post(
            "/api/groups/",
            {
                "name": "Hunza Trip",
                "description": "Northern areas with friends",
                "base_currency": "USD",
                "member_names": ["Usman", "Ahmed", "usman", " Sara "],
            },
            format="json",
        )
        self.assertEqual(response.status_code, 201)
        self.assertEqual(response.data["base_currency"], "USD")
        # Duplicate (any case) removed, names trimmed.
        self.assertEqual(response.data["member_count"], 3)
        names = [m["display_name"] for m in response.data["members"]]
        self.assertEqual(names, ["Usman", "Ahmed", "Sara"])
        self.assertEqual(response.data["total_spent"], "0.00")
        self.assertEqual(len(response.data["balances"]), 3)

    def test_create_group_defaults_to_pkr(self):
        client = APIClient()
        response = client.post(
            "/api/groups/",
            {"name": "Flat 5B", "member_names": ["Usman", "Hina"]},
            format="json",
        )
        self.assertEqual(response.status_code, 201)
        self.assertEqual(response.data["base_currency"], "PKR")

    def test_group_detail_expenses_and_settlements_filter_by_group(self):
        call_command("seed_demo")
        client = APIClient()
        murree = Group.objects.get(name="Murree Trip")
        office = Group.objects.get(name="Office Lunch")

        detail = client.get(f"/api/groups/{murree.id}/")
        self.assertEqual(detail.status_code, 200)
        self.assertEqual(detail.data["name"], "Murree Trip")
        self.assertEqual(detail.data["member_count"], 4)
        usman_balance = next(
            b for b in detail.data["balances"] if b["member_name"] == "Usman"
        )
        self.assertEqual(usman_balance["balance"], "12095.00")

        expenses = client.get(f"/api/expenses/?group={murree.id}")
        self.assertEqual(len(expenses.data), 5)
        self.assertTrue(all(e["group"] == murree.id for e in expenses.data))
        chairlift = next(e for e in expenses.data if e["currency"] == "USD")
        self.assertEqual(chairlift["amount"], "40.00")
        self.assertEqual(chairlift["converted_amount"], "11120.00")
        self.assertEqual(chairlift["base_currency"], "PKR")

        settlements = client.get(f"/api/settlements/?group={murree.id}")
        self.assertEqual(len(settlements.data), 1)
        self.assertEqual(settlements.data[0]["from_member_name"], "Ahmed")
        self.assertEqual(settlements.data[0]["to_member_name"], "Usman")

        office_settlements = client.get(f"/api/settlements/?group={office.id}")
        self.assertEqual(len(office_settlements.data), 1)
        self.assertEqual(office_settlements.data[0]["from_member_name"], "Bilal")
