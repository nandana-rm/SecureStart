"""
Urban Bites - Independent Local Test Website (Intentionally Misconfigured Baseline)
Port: http://localhost:5501

Provides a sleek modern bistro website with multi-page navigation, food menu,
reservation form, and contact section.
Intentionally configures missing HTTP security headers, server version banners,
and an insecure cookie (with no real secrets or personal data) for testing
OWASP ZAP spidering and passive vulnerability detection.
"""

from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import html
from urllib.parse import parse_qs, urlparse


HOST = "0.0.0.0"
PORT = 5501

BASE_CSS = """
:root {
  --bg: #111318;
  --panel: #191c24;
  --panel-alt: #212531;
  --text: #f4f5f7;
  --muted: #9ca3b4;
  --coral: #ff6b4a;
  --coral-hover: #e55434;
  --gold: #f5b041;
  --border: #2c3140;
}
* { box-sizing: border-box; margin: 0; padding: 0; }
body {
  font-family: 'Segoe UI', system-ui, -apple-system, sans-serif;
  background: var(--bg);
  color: var(--text);
  line-height: 1.6;
  min-height: 100vh;
  display: flex;
  flex-direction: column;
}
header {
  background: rgba(17, 19, 24, 0.96);
  border-bottom: 1px solid var(--border);
  position: sticky;
  top: 0;
  z-index: 10;
}
.nav-wrap {
  max-width: 1120px;
  margin: 0 auto;
  padding: 1rem 1.5rem;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  flex-wrap: wrap;
}
.brand {
  font-size: 1.4rem;
  font-weight: 900;
  color: var(--text);
  text-decoration: none;
  text-transform: uppercase;
  letter-spacing: 0.08em;
}
.brand span { color: var(--coral); }
nav { display: flex; gap: 1rem; flex-wrap: wrap; }
nav a {
  text-decoration: none;
  color: var(--muted);
  font-weight: 600;
  font-size: 0.92rem;
  padding: 0.4rem 0.75rem;
  border-radius: 6px;
}
nav a:hover, nav a.active {
  color: #ffffff;
  background: var(--panel-alt);
}
main { flex: 1; }
.container { max-width: 1120px; margin: 0 auto; padding: 2.5rem 1.5rem; }
.hero {
  background: radial-gradient(circle at top right, rgba(255, 107, 74, 0.22), transparent 55%),
              linear-gradient(145deg, #1b1f29 0%, #13161e 100%);
  border: 1px solid var(--border);
  border-radius: 18px;
  padding: 3.5rem 2.5rem;
  display: grid;
  gap: 1.25rem;
}
.tag {
  display: inline-block;
  width: fit-content;
  border: 1px solid rgba(245, 176, 65, 0.45);
  color: var(--gold);
  background: rgba(245, 176, 65, 0.08);
  padding: 0.28rem 0.8rem;
  border-radius: 6px;
  font-size: 0.75rem;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.08em;
}
.hero h1 { font-size: clamp(2rem, 4vw, 3.1rem); line-height: 1.12; }
.hero p { max-width: 640px; color: var(--muted); font-size: 1.05rem; }
.btn-row { display: flex; gap: 0.9rem; flex-wrap: wrap; margin-top: 0.5rem; }
.btn {
  display: inline-block;
  padding: 0.75rem 1.4rem;
  border-radius: 8px;
  text-decoration: none;
  font-weight: 700;
  font-size: 0.94rem;
  border: none;
  cursor: pointer;
}
.btn-primary { background: var(--coral); color: #ffffff; }
.btn-primary:hover { background: var(--coral-hover); }
.btn-outline { background: transparent; color: var(--text); border: 1px solid var(--border); }
.section { margin-top: 3rem; }
.section h2 { font-size: 1.75rem; margin-bottom: 0.4rem; }
.section-sub { color: var(--muted); margin-bottom: 1.5rem; }
.grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(250px, 1fr));
  gap: 1.25rem;
}
.card {
  background: var(--panel);
  border: 1px solid var(--border);
  border-radius: 14px;
  padding: 1.5rem;
}
.card h3 { margin-bottom: 0.45rem; font-size: 1.12rem; color: #ffffff; }
.card p { color: var(--muted); font-size: 0.94rem; }
.price { color: var(--gold); font-weight: 800; margin-top: 0.7rem; display: block; }
.form-card {
  background: var(--panel);
  border: 1px solid var(--border);
  border-radius: 16px;
  padding: 2rem;
  max-width: 680px;
}
.field { margin-bottom: 1.1rem; }
.field label { display: block; font-weight: 600; font-size: 0.88rem; margin-bottom: 0.35rem; color: #d3d7e2; }
.field input, .field textarea, .field select {
  width: 100%;
  padding: 0.75rem 0.9rem;
  border: 1px solid var(--border);
  border-radius: 8px;
  font: inherit;
  background: #12151c;
  color: var(--text);
}
.alert-ok {
  background: rgba(34, 197, 94, 0.12);
  border: 1px solid rgba(34, 197, 94, 0.35);
  color: #86efac;
  padding: 0.9rem 1.1rem;
  border-radius: 8px;
  margin-bottom: 1.25rem;
}
footer {
  background: #0b0d11;
  border-top: 1px solid var(--border);
  color: var(--muted);
  margin-top: 3rem;
}
.footer-wrap {
  max-width: 1120px;
  margin: 0 auto;
  padding: 2rem 1.5rem;
  display: flex;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 1.5rem;
  font-size: 0.88rem;
}
.footer-links { display: flex; gap: 1.25rem; flex-wrap: wrap; }
.footer-links a { color: var(--coral); text-decoration: none; }
"""


