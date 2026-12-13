# Demo guide

[← README](../README.md)

## Demo data

- Demo data loads on the first visit. It is generated from a fixed seed, so every reset gives the same
  clinic. Dates are relative to the day of the reset, so "expires in 12 days" and "overdue" stay true.
- **Settings → Reset demo data** (also in the user menu) restores the original state. Use it before each
  demo.
- Data is per browser. Two devices do not share data until the real API exists.
- Item photos are stored in the browser's IndexedDB (localStorage is too small for images). Items
  without a photo show their category's illustration from `public/illustrations/`. A reset removes
  uploaded photos too.

The clinic in the demo:

- 12 dentists across 8 specialties, the owner (Dr. Khalid Al-Otaibi) and the storekeeper (Fahad Al-Harbi).
- About 80 catalogue items in 10 categories, plus about 15 tracked equipment units (handpieces, curing
  lights, scalers, …).
- 5 Saudi suppliers.
- About 90 days of history: purchase orders, receipts, issues, returns, adjustments and write-offs.

## Roles

There are no passwords. The login page signs in as a role, and **user menu → Switch role** changes it
at any time.

| Role            | Home         | Can do                                                                                             |
| --------------- | ------------ | -------------------------------------------------------------------------------------------------- |
| **Storekeeper** | `/dashboard` | Issue requests (FEFO lots), direct issue, returns, equipment check-out/in, adjustments and write-offs, items (add, edit, photos) and equipment units, suppliers, purchase orders and receiving. |
| **Owner**       | `/dashboard` | Approves purchase orders above **SAR 5,000 before VAT**. Sees reports, the dentist comparison and the movements log. Staff pages are read-only. |
| **Dentist**     | `/my/request`| Requests materials, tracks their requests, sees the equipment they hold and their own consumption. |

Every page declares the roles that may open it. Every service re-checks the role and rejects anything
else with a 403, just as the API will.

## 12-minute demo script

1. **Storekeeper → Dashboard.** Point out the pending requests, low-stock items, lots expiring within
   30 days, one expired lot still on the shelf, and one overdue handpiece.
2. **Requests → Dr. Turki's request → Approve & issue.** Lots are suggested *first-expiry-first-out*;
   *Choose lots* lets the storekeeper override. Over-issuing is blocked.
3. **Equipment → the overdue handpiece → Check in** with a condition (for example "needs
   sterilization"). The unit status follows the condition.
4. **Adjustments → Expired lots on the shelf → Write off.** Stock is never edited directly. Every change
   is a movement with a reason.
5. **Purchase orders → New → Add low-stock items** → submit. Over SAR 5,000 it waits for the owner;
   under that it is approved immediately.
6. **Switch role → Owner → Approvals.** Approve or reject the waiting order.
7. **Owner dashboard → "Needs your attention".** Dr. Turki uses about 2.5× more composite than the other
   general dentists. Open **Reports → Dentist comparison** to see him against the clinic, with the
   median line.
8. **Reports.** Consumption by dentist and month, waste, stock value and purchasing, each with CSV export.
9. **Switch role → a dentist** (on a phone, or a narrow window). Show *New request* (frequent items
   first), *My requests* with its status timeline, *My equipment* and *My consumption*.
10. **Items → New item.** Take a photo with the phone camera, pick a category (the SKU is suggested),
    save. For equipment, add its units on the item page; the next asset tag is suggested.
11. **Settings.** Switch Arabic/English, Western or Arabic-Indic digits, and light/dark theme.

## Printable documents

- **Issue slip** (إذن صرف مواد): on an issued request (storekeeper and dentist), and in the toast
  after a direct issue. It has signature lines for the receiver and the issuer.
- **Purchase order** (أمر شراء): the *Print / PDF* button on any order (owner and storekeeper).
  It shows subtotal, VAT and total, and has signature lines. Orders not yet approved carry a
  "Not approved" watermark.

Both are A4 and bilingual, and print in the current language. To send one as a file, choose
*Save as PDF* in the print dialog. The clinic's address, phone, VAT and CR numbers on the letterhead
come from `app/utils/clinic.ts`. Blank fields are left off. Check them before the demo.

## Notifications

The bell in the page header lists what needs the signed-in user's attention. The red badge counts
what they haven't read.

| Role | What shows up |
|---|---|
| Storekeeper | New requests from dentists; purchase orders the owner approved (ready to send) or rejected; plus the shared alerts below |
| Owner | Purchase orders waiting for approval; plus the shared alerts below |
| Both | Items out of stock or below minimum, expired lots still on the shelf, lots expiring within 30 days, overdue equipment |
| Dentist | Their requests approved (ready to collect), partly issued or rejected (last 7 days), and equipment they hold past its return date. A request issued in full is not announced: they collected it at the counter. |

Each entry opens the page where you act on it, and is then marked as read. *Mark all as read* clears
the badge. An alert such as low stock comes back as unread when the affected items change. The list
refreshes on every page, every minute, and whenever it is opened. Read state is kept per user on the
device. With the real API, `GET /api/notifications` and the read state move to the server.
