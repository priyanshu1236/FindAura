# FindAura — Jurisdiction-Aware Dynamic Traffic Balancing

> **Vikisit Nagpur Hackathon 2026 — Smart City**

## 1. Project Overview

**FindAura** is a jurisdiction-aware traffic management and simulation platform designed to solve the problem of **uneven distribution of traffic across planning-authority jurisdictions during peak hours**.

The system creates a simulated **Traffic Digital Twin** of a city road network and continuously evaluates:

- Traffic volume
- Road capacity
- Vehicle density
- Average speed
- Queue length
- Travel time
- Intersection delay
- Jurisdiction-wise traffic load
- Inflow/outflow between jurisdictions

The system then detects traffic imbalance and recommends coordinated interventions across jurisdictions.

### Core idea

FindAura should answer:

> **"Traffic is becoming unevenly distributed across jurisdictions. What should each authority do now, and what will happen if they do it?"**

The system follows this workflow:

```text
DETECT
   ↓
UNDERSTAND
   ↓
PREDICT
   ↓
OPTIMIZE
   ↓
SIMULATE
   ↓
COMPARE
   ↓
PROVE
```

---

# 2. Problem Statement

### Official Problem

> **Uneven distribution of traffic over planning-authority jurisdiction**

### Expected Solution

> **Simulation to create a traffic management system during traffic hours (9 AM to 12 PM).**

### Our Interpretation

The problem is not simply that the city has "too much traffic."

The deeper problem is that traffic can become **unevenly distributed across different jurisdictions**.

One jurisdiction may experience:

```text
Traffic demand = 14,500 vehicles
Road capacity = 10,000 vehicles

Utilization = 145%
```

while another jurisdiction may have:

```text
Traffic demand = 6,000 vehicles
Road capacity = 12,000 vehicles

Utilization = 50%
```

Therefore, FindAura should attempt to achieve a better **city-wide traffic distribution**, rather than optimizing every road independently.

---

# 3. Main Objective

Build a working traffic simulation and decision-support platform that can:

1. Model a multi-jurisdiction road network.
2. Simulate peak-hour traffic from **9 AM to 12 PM**.
3. Detect congestion and jurisdiction-level imbalance.
4. Identify the roads/intersections causing the imbalance.
5. Predict congestion propagation.
6. Recommend traffic-management actions.
7. Simulate the proposed actions.
8. Compare the original and optimized scenarios.
9. Quantify the improvement.
10. Demonstrate coordinated optimization across jurisdictions.

---

# 4. Core Differentiator

FindAura should **NOT** be presented as another generic:

- Traffic dashboard
- Google Maps clone
- Route planner
- Traffic chatbot
- AI prediction website

The key differentiator is:

> **Cross-jurisdiction traffic balancing.**

Normal traffic optimization might ask:

> "What is the fastest route?"

FindAura asks:

> **"What traffic-management strategy minimizes total network congestion while preventing one jurisdiction from becoming overloaded?"**

---

# 5. System Architecture

```text
                         TRAFFIC DATA
                              │
              ┌───────────────┴───────────────┐
              │                               │
       Historical Data                 Simulated Data
              │                               │
              └───────────────┬───────────────┘
                              ↓
                     ┌─────────────────┐
                     │  TRAFFIC ENGINE │
                     └────────┬────────┘
                              ↓
                  ┌──────────────────────┐
                  │    TRAFFIC DIGITAL   │
                  │        TWIN          │
                  └──────────┬───────────┘
                             ↓
        ┌────────────────────┼────────────────────┐
        ↓                    ↓                    ↓
 Congestion Detection   Jurisdiction         Prediction
                         Imbalance
        │                    │                    │
        └────────────────────┼────────────────────┘
                             ↓
                   ┌───────────────────┐
                   │ OPTIMIZATION      │
                   │ ENGINE             │
                   └─────────┬─────────┘
                             ↓
                  ┌────────────────────┐
                  │ WHAT-IF SIMULATOR  │
                  └─────────┬──────────┘
                            ↓
                  BEFORE vs AFTER
                            ↓
                  FINDAURA DASHBOARD
```

