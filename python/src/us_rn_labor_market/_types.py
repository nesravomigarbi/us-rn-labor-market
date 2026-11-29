"""Typed record shapes returned by the library (plain dicts at runtime)."""
from __future__ import annotations

from typing import Dict, List, Literal, Optional, TypedDict

Metric = Literal[
    "annual_median", "annual_mean", "annual_p10", "annual_p25", "annual_p75", "annual_p90",
    "hourly_median", "hourly_mean", "employment", "jobs_per_1000", "location_quotient",
    "rn_to_all_occupations_median_ratio", "projected_change_pct", "avg_annual_openings",
    "openings_per_100",
]


class WageDistribution(TypedDict):
    mean: Optional[float]
    p10: Optional[float]
    p25: Optional[float]
    median: Optional[float]
    p75: Optional[float]
    p90: Optional[float]


class Wages(TypedDict):
    hourly: WageDistribution
    annual: WageDistribution
    mean_rse_pct: Optional[float]


class StateProjection(TypedDict):
    employment_2024: Optional[int]
    employment_2034: Optional[int]
    employment_change: Optional[int]
    employment_change_pct: Optional[float]
    avg_annual_openings: Optional[int]
    annual_openings_per_100_employed: Optional[float]


class AllOccupationsMedian(TypedDict):
    annual: Optional[float]
    hourly: Optional[float]


class StateRecord(TypedDict):
    code: str
    fips: str
    name: str
    type: str
    employment: Optional[int]
    employment_rse_pct: Optional[float]
    jobs_per_1000: Optional[float]
    location_quotient: Optional[float]
    wages: Wages
    all_occupations_median: AllOccupationsMedian
    rn_to_all_occupations_median_ratio: Optional[float]
    projections_2024_2034: Optional[StateProjection]
    flags: List[str]


class MetroRecord(TypedDict):
    code: str
    name: str
    type: str
    primary_state: str
    states: List[str]
    employment: Optional[int]
    employment_rse_pct: Optional[float]
    jobs_per_1000: Optional[float]
    location_quotient: Optional[float]
    wages: Wages
    flags: List[str]


class ProjectionRecord(TypedDict):
    state_code: str
    state_fips: str
    state_name: str
    occupation_code: str
    occupation_title: str
    base_year: int
    projected_year: int
    employment_base: Optional[int]
    employment_projected: Optional[int]
    employment_change: Optional[int]
    employment_change_pct: Optional[float]
    avg_annual_openings: Optional[int]
    annual_openings_per_100_employed: Optional[float]
    state_lmi_url: Optional[str]


class RankedRow(TypedDict):
    rank: int
    code: str
    name: str
    value: float
    metric: str


class CompareRow(TypedDict):
    code: str
    name: str
    values: Dict[str, Optional[float]]
    annual_median_vs_us_pct: Optional[float]


class CompareResult(TypedDict):
    metrics: List[str]
    rows: List[CompareRow]
    highest: Dict[str, Optional[str]]


class WagePosition(TypedDict):
    area_code: str
    area_name: str
    basis: str
    amount: float
    median: float
    vs_median_pct: float
    percentile_estimate: Optional[float]
    band: str
    method: str
