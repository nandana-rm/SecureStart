"""
Bloom Cafe - Independent Local Test Website (Secure Baseline)
Port: http://localhost:5500

Provides a warm, modern cafe website with multi-page navigation and a contact form
for testing OWASP ZAP spidering, passive scanning, and header configurations.
Uses only standard library modules and synthetic non-sensitive content.
"""

from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import html
from urllib.parse import parse_qs, urlparse


HOST = "0.0.0.0"
PORT = 5500

BASE_CSS = """
:root {
  --bg: #faf6f0;
  --surface: #ffffff;
  --espresso: #2c1e16;
  --roast: #4b3428;
  --caramel: #c87d55;
  --caramel-dark: #a65f3a;
  --sage: #6f826a;
  --muted: #6e5f55;
  --border: #e8ded2;
}
* { box-sizing: border-box; margin: 0; padding: 0; }
body {
  font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
  background: var(--bg);
  color: var(--espresso);
  line-height: 1.6;
  min-height: 100vh;
  display: flex;
  flex-direction: column;
}
header {
  background: var(--surface);
  border-bottom: 1px solid var(--border);
  position: sticky;
  top: 0;
  z-index: 10;
}
.nav-wrap {
  max-width: 1060px;
  margin: 0 auto;
  padding: 1rem 1.5rem;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  flex-wrap: wrap;
}
.brand {
  font-size: 1.35rem;
  font-weight: 800;
  color: var(--espresso);
  text-decoration: none;
  letter-spacing: -0.02em;
}
.brand span { color: var(--caramel); }
nav { display: flex; gap: 1.25rem; flex-wrap: wrap; }
nav a {
  text-decoration: none;
  color: var(--muted);
  font-weight: 600;
  font-size: 0.95rem;
  padding: 0.35rem 0.6rem;
  border-radius: 8px;
}
nav a:hover, nav a.active {
  color: var(--espresso);
  background: #f3eae0;
}
main { flex: 1; }
.container { max-width: 1060px; margin: 0 auto; padding: 2.5rem 1.5rem; }
.hero {
  background: linear-gradient(135deg, #3c281e 0%, #6d4633 100%);
  color: #fffaf3;
  border-radius: 20px;
  padding: 3.5rem 2.5rem;
  display: grid;
  gap: 1.25rem;
}
.badge {
  display: inline-block;
  width: fit-content;
  background: rgba(255, 255, 255, 0.14);
  color: #ffe3cf;
  padding: 0.3rem 0.85rem;
  border-radius: 999px;
  font-size: 0.8rem;
  font-weight: 700;
  letter-spacing: 0.04em;
  text-transform: uppercase;
}
.hero h1 { font-size: clamp(2rem, 4vw, 3rem); line-height: 1.15; }
.hero p { max-width: 620px; color: #f1e4d6; font-size: 1.05rem; }
.btn-row { display: flex; gap: 0.9rem; flex-wrap: wrap; margin-top: 0.5rem; }
.btn {
  display: inline-block;
  padding: 0.75rem 1.35rem;
  border-radius: 10px;
  text-decoration: none;
  font-weight: 700;
  font-size: 0.95rem;
  border: none;
  cursor: pointer;
}
.btn-primary { background: var(--caramel); color: #ffffff; }
.btn-primary:hover { background: var(--caramel-dark); }
.btn-secondary { background: rgba(255, 255, 255, 0.15); color: #ffffff; border: 1px solid rgba(255,255,255,0.28); }
.section { margin-top: 3rem; }
.section h2 { font-size: 1.75rem; margin-bottom: 0.5rem; }
.section-sub { color: var(--muted); margin-bottom: 1.5rem; }
.grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
  gap: 1.25rem;
}
.card {
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: 16px;
  padding: 1.5rem;
}
.card h3 { margin-bottom: 0.45rem; font-size: 1.12rem; }
.card p { color: var(--muted); font-size: 0.95rem; }
.price { color: var(--caramel-dark); font-weight: 800; margin-top: 0.65rem; display: block; }
.form-card {
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: 18px;
  padding: 2rem;
  max-width: 640px;
}
.field { margin-bottom: 1.1rem; }
.field label { display: block; font-weight: 600; font-size: 0.9rem; margin-bottom: 0.35rem; }
.field input, .field textarea, .field select {
  width: 100%;
  padding: 0.75rem 0.9rem;
  border: 1px solid var(--border);
  border-radius: 10px;
  font: inherit;
  background: #fffdfb;
  color: var(--espresso);
}
.alert-ok {
  background: #eaf3ea;
  border: 1px solid #b8d3b8;
  color: #264d26;
  padding: 0.9rem 1.1rem;
  border-radius: 10px;
  margin-bottom: 1.25rem;
}
footer {
  background: var(--espresso);
  color: #e7dbd0;
  margin-top: 3rem;
}
.footer-wrap {
  max-width: 1060px;
  margin: 0 auto;
  padding: 2rem 1.5rem;
  display: flex;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 1.5rem;
  font-size: 0.9rem;
}
.footer-links { display: flex; gap: 1.25rem; flex-wrap: wrap; }
.footer-links a { color: #f1ceb7; text-decoration: none; }
"""


