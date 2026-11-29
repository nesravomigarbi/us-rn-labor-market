"""US registered nurse (RN) wages, employment and job outlook by state and metro.

Bundled data: BLS OEWS May 2025, BLS Employment Projections 2025-2035 and
Projections Central state projections 2024-2034. Dataset DOI
10.5281/zenodo.24524984 (CC BY 4.0). Code: MIT. Maintained by Roundly.
"""
from __future__ import annotations

import copy
import json
import math
import re
import unicodedata
from functools import lru_cache
from importlib import resources
from typing import Any, Callable, Dict, Iterable, List, Mapping, Optional, Union, cast

from ._types import (
    CompareResult,
    MetroRecord,
    Metric,
    ProjectionRecord,
    RankedRow,
    StateRecord,
    WagePosition,
)

__version__ = "1.0.1"

__all__ = [
    "__version__", "METRIC_NAMES", "NotFoundError", "dataset",
    "normalize_state", "normalize_occupation", "list_states", "get_state", "national",
    "list_metros", "search_metros", "get_metro", "projections", "occupations",
    "get_occupation", "industries", "rank_states", "rank_metros", "compare", "wage_position",
]


class NotFoundError(KeyError):
    """Raised when a state, metro area or occupation is not in the dataset."""

    def __str__(self) -> str:  # KeyError quotes its message by default
        return str(self.args[0]) if self.args else ""




def _load(name: str) -> Any:
    text = resources.files(__name__).joinpath("data", f"{name}.json").read_text(encoding="utf-8")
    return json.loads(text)


@lru_cache(maxsize=None)
def _data(name: str) -> Any:
    return _load(name)


def _fold(value: Any) -> str:
    text = unicodedata.normalize("NFD", str(value).strip().lower())
    text = "".join(ch for ch in text if not unicodedata.combining(ch))
    return re.sub(r"\s+", " ", text)


def _dig(record: Dict[str, Any], *path: str) -> Optional[float]:
    cur: Any = record
    for key in path:
        if not isinstance(cur, dict):
            return None
        cur = cur.get(key)
    return cast(Optional[float], cur)


_METRICS: Dict[str, Callable[[Dict[str, Any]], Optional[float]]] = {
    "annual_median": lambda r: _dig(r, "wages", "annual", "median"),
    "annual_mean": lambda r: _dig(r, "wages", "annual", "mean"),
    "annual_p10": lambda r: _dig(r, "wages", "annual", "p10"),
    "annual_p25": lambda r: _dig(r, "wages", "annual", "p25"),
    "annual_p75": lambda r: _dig(r, "wages", "annual", "p75"),
    "annual_p90": lambda r: _dig(r, "wages", "annual", "p90"),
    "hourly_median": lambda r: _dig(r, "wages", "hourly", "median"),
    "hourly_mean": lambda r: _dig(r, "wages", "hourly", "mean"),
    "employment": lambda r: r.get("employment"),
    "jobs_per_1000": lambda r: r.get("jobs_per_1000"),
    "location_quotient": lambda r: r.get("location_quotient"),
    "rn_to_all_occupations_median_ratio": lambda r: r.get("rn_to_all_occupations_median_ratio"),
    "projected_change_pct": lambda r: _dig(r, "projections_2024_2034", "employment_change_pct"),
    "avg_annual_openings": lambda r: _dig(r, "projections_2024_2034", "avg_annual_openings"),
    "openings_per_100": lambda r: _dig(r, "projections_2024_2034", "annual_openings_per_100_employed"),
}
_STATE_ONLY = {"rn_to_all_occupations_median_ratio", "projected_change_pct", "avg_annual_openings", "openings_per_100"}
METRIC_NAMES = tuple(_METRICS)

_NATIONAL = {"us", "usa", "u.s.", "u.s.a.", "united states", "national", "00", "0", "99"}


