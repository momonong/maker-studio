"""Run after the CLI and browser acceptance tests."""
import json
from pathlib import Path
from studio.model import rebuild
from tests.test_studio import verify_files, create

agent = json.loads(Path("evidence/agent/part.maker.json").read_text())
browser = create("enclosure")
browser["params"].update(width=120,wall=4)
records = {}
for name, doc, folder in (("browser", browser, ".local/core/ui"), ("agent", agent, ".local/agent-replay")):
    _, info = rebuild(doc)
    records[name] = dict(expected=info, **verify_files(Path(folder), info))
print(json.dumps(records, indent=2))
Path("evidence/core/roundtrip.json").write_text(json.dumps(records,indent=2)+"\n")
