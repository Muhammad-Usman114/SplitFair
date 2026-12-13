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
