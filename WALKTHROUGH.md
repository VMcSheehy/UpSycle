# Preview walkthrough

This is a private click-through of the current site. It does not use AWS, Cognito, live Stripe, or SES.

## Start it

```bash
cp .env.example .env
```

Set `DATABASE_URL` to a local Postgres database, `SITE_URL=http://localhost:3000`, and `DEMO_MODE=true`. Leave `STRIPE_SECRET_KEY` empty or as the placeholder. Do not put a live key in this file. Leave `SES_FROM_EMAIL` empty and `EMAIL_CAMPAIGNS_ENABLED` false.

```bash
npx prisma migrate deploy
npm run seed:demo
npm run dev
```

Open http://localhost:3000. The black bar at the top is the role switcher. It signs you in as a seeded person. Passwords are not used.

`npm run seed:demo` replaces accounts ending in `@demo.upsycle.test` and clears placement periods. Use it on a scratch database.

## What you are looking at

- 12 artists: 4 Top Artist, 4 Featured Artist, 4 Artist. Amara Okonkwo is the Artist role in the bar.
- 40 listings across Jewelry, Painting, Photography, Glass, and Woodworking. Images are placeholders.
- Sold badges, still inside the 7-day window: Desert Collar, After the Fire, Smoke Vessel, Walnut Bench.
- Northlight Gallery is approved on the Showcase plan, billed annually. Atelier Sol is a pending Collective application.
- Elena Voss is the approved trade account (Voss Studio). Maya Chen is the collector. The Admin role opens the review screens.
- This month’s Top Artist weeks are filled in. Four paid Highlighted spots are filled by Featured Artist shops. Jonah has this month’s included subcategory week, Sofia has the included category week, and Aisha has a four-week homepage spot on the next cycle. Paid spots are extra.

## Click path

1. **Homepage.** Stay on Visitor. Confirm the hero is a work of art, the five art forms are listed, and Top Artist plus Highlighted sections are filled.
2. **Art form.** Open Jewelry from the menu, or go to `/browse/jewelry`. Find the Sold badge on Desert Collar.
3. **Artist.** Open `/sellers/amara-okonkwo`. Her story and works are on the page.
4. **Listing.** Open an in-stock piece, not one marked Sold. Add it to the cart.
5. **Checkout.** Choose Collector in the bar before opening the cart. The cart is signed-in only. If you land on the preview sign-in page, choose Collector again and it returns you to the cart. Maya’s Fallbrook address is already saved. Place the demo order. No card is charged. The thank-you page names the piece and lists shipping separately. The receipt is printed in the server log, not emailed.
6. **Join.** Open `/join` and read the four paths.
7. **Artist signup.** Stay on Collector and open `/sell/signup`. The monthly/annual toggle and the three artist plans are on the form. Do not submit it.
8. **Gallery plans.** Open `/galleries`. Switch the toggle to Annual. Prices become ten times the monthly price.
9. **Trade.** Open `/trade`.
10. **Homepage scheduler.** Choose Admin. Open `/admin/homepage`. Each week of the month lists Top Artists. Week 1 is the one on the homepage today.
11. **Approvals.** Open `/admin/sellers` and review River Quinn (pending). Open `/admin/galleries` for Northlight and Atelier Sol. Open `/admin/trade` for Voss Studio.
12. **Email previews.** Open `/admin/emails` and `/admin/emails/audience`. These samples are not sent.

## Stripe test card

With no usable test key, checkout stays on this site and records the order locally. To use Stripe’s test checkout instead, set `STRIPE_SECRET_KEY` to a test key (`sk_test_` or `rk_test_`) and `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` to the matching test publishable key. The pay button then says “Pay with test card”. Use `4242 4242 4242 4242`, any future date, and any CVC. A `sk_live_` or `rk_live_` key is refused while `DEMO_MODE=true`.
