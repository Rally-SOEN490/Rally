# Copyright (c) 2026 Rally. All rights reserved.
# AI contribution: 50% or more AI-generated
"""Summarize selected raw rally labels and prepared export clips."""

from statistics import mean

from .intervals import RallyInterval, retained_duration


def summarize(duration: float, rallies: list[RallyInterval], clips: list[RallyInterval]):
    """Average raw lengths before padding. Count shared clip time only once."""
    retained = retained_duration(clips)
    removed = duration - retained
    return {
        "rally_count": len(rallies),
        "clip_count": len(clips),
        "average_rally_duration": (
            mean(r.end - r.start for r in rallies) if rallies else 0
        ),
        "retained_duration": retained,
        "removed_duration": removed,
        "reduction_percent": removed / duration * 100,
    }
