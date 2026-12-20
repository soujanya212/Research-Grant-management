import sqlite3

conn = sqlite3.connect('grant_system.db')
c = conn.cursor()
c.execute("SELECT name FROM sqlite_master WHERE type='table'")
tables = [t[0] for t in c.fetchall()]
print("Tables:", tables)

for t in ["faculty", "pipeline_runs", "governed_publications", "audit_log_entries", "departments"]:
    if t in tables:
        c.execute(f"SELECT count(*) FROM {t}")
        print(f"  {t} count: {c.fetchone()[0]}")

c.execute("SELECT run_id, faculty_id, department, status, current_step FROM pipeline_runs LIMIT 5")
print("\nSample Pipeline Runs:")
for r in c.fetchall():
    print(" ", r)

conn.close()
