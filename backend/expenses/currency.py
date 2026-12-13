"""Currency conversion for SplitFair.

Rates are simple fixed demo rates expressed as PKR per one unit of the
currency. They keep the app working offline and make conversions easy to
check in tests. A live rates API can replace this table later without
changing the models, because each expense stores the rate it used.
"""

from decimal import ROUND_HALF_UP, Decimal

CURRENCY_CHOICES = [
    ("PKR", "Pakistani Rupee (Rs)"),
    ("USD", "US Dollar ($)"),
    ("EUR", "Euro"),
    ("GBP", "British Pound"),
    ("AED", "UAE Dirham"),
    ("SAR", "Saudi Riyal"),
]

# PKR per 1 unit of the currency (fixed demo rates).
PKR_RATES = {
    "PKR": Decimal("1"),
    "USD": Decimal("278"),
    "EUR": Decimal("300"),
    "GBP": Decimal("352"),
    "AED": Decimal("75.70"),
    "SAR": Decimal("74.10"),
}

TWO_PLACES = Decimal("0.01")


def exchange_rate(from_currency, to_currency):
    """Rate that turns an amount in from_currency into to_currency."""
    if from_currency not in PKR_RATES or to_currency not in PKR_RATES:
        raise ValueError(f"Unsupported currency: {from_currency} or {to_currency}")
    return (PKR_RATES[from_currency] / PKR_RATES[to_currency]).quantize(
        Decimal("0.000001"), rounding=ROUND_HALF_UP
    )


def convert(amount, from_currency, to_currency):
    """Convert amount between currencies, rounded to two places."""
    converted = Decimal(amount) * exchange_rate(from_currency, to_currency)
    return converted.quantize(TWO_PLACES, rounding=ROUND_HALF_UP)
