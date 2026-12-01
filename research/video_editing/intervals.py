# Copyright (c) 2026 Rally. All rights reserved.
# AI contribution: 50% or more AI-generated
"""Pure timestamp preparation for the offline video-editing prototype."""

from dataclasses import dataclass
from math import fsum, isfinite


def _finite_number(value: float, name: str) -> None:
    if isinstance(value, bool) or not isinstance(value, (int, float)):
        raise ValueError(f"{name} must be a finite number of seconds")
    try:
        finite = isfinite(value)
    except OverflowError:
        finite = False
    if not finite:
        raise ValueError(f"{name} must be a finite number of seconds")


@dataclass(frozen=True)
class RallyInterval:
    """A half-open [start, end) interval in original-recording seconds."""

    start: float
    end: float

    def __post_init__(self) -> None:
        _finite_number(self.start, "start")
        _finite_number(self.end, "end")
        if self.start < 0 or self.end <= self.start:
            raise ValueError("interval must satisfy 0 <= start < end")


def _merge(intervals: list[RallyInterval]) -> list[RallyInterval]:
    merged: list[RallyInterval] = []
    for interval in sorted(intervals, key=lambda item: item.start):
        if merged and interval.start <= merged[-1].end:
            previous = merged[-1]
            merged[-1] = RallyInterval(previous.start, max(previous.end, interval.end))
        else:
            merged.append(interval)
    return merged


def prepare_intervals(
    intervals: list[RallyInterval],
    *,
    recording_duration: float,
    padding_before: float = 0,
    padding_after: float = 0,
) -> list[RallyInterval]:
    """Validate bounds, pad, clamp, sort and merge without changing the input.

    Raw intervals outside the recording are rejected; only padding is clamped.
    Overlapping or exactly touching intervals become one retained interval.
    Invalid numeric values raise ValueError, including for an empty input.
    """
    _finite_number(recording_duration, "recording_duration")
    if recording_duration <= 0:
        raise ValueError("recording_duration must be greater than zero")
    for name, padding in (("padding_before", padding_before), ("padding_after", padding_after)):
        _finite_number(padding, name)
        if padding < 0:
            raise ValueError(f"{name} must be nonnegative")

    padded = []
    for interval in intervals:
        if interval.end > recording_duration:
            raise ValueError(f"interval end {interval.end} exceeds recording_duration {recording_duration}")
        padded.append(RallyInterval(
            max(0, interval.start - padding_before),
            min(recording_duration, interval.end + padding_after),
        ))
    return _merge(padded)


def retained_duration(intervals: list[RallyInterval]) -> float:
    """Return union duration in seconds, counting overlapping time only once.

    Accepts unsorted intervals. Call prepare_intervals first to include padding
    and check recording boundaries. Empty input returns 0.0.
    """
    return fsum(interval.end - interval.start for interval in _merge(intervals))
