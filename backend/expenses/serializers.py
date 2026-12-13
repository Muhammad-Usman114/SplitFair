from rest_framework import serializers

from .models import Expense, ExpenseSplit, Group, GroupMember, Settlement


class GroupMemberSerializer(serializers.ModelSerializer):
    class Meta:
        model = GroupMember
        fields = ["id", "group", "display_name", "email", "joined_at"]
        read_only_fields = ["id", "joined_at"]


class ExpenseSplitSerializer(serializers.ModelSerializer):
    member_name = serializers.CharField(source="member.display_name", read_only=True)

    class Meta:
        model = ExpenseSplit
        fields = ["id", "member", "member_name", "share_amount"]


class ExpenseSerializer(serializers.ModelSerializer):
    paid_by_name = serializers.CharField(source="paid_by.display_name", read_only=True)
    group_name = serializers.CharField(source="group.name", read_only=True)
    base_currency = serializers.CharField(source="group.base_currency", read_only=True)
    splits = ExpenseSplitSerializer(many=True, read_only=True)

    class Meta:
        model = Expense
        fields = [
            "id",
            "group",
            "group_name",
            "paid_by",
            "paid_by_name",
            "title",
            "category",
            "amount",
            "currency",
            "converted_amount",
            "exchange_rate",
            "base_currency",
            "date",
            "note",
            "splits",
            "created_at",
        ]
        read_only_fields = ["id", "converted_amount", "exchange_rate", "created_at"]


class SettlementSerializer(serializers.ModelSerializer):
    from_member_name = serializers.CharField(
        source="from_member.display_name", read_only=True
    )
    to_member_name = serializers.CharField(source="to_member.display_name", read_only=True)

    class Meta:
        model = Settlement
        fields = [
            "id",
            "group",
            "from_member",
            "from_member_name",
            "to_member",
            "to_member_name",
            "amount",
            "currency",
            "converted_amount",
            "note",
            "created_at",
        ]
        read_only_fields = ["id", "converted_amount", "created_at"]


class GroupSerializer(serializers.ModelSerializer):
    members = GroupMemberSerializer(many=True, read_only=True)
    member_count = serializers.SerializerMethodField()
    total_spent = serializers.SerializerMethodField()
    balances = serializers.SerializerMethodField()

    class Meta:
        model = Group
        fields = [
            "id",
            "name",
            "description",
            "base_currency",
            "members",
            "member_count",
            "total_spent",
            "balances",
            "created_at",
        ]
        read_only_fields = ["id", "created_at"]

    def get_member_count(self, group):
        return group.members.count()

    def get_total_spent(self, group):
        return str(group.total_spent())

    def get_balances(self, group):
        balances = group.balances()
        return [
            {
                "member": member.id,
                "member_name": member.display_name,
                "balance": str(balances.get(member.id, "0.00")),
            }
            for member in group.members.all()
        ]
