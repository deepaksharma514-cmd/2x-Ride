"""Customer + Captain apps together, real-time over sockets (run the server with SIMULATOR=false)."""
import random
import re
import sys
from playwright.sync_api import sync_playwright, expect
from common import CUSTOMER, PARTNER, VIEWPORTS, attach_console, audit, block_external, real_errors, save_report, shot

vp = sys.argv[1] if len(sys.argv) > 1 else "phone"
report, errors = {}, []
CAP = f"partner-{vp}"
CUS = f"joint-customer-{vp}"
cap_phone = f"91{random.randint(10000000, 99999999)}"
cus_phone = f"97{random.randint(10000000, 99999999)}"

with sync_playwright() as p:
    b = p.chromium.launch()
    geo = {"geolocation": {"latitude": 28.5708, "longitude": 77.3261}}
    cctx = b.new_context(viewport=VIEWPORTS[vp], device_scale_factor=2)
    kctx = b.new_context(viewport=VIEWPORTS[vp], device_scale_factor=2)
    for c in (cctx, kctx):
        block_external(c)
    cus, cap = cctx.new_page(), kctx.new_page()
    attach_console(cus, errors, "customer")
    attach_console(cap, errors, "captain")

    def k(name):
        shot(cap, CAP, name)
        audit(cap, f"captain:{name}", report)

    def c(name):
        shot(cus, CUS, name)
        audit(cus, f"customer:{name}", report)

    # ---- Captain signs up and goes online
    cap.goto(PARTNER)
    cap.wait_for_timeout(1200)
    k("p01-login")
    cap.fill("#phone", cap_phone)
    cap.get_by_role("button", name="Get OTP").click()
    cap.get_by_label("OTP digit 1").click()
    cap.keyboard.type("1235")
    expect(cap.get_by_text("Captain registration")).to_be_visible(timeout=8000)
    cap.wait_for_timeout(600)
    k("p02-onboard")
    cap.fill("#cname", "Vikram Singh")
    cap.get_by_role("radio", name="Bike", exact=True).click()
    cap.fill("#model", "Bajaj Pulsar")
    cap.fill("#plate", "12345")
    expect(cap.get_by_text("Number is format mein daaliye")).to_be_visible()
    cap.fill("#plate", "DL5S AB 1234")
    cap.get_by_role("button", name="Upload").first.click()
    expect(cap.get_by_text("review mein hai")).to_be_visible()
    k("p03-onboard-filled")
    cap.get_by_role("button", name="Save & continue").click()
    expect(cap.get_by_role("switch", name="Online / Offline")).to_be_visible(timeout=8000)
    cap.wait_for_timeout(1000)
    k("p04-home-offline")
    cap.get_by_role("button", name=re.compile("Go Online")).click()
    expect(cap.get_by_text("Rides dhoondh rahe hain…")).to_be_visible()
    cap.wait_for_timeout(800)
    k("p05-home-online")

    # ---- Customer books a bike, pays cash
    cus.goto(CUSTOMER + "/login")
    cus.fill("#phone", cus_phone)
    cus.get_by_role("button", name="Get OTP").click()
    cus.get_by_label("OTP digit 1").click()
    cus.keyboard.type("1235")
    expect(cus.get_by_text("Aapka naam kya hai?")).to_be_visible(timeout=8000)
    c("c01-name-prompt")
    cus.get_by_label("Aapka naam").fill("Priya Verma")
    cus.get_by_role("button", name="Continue").click()
    cus.get_by_role("button", name="Kahan jaana hai?").click()
    cus.get_by_placeholder("Drop location search karein").fill("akshar")
    cus.get_by_role("button", name=re.compile("Akshardham")).click()
    cus.wait_for_selector(".option")
    cus.get_by_role("radio", name=re.compile("^Bike")).click()
    cus.get_by_role("button", name="UPI").click()
    cus.get_by_role("dialog").get_by_role("button", name=re.compile("^Cash")).click()
    cus.wait_for_timeout(300)
    cus.get_by_role("button", name=re.compile(r"^Book Bike")).click()
    expect(cus.get_by_text("Captain dhoondh rahe hain…").first).to_be_visible()

    # ---- Captain receives the request
    expect(cap.get_by_role("alertdialog")).to_be_visible(timeout=10000)
    cap.wait_for_timeout(900)
    k("p06-request")
    cap.get_by_role("button", name="Accept").click()
    expect(cap.get_by_role("button", name="Pickup par pahunch gaya")).to_be_visible(timeout=8000)
    cap.wait_for_timeout(1200)
    k("p07-pickup")

    expect(cus.get_by_text("Vikram Singh", exact=True)).to_be_visible(timeout=8000)
    expect(cus.get_by_text("DL5S AB 1234")).to_be_visible()
    otp = cus.get_by_label(re.compile(r"Ride OTP \d{4}")).get_attribute("aria-label")[-4:]
    cus.wait_for_timeout(800)
    c("c02-captain-assigned")

    cap.get_by_role("button", name="Pickup par pahunch gaya").click()
    expect(cap.get_by_text("Rider se 4-digit OTP poochhein")).to_be_visible()
    expect(cus.get_by_text("Captain pickup par pahunch gaya").first).to_be_visible(timeout=6000)
    wrong = "0000" if otp != "0000" else "1111"
    cap.get_by_label("Ride OTP digit 1").click()
    cap.keyboard.type(wrong)
    cap.get_by_role("button", name=re.compile("Verify OTP")).click()
    expect(cap.get_by_role("alert")).to_contain_text("OTP galat")
    k("p08-otp-wrong")
    cap.get_by_label("Ride OTP digit 1").click()
    cap.keyboard.type(otp)
    cap.get_by_role("button", name=re.compile("Verify OTP")).click()
    expect(cap.get_by_text("Ride chal rahi hai")).to_be_visible(timeout=8000)
    cap.wait_for_timeout(1500)
    k("p09-trip")
    expect(cus.get_by_text("Drop tak approx")).to_be_visible(timeout=6000)

    cap.get_by_role("button", name="End ride").click()
    cap.wait_for_timeout(400)
    k("p10-end-confirm")
    cap.get_by_role("button", name="Haan, ride end karein").click()
    expect(cap.get_by_text("Ride complete!")).to_be_visible(timeout=8000)
    cap.wait_for_timeout(900)
    k("p11-done-pending")

    expect(cus.get_by_text("Aap pahunch gaye!")).to_be_visible(timeout=8000)
    # Booked with cash → rider is told to hand over cash (and may switch method)
    expect(cus.get_by_text("Captain confirm karega")).to_be_visible()
    expect(cus.get_by_role("button", name="Badlein")).to_be_visible()
    c("c03-cash-waiting")

    cap.get_by_role("button", name=re.compile("cash mil gaya")).click()
    expect(cap.get_by_role("button", name="Agli ride dhoondhein")).to_be_enabled(timeout=6000)
    cap.wait_for_timeout(600)
    k("p12-done-paid")
    expect(cus.get_by_text("Payment ho gaya!")).to_be_visible(timeout=6000)
    c("c04-paid")

    cap.get_by_role("button", name="Agli ride dhoondhein").click()
    expect(cap.get_by_text("Aaj ki kamai")).to_be_visible()
    cap.wait_for_timeout(1200)
    k("p13-home-after")
    cap.get_by_role("link", name="Earnings").click()
    expect(cap.get_by_text("Withdraw ke liye available")).to_be_visible()
    cap.wait_for_timeout(1200)
    k("p14-earnings")
    cap.get_by_role("tab", name="Today").click()
    cap.wait_for_timeout(1000)
    k("p15-earnings-today")
    cap.get_by_role("link", name="Profile").click()
    cap.wait_for_timeout(600)
    if "/profile" not in cap.url:
        print("  WARN: first Profile tap ignored; retrying", cap.url)
        cap.get_by_role("link", name="Profile").click()
    expect(cap.get_by_text("Captain support 24x7")).to_be_visible()
    cap.wait_for_timeout(700)
    k("p16-profile")

    # ---- Customer cancels while captain has the request open → request disappears
    cus.get_by_role("button", name="Home par jaayein").click()
    cap.get_by_role("link", name="Home").click()
    cus.get_by_role("button", name="Kahan jaana hai?").click()
    cus.get_by_role("button", name=re.compile("India Gate")).click()
    cus.wait_for_selector(".option")
    cus.get_by_role("button", name=re.compile(r"^Book ")).click()
    expect(cap.get_by_role("alertdialog")).to_be_visible(timeout=10000)
    cus.get_by_role("button", name="Ride cancel karein").click()
    cus.get_by_role("button", name="Plan badal gaya").click()
    expect(cap.get_by_role("alertdialog")).to_be_hidden(timeout=6000)

    # ---- Captain goes offline
    cap.get_by_role("switch", name="Online / Offline").click()
    expect(cap.get_by_role("button", name=re.compile("Go Online"))).to_be_visible()
    b.close()

errs = real_errors(errors)
save_report(f"audit-joint-{vp}", {"issues": report, "console_errors": errs})
print(f"joint {vp}: flow OK · {sum(len(v) for v in report.values())} layout findings · {len(errs)} console errors")
for kk, v in report.items():
    for i in v:
        print(" ", kk, i)
for e in errs:
    print("  ERR", e)
