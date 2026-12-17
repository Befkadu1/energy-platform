"""
Generates FICTIONAL demonstration data for the prototype's mock-data layer.

No real company, plant, workbook or measurement is used. Every value comes
from the illustrative plant parameters below and a fixed random seed, so the
output is reproducible. The data describes a hypothetical cement plant. It is
not measured data and must never be presented as such (ADR-0006, AD-19).

Usage (from the repository root):

    python3 -I tools/generate_demo_data.py > src/app/mock-data/demo-plant-daily.data.ts

Only the Python standard library is used.
"""
import datetime
import math
import random
import sys

SEED = 20170701
START = datetime.date(2017, 7, 1)
END = datetime.date(2018, 6, 30)

# Illustrative plant parameters (hypothetical plant, not measured values).
KILN_RATE_T_PER_H = 118.0        # clinker per running hour
KILN_MEAN_RUN_H = 22.3           # average kiln running hours per day
KILN_STOP_PROBABILITY = 0.03     # days with a planned or unplanned kiln stop
FEED_TO_CLINKER = 1.55           # kiln feed per tonne of clinker
COAL_TO_CLINKER = 0.125          # kiln coal per tonne of clinker
COAL_CV_KCAL_PER_KG = 6000.0     # coal heating value used for the thermal intensity
CEMENT_PER_CLINKER = 1.22        # cement output per tonne of clinker (with additives)
RAW_MILL_RATE_T_PER_H = 180.0
COAL_MILL_RATE_T_PER_H = 25.0
CRUSHER1_RATE_T_PER_H = 800.0
CRUSHER2_RATE_T_PER_H = 60.0
CEMENT_MILL_RATE_T_PER_H = 150.0
PACKER_RATE_T_PER_H = 60.0       # per packer; four packers run in parallel
CRUSHER1_PER_RAW_MEAL = 1.25     # quarry material per tonne of raw meal
CRUSHER2_SHARE_OF_CEMENT = 0.05  # gypsum and additives per tonne of cement
PACKED_SHARE_OF_CEMENT = 0.96
DISPATCH_SHARE_OF_CEMENT = 0.97
OPC_SHARE = 0.6                  # share of cement output that is OPC; the rest is PPC

# (field name, decimals). Names match the prototype's mock-data model.
FIELDS = [
    ('crusher1T', 0),
    ('crusher1Rh', 2),
    ('crusher2T', 0),
    ('crusher2Rh', 2),
    ('rawMealT', 0),
    ('rawMillRh', 2),
    ('coalGroundT', 0),
    ('coalMillRh', 2),
    ('kilnFeedT', 0),
    ('clinkerT', 0),
    ('kilnRh', 2),
    ('kilnCoalT', 1),
    ('kcalPerKgClinker', 1),
    ('cm1OpcT', 0),
    ('cm1PpcT', 0),
    ('cm1Rh', 2),
    ('cm2OpcT', 0),
    ('cm2PpcT', 0),
    ('cm2Rh', 2),
    ('packedT', 0),
    ('packingRh', 2),
    ('cementDispatchT', 0),
]


def noise(rng: random.Random, spread: float) -> float:
    """Multiplicative random variation around 1.0."""
    return 1.0 + rng.gauss(0.0, spread)


def clamp_hours(hours: float) -> float:
    return min(24.0, max(0.0, hours))


