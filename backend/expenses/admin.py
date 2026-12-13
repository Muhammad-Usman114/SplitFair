from django.contrib import admin

from .models import Expense, ExpenseSplit, Group, GroupMember, Settlement

admin.site.register(Group)
admin.site.register(GroupMember)
admin.site.register(Expense)
admin.site.register(ExpenseSplit)
admin.site.register(Settlement)
