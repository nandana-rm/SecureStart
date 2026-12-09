"""
Testing Website 2 — Urban Bites (http://localhost:5501)
Intentionally misconfigured target (PRD Section 6.2):
- Intentionally omits CSP, X-Frame-Options, and X-Content-Type-Options headers
- Sets a demo session cookie lacking HttpOnly and SameSite attributes
- Exposes verbose Server and X-Powered-By headers
- Includes HTML forms (/login, /contact, /menu search) for crawler & form discovery
"""

from fastapi import FastAPI, Form, Request
from fastapi.responses import HTMLResponse, JSONResponse
import uvicorn
from test_targets.templates import render_page

app = FastAPI(title="Urban Bites (Misconfigured Target)", docs_url=None, redoc_url=None)
ACCENT = "#fb923c"


@app.middleware("http")
async def add_insecure_headers(request: Request, call_next):
    response = await call_next(request)
    # Intentionally expose exact server/framework versions & omit security headers
    response.headers["Server"] = "Apache/2.4.49 (Ubuntu)"
    response.headers["X-Powered-By"] = "Express/4.17.1"
    response.set_cookie(
        key="urban_session",
        value="ub_insecure_session_demo_991",
        httponly=False,
        samesite=None,
    )
    return response


@app.get("/", response_class=HTMLResponse)
def home():
    body = """
    <div class="card">
      <h1>Urban Bites Express Kitchen</h1>
      <p>Fast, fiery street-food bowls delivered hot across Bengaluru.</p>
      <form action="/menu" method="get">
        <label for="search">Find a Dish</label>
        <input id="search" type="search" name="q" placeholder="Search ramen, bao, tacos..." />
        <button type="submit">Search Dishes</button>
      </form>
    </div>
    """
    return render_page("Urban Bites", "Street Kitchen", ACCENT, "Home", body)


@app.get("/menu", response_class=HTMLResponse)
def menu(q: str = ""):
    body = f"""
    <div class="card">
      <h1>Urban Bites Menu</h1>
      {f'<p>Search filter: <strong>{q}</strong></p>' if q else ''}
      <ul>
        <li>Smoked Chilli Ramen Bowl — ₹340</li>
        <li>Crispy Paneer Bao — ₹240</li>
        <li>Loaded Masala Fries — ₹180</li>
      </ul>
    </div>
    """
    return render_page("Urban Bites", "Street Kitchen", ACCENT, "Menu", body)


@app.get("/about", response_class=HTMLResponse)
def about():
    body = """
    <div class="card">
      <h1>About Urban Bites</h1>
      <p>Cloud kitchen collective serving freshly wok-tossed meals since 2024.</p>
    </div>
    """
    return render_page("Urban Bites", "Street Kitchen", ACCENT, "About", body)


@app.get("/contact", response_class=HTMLResponse)
def contact_page():
    body = """
    <div class="card">
      <h1>Contact Urban Bites</h1>
      <form action="/contact" method="post">
        <label>Full Name</label>
        <input type="text" name="name" required placeholder="Rohan Kulkarni" />
        <label>Email</label>
        <input type="email" name="email" required placeholder="rohan@example.com" />
        <label>Order Feedback</label>
        <textarea name="feedback" rows="4" required placeholder="Tell us about your order..."></textarea>
        <button type="submit">Submit Feedback</button>
      </form>
    </div>
    """
    return render_page("Urban Bites", "Street Kitchen", ACCENT, "Contact", body)


@app.post("/contact", response_class=HTMLResponse)
def contact_submit(name: str = Form(...), email: str = Form(...), feedback: str = Form(...)):
    body = f"<div class='card'><h2>Thanks, {name}!</h2><p>Feedback recorded.</p></div>"
    return render_page("Urban Bites", "Street Kitchen", ACCENT, "Submitted", body)


@app.get("/login", response_class=HTMLResponse)
def login_page():
    body = """
    <div class="card">
      <h1>Customer Account Sign-In</h1>
      <form action="/login" method="post">
        <label>Username or Email</label>
        <input type="text" name="username" required placeholder="customer@urbanbites.in" />
        <label>Password</label>
        <input type="password" name="password" required placeholder="••••••••" />
        <button type="submit">Login</button>
      </form>
    </div>
    """
    return render_page("Urban Bites", "Street Kitchen", ACCENT, "Customer Login", body)


@app.post("/login", response_class=HTMLResponse)
def login_submit(username: str = Form(...), password: str = Form(...)):
    body = f"<div class='card'><h2>Welcome, {username}</h2><p>Order dashboard active.</p></div>"
    return render_page("Urban Bites", "Street Kitchen", ACCENT, "Account", body)


@app.get("/api/menu")
def api_menu():
    return JSONResponse({"items": ["Chilli Ramen", "Crispy Bao", "Masala Fries"]})


if __name__ == "__main__":
    uvicorn.run(app, host="127.0.0.1", port=5501, server_header=False)
