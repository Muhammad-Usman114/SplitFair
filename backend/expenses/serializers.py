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
    # Write-only: ids of the members who share this expense, from the
    # add-expense form checkboxes. Omit it to split between everyone.
    split_member_ids = serializers.ListField(
        child=serializers.IntegerField(),
        write_only=True,
        required=False,
    )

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
            "split_member_ids",
            "splits",
            "created_at",
        ]
        read_only_fields = ["id", "converted_amount", "exchange_rate", "created_at"]

    def validate(self, attrs):
        group = attrs.get("group", getattr(self.instance, "group", None))
        paid_by = attrs.get("paid_by", getattr(self.instance, "paid_by", None))
        if group is not None and paid_by is not None and paid_by.group_id != group.id:
            raise serializers.ValidationError(
                {"paid_by": "The member who paid must belong to this group."}
            )
        split_ids = attrs.get("split_member_ids")
        if group is not None and split_ids:
            valid_ids = set(group.members.values_list("id", flat=True))
            if not set(split_ids).issubset(valid_ids):
                raise serializers.ValidationError(
                    {
                        "split_member_ids": (
                            "Everyone sharing the expense must be a member "
                            "of this group."
                        )
                    }
                )
        return attrs

    def create(self, validated_data):
        split_ids = validated_data.pop("split_member_ids", None) or []
        expense = Expense.objects.create(**validated_data)
        if split_ids:
            # Keep the form's order, drop any duplicate ids.
            members_by_id = {
                member.id: member for member in expense.group.members.all()
            }
            members = [
                members_by_id[member_id]
                for member_id in dict.fromkeys(split_ids)
                if member_id in members_by_id
            ]
        else:
            members = list(expense.group.members.all())
        expense.split_equally(members)
        return expense


class SettlementSerializer(serializers.ModelSerializer):
    from_member_name = serializers.CharField(
        source="from_member.display_name", read_only=True
    )
    to_member_name = serializers.CharField(source="to_member.display_name", read_only=True)
    group_name = serializers.CharField(source="group.name", read_only=True)
    base_currency = serializers.CharField(source="group.base_currency", read_only=True)

    class Meta:
        model = Settlement
        fields = [
            "id",
            "group",
            "group_name",
            "from_member",
            "from_member_name",
            "to_member",
            "to_member_name",
            "amount",
            "currency",
            "converted_amount",
            "base_currency",
            "note",
            "created_at",
        ]
        read_only_fields = ["id", "converted_amount", "created_at"]

    def validate_amount(self, amount):
        if amount <= 0:
            raise serializers.ValidationError("Enter an amount bigger than zero.")
        return amount

    def validate(self, attrs):
        group = attrs.get("group", getattr(self.instance, "group", None))
        from_member = attrs.get(
            "from_member", getattr(self.instance, "from_member", None)
        )
        to_member = attrs.get("to_member", getattr(self.instance, "to_member", None))
        if from_member is not None and to_member is not None:
            if from_member.id == to_member.id:
                raise serializers.ValidationError(
                    {"to_member": "The two members must be different people."}
                )
        if group is not None:
            if from_member is not None and from_member.group_id != group.id:
                raise serializers.ValidationError(
                    {"from_member": "Both members must belong to this group."}
                )
            if to_member is not None and to_member.group_id != group.id:
                raise serializers.ValidationError(
                    {"to_member": "Both members must belong to this group."}
                )
        return attrs


class GroupSerializer(serializers.ModelSerializer):
    members = GroupMemberSerializer(many=True, read_only=True)
    # Write-only convenience for the create-group form: send
    # {"name": ..., "base_currency": "PKR", "member_names": ["Usman", "Ahmed"]}
    # and the members are created with the group in one request.
    member_names = serializers.ListField(
        child=serializers.CharField(max_length=80),
        write_only=True,
        required=False,
    )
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
            "member_names",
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


    def validate_member_names(self, names):
        cleaned = []
        seen = set()
        for name in names:
            name = name.strip()
            if name and name.lower() not in seen:
                seen.add(name.lower())
                cleaned.append(name)
        if names and not cleaned:
            raise serializers.ValidationError("Add at least one member name.")
        return cleaned

    def create(self, validated_data):
        member_names = validated_data.pop("member_names", [])
        group = Group.objects.create(**validated_data)
        GroupMember.objects.bulk_create(
            GroupMember(group=group, display_name=name) for name in member_names
        )
        return group