def render_page(title: str, active_path: str, body_html: str) -> bytes:
    nav_items = [
        ("/", "Home"),
        ("/about", "About"),
        ("/menu", "Menu"),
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
  <title>{html.escape(title)} | Bloom Cafe</title>
  <link rel="stylesheet" href="/styles.css" />
</head>
<body>
  <header>
    <div class="nav-wrap">
      <a href="/" class="brand">Bloom <span>Cafe</span></a>
      <nav aria-label="Primary Navigation">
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
        <strong>Bloom Cafe</strong><br />
        Small-batch artisanal coffee &amp; seasonal bakery &bull; Local Test Target (:5500)
      </div>
      <div class="footer-links">
        <a href="/">Home</a>
        <a href="/about">About</a>
        <a href="/menu">Menu</a>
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
  <span class="badge">Artisanal Roastery &amp; Bakery</span>
  <h1>Warm mornings, small-batch espresso, and fresh sourdough.</h1>
  <p>Welcome to Bloom Cafe — a neighborhood coffee house focused on traceable single-origin beans, botanical teas, and warm hospitality.</p>
  <div class="btn-row">
    <a href="/menu" class="btn btn-primary">Explore Our Menu</a>
    <a href="/contact" class="btn btn-secondary">Visit or Contact Us</a>
  </div>
</section>

<section id="about" class="section">
  <h2>Our Story</h2>
  <p class="section-sub">Crafted daily from ethical farms and local organic dairies.</p>
  <div class="grid">
    <div class="card">
      <h3>Single-Origin Espresso</h3>
      <p>Roasted weekly in small batches for balanced notes of toasted almond, cacao, and wildflower honey.</p>
    </div>
    <div class="card">
      <h3>Hearth Bakery</h3>
      <p>Cardamom knots, honey-oat croissants, and stone-milled country loaves baked every morning at 6:00 AM.</p>
    </div>
    <div class="card">
      <h3>Quiet Workspace</h3>
      <p>Sunlit tables, warm oak seating, and calm acoustics designed for conversation or focused work.</p>
    </div>
  </div>
</section>

<section class="section">
  <h2>Featured Cafe Favorites</h2>
  <p class="section-sub">Preview of our seasonal drinks and pastries.</p>
  <div class="grid">
    <div class="card">
      <h3>Honey Lavender Latte</h3>
      <p>Double espresso steamed with velvety oat milk and house-steeped culinary lavender syrup.</p>
      <span class="price">$5.50</span>
    </div>
    <div class="card">
      <h3>Pour-Over Flight</h3>
      <p>Two seasonal washed and natural process coffees brewed side by side via V60.</p>
      <span class="price">$7.25</span>
    </div>
    <div class="card">
      <h3>Almond Frangipane Tart</h3>
      <p>Flaky butter crust filled with roasted almond cream and sliced toasted almonds.</p>
      <span class="price">$4.75</span>
    </div>
  </div>
</section>
"""

ABOUT_BODY = """
<section class="section" style="margin-top:0;">
  <span class="badge" style="background:#f1e4d6;color:#7a4326;">About Bloom Cafe</span>
  <h1 style="font-size:2.2rem;margin-top:0.6rem;">Crafted with care from seed to cup.</h1>
  <p class="section-sub">Bloom Cafe began with a simple idea: pair thoughtful coffee roasting with a calm neighborhood gathering space.</p>
  <div class="grid">
    <div class="card">
      <h3>Direct-Trade Sourcing</h3>
      <p>We partner directly with family-owned farms in Chikmagalur, Colombia, and Ethiopia.</p>
    </div>
    <div class="card">
      <h3>Zero-Waste Packaging</h3>
      <p>All takeaway cups, lids, and sleeves are 100% home-compostable plant fiber.</p>
    </div>
    <div class="card">
      <h3>Community Hours</h3>
      <p>Open Monday through Sunday from 7:00 AM to 7:00 PM at 42 Maple Roastery Lane.</p>
    </div>
  </div>
</section>
"""

MENU_BODY = """
<section class="section" style="margin-top:0;">
  <h1>Seasonal Cafe Menu</h1>
  <p class="section-sub">Prepared fresh to order. Filter by <a href="/menu?category=coffee">Coffee</a> or <a href="/menu?category=bakery">Bakery</a>.</p>
  <div class="grid">
    <div class="card">
      <h3>Classic Flat White</h3>
      <p>Silky microfoam poured over a rich double ristretto shot.</p>
      <span class="price">$4.50</span>
    </div>
    <div class="card">
      <h3>Maple Cold Brew</h3>
      <p>18-hour slow-steeped cold brew finished with pure Vermont maple cream.</p>
      <span class="price">$5.25</span>
    </div>
    <div class="card">
      <h3>Ceremonial Matcha Tonic</h3>
      <p>Whisked Uji matcha layered over sparkling yuzu tonic water.</p>
      <span class="price">$5.75</span>
    </div>
    <div class="card">
      <h3>Cardamom Brioche Knot</h3>
      <p>Soft braided brioche glazed with citrus syrup and freshly cracked cardamom.</p>
      <span class="price">$4.25</span>
    </div>
    <div class="card">
      <h3>Avocado &amp; Herb Tartine</h3>
      <p>Smashed avocado, pickled shallots, and microgreens on toasted sourdough.</p>
      <span class="price">$9.50</span>
    </div>
    <div class="card">
      <h3>Spiced Chai Concentrate</h3>
      <p>Black tea simmered with ginger root, cinnamon bark, cloves, and star anise.</p>
      <span class="price">$4.95</span>
    </div>
  </div>
</section>
"""


def build_contact_body(confirmation_msg: str = "") -> str:
    alert = f'<div class="alert-ok">{html.escape(confirmation_msg)}</div>' if confirmation_msg else ""
    return f"""
<section class="section" style="margin-top:0;">
  <h1>Contact Bloom Cafe</h1>
  <p class="section-sub">Questions about wholesale beans, private tastings, or catering? Send us a note below.</p>
  <div class="form-card">
    {alert}
    <form method="POST" action="/contact">
      <input type="hidden" name="csrf_notice" value="bloom-contact-form" />
      <div class="field">
        <label for="name">Your Name</label>
        <input id="name" name="name" type="text" required placeholder="Alex Morgan" />
      </div>
      <div class="field">
        <label for="email">Email Address</label>
        <input id="email" name="email" type="email" required placeholder="alex@example.com" />
      </div>
      <div class="field">
        <label for="topic">Inquiry Topic</label>
        <select id="topic" name="topic">
          <option value="catering">Event Catering</option>
          <option value="wholesale">Wholesale Coffee Beans</option>
          <option value="feedback">General Feedback</option>
        </select>
      </div>
      <div class="field">
        <label for="message">Message</label>
        <textarea id="message" name="message" rows="4" required placeholder="Tell us how we can help..."></textarea>
      </div>
      <button type="submit" class="btn btn-primary">Send Message</button>
    </form>
  </div>
</section>
"""


class BloomCafeHandler(BaseHTTPRequestHandler):
    """Secure-baseline HTTP handler for Bloom Cafe (HTTP-only local target on port 5500)."""

    def version_string(self) -> str:
        # Avoid disclosing exact framework/Python version banners
        return "BloomCafe-Web"

    def _send_security_headers(self) -> None:
        # Configured security headers (secure baseline profile)
        self.send_header("Content-Security-Policy", "default-src 'self'; style-src 'self' 'unsafe-inline'; object-src 'none'; frame-ancestors 'none'")
        self.send_header("X-Frame-Options", "DENY")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Referrer-Policy", "strict-origin-when-cross-origin")
        self.send_header("Permissions-Policy", "geolocation=(), camera=(), microphone=()")
        self.send_header("Cache-Control", "no-store")

    def _send_html(self, status_code: int, body: bytes, set_demo_cookie: bool = False) -> None:
        self.send_response(status_code)
        self.send_header("Content-Type", "text/html; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self._send_security_headers()
        if set_demo_cookie:
            # Non-sensitive preference cookie configured with HttpOnly & SameSite=Lax
            self.send_header("Set-Cookie", "bloom_theme=warm_roast; Path=/; HttpOnly; SameSite=Lax")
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
            self._send_security_headers()
            self.end_headers()
            self.wfile.write(css_bytes)
            return

        if path == "/":
            self._send_html(200, render_page("Home", "/", HOME_BODY), set_demo_cookie=True)
        elif path == "/about":
            self._send_html(200, render_page("About", "/about", ABOUT_BODY))
        elif path == "/menu":
            self._send_html(200, render_page("Menu", "/menu", MENU_BODY))
        elif path == "/contact":
            self._send_html(200, render_page("Contact", "/contact", build_contact_body()))
        else:
            not_found = "<h1>404 - Page Not Found</h1><p><a href='/'>Return to Bloom Cafe Home</a></p>"
            self._send_html(404, render_page("Not Found", "", not_found))

    def do_POST(self) -> None:
        parsed = urlparse(self.path)
        path = parsed.path.rstrip("/") or "/"

        content_length = int(self.headers.get("Content-Length", "0") or 0)
        raw_body = self.rfile.read(min(content_length, 8192)).decode("utf-8", errors="ignore")
        params = parse_qs(raw_body)

        if path == "/contact":
            sender = (params.get("name", ["Guest"])[0] or "Guest").strip()
            msg = f"Thank you, {sender}! Your message was received by Bloom Cafe."
            self._send_html(200, render_page("Contact", "/contact", build_contact_body(msg)))
        else:
            self._send_html(404, render_page("Not Found", "", "<h1>404 - Endpoint Not Found</h1>"))

    def log_message(self, format: str, *args) -> None:
        # Keep console logs concise
        print(f"[Bloom Cafe :{PORT}] {self.address_string()} - {format % args}")


def run() -> None:
    server = ThreadingHTTPServer((HOST, PORT), BloomCafeHandler)
    print(f"Bloom Cafe test target running at http://localhost:{PORT}")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nShutting down Bloom Cafe server.")
    finally:
        server.server_close()


if __name__ == "__main__":
    run()
