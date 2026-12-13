// 📐 Engineering study notes: the three classic piping jobs in an EPC /
// oil-and-gas / petrochemical project. Written as study notes for someone
// working towards (or interviewing for) each position.
//
// ⚠️ Numbers marked "typical" vary by code edition, client and company
// standard. Always check the governing code and the project specification.

export type Topic = {
  id: string
  title: string
  points: string[]
  table?: { head: string[]; rows: string[][] }
  tip?: string
}

export type Section = {
  key: 'materials' | 'stress' | 'layout'
  name: string
  emoji: string
  color: string
  role: string
  daily: string[]
  deliverables: string[]
  tools: string[]
  topics: Topic[]
  quiz: { q: string; a: string }[]
}

export const SECTIONS: Section[] = [
  // ═══════════════════════════════════════════════════════════════════
  {
    key: 'materials',
    name: 'Piping Materials',
    emoji: '🧱',
    color: '#F5B83D',
    role:
      'The Piping Material Engineer (PME) decides WHAT every pipe, fitting, flange, gasket, bolt and valve is made of, and to which standard. ' +
      'They turn process conditions (fluid, pressure, temperature, corrosion) into Piping Material Specifications (“pipe classes”), valve datasheets and the Material Take-Off (MTO) that purchasing buys from.',
    daily: [
      'Write and revise Piping Material Specifications (one per service/rating, e.g. “A1A = Class 150, carbon steel, 3 mm CA”).',
      'Select materials from the line list: fluid, design P & T, corrosion allowance, sour/low-temperature/cyclic service.',
      'Prepare valve datasheets and specialty item (SP) datasheets: strainers, spectacle blinds, steam traps, sight glasses.',
      'Run the MTO from the 3D model, add surplus, and raise Material Requisitions (MR) for purchasing.',
      'Do Technical Bid Evaluations (TBE): compare vendor offers against the spec, list deviations, recommend.',
      'Answer site queries: substitutions, material shortages, PMI and test certificate (MTC) reviews.',
    ],
    deliverables: ['Piping Material Specification (PMS)', 'Branch connection tables', 'Valve material specification & datasheets', 'Specialty item datasheets', 'Material Take-Off (MTO) & Material Requisitions', 'Technical Bid Evaluations', 'Corrosion allowance / material selection report input'],
    tools: ['SmartPlant Reference Data / S3D catalogue', 'AVEVA E3D catalogue (Paragon/Spec)', 'SmartPlant Materials (SPMat) / Marian', 'Excel MTO sheets', 'ASME/ASTM/API standards'],
    topics: [
      {
        id: 'm-codes',
        title: 'Codes & standards you must know',
        points: [
          'Design codes (the “rule books”): ASME B31.3 Process Piping (refineries, chemical & gas plants — the most common), B31.1 Power Piping (power stations, boiler external piping), B31.4 liquid pipelines, B31.8 gas transmission pipelines.',
          'Dimensional standards: ASME B36.10M (carbon/alloy steel pipe sizes), B36.19M (stainless steel pipe), B16.5 (flanges NPS ½–24), B16.47 (large flanges NPS 26–60, Series A & B), B16.9 (butt-weld fittings), B16.11 (socket-weld & threaded fittings), B16.20 (metallic gaskets), B16.21 (non-metallic gaskets), B16.34 (valve pressure–temperature ratings).',
          'Material standards (ASTM / ASME Section II): e.g. A106 & A53 (CS pipe), A333 (low-temperature pipe), A335 (alloy pipe), A312 (stainless pipe), A105 (CS forgings), A182 (alloy/SS forgings), A234 (CS & alloy butt-weld fittings), A403 (SS fittings), A350 (low-temperature forgings), A193/A194/A320 (bolts & nuts).',
          'Valve standards: API 600 (bolted-bonnet steel gate valves), API 602 (compact steel valves, usually ≤ NPS 2–4), API 608 (metal ball valves), API 609 (butterfly), API 594 (check valves), API 6D (pipeline valves), API 598 (valve inspection & testing).',
          'Others: API 5L (line pipe), MSS SP standards (e.g. SP-97 integrally reinforced branch outlets such as weldolets), NACE MR0175 / ISO 15156 (sour service).',
        ],
        tip: 'Interview favourite: “Which code governs a refinery’s process piping?” → ASME B31.3.',
      },
      {
        id: 'm-sizes',
        title: 'Pipe sizes, schedules & wall thickness',
        points: [
          'NPS (Nominal Pipe Size) is a name, not a measurement. For NPS ⅛ to 12 the outside diameter (OD) is bigger than the NPS number; from NPS 14 and up, OD equals the NPS in inches (NPS 14 → OD 14 in / 355.6 mm).',
          'For a given NPS the OD is fixed; the wall thickness changes with the schedule, so the inside diameter changes.',
          'Schedules: 5, 10, 20, 30, 40, 60, 80, 100, 120, 140, 160, plus weight classes STD, XS and XXS. Stainless often uses 5S, 10S, 40S, 80S (B36.19M).',
          'STD = Sch 40 up to NPS 10; XS = Sch 80 up to NPS 8. Above that they differ, so never assume they are the same.',
          'Seamless pipe (A106) has a mill under-tolerance of 12.5 % on wall thickness, so the ordered (nominal) wall must be at least the required thickness ÷ 0.875.',
          'Common size rules (typical company practice): avoid NPS 1¼, 2½, 3½ and 5 (non-standard, hard to buy). Minimum size on pipe racks is often NPS 2 for strength.',
        ],
        table: {
          head: ['NPS', 'OD (mm)', 'Sch 40 wall (mm)', 'Sch 80 wall (mm)'],
          rows: [
            ['½', '21.3', '2.77', '3.73'],
            ['1', '33.4', '3.38', '4.55'],
            ['2', '60.3', '3.91', '5.54'],
            ['3', '88.9', '5.49', '7.62'],
            ['4', '114.3', '6.02', '8.56'],
            ['6', '168.3', '7.11', '10.97'],
            ['8', '219.1', '8.18', '12.70'],
            ['10', '273.0', '9.27', '15.09'],
            ['12', '323.8', '10.31', '17.48'],
          ],
        },
      },
      {
        id: 'm-wall',
        title: 'Pressure design: wall thickness (ASME B31.3 §304.1.2)',
        points: [
          'Straight pipe under internal pressure: t = P·D / (2·(S·E·W + P·Y)).',
          'P = design pressure, D = outside diameter, S = allowable stress at design temperature (B31.3 Table A-1), E = longitudinal weld quality factor (seamless = 1.0, ERW = 0.85), W = weld strength reduction factor (1.0 below creep range), Y = coefficient (0.4 for ferritic steel below ~482 °C).',
          'Minimum required thickness tm = t + c, where c = corrosion allowance + thread/groove depth + erosion allowance.',
          'Then add mill tolerance: nominal ≥ tm / 0.875 for 12.5 % under-tolerance, and pick the next schedule up.',
          'Also check: external pressure/vacuum (§304.1.3), and mechanical strength (minimum Sch for small bore, e.g. Sch 80/160 for ≤ NPS 1½ in many specs).',
        ],
        tip: 'Try it in the 🧮 Calculators tab.',
      },
      {
        id: 'm-select',
        title: 'Material selection by service',
        points: [
          'Carbon steel (CS) is the default: cheap, strong, weldable. Typical: pipe A106 Gr B, forgings A105, fittings A234 WPB. Normal limit about −29 °C to ~425 °C (graphitisation and creep above).',
          'Low-temperature carbon steel (LTCS) for cold service down to −46 °C: pipe A333 Gr 6, forgings A350 LF2, fittings A420 WPL6 — with impact (Charpy) testing.',
          'Chrome-moly alloys for high temperature/hydrogen: P11 (1¼Cr-½Mo), P22 (2¼Cr-1Mo), P91 (9Cr-1Mo-V) — pipe A335, forgings A182 F11/F22/F91, fittings A234 WP11/22/91. Need preheat & PWHT.',
          'Stainless steel (austenitic) for corrosion and cryogenic service: 304/304L, 316/316L (Mo for chlorides), 321/347 (stabilised, high temp). Pipe A312, forgings A182 F316L, fittings A403 WP316L. Watch chloride stress corrosion cracking above ~60 °C.',
          'Duplex (22Cr, UNS S31803/S32205) and super duplex (25Cr, S32750): high strength + chloride resistance (seawater, offshore). Forgings A182 F51 / F53. Limit roughly −50 °C to 250–300 °C (475 °C embrittlement).',
          'Nickel alloys (Alloy 625, 825, C-276), titanium, copper-nickel (90/10 for seawater): special corrosion cases.',
          'Non-metallic: GRE/GRP (fibreglass) for firewater & seawater, HDPE for buried water, PVC/CPVC for chemicals at low pressure; lined pipe (PTFE-lined) for very corrosive acids.',
        ],
      },
      {
        id: 'm-corrosion',
        title: 'Corrosion allowance & special services',
        points: [
          'Corrosion allowance (CA) is extra wall you expect to lose over the design life. Typical: CS 1.5–3 mm (3 mm common for hydrocarbons), 6 mm for very corrosive, 0 mm for stainless in clean service.',
          'Sour service (wet H₂S): follow NACE MR0175 / ISO 15156 — hardness limit about 22 HRC (250 HV) for carbon steel, controlled welding, B7M/2HM bolts instead of B7/2H.',
          'Hydrogen service: check API 941 (Nelson curves) for high-temperature hydrogen attack.',
          'Caustic, amine, wet CO₂, chlorides, oxygenated water: each has its own cracking or corrosion risk and may need PWHT, stainless or CRA cladding.',
          'Cyclic/severe service: B31.3 Category M (toxic) and High Pressure (Chapter IX) have extra rules for examination and design.',
        ],
      },
      {
        id: 'm-flanges',
        title: 'Flanges, ratings & facings',
        points: [
          'Types: Weld Neck (WN, best for high P/T and cyclic), Slip-On (SO, cheap, low duty), Socket Weld (SW, small bore), Threaded (utility), Lap Joint (LJ, with stub end, for alloy lines/rotation), Blind (end closure). Also orifice flanges, spectacle blinds, spacers & blanks.',
          'Pressure classes (B16.5): 150, 300, 400, 600, 900, 1500, 2500. The class is NOT the pressure — the allowed pressure falls as temperature rises, per material group.',
          'Example (B16.5 Group 1.1 carbon steel, −29 to 38 °C): Class 150 ≈ 19.6 bar, Class 300 ≈ 51.1 bar, Class 600 ≈ 102.1 bar.',
          'Facings: Raised Face (RF, most common), Flat Face (FF, to mate with cast iron / non-metallic flanges), Ring Type Joint (RTJ, high pressure ≥ Class 600–900 typical).',
          'Face finish: 125–250 μin (3.2–6.3 μm Ra) serrated for spiral-wound gaskets on RF.',
        ],
      },
      {
        id: 'm-gaskets',
        title: 'Gaskets & bolting',
        points: [
          'Spiral wound (B16.20): metal winding + graphite/PTFE filler, with outer centring ring and inner ring (inner ring required for PTFE filler and for many specs in general). Workhorse for Class 150–2500 RF.',
          'Ring joint gaskets (R, RX, BX): oval/octagonal soft iron, low-carbon steel or SS rings for RTJ flanges.',
          'Non-metallic sheet (B16.21): compressed fibre, PTFE, flexible graphite — for utilities, water and low duty.',
          'Kammprofile and camprofile gaskets: heat exchangers and difficult joints.',
          'Bolting: A193 B7 studs + A194 2H nuts (general CS), B7M + 2HM (sour), A320 L7 + A194 Gr 4/7 (low temperature), A193 B8M + 8M (stainless), A193 B16 (high temperature). Coatings: PTFE/zinc-nickel/hot-dip galvanised for corrosion.',
          'Stud bolts are measured end to end without points; length depends on flange thickness, gasket, nuts and 1–2 threads protruding.',
        ],
      },
      {
        id: 'm-fittings',
        title: 'Fittings & branch connections',
        points: [
          'Butt-weld fittings (B16.9): elbows 90°/45° (long radius 1.5D is standard, short radius 1D only where space is tight), tees (equal/reducing), reducers (concentric/eccentric), caps, stub ends.',
          'Socket-weld & threaded (B16.11): small bore ≤ NPS 1½ or 2, classes 3000/6000/9000. Leave a 1.6 mm (1/16") gap before welding a socket joint.',
          'Branch connections: tee, reinforced stub-in (reinforcing pad), or integrally reinforced outlets (weldolet, sockolet, threadolet, elbolet, latrolet — MSS SP-97).',
          'The pipe class has a branch table telling which connection to use for each header × branch size combination.',
          'Reinforcement check for stub-ins: B31.3 §304.3 area replacement method.',
        ],
      },
      {
        id: 'm-valves',
        title: 'Valves: types and when to use them',
        points: [
          'Gate: on/off isolation, low pressure drop, not for throttling.',
          'Globe: throttling / flow control, higher pressure drop. Control valves are usually globe type.',
          'Ball: quick ¼-turn on/off, tight shut-off. Floating ball for small sizes/low class; trunnion-mounted for big/high pressure.',
          'Butterfly: large diameter, light & compact; concentric (rubber lined, water) or double/triple offset (high performance, tight shut-off).',
          'Check (non-return): swing, lift (piston), dual-plate, axial nozzle — stop backflow, e.g. on pump discharge.',
          'Plug: ¼-turn, good for slurries and some chemicals. Needle: instrument fine control. Diaphragm/pinch: slurries and corrosives.',
          'Valve “trim” = wetted internals (seat, disc/wedge, stem). Trim numbers per API 600 (e.g. Trim 8 = 13Cr + hardfaced seats). Seat leakage classes per API 598 / FCI 70-2 (control valves).',
          'Fire-safe designs (API 607 / API 6FA) for hydrocarbon soft-seated valves; fugitive emission testing (ISO 15848, API 622/624) is often required.',
        ],
      },
      {
        id: 'm-fab',
        title: 'Fabrication, welding & testing basics',
        points: [
          'Welding is done to a qualified Welding Procedure Specification (WPS), supported by a Procedure Qualification Record (PQR), by qualified welders (WPQ) — ASME Section IX.',
          'Preheat and Post-Weld Heat Treatment (PWHT): B31.3 Table 331.1.1. Carbon steel (P-No. 1) generally needs PWHT when the thickness is over 19 mm; Cr-Mo alloys almost always need it.',
          'Non-destructive examination (NDE): visual (VT), radiography (RT), ultrasonic (UT), magnetic particle (MT), dye penetrant (PT). Normal fluid service in B31.3 = 5 % random RT; Category M and severe cyclic need more.',
          'Positive Material Identification (PMI) checks that alloy parts really are the alloy ordered.',
          'Hydrotest (B31.3 §345.4): at least 1.5 × design pressure (adjusted for temperature stress ratio), held ≥ 10 min. Pneumatic test (§345.5): 1.1 × design pressure, only when water is not possible — more dangerous.',
          'Mill Test Certificates (MTC) to EN 10204 3.1 (manufacturer) or 3.2 (third-party witnessed).',
        ],
      },
    ],
    quiz: [
      { q: 'What does NPS 6 Sch 40 tell you?', a: 'Nominal size 6 (OD 168.3 mm) with the Sch 40 wall (7.11 mm). The OD is fixed for NPS 6; the schedule sets the wall.' },
      { q: 'Why divide the required thickness by 0.875?', a: 'Seamless pipe can be up to 12.5 % thinner than nominal (mill under-tolerance), so the nominal wall must cover that loss.' },
      { q: 'Which pipe material for −40 °C propane?', a: 'Low-temperature carbon steel: A333 Gr 6 pipe, A350 LF2 forgings, A420 WPL6 fittings, impact tested to −46 °C.' },
      { q: 'B7/2H vs B7M/2HM bolting?', a: 'B7M/2HM are lower-hardness versions for sour (H₂S) service per NACE MR0175 / ISO 15156.' },
      { q: 'When would you choose an RTJ flange?', a: 'High pressure / high temperature service (typically Class 900 and above, sometimes 600) where a metal ring seal is needed.' },
      { q: 'Gate or globe for throttling?', a: 'Globe. Gate valves are for full open / full closed isolation; throttling erodes the wedge and seats.' },
      { q: 'What is a pipe class?', a: 'A Piping Material Specification for one service envelope: rating, material, corrosion allowance, and every component (pipe, fittings, flanges, gaskets, bolts, valves, branch table).' },
      { q: 'B31.3 hydrotest pressure?', a: 'At least 1.5 × design pressure, corrected by the ratio of allowable stress at test vs design temperature.' },
    ],
  },

  // ═══════════════════════════════════════════════════════════════════
  {
    key: 'stress',
    name: 'Pipe Stress',
    emoji: '📈',
    color: '#E5484D',
    role:
      'The Pipe Stress Engineer makes sure every critical line is flexible enough to grow and shrink with temperature, is properly supported against weight, wind, earthquakes and surges, and does not overload equipment nozzles or leak at flanges. ' +
      'They model lines in software (e.g. CAESAR II), check them against the code, and tell the layout team where to put loops, guides, anchors and springs.',
    daily: [
      'Go through the line list and pick the “critical lines” that need formal stress analysis.',
      'Build stress models from isometrics / the 3D model: pipe, fittings, supports, equipment nozzles.',
      'Run load cases (sustained, thermal/expansion, occasional) and check code stresses, displacements and nozzle loads.',
      'Work with layout: add expansion loops, move supports, change guides/stops, size spring hangers.',
      'Send support loads to civil/structural; send nozzle loads to equipment vendors for acceptance.',
      'Mark up stress isometrics, size special supports, write stress reports.',
    ],
    deliverables: ['Critical line list', 'Stress analysis reports & calculation files', 'Stress isometrics (marked-up supports)', 'Support load summary for civil/structural', 'Nozzle load reports / vendor acceptance', 'Spring hanger datasheets', 'Expansion joint datasheets', 'Special support drawings'],
    tools: ['CAESAR II', 'AutoPIPE', 'ROHR2 / START-PROF', 'FE tools (Ansys, FE/Pipe, NozzlePRO) for local stress', 'Excel / Mathcad for hand checks'],
    topics: [
      {
        id: 's-why',
        title: 'Why pipe stress analysis exists',
        points: [
          'Pipes heat up and grow. A 100 m carbon steel line heated by 100 °C grows about 117 mm. If nothing lets it move, huge forces build up.',
          'Goals: (1) keep stresses inside code limits so the pipe doesn’t fail by overload or fatigue, (2) keep loads on pumps, compressors, vessels and tanks within their allowables, (3) keep flanges tight, (4) keep sag and movement acceptable, (5) avoid vibration problems.',
          'Two families of stress: primary (from loads like weight and pressure — they don’t relax, can cause collapse) and secondary (from restrained thermal growth — self-limiting, cause fatigue over many cycles).',
          'Key idea: you want a line that is flexible enough for thermal growth but supported enough for weight. Too stiff = high thermal stress & nozzle loads; too floppy = sag, vibration.',
        ],
      },
      {
        id: 's-loads',
        title: 'Load cases',
        points: [
          'Sustained (SUS): weight (pipe + contents + insulation) + pressure. Checked against Sh.',
          'Operating (OPE): weight + pressure + thermal + displacements of equipment. Used for support loads, nozzle loads and movements, not usually for the code check.',
          'Expansion (EXP): the stress RANGE between installed and operating states (OPE − SUS algebraically). Checked against SA.',
          'Occasional (OCC): wind, earthquake (seismic), PSV reaction thrust, slug flow, water/steam hammer, surge. SUS + OCC checked against 1.33 Sh (B31.3).',
          'Hydrotest (HYD): water-filled weight — gas lines may need temporary supports.',
          'Other: cold (minimum temperature) cases, upset/steam-out/decoking cases, settlement of foundations, tank bulging and settlement.',
        ],
        table: {
          head: ['Case', 'Typical combination', 'B31.3 limit'],
          rows: [
            ['Sustained', 'W + P', 'SL ≤ Sh'],
            ['Expansion', 'OPE − SUS (range)', 'SE ≤ SA'],
            ['Occasional', 'SUS + wind / seismic / PSV', '≤ 1.33 Sh'],
            ['Operating', 'W + P + T + D', 'Loads & movements'],
          ],
        },
      },
      {
        id: 's-code',
        title: 'B31.3 code equations in plain words',
        points: [
          'Sh = allowable stress at the hot (operating) temperature; Sc = allowable at the cold (minimum metal) temperature.',
          'Sustained: SL (longitudinal stress from pressure, weight and other sustained loads) ≤ Sh.',
          'Displacement stress range allowable: SA = f · (1.25 Sc + 0.25 Sh). If SL is less than Sh you may use the “liberal” allowable SA = f · [1.25 (Sc + Sh) − SL].',
          'f = stress-range factor for cycles: 1.0 for 7,000 equivalent full cycles or fewer (about one cycle a day for 20 years), reducing as cycles increase.',
          'Stress Intensification Factors (SIF, i) increase calculated stress at tees, bends, reducers and welds because fatigue cracks start there. B31J now gives improved SIFs and flexibility factors.',
          'Occasional: sum of sustained + occasional longitudinal stresses ≤ 1.33 Sh.',
          'B31.1 is similar in structure but has its own equations and allowables (and its own occasional factor rules).',
        ],
      },
      {
        id: 's-thermal',
        title: 'Thermal expansion & flexibility',
        points: [
          'ΔL = α × L × ΔT. α (mean coefficient, room → temperature) ≈ 11.7 × 10⁻⁶ /°C for carbon steel and ≈ 16–17 × 10⁻⁶ /°C for austenitic stainless — stainless grows ~45 % more.',
          'Flexibility comes from direction changes: L-bends, Z-bends, U-loops (expansion loops), offsets. Expansion joints (bellows) are a last resort — they are expensive and a weak spot.',
          'Guided cantilever hand check: the leg L needed to absorb a movement Δ is L = √(3 · E · D · Δ / SA) (consistent units: mm and MPa). Try it in 🧮 Calculators.',
          'Cold spring (pre-stretch during installation) can reduce operating loads on equipment, but B31.3 gives no credit for it in the stress range check and it is hard to control at site.',
          'Long hot lines on racks: put loops on the rack edge, group loops of several lines together, nest hottest/largest outside.',
        ],
      },
      {
        id: 's-supports',
        title: 'Support types & what they restrain',
        points: [
          'Resting support (shoe on steel): takes weight (+Y) only; pipe can slide. Add PTFE/slide plates to cut friction (steel-on-steel μ ≈ 0.3, PTFE ≈ 0.1).',
          'Guide: stops sideways movement, allows axial sliding. Keeps long lines straight and controls buckling.',
          'Line stop (axial stop): stops axial movement in one or both directions — used to split growth between loops.',
          'Anchor: fixes all six directions (3 translations + 3 rotations). Used to divide the line into sections.',
          'Hold-down / U-bolt / clamp: light restraint, resists uplift.',
          'Variable spring hanger: supports weight while allowing vertical thermal movement; load varies with movement (keep variation ≤ 25 % typical).',
          'Constant spring hanger: same load through the whole travel; for large vertical movements or sensitive equipment.',
          'Snubber (hydraulic/mechanical) and dampers: allow slow thermal movement but lock against fast dynamic loads such as seismic or water hammer.',
          'Trunnions (dummy legs) for elbows; shoes and saddles for insulated lines; wear pads for thin-wall or alloy lines.',
        ],
      },
      {
        id: 's-span',
        title: 'Support spans & sag',
        points: [
          'Maximum span is limited by bending stress from weight and by deflection (sag), and sometimes by natural frequency for vibration.',
          'Typical deflection limit: about 2.5 mm (some companies use up to ~10 mm or L/…); keep spans shorter for gas lines with liquid, slope-required drains and two-phase flow.',
          'Simple-beam estimate: deflection y = 5wL⁴ / (384 EI) (simply supported) — real lines are continuous, so use the company span table.',
          'Concentrated weights (valves, flanges) need a support close by — usually within about 1/3 span or ~1 m.',
        ],
        table: {
          head: ['NPS', 'Typical max span, water-filled CS Sch 40 (m)'],
          rows: [['1', '~2.5–3'], ['2', '~3–4'], ['3', '~4–4.5'], ['4', '~4.5–5'], ['6', '~5.5–6'], ['8', '~6–7'], ['12', '~7–8'], ['16', '~8–9'], ['24', '~9–10']],
        },
        tip: 'Indicative only — always use your project’s support span table.',
      },
      {
        id: 's-critical',
        title: 'Critical line selection (which lines need formal analysis)',
        points: [
          'Each company has its own criteria. Typical triggers for formal computer analysis:',
          'Lines connected to rotating equipment (pumps, compressors, turbines) and to air coolers, fired heaters and storage tanks.',
          'High temperature lines (e.g. design temperature above ~180 °C for larger sizes, or any size above ~400 °C) and cryogenic lines (below about −45 °C).',
          'Large bore (often NPS ≥ 16–20) on racks; thin-wall large diameter; lines with expansion joints.',
          'Relief (PSV) and flare lines, two-phase/slug flow, steam-out and decoking lines, jacketed lines.',
          'Lines on equipment with significant movement (columns, reactors), buried lines, offshore lines with platform deflection, GRE/plastic lines.',
          'Category M (toxic) and high-pressure lines; vibration-prone lines (reciprocating compressors and pumps).',
          'Others get visual review or simplified checks (charts, guided-cantilever, span tables).',
        ],
      },
      {
        id: 's-nozzle',
        title: 'Equipment nozzle loads',
        points: [
          'Pumps: API 610 Table 5 gives allowable forces and moments per nozzle size (or vendor values, often 2× API by agreement).',
          'Compressors and steam turbines: NEMA SM23 (turbines), API 617 (≈ 1.85 × NEMA for centrifugal compressors), API 618 for reciprocating.',
          'Air coolers: API 661. Fired heaters: API 560. Storage tanks: API 650 Annex P. Vessels & exchangers: vendor allowables or local stress checks with WRC 107 / WRC 297 / WRC 537 / FEA.',
          'Tricks to reduce nozzle loads: add flexibility (loops/offsets), place the first support as a spring, use line stops/guides to steer growth away from the nozzle, keep the pump suction & discharge symmetric, and model nozzle thermal movement.',
          'Hot-to-cold alignment: pump and compressor flanges must line up within tight tolerances after supports are set — the stress engineer often specifies adjustable supports here.',
        ],
      },
      {
        id: 's-flange',
        title: 'Flange leakage check',
        points: [
          'High bending moments and axial forces can open a flange joint even if the pipe stress is fine.',
          'Equivalent pressure (Kellogg) method: Peq = 16M/(πG³) + 4F/(πG²) added to the design pressure and compared with the flange rating — conservative.',
          'ASME B16.5 rating with Section VIII Div. 1 / Div. 2 checks, or the NC-3658.3 method, give less conservative answers; CAESAR II has these built in.',
          'Fixes: higher class flange, better gasket, more flexibility, relocate supports.',
        ],
      },
      {
        id: 's-dynamic',
        title: 'Dynamic loads & vibration',
        points: [
          'PSV discharge: an open system creates a reaction thrust; closed systems need a dynamic or time-history check. API 520 Part II gives the open discharge reaction force formula.',
          'Water hammer / surge: sudden valve closure or pump trip creates a pressure wave (Joukowsky: ΔP = ρ · c · Δv). Steam hammer in steam lines. Needs force-time history analysis.',
          'Slug flow: liquid slugs hit elbows with momentum F ≈ ρ · A · v² (times a dynamic load factor). Guides and stops near elbows help.',
          'Vibration: flow-induced (FIV), acoustic-induced (AIV, after PSVs/control valves with large pressure drop), pulsation from reciprocating machines (API 618 study). The Energy Institute guidelines (“AVIFF”) are the standard screening method.',
          'Small-bore connections (vents, drains, instrument tappings) are the usual fatigue failure points — brace them.',
          'Seismic: static equivalent (g-factors from code/site spectrum) or response spectrum analysis.',
        ],
      },
      {
        id: 's-workflow',
        title: 'Typical CAESAR II workflow',
        points: [
          '1. Collect inputs: stress isometric, line list (P, T, fluid density, insulation), pipe class, equipment drawings & nozzle allowables, support standards, wind/seismic data.',
          '2. Model: nodes, elements, bends, tees (with SIF type), valves/flanges (rigid with weight), supports with friction and gaps, equipment nozzle displacements.',
          '3. Load cases: build HYD, OPE (for each temperature case), SUS, EXP, OCC (wind ±X/±Z, seismic), and combinations.',
          '4. Run error checker, then analyse. Check: code stress ratios, displacements (sag, sideways movement vs clearance), restraint loads, nozzle loads, flange leakage.',
          '5. Iterate with layout: add loops, change restraints, add springs. Watch for lift-off at supports in OPE (non-linear supports).',
          '6. Report: summary, assumptions, results tables, marked isometric, support loads to civil, nozzle loads to vendors.',
        ],
      },
    ],
    quiz: [
      { q: 'How much does 50 m of carbon steel grow from 20 °C to 220 °C?', a: 'ΔL = 11.7e-6 × 50,000 mm × 200 ≈ 117 mm.' },
      { q: 'What is checked against SA and what against Sh?', a: 'The expansion (displacement) stress range SE is checked against SA; sustained stress SL (weight + pressure) is checked against Sh.' },
      { q: 'Primary vs secondary stress?', a: 'Primary stress comes from loads that don’t relax (weight, pressure) and can cause collapse. Secondary comes from restrained thermal growth; it is self-limiting and causes fatigue.' },
      { q: 'Variable vs constant spring?', a: 'A variable spring’s load changes with travel (keep the change ≤ ~25 %); a constant spring holds the same load over its whole travel — for large movements or sensitive nozzles.' },
      { q: 'Which standard gives pump nozzle allowables?', a: 'API 610 (Table 5).' },
      { q: 'Why are guides important on long straight rack lines?', a: 'They keep the line aligned and stop it bowing/buckling sideways as it grows, while still letting it slide axially to the loops.' },
      { q: 'Name two vessel local stress methods.', a: 'WRC 107 and WRC 297 (also WRC 537 and FEA).' },
      { q: 'What does f = 1.0 mean?', a: 'The cycle factor for ≤ 7,000 equivalent full temperature cycles; more cycles lower f and the allowable range.' },
    ],
  },

  // ═══════════════════════════════════════════════════════════════════
  {
    key: 'layout',
    name: 'Piping Layout',
    emoji: '🗺️',
    color: '#2DD4BF',
    role:
      'The Piping Layout (Design) Engineer decides WHERE everything goes: arranging equipment on the plot, routing every line from the P&ID through the 3D model, and making sure the plant is safe, buildable, operable and maintainable. ' +
      'They produce the plot plan, GA drawings and isometrics that the construction crew builds from.',
    daily: [
      'Develop and update the plot plan and equipment layout with process, safety, civil and stress teams.',
      'Route lines in the 3D model following P&IDs, the line list and pipe classes.',
      'Lay out pipe racks, sleepers, pump/compressor areas, exchanger and column piping.',
      'Plan access: platforms, ladders, stairs, valve operation, maintenance and escape routes.',
      'Hold 3D model reviews (30 / 60 / 90 %), resolve clashes, answer comments.',
      'Extract GA drawings and isometrics; check them; issue for construction.',
    ],
    deliverables: ['Plot plan / equipment layout', 'Pipe rack and sleeper layouts', 'Piping General Arrangement (GA) drawings', 'Isometric drawings', 'Equipment nozzle orientations', 'Model review reports & clash reports', 'Underground piping drawings', 'Tie-in lists (brownfield)'],
    tools: ['Hexagon Smart 3D (S3D)', 'AVEVA E3D / PDMS', 'AutoCAD Plant 3D', 'Navisworks / SmartPlant Review for reviews', 'Isogen (isometric extraction)'],
    topics: [
      {
        id: 'l-inputs',
        title: 'Inputs you work from',
        points: [
          'PFD (Process Flow Diagram): the big picture of the process.',
          'P&ID (Piping & Instrumentation Diagram): every line, valve, instrument, size and spec break. This is the “bible” for routing.',
          'Line list: line number, size, class, fluid, design/operating P & T, insulation, test pressure, stress criticality.',
          'Equipment datasheets and vendor drawings: nozzle sizes, positions, weights, maintenance envelopes.',
          'Plot plan, hazardous area drawings, fire & gas / safety philosophy, project specifications, site conditions (wind direction, roads, north arrow).',
          'Pipe classes from the material engineer and support standards from stress.',
        ],
      },
      {
        id: 'l-plot',
        title: 'Plot plan principles',
        points: [
          'Arrange equipment in process sequence to keep lines short — but safety spacing wins (e.g. guidance from CCPS, GAP / insurers, company standards).',
          'Keep fired heaters and ignition sources upwind of hydrocarbon leaks (consider the prevailing wind); keep control rooms and buildings away from hazards.',
          'Group similar equipment: pumps under/next to racks, exchangers in banks, columns in a row along the rack.',
          'Leave access roads for cranes and maintenance (bundle pulling, column internals, compressor overhaul) and firefighting access on at least two sides.',
          'Plan laydown areas, escape routes, future expansion space and tie-in points.',
        ],
      },
      {
        id: 'l-rack',
        title: 'Pipe rack design',
        points: [
          'The pipe rack is the plant’s “highway”. Size it for the lines + about 20–25 % future space (typical).',
          'Common arrangement: process lines on the lower level, utilities on the upper level, electrical/instrument cable trays on the top or a separate level; flare header often at the top level, sloped and free-draining.',
          'Large, heavy lines near the columns (less bending in the beams); hot lines with expansion loops at the edge so loops can rise above the rack.',
          'Typical spacing between pipes: half OD of each pipe + insulation + ~25–50 mm clearance, or use flange-to-pipe clearance where flanges are staggered.',
          'Elevation changes: lines changing direction often change level (“flat turns” are avoided) so they don’t clash at rack junctions.',
          'Typical bent spacing 6 m (sometimes 8–10 m); intermediate supports for small bore.',
          'Clearance under the rack: allow for maintenance vehicles and roads (e.g. ~4–5 m over internal roads, more over main roads — check spec).',
        ],
      },
      {
        id: 'l-pumps',
        title: 'Pump piping',
        points: [
          'Keep the suction line short and simple, with no high points where vapour collects; avoid NPSH problems.',
          'Straight run before the pump suction: typically ≥ 3–5 D (more for double-suction pumps; elbow in the plane of the shaft is a no-go for double-suction).',
          'Eccentric reducer on suction with the FLAT side UP (top flat) so no vapour pocket forms; flat side down only for special cases (e.g. some slurries).',
          'Temporary (cone) strainer on suction during commissioning; permanent strainer as per P&ID.',
          'Discharge: check valve then isolation valve; pressure gauge between pump and check valve.',
          'Leave space for maintenance: removing the motor/rotor, coupling access, crane/hoist access; operator access to valves in front of the pump.',
          'Support the piping so no weight sits on the nozzles; adjustable supports near the nozzle for alignment.',
        ],
      },
      {
        id: 'l-equip',
        title: 'Exchangers, columns, vessels & compressors',
        points: [
          'Shell-and-tube exchangers: leave tube-bundle pull space (≈ bundle length + clearance) on the channel end; keep the channel head free for removal; spool pieces so piping can be disconnected.',
          'Columns: nozzle orientation sheet decides where each nozzle points (piping side vs maintenance side with manholes & davit). Platforms every ~6 m (or at manholes/instruments); ladders with cages; reboiler and overhead lines routed with stress in mind (big thermal growth of tall columns).',
          'Vessels: level instruments, PSVs on top, drains at the bottom; access to manholes.',
          'Compressors: pulsation and vibration control (reciprocating), low-point drains, suction strainers, maintenance pull spaces, lube oil console access; piping often on concrete sleepers or low supports with many restraints.',
          'Air coolers: header box piping symmetric to balance flow; supports on the rack/structure with spring or sliding supports.',
        ],
      },
      {
        id: 'l-valves',
        title: 'Valves, control stations & relief valves',
        points: [
          'Operating height for handwheels: comfortable ~0.75–1.5 m above floor/platform (typical). Higher than ~2 m → platform, extension stem or chain wheel (chain wheels discouraged for small valves).',
          'Control valve station: control valve with upstream & downstream isolation (block) valves and a bypass with a globe valve; drains between block valves. Keep it near grade/platform for maintenance.',
          'PSV inlet line: short, as large as the PSV inlet or larger, inlet pressure loss ≤ 3 % of set pressure (API 520 Part II).',
          'PSV outlet to a closed flare system: enter the header from the top at 45° (or 90°), self-draining towards the header/knock-out drum, no pockets. Atmospheric discharge: vertical, ≥ 3 m above nearby platforms (typical), away from people.',
          'Isolation valves for PSVs locked open (CSO/LO) as per P&ID; spare PSV with interlocks where required.',
          'Check valves in horizontal lines or vertical with flow upward (swing checks).',
        ],
      },
      {
        id: 'l-misc',
        title: 'Drains, vents, steam & utilities',
        points: [
          'High-point vents and low-point drains on every line for hydrotest and maintenance (size per spec, typically ¾" with valve + plug/blind).',
          'Steam lines: slope with flow, drip legs and steam traps at low points and every ~30–50 m on long runs, take branches from the TOP of the header.',
          'Condensate & flare lines: slope, no pockets. Gas lines: branches from the top.',
          'Utility stations (air, water, steam, nitrogen) within hose reach (e.g. ~15 m) of every area.',
          'Safety showers & eyewash near chemicals; firewater ring main and hydrants per fire protection specs.',
          'Sample connections, instrument tappings and orifice runs with the straight lengths required by the instrument engineer.',
        ],
      },
      {
        id: 'l-access',
        title: 'Access, clearances & safety (typical values)',
        points: [
          'Headroom over walkways and platforms: ~2.1 m minimum.',
          'Walkway / access width: ~0.75–1.2 m; main escape routes wider.',
          'Clearance from pipe bottom to grade for maintenance access: ~0.3 m minimum on sleepers, more where people walk under.',
          'Ladders: cages above ~3 m (or as per local regulations), landings every ~6–9 m; prefer stairs for frequently used platforms.',
          'Keep escape routes clear and provide two ways out of enclosed areas and large platforms.',
          'Valves, instruments and sample points must be reachable without climbing on pipes.',
        ],
        tip: 'These are typical values — every client spec and country regulation differs.',
      },
      {
        id: 'l-model',
        title: '3D modelling, reviews & isometrics',
        points: [
          'Route in the 3D model with the correct spec — the catalogue only allows components from that pipe class, so the MTO is automatic.',
          'Run clash detection (hard clashes and soft/clearance clashes with maintenance envelopes and insulation).',
          'Model reviews at ~30 % (layout & plot), ~60 % (main routing, critical lines, access), ~90 % (complete, ready for issue) with operations, maintenance, safety, process, stress and construction.',
          'Isometrics: one line (or part) per drawing, not to scale, with bill of materials, weld numbers, cut lengths, supports, slope and coordinates. Field welds and shop welds marked for fabrication spools.',
          'GA drawings (plans and sections) show the arrangement of an area; underground drawings for buried lines.',
          'Handover: as-built updates after construction.',
        ],
      },
    ],
    quiz: [
      { q: 'Which way does the flat side of a pump suction eccentric reducer go?', a: 'Flat side up (top flat) so no vapour pocket forms at the pump inlet.' },
      { q: 'How much spare space is typical on a new pipe rack?', a: 'About 20–25 %.' },
      { q: 'Where do steam branches come off the header?', a: 'From the top, so they take dry steam and not condensate.' },
      { q: 'What is the PSV inlet pressure loss limit?', a: 'Not more than 3 % of the set pressure (API 520 Part II).' },
      { q: 'What does a control valve station include?', a: 'Control valve, block (isolation) valves on both sides, drains between them, and a bypass with a globe valve.' },
      { q: 'Why does a heat exchanger need clear space at the channel end?', a: 'To pull the tube bundle out for cleaning/maintenance.' },
      { q: 'What do the 30/60/90 % model reviews check?', a: 'Layout & plot (30), main routing, access and critical lines (60), completeness for issuing drawings (90) — with operations, maintenance, safety and construction.' },
      { q: 'What is a P&ID?', a: 'Piping & Instrumentation Diagram: shows every line, valve, instrument, size, spec break and control loop. The layout engineer routes from it.' },
    ],
  },
]