def render_page(title: str, active_path: str, body_html: str) -> bytes:
    nav_items = [
        ("/", "Home"),
        ("/about", "About"),
        ("/menu", "Food Menu"),
        ("/reservations", "Reservations"),
        ("/contact", "Contact"),
    ]
    nav_links = "\n".join(
        f'<a href="{href}" class="{"active" if active_path == href else ""}">{label}</a>'
        for href, label in nav_items
    )

    document = f"""<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>{html.escape(title)} | Urban Bites</title>
  <link rel="stylesheet" href="/styles.css" />
</head>
<body>
  <header>
    <div class="nav-wrap">
      <a href="/" class="brand">Urban <span>Bites</span></a>
      <nav aria-label="Main Menu">
        {nav_links}
      </nav>
    </div>
  </header>
  <main>
    <div class="container">
      {body_html}
    </div>
  </main>
  <footer>
    <div class="footer-wrap">
      <div>
        <strong style="color:#fff;">Urban Bites Kitchen &amp; Grill</strong><br />
        Late-night wood-fired plates &amp; craft mocktails &bull; Local Test Target (:5501)
      </div>
      <div class="footer-links">
        <a href="/">Home</a>
        <a href="/about">About</a>
        <a href="/menu">Food Menu</a>
        <a href="/reservations">Reservations</a>
        <a href="/contact">Contact</a>
      </div>
    </div>
  </footer>
</body>
</html>
"""
    return document.encode("utf-8")


HOME_BODY = """
<section class="hero">
  <span class="tag">Modern Urban Bistro &bull; Open Until Midnight</span>
  <h1>Wood-fired street flavors, bold spices, and downtown energy.</h1>
  <p>Urban Bites brings open-flame grilling, hand-pulled flatbreads, and shareable tasting plates to the heart of the city.</p>
  <div class="btn-row">
    <a href="/menu" class="btn btn-primary">View Food Menu</a>
    <a href="/reservations" class="btn btn-outline">Reserve a Table</a>
  </div>
</section>

<section id="about" class="section">
  <h2>The Urban Bites Kitchen</h2>
  <p class="section-sub">Built around live fire, late nights, and fearless seasoning.</p>
  <div class="grid">
    <div class="card">
      <h3>Charcoal Hearth</h3>
      <p>Every skewer, steak, and blistered flatbread hits our binchotan charcoal grill for crisp smokiness.</p>
    </div>
    <div class="card">
      <h3>Chef's Counter</h3>
      <p>Watch our culinary crew plate small-batch tasting dishes right in front of the dining room.</p>
    </div>
    <div class="card">
      <h3>Private Dining</h3>
      <p>Book group tables for team celebrations or weekend tastings via our online reservation desk.</p>
    </div>
  </div>
</section>

<section id="contact" class="section">
  <h2>Location &amp; Hours</h2>
  <p class="section-sub">118 Neon District Avenue &bull; Tue–Sun: 5:00 PM – 12:00 AM</p>
  <div class="grid">
    <div class="card">
      <h3>Direct Reservations</h3>
      <p>Need a table for tonight? Head to our <a href="/reservations" style="color:#ff6b4a;">reservation page</a>.</p>
    </div>
    <div class="card">
      <h3>Guest Inquiries</h3>
      <p>Questions about allergen menus or group bookings? Visit our <a href="/contact" style="color:#ff6b4a;">contact section</a>.</p>
    </div>
  </div>
</section>
"""

