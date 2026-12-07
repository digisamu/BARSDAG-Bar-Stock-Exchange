# How prices move

BARSDAG runs your drinks menu like a small stock exchange. Demand pushes a drink's price up, and drinks nobody
orders get cheaper. Guests see it happen on the board, which makes ordering a bit of a game: catch the bargains,
watch the favourite climb.

## The rules

Every drink has a **base price**: what you would normally charge. The market moves the **current price** around
it, and never outside a fixed range.

| When | What happens | Default |
|------|--------------|---------|
| A drink is sold | Its price goes **up** by the demand step, for every unit | +2% per unit |
| A drink is sold | **Every other** drink goes **down** by the competitor step, for every unit | −2% per unit |
| Every 10 minutes | A drink that sold **8 or more** units in those 10 minutes goes up | +1% |
| Every 10 minutes | A drink that sold **fewer than 3** drifts back **toward its base price** | 1% closer to base |
| Always | The price stays between the **floor** and the **ceiling** | 70% – 130% of base |
| Closing the day | The last price is saved as the closing price; the price goes **back to base** | |

Prices are rounded to cents after every step.

## An example

The menu has Lager (base 4.00) and Cola (base 2.00). A bartender sells 2 Lager and then 1 Cola in one order.

| Step | Lager | Cola | Charged |
|------|------:|-----:|--------:|
| Start | 4.00 | 2.00 | |
| 2 × Lager, at 4.00 each | 4.00 × 1.02 × 1.02 = **4.16** | 2.00 × 0.98 × 0.98 = **1.92** | 8.00 |
| 1 × Cola, at 1.92 | 4.16 × 0.98 = **4.08** | 1.92 × 1.02 = **1.96** | 1.92 |
| **Order total** | | | **9.92** |

Every line of an order is charged at the price of that moment, and the market moves before the next line, exactly
as if the drinks had been rung up one after another. When several tills sell at the same time, the sales are
applied one at a time, so no sale is lost or counted twice.

## What the guests see

The board compares every price with the **opening price**: the price when the day started (the base price after a
normal day close). For each drink it shows:

- the price now and the change since opening (▲ up, ▼ down),
- today's low and high and how many were sold,
- a chart of the price since the first sale of the day.

## Tuning the market for your menu

The defaults suit a small menu. With them, every unit sold lowers **every other drink** by 2%. The bigger your
menu and the busier the night, the more the "other drinks" side wins: after about 18 sales of other drinks, a
drink that nobody orders reaches its floor (70% of base). On a busy night most of the board can end up at the
floor, which costs you money and makes the board less interesting.

**Rule of thumb:** to keep the overall price level steady, set the competitor step to about

```
competitor-step = demand-step ÷ (number of drinks − 1)
```

| Drinks on the menu | Demand step | Competitor step |
|-------------------:|------------:|----------------:|
| 5 | 0.02 | 0.005 |
| 8 | 0.02 | 0.003 |
| 15 | 0.02 | 0.0015 |
| 25 | 0.03 | 0.00125 |

Other levers:

| Want | Change |
|------|--------|
| Prices that move more per sale | Raise `demand-step` (and the competitor step with it) |
| A wider or narrower range | `floor-ratio` (default 0.70) and `ceiling-ratio` (default 1.30) |
| Quiet drinks returning to normal faster | Shorter `adjust-interval` or bigger `drift-step` |
| Popular drinks climbing on their own | Lower `hot-threshold` (units per interval) |

Set them like any other setting, for example as arguments:

```powershell
java -jar barsdag.jar --barsdag.pricing.competitor-step=0.003
```

or in the scheduled task's arguments, and restart the app. The full list is in
[Configuration](configuration.md#pricing). A new floor or ceiling applies to each drink from its next price change.
