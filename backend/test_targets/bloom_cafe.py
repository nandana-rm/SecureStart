"""
Testing Website 1 — Bloom Café (http://localhost:5500)
Relatively secure baseline target (PRD Section 6.2):
- Attaches CSP, X-Frame-Options: DENY, X-Content-Type-Options: nosniff, Referrer-Policy
- Sets session cookies with HttpOnly and SameSite=Lax
- Suppresses verbose Server / X-Powered-By version headers
- No exposed backup/dotfile routes
"""

from fastapi import FastAPI, Form, Request
from fastapi.responses import HTMLResponse, JSONResponse
import uvicorn
from test_targets.templates import render_page

app = FastAPI(title="Bloom Café (Secure Baseline)", docs_url=None, redoc_url=None)
ACCENT = "#34d399"


@app.middleware("http")
async def add_security_headers(request: Request, call_next):
    response = await call_next(request)
    response.headers["Content-Security-Policy"] = (
        "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:;"
    )
    response.headers["X-Frame-Options"] = "DENY"
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
    response.headers["Server"] = "SecureWeb"
    response.set_cookie(
        key="bloom_session",
        value="bs_secure_session_demo_001",
        httponly=True,
        samesite="lax",
    )
    return response


@app.get("/", response_class=HTMLResponse)
def home():
    body = """
    <div class="card">
      <h1>Welcome to Bloom Café</h1>
      <p>Artisanal coffee, fresh pastries, and community workspace in Bengaluru.</p>
      <form action="/menu" method="get">
        <label for="search">Search Menu</label>
        <input id="search" type="search" name="q" placeholder="Search espresso, croissant..." />
        <button type="submit">Search Menu</button>
      </form>
    </div>
    """
    return render_page("Bloom Café", "Artisanal Roastery", ACCENT, "Home", body)


@app.get("/menu", response_class=HTMLResponse)
def menu(q: str = ""):
    body = f"""
    <div class="card">
      <h1>Café Menu</h1>
      {f'<p>Showing results for: <strong>{q}</strong></p>' if q else ''}
      <ul>
        <li>Pour-Over Single Origin — ₹220</li>
        <li>Cardamom Rose Latte — ₹260</li>
        <li>Almond Butter Croissant — ₹190</li>
      </ul>
    </div>
    """
    return render_page("Bloom Café", "Artisanal Roastery", ACCENT, "Menu", body)


@app.get("/about", response_class=HTMLResponse)
def about():
    body = """
    <div class="card">
      <h1>About Bloom Café</h1>
      <p>Founded in 2023, Bloom Café sources ethically roasted beans from Chikmagalur estates.</p>
    </div>
    """
    return render_page("Bloom Café", "Artisanal Roastery", ACCENT, "About", body)


@app.get("/contact", response_class=HTMLResponse)
def contact_page():
    body = """
    <div class="card">
      <h1>Contact Us</h1>
      <form action="/contact" method="post">
        <label>Your Name</label>
        <input type="text" name="name" required placeholder="Ananya Rao" />
        <label>Email Address</label>
        <input type="email" name="email" required placeholder="you@example.com" />
        <label>Message</label>
        <textarea name="message" rows="4" required placeholder="Catering inquiry..."></textarea>
        <button type="submit">Send Message</button>
      </form>
    </div>
    """
    return render_page("Bloom Café", "Artisanal Roastery", ACCENT, "Contact", body)


@app.post("/contact", response_class=HTMLResponse)
def contact_submit(name: str = Form(...), email: str = Form(...), message: str = Form(...)):
    body = f"<div class='card'><h2>Thank you, {name}!</h2><p>Your message has been received.</p></div>"
    return render_page("Bloom Café", "Artisanal Roastery", ACCENT, "Message Sent", body)


@app.get("/login", response_class=HTMLResponse)
def login_page():
    body = """
    <div class="card">
      <h1>Customer Loyalty Login</h1>
      <form action="/login" method="post">
        <label>Email</label>
        <input type="email" name="email" required placeholder="member@bloomcafe.in" />
        <label>Password</label>
        <input type="password" name="password" required placeholder="••••••••" />
        <button type="submit">Sign In</button>
      </form>
    </div>
    """
    return render_page("Bloom Café", "Artisanal Roastery", ACCENT, "Customer Login", body)


@app.post("/login", response_class=HTMLResponse)
def login_submit(email: str = Form(...), password: str = Form(...)):
    body = f"<div class='card'><h2>Signed in</h2><p>Welcome back, {email}.</p></div>"
    return render_page("Bloom Café", "Artisanal Roastery", ACCENT, "Dashboard", body)


@app.get("/api/menu")
def api_menu():
    return JSONResponse({"items": ["Pour-Over", "Rose Latte", "Almond Croissant"]})


if __name__ == "__main__":
    uvicorn.run(app, host="127.0.0.1", port=5500, server_header=False)
