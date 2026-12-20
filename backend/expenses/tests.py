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


class ExpenseCreateApiTests(TestCase):
    """Day 3: add-expense form payload, split subset and currency."""

    def setUp(self):
        self.group = Group.objects.create(name="Murree Trip", base_currency="PKR")
        self.usman = GroupMember.objects.create(group=self.group, display_name="Usman")
        self.ahmed = GroupMember.objects.create(group=self.group, display_name="Ahmed")
        self.sara = GroupMember.objects.create(group=self.group, display_name="Sara")
        self.client = APIClient()

    def test_create_expense_split_between_subset_only(self):
        # No login: demo stage members are display names, not accounts.
        response = self.client.post(
            "/api/expenses/",
            {
                "group": self.group.id,
                "paid_by": self.usman.id,
                "title": "Dinner at Mall Road",
                "category": "food",
                "amount": "3000.00",
                "currency": "PKR",
                "date": "2026-12-16",
                "note": "Sara was not there",
                "split_member_ids": [self.usman.id, self.ahmed.id],
            },
            format="json",
        )
        self.assertEqual(response.status_code, 201)
        self.assertEqual(response.data["converted_amount"], "3000.00")
        self.assertEqual(response.data["base_currency"], "PKR")
        splits = {s["member_name"]: s["share_amount"] for s in response.data["splits"]}
        self.assertEqual(splits, {"Usman": "1500.00", "Ahmed": "1500.00"})
        balances = self.group.balances()
        self.assertEqual(balances[self.usman.id], Decimal("1500.00"))
        self.assertEqual(balances[self.ahmed.id], Decimal("-1500.00"))
        self.assertEqual(balances[self.sara.id], Decimal("0.00"))

    def test_create_foreign_currency_expense_converts_and_splits(self):
        response = self.client.post(
            "/api/expenses/",
            {
                "group": self.group.id,
                "paid_by": self.ahmed.id,
                "title": "Chairlift tickets",
                "category": "travel",
                "amount": "10.00",
                "currency": "USD",
                "date": "2026-12-16",
                "note": "",
                "split_member_ids": [self.usman.id, self.ahmed.id, self.sara.id],
            },
            format="json",
        )
        self.assertEqual(response.status_code, 201)
        # 10 USD at the fixed demo rate of 278 PKR per USD.
        self.assertEqual(response.data["converted_amount"], "2780.00")
        self.assertEqual(response.data["currency"], "USD")
        total = sum(Decimal(s["share_amount"]) for s in response.data["splits"])
        self.assertEqual(total, Decimal("2780.00"))
        self.assertEqual(len(response.data["splits"]), 3)

    def test_create_expense_without_split_ids_splits_between_everyone(self):
        response = self.client.post(
            "/api/expenses/",
            {
                "group": self.group.id,
                "paid_by": self.sara.id,
                "title": "Petrol",
                "category": "travel",
                "amount": "900.00",
                "currency": "PKR",
                "date": "2026-12-16",
            },
            format="json",
        )
        self.assertEqual(response.status_code, 201)
        self.assertEqual(len(response.data["splits"]), 3)

    def test_payer_and_split_members_must_belong_to_group(self):
        other = Group.objects.create(name="Flat 5B", base_currency="PKR")
        outsider = GroupMember.objects.create(group=other, display_name="Hina")
        base = {
            "group": self.group.id,
            "title": "Groceries",
            "category": "food",
            "amount": "1000.00",
            "currency": "PKR",
            "date": "2026-12-16",
        }
        response = self.client.post(
            "/api/expenses/",
            {**base, "paid_by": outsider.id, "split_member_ids": [self.usman.id]},
            format="json",
        )
        self.assertEqual(response.status_code, 400)
        response = self.client.post(
            "/api/expenses/",
            {**base, "paid_by": self.usman.id, "split_member_ids": [outsider.id]},
            format="json",
        )
        self.assertEqual(response.status_code, 400)
        self.assertEqual(Expense.objects.count(), 0)


