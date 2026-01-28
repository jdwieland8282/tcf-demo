# TCF (IAB v2) + Prebid.js Demo (React + TypeScript + Vite)

This repo shows how Prebid.js behaves with **IAB TCF v2** consent on/off using a simple stub CMP (`__tcfapi`).  
You can run it locally and flip consent to see how bids, user IDs, and rendering change.

> ⚠️ Tip: Disable any ad blockers for `localhost` so requests aren’t silently blocked.

---

## Quick Start

### Prereqs
- **Git**
- **Node.js 18+** (recommended)
- **macOS/Linux** (Bash). On Windows, use **WSL** or **Git Bash**.

### 1) Clone
```bash
git clone https://github.com/jdwieland8282/tcf-demo.git
cd tcf-demo
```

### 2) rundemo
```bash
./run_demo.sh
```