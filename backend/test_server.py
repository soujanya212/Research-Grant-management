import os
import sys
import time
import subprocess
import urllib.request
import json

# Ensure backend root is in sys.path
sys.path.insert(0, os.path.abspath(os.path.dirname(__file__)))


def main():
    backend_dir = os.path.abspath(os.path.dirname(__file__))
    print(f"[INFO] Starting FastAPI Uvicorn server from {backend_dir}...")
    
    # Start uvicorn as subprocess
    proc = subprocess.Popen(
        [sys.executable, "-m", "uvicorn", "app.main:app", "--host", "127.0.0.1", "--port", "8000"],
        cwd=backend_dir,
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
    )

    try:
        # Wait up to 10 seconds for server to bind
        url = "http://127.0.0.1:8000/health"
        max_attempts = 20
        connected = False
        data = None

        for attempt in range(max_attempts):
            time.sleep(0.5)
            try:
                with urllib.request.urlopen(url, timeout=2) as response:
                    if response.status == 200:
                        raw = response.read().decode("utf-8")
                        data = json.loads(raw)
                        connected = True
                        break
            except Exception:
                continue

        if not connected:
            stdout, stderr = proc.communicate(timeout=3)
            print("[ERROR] Could not connect to server.")
            print(f"STDOUT: {stdout.decode('utf-8', errors='ignore')}")
            print(f"STDERR: {stderr.decode('utf-8', errors='ignore')}")
            sys.exit(1)

        print("[SUCCESS] Health check responded with HTTP 200:")
        print(json.dumps(data, indent=2))

    finally:
        proc.terminate()
        proc.wait(timeout=5)
        print("[INFO] Server terminated cleanly.")


if __name__ == "__main__":
    main()
