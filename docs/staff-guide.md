# Staff guide

How to use the staff app day to day. Open it at `http://<bar-pc-address>:8080/staff` on a tablet, phone or
computer.

**For everyone:** [Logging in](#logging-in) · [Taking an order](#taking-an-order) ·
[Why prices change](#why-prices-change) · [Orders](#orders) · [My account](#my-account)

**For managers (admins):** [Menu](#menu) · [Closing the day](#closing-the-day) · [Voiding an order](#voiding-an-order) ·
[Staff accounts](#staff-accounts) · [Report](#report) · [Backups](#backups)

![The till on a laptop](images/staff-till.png)

## Who can do what

| | Staff | Admin |
|-|:-----:|:-----:|
| Take orders on the **Till** | ✓ | ✓ |
| See **Orders** | ✓ | ✓ |
| Change their own password (**My account**) | ✓ | ✓ |
| Void an order | | ✓ |
| Change the **Menu**, close the day | | ✓ |
| Manage **Staff** accounts | | ✓ |
| See the **Report** and **Backups** | | ✓ |

## Logging in

Your manager gives you a username and a password. You stay logged in for 12 hours.

After 5 wrong passwords in a row, that device has to wait one minute before trying your account again. Other
devices are not affected.

## Taking an order

1. **Tap a drink** to add it to the order. A blue number on the drink shows how many are in the order; tap again
   for one more. Use the **Find a drink** box when the menu is long.
2. **Check the order** on the right. On a tablet or phone it is below the drinks: tap **Review order** in the bar
   at the bottom of the screen to jump there. Change amounts with **−** and **+**.
3. Optionally type a **note**: a table number or a name.
4. Press **Place order**. A green box shows the **order number** and the **final total**. Tell the guest the
   number and take the payment.

**Clear** empties the order without placing it.

The total before you place the order has a **≈** sign: prices can move while you build the order (another till
may sell something). The order is charged at the prices of the moment you press **Place order**.

The small arrow next to each price compares it with the drink's normal (base) price: **▲** more expensive than
usual, **▼** cheaper than usual.

## Why prices change

BARSDAG works like a stock exchange: every drink sold makes that drink a little more expensive and the others a
little cheaper. Guests watch this happen on the price board and can catch a bargain. Prices always stay between
70% and 130% of the normal price, and every morning they start again from the normal price. The details are in
[How prices move](pricing.md).

## Orders

**Orders** lists the latest 100 orders: number, time, drinks, note, who took it and the total. It refreshes by
itself.

Order numbers start again at **001** every business day. The business day starts at 06:00, so a night that goes
past midnight keeps counting from the evening's numbers.

Made a mistake? Ask a manager to void the order (see [Voiding an order](#voiding-an-order)), then place it again.

## My account

Change your password here (at least 6 characters) and log out. On a shared tablet, log out at the end of your
shift.

---

# For managers (admins)

## Menu

**Menu** shows every drink with its base price, today's price, how far it is from base, and the range the market
keeps it in.

- **Add drink**: a name, an optional description (for example *0.5 l draught*) and the **base price**, which is
  what you normally charge. The market moves the price between 70% and 130% of it.
- **Edit**: change the name, description or base price. A new base price resets today's price to it.
- **Archive**: takes a drink off the menu and the board. Its past sales stay in the reports. Archived drinks are
  listed at the bottom of the page; **Restore** brings one back, starting from its base price.

## Closing the day

At the end of the night, press **Menu → Close the day** and confirm. This:

- saves every drink's last price as its closing price,
- puts every price back to its base price for tomorrow,
- makes a backup of the database,
- starts a new session on the price board (the charts begin again).

If nobody closes the day, the app does it by itself when the next business day starts (06:00), or as soon as it is
running again if the bar PC was switched off. You can also turn the automatic close off, see
[Configuration](configuration.md#business-day).

## Voiding an order

In **Orders**, press **Void** on the order and confirm. The order stays in the list, struck through and marked
**Voided**, but no longer counts as a sale: the report leaves it out and shows the voided total separately.
Prices are not rolled back.

## Staff accounts

**Staff** lists all accounts.

- **Add account**: a username, a first password and a role (**Staff** or **Admin**). Tell the person their password
  and ask them to change it under **My account**.
- **Role**: switch between Staff and Admin.
- **Can log in**: turn it off when someone leaves. Their orders stay in the history, and they are logged out
  everywhere at once.
- **Set password**: for someone who forgot theirs.
- **Delete**: removes the account. Their past orders stay.

You cannot demote, disable or delete your own account, and the last admin cannot be removed. That way nobody
locks the venue out of its own system.

## Report

**Report** shows one business day (06:00 to 06:00 the next morning). Use the arrows, the date field or **Today**
to pick the day.

![The daily report](images/staff-report.png)

- **Revenue, Orders, Drinks sold, Average order**: for the orders that count (not voided).
- **Voided**: how many orders were voided and their total.
- **Revenue by hour**: which hours were busy. Hover over or tap a column for the exact amount.
- **Revenue by drink**: your best sellers, with how many were sold.

Every chart has a **Table** button that shows the same numbers as a table.

## Backups

The app backs up its database every time a day is closed and keeps the newest 30. **Backups** lists them.

- **Back up now** makes one immediately, for example before an update.
- **Download** saves a backup to the device you are using. Do this now and then, or set up a backup folder on a
  USB stick or a cloud-synced folder, so a broken bar PC does not take your data with it.

How to restore a backup is in [Data and backups](data-and-backups.md#restoring-a-backup).

## The price board

The **Price board** button at the bottom of the side menu (on a computer or tablet) opens the guests' board in a
new tab.

![The price board](images/board.png)