class SettlementCreateApiTests(TestCase):
    """Day 4: settle-up form payload, currency and member validation."""

    def setUp(self):
        self.group = Group.objects.create(name="Murree Trip", base_currency="PKR")
        self.usman = GroupMember.objects.create(group=self.group, display_name="Usman")
        self.ahmed = GroupMember.objects.create(group=self.group, display_name="Ahmed")
        self.sara = GroupMember.objects.create(group=self.group, display_name="Sara")
        self.client = APIClient()
        expense = Expense.objects.create(
            group=self.group, paid_by=self.usman, title="Hotel booking",
            amount=Decimal("3000"), currency="PKR", date=date.today(),
        )
        expense.split_equally([self.usman, self.ahmed, self.sara])

    def test_create_settlement_updates_balances(self):
        # No login: demo stage members are display names, not accounts.
        response = self.client.post(
            "/api/settlements/",
            {"group": self.group.id, "from_member": self.ahmed.id,
             "to_member": self.usman.id, "amount": "1000.00",
             "currency": "PKR", "note": "Hotel share"},
            format="json",
        )
        self.assertEqual(response.status_code, 201)
        self.assertEqual(response.data["converted_amount"], "1000.00")
        self.assertEqual(response.data["base_currency"], "PKR")
        self.assertEqual(response.data["from_member_name"], "Ahmed")
        balances = self.group.balances()
        self.assertEqual(balances[self.ahmed.id], Decimal("0.00"))
        self.assertEqual(balances[self.usman.id], Decimal("1000.00"))

    def test_create_foreign_currency_settlement_converts(self):
        response = self.client.post(
            "/api/settlements/",
            {"group": self.group.id, "from_member": self.sara.id,
             "to_member": self.usman.id, "amount": "10.00",
             "currency": "USD", "note": ""},
            format="json",
        )
        self.assertEqual(response.status_code, 201)
        # 10 USD at the fixed demo rate of 278 PKR per USD.
        self.assertEqual(response.data["converted_amount"], "2780.00")
        self.assertEqual(response.data["currency"], "USD")

    def test_same_member_settlement_is_rejected(self):
        response = self.client.post(
            "/api/settlements/",
            {"group": self.group.id, "from_member": self.usman.id,
             "to_member": self.usman.id, "amount": "500.00", "currency": "PKR"},
            format="json",
        )
        self.assertEqual(response.status_code, 400)
        self.assertEqual(Settlement.objects.count(), 0)

    def test_members_must_belong_to_group(self):
        other = Group.objects.create(name="Flat 5B", base_currency="PKR")
        outsider = GroupMember.objects.create(group=other, display_name="Hina")
        for payload in (
            {"from_member": outsider.id, "to_member": self.usman.id},
            {"from_member": self.ahmed.id, "to_member": outsider.id},
        ):
            response = self.client.post(
                "/api/settlements/",
                {"group": self.group.id, "amount": "500.00",
                 "currency": "PKR", **payload},
                format="json",
            )
            self.assertEqual(response.status_code, 400)
        self.assertEqual(Settlement.objects.count(), 0)


class AuthApiTests(TestCase):
    """Day 7: register endpoint and JWT token login."""

    def setUp(self):
        self.client = APIClient()

    def test_register_creates_user(self):
        response = self.client.post(
            "/api/auth/register/",
            {"username": "usman", "email": "usman@example.com",
             "password": "splitfair-test-pass"},
            format="json",
        )
        self.assertEqual(response.status_code, 201)
        self.assertEqual(response.data["username"], "usman")
        self.assertEqual(response.data["email"], "usman@example.com")
        self.assertNotIn("password", response.data)

    def test_register_duplicate_username_is_rejected(self):
        payload = {"username": "usman", "password": "splitfair-test-pass"}
        first = self.client.post("/api/auth/register/", payload, format="json")
        self.assertEqual(first.status_code, 201)
        second = self.client.post("/api/auth/register/", payload, format="json")
        self.assertEqual(second.status_code, 400)
        self.assertIn("already taken", second.data["detail"])

    def test_register_requires_username_and_password(self):
        response = self.client.post(
            "/api/auth/register/", {"username": "usman"}, format="json"
        )
        self.assertEqual(response.status_code, 400)

    def test_login_returns_jwt_pair(self):
        self.client.post(
            "/api/auth/register/",
            {"username": "usman", "password": "splitfair-test-pass"},
            format="json",
        )
        response = self.client.post(
            "/api/auth/token/",
            {"username": "usman", "password": "splitfair-test-pass"},
            format="json",
        )
        self.assertEqual(response.status_code, 200)
        self.assertTrue(response.data["access"])
        self.assertTrue(response.data["refresh"])

    def test_login_wrong_password_is_rejected(self):
        self.client.post(
            "/api/auth/register/",
            {"username": "usman", "password": "splitfair-test-pass"},
            format="json",
        )
        response = self.client.post(
            "/api/auth/token/",
            {"username": "usman", "password": "wrong-password"},
            format="json",
        )
        self.assertEqual(response.status_code, 401)
        self.assertNotIn("access", response.data)
