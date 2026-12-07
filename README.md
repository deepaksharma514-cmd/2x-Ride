# 2xRide — Customer App + Captain (Partner) App + Backend

Har ride, 2x fast. Bike, Auto, E-Rickshaw, Cab (Economy / Prime / XL), Parcel aur Truck booking — Rapido / Ola / Uber jaisa poora flow.

```
2xride/
├── server/            Node.js backend (Express + Socket.IO) — auth, rides, real-time, payments
├── shared/src/        Design system + UI kit (dono apps use karte hain)
│   ├── styles.css     Colours, spacing, buttons, cards… (theme yahin badlein)
│   ├── ui/            Button, Modal, OTP input, Map (Google/Leaflet), Vehicle illustrations…
│   └── lib/           Pricing, coupons, geo, API client, types
├── apps/customer/     Rider app (React + Vite + Capacitor → Android/iOS)
├── apps/partner/      Captain app (React + Vite + Capacitor → Android/iOS)
└── qa/                Playwright end-to-end + layout/contrast audit scripts, screenshots
```

## 1. Chalane ka tarika (local)

Node.js 20+ chahiye.

```bash
npm install
npm run dev:server      # http://localhost:4000
npm run dev:customer    # http://localhost:5173  (Rider app)
npm run dev:partner     # http://localhost:5174  (Captain app)
```

- **Login OTP: `1235`** (dono apps). Server `OTP_CODE` env se badal sakte hain.
- Dono apps ek saath kholein: Captain app mein login → vehicle details → **Go Online**. Customer app se ride book karein — request Captain ke phone par 15 sec countdown ke saath aayegi.
- Akele Customer app demo karna ho to koi captain online na ho tab **demo captain** 12 sec mein ride accept karke poori trip chala deta hai. Band karne ke liye `SIMULATOR=false`.

## 2. Google Maps lagana

`apps/customer/.env` aur `apps/partner/.env` banayein (`.env.example` copy karein):

```
VITE_GOOGLE_MAPS_API_KEY=AIza...
VITE_GOOGLE_MAP_ID=your_map_id        # Google Cloud → Map Management (optional, production ke liye)
```

Google Cloud Console mein enable karein: **Maps JavaScript API, Places API (New), Directions API, Geocoding API**.
Key ho to: Google map, live route, Places search (poore India ke addresses), reverse geocoding.
Key na ho to: OpenStreetMap (Leaflet) map + offline popular places list — app tab bhi poori chalti hai.

## 3. Payment gateway (Razorpay)

Server ke environment mein:

```
RAZORPAY_KEY_ID=rzp_test_xxxx
RAZORPAY_KEY_SECRET=xxxx
```

- Keys hone par: server Razorpay order banata hai → app mein asli Razorpay Checkout (UPI / Card / Netbanking) → server par **signature verify** hota hai (`server/src/payments.ts`).
- Keys na hone par: **Demo mode** — app demo checkout dikhati hai, payment simulate hota hai.
- Wallet aur Cash payment bhi built-in hain (Cash → Captain "cash mil gaya" confirm karta hai).

## 4. Android APK banana (Capacitor)

Har app ke liye (example customer):

```bash
cd apps/customer
echo "VITE_API_URL=http://<aapke-computer-ka-LAN-IP>:4000" > .env   # phone se server tak pahunchne ke liye
npm run build
npx cap add android        # pehli baar
npx cap sync android
npx cap open android       # Android Studio khulega → Build ▸ Build APK
```

Captain app: `apps/partner` mein same steps (`appId: com.twoxride.captain`).
Production mein server ko HTTPS domain par deploy karke `VITE_API_URL` mein woh URL daalein.
Android permissions (location) ke liye `android/app/src/main/AndroidManifest.xml` mein `ACCESS_FINE_LOCATION` add karein.

## 5. Production ke liye abhi baaki (jab aap connect karenge)

| Cheez | Abhi | Production |
|---|---|---|
| OTP | Fixed `1235` | `server/src/app.ts` → `/api/auth/request-otp` mein MSG91 / Twilio lagayein |
| Database | In-memory (restart par data reset) | `server/src/store.ts` ko Postgres / MongoDB se replace karein |
| Payments | Demo / Razorpay test keys | Razorpay live keys + webhook |
| Wallet top-up | Seedha add (demo) | Razorpay order se charge |
| Document upload | Status demo | File upload + KYC verification |

## 6. Images aur banners

- Gaadiyon ki images: `shared/src/assets/vehicles/` (bike, auto, erick, cab, prime, suv, parcel, truck — 384×256 PNG).
  Apni photos lagani hon to bas isi naam se file replace kar dein, poori app mein badal jayegi.
- Baaki 3D images (gift, shield, money bag, pizza…): `shared/src/assets/3d/`, `<Img3D name="..." />` se use hoti hain.
- Ye images Microsoft Fluent 3D Emoji se hain (MIT licence, commercial use allowed) — `shared/src/assets/LICENSE-fluent-emoji.txt`.
- Banners: customer Home (`apps/customer/src/pages/Home.tsx` → `slides`) aur captain Home (`apps/partner/src/pages/Home.tsx`). Text, colour, image wahin badlein.

## 7. Testing

```bash
npm test                       # backend: 12 tests (pricing, coupons, auth, ride lifecycle, payments, sockets, simulator)
npm run typecheck              # dono apps + server TypeScript check

# End-to-end (Python Playwright): server + dono apps chalu hone chahiye
pip install playwright && playwright install chromium
cd qa
# (a) server ko SIM_SPEED=3 ke saath chalayein, phir:
python3 customer_flow.py phone      # customer ki saari screens, demo captain ke saath
# (b) server ko SIMULATOR=false ke saath chalayein, phir:
python3 joint_flow.py phone         # customer + captain real-time ek saath
# 'phone' ki jagah 'small' = 360×640 chhota phone
```

Har E2E run har screen ka screenshot (`qa/shots/`) aur layout audit (overlap, text clipping, screen se bahar content, chhote buttons, colour contrast) report banata hai.
