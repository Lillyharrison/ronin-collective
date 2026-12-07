- Orders always opens the tile home; only canEdit('orders') gates More (?more=1) and management controls, never role, matching can_edit_orders in the database.
- Management Orders is one To order / Ordered / Arrived pipeline over shopping_list_items; orders rows are background records only, opened solely via ?order= deep links.
- Request queue thumbnails, library details and retailer links share a user-keyed, ID-bounded library query and the existing LibraryItemDetailModal to avoid separate detail designs.

- Library UK links: purchase links/codes go through linkForCountry/retailerLink(info, country) in src/lib/amazonCart.ts; only properties.country = "United Kingdom" with a saved UK value switches, otherwise the default/US link is used silently.
- Request Library grouping (UK stock / All houses / US stock) is pure librarySections in requests/logic.ts over already-visible items; it never filters visibility.
- Library availability and plane flags must be equal, enforced by reciprocal database checks; the shared intake form derives country sections only from selected houses, never changes house choices on toggle, blocks incomplete plane choices and clears out-of-scope values for every intake path.

- Staff receipt screens separate waiting/ordered lists with Header-only screen history and confirmation; receipt/undo RPCs enforce status, house access and undo eligibility server-side to prevent accidental receipt.

- Orders inner views use the shared screen-history helper; one Header back restores one screen, route deep links retain their origin, and pipeline tabs/filters never push history.
- Library list view has no Purchase column; the value stays in the entry popup, the intake form and the PDF export, and a stored "purchase" sort falls back to name.
- Library PDF export: the toolbar PDF button exports exactly the filtered list with a filter summary; links print as clickable buttons via libraryPdfLinks.
