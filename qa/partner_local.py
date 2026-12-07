"""Captain app alone in offline/APK mode: demo riders send requests."""
import random, re, sys
from playwright.sync_api import sync_playwright, expect
from common import PARTNER, VIEWPORTS, attach_console, audit, block_external, real_errors, save_report, shot
vp = sys.argv[1] if len(sys.argv) > 1 else "phone"
APP = f"partner-local-{vp}"; report, errors = {}, []
with sync_playwright() as p:
    b = p.chromium.launch(); ctx = b.new_context(viewport=VIEWPORTS[vp], device_scale_factor=2); block_external(ctx)
    cap = ctx.new_page(); attach_console(cap, errors, "captain")
    def k(n): shot(cap, APP, n); audit(cap, n, report)
    cap.goto(PARTNER); cap.wait_for_timeout(800)
    cap.fill("#phone", f"91{random.randint(10000000, 99999999)}"); cap.get_by_role("button", name="Get OTP").click()
    cap.get_by_label("OTP digit 1").click(); cap.keyboard.type("1235")
    expect(cap.get_by_text("Captain registration")).to_be_visible(timeout=8000)
    cap.fill("#cname", "Vikram Singh"); cap.get_by_role("radio", name="Auto", exact=True).click(); cap.fill("#plate", "DL1R AC 7781")
    cap.get_by_role("button", name="Save & continue").click()
    cap.get_by_role("button", name=re.compile("Go Online")).click()
    expect(cap.get_by_role("alertdialog")).to_be_visible(timeout=15000); cap.wait_for_timeout(800); k("l01-request")
    cap.get_by_role("button", name="Accept").click()
    expect(cap.get_by_role("button", name="Pickup par pahunch gaya")).to_be_visible(timeout=8000); cap.wait_for_timeout(1500); k("l02-pickup")
    cap.get_by_role("button", name="Pickup par pahunch gaya").click()
    expect(cap.get_by_text("Demo rider ka OTP")).to_be_visible(); k("l03-otp")
    cap.get_by_label("Ride OTP digit 1").click(); cap.keyboard.type("1235")
    cap.get_by_role("button", name=re.compile("Verify OTP")).click()
    expect(cap.get_by_text("Ride chal rahi hai")).to_be_visible(timeout=8000); cap.wait_for_timeout(2500); k("l04-trip")
    cap.get_by_role("button", name="End ride").click(); cap.get_by_role("button", name="Haan, ride end karein").click()
    expect(cap.get_by_text("Ride complete!")).to_be_visible(timeout=8000)
    cashbtn = cap.get_by_role("button", name=re.compile("cash mil gaya"))
    if cashbtn.count(): cashbtn.click()
    expect(cap.get_by_role("button", name="Agli ride dhoondhein")).to_be_enabled(timeout=8000); k("l05-done")
    cap.get_by_role("button", name="Agli ride dhoondhein").click()
    expect(cap.get_by_text("Aaj ki kamai")).to_be_visible(); cap.wait_for_timeout(1500); k("l06-home")
    cap.get_by_role("link", name="Earnings").click(); cap.wait_for_timeout(1200); k("l07-earnings")
    b.close()
errs = real_errors(errors); save_report(f"audit-{APP}", {"issues": report, "console_errors": errs})
print(f"{APP}: flow OK · {sum(len(v) for v in report.values())} findings · {len(errs)} console errors")
for kk, v in report.items():
    for i in v: print(" ", kk, i)
for e in errs: print("  ERR", e)