---

# 6. Jurisdiction Model

The simulated city should contain at least **3 jurisdictions**.

Example:

```text
                    CITY NETWORK

              ┌──────────────────────┐
              │    JURISDICTION A    │
              │                      │
              │   Roads + Signals    │
              └──────────┬───────────┘
                         │
                    BORDER ROAD
                         │
              ┌──────────┴───────────┐
              │    JURISDICTION B    │
              │                      │
              │   Roads + Signals    │
              └──────────┬───────────┘
                         │
                    BORDER ROAD
                         │
              ┌──────────┴───────────┐
              │    JURISDICTION C    │
              │                      │
              │   Roads + Signals    │
              └──────────────────────┘
```

For the prototype:

- 3–5 jurisdictions
- 15–30 intersections
- 30–50 road segments
- Multiple entry/exit points
- Different road capacities
- Different traffic demands
- Inter-jurisdiction connections

The network does **not** need to represent the entire real city.

A well-designed representative network is better than a huge but unreliable model.

---

# 7. Jurisdiction Imbalance Engine

This is the heart of the project.

For each jurisdiction calculate:

- Traffic volume
- Total road capacity
- Road utilization
- Average speed
- Average delay
- Queue length
- Traffic inflow
- Traffic outflow
- Congestion score

A basic utilization metric:

```text
Utilization = Traffic Load / Road Capacity
```

Example:

```text
Jurisdiction A
Load     = 8,200
Capacity = 10,000
Utilization = 82%

Status = NORMAL
```

```text
Jurisdiction B
Load     = 14,500
Capacity = 10,000
Utilization = 145%

Status = CRITICAL
```

```text
Jurisdiction C
Load     = 6,800
Capacity = 12,000
Utilization = 57%

Status = UNDERUTILIZED
```

The dashboard should clearly identify:

```text
OVERLOADED
NORMAL
UNDERUTILIZED
```

---

# 8. Jurisdiction Imbalance Score

Create a metric representing how unevenly traffic is distributed.

One possible implementation:

```text
Imbalance Score =
difference between jurisdiction utilization
and desired network utilization
```

The exact mathematical implementation can be improved during development.

The important objective is:

> Reduce the difference between overloaded and underutilized jurisdictions without simply moving congestion somewhere else.

---

# 9. Digital Twin

The application should visually represent the road network.

Each road should contain information such as:

```text
Road ID
Jurisdiction
Capacity
Current Traffic
Average Speed
Queue Length
Congestion Level
```

Use visual states:

```text
GREEN  → Free-flow
YELLOW → Moderate congestion
ORANGE → Heavy congestion
RED    → Critical congestion
```

The map/network should update when simulation parameters change.

---

# 9A. Location Search & Autocomplete

The system should feel location-aware without requiring a full live map integration.

## Purpose

When a user types a location name (e.g., a locality, road, or junction in Nagpur), the system should **suggest matching locations** as they type — similar to how a search box on a booking site suggests results.

This does **NOT** mean embedding a live Google Maps-style map. It means:

- A search/input field for origin, destination, or "report location"
- As the user types, a dropdown suggests matching **known locations in the simulated network** (jurisdiction names, junction names, road names, landmark names)
- Selecting a suggestion pins that location onto the digital twin (the schematic network diagram from Section 9), not onto a real map

## Data source for suggestions

- Do **not** hardcode every suggestion manually inside the frontend code.
- Instead, generate the location list from a **single structured data file** (e.g., `locations.json`) containing every junction, road, and jurisdiction name in the simulated network, each with an ID.
- The autocomplete component should query this file/dataset, not a static hardcoded array duplicated across components.
- Optional stretch goal: seed this file once using real Nagpur locality/junction names pulled from OpenStreetMap (Nominatim/Overpass API), so the names feel authentic — but the underlying road network graph itself stays the small, controlled simulation described in Section 6. Real names on a controlled graph is different from a fully live real-world map, and is a safe middle ground for a hackathon.

