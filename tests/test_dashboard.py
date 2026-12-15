"""Automated tests for the DevOps web dashboard interface."""


def test_dashboard_route_success(client):
    """Verify that GET /dashboard renders 200 OK with HTML and essential UI components."""
    response = client.get("/dashboard")
    assert response.status_code == 200
    assert "text/html" in response.content_type

    html = response.get_data(as_text=True)
    assert "DevOps Service Dashboard" in html
    assert 'id="themeToggleBtn"' in html
    assert 'id="refreshHealthBtn"' in html
    assert 'id="calcForm"' in html
    assert 'id="responseCodeBox"' in html
    assert "https://github.com/mythreyan26/devops-cicd-project" in html
    assert "https://hub.docker.com/repository/docker/mythreyan26/devops-cicd-service/tags" in html
    assert "ruff check ." in html
    assert "33-test Pytest suite" in html
    assert "Trivy Security Scan" in html
    assert "HIGH" in html and "CRITICAL" in html
    assert "Render Deploy" in html
    assert "commit_sha" in html


def test_root_route_serves_dashboard(client):
    """Verify that GET / serves the web dashboard cleanly."""
    response = client.get("/")
    assert response.status_code == 200
    assert "text/html" in response.content_type

    html = response.get_data(as_text=True)
    assert "DevOps Service Dashboard" in html


def test_dashboard_technology_stack_section(client):
    """Verify that the Technology Stack LogoLoop section and all 12 project technologies render."""
    response = client.get("/dashboard")
    assert response.status_code == 200

    html = response.get_data(as_text=True)
    assert 'id="tech-stack"' in html
    assert 'id="techStackLoop"' in html
    assert "TECHNOLOGY STACK" in html
    assert "Powered by reliable development and automation tools." in html
    assert "css/logo-loop.css" in html
    assert "js/logo-loop.js" in html

    expected_techs = [
        ("Python", "svg/tech/python.svg"),
        ("Flask", "svg/tech/flask.svg"),
        ("Docker", "svg/tech/docker.svg"),
        ("Docker Compose", "svg/tech/docker-compose.svg"),
        ("GitHub Actions", "svg/tech/github-actions.svg"),
        ("Pytest", "svg/tech/pytest.svg"),
        ("Gunicorn", "svg/tech/gunicorn.svg"),
        ("Linux", "svg/tech/linux.svg"),
        ("Docker Hub", "svg/tech/docker-hub.svg"),
        ("HTML5", "svg/tech/html5.svg"),
        ("CSS3", "svg/tech/css3.svg"),
        ("JavaScript", "svg/tech/javascript.svg"),
    ]
    for label, svg_path in expected_techs:
        assert label in html
        assert svg_path in html

    for excluded in ("Next.js", "TypeScript", "React"):
        assert excluded not in html


def test_dashboard_static_tech_assets_served(client):
    """Verify that LogoLoop assets and all 12 local technology SVGs are served with HTTP 200."""
    asset_paths = [
        "/static/css/logo-loop.css",
        "/static/js/logo-loop.js",
        "/static/svg/tech/python.svg",
        "/static/svg/tech/flask.svg",
        "/static/svg/tech/docker.svg",
        "/static/svg/tech/docker-compose.svg",
        "/static/svg/tech/github-actions.svg",
        "/static/svg/tech/pytest.svg",
        "/static/svg/tech/gunicorn.svg",
        "/static/svg/tech/linux.svg",
        "/static/svg/tech/docker-hub.svg",
        "/static/svg/tech/html5.svg",
        "/static/svg/tech/css3.svg",
        "/static/svg/tech/javascript.svg",
    ]
    for path in asset_paths:
        res = client.get(path)
        assert res.status_code == 200, f"Expected 200 for {path}, got {res.status_code}"
        if path.endswith(".svg"):
            assert "image/svg+xml" in res.content_type
            assert b"<svg" in res.data
