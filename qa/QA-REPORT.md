# 2xRide — QA Report

## Automated tests (sab pass)

| Suite | Kya check hota hai | Result |
|---|---|---|
| Backend unit + API (`npm test`) | Fare/coupon maths, OTP login, galat OTP, role permissions, poori ride lifecycle, ek time par ek ride, ride OTP, captain ko OTP na dikhna, galat vehicle captain ka accept block, payment order reuse, double payment block, wallet balance, captain/customer cancel, input validation, demo captain simulator | 12/12 pass |
| TypeScript (`npm run typecheck`) | Dono apps + server | 0 errors |
| Customer E2E — 390×844 aur 360×640 | Welcome → Login (galat + sahi OTP) → Naam → Home → Services → Search → Choose (coupon, payment) → Captain search → Captain aa raha → Safety → Arrived → Trip → Pay (demo Razorpay) → Paid → Parcel → Offers → My Rides → Profile → Add money → Cancel flow | Pass, 0 console errors |
| Customer + Captain real-time E2E — dono sizes | Captain signup (plate validation, document upload) → Online → Customer booking (cash) → Request popup → Accept → Pickup → galat OTP / sahi OTP → Trip → End → Cash confirm → Earnings → Profile → Customer cancel par request gayab → Offline | Pass, 0 console errors |

Har screen par automatic layout audit chala: overlap, text clipping, screen se bahar content, chhote tap targets, colour contrast (WCAG 4.5:1).

## Is QA mein pakde aur theek kiye gaye issues

**Design / layout**
- Scroll hone wale cards dab rahe the (Profile ka wallet card "Add money" button kaat raha tha). Root cause CSS mein theek kiya, isliye ab kisi bhi screen par box dabkar overlap nahi hota.
- Popup (bottom sheet) ke peeche bottom menu dikhta aur tap hota tha. Ab popup poori app ke upar khulta hai.
- Map par captain / pickup marker overlay ke neeche chhup jaate the. Ab map upar-neeche jagah chhodkar fit hota hai.
- Chhote phone par map ki height screen ke hisaab se kam hoti hai, taaki list aur button ko jagah mile.
- Kamzor contrast theek kiya: rating badge, kati hui keemat, green buttons, tinted cards ka text.
- Disabled button ka ek hi readable style dono apps mein.
- Ek hi notification do baar aana, aur trip ka heading flicker karna, dono theek.
- Dono apps mein vehicle ke naam ek jaise.

**Code / security**
- Ride OTP ab sirf rider ko dikhta hai. Captain ko socket ya API se kabhi nahi milta.
- Rider ka number captain ko ride accept karne ke baad hi dikhta hai.
- Payment verify sirf usi ride ke order se hota hai, ek payment se doosri ride paid nahi hoti. Retry par wahi order reuse hota hai (double charge nahi). Razorpay webhook bhi add kiya.
- Production mein demo payment band.
- Captain sirf apni gaadi ke type ki ride le sakta hai, aur sirf online hone par.
- Online payment pending ho tab bhi captain agli ride le sakta hai. "Cash mila" sirf cash ride par.
- Cash chunne ke baad rider payment method badal sakta hai (atakta nahi).
- Demo captain account par koi login nahi kar sakta.
- OTP verify ke baad captain app galti se Home par jaati thi. Ise theek kiya.
- Delhi jaise number plate ("DL5S AB 1234") reject ho rahe the. Ise theek kiya.

## Update v1.1: images aur banners
- Saari flat drawings ki jagah 3D vehicle images (Bike, Auto, E-Rickshaw, Cab, Prime, XL, Parcel, Truck).
- Naya Welcome page: upar 3D gaadiyon ka hero scene, text neeche.
- Customer Home par 5 aur Captain Home par 4 auto-slide banners (swipe + dots).
- Parcel types, Offers, Payment success, Wallet, Safety, Services aur Captain documents par 3D images.
- Dobara poora E2E (4 runs) chalaya: sab pass, 0 console errors. Image se bane 3 overlap (Offers hero, Parcel hero, Home banner) pakde aur theek kiye.

## Production se pehle zaroori (aapki taraf se connect hona hai)
- OTP: SMS provider (abhi fixed 1235)
- Database (abhi in-memory)
- Razorpay live keys + webhook secret
- `DEMO_DATA=false`: naye captain ko demo verified documents aur sample earnings nahi milenge
- Google Maps API key
