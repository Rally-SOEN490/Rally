# Copyright (c) 2026 Rally. All rights reserved.
# AI contribution: 50% or more AI-generated
"""Run with python3 -m research.video_editing.process INPUT.json [options]."""

import argparse
import json
from pathlib import Path

from .timestamps import build_report


def main(argv=None):
    parser = argparse.ArgumentParser(
        description="Prepare rally timestamps in seconds. No video is required.",
        epilog="Edit rallies in the report and rerun with the desired flags. "
               "Settings default to zero on each run.",
    )
    parser.add_argument("input", type=Path, help="JSON with recording_duration and rallies")
    parser.add_argument("-o", "--output", type=Path, help="new JSON file (default: stdout)")
    parser.add_argument("--padding-before", type=float, default=0)
    parser.add_argument("--padding-after", type=float, default=0)
    parser.add_argument("--min-duration", type=float, default=0,
                        help="minimum raw rally length, inclusive")
    args = parser.parse_args(argv)
    try:
        report = build_report(
            args.input, padding_before=args.padding_before,
            padding_after=args.padding_after, min_duration=args.min_duration,
        )
        result = json.dumps(report, indent=2, allow_nan=False)
        if args.output:
            with args.output.open("x", encoding="utf-8") as output:
                print(result, file=output)
        else:
            print(result)
    except (OSError, ValueError) as error:
        parser.error(str(error))


if __name__ == "__main__":
    main()