@lru_cache(maxsize=None)
def _indexes() -> Dict[str, Any]:
    states = _data("states")
    metros = _data("metros")
    occs = _data("occupations")
    state_key: Dict[str, str] = {}
    for s in states:
        state_key[_fold(s["code"])] = s["code"]
        state_key[_fold(s["name"])] = s["code"]
        state_key[s["fips"]] = s["code"]
        state_key[str(int(s["fips"]))] = s["code"]
    occ_key: Dict[str, str] = {}
    for o in occs:
        occ_key[_fold(o["code"])] = o["code"]
        occ_key[_fold(o["title"])] = o["code"]
        occ_key[_fold(o["code"].replace("-", ""))] = o["code"]
        for alias in o["aliases"]:
            occ_key[_fold(alias)] = o["code"]
    return {
        "state_by_code": {s["code"]: s for s in states},
        "state_key": state_key,
        "metro_by_code": {m["code"]: m for m in metros},
        "metro_by_name": {_fold(m["name"]): m for m in metros},
        "occ_key": occ_key,
    }


def _blank(value: Any) -> bool:
    return value is None or str(value).strip() == ""


def _check_metric(metric: str) -> Callable[[Dict[str, Any]], Optional[float]]:
    if metric not in _METRICS:
        raise ValueError(f"unknown metric: {metric} (use one of {', '.join(METRIC_NAMES)})")
    return _METRICS[metric]


def _check_limit(limit: Optional[int]) -> Optional[int]:
    if limit is None:
        return None
    if isinstance(limit, bool) or not isinstance(limit, int) or limit < 1:
        raise ValueError("limit must be a positive integer")
    return limit


def _rank(rows: Iterable[Mapping[str, Any]], getter: Callable[[Any], Optional[float]], metric: str, order: str, limit: Optional[int]) -> List[RankedRow]:
    if order not in ("asc", "desc"):
        raise ValueError("order must be 'asc' or 'desc'")
    scored: List[Any] = []
    for r in rows:
        v = getter(r)
        if v is not None:
            scored.append((r, float(v) if isinstance(v, float) else v))
    scored.sort(key=lambda item: item[1], reverse=(order == "desc"))
    out: List[RankedRow] = []
    rank = 0
    prev = None
    for i, (r, v) in enumerate(scored):
        if i == 0 or v != prev:
            rank = i + 1
        prev = v
        out.append({"rank": rank, "code": r["code"], "name": r["name"], "value": v, "metric": metric})
    return out[:limit] if limit else out


def dataset() -> Dict[str, Any]:
    """Dataset metadata: version, DOI, license, sources, counts."""
    return copy.deepcopy(_data("meta"))


def normalize_state(value: Union[str, int]) -> str:
    """Return the postal code for a state given its code, FIPS code or name."""
    if _blank(value):
        raise ValueError("state is required (postal code, FIPS code or name)")
    key = _fold(value)
    if key in _NATIONAL:
        return "US"
    idx: Dict[str, str] = _indexes()["state_key"]
    code = idx.get(key) or idx.get(key.replace(".", ""))
    if code is None:
        raise NotFoundError(f"unknown state: {value} (use a postal code like CA, a FIPS code like 06, or a name)")
    return code


def normalize_occupation(value: str) -> str:
    """Return the SOC code for an occupation code, title or alias (RN, NP, CRNA, CNM, LPN, CNA)."""
    if _blank(value):
        raise ValueError("occupation is required (SOC code like 29-1141 or RN, NP, CRNA, CNM, LPN, CNA)")
    occ_idx: Dict[str, str] = _indexes()["occ_key"]
    code = occ_idx.get(_fold(value))
    if code is None:
        raise NotFoundError(f"unknown occupation: {value} (use a SOC code like 29-1141 or RN, NP, CRNA, CNM, LPN, CNA)")
    return code


def list_states(include_territories: bool = True, include_national: bool = False) -> List[StateRecord]:
    """RN wage, employment and projection records for every state."""
    out = []
    for s in _data("states"):
        if s["type"] == "national" and not include_national:
            continue
        if s["type"] == "territory" and not include_territories:
            continue
        out.append(copy.deepcopy(s))
    return out