## Example interaction

```text
User types: "Sit..."

Suggestions:
┌─────────────────────────────┐
│ Sitabuldi Junction           │
│ Sitabuldi Main Road          │
│ Sitabuldi (Jurisdiction A)   │
└─────────────────────────────┘
```

Selecting a suggestion should:

1. Highlight that node/road on the digital twin.
2. Show its current jurisdiction, utilization, and status.
3. Allow it to be used as an origin/destination for route comparison, or as the location for an SOS report (see Section 11A).

---

# 10. Peak-Hour Simulation

The primary simulation window should be:

```text
09:00 AM → 12:00 PM
```

Traffic demand should change over time.

Example:

```text
09:00 → Moderate
09:15 → Increasing
09:30 → Heavy
10:00 → Peak
10:30 → Peak
11:00 → Heavy
11:30 → Decreasing
12:00 → Normal
```

The system should allow the user to start/pause/reset the simulation.

Controls:

```text
[▶ START]
[⏸ PAUSE]
[↻ RESET]
```

Also provide:

```text
Traffic Demand: 100%
```

with the ability to test:

```text
80%
100%
120%
150%
```

---

# 11. What-If Scenario Simulator

This should be one of the most important features.

The user should be able to modify the traffic environment and observe the result.

Possible scenario controls:

### Traffic demand

```text
Traffic increase: +20%
```

### Road closure

```text
Close Road R17
```

### Road capacity

```text
Road capacity: -20%
```

### Signal timing

```text
Intersection I7

Current:
NS Green = 45 sec
EW Green = 25 sec
```

Change to:

```text
NS Green = 55 sec
EW Green = 15 sec
```

### Route diversion

```text
Divert 10% traffic from Corridor A → Corridor C
```

The system must then simulate the new scenario.

---

# 11A. SOS Emergency Button (Simulated)

This is a **bonus feature**, built only after the core DETECT → OPTIMIZE → SIMULATE → PROVE loop (Sections 7–18) is fully working. It reuses the existing optimization engine with a different objective, rather than being a separate subsystem.

## Important scope boundary

This feature is a **simulated emergency-response scenario inside the digital twin.** It must NOT be presented, described, or implemented as a real emergency dispatch system, and it does not contact real emergency services. This distinction should be stated clearly during the demo so judges don't mistake it for an actual public-safety integration.

## What it does

1. A visible **SOS button** on the dashboard.
2. Clicking it lets the user select a location using the Section 9A autocomplete (or click a node on the digital twin).
3. The system marks a simulated incident at that location.
4. The optimization engine recalculates the fastest route to that location for a simulated emergency vehicle, factoring in **current simulated congestion** (not just shortest distance).
5. The system proposes a temporary "green corridor": signal-timing overrides along that route (reusing the Section 11 signal-timing mechanic).
6. Clicking `[ SIMULATE EMERGENCY RESPONSE ]` shows a before/after, same pattern as Section 18:

```text
                BEFORE       AFTER (corridor active)

Route ETA       9.4 min      5.1 min
Signals crossed  6 (mixed)    6 (green priority)
Corridor delay   High         Low
```

## What NOT to build

- No real GPS tracking of real vehicles.
- No integration with actual police/ambulance/fire dispatch systems.
- No claim that this affects real traffic lights.
- Do not let this feature consume time needed for the core jurisdiction-imbalance flow — it is an extension of the What-If Simulator (Section 11), not a new pillar of the project.

## Why it's worth including

It reuses infrastructure you're already building (routing + congestion-aware pathfinding + signal-timing overrides), gives judges a second concrete "wow" demo moment, and shows the platform has value beyond routine traffic balancing — but only add it once the core loop is reliable.

