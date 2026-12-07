import { createApp } from './app';

const port = Number(process.env.PORT ?? 4000);
const { httpServer, payments } = createApp();

httpServer.listen(port, '0.0.0.0', () => {
  console.log(`2xRide server  → http://localhost:${port}`);
  console.log(`Login OTP      → ${process.env.OTP_CODE ?? '1235'}`);
  console.log(`Payments       → ${payments.mode === 'razorpay' ? 'Razorpay (live keys loaded)' : 'DEMO mode (set RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET)'}`);
  console.log(`Demo captain   → ${process.env.SIMULATOR === 'false' ? 'off' : 'on (auto-accepts after 12s if no captain)'}`);
});
