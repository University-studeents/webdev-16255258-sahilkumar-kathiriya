# A to Z Wellbeing Hub

A complete website for a new wellbeing business: events, workshops, a marketplace where members can list items, offers and discount codes, a community, and an admin dashboard that changes everything on the site without touching code.

It starts with **zero members, zero orders and zero messages**. The products, events, workshops, offers and guides you see at first are sample content so the pages are not empty. You can remove all of it in one click (Admin, Settings, Data and backup).

Plain HTML, CSS and JavaScript. The optional server uses only what ships with Node.js.

## Where your changes are saved, and who sees them

Everything an admin changes (products, events, page text, prices, settings) is saved the moment you press Save. Where it is kept depends on how the site is run:

| How the site is run | Where changes are kept | Do other visitors see them? | Still there in five days? |
| --- | --- | --- | --- |
| **With the server** (`node server.js`, or double-click `start.bat` / `start.command`) | In the `data` folder of the computer running the server | **Yes.** Everyone sees the same site | **Yes**, for as long as the `data` folder exists. A copy is also kept every day in `data/backups` (the last 30 days) |
| **Opening `index.html` in a browser** | Inside that one browser | **No.** Each visitor's browser keeps its own separate copy | Yes, in the same browser, unless its site data is cleared (Safari can also clear it after a week without a visit), so download a backup now and then |
| A locked-down preview window (some preview panes) | Nowhere | No | No. The dashboard and a bar at the top say so plainly |

A page that only runs in the visitor's browser cannot share anything between visitors. To have customers see what you change, run the server. The dashboard always tells you which of these three you are in (the **Saving & sharing** panel), and **Settings, Put it online** walks you through it step by step.

## Run the real site (shared data)

