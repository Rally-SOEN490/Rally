# Copyright (c) 2026 Rally. All rights reserved.
# AI contribution: 50% or more AI-generated
"""Read editable original timestamps and build a JSON report in seconds."""

import json
from dataclasses import asdict
from decimal import Decimal
from pathlib import Path

from .intervals import RallyInterval, _finite_number, prepare_intervals
from .mapping import map_clips
from .statistics import summarize


def load_timestamps(path: Path) -> tuple[float, list[RallyInterval]]:
    """Ignore derived fields so edited reports can be processed again."""
    data = json.loads(path.read_text(encoding="utf-8"))
    if not isinstance(data, dict) or "recording_duration" not in data:
        raise ValueError("expected an object with recording_duration and rallies")
    duration = data["recording_duration"]
    _finite_number(duration, "recording_duration")
    if duration <= 0:
        raise ValueError("recording_duration must be positive")
    if not isinstance(data.get("rallies"), list):
        raise ValueError("rallies must be an array")

    rallies = []
    for index, item in enumerate(data["rallies"]):
        if not isinstance(item, dict) or not {"start", "end"} <= item.keys():
            raise ValueError(f"rallies[{index}] requires start and end")
        try:
            rally = RallyInterval(item["start"], item["end"])
            if rally.end > duration:
                raise ValueError("end exceeds recording_duration")
        except ValueError as error:
            raise ValueError(f"rallies[{index}]: {error}") from error
        rallies.append(rally)
    return duration, rallies


def build_report(path: Path, *, padding_before=0, padding_after=0, min_duration=0):
    """Filter by raw length before padding. Preserve all original labels."""
    duration, rallies = load_timestamps(path)
    _finite_number(min_duration, "min_duration")
    if min_duration < 0:
        raise ValueError("min_duration must be nonnegative")
    # Compare the decimal seconds as entered. Binary subtraction can make
    # a rally exactly at the inclusive threshold look slightly too short.
    minimum = Decimal(str(min_duration))
    kept = [
        r for r in rallies
        if Decimal(str(r.end)) - Decimal(str(r.start)) >= minimum
    ]
    clips = prepare_intervals(
        kept, recording_duration=duration,
        padding_before=padding_before, padding_after=padding_after,
    )
    statistics = summarize(duration, kept, clips)
    return {
        "recording_duration": duration,
        "rallies": [asdict(r) for r in rallies],
        "settings": {
            "padding_before": padding_before,
            "padding_after": padding_after,
            "min_duration": min_duration,
        },
        "clips": map_clips(clips, statistics["retained_duration"]),
        "statistics": statistics,
    }
