# Mister Chicken — Portail professionnel B2B

A polished, frontend-only B2B ordering portal prototype for **Mister Chicken**, a poultry and meat supplier in Tangier. Professional customers browse the catalogue, build a request in kilograms, send it, and follow its progress. The supplier dashboard demonstrates a realistic confirmation and delivery workflow: open the request, call the customer, confirm, prepare, mark ready and deliver.

> **Demonstration prototype.** Requests are fictional and stored only in your browser. There is no backend, no authentication, no real-time stock and no online payment. Final quantities are always confirmed by the supplier team.

## Highlights

### Customer journey
- Product catalogue with real product photography, search and category filters
- Product detail dialogs with kilogram quantities
- Editable request basket (desktop panel + mobile bottom sheet)
- Delivery note, business and contact details with validation
- Request successfully submitted and tracked in **My requests**
- Read-only progress tracking from new request to delivery — supplier actions stay hidden
- Full status timeline from new request to delivery

### Supplier dashboard
- Live counters: total, new/awaiting contact, confirmed, preparing, ready, delivered
- Responsive order table that becomes cards on mobile
- Search and status filters
- Clear next action on every order, with a single primary button
- Direct customer contact: real `tel:` link and WhatsApp link with a prefilled confirmation message
- Workflow: new request → call customer → confirm → prepare → ready → deliver
- Explicit confirmation dialog before confirming an order or recording a delivery
- Real timestamps and history for confirmation, preparation, ready and delivery
- Reset-to-demo action with confirmation

### Experience
- French, English and Arabic with full RTL support
- Language switching never leaves the current page
- Responsive from 320 px to 1440 px with no horizontal overflow
- Native `<dialog>` modals, keyboard support, visible focus states and skip link
- `localStorage` persistence with clearly labelled sample data
- Optimised WebP product images and generated brand favicon/app icons

## Demo walkthrough

1. Add a few products to the request and open **Votre demande**.
2. Add a delivery note, then send the request with your business details.
3. Open **Mes demandes** to see the new request, its reference and its progress.
4. Open **Espace fournisseur**:
   - Open a new request and read the customer details and requested products.
   - Use **Appeler le client** or **WhatsApp** to contact the customer (the WhatsApp message is prefilled).
   - Click **Confirmer la commande** and answer the explicit confirmation question.
   - Continue with **Démarrer la préparation**, **Marquer prête**, then **Marquer livrée** (delivery also requires confirmation).
   - Opening details or contact links never changes the status by itself.
5. Switch back to **Mes demandes** to see the customer-facing progress, without supplier actions.
6. Use **Réinitialiser la démo** to restore the seven sample requests.

## Tech stack

- Semantic HTML5, modern CSS (custom properties, grid, flexbox, logical properties)
- Vanilla JavaScript (classic scripts, no build step, no framework)
- Native `<dialog>` element, SVG icon sprite, `localStorage`
- Google Fonts: Manrope, DM Sans, IBM Plex Sans Arabic
- Static hosting on Vercel

## Project structure

```text
.
├── index.html                  # Application shell and dialogs
├── assets/
│   ├── css/styles.css          # Design system, layout, responsive and RTL styles
│   └── js/
│       ├── data.js             # Products, categories, demo requests
│       ├── i18n.js             # FR / EN / AR interface strings
│       └── app.js              # State, rendering, workflow, persistence
├── imgs/
│   ├── products/               # Optimised product images used by the app
│   ├── logo-320.png            # Header/footer logo
│   ├── favicon.png             # Browser favicon
│   ├── apple-touch-icon.png
│   ├── brand-icon.png
│   └── og-cover.png            # Social sharing cover
├── vercel.json                 # Static deployment + headers
└── README.md
```

The original demo file is kept locally in `_backup/` and excluded from Git.

## Run locally

Because the app uses classic scripts, it also opens directly from `file://`. For an experience closest to production, serve the folder:

```bash
# Python 3
python -m http.server 8080

# or Node.js
npx serve .
```

Then open <http://localhost:8080>.

## Data and privacy

- All requests, basket contents, delivery notes and contact details are stored in `localStorage` under keys prefixed with `mrchicken.`. Orders use `mrchicken.orders.v3`; legacy `v2` data is migrated on load.
- Nothing is sent to a server.
- Sample requests are marked **Exemple** and can be restored at any time.
- Seeded history steps are tagged **Exemple** in the timeline; actions performed in the current session are recorded as real events.
- No prices, payment fields, credentials or analytics are included.

## Limitations

- No backend, authentication, real-time availability or order confirmation by email/SMS.
- Quantities are illustrative; no stock reservation is performed.
- The supplier area is intentionally open for demonstration purposes.
- Product descriptions are neutral and do not invent certifications or health claims.

## Deployment

The repository is configured for static deployment on Vercel. `vercel.json` adds security headers and caching for assets; no build command is required.

```bash
npx vercel --prod
```

## Image credits

Product photos and the Mister Chicken logo are the original assets supplied with the project. They were resized and compressed for the web under `imgs/products/`; originals remain in `imgs/`.
