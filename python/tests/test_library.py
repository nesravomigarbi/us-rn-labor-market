import pytest

import us_rn_labor_market as rn


def test_metadata():
    meta = rn.dataset()
    assert meta["doi"] == "10.5281/zenodo.24524984"
    assert meta["license"] == "CC-BY-4.0"
    assert meta["counts"] == {"states": 55, "metros": 525, "projections": 303, "industries": 98, "occupations": 6}
    assert rn.__version__ == "1.0.0"


def test_list_states():
    assert len(rn.list_states()) == 54
    assert len(rn.list_states(include_territories=False)) == 51
    assert len(rn.list_states(include_national=True)) == 55


@pytest.mark.parametrize("value", ["CA", "ca", "California", " california ", "06", 6])
def test_get_state_inputs(value):
    assert rn.get_state(value)["code"] == "CA"


def test_get_state_values():
    assert rn.get_state("CA")["wages"]["annual"]["median"] == 140270
    assert rn.get_state("District of Columbia")["code"] == "DC"
    assert rn.get_state("U.S.")["code"] == "US"
    assert rn.national()["employment"] == 3379720
    assert rn.get_state("CA")["projections_2024_2034"]["employment_change_pct"] == 13.5


def test_get_state_errors():
    with pytest.raises(rn.NotFoundError, match="unknown state"):
        rn.get_state("Atlantis")
    with pytest.raises(ValueError, match="state is required"):
        rn.get_state("")


def test_copies():
    ca = rn.get_state("CA")
    ca["wages"]["annual"]["median"] = 1
    assert rn.get_state("CA")["wages"]["annual"]["median"] == 140270


def test_metros():
    assert len(rn.list_metros()) == 525
    assert len(rn.list_metros(type="metropolitan")) == 388
    assert len(rn.list_metros(type="nonmetropolitan")) == 137
    sj = rn.get_metro("41940")
    assert sj["name"] == "San Jose-Sunnyvale-Santa Clara, CA"
    assert sj["wages"]["annual"]["median"] == 216740
    assert "47900" in [m["code"] for m in rn.list_metros(state="WV")]
    assert len(rn.search_metros("a", limit=3)) == 3
    with pytest.raises(rn.NotFoundError):
        rn.get_metro("00000")
    with pytest.raises(ValueError):
        rn.list_metros(type="rural")


def test_projections():
    assert len(rn.projections()) == 303
    us = rn.projections(state="US", occupation="RN")
    assert len(us) == 1 and us[0]["employment_base"] == 3391000
    assert len(rn.projections(occupation="29-1141")) == 55
    assert len(rn.projections(occupation="nurse practitioners")) == 54
    with pytest.raises(rn.NotFoundError):
        rn.projections(occupation="doctor")


def test_occupations_industries():
    assert len(rn.occupations()) == 6
    assert rn.get_occupation("CRNA")["code"] == "29-1151"
    assert rn.get_occupation("RN")["projections_2025_2035"]["change_pct"] == 5.6
    assert len(rn.industries()) == 98
    assert len(rn.industries(level="sector")) == 16
    assert len(rn.industries(level="4-digit")) == 82


def test_rank_states():
    top = rn.rank_states("annual_median", limit=3)
    assert [r["code"] for r in top] == ["CA", "HI", "OR"]
    assert len(rn.rank_states()) == 51
    with pytest.raises(ValueError):
        rn.rank_states("happiness")
    with pytest.raises(ValueError):
        rn.rank_states("employment", limit=0)


def test_rank_metros():
    assert rn.rank_metros("annual_median", limit=1)[0]["code"] == "41940"
    assert len(rn.rank_metros("employment", state="TX", limit=2)) == 2
    with pytest.raises(ValueError, match="only published for states"):
        rn.rank_metros("openings_per_100")


def test_compare():
    res = rn.compare(["CA", "TX", "New York"])
    assert [r["code"] for r in res["rows"]] == ["CA", "TX", "NY"]
    assert res["highest"]["annual_median"] == "CA"
    assert [r["annual_median_vs_us_pct"] for r in res["rows"]] == [43.8, -1.6, 12.2]
    with pytest.raises(ValueError):
        rn.compare(["CA"])


def test_wage_position():
    pos = rn.wage_position(97550, "US")
    assert pos["percentile_estimate"] == 50 and pos["band"] == "p25-p50"
    tx = rn.wage_position(95000, "TX")
    assert tx["percentile_estimate"] == 48.6 and tx["vs_median_pct"] == -1.0
    assert rn.wage_position(40, "CA")["basis"] == "hourly"
    assert rn.wage_position(40, "CA")["band"] == "below p10"
    assert rn.wage_position(300000, "41940")["band"] == "above p90"
    with pytest.raises(ValueError):
        rn.wage_position(-1)


def test_parity_with_js_fixture():
    # Same headline numbers the npm package asserts.
    assert rn.rank_states("annual_median", order="asc", limit=1)[0]["value"] < 97550
