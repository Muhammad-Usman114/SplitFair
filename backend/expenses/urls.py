from django.urls import include, path
from rest_framework.routers import DefaultRouter

from .views import (
    ExpenseViewSet,
    GroupMemberViewSet,
    GroupViewSet,
    SettlementViewSet,
    health,
    register,
)

router = DefaultRouter()
router.register("groups", GroupViewSet)
router.register("members", GroupMemberViewSet)
router.register("expenses", ExpenseViewSet)
router.register("settlements", SettlementViewSet)

urlpatterns = [
    path("health/", health, name="health"),
    path("auth/register/", register, name="register"),
    path("", include(router.urls)),
]
