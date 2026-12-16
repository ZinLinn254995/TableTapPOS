# Sarpwe Digital Menu & QR Ordering — Security Specification

## 1. Data Invariants

1. **Owner-Only Account Control**: Restaurant management (`restaurants`, `menuItems`, `tables`, and order fulfillment updates) strictly requires an authenticated, email-verified Firebase user matching `restaurant.ownerId`.
2. **Accountless Guest Ordering**: Customers can browse active restaurants, view menus/tables, submit new orders (`status == 'pending'`), and track their own order receipt by its random UUID `orderId` without signing in.
3. **Zero Order Scraping**: Listing `/restaurants/{restaurantId}/orders` is strictly forbidden for guests and non-owners. Only the verified owner of `{restaurantId}` may list orders.
4. **Master Gate Relational Integrity**: Subcollections (`menuItems`, `tables`, `orders`) always verify parent `/restaurants/{restaurantId}` existence and ownership/active status.
5. **PII Isolation**: Owner email addresses live solely in `/owners/{ownerId}` and are readable only by `request.auth.uid == ownerId`. Public `/restaurants` documents contain zero owner PII.
6. **Terminal State & Workflow Locking**: Order statuses advance strictly through `pending -> preparing -> ready -> served` (or `pending/preparing -> cancelled`). Once `served` or `cancelled`, an order is permanently locked.
7. **Temporal & Volumetric Integrity**: All `createdAt` / `updatedAt` timestamps must equal `request.time`; every string and array has strict `.size()` bounds; all IDs match `^[a-zA-Z0-9_\-]+$`.

## 2. The "Dirty Dozen" Adversarial Payloads (Must Return `PERMISSION_DENIED`)

1. **Identity Spoofing on Restaurant Create**: Authenticated user `ownerA` attempts to create `/restaurants/shop1` with `ownerId: "ownerB"`.
2. **Unverified Email Write**: Authenticated user with `email_verified: false` attempts to create a restaurant or update menu items.
3. **PII Blanket Read**: Authenticated user `ownerB` attempts `get` on `/owners/ownerA`.
4. **Shadow Field Injection (Ghost Field)**: Owner attempts to create or update a `MenuItem` with an undeclared field `discountHack: 99`.
5. **Orphaned Order Creation**: Guest attempts to create an order under a non-existent or inactive (`isActive: false`) restaurant.
6. **Order Status Spoofing on Create**: Guest attempts to submit a new order with `status: "served"` instead of `"pending"`.
7. **Guest Order List Scraping**: Unauthenticated guest or competing owner `ownerB` attempts `list` on `/restaurants/shopA/orders`.
8. **State Shortcutting on Order Update**: Owner attempts to jump an order directly from `status: "pending"` to `status: "served"`.
9. **Terminal State Mutation**: Owner attempts to modify an order whose existing status is `"served"` or `"cancelled"`.
10. **Order Total / Item Tampering on Update**: Owner attempts to alter `totalAmount` or `items` while updating an order status.
11. **Resource Poisoning (Oversized ID / Array)**: Attacker uses a 200-char document ID or submits an order with 35 items (exceeding the 30-item cap) or a 10KB `note`.
12. **Timestamp Forgery**: Client attempts to create or update any document with a fabricated `createdAt` or `updatedAt` timestamp instead of `request.time`.
