# 🎬 Demo Guide — wiremock-demo

> **This is your presenter's cheat sheet.** Everything you need to demo this project to someone in under 10 minutes. Read this the morning before a demo and follow it top to bottom.

---

## Prerequisites — What Must Be Installed on the Demo Machine

| Software | Why needed | How to check | How to install |
|---|---|---|---|
| **Docker** (Desktop or Colima) | Runs all containers | `docker --version` | [docker.com](https://www.docker.com) or `brew install colima` |
| **docker compose** | Orchestrates multi-container setup | `docker compose version` | `brew install docker-compose` then `mkdir -p ~/.docker/cli-plugins && ln -sfn /opt/homebrew/opt/docker-compose/bin/docker-compose ~/.docker/cli-plugins/docker-compose` |
| **curl** | Used in the test script | `curl --version` | Built into macOS |
| **python3** | Parses JSON responses in test script | `python3 --version` | Built into macOS |

> ⚠️ **If using Colima**, make sure it is running before you start: `colima start --runtime docker`

---

## Before the Demo — One-Time Setup

Run this **before your audience arrives**. It downloads dependencies and builds Docker images. It takes 3–5 minutes the first time but only seconds on repeat runs.

```bash
# 1. Clone the project
git clone <repo-url> wiremock-demo
cd wiremock-demo

# 2. Pre-build both images so there is no waiting during the demo
docker compose -f docker-compose.without-mock.yml build
docker compose -f docker-compose.with-mock.yml build

# 3. Verify images are ready
docker images | grep wiremock-demo
```

Expected output from step 3:
```
wiremock-demo-product-service   latest   ...
wiremock-demo-chaos-server      latest   ...
```

You are ready. Shut everything down and wait for your audience.

```bash
docker compose -f docker-compose.without-mock.yml down 2>/dev/null
docker compose -f docker-compose.with-mock.yml down 2>/dev/null
```

---

## The Demo — Step by Step

Open **two terminal windows** side by side. Use one for commands, one to show logs if needed.

---

### 🗣️ Opening Line (say this)

> *"Almost every modern application calls APIs it doesn't own — payment vendors, inventory systems, review platforms. In development, those vendor APIs are unreliable: they go down, they're slow, they return different data on every call. I'm going to show you what that looks like — and then show you a clean solution."*

---

### Step 1 — Show the Project Structure (30 seconds)

```bash
ls -1
```

Point out three things:
- `product-service/` — the Spring Boot app that calls three external APIs
- `chaos-server/` — simulates unreliable vendor APIs (failures, delays, random data)
- `wiremock-stubs/` — pre-packaged stub files that replace the chaos server

```bash
# Show the stub files — this is the whole solution in two lines
ls wiremock-stubs/mappings/
ls wiremock-stubs/__files/
```

> *"Those JSON files in* `wiremock-stubs/` *are the entire solution. Version-controlled, auto-loaded, identical on every machine. We'll come back to that."*

---

### Step 2 — Start World 1: The Problem 🔴 (1 minute)

```bash
docker compose -f docker-compose.without-mock.yml up -d
```

Wait for it to say `Started`. Then:

```bash
./test.sh
```

While it runs, narrate what's happening:

> *"The product service is calling three vendor APIs. Each call goes through the chaos server — which randomly returns 500 errors, randomly delays by 2–4 seconds, and returns different data every time."*

Watch the output together. Point out:
- The ❌ lines — these are vendor outages (HTTP 500) and timeouts
- The slow ✅ lines with high milliseconds — vendor latency
- The changing prices across successful calls — unstable sandbox data

> *"If you ran your CI pipeline against this, it would fail randomly. You can never write* `assert price == $X` *because the price changes every call. This is what working against real vendor sandboxes feels like."*

Run `./test.sh` a second time to show the results are completely different.

---

### Step 3 — Switch to World 2: The Solution 🟢 (1 minute)

```bash
docker compose -f docker-compose.without-mock.yml down
docker compose -f docker-compose.with-mock.yml up -d
```

```bash
./test.sh
```

Let the output speak for itself. Then say:

> *"15 out of 15. Same price every time. Under 50 milliseconds every time. Run it again — identical results. The product service code didn't change at all. The only thing that changed is the infrastructure it points to."*

Run `./test.sh` a second time to prove it.

---

### Step 4 — Show the Stub Files (2 minutes — the key insight)

Open one stub mapping:

```bash
cat wiremock-stubs/mappings/pricing.json
```

> *"This is all a stub is. Two things: what request to intercept, and what to return. No code. No framework. Plain JSON."*

Open the response body:

```bash
cat wiremock-stubs/__files/pricing-response.json
```

> *"The response body is a separate file. This is where the* `$26.99` *comes from. Every call to* `/pricing/P001` *gets this exact file back."*

Show how it plugs into Docker Compose:

```bash
grep -A5 "volumes" docker-compose.with-mock.yml
```

> *"WireMock scans that* `mappings/` *directory at startup. No setup script. No POST requests. No documentation that says 'remember to configure WireMock first'. The stubs are just there — because they're files in the repository."*

---

### Step 5 — The Takeaway (30 seconds)

> *"The reason this matters is that these stub files are version-controlled, just like application code. Clone this repo on any machine, run* `docker compose up`*, and you get the exact same mock behaviour. The same stubs on your laptop, in CI, in staging, on a new developer's machine on their first day — with nothing to set up.*
>
> *This is what* `boost-wiremockpod` *does at AstraZeneca — but instead of volume-mounting the stubs, they bake them into the Docker image itself. Same idea, deployed as a Kubernetes pod that every microservice in the cluster can call."*

---

## Cleanup After the Demo

```bash
docker compose -f docker-compose.with-mock.yml down
```

---

## Troubleshooting on the Day

| Problem | Fix |
|---|---|
| `docker: command not found` | Install Docker Desktop or start Colima: `colima start` |
| `docker compose: unknown command` | Install plugin: `brew install docker-compose` then link it (see prerequisites) |
| `Service did not start in time` | Spring Boot is still booting. Wait 10 more seconds and re-run `./test.sh` |
| All 15 calls pass even on chaos-server | Bad luck — the chaos is random. Run `./test.sh` again. You'll see failures. |
| `Cannot connect to Docker daemon` | Start Docker Desktop or run `colima start --runtime docker` |
| Port 8080 already in use | Stop whatever is on port 8080: `lsof -ti:8080 \| xargs kill -9` |

---

## Quick Commands Reference

```bash
# Start World 1 (chaos — shows the problem)
docker compose -f docker-compose.without-mock.yml up -d

# Start World 2 (WireMock — shows the solution)
docker compose -f docker-compose.without-mock.yml down
docker compose -f docker-compose.with-mock.yml up -d

# Run the test (works against both worlds)
./test.sh

# Stop everything
docker compose -f docker-compose.with-mock.yml down

# Check what's running
docker compose -f docker-compose.without-mock.yml ps
docker compose -f docker-compose.with-mock.yml ps

# View product service logs
docker logs wiremock-demo-product-service-1 -f

# View chaos server logs (shows each request it handled)
docker logs wiremock-demo-chaos-server-1 -f

# View WireMock logs
docker logs wiremock-demo-wiremock-1 -f

# Call the API manually
curl -s http://localhost:8080/products/P001 | python3 -m json.tool

# List active WireMock stubs (World 2 only)
curl -s http://localhost:9090/__admin/mappings | python3 -m json.tool
```

