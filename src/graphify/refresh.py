"""Regenerate a local Graphify index from tracked AlPos source, never from data."""
import argparse
import hashlib
import importlib.metadata
import json
import os
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile

VERSION = "0.9.132"
SQL_VERSION = "0.3.13"
ROOT = Path(__file__).resolve().parents[2]
OUTPUT = ROOT / "src/graphify"
SUFFIXES = {".ts", ".tsx", ".js", ".jsx", ".mjs", ".cjs", ".sql", ".css"}
ROOTS = {("apps", "api"), ("apps", "web")}
SOURCE_DIRS = {"src", "test", "scripts"}


def source_files():
    names = subprocess.check_output(["git", "ls-files", "-z"], cwd=ROOT).split(b"\0")
    for name in sorted(set(names) - {b""}):
        path = Path(os.fsdecode(name))
        if (
            path.parts[:2] not in ROOTS
            or len(path.parts) < 4
            or path.parts[2] not in SOURCE_DIRS
            or path.suffix not in SUFFIXES
            or any(part.startswith(".") for part in path.parts)
        ):
            continue
        full = ROOT / path
        if not full.is_file() or full.is_symlink() or full.resolve() != full:
            continue
        yield path, full.read_bytes().replace(b"\r\n", b"\n")


def fingerprint(files):
    digest = hashlib.sha256()
    for path, contents in files:
        digest.update(path.as_posix().encode() + b"\0")
        digest.update(hashlib.sha256(contents).digest())
    return digest.hexdigest()


def isolated_environment(home):
    # Do not forward provider credentials, proxies, or application environment.
    allowed = {"PATH", "SYSTEMROOT", "WINDIR", "COMSPEC", "PATHEXT", "TEMP", "TMP", "TMPDIR", "LANG"}
    env = {key: value for key, value in os.environ.items() if key.upper() in allowed}
    env.update(
        HOME=str(home),
        USERPROFILE=str(home),
        GRAPHIFY_BACKEND="none",
        GRAPHIFY_QUERY_LOG_DISABLE="1",
        PYTHONUTF8="1",
    )
    return env


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true", help="Verify source fingerprint; never regenerate")
    args = parser.parse_args()
    files = list(source_files())
    if not files:
        raise SystemExit("No tracked source files")
    source_hash = fingerprint(files)
    if args.check:
        saved = json.loads((OUTPUT / "metadata.json").read_text(encoding="utf-8"))
        valid = (
            saved["source_sha256"] == source_hash
            and saved["graphify_version"] == VERSION
            and (OUTPUT / "graph.json").is_file()
            and (OUTPUT / "GRAPH_REPORT.md").is_file()
            and saved["graph_sha256"] == hashlib.sha256(
                (OUTPUT / "graph.json").read_bytes().replace(b"\r\n", b"\n")
            ).hexdigest()
        )
        print("Graphify: vigente" if valid else "Graphify: desactualizado; regenerar antes de confiar en relaciones")
        return 0 if valid else 1
    if importlib.metadata.version("graphifyy") != VERSION or importlib.metadata.version("tree-sitter-sql") != SQL_VERSION:
        raise SystemExit("Instala las versiones fijadas en src/graphify/requirements.txt en un venv")
    with tempfile.TemporaryDirectory(prefix="alpos-graphify-") as temporary:
        base = Path(temporary)
        source = base / "AlPos"
        home = base / "home"
        home.mkdir()
        for path, contents in files:
            target = source / path
            target.parent.mkdir(parents=True, exist_ok=True)
            target.write_bytes(contents)
        env = isolated_environment(home)
        command = [sys.executable, "-m", "graphify"]
        subprocess.run(command + ["extract", ".", "--code-only", "--max-workers", "2"], cwd=source, env=env, check=True)
        subprocess.run(command + ["cluster-only", ".", "--no-viz", "--no-label"], cwd=source, env=env, check=True)
        generated = source / "graphify-out"
        artifact = generated / "graph.json"
        graph = json.loads(artifact.read_text(encoding="utf-8"))
        sources = {path.as_posix() for path, _ in files}
        for item in graph["nodes"] + graph["links"]:
            name = item.get("source_file")
            if name and name not in sources and not item.get("external"):
                raise SystemExit(f"Ruta fuera del ámbito esperado: {name}")
        if str(base) in artifact.read_text(encoding="utf-8"):
            raise SystemExit("El grafo contiene una ruta temporal; no se publicará")
        report = generated / "GRAPH_REPORT.md"
        content = report.read_text(encoding="utf-8")
        if "Token cost: 0 input · 0 output" not in content:
            raise SystemExit("No se pudo confirmar extracción sin tokens")
        # Native Graphify JSON is compact: do not expand it for textual review.
        shutil.copyfile(artifact, OUTPUT / "graph.json")
        (OUTPUT / "GRAPH_REPORT.md").write_text(content, encoding="utf-8", newline="\n")
        meta = {
            "graphify_version": VERSION,
            "sql_parser_version": SQL_VERSION,
            "mode": "code-only",
            "source_sha256": source_hash,
            "graph_sha256": hashlib.sha256(artifact.read_bytes()).hexdigest(),
            "tracked_source_files": len(files),
            "nodes": len(graph["nodes"]),
            "edges": len(graph["links"]),
            "llm_tokens": 0,
        }
        (OUTPUT / "metadata.json").write_text(json.dumps(meta, indent=2) + "\n", encoding="utf-8", newline="\n")
        print(f"Graphify: {len(files)} archivos, {meta['nodes']} nodos y {meta['edges']} aristas; 0 tokens LLM")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
