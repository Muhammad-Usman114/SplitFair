from django.contrib.auth.models import User
from rest_framework import status, viewsets
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import AllowAny
from rest_framework.response import Response

from .models import Expense, Group, GroupMember, Settlement
from .serializers import (
    ExpenseSerializer,
    GroupMemberSerializer,
    GroupSerializer,
    SettlementSerializer,
)


@api_view(["GET"])
@permission_classes([AllowAny])
def health(request):
    return Response({"status": "ok", "app": "SplitFair"})


@api_view(["POST"])
@permission_classes([AllowAny])
def register(request):
    username = (request.data.get("username") or "").strip()
    email = (request.data.get("email") or "").strip()
    password = request.data.get("password") or ""
    if not username or not password:
        return Response(
            {"detail": "Username and password are required."},
            status=status.HTTP_400_BAD_REQUEST,
        )
    if User.objects.filter(username=username).exists():
        return Response(
            {"detail": "That username is already taken."},
            status=status.HTTP_400_BAD_REQUEST,
        )
    user = User.objects.create_user(username=username, email=email, password=password)
    return Response(
        {"id": user.id, "username": user.username, "email": user.email},
        status=status.HTTP_201_CREATED,
    )


class GroupViewSet(viewsets.ModelViewSet):
    queryset = Group.objects.prefetch_related("members", "expenses", "settlements")
    serializer_class = GroupSerializer
    # Demo stage: members are display names, not user accounts yet, so the
    # create-group form works without login. Tighten this when the
    # Login/Register pages land and groups belong to a signed-in user.
    permission_classes = [AllowAny]


class GroupMemberViewSet(viewsets.ModelViewSet):
    queryset = GroupMember.objects.select_related("group")
    serializer_class = GroupMemberSerializer


class ExpenseViewSet(viewsets.ModelViewSet):
    queryset = Expense.objects.select_related("group", "paid_by").prefetch_related("splits")
    serializer_class = ExpenseSerializer

    def get_queryset(self):
        queryset = super().get_queryset()
        group_id = self.request.query_params.get("group")
        if group_id:
            queryset = queryset.filter(group_id=group_id)
        return queryset

    def perform_create(self, serializer):
        expense = serializer.save()
        member_ids = self.request.data.get("split_member_ids") or []
        if member_ids:
            members = GroupMember.objects.filter(
                group=expense.group, id__in=member_ids
            )
        else:
            members = expense.group.members.all()
        expense.split_equally(members)


class SettlementViewSet(viewsets.ModelViewSet):
    queryset = Settlement.objects.select_related("group", "from_member", "to_member")
    serializer_class = SettlementSerializer

    def get_queryset(self):
        queryset = super().get_queryset()
        group_id = self.request.query_params.get("group")
        if group_id:
            queryset = queryset.filter(group_id=group_id)
        return queryset