def get_state(value: Union[str, int]) -> StateRecord:
    """One state by postal code (``"CA"``), FIPS (``"06"``/``6``) or name."""
    return cast(StateRecord, copy.deepcopy(_indexes()["state_by_code"][normalize_state(value)]))


def national() -> StateRecord:
    """The U.S. national row."""
    return cast(StateRecord, copy.deepcopy(_indexes()["state_by_code"]["US"]))


def list_metros(state: Optional[Union[str, int]] = None, type: Optional[str] = None, query: Optional[str] = None) -> List[MetroRecord]:
    """Metro and nonmetro areas, optionally filtered by state, type or name substring."""
    rows = _data("metros")
    if not _blank(state):
        code = normalize_state(state)  # type: ignore[arg-type]
        if code != "US":
            rows = [m for m in rows if code in m["states"]]
    if not _blank(type):
        if type not in ("metropolitan", "nonmetropolitan"):
            raise ValueError("type must be 'metropolitan' or 'nonmetropolitan'")
        rows = [m for m in rows if m["type"] == type]
    if not _blank(query):
        q = _fold(query)
        rows = [m for m in rows if q in _fold(m["name"])]
    return copy.deepcopy(rows)


def search_metros(query: str, state: Optional[Union[str, int]] = None, type: Optional[str] = None, limit: Optional[int] = None) -> List[MetroRecord]:
    """Case-insensitive search over metro area names."""
    if _blank(query):
        raise ValueError("query is required")
    limit = _check_limit(limit)
    rows = list_metros(state=state, type=type, query=query)
    return rows[:limit] if limit else rows


def get_metro(value: str) -> MetroRecord:
    """One area by OEWS area code (``"41940"``) or exact name."""
    if _blank(value):
        raise ValueError("metro is required (OEWS area code like 41940 or exact area name)")
    idx = _indexes()
    m = idx["metro_by_code"].get(str(value).strip()) or idx["metro_by_name"].get(_fold(value))
    if m is None:
        raise NotFoundError(f"unknown metro area: {value}")
    return cast(MetroRecord, copy.deepcopy(m))


def projections(state: Optional[Union[str, int]] = None, occupation: Optional[str] = None) -> List[ProjectionRecord]:
    """2024-2034 state projections for six nursing occupations."""
    rows = _data("projections")
    if not _blank(state):
        code = normalize_state(state)  # type: ignore[arg-type]
        rows = [p for p in rows if p["state_code"] == code]
    if not _blank(occupation):
        occ = normalize_occupation(occupation)  # type: ignore[arg-type]
        rows = [p for p in rows if p["occupation_code"] == occ]
    return copy.deepcopy(rows)


def occupations() -> List[Dict[str, Any]]:
    """National OEWS May 2025 wages and BLS 2025-2035 outlook for six nursing occupations."""
    return copy.deepcopy(_data("occupations"))


def get_occupation(value: str) -> Dict[str, Any]:
    code = normalize_occupation(value)
    return copy.deepcopy(next(o for o in _data("occupations") if o["code"] == code))


def industries(level: Optional[str] = None) -> List[Dict[str, Any]]:
    """RN employment and wages by industry; ``level`` is ``"sector"`` or ``"4-digit"``."""
    if not _blank(level) and level not in ("sector", "4-digit"):
        raise ValueError("level must be 'sector' or '4-digit'")
    return copy.deepcopy([i for i in _data("industries") if not level or i["level"] == level])


def rank_states(metric: Metric = "annual_median", order: str = "desc", limit: Optional[int] = None, include_territories: bool = False) -> List[RankedRow]:
    """Rank states (and optionally territories) by a metric."""
    getter = _check_metric(metric)
    limit = _check_limit(limit)
    rows = [s for s in _data("states") if s["type"] == "state" or (include_territories and s["type"] == "territory")]
    return _rank(rows, getter, metric, order, limit)


def rank_metros(metric: Metric = "annual_median", order: str = "desc", limit: Optional[int] = None, state: Optional[Union[str, int]] = None, type: Optional[str] = None) -> List[RankedRow]:
    """Rank metro / nonmetro areas by a wage or employment metric."""
    getter = _check_metric(metric)
    if metric in _STATE_ONLY:
        raise ValueError(f"metric {metric} is only published for states")
    limit = _check_limit(limit)
    return _rank(list_metros(state=state, type=type), getter, metric, order, limit)


