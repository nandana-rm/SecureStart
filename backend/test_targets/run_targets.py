"""
Helper script to launch both local testing targets in parallel:
- Bloom Café (http://localhost:5500)
- Urban Bites (http://localhost:5501)
"""

import os
import subprocess
import sys
import time


def main():
    backend_dir = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
    env = os.environ.copy()
    env["PYTHONPATH"] = backend_dir

    p_bloom = subprocess.Popen(
        [
            sys.executable, "-m", "uvicorn", "test_targets.bloom_cafe:app",
            "--host", "127.0.0.1", "--port", "5500", "--no-server-header",
        ],
        cwd=backend_dir,
        env=env,
    )
    p_urban = subprocess.Popen(
        [
            sys.executable, "-m", "uvicorn", "test_targets.urban_bites:app",
            "--host", "127.0.0.1", "--port", "5501", "--no-server-header",
        ],
        cwd=backend_dir,
        env=env,
    )

    print("Bloom Café running at http://localhost:5500")
    print("Urban Bites running at http://localhost:5501")
    print("Press Ctrl+C to stop both targets.")

    try:
        while True:
            time.sleep(1)
    except KeyboardInterrupt:
        p_bloom.terminate()
        p_urban.terminate()
        p_bloom.wait()
        p_urban.wait()


if __name__ == "__main__":
    main()
