"""Tiny CLI: python -m us_rn_labor_market CA  |  python -m us_rn_labor_market --top 10"""
import argparse
import json

from . import dataset, get_state, rank_states


def main() -> None:
    parser = argparse.ArgumentParser(prog="us-rn-labor-market", description="US RN wages and outlook (BLS OEWS May 2025).")
    parser.add_argument("state", nargs="?", help="state code, FIPS or name, e.g. CA")
    parser.add_argument("--top", type=int, help="list the N states with the highest RN median annual wage")
    parser.add_argument("--meta", action="store_true", help="print dataset metadata and citation")
    args = parser.parse_args()
    if args.meta:
        print(json.dumps(dataset(), indent=2))
    elif args.top:
        for row in rank_states("annual_median", limit=args.top):
            print(f"{row['rank']:>2}. {row['name']:<24} ${row['value']:,}")
    elif args.state:
        print(json.dumps(get_state(args.state), indent=2))
    else:
        parser.print_help()


if __name__ == "__main__":
    main()
