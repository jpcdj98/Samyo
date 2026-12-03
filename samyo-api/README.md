# Samyo API

Express 4 and Mongoose API with a static HTML/CSS/JavaScript storefront.

## Run locally

1. Copy `.env.example` to `.env`, set `MONGODB_URI`, and replace `JWT_SECRET`
   with a private random value of at least 32 characters. For example, generate
   one with `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`.
2. From this directory run `npm install`, then `npm start`.
3. Open `http://localhost:3000`.

The application does not need the seed script to start. Existing database data
is preserved by startup and by the admin bootstrap command.

## Create the first admin

If the database has no admin account, set `ADMIN_NAME`, `ADMIN_EMAIL`, and
`ADMIN_PASSWORD` in the local `.env` file. Use a unique password of at least 12
characters, then run `npm run admin:create`. The script refuses to change or
overwrite an existing admin or account. Remove the `ADMIN_*` values from `.env`
after successful creation.

Public registration creates customer accounts only. Admin API routes remain
protected by server-side role checks.

## Seed data warning

`npm run seed` is for a disposable development database only. It deletes the
users, products, orders, and carts collections before adding sample records.
Before running it, set `ADMIN_NAME`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`, and
`DEMO_PASSWORD` in `.env`; both passwords must be at least 12 characters. Never
run it on a database containing data you need.

## API overview

- `POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/me`,
  `PATCH /api/auth/me` (edit the signed-in user's name/email)
- `GET /api/products`, `GET /api/products/:slug`
- Admin product management: `GET /api/products/admin/all`, `POST /api/products`,
  `PUT /api/products/:slug`, `DELETE /api/products/:slug`
- Authenticated cart: `GET /api/cart`, `POST /api/cart/items`,
  `PUT /api/cart/items`, `DELETE /api/cart/items/:slug/:sizeMl`,
  `DELETE /api/cart`
- Customer orders: `POST /api/orders`, `GET /api/orders`,
  `GET /api/orders/:orderNumber`
- Admin orders and customers: `GET /api/orders/admin/all`,
  `PATCH /api/orders/:orderNumber/status`, and customer management via
  `GET/POST /api/admin/users`, `GET/PATCH/DELETE /api/admin/users/:id`.
  User deletion is a soft-deactivation; only customer accounts can be managed,
  and existing orders remain linked to those accounts. Deactivated users lose
  access immediately, including existing login tokens.

Send the login token as `Authorization: Bearer <token>` for protected routes.
Checkout reads the signed-in user's MongoDB cart; submitted product prices are
never trusted. Payment methods are recorded as pending/manual; no payment
gateway is integrated.

The Postman collection has blank `customerPassword`, `adminEmail`, and
`adminPassword` variables. Set them to the local credentials you configured;
the collection intentionally contains no working default passwords.

The learning frontend stores its bearer token in `localStorage`. Before a public
deployment, use HTTPS, restrict CORS to the deployed origin, and consider moving
authentication to secure HTTP-only cookies.

## Tests

Run `npm test` for the focused API regression tests. Tests use mocked database
operations and do not clear or write to the configured MongoDB database.