---

# 12. Optimization Engine

The optimizer should determine the best traffic-management action.

Potential actions:

- Route diversion
- Signal timing modification
- Traffic redistribution
- Corridor prioritization
- Capacity-aware routing
- Entry-flow adjustment

The optimization objective should consider multiple factors:

```text
Optimization Cost =
Travel Time
+ Congestion Penalty
+ Queue Penalty
+ Jurisdiction Imbalance Penalty
```

Conceptually:

```text
Minimize:

Total Travel Time
+
Congestion
+
Jurisdiction Imbalance
+
Queue Length
```

Subject to:

- Road capacity constraints
- Signal constraints
- Traffic conservation
- Jurisdiction boundaries
- Realistic traffic-flow limits

---

# 13. Cross-Jurisdiction Route Optimization

FindAura should not always select the shortest route.

Example:

```text
Origin
  │
  ├──────────── Route A ────────────┐
  │                                 │
  │                         Jurisdiction B
  │                              🔴 150%
  │
  └──────────── Route B ────────────┐
                                    │
                            Jurisdiction C
                                 🟢 55%
                                    │
                                Destination
```

Route A may be shorter.

But if it sends additional traffic into an already overloaded jurisdiction, FindAura may recommend Route B.

This is a core differentiating concept.

---

# 14. Authority Coordination

The system should model different planning authorities.

Instead of optimizing each jurisdiction independently:

```text
Authority A
     │
     ↓
Local optimization
     │
     ↓
Congestion moves to B
```

FindAura should perform:

```text
Authority A ─────┐
                 │
Authority B ─────┼──→ CITY-WIDE OPTIMIZER
                 │
Authority C ─────┘
                       ↓
                Coordinated Strategy
```

The goal is:

> **Global optimization instead of isolated local optimization.**

This directly addresses the problem statement.

---

# 15. Congestion Propagation

The system should attempt to show where congestion is likely to spread.

Example:

```text
09:00

Junction A
   🔴
   │
   ↓

09:10

Road A → Road B
          🔴
          │
          ↓

09:20

Jurisdiction B
       🔴
       │
       ↓

09:30

City Corridor
       🔴
```

The system can display:

> **"Congestion at Junction A may overload Corridor B within the next 15 minutes."**

This turns FindAura from a purely reactive system into a **predictive decision-support system**.

---

# 16. Main Dashboard

The dashboard should not look like a generic AI-generated admin panel.

It should feel like a **traffic control room / digital twin interface**.

Suggested layout:

```text
┌─────────────────────────────────────────────────────┐
│ FINDAURA                         PEAK HOUR: 09:35  │
├────────────────────────────┬────────────────────────┤
│                            │                        │
│                            │ JURISDICTION STATUS   │
│       DIGITAL TWIN         │                        │
│          MAP               │ A   78%    🟢         │
│                            │ B  142%    🔴         │
│    🟢────🔴────🟡          │ C   64%    🟢         │
│         │                  │                        │
│    🟢────┼────🔴           │ IMBALANCE: HIGH       │
│         │                  │                        │
│    🟡────🟢                │                        │
│                            │                        │
├────────────────────────────┴────────────────────────┤
│ AVG SPEED │ DELAY │ QUEUE │ IMBALANCE │ VEHICLES   │
│  24 km/h  │ 4.8m  │ 1.2km │    38%    │ 18,420     │
├─────────────────────────────────────────────────────┤
│ [ SIMULATE ] [ OPTIMIZE ] [ COMPARE ] [ RESET ]    │
└─────────────────────────────────────────────────────┘
```

---

# 17. AI Decision Support Panel

The application should contain a recommendation panel.

Example:

