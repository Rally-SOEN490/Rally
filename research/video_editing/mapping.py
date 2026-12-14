# Copyright (c) 2026 Rally. All rights reserved.
# AI contribution: 50% or more AI-generated
"""Map prepared, chronological clips to a gapless timeline."""

from .intervals import RallyInterval


def map_clips(clips: list[RallyInterval], retained_duration: float) -> list[dict]:
    """Within each half-open clip, edited time = edited_start + (t - start)."""
    result = []
    cursor = 0
    for clip in clips:
        end = cursor + (clip.end - clip.start)
        result.append({
            "start": clip.start, "end": clip.end,
            "edited_start": cursor, "edited_end": end,
        })
        cursor = end
    # Use the same accurately summed endpoint as the duration report.
    if result:
        result[-1]["edited_end"] = retained_duration
    return result