_DEFAULT_COMPARE = ["annual_median", "hourly_median", "employment", "jobs_per_1000", "projected_change_pct", "openings_per_100"]


def compare(states: List[Union[str, int]], metrics: Optional[List[str]] = None) -> CompareResult:
    """Side-by-side values for two or more states, with the gap to the U.S. median."""
    if not isinstance(states, (list, tuple)) or len(states) < 2:
        raise ValueError("compare needs a list of at least two states")
    metrics = list(metrics or _DEFAULT_COMPARE)
    getters = [(m, _check_metric(m)) for m in metrics]
    idx = _indexes()["state_by_code"]
    us_median = cast(float, _METRICS["annual_median"](idx["US"]))
    rows = []
    for value in states:
        s = idx[normalize_state(value)]
        med = _METRICS["annual_median"](s)
        rows.append({
            "code": s["code"],
            "name": s["name"],
            "values": {m: g(s) for m, g in getters},
            "annual_median_vs_us_pct": None if med is None else _round1((med - us_median) / us_median * 100),
        })
    highest: Dict[str, Optional[str]] = {}
    for m in metrics:
        with_value = [r for r in rows if r["values"][m] is not None]
        highest[m] = max(with_value, key=lambda r: r["values"][m])["code"] if with_value else None
    return {"metrics": metrics, "rows": rows, "highest": highest}  # type: ignore[typeddict-item]


def _round1(x: float) -> float:
    # Match JavaScript Math.round(x * 10) / 10 (round half up), not banker's rounding.
    return math.floor(x * 10 + 0.5) / 10


def wage_position(amount: float, area: Union[str, int] = "US", basis: Optional[str] = None) -> WagePosition:
    """Estimate where a salary (or hourly rate) falls in an area's wage distribution.

    Uses linear interpolation between published OEWS percentiles. ``area`` is a
    state (code, FIPS, name), ``"US"``, or a metro area code / exact name.
    """
    if isinstance(amount, bool) or not isinstance(amount, (int, float)) or amount <= 0:
        raise ValueError("amount must be a positive number")
    basis = basis or ("hourly" if amount < 1000 else "annual")
    if basis not in ("annual", "hourly"):
        raise ValueError("basis must be 'annual' or 'hourly'")
    idx = _indexes()
    text = str(area).strip()
    record = idx["metro_by_code"].get(text) if re.fullmatch(r"\d{5,7}", text) else None
    if record is None:
        try:
            record = idx["state_by_code"][normalize_state(area)]
        except NotFoundError:
            record = idx["metro_by_name"].get(_fold(area))
            if record is None:
                raise
    w = record["wages"][basis]
    if w.get("median") is None:
        raise ValueError(f"no {basis} wage distribution published for {record['name']}")
    points = [(p, w[k]) for p, k in ((10, "p10"), (25, "p25"), (50, "median"), (75, "p75"), (90, "p90")) if w[k] is not None]
    percentile: Optional[float] = None
    if amount < points[0][1]:
        band = f"below p{points[0][0]}"
    elif amount > points[-1][1]:
        band = f"above p{points[-1][0]}"
    else:
        band = ""
        for (p0, v0), (p1, v1) in zip(points, points[1:]):
            if v0 <= amount <= v1:
                percentile = float(p0) if v1 == v0 else _round1(p0 + (amount - v0) / (v1 - v0) * (p1 - p0))
                band = f"p{p0}-p{p1}"
                break
    return {
        "area_code": record["code"],
        "area_name": record["name"],
        "basis": basis,
        "amount": amount,
        "median": w["median"],
        "vs_median_pct": _round1((amount - w["median"]) / w["median"] * 100),
        "percentile_estimate": percentile,
        "band": band,
        "method": "linear interpolation between published OEWS percentiles (p10, p25, median, p75, p90)",
    }