```text
🚨 TRAFFIC ALERT

Jurisdiction B is overloaded by 42%.

Primary cause:
• Corridor R17
• Junction J8
• High inflow from Jurisdiction A

────────────────────────────

🤖 FINDAURA RECOMMENDS

1. Divert 11% traffic to Corridor C
2. Increase J8 north-south green time by 10 sec
3. Reduce inflow toward R17 during peak period

────────────────────────────

EXPECTED IMPACT

Average delay       ↓ 24%
Maximum queue       ↓ 38%
Jurisdiction B      ↓ 31%
Network travel time ↓ 12%

[ SIMULATE RECOMMENDATION ]
```

The AI should explain **why** it made the recommendation.

Do not build a meaningless chatbot.

The "AI" should primarily provide **decision support based on actual simulation/optimization results**.

---

# 18. Before vs After Comparison

This is essential for the hackathon demo.

Before optimization:

```text
Jurisdiction A    82%
Jurisdiction B   148% 🔴
Jurisdiction C    57%

Average Delay     6.2 min
Max Queue         1.8 km
```

After optimization:

```text
Jurisdiction A    78%
Jurisdiction B    96%
Jurisdiction C    74%

Average Delay     4.1 min
Max Queue         1.1 km
```

Display the improvement visually.

Example:

```text
Average Delay

BEFORE  ████████████████████  6.2 min
AFTER   █████████████          4.1 min

Improvement: 33.9%
```

The judge should immediately understand the value.

---

# 19. Key Metrics

The dashboard should track:

### Network metrics

- Total vehicles
- Average speed
- Average travel time
- Total delay
- Total queue length

### Jurisdiction metrics

- Traffic load
- Road capacity
- Utilization
- Congestion score
- Inflow
- Outflow

### Optimization metrics

- Delay reduction
- Queue reduction
- Travel-time reduction
- Imbalance reduction
- Number of interventions

---

# 20. Example Demo Scenario

The main hackathon demo should follow this exact story.

## Step 1 — Start Simulation

```text
Time: 09:00 AM
Traffic: Normal
```

## Step 2 — Increase Traffic

```text
Traffic demand: +25%
```

At approximately 09:30:

```text
Jurisdiction B → 142%
```

The system raises an alert.

---

## Step 3 — Detect Cause

FindAura identifies:

```text
Primary bottleneck:
Junction J8

Primary corridor:
R17

Cause:
High inflow from Jurisdiction A
```

---

## Step 4 — Predict

System estimates:

```text
If no intervention:

10 minutes → R17 critical
20 minutes → Jurisdiction B severe
30 minutes → downstream corridor congestion
```

---

## Step 5 — Optimize

FindAura proposes:

```text
1. Divert 11% traffic to Corridor C
2. Modify J8 signal timing
3. Reduce traffic entering R17
```

---

## Step 6 — Simulate

Click:

```text
[ SIMULATE OPTIMIZATION ]
```

---

## Step 7 — Prove

Show:

```text
             BEFORE       AFTER

Zone B       142%         96%
Delay        6.2 min      4.1 min
Queue        1.8 km       1.1 km
Avg Speed    18 km/h      25 km/h

Imbalance    41%          17%
```

Then show:

> **FindAura reduced network-wide congestion while preventing traffic from simply shifting to another jurisdiction.**

---

# 21. Technology Guidance

The implementation should prioritize reliability over unnecessary complexity.

Possible stack:

### Frontend

- React
- TypeScript
- Tailwind CSS
- Map visualization library
- Charting library

### Backend

- Python / FastAPI

or

- Node.js

### Simulation

Possible approaches:

- Custom graph-based simulation
- NetworkX
- SUMO if the team has sufficient time
- Custom discrete-time traffic model

### Optimization

Start with:

- Rule-based optimization
- Graph algorithms
- Queue-based optimization
- Shortest-path with congestion penalties

Then add more advanced optimization only if it is actually working.

---

# 22. Important Development Principle

### Do not over-engineer the prototype.

A working simulation with convincing metrics is more valuable than an unfinished "AI traffic model."

Priority:

