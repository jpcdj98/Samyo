# Samyo storefront

The storefront is served by the Express API at `http://localhost:3000`. It uses
plain HTML, CSS, and JavaScript and reads its product, cart, and order data from
the MongoDB-backed API.

## Customer flow

Register or log in, browse the live catalog, add items to your account's cart,
and place an order. Each cart is stored in MongoDB for its owning user. Logging
in as another user loads that user's separate cart. The server recalculates
prices and checks stock when creating an order.

GCash and Maya are recorded as pending manual payment methods. The site does
not process or collect online payment credentials.

## Administration

Admins can manage products, inventory, and order status at `admin.html`.
Customer registration always creates a customer account. Create the first admin
using the safe bootstrap instructions in `../samyo-api/README.md`.
