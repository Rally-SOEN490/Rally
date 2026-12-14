# Copyright (c) 2026 Rally. All rights reserved.
# AI contribution: 50% or more AI-generated
"""Synthetic timestamp cases for RALLY-294; no media files are required."""

import unittest
from dataclasses import FrozenInstanceError

from research.video_editing.intervals import RallyInterval, prepare_intervals, retained_duration


class IntervalTests(unittest.TestCase):
    def test_invalid_intervals(self):
        for start, end in [(-1, 2), (2, 2), (3, 2)]:
            with self.subTest(start=start, end=end), self.assertRaisesRegex(ValueError, "0 <= start < end"):
                RallyInterval(start, end)

    def test_nonfinite_and_nonnumeric_endpoints(self):
        for value in [float("nan"), float("inf"), -float("inf"), True, "2", None, 10**400]:
            for start, end in [(value, 10), (0, value)]:
                with self.subTest(start=start, end=end), self.assertRaisesRegex(ValueError, "finite number"):
                    RallyInterval(start, end)

    def test_invalid_settings_even_with_no_intervals(self):
        for name in ["recording_duration", "padding_before", "padding_after"]:
            values = [float("nan"), float("inf"), -float("inf"), True, "2", None, -1]
            if name == "recording_duration":
                values.append(0)
            for value in values:
                settings = {"recording_duration": 60, name: value}
                with self.subTest(name=name, value=value), self.assertRaisesRegex(ValueError, name):
                    prepare_intervals([], **settings)

    def test_raw_out_of_bounds_is_rejected(self):
        with self.assertRaisesRegex(ValueError, "exceeds recording_duration"):
            prepare_intervals([RallyInterval(10, 61)], recording_duration=60, padding_before=20)

    def test_empty_input(self):
        self.assertEqual(prepare_intervals([], recording_duration=60), [])
        self.assertEqual(retained_duration([]), 0.0)

    def test_exact_recording_boundaries(self):
        self.assertEqual(prepare_intervals([RallyInterval(0, 60)], recording_duration=60), [RallyInterval(0, 60)])

    def test_padding_clamps_at_both_boundaries(self):
        actual = prepare_intervals([RallyInterval(1, 4), RallyInterval(56, 59)], recording_duration=60, padding_before=2, padding_after=3)
        self.assertEqual(actual, [RallyInterval(0, 7), RallyInterval(54, 60)])

    def test_large_padding_covers_recording(self):
        self.assertEqual(prepare_intervals([RallyInterval(10, 20)], recording_duration=60, padding_before=100, padding_after=100), [RallyInterval(0, 60)])

    def test_sort_merge_nested_duplicate_touching_and_overlapping(self):
        intervals = [RallyInterval(30, 40), RallyInterval(4, 8), RallyInterval(1, 5), RallyInterval(8, 10), RallyInterval(2, 3), RallyInterval(1, 5)]
        self.assertEqual(prepare_intervals(intervals, recording_duration=60), [RallyInterval(1, 10), RallyInterval(30, 40)])

    def test_padding_can_bridge_a_gap(self):
        result = prepare_intervals([RallyInterval(10, 20), RallyInterval(22, 30)], recording_duration=60, padding_before=2, padding_after=2)
        self.assertEqual(result, [RallyInterval(8, 32)])
        self.assertEqual(retained_duration(result), 24)

    def test_fractional_seconds_preserve_positive_gaps(self):
        intervals = [RallyInterval(0.25, 1.5), RallyInterval(1.5001, 2.75)]
        self.assertEqual(prepare_intervals(intervals, recording_duration=3), intervals)
        self.assertAlmostEqual(retained_duration(intervals), 2.4999)

    def test_retained_duration_does_not_double_count(self):
        intervals = [RallyInterval(8, 12), RallyInterval(2, 5), RallyInterval(1, 10), RallyInterval(20, 22)]
        self.assertEqual(retained_duration(intervals), 13)

    def test_inputs_are_unchanged_and_intervals_are_immutable(self):
        intervals = [RallyInterval(20, 30), RallyInterval(1, 5)]
        original = intervals.copy()
        prepare_intervals(intervals, recording_duration=60, padding_before=2, padding_after=3)
        retained_duration(intervals)
        self.assertEqual(intervals, original)
        with self.assertRaises(FrozenInstanceError):
            intervals[0].start = 0


if __name__ == "__main__":
    unittest.main()