ABOUT_BODY = """
<section class="section" style="margin-top:0;">
  <span class="tag">About Us</span>
  <h1 style="font-size:2.2rem;margin-top:0.6rem;">Street food discipline meets chef-driven dining.</h1>
  <p class="section-sub">Founded in 2024, Urban Bites pairs smoky open-fire technique with vibrant regional sauces.</p>
  <div class="grid">
    <div class="card">
      <h3>Scratch Sauces</h3>
      <p>Harissa aioli, smoked paprika chimichurri, and tamarind glaze prepared fresh daily.</p>
    </div>
    <div class="card">
      <h3>Zero-Proof Bar</h3>
      <p>House-smoked ginger spritzers, charred pineapple tonics, and espresso zero-proof sours.</p>
    </div>
  </div>
</section>
"""

MENU_BODY = """
<section class="section" style="margin-top:0;">
  <h1>Food Menu</h1>
  <p class="section-sub">Browse categories: <a href="/menu?category=starters" style="color:#ff6b4a;">Starters</a> &bull; <a href="/menu?category=mains" style="color:#ff6b4a;">Grill &amp; Mains</a> &bull; <a href="/menu?category=desserts" style="color:#ff6b4a;">Desserts</a></p>
  <div class="grid">
    <div class="card">
      <h3>Crispy Chili Cauliflower</h3>
      <p>Tossed in roasted garlic crunch, sesame glaze, and scallions.</p>
      <span class="price">$11.00</span>
    </div>
    <div class="card">
      <h3>Charred Lamb Skewers</h3>
      <p>Cumin-crusted skewers over blistered pita with whipped tahini.</p>
      <span class="price">$16.50</span>
    </div>
    <div class="card">
      <h3>Smoked Brisket Flatbread</h3>
      <p>12-hour hickory brisket, pickled red onions, aged cheddar, and cilantro.</p>
      <span class="price">$18.00</span>
    </div>
    <div class="card">
      <h3>Miso Glazed Salmon Bowl</h3>
      <p>Crispy jasmine rice, sesame edamame, charred broccolini, and ginger dressing.</p>
      <span class="price">$21.00</span>
    </div>
    <div class="card">
      <h3>Truffle Parmesan Fries</h3>
      <p>Hand-cut fries with black pepper aioli and grated pecorino.</p>
      <span class="price">$9.00</span>
    </div>
    <div class="card">
      <h3>Burnt Basque Cheesecake</h3>
      <p>Caramelized vanilla bean cheesecake served with espresso fudge.</p>
      <span class="price">$9.50</span>
    </div>
  </div>
</section>
"""


def build_reservation_body(confirmation_msg: str = "") -> str:
    alert = f'<div class="alert-ok">{html.escape(confirmation_msg)}</div>' if confirmation_msg else ""
    return f"""
<section class="section" style="margin-top:0;">
  <h1>Table Reservations</h1>
  <p class="section-sub">Reserve a table at Urban Bites for dinner or late-night small plates.</p>
  <div class="form-card">
    {alert}
    <form method="POST" action="/reservations">
      <div class="field">
        <label for="guest_name">Guest Name</label>
        <input id="guest_name" name="guest_name" type="text" required placeholder="Jordan Lee" />
      </div>
      <div class="field">
        <label for="party_size">Party Size</label>
        <select id="party_size" name="party_size">
          <option value="2">2 Guests</option>
          <option value="4">4 Guests</option>
          <option value="6">6 Guests</option>
          <option value="8">8+ Guests</option>
        </select>
      </div>
      <div class="field">
        <label for="date">Preferred Date</label>
        <input id="date" name="date" type="date" required />
      </div>
      <div class="field">
        <label for="notes">Dietary Notes</label>
        <textarea id="notes" name="notes" rows="3" placeholder="Allergies or seating preference..."></textarea>
      </div>
      <button type="submit" class="btn btn-primary">Confirm Reservation</button>
    </form>
  </div>
</section>
"""