```text
WORKING SIMULATION
       ↓
ACCURATE METRICS
       ↓
OPTIMIZATION
       ↓
BEFORE/AFTER PROOF
       ↓
VISUAL POLISH
       ↓
ADVANCED AI
```

Not:

```text
AI chatbot
↓
Fancy animations
↓
Huge map
↓
No actual simulation
```

---

# 23. Features NOT to Prioritize

Do not spend significant development time on:

### ❌ Generic chatbot

It doesn't solve the core problem.

### ❌ Parking as the main feature

Parking can influence traffic demand, but it is not the central problem.

### ❌ Generic route planner

Shortest-path routing alone is not enough.

### ❌ Fake AI

Do not claim machine learning if the system is actually using hardcoded rules.

### ❌ Huge real-world map

A smaller, controlled simulation is preferable.

### ❌ Excessive animations

The interface should communicate traffic information clearly rather than look like a gaming website.

---

# 24. UI/UX Requirements

The current website should be redesigned if it looks like a generic AI-generated dashboard.

The visual language should communicate:

> **Smart City Traffic Control Room**

Use:

- Dark/light professional control-room aesthetic
- Strong map visualization
- Clear traffic states
- Large KPI cards
- Real-time simulation timeline
- Before/after comparison
- Alert system
- Recommendation panel
- Interactive scenario controls

Avoid:

- Excessive gradients
- Random glowing cards
- Generic "AI-powered" badges
- Unnecessary glassmorphism
- Excessive rounded cards
- Stock AI illustrations
- Fake statistics
- Decorative elements that don't communicate information

Every major UI element should have a functional purpose.

---

# 25. AI DEVELOPMENT INSTRUCTIONS

When an AI coding agent such as Antigravity works on this project, it must follow this workflow.

## Phase 1 — Inspect

Before changing anything:

1. Inspect the entire repository.
2. Understand the current architecture.
3. Run the existing application.
4. Test all existing features.
5. Identify broken functionality.
6. Identify fake/mock functionality.
7. Identify UI/UX problems.
8. Identify missing core functionality.

Do not immediately rewrite the project.

---

## Phase 2 — Audit

Create a clear audit containing:

```text
WORKING
├── Feature 1
├── Feature 2
└── Feature 3

BROKEN
├── Feature 1
└── Feature 2

MOCKED
├── Feature 1
└── Feature 2

MISSING
├── Feature 1
├── Feature 2
└── Feature 3

UI PROBLEMS
├── Problem 1
├── Problem 2
└── Problem 3
```

---

## Phase 3 — Implement Core System

Implement in this order:

```text
1. Road network
2. Jurisdictions
3. Traffic simulation
4. Congestion calculation
5. Jurisdiction imbalance
6. Digital twin visualization
7. Optimization engine
8. What-if scenarios
9. Before/after comparison
10. Decision-support panel
11. UI polish
```

---

## Phase 4 — Test

After every major implementation:

1. Start the application.
2. Test the feature manually.
3. Check console errors.
4. Check API failures.
5. Test edge cases.
6. Verify calculations.
7. Verify that UI values correspond to simulation data.
8. Ensure buttons actually perform their stated actions.

Do not mark a feature complete merely because the UI exists.

---

# 26. Definition of Done

FindAura should be considered functional only when the following flow works end-to-end:

```text
START SIMULATION
      ↓
Traffic increases
      ↓
Congestion develops
      ↓
Jurisdiction imbalance detected
      ↓
Cause identified
      ↓
Future congestion predicted
      ↓
Optimization generated
      ↓
User clicks SIMULATE
      ↓
Optimized scenario runs
      ↓
Metrics update
      ↓
BEFORE vs AFTER displayed
```

If this entire flow works reliably, the project has a strong hackathon foundation.

---

# 27. Final Product Positioning

### One-line pitch

