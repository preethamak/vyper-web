#!/usr/bin/env python3
"""Generate the website catalog from a previously downloaded, hash-pinned wheel.

No wheel code is imported or executed, and no network requests are performed.
The release timestamp is PyPI metadata supplied and reviewed separately.
Usage: python3 scripts/generate-detector-catalog.py WHEEL --sha256 HASH --uploaded-at UTC
"""
import argparse
import ast
import hashlib
import json
from email.parser import BytesParser
from pathlib import Path
from zipfile import ZipFile


def assignments(nodes):
    result = {}
    for node in nodes:
        if isinstance(node, ast.Assign) and len(node.targets) == 1:
            target, value = node.targets[0], node.value
        elif isinstance(node, ast.AnnAssign):
            target, value = node.target, node.value
        else:
            continue
        if isinstance(target, ast.Name) and value is not None:
            result[target.id] = value
    return result


def literal(node):
    return ast.literal_eval(node)


def enum_attr(node, owner):
    if not isinstance(node, ast.Attribute) or not isinstance(node.value, ast.Name) or node.value.id != owner:
        raise ValueError(f"Expected {owner} member")
    return node.attr


def enum_dict(node, owner):
    if not isinstance(node, ast.Dict):
        raise ValueError("Expected dictionary literal")
    return {enum_attr(key, owner): literal(value) for key, value in zip(node.keys, node.values)}


def generate(wheel, expected_sha, uploaded_at):
    sha = hashlib.sha256(wheel.read_bytes()).hexdigest()
    if sha != expected_sha:
        raise ValueError("Wheel SHA-256 mismatch")
    with ZipFile(wheel) as package:
        metadata_path, = [name for name in package.namelist() if name.endswith(".dist-info/METADATA")]
        metadata = BytesParser().parsebytes(package.read(metadata_path))
        if metadata["Name"].lower().replace("_", "-") != "vyper-guard":
            raise ValueError("Unexpected package")
        version = metadata["Version"]
        registry = ast.parse(package.read("guardian/analyzer/vyper_detector.py"))
        models = ast.parse(package.read("guardian/models.py"))
        static = assignments(ast.parse(package.read("guardian/analyzer/static.py")).body)
        compiler = ast.parse(package.read("guardian/analyzer/compiler_check.py"))
        global_values = assignments(registry.body)
        maturity = literal(global_values["DETECTOR_MATURITY"])
        classes = {node.name: node for node in registry.body if isinstance(node, ast.ClassDef)}
        enums = {node.name: node for node in models.body if isinstance(node, ast.ClassDef)}
        vulnerability_types = {
            name: literal(value) for name, value in assignments(enums["VulnerabilityType"].body).items()
        }
        entries = []
        for registered in global_values["ALL_DETECTORS"].elts:
            if not isinstance(registered, ast.Name):
                raise ValueError("Unexpected detector registry form")
            fields = assignments(classes[registered.id].body)
            key = literal(fields["NAME"])
            entries.append({
                "key": key,
                "severity": enum_attr(fields["SEVERITY"], "Severity"),
                "category": vulnerability_types[enum_attr(fields["VULNERABILITY_TYPE"], "VulnerabilityType")],
                "description": literal(fields["DESCRIPTION"]),
                "maturity": maturity.get(key, "experimental"),
            })
        keys = {entry["key"] for entry in entries}
        if len(keys) != len(entries) or not set(maturity).issubset(keys):
            raise ValueError("Inconsistent detector registry")
        rules = json.loads(package.read("guardian/db/detector_rules.json"))["detectors"]
        rule_keys = {rule["name"] for rule in rules}
        if keys | {"compiler_version_check"} != rule_keys:
            raise ValueError("Packaged rule inventory differs from registry")
        advisory, = [rule for rule in rules if rule["name"] == "compiler_version_check"]
        compiler_severities = {
            node.attr for node in ast.walk(compiler) if isinstance(node, ast.Attribute)
            and isinstance(node.value, ast.Name) and node.value.id == "Severity"
        }
        severity_order = [name for name in ["CRITICAL", "HIGH", "MEDIUM", "LOW", "INFO"] if name in compiler_severities]
        penalty_fn, = [node for node in enums["Severity"].body if isinstance(node, ast.FunctionDef) and node.name == "score_penalty"]
        penalty_return, = [node for node in ast.walk(penalty_fn) if isinstance(node, ast.Return)]
        penalties = enum_dict(penalty_return.value.value, "Severity")
        caps = enum_dict(static["_TIER_CAPS"], "Severity")
        return {
            "schema": "vyper-guard-release-catalog-v1",
            "distribution": metadata["Name"],
            "version": version,
            "requiresPython": metadata["Requires-Python"],
            "wheel": wheel.name,
            "sha256": sha,
            "wheelUploadedAt": uploaded_at,
            "provenance": "hash-verified public PyPI wheel; no repository/tag attestation",
            "detectors": entries,
            "compilerAdvisory": {
                "key": advisory["name"],
                "category": advisory["category"],
                "description": advisory["description"],
                "severities": severity_order,
            },
            "scoring": {
                "severity": {key: {"penalty": -value, "cap": -caps[key]} for key, value in penalties.items()},
                "failedDetector": {
                    "penalty": -literal(static["_FAILED_DETECTOR_PENALTY"]),
                    "cap": -literal(static["_FAILED_DETECTOR_PENALTY_CAP"]),
                },
            },
        }


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("wheel", type=Path)
    parser.add_argument("--sha256", required=True)
    parser.add_argument("--uploaded-at", required=True)
    args = parser.parse_args()
    print(json.dumps(generate(args.wheel, args.sha256, args.uploaded_at), indent=2, ensure_ascii=False))