You need [Node.js](https://nodejs.org) 18 or newer, which is free. There is nothing else to install.

- **Windows:** double-click `start.bat`.
- **Mac:** double-click `start.command` (the first time, right-click it and choose Open, because it came from the internet).
- **Linux, or any computer:** run `node server.js` (or `./start.sh`, or `npm start`) in the site folder.

Your browser opens the site. Sign in at `/#admin` with the admin ID **admin** and the password **admin**. Everyone who visits then shares the same members, orders, listings and content, and the admin dashboard shows all of it. Keep the window open while the site should be online.

**Change the password before you share the site** (Admin, Settings, Security). There is exactly one admin account: nobody can create another, visitors who sign up are always ordinary members, and the admin ID itself cannot be changed. If you forget the password, stop the server and run `node server.js --reset-admin` (or `npm run reset-admin`): it goes back to `admin`.

Settings (all optional, set as environment variables):

| Variable      | Default    | What it does                                                                 |
| ------------- | ---------- | ---------------------------------------------------------------------------- |
| `PORT`        | `3000`     | Port to listen on                                                            |
| `HOST`        | `0.0.0.0`  | `127.0.0.1` makes it reachable from this computer only                       |
| `DATA_DIR`    | `./data`   | Where the data and uploaded photos are kept. **Back this folder up.**        |
| `TRUST_PROXY` | off        | Set to `1` when the site sits behind Nginx, Caddy, Cloudflare or a host proxy |

### Putting it on the internet

Run the same server on any host that can run a Node.js app **and keeps a disk between restarts** (a small virtual server, or a Node hosting service with a persistent disk):

1. Upload the site folder. The start command is `node server.js` (or `npm start`); it needs Node 18 or newer.
2. Set `DATA_DIR` to the folder of the persistent disk, for example `/data`.
3. Set `TRUST_PROXY=1` if the host puts HTTPS in front of the site (most do).
4. Open the address the host gives you, sign in at `/#admin` and change the password.

A host that wipes its disk on every restart will lose your changes, so avoid those. For hosts that run containers there is a `Dockerfile`:

```
docker build -t atoz .
docker run -d --name atoz --restart unless-stopped -p 3000:3000 -v atoz-data:/data atoz
```

The `-v atoz-data:/data` part is what keeps your data between restarts. Move what you built in a browser by using **Settings, Data & backup, Download backup file** and restoring that file on the server version.

### Keeping your data safe

- Everything lives in `DATA_DIR`: `db.json` (the shop), `uploads/` (photos), `sessions.json` (who is signed in). Copy that folder to back it up.
- Each file is written to a temporary file first and swapped in, so a crash or a power cut cannot leave a half-written file.
- A copy of `db.json` is kept once a day in `data/backups/` (the last 30 days), plus `db.json.bak`, which is at most ten minutes old. To go back to an earlier day, stop the server, copy that backup over `db.json` and start it again.
- If `db.json` ever cannot be read, the server refuses to start (instead of starting empty) and keeps a copy of the damaged file next to it.
- The backup file from the admin (**Download backup file**) holds products, events, workshops, offers, guides, groups, page text and settings. Members, orders and messages are not in it; they live in `db.json`.

## Admin dashboard

Open `#admin` (there is an Admin link in the footer). Everything is a form or a table:

| Section        | What you can do                                                                                   |
| -------------- | ------------------------------------------------------------------------------------------------- |
| Dashboard      | Numbers, things waiting for you, and a short getting-started checklist                            |
| Listings       | Add products the way eBay does it: several photos, title, category, condition, item specifics, description, price, "was" price, quantity, postage, returns. Change price, quantity and status right in the table |
| Orders         | See every order, mark it paid, fulfilled or cancelled (stock is returned when you cancel)         |
| Offers         | Discount codes (percent or money off), free-shipping offers, minimum spend, start and end dates, use limits |
| Events         | Add events with dates, hosts, a banner picture, places available, and free, member-free or paid tickets. See who is coming |
| Workshops      | Add workshops with an instructor, price and places                                                |
| Members        | See, suspend or remove members                                                                    |
| Messages       | Read what people send through the Contact page                                                    |
| Home page      | Headline, banner picture, buttons, the three feature cards and which sections show                |
| About page     | Heading, story and the "what we stand for" cards                                                  |
| FAQ            | Questions and answers                                                                             |
| Policies       | Privacy, terms, shipping and returns                                                              |
| Guides         | Articles for the Resources section                                                                |
| Community      | Groups and moderating posts                                                                       |
| Settings       | Name, contact details, tax, free-shipping threshold, payment methods, announcement bar, categories, the theme (Cosmos or Storm), background artwork on or off, export and import of all data (as a downloadable file), a step-by-step "Put it online" guide, the admin password |

While signed in as admin, every public page has an **Edit this page** button that jumps to its editor.

Items and events that **members** submit always wait for your approval before they appear (Listings or Events, "To review").

## Pages

Home, Marketplace, Product, Events, Event details, Upcoming events, Workshops, Workshop details, Community Calendar, Offers, Resources, Guide, Community, About, Contact, FAQ, Privacy, Terms, Shipping and returns, Cart, Checkout, Order confirmation, My account (orders, bookings, listings, events, profile, security), Sell an item, Host an event, Sign in, Sign up, Forgot password and the Admin dashboard.

The address uses the hash, for example `#marketplace` or `#product-<id>`.

## Themes

The site has two looks, and you switch between them in **Admin, Settings, Appearance** (the change shows as soon as you save, on every page including the admin).

**Cosmos** (the default) is deep space. A nebula and twinkling stars sit behind every page with a shooting star now and then, orbit rings curl into the bottom corners, and the colours are violet and gold on an indigo-black base.

**Storm** is the original look: a stormy backdrop with neon lightning, and teal and orange colours.

Both share the same frame, pages and admin. The background art can be switched off in the same tab, and the starfield holds still for people who prefer reduced motion.

**Glass boxes.** Every box (cards, panels, tiles, the calendar days, pop-up menus, messages) is frosted glass: a see-through tint, a soft blur of what is behind it, a bright edge. Hover a box and a band of light sweeps across it from the top-left corner to the bottom-right corner. It is plain CSS (`css/glass.css`), nothing is drawn by a script, and nothing moves until the pointer is on the box. It does not run on touch screens or for people who prefer reduced motion.

**Buttons** get one soft glow when you hover them or tab to them, also plain CSS (a single `box-shadow`), so there is no animation loop and no extra work for the browser.

How it is built, if you want to change it:

- `css/theme.css` holds one table of colours per theme. Every colour that changes between themes is written in the stylesheets as `rgb(var(--c-46d9c8) / 0.4)`, where `46d9c8` is the colour in the original Storm palette. To restyle Cosmos, edit the numbers in the `:root[data-theme="cosmos"]` block. To add a third theme, copy that block and give it a new name.
- `css/cosmos.css` holds what is more than a colour swap: the nebula, the orbit rings, the dark text on gold buttons and the violet drop-down arrow.
- `css/glass.css` loads last and holds the glass look, the corner-to-corner shine and the button glow. The glass uses the same colour tables, so it follows whichever theme is on. To change how strong the shine is, edit the `0.46` in the `.panel::after` rule; to change how fast it crosses, edit `0.85s`.
- The class names `btn--teal` and `btn--orange` come from the original design. In Cosmos, teal means violet and orange means gold.
- `js/stars.js` draws the starfield.
- `assets/nebula.jpg` and the two `orbit-*.svg` files are the Cosmos artwork. `assets/lightning.svg` and the two `swirl-*.svg` files are the Storm artwork. Swap any of them and keep the file name.

## Good to know

- **Prices are in pounds (£).** The sample prices are shown with a £ sign and are not converted from any other currency, so set your own. To use another symbol, change it in Admin, Settings, Shop and payments.
- **Payments:** the site does not take card payments and never asks for card details. At checkout customers choose pay on delivery or bank transfer, and you write the instructions they see (Settings, Shop and payments). To take cards you would add a payment provider such as Stripe or PayPal.
- **Email:** the site does not send email. Order confirmations are shown on screen and kept in the customer's account. "Forgot password" tells people to contact you; you can set a new password for a member in Admin, Members.
- **Social sign-in** (Google, Facebook, Apple) is shown as in the design but is not connected, and says so when clicked.
- **Sample dates** are relative to the day the data was first created.
- **Passwords** are stored as salted PBKDF2-SHA256 hashes, never as text.
- **Preview windows.** Some preview panes block forms and storage. Sign-in still works there (the Sign in button and the Enter key are handled by the page itself), and a bar at the top says when the window cannot save anything. Open the site in a normal browser window, or run the server, to keep your changes.
- **Several windows.** If the same browser has the site open twice, a change saved in one window shows up in the other by itself, and an old window can never overwrite a newer change.

## Files

```
index.html          the page shell
server.js           the Node server (shared data, sign-in sessions, photo uploads, daily backups)
start.bat           Windows: double-click to start the server and open the site
start.command       Mac: double-click to start the server and open the site
start.sh            Linux: start the server
package.json        lets hosts run it with "npm start"
Dockerfile          for hosts that run containers
css/                theme.css (colour tables), styles.css (the look), pages.css (all other pages, admin, forms), cosmos.css (the Cosmos extras), glass.css (glass boxes, shine, button glow)
js/core.js          all the rules: data model, sample content, every action. Runs in the browser or in server.js
js/store.js         browser storage, cart, picture resizing, password hashing
js/ui.js            shared building blocks
js/stars.js         the starfield behind the pages in Cosmos
js/forms.js         listing, event, workshop, offer and guide editors
js/pages.js, pages2.js   the public pages
js/admin.js, admin2.js   the admin dashboard
js/app.js           header, footer, search, routing
assets/             fonts, pictures, and the artwork for both themes
```