export const CAREER = [
  { step: 'Graduate / designer', text: 'Learn drafting & 3D modelling, codes basics, isometrics and P&ID reading. Most people start in layout/design.' },
  { step: 'Engineer (2–5 yrs)', text: 'Own areas or line packages: routing, MTO, stress models of non-critical lines, datasheets.' },
  { step: 'Senior engineer (5–10 yrs)', text: 'Critical lines, rotating equipment, vendor reviews, mentor juniors, site support.' },
  { step: 'Lead / discipline lead (10+ yrs)', text: 'Plan manhours, set specs and philosophies, interface with other disciplines and the client, sign off deliverables.' },
]

export const GLOSSARY: [string, string][] = [
  ['NPS', 'Nominal Pipe Size — a name for the pipe size; OD is fixed per NPS.'],
  ['DN', 'Diamètre Nominal — metric name for NPS (DN 150 = NPS 6).'],
  ['Schedule', 'Wall thickness designation (Sch 40, 80, 160…).'],
  ['CA', 'Corrosion Allowance — extra wall for metal lost over the plant’s life.'],
  ['PMS', 'Piping Material Specification (pipe class).'],
  ['MTO', 'Material Take-Off — the list of materials to buy.'],
  ['MR / TBE', 'Material Requisition / Technical Bid Evaluation.'],
  ['P&ID', 'Piping & Instrumentation Diagram.'],
  ['GA', 'General Arrangement drawing.'],
  ['ISO', 'Isometric drawing of one line for fabrication.'],
  ['SIF', 'Stress Intensification Factor — fatigue multiplier at fittings.'],
  ['Sh / Sc', 'Allowable stress at hot / cold temperature.'],
  ['SA', 'Allowable displacement (thermal) stress range.'],
  ['PWHT', 'Post-Weld Heat Treatment.'],
  ['PMI', 'Positive Material Identification.'],
  ['NDE / NDT', 'Non-Destructive Examination / Testing (RT, UT, MT, PT, VT).'],
  ['WPS / PQR', 'Welding Procedure Specification / Procedure Qualification Record.'],
  ['RF / FF / RTJ', 'Raised Face / Flat Face / Ring Type Joint flange facing.'],
  ['WN / SO / SW', 'Weld Neck / Slip-On / Socket Weld flange.'],
  ['LTCS', 'Low-Temperature Carbon Steel.'],
  ['CRA', 'Corrosion-Resistant Alloy.'],
  ['PSV', 'Pressure Safety (relief) Valve.'],
  ['NPSH', 'Net Positive Suction Head — margin against pump cavitation.'],
  ['FIV / AIV', 'Flow-Induced / Acoustic-Induced Vibration.'],
  ['Spool', 'A prefabricated piece of piping between field welds or flanges.'],
]