def generate_day(rng: random.Random, day_index: int) -> dict:
    seasonal = 1.0 + 0.03 * math.sin(2 * math.pi * day_index / 365)
    kiln_stopped = rng.random() < KILN_STOP_PROBABILITY

    kiln_run_h = 0.0 if kiln_stopped else clamp_hours(rng.gauss(KILN_MEAN_RUN_H, 0.8))
    clinker = KILN_RATE_T_PER_H * kiln_run_h * seasonal * noise(rng, 0.02)
    kiln_feed = clinker * FEED_TO_CLINKER * noise(rng, 0.01)
    raw_meal = kiln_feed * noise(rng, 0.01)
    raw_mill_h = clamp_hours(raw_meal / RAW_MILL_RATE_T_PER_H * noise(rng, 0.02))

    kiln_coal = clinker * COAL_TO_CLINKER * noise(rng, 0.02)
    coal_ground = kiln_coal * noise(rng, 0.01)
    coal_mill_h = clamp_hours(coal_ground / COAL_MILL_RATE_T_PER_H * noise(rng, 0.02))
    kcal_per_kg = kiln_coal * COAL_CV_KCAL_PER_KG / clinker if clinker > 0 else 0.0

    crusher1 = raw_meal * CRUSHER1_PER_RAW_MEAL * noise(rng, 0.02)
    crusher1_h = clamp_hours(crusher1 / CRUSHER1_RATE_T_PER_H * noise(rng, 0.03))

    cement = clinker * CEMENT_PER_CLINKER * noise(rng, 0.01)
    crusher2 = cement * CRUSHER2_SHARE_OF_CEMENT * noise(rng, 0.03)
    crusher2_h = clamp_hours(crusher2 / CRUSHER2_RATE_T_PER_H)

    mill_output = [cement * 0.5 * noise(rng, 0.02), cement * 0.5 * noise(rng, 0.02)]
    mill_hours = [clamp_hours(t / CEMENT_MILL_RATE_T_PER_H) for t in mill_output]
    opc = [t * OPC_SHARE * noise(rng, 0.01) for t in mill_output]
    ppc = [t - o for t, o in zip(mill_output, opc)]

    packed = cement * PACKED_SHARE_OF_CEMENT * noise(rng, 0.02)
    packing_summed_h = packed / PACKER_RATE_T_PER_H
    dispatch = cement * DISPATCH_SHARE_OF_CEMENT * noise(rng, 0.02)

    return {
        'crusher1T': crusher1,
        'crusher1Rh': crusher1_h,
        'crusher2T': crusher2,
        'crusher2Rh': crusher2_h,
        'rawMealT': raw_meal,
        'rawMillRh': raw_mill_h,
        'coalGroundT': coal_ground,
        'coalMillRh': coal_mill_h,
        'kilnFeedT': kiln_feed,
        'clinkerT': clinker,
        'kilnRh': kiln_run_h,
        'kilnCoalT': kiln_coal,
        'kcalPerKgClinker': kcal_per_kg,
        'cm1OpcT': opc[0],
        'cm1PpcT': ppc[0],
        'cm1Rh': mill_hours[0],
        'cm2OpcT': opc[1],
        'cm2PpcT': ppc[1],
        'cm2Rh': mill_hours[1],
        'packedT': packed,
        'packingRh': packing_summed_h,
        'cementDispatchT': dispatch,
    }


def format_value(value: float, decimals: int) -> str:
    if decimals == 0:
        return str(int(round(max(0.0, value))))
    return str(round(max(0.0, value), decimals))


def main() -> None:
    rng = random.Random(SEED)
    rows = []
    day = START
    index = 0
    while day <= END:
        values = generate_day(rng, index)
        rows.append((day.isoformat(), [values[name] for name, _ in FIELDS], [d for _, d in FIELDS]))
        day += datetime.timedelta(days=1)
        index += 1

    out = sys.stdout
    out.write('// AUTO-GENERATED by tools/generate_demo_data.py - do not edit by hand.\n')
    out.write('// FICTIONAL demonstration data for a hypothetical cement plant. Not measured data.\n')
    out.write(f'// Period: {START.isoformat()} to {END.isoformat()}. Seed: {SEED}.\n\n')
    out.write('export const DEMO_FIELDS = [\n')
    for name, _ in FIELDS:
        out.write(f"  '{name}',\n")
    out.write('] as const;\n\n')
    out.write('export type DemoField = (typeof DEMO_FIELDS)[number];\n\n')
    out.write('/** One row per day: [ISO date, ...values in DEMO_FIELDS order]. */\n')
    out.write('export const DEMO_DAILY_ROWS: ReadonlyArray<readonly [string, ...number[]]> = [\n')
    for date, values, decimals in rows:
        formatted = ', '.join(format_value(v, d) for v, d in zip(values, decimals))
        out.write(f"  ['{date}', {formatted}],\n")
    out.write('];\n')


if __name__ == '__main__':
    main()
