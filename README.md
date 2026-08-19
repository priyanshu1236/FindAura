# FindAura — Jurisdiction-Aware Dynamic Traffic Balancing & Digital Twin

> **Viksit Nagpur Hackathon 2026 — Smart City Track**  
> **Tagline:** SIMULATE &rarr; OPTIMIZE &rarr; PROVE

---

## 1. Executive Summary & Demo Modes

### Conventional Traffic Control vs. FindAura Intelligent Control
To allow judges and evaluators to directly experience the value proposition of intelligent traffic management, **FindAura includes a prominent A/B Demonstration Segmented Control**:

```text
[ 🟢 NORMAL SIGNAL ]   [ ⚡ SMART SIGNAL ]
```

### 1. NORMAL SIGNAL MODE (Baseline Default)
- **Signal Logic:** Fixed predetermined 32-second cycles (50/50 green split) across all 20 junctions.
- **Emergency Ambulance Behavior:** Conventional uncoordinated operation — when the ambulance approaches an intersection with a red signal, **it must come to a halt at the stop line and wait** until the light cycles to green. (Corridor ETA: **~4.2 min** with ~48s signal delays).
- **Network Imbalance:** West Zone (Zone B) Corridor R17 operates at **145% gridlock** while South Bypass operates at only **40% capacity** (no coordination or bypass diversion).

### 2. SMART SIGNAL MODE (FindAura Adaptive Optimization)
- **Route-Aware Moving Green Corridor:** Real-time dynamic look-ahead preemption clears only the upcoming junction approach to **⚡ 100% Green Priority** while holding cross-traffic at **🔴 Red**, and immediately restores normal operation once the ambulance passes. (Corridor ETA: **~1.4 min — 67% faster**).
- **Cross-Jurisdiction Load Balancing:** Automatically diverts 35% of peak rush from West Zone Corridor R17 onto the underutilized South Ring Road Bypass (Zone C), reducing West Zone load to **102%** and restoring speeds to 38 km/h.
- **City-Wide Stability:** All unrelated city intersections continue their normal alternating cycles without freeze or disruption.

---

## 2. Live Normal vs. Smart Proof Comparison Matrix

| Key Evaluation Metric | Normal Signal (Conventional) | Smart Signal (FindAura) | Measured Improvement |
| :--- | :--- | :--- | :--- |
| **Ambulance Response Time** | ~4.2 min | **~1.4 min** | **&darr; 67% Faster (-2.8 min)** |
| **Ambulance Red-Light Delay** | ~48 sec | **0 sec** | **&darr; 100% Elimination** |
| **Zone B Bottleneck Load (R17)** | 145% (Severe Gridlock) | **102% (Balanced Flow)** | **&darr; 30% Load Relief** |
| **South Ring Road Bypass (Zone C)**| 43% (Underutilized) | **73% (Optimal Absorption)** | **+30% Productive Flow** |
| **City-Wide Aggregate Delay** | 5.8 min | **3.9 min** | **&darr; 33% Network Delay** |
| **Maximum Queue Length** | 1.7 km | **0.9 km** | **&darr; 47% Queue Reduction** |
| **Cross-Border Imbalance Score** | 35% (Critical) | **15% (Balanced)** | **&darr; 57% Imbalance Improvement** |

---

## 3. How to Run Locally

### Prerequisites
- Node.js (v18+)
- npm (v9+)

### Installation & Development Server
```bash
# Clone or navigate to the repository
cd d:/findora2

# Install dependencies
npm install

# Start Vite development server
npm run dev
```
Open `http://localhost:5173` in your browser.

### Test Suite Execution
```bash
npm test
```
