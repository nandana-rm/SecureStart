def render_page(site_name: str, tagline: str, accent: str, page_title: str, body_html: str) -> str:
    """Shared lightweight multi-page HTML layout for Bloom Café and Urban Bites."""
    return f"""<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>{page_title} — {site_name}</title>
  <style>
    body {{ font-family: system-ui, sans-serif; margin: 0; background: #0f172a; color: #f8fafc; }}
    header {{ background: #1e293b; padding: 1rem 2rem; display: flex; justify-content: space-between; align-items: center; border-bottom: 2px solid {accent}; }}
    nav a {{ color: #cbd5e1; text-decoration: none; margin-left: 1.25rem; font-weight: 600; }}
    nav a:hover {{ color: {accent}; }}
    main {{ max-width: 900px; margin: 2rem auto; padding: 0 1.5rem; }}
    .card {{ background: #1e293b; border-radius: 12px; padding: 1.5rem; margin-top: 1.25rem; border: 1px solid #334155; }}
    input, textarea, button {{ display: block; width: 100%; max-width: 420px; padding: 0.6rem; margin: 0.5rem 0 1rem; border-radius: 8px; border: 1px solid #475569; background: #0f172a; color: #f8fafc; }}
    button {{ background: {accent}; color: #0f172a; font-weight: 700; cursor: pointer; border: none; }}
  </style>
</head>
<body>
  <header>
    <div><strong>{site_name}</strong> <small style="color:#94a3b8;">— {tagline}</small></div>
    <nav>
      <a href="/">Home</a>
      <a href="/menu">Menu</a>
      <a href="/about">About</a>
      <a href="/contact">Contact</a>
      <a href="/login">Customer Login</a>
    </nav>
  </header>
  <main>
    {body_html}
  </main>
</body>
</html>"""
