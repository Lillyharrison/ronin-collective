- Orders always opens the tile home; only canEdit('orders') gates More (?more=1) and management controls, never role, matching can_edit_orders in the database.
- Management Orders is one To order / Ordered / Arrived pipeline over shopping_list_items; orders rows are background records only, opened solely via ?order= deep links.
- Request queue thumbnails, library details and retailer links share a user-keyed, ID-bounded library query and the existing LibraryItemDetailModal to avoid separate detail designs.

- Library UK links: purchase links/codes go through linkForCountry/retailerLink(info, country) in src/lib/amazonCart.ts; only properties.country = "United Kingdom" with a saved UK value switches, otherwise the default/US link is used silently.
- Request Library grouping (UK stock / All houses / US stock) is pure librarySections in requests/logic.ts over already-visible items; it never filters visibility.
- Library availability and plane flags are persisted separately and constrained in the database; the shared intake form restores temporary house restrictions and clears inapplicable link fields so New/Edit/Duplicate/request intake share consistent saves.

- Staff receipt screens separate waiting/ordered lists with ephemeral navigation and confirmation; receipt/undo RPCs enforce status, house access and undo eligibility server-side to prevent accidental receipt.
