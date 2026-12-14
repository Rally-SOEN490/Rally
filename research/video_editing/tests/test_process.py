# Copyright (c) 2026 Rally. All rights reserved.
# AI contribution: 50% or more AI-generated
"""Exercise the CLI and JSON contract with synthetic timestamps."""

import json
import subprocess
import sys
import unittest
from pathlib import Path
from tempfile import TemporaryDirectory

from research.video_editing.timestamps import build_report


class PipelineTests(unittest.TestCase):
    def setUp(self):
        folder = TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.source = Path(folder.name) / "input.json"
        self.output = self.source.with_name("report.json")

    def write(self, rallies):
        self.source.write_text(json.dumps({
            "recording_duration": 60, "rallies": rallies,
        }), encoding="utf-8")

    def run_cli(self, *args):
        return subprocess.run(
            [sys.executable, "-B", "-m", "research.video_editing.process", *args],
            capture_output=True, text=True, cwd=Path(__file__).resolve().parents[3],
        )

    def test_edit_and_reprocess_without_double_padding(self):
        self.write([{"start": 10, "end": 20}, {"start": 22, "end": 30}])
        flags = ["--padding-before", "2", "--padding-after", "2"]
        first = self.run_cli(self.source, *flags, "-o", self.output)
        self.assertEqual(first.returncode, 0, first.stderr)
        report = json.loads(self.output.read_text())
        self.assertEqual(report["statistics"]["retained_duration"], 24)
        self.assertEqual(report["statistics"]["average_rally_duration"], 9)
        self.assertEqual(report["statistics"]["reduction_percent"], 60)
        report["rallies"][1]["end"] = 33
        self.output.write_text(json.dumps(report))
        second = self.run_cli(self.output, *flags)
        self.assertEqual(second.returncode, 0, second.stderr)
        self.assertEqual(json.loads(second.stdout)["clips"], [
            {"start": 8, "end": 35, "edited_start": 0, "edited_end": 27},
        ])

    def test_filtered_sorted_clips_are_contiguous_after_clamping(self):
        self.write([{"start": 58, "end": 60}, {"start": 10, "end": 11},
                    {"start": 0.5, "end": 3}])
        report = build_report(self.source, min_duration=2, padding_before=1, padding_after=2)
        self.assertEqual(report["clips"], [
            {"start": 0, "end": 5, "edited_start": 0, "edited_end": 5},
            {"start": 57, "end": 60, "edited_start": 5, "edited_end": 8},
        ])
        self.assertEqual(report["statistics"]["removed_duration"], 52)
        self.assertEqual(report["statistics"]["rally_count"], 2)
        self.assertEqual(len(report["rallies"]), 3)

    def test_decimal_minimum_includes_exact_match_but_excludes_shorter_label(self):
        self.write([{"start": 10.1, "end": 10.2}, {"start": 15, "end": 15.09999}])
        report = build_report(self.source, min_duration=0.1)
        self.assertEqual([c["start"] for c in report["clips"]], [10.1])

    def test_fractional_timeline_ends_at_reported_duration(self):
        self.write([{"start": 0, "end": 0.1}, {"start": 1, "end": 1.2},
                    {"start": 2, "end": 2.7}])
        report = build_report(self.source)
        self.assertEqual(report["clips"][-1]["edited_end"],
                         report["statistics"]["retained_duration"])

    def test_large_overlapping_labels_have_a_finite_average(self):
        self.source.write_text(json.dumps({
            "recording_duration": 1e308,
            "rallies": [{"start": 0, "end": 1e308}] * 2,
        }))
        report = build_report(self.source)
        self.assertEqual(report["statistics"]["average_rally_duration"], 1e308)
        self.assertEqual(report["statistics"]["clip_count"], 1)

    def test_no_selected_rallies(self):
        for labels in ([], [{"start": 1, "end": 2}]):
            self.write(labels)
            report = build_report(self.source, min_duration=3)
            self.assertEqual(report["clips"], [])
            self.assertEqual(report["statistics"]["average_rally_duration"], 0)
            self.assertEqual(report["statistics"]["reduction_percent"], 100)

    def test_invalid_documents(self):
        for data in ([], {}, {"recording_duration": 60, "rallies": {}},
                     {"recording_duration": False, "rallies": []}):
            self.source.write_text(json.dumps(data))
            with self.subTest(data=data), self.assertRaises(ValueError):
                build_report(self.source)

    def test_bad_label_is_reported_even_if_too_short(self):
        for item in (None, {"start": 1}, {"start": "1", "end": 2},
                     {"start": 60, "end": 61}, {"start": 4, "end": 3}):
            self.write([{"start": 1, "end": 3}, item])
            with self.subTest(item=item), self.assertRaisesRegex(ValueError, r"rallies\[1\]"):
                build_report(self.source, min_duration=10)

    def test_invalid_threshold(self):
        self.write([])
        for threshold in (-1, float("nan"), float("inf")):
            with self.assertRaisesRegex(ValueError, "min_duration"):
                build_report(self.source, min_duration=threshold)

    def test_malformed_json_does_not_create_output(self):
        self.source.write_text("{")
        result = self.run_cli(self.source, "-o", self.output)
        self.assertEqual(result.returncode, 2)
        self.assertNotIn("Traceback", result.stderr)
        self.assertFalse(self.output.exists())

    def test_refuses_to_overwrite_input(self):
        self.write([])
        before = self.source.read_bytes()
        result = self.run_cli(self.source, "-o", self.source)
        self.assertEqual(result.returncode, 2)
        self.assertEqual(self.source.read_bytes(), before)
