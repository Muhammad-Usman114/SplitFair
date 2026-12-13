"""SplitFair models.

A Group has members and a base currency. An Expense records who paid, how
much, and in which currency, plus the converted amount in the group base
currency so balances always add up in one currency. ExpenseSplit rows say
how much of that converted amount each member shares. A Settlement records
money paid back between two members.
"""

from decimal import Decimal

from django.conf import settings
from django.db import models

from .currency import CURRENCY_CHOICES, convert, exchange_rate


class Group(models.Model):
    name = models.CharField(max_length=120)
    description = models.CharField(max_length=255, blank=True)
    base_currency = models.CharField(
        max_length=3, choices=CURRENCY_CHOICES, default="PKR"
    )
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="splitfair_groups",
    )
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self):
        return self.name

    def total_spent(self):
        """Total of all expenses, in the group base currency."""
        total = self.expenses.aggregate(total=models.Sum("converted_amount"))["total"]
        return total or Decimal("0.00")

    def balances(self):
        """Net balance per member in the base currency.

        Positive means the member is owed money, negative means they owe.
        Settlements move money back, so they reduce both sides.
        """
        result = {member.id: Decimal("0.00") for member in self.members.all()}
        for expense in self.expenses.select_related("paid_by").prefetch_related("splits"):
            result[expense.paid_by_id] = result.get(expense.paid_by_id, Decimal("0.00")) + expense.converted_amount
            for split in expense.splits.all():
                result[split.member_id] = result.get(split.member_id, Decimal("0.00")) - split.share_amount
        for settlement in self.settlements.all():
            # from_member paid to_member back.
            result[settlement.from_member_id] = result.get(settlement.from_member_id, Decimal("0.00")) + settlement.converted_amount
            result[settlement.to_member_id] = result.get(settlement.to_member_id, Decimal("0.00")) - settlement.converted_amount
        return result


class GroupMember(models.Model):
    group = models.ForeignKey(Group, on_delete=models.CASCADE, related_name="members")
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="splitfair_memberships",
    )
    display_name = models.CharField(max_length=80)
    email = models.EmailField(blank=True)
    joined_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["id"]
        constraints = [
            models.UniqueConstraint(
                fields=["group", "display_name"], name="unique_member_name_per_group"
            )
        ]

    def __str__(self):
        return f"{self.display_name} ({self.group.name})"


class Expense(models.Model):
    CATEGORY_CHOICES = [
        ("food", "Food and drink"),
        ("travel", "Travel"),
        ("stay", "Stay"),
        ("home", "Home and bills"),
        ("shopping", "Shopping"),
        ("other", "Other"),
    ]

    group = models.ForeignKey(Group, on_delete=models.CASCADE, related_name="expenses")
    paid_by = models.ForeignKey(
        GroupMember, on_delete=models.CASCADE, related_name="expenses_paid"
    )
    title = models.CharField(max_length=160)
    category = models.CharField(max_length=20, choices=CATEGORY_CHOICES, default="other")
    amount = models.DecimalField(max_digits=12, decimal_places=2)
    currency = models.CharField(max_length=3, choices=CURRENCY_CHOICES, default="PKR")
    # Filled in on save: amount converted into the group base currency.
    converted_amount = models.DecimalField(
        max_digits=12, decimal_places=2, editable=False, default=Decimal("0.00")
    )
    exchange_rate = models.DecimalField(
        max_digits=14, decimal_places=6, editable=False, default=Decimal("1")
    )
    date = models.DateField()
    note = models.CharField(max_length=255, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-date", "-created_at"]

    def __str__(self):
        return f"{self.title} - {self.amount} {self.currency}"

    def save(self, *args, **kwargs):
        base = self.group.base_currency
        self.exchange_rate = exchange_rate(self.currency, base)
        self.converted_amount = convert(self.amount, self.currency, base)
        super().save(*args, **kwargs)

    def split_equally(self, members):
        """Create equal splits of the converted amount for the given members.

        Any rounding remainder goes to the first member so the shares always
        add up to the full converted amount.
        """
        members = list(members)
        if not members:
            return []
        share = (self.converted_amount / len(members)).quantize(Decimal("0.01"))
        remainder = self.converted_amount - share * len(members)
        splits = []
        for index, member in enumerate(members):
            amount = share + remainder if index == 0 else share
            split, _ = ExpenseSplit.objects.update_or_create(
                expense=self, member=member, defaults={"share_amount": amount}
            )
            splits.append(split)
        return splits


class ExpenseSplit(models.Model):
    expense = models.ForeignKey(Expense, on_delete=models.CASCADE, related_name="splits")
    member = models.ForeignKey(
        GroupMember, on_delete=models.CASCADE, related_name="expense_splits"
    )
    # Share in the group base currency.
    share_amount = models.DecimalField(max_digits=12, decimal_places=2)

    class Meta:
        constraints = [
            models.UniqueConstraint(
                fields=["expense", "member"], name="unique_split_per_member"
            )
        ]

    def __str__(self):
        return f"{self.member.display_name}: {self.share_amount}"


class Settlement(models.Model):
    group = models.ForeignKey(Group, on_delete=models.CASCADE, related_name="settlements")
    from_member = models.ForeignKey(
        GroupMember, on_delete=models.CASCADE, related_name="settlements_sent"
    )
    to_member = models.ForeignKey(
        GroupMember, on_delete=models.CASCADE, related_name="settlements_received"
    )
    amount = models.DecimalField(max_digits=12, decimal_places=2)
    currency = models.CharField(max_length=3, choices=CURRENCY_CHOICES, default="PKR")
    converted_amount = models.DecimalField(
        max_digits=12, decimal_places=2, editable=False, default=Decimal("0.00")
    )
    note = models.CharField(max_length=255, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self):
        return (
            f"{self.from_member.display_name} paid {self.to_member.display_name} "
            f"{self.amount} {self.currency}"
        )

    def save(self, *args, **kwargs):
        self.converted_amount = convert(self.amount, self.currency, self.group.base_currency)
        super().save(*args, **kwargs)