def build_contact_body(confirmation_msg: str = "") -> str:
    alert = f'<div class="alert-ok">{html.escape(confirmation_msg)}</div>' if confirmation_msg else ""
    return f"""
<section class="section" style="margin-top:0;">
  <h1>Contact Urban Bites</h1>
  <p class="section-sub">Reach our host desk for private parties, press, or dietary accommodations.</p>
  <div class="form-card">
    {alert}
    <form method="POST" action="/contact">
      <div class="field">
        <label for="contact_name">Full Name</label>
        <input id="contact_name" name="name" type="text" required placeholder="Taylor Chen" />
      </div>
      <div class="field">
        <label for="contact_email">Email</label>
        <input id="contact_email" name="email" type="email" required placeholder="taylor@example.com" />
      </div>
      <div class="field">
        <label for="contact_msg">Message</label>
        <textarea id="contact_msg" name="message" rows="4" required placeholder="How can our team assist?"></textarea>
      </div>
      <button type="submit" class="btn btn-primary">Submit Inquiry</button>
    </form>
  </div>
</section>
"""


class UrbanBitesHandler(BaseHTTPRequestHandler):
    """
    Intentionally misconfigured HTTP handler for controlled security testing:
    - Omits CSP, X-Frame-Options, X-Content-Type-Options, Referrer-Policy
    - Discloses Server & X-Powered-By version banners
    - Sets an insecure non-HttpOnly/non-SameSite demo session cookie
    """

    def version_string(self) -> str:
        # Intentional banner disclosure for passive scanner testing
        return "Apache/2.4.41 (Ubuntu)"

    def _send_html(self, status_code: int, body: bytes, set_insecure_cookie: bool = False) -> None:
        self.send_response(status_code)
        self.send_header("Content-Type", "text/html; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        # Intentional X-Powered-By disclosure
        self.send_header("X-Powered-By", "Express/4.17.1")
        if set_insecure_cookie:
            # Intentional insecure session cookie without HttpOnly, Secure, or SameSite
            self.send_header("Set-Cookie", "urban_session_id=demo-guest-token; Path=/")
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self) -> None:
        parsed = urlparse(self.path)
        path = parsed.path.rstrip("/") or "/"

        if path == "/styles.css":
            css_bytes = BASE_CSS.encode("utf-8")
            self.send_response(200)
            self.send_header("Content-Type", "text/css; charset=utf-8")
            self.send_header("Content-Length", str(len(css_bytes)))
            self.send_header("X-Powered-By", "Express/4.17.1")
            self.end_headers()
            self.wfile.write(css_bytes)
            return

        if path == "/":
            self._send_html(200, render_page("Home", "/", HOME_BODY), set_insecure_cookie=True)
        elif path == "/about":
            self._send_html(200, render_page("About", "/about", ABOUT_BODY))
        elif path == "/menu":
            self._send_html(200, render_page("Food Menu", "/menu", MENU_BODY))
        elif path == "/reservations":
            self._send_html(200, render_page("Reservations", "/reservations", build_reservation_body()))
        elif path == "/contact":
            self._send_html(200, render_page("Contact", "/contact", build_contact_body()))
        else:
            not_found = "<h1>404 - Page Not Found</h1><p><a href='/'>Return to Urban Bites Home</a></p>"
            self._send_html(404, render_page("Not Found", "", not_found))

    def do_POST(self) -> None:
        parsed = urlparse(self.path)
        path = parsed.path.rstrip("/") or "/"

        content_length = int(self.headers.get("Content-Length", "0") or 0)
        raw_body = self.rfile.read(min(content_length, 8192)).decode("utf-8", errors="ignore")
        params = parse_qs(raw_body)

        if path == "/reservations":
            guest = (params.get("guest_name", ["Guest"])[0] or "Guest").strip()
            party = (params.get("party_size", ["2"])[0] or "2").strip()
            msg = f"Reservation received for {guest} (party of {party})."
            self._send_html(200, render_page("Reservations", "/reservations", build_reservation_body(msg)))
        elif path == "/contact":
            sender = (params.get("name", ["Guest"])[0] or "Guest").strip()
            msg = f"Thank you, {sender}! Your inquiry has been logged."
            self._send_html(200, render_page("Contact", "/contact", build_contact_body(msg)))
        else:
            self._send_html(404, render_page("Not Found", "", "<h1>404 - Endpoint Not Found</h1>"))

    def log_message(self, format: str, *args) -> None:
        print(f"[Urban Bites :{PORT}] {self.address_string()} - {format % args}")


def run() -> None:
    server = ThreadingHTTPServer((HOST, PORT), UrbanBitesHandler)
    print(f"Urban Bites test target running at http://localhost:{PORT}")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nShutting down Urban Bites server.")
    finally:
        server.server_close()


if __name__ == "__main__":
    run()