> **FindAura is a jurisdiction-aware traffic digital twin that detects cross-authority traffic imbalance, predicts congestion propagation, and simulates coordinated interventions to optimize city-wide traffic flow.**

### Short pitch

> **Instead of optimizing roads in isolation, FindAura optimizes traffic across jurisdiction boundaries. It simulates peak-hour conditions, detects overloaded authorities, identifies the cause, recommends coordinated interventions, and proves their impact through before-and-after simulation.**

### Core tagline

> **SIMULATE → OPTIMIZE → PROVE**

---

# 28. Ultimate Product Goal

The final product should make a judge understand this within **30 seconds**:

```text
        TRAFFIC PROBLEM
              ↓
     ┌──────────────────┐
     │ FINDAURA         │
     │ DIGITAL TWIN      │
     └────────┬─────────┘
              ↓
      DETECT IMBALANCE
              ↓
      FIND ROOT CAUSE
              ↓
       PREDICT SPREAD
              ↓
    COORDINATE AUTHORITIES
              ↓
       OPTIMIZE TRAFFIC
              ↓
        RUN SIMULATION
              ↓
       BEFORE → AFTER
              ↓
       PROVEN IMPROVEMENT
```

**The project should not merely tell authorities that traffic is bad.**

It should answer:

> **Where is the imbalance? Why is it happening? What will happen next? What should each authority do? And does the proposed intervention actually improve the network?**

That is the complete FindAura concept.

---

# 29. Honest Opinion & Feasibility Notes (Read Before Building)

This section is deliberately candid, for the team's own planning — not for the pitch deck.

## Strengths

- The jurisdiction-imbalance framing is a real differentiator. Most competing teams will build a generic traffic dashboard or predictor; this project answers the actual problem statement (cross-authority imbalance), not a nearby-but-wrong problem.
- The DETECT → OPTIMIZE → SIMULATE → PROVE story is an excellent demo narrative — concrete, numeric, memorable.
- Sections 22–23 (don't over-engineer, don't fake AI) are the most valuable instructions in this entire document. Keep them; they will save the project from the most common hackathon failure mode: a flashy but non-functional demo.

## Risks — be honest about these internally

1. **Scope is still large for a typical 24–48 hour hackathon window.** The full feature set (multi-jurisdiction sim, imbalance engine, prediction, optimizer, what-if controls, SOS, autocomplete, before/after, control-room UI) is a multi-week product spec compressed into a hackathon. Build strictly in the Section 25 Phase 3 order and treat everything after "before/after comparison" as optional.
2. **"Prediction" needs to be real, even if simple.** A scripted "10 min → critical" string is exactly the kind of "fake AI" Section 23 warns against. Use a real (if basic) extrapolation — e.g., linear/exponential trend on current inflow-outflow deltas — so that when a judge asks "how does this work," the answer is truthful.
3. **The imbalance score formula must be finalized early**, not left as "can be improved during development" (Section 8). It's described as "the heart of the project" — it should not still be undefined a few hours before the demo.
4. **Do not let SOS or autocomplete delay the core loop.** Both are good additions, but only after Sections 7–18 work end-to-end and reliably. A working core with no SOS beats a half-working core with a flashy SOS button.
5. **Location autocomplete is low-risk and worth doing early** — it's a small, contained feature that makes the whole product feel more real to judges, and it doesn't require live external traffic data (see point 6).
6. **Avoid real live traffic data feeds for this hackathon.** True live traffic APIs are rate-limited, often paid, and risk breaking mid-demo. The recommended approach (Section 9A) — a real, static list of Nagpur-style location names layered on top of your own controlled, simulated traffic engine — gives 90% of the "this feels real" effect without the reliability risk of a live external dependency failing on stage.

## Bottom line

This is a strong, well-differentiated idea with a genuine risk of over-scoping. The single biggest thing the team can do to improve its odds is agree, before writing code, on exactly which slice of this document is the "must-have demo path" versus "nice-to-have if time remains" — and hold that line under time pressure.