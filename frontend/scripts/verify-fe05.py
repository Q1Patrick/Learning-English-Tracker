"""Run the production web bundle against isolated Django QA instances, only on loopback."""

import argparse
import os
import secrets
import shutil
import socket
import subprocess
import sys
import time
from contextlib import contextmanager
from pathlib import Path
from urllib.error import URLError
from urllib.request import ProxyHandler, build_opener

ROOT = Path(__file__).resolve().parents[2]
WEB = ROOT / "frontend"
SCRIPTS = WEB / "scripts"
IDLE = ("--session-idle-seconds", "12")
REGRESSION = {
    "auth": ("fe039", "", IDLE),
    "learning": ("fe041", "", IDLE),
    "writes": ("fe042", "", ()),
    "goals": ("fe043", "", ()),
    "draft": ("fe043", "--draft", IDLE),
    "filters": ("fe044", "", ()),
    "sessions": ("fe045", "--legacy-list", ()),
    "dashboard": ("fe046", "", ()),
    "sync": ("fe047", "", ()),
    "security": ("fe047", "--security", ()),
    "ui": ("fe047", "--ui", ()),
    "motion": ("fe047", "--redesign", ()),
}
ADVANCED = {
    "quiz": ("fe052", "--quiz", ("--seed-quizzes",)),
    "writing": ("fe053", "--ai-feedback", ("--mock-ai",)),
    "flashcard": ("fe056", "--review", ()),
    "reminder": ("fe057", "--reminder", ("--reminder-clock",)),
    "statistics": ("fe058", "--statistics", ()),
    "integration": ("fe059", "--integration", ("--mock-ai", *IDLE)),
}
CASES = {**ADVANCED, **REGRESSION}


def ports():
    with socket.socket() as first, socket.socket() as second:
        for listener in (first, second):
            listener.bind(("127.0.0.1", 0))
        return first.getsockname()[1], second.getsockname()[1]


@contextmanager
def server(command, cwd, env):
    process = subprocess.Popen(
        command,
        cwd=cwd,
        env=env,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
        creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0),
    )
    try:
        yield process
    finally:
        if process.poll() is None:
            process.terminate()
            try:
                process.wait(timeout=5)
            except subprocess.TimeoutExpired:
                process.kill()
                process.wait()


def wait_ready(url, *processes):
    client = build_opener(ProxyHandler({}))
    deadline = time.monotonic() + 45
    while time.monotonic() < deadline:
        if any(proc.poll() is not None for proc in processes):
            raise RuntimeError("Local QA server exited before the health check.")
        try:
            with client.open(url + "/api/v1/health/", timeout=2) as response:
                if response.status == 200 and b"healthy" in response.read():
                    return
        except (URLError, OSError):
            pass
        time.sleep(0.2)
    raise RuntimeError("Django QA health check timed out.")


def run_case(name, browser, node, screenshots):
    prefix, suite, flags = CASES[name]
    instance = f"{prefix}-acceptance-{secrets.token_hex(5)}"
    backend, front = ports()
    origin = f"http://127.0.0.1:{front}"
    target = f"http://127.0.0.1:{backend}"
    env = {
        **{k: v for k, v in os.environ.items() if not k.startswith("QA_CAPTURE_")},
        "DEV_API_TARGET": target,
        "QA_PYTHON": sys.executable,
        "OPENAI_API_KEY": "",
        "OPENAI_MODEL": "",
        "PYTHONDONTWRITEBYTECODE": "1",
    }
    django = [
        sys.executable,
        "-B",
        SCRIPTS / "run-auth-qa.py",
        "--init",
        "--instance",
        instance,
        "--port",
        str(backend),
        "--frontend-origin",
        origin,
        *flags,
    ]
    vite = [
        node,
        WEB / "node_modules/vite/bin/vite.js",
        "preview",
        "--host",
        "127.0.0.1",
        "--port",
        str(front),
        "--strictPort",
    ]
    check = [node, SCRIPTS / "check-auth-browser.mjs", browser, origin]
    if name != "auth":
        check.append(instance)
    if suite:
        check.append(suite)
    print(f"\n[{name}] {instance}", flush=True)
    with server(django, ROOT, env) as api, server(vite, WEB, env) as web:
        wait_ready(target, api, web)
        wait_ready(origin, api, web)
        if name == "integration":
            subprocess.run(
                [node, SCRIPTS / "check-api.mjs"],
                cwd=WEB,
                check=True,
                env={**env, "API_VERIFY_BASE_URL": origin + "/api/v1/"},
            )
        if name == "integration" and screenshots:
            env["QA_CAPTURE_INTEGRATION"] = "1"
        subprocess.run(check, cwd=ROOT, env=env, check=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--browser", choices=["chrome", "edge"], default="chrome")
    parser.add_argument(
        "--screenshots", action="store_true", help="Save integration evidence in docs/qa/fe-05.10."
    )
    group = parser.add_mutually_exclusive_group()
    group.add_argument("--group", choices=["advanced", "regression", "all"], default="all")
    group.add_argument("--case", choices=list(CASES), action="append")
    args = parser.parse_args()
    browser = {
        "chrome": Path("C:/Program Files/Google/Chrome/Application/chrome.exe"),
        "edge": Path("C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe"),
    }[args.browser]
    node = shutil.which("node")
    if not browser.is_file() or not node:
        parser.error("Install Node and select an installed browser with --browser chrome or edge.")
    if not (WEB / "dist/index.html").is_file():
        parser.error("Build the frontend with npm.cmd --prefix frontend run build first.")
    cases = args.case or {"all": CASES, "advanced": ADVANCED, "regression": REGRESSION}[args.group]
    if args.screenshots and "integration" not in cases:
        parser.error("--screenshots requires the integration case.")
    failed = []
    for name in cases:
        try:
            run_case(name, browser, node, args.screenshots)
        except (subprocess.CalledProcessError, RuntimeError, OSError) as error:
            failed.append(name)
            print(f"FAIL {name}: {error}", flush=True)
    print(f"\n{args.browser}: {len(cases) - len(failed)}/{len(cases)} suites passed.")
    if failed:
        raise SystemExit("Retry with --case " + " --case ".join(failed))


if __name__ == "__main__":
    main()
