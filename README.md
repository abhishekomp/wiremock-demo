# 🛍️ wiremock-demo

> A complete, runnable story about one of the most common and most frustrating problems in modern software development — and a clean, elegant solution to it.

---

## Table of Contents

1. [Start Here — The Problem This Demo Is About](#1-start-here--the-problem-this-demo-is-about)
2. [The Application: A Product Details Service](#2-the-application-a-product-details-service)
3. [The Real Pain — What Life Looks Like Without a Solution](#3-the-real-pain--what-life-looks-like-without-a-solution)
4. [How Teams Usually Cope — And Why It Is Not Enough](#4-how-teams-usually-cope--and-why-it-is-not-enough)
5. [The Insight That Changes Everything](#5-the-insight-that-changes-everything)
6. [The Chaos Server — Making the Problem Visible](#6-the-chaos-server--making-the-problem-visible)
7. [The Two Worlds](#7-the-two-worlds)
8. [Prerequisites](#8-prerequisites)
9. [Demo — Step by Step](#9-demo--step-by-step)
10. [Why This Works — The Key Mechanics](#10-why-this-works--the-key-mechanics)
11. [Project Structure](#11-project-structure)
12. [Adding a New Product](#12-adding-a-new-product)
13. [Taking This Further — From Demo to Production](#13-taking-this-further--from-demo-to-production)

---

## 1. Start Here — The Problem This Demo Is About

Almost every modern software application is an **integration application**. It does not stand alone. It calls other services. It depends on APIs it does not own, operated by teams it cannot control, running on infrastructure it cannot see.

This is the normal state of enterprise software in 2026. Microservices. Third-party vendors. SaaS platforms. Payment gateways. Inventory systems. Review engines. Authentication providers. Data enrichment APIs. The list grows with every new feature.

And for the most part, this works well — in production.

The problem appears the moment a developer sits down to write code.

### The fundamental tension

To build a feature that calls an external API, you need that API to be:
- **Available** — so you can run your code and see it work
- **Populated with the right data** — so your code exercises the logic you actually care about
- **Consistent** — so your automated tests can assert specific values
- **Fast** — so your development feedback loop is tight
- **Safe** — so you cannot accidentally create real records, charge real accounts, or touch real users

Real external APIs — especially vendor sandboxes and test environments — satisfy exactly **none** of these requirements reliably.

This creates a situation that every developer on every integration team recognises: **you are writing software against something you cannot control, cannot predict, and cannot trust**.

This demo is about that problem. And about a solution that is simpler than most people expect.

---

## 2. The Application: A Product Details Service

To make the problem concrete and relatable, this demo uses a **Product Details Service** — a Spring Boot microservice that aggregates data from three external vendor APIs and returns a unified product response.

```
User opens a product page
            │
            ▼
  GET /products/P001          ← your service
            │
            ├──► GET /pricing/P001    ──►  Pricing Vendor
            │                               (a third-party pricing engine)
            │
            ├──► GET /inventory/P001  ──►  Inventory System
            │                               (a third-party warehouse platform)
            │
            └──► GET /reviews/P001    ──►  Reviews Platform
                                            (a third-party review aggregator)
                      │
                      ▼
            {
              "productId":     "P001",
              "name":          "Wireless Headphones Pro",
              "price":         26.99,
              "discount":      "10% off",
              "stockCount":    142,
              "warehouse":     "London-UK",
              "available":     true,
              "averageRating": 4.5,
              "reviewCount":   328,
              "topReview":     "Excellent sound quality..."
            }
```

Your service owns **none** of this data. Every field in that response came from an external system. If any one of those three systems fails, your service fails. If any one returns unexpected data, your response is wrong.

Your service is entirely at the mercy of three vendors it does not own.

---

## 3. The Real Pain — What Life Looks Like Without a Solution

This section is the most important one in this document. Before you see the solution, you need to feel the problem — not as a list of bullet points, but as a sequence of real situations that happen to real developers on real teams.

---

### Monday morning. The vendor sandbox is down.

You have spent the weekend thinking through a new feature. Monday morning you open your laptop, write the first version of the code, and try to run it. Your service calls the Pricing Vendor API. You get:

```
HTTP 500 Internal Server Error
{"error": "Service temporarily unavailable"}
```

You check Slack. The pricing vendor had a "planned maintenance window" overnight that ran over. It will be back up "in a few hours".

You switch to something else. Two hours later you try again. It works. But you have lost half your morning — not because of anything you did wrong, but because a third party you depend on decided to take their server offline.

This happens regularly. Vendor sandboxes have maintenance windows. They have unexpected outages. They have infrastructure incidents that nobody tells you about until you ask why things are broken.

> **The cost:** Every time a vendor sandbox is down, every developer who depends on it loses time. Multiply by the number of developers, multiply by the number of vendors, multiply by how often it happens. The aggregate is enormous — and entirely invisible in sprint metrics.

---

### Tuesday afternoon. The sandbox has the wrong data.

The sandbox is up. You send your request for product `P001`. The inventory API returns 0 units in stock. But the feature you are building specifically handles the "low stock" warning between 1 and 10 units. You need test data with stockCount of 3, not 0.

You cannot change the sandbox data yourself — it is a vendor-managed system. You raise a support ticket asking for the test data to be updated. Estimated response time: 2–3 business days.

You cannot finish the feature until the data is right. You park it and pick up something else.

Meanwhile, a colleague on another team ran their test earlier today and it passed. Tomorrow you check: now the inventory shows 847 units. Someone else updated the sandbox overnight for their own test. Your support ticket is still open.

> **The cost:** You do not own the sandbox. Whoever last touched it defines the data everyone else gets. The sandbox is a shared, mutable resource — and shared mutable state is the enemy of reliable software development.

---

### Wednesday. The CI pipeline starts failing randomly.

Your feature is finished and merged. The CI pipeline runs on every commit. Sometimes it passes. Sometimes it fails with:

```
AssertionError: expected stockCount to be 142, got 0
```

You investigate. The inventory sandbox returns different values depending on what other teams have done to it since the last run. Your assertion `stockCount == 142` is wrong — not because 142 is the wrong number, but because the sandbox does not guarantee that number will be there.

You remove the assertion and replace it with a less specific check. Then the reviews API starts returning a different rating average. You weaken that assertion too. And the pricing API starts returning different discount values on different days. You remove that assertion as well.

Your test suite is slowly losing all its teeth. It is running green, but it is not actually catching anything anymore.

> **The cost:** A CI pipeline that produces non-deterministic results trains your team to distrust it. Developers start re-running failures to see if they "just pass on the next run". The CI pipeline — which should be your fastest, most reliable quality gate — becomes background noise.

---

### Thursday. A demo breaks five minutes before it starts.

You have a product demo with a group of stakeholders. You rehearsed it yesterday. Everything looked perfect.

This morning, another team ran a load test against the shared pricing sandbox and corrupted some test records. Five minutes before your demo, you open the product page and see: price `$0.00`, discount `null`, stock count `-1`.

You scramble. You try to fix the data. You cannot access the vendor admin panel. You try to reach someone who can. The meeting is starting.

> **The cost:** This is not just a frustrating afternoon. This is a credibility problem. The product looks broken in front of the people who decide whether it gets funded. The team looks unprepared. And the root cause is not your code — it is shared infrastructure you were never supposed to depend on for a demo.

---

### Friday. A new developer joins the team.

They clone the repository, follow the setup guide, and try to run the integration tests. They cannot. The pricing vendor sandbox requires a separate account. The reviews platform requires a VPN configuration that is not documented. The inventory API requires a token that expired six months ago and nobody updated the documentation.

It takes them three days to get a working local development environment. Three days of onboarding time spent not on your product, but on fighting vendor access credentials and undocumented setup steps.

> **The cost:** Onboarding friction multiplies with every external dependency you add. The more vendors, the more accounts, the more tokens, the more VPN configs, the more undocumented setup steps. Every new team member pays this cost on their first week.

---

### The pattern

Every one of these situations shares the same root cause:

> **Your development and test environments depend on infrastructure you do not own, cannot control, and cannot make reliable.**

The vendor sandbox is not a development tool built for your team. It is a shared resource built for vendor testing. You are a secondary customer of it, and you are treated as such.

Until you take back control of your own test environment, these problems never go away. They just become background noise — accepted as the cost of working with external APIs.

---

## 4. How Teams Usually Cope — And Why It Is Not Enough

When developers hit these problems, they find workarounds. Here are the most common ones, and why each falls short.

### Workaround 1: Run tests only against the live sandbox

The simplest approach. Just point your tests at the vendor sandbox and accept the flakiness.

**Why it fails:** You have already read section 3. The sandbox is unreliable, the data is unstable, the CI pipeline becomes non-deterministic, and every developer is at the mercy of whatever state the sandbox is currently in.

### Workaround 2: Use unit-test mocks (Mockito, unittest.mock, etc.)

Mock the external API calls inside your unit tests using a framework like Mockito. The test never makes a real HTTP call — it just returns a pre-defined object.

```java
when(pricingClient.getPrice("P001")).thenReturn(new PricingResponse(26.99, "USD", 10));
```

**Why it falls short:** This tests whether your Java code handles the response object correctly. It does not test whether your HTTP configuration is correct, whether your JSON deserialisation handles the actual response shape, whether your timeout settings work, whether your error handling covers real 500 responses, or whether the URL you are calling actually exists. Unit-test mocks bypass the entire HTTP layer. They are valuable — but they are not integration testing.

### Workaround 3: Spin up WireMock locally before running tests

Start WireMock on your laptop, manually POST stub definitions to it, then run your tests against it.

```bash
curl -X POST http://localhost:8080/__admin/mappings \
  -d '{"request": {"url": "/pricing/P001"}, "response": {"status": 200, "body": "..."}}'
```

**Why it falls short:** You have to do this every time WireMock restarts. You have to do it on every developer's machine. You have to do it in CI. You have to keep the stub definitions in sync across all these environments — by hand. There is no single source of truth. The stubs will drift. One environment will have 10 stubs, another will have 8, a third will have 10 but with a bug in one of them.

This is the "shared mutable sandbox" problem — but now self-hosted. You have traded one vendor's instability for your own team's configuration drift.

---

## 5. The Insight That Changes Everything

Every workaround in section 4 fails for the same underlying reason: the stub definitions are **configuration** — something you set up in each environment at runtime, manually, separately, with no guarantee of consistency.

The insight that breaks this pattern is simple:

> **Treat your stubs as code. Not as configuration.**

Code is version-controlled. Code is committed to Git. Code travels with the project. Code is the same on every developer's machine, in every CI pipeline, in every environment. When you clone a repository, you get the code. You do not have to do anything extra.

If your stub definitions are JSON files committed to Git, and if those files are automatically loaded by WireMock at startup — then every environment that pulls your repository and starts your containers gets the exact same mock behaviour. Instantly. Without any setup step. Without any manual POST request. Without any documentation that says "remember to configure WireMock before you run the tests".

This is not a new idea. It is the same principle that `package.json` brought to JavaScript dependencies, that `pom.xml` brought to Java dependencies, that `requirements.txt` brought to Python dependencies. You declare what you need. The tooling gives it to you. Every developer, every CI run, every environment gets the same thing.

Applied to WireMock stubs:

```
Before:  Stubs live in someone's head, a Slack message, a README note,
         or a running WireMock instance that gets configured before tests.

After:   Stubs live in JSON files in Git, auto-loaded by WireMock on startup,
         identical everywhere, version-controlled, rollback-able, reviewable.
```

The natural next step — which is exactly what `boost-wiremockpod` does — is to go even further and **package the stubs into a Docker image**, so that any environment anywhere can pull that image and get the complete, pre-loaded mock server with a single `docker pull`. No volume mounts. No cloned repositories. Just an image.

But we are getting ahead of ourselves. The demo starts simpler. Volume-mounted stubs are enough to demonstrate the principle.

---

## 6. The Chaos Server — Making the Problem Visible

This demo needs to show you the problem before showing you the solution. But it cannot point you at real vendor sandboxes — that would make the demo depend on external access, which defeats the purpose.

The answer is the **Chaos Server** — a small Node.js HTTP server that deliberately misbehaves in exactly the ways real vendor sandboxes do.

### What it represents

The Chaos Server is a stand-in for every third-party vendor API you have ever been frustrated by. It represents:
- The pricing vendor whose sandbox goes down every second Tuesday for "maintenance"
- The inventory system that returns different stock counts depending on who last ran tests against it
- The reviews platform whose VPN connection adds 3 seconds of latency on a bad network day
- Every shared sandbox that is nobody's responsibility and therefore everyone's problem

It is not malicious. It is just realistic.

### What it does mechanically

Every incoming request passes through two decisions before a response is sent:

#### Decision 1 — Should this request fail? (30% chance)

```javascript
const FAILURE_RATE = 0.30;

if (Math.random() < FAILURE_RATE) {
    res.writeHead(500, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'Vendor service temporarily unavailable' }));
    return;
}
```

Three out of every ten requests return `HTTP 500`. The product service catches this and returns `HTTP 503` to you. Your test fails. This is the vendor sandbox going down, throwing backend errors, or rate-limiting your calls.

#### Decision 2 — Should this request be slow? (25% chance)

```javascript
const SLOWDOWN_RATE = 0.25;
const delayMs = randomBetween(2000, 4000);  // 2 to 4 seconds

if (Math.random() < SLOWDOWN_RATE) {
    setTimeout(respond, delayMs);
    return;
}
```

One in four requests is delayed by 2–4 seconds. The product service has a 5-second timeout — so some slow requests succeed late, and some hit the timeout and fail. This is the vendor API sitting behind a corporate VPN, or simply having a bad infrastructure day.

#### Always — Random data on every call

```javascript
// Price changes on every single call
const basePrice = parseFloat(randomBetween(24.99, 39.99).toFixed(2));
const discount  = pick([0, 5, 10, 15, 20]);

// Stock count changes on every single call
const stockCount = Math.floor(randomBetween(2, 500));
const warehouse  = pick(['London-UK', 'Paris-FR', 'Berlin-DE', 'Madrid-ES', 'Warsaw-PL']);

// Rating changes on every single call
const averageRating = parseFloat(randomBetween(2.5, 5.0).toFixed(1));
```

Even when a call succeeds, the data is different every time. You can never write a reliable assertion like `assert price == 26.99` — because the next call will return a different price. This is the shared sandbox whose data changes depending on who ran what test last.

### Why it runs as a real HTTP server in its own container

The Chaos Server runs as a separate Docker container. The product service makes real HTTP requests to it over the Docker network. This is deliberate — it mirrors the real architectural situation where your service and the vendor API are separate processes communicating over HTTP.

This means the test exercises the real RestTemplate configuration, the real timeout settings, the real JSON deserialisation, and the real error handling code. Nothing is bypassed. Nothing is faked inside the JVM. It is a genuine integration test.

### The Chaos Server is the hero of this demo — not the villain

This might sound backwards. But the Chaos Server is the most important component in this demo precisely because it makes the problem **tangible**. You can run it. You can watch it fail. You can count the failures. You can see the price changing with every call.

Without the Chaos Server, the problem in section 3 is just words. With the Chaos Server, it is something you can experience in five minutes on your laptop.

---

## 7. The Two Worlds

This demo has exactly two configurations. The same product service. Two different backends.

### 🔴 World 1 — Without Mock

```
product-service ──HTTP──► chaos-server
                           (simulates real vendor unreliability)
```

| What you observe           | What it represents in the real world             |
|----------------------------|--------------------------------------------------|
| ~40% of calls fail         | Vendor sandbox outages, 500 errors               |
| Some calls take 3–4 seconds| VPN latency, overloaded vendor infrastructure    |
| Price changes every call   | Unstable shared sandbox data                     |
| Different results each run | Non-deterministic test environment               |

### 🟢 World 2 — With Mock

```
product-service ──HTTP──► wiremock
                           (pre-packaged stubs, loaded from Git)
```

| What you observe           | What it represents in the real world             |
|----------------------------|--------------------------------------------------|
| 100% of calls succeed      | Your team owns the test environment              |
| Every call takes < 20ms    | No external network, no vendor latency           |
| Identical data every call  | Version-controlled, deterministic stub files     |
| Same results every run     | A CI pipeline you can actually trust             |

**The product service code is identical in both worlds. Not a single line changes. Only the infrastructure it points to is different.**

---

## 8. Prerequisites

- Docker Desktop or Colima running
- `docker-compose` available in your terminal
- `curl` and `python3` (both included in macOS)
- ~3 minutes for the first build (Maven downloads Spring Boot dependencies)

---

## 9. Demo — Step by Step

### Step 1 — Experience the problem 🔴

```bash
# Start: product-service talking to the chaos-server
docker compose -f docker-compose.without-mock.yml up --build -d

# Run 15 requests and see what happens
./test.sh
```

The `test.sh` script waits for the Spring Boot service to be ready, then calls `GET /products/P001` fifteen times. It prints a table showing HTTP status, response time, and the key data fields from each response.

**Your output will look something like this. It will be different every time you run it — that is the entire point.**

```
════════════════════════════════════════════════════
  🧪  Product Service — Integration Test
  Calling: http://localhost:8080/products/P001
  Calls:   15
════════════════════════════════════════════════════

  [01] ✅  HTTP 200   312ms  |  price=$27.45   stock=84     rating=4.2
  [02] ❌  HTTP 503   156ms  |  Pricing API failure: 500 Server Error
  [03] ✅  HTTP 200   189ms  |  price=$31.99   stock=301    rating=3.7
  [04] ❌  HTTP 503  3841ms  |  Inventory API failure: Read timed out
  [05] ✅  HTTP 200   204ms  |  price=$24.99   stock=17     rating=4.8
  [06] ❌  HTTP 503   143ms  |  Reviews API failure: 500 Server Error
  [07] ✅  HTTP 200  2987ms  |  price=$36.50   stock=455    rating=2.9
  [08] ✅  HTTP 200   198ms  |  price=$29.10   stock=88     rating=4.1
  [09] ❌  HTTP 503   167ms  |  Pricing API failure: 500 Server Error
  [10] ✅  HTTP 200   231ms  |  price=$33.75   stock=212    rating=3.3
  [11] ❌  HTTP 503  4012ms  |  Inventory API failure: Read timed out
  [12] ✅  HTTP 200   178ms  |  price=$28.99   stock=76     rating=4.6
  [13] ✅  HTTP 200   190ms  |  price=$25.49   stock=9      rating=2.5
  [14] ❌  HTTP 503   155ms  |  Pricing API failure: 500 Server Error
  [15] ✅  HTTP 200   202ms  |  price=$30.00   stock=142    rating=4.0

════════════════════════════════════════════════════
  RESULTS
  Passed:  9 / 15
  Failed:  6 / 15
  ⚠️  Price changed 8 times across calls (unstable data!)
════════════════════════════════════════════════════
```

Read the output and recognise each failure type from section 3:

- `[02]`, `[06]`, `[09]`, `[14]` — chaos-server returned HTTP 500. This is the vendor sandbox being down.
- `[04]`, `[11]` — the chaos-server was deliberately slow and the request timed out. This is VPN latency killing your test.
- The successful responses show prices of `$27.45`, `$31.99`, `$24.99`, `$36.50`, `$29.10` — a different number every call. You could never write `assert price == X` against this.

Run `./test.sh` a second time. You get completely different numbers. **This is why your CI pipeline is flaky. This is why your test assertions keep breaking. This is the problem.**

---

### Step 2 — Experience the solution 🟢

```bash
# Stop the chaos
docker compose -f docker-compose.without-mock.yml down

# Start the same product-service, but now talking to WireMock
docker compose -f docker-compose.with-mock.yml up --build -d

# Run the exact same test
./test.sh
```

When this starts, Docker mounts the `wiremock-stubs/` folder into the WireMock container. WireMock scans the `mappings/` directory and loads the three stub files. From this point on, every call to `/pricing/P001`, `/inventory/P001`, and `/reviews/P001` returns the pre-defined response from `__files/`. No randomness. No failures. No delays.

**Expected output:**

```
════════════════════════════════════════════════════
  🧪  Product Service — Integration Test
  Calling: http://localhost:8080/products/P001
  Calls:   15
════════════════════════════════════════════════════

  [01] ✅  HTTP 200    18ms  |  price=$26.99   stock=142    rating=4.5
  [02] ✅  HTTP 200    12ms  |  price=$26.99   stock=142    rating=4.5
  [03] ✅  HTTP 200    11ms  |  price=$26.99   stock=142    rating=4.5
  [04] ✅  HTTP 200    14ms  |  price=$26.99   stock=142    rating=4.5
  [05] ✅  HTTP 200    10ms  |  price=$26.99   stock=142    rating=4.5
  [06] ✅  HTTP 200    13ms  |  price=$26.99   stock=142    rating=4.5
  [07] ✅  HTTP 200    11ms  |  price=$26.99   stock=142    rating=4.5
  [08] ✅  HTTP 200    12ms  |  price=$26.99   stock=142    rating=4.5
  [09] ✅  HTTP 200    10ms  |  price=$26.99   stock=142    rating=4.5
  [10] ✅  HTTP 200    15ms  |  price=$26.99   stock=142    rating=4.5
  [11] ✅  HTTP 200    11ms  |  price=$26.99   stock=142    rating=4.5
  [12] ✅  HTTP 200    12ms  |  price=$26.99   stock=142    rating=4.5
  [13] ✅  HTTP 200    10ms  |  price=$26.99   stock=142    rating=4.5
  [14] ✅  HTTP 200    13ms  |  price=$26.99   stock=142    rating=4.5
  [15] ✅  HTTP 200    11ms  |  price=$26.99   stock=142    rating=4.5

════════════════════════════════════════════════════
  RESULTS
  Passed:  15 / 15
  Failed:  0 / 15
  ✅  Price was identical on every successful call (stable data)
════════════════════════════════════════════════════
```

Run it again. Identical. Run it a third time. Still identical.

Now you can write `assert price == 26.99` and it will pass — not just on your machine, but on every developer's machine, in every CI run, in every environment, forever — because the stub that returns `26.99` is a JSON file in Git, and Git is the same everywhere.

**Same application. Same test. Completely different result. The only thing that changed is the infrastructure it points to.**

---

## 10. Why This Works — The Key Mechanics

### WireMock is a request-matching HTTP engine

WireMock is a standalone Java server that does one thing: it receives HTTP requests, matches them against a set of rules, and returns pre-defined responses. The rules are called **stubs** and they live in `mappings/`. The response bodies live in `__files/`.

```json
// wiremock-stubs/mappings/pricing.json
// "When you see this request..."
{
  "request": {
    "method": "GET",
    "url": "/pricing/P001"
  },
  "response": {
    "status": 200,
    "bodyFileName": "pricing-response.json",
    "headers": { "Content-Type": "application/json" }
  }
}
```

```json
// wiremock-stubs/__files/pricing-response.json
// "...return this response body."
{
  "productId": "P001",
  "price": 29.99,
  "currency": "USD",
  "discount": 10,
  "finalPrice": 26.99
}
```

Two JSON files. No code. No framework. No compilation step. The entire stub is described declaratively.

### The stubs are loaded at startup — automatically

WireMock scans the `mappings/` directory when it starts. Every JSON file it finds is loaded as a stub. No API call required. No setup script required. No documentation that says "remember to configure the stubs before running tests."

In `docker-compose.with-mock.yml`:

```yaml
wiremock:
  image: wiremock/wiremock:3.3.1
  volumes:
    - ./wiremock-stubs/mappings:/home/wiremock/mappings   # scanned at startup
    - ./wiremock-stubs/__files:/home/wiremock/__files     # served as response bodies
  command: --port 8080 --no-request-journal
```

The stubs are mounted in via a Docker volume. WireMock starts. Stubs are loaded. Done.

### The stubs are version-controlled

Because `wiremock-stubs/` is a directory inside this Git repository, the stubs are:

- **The same on every machine** — clone the repo, get the stubs
- **Auditable** — every change to a stub is a Git commit, with a message explaining why
- **Rollback-able** — `git revert` a bad stub change exactly like a code change
- **Reviewable** — stub changes go through pull requests like everything else
- **Discoverable** — a new team member can see every stub in the repository without being told about them

This is the difference between **configuration** (something you set up in each environment separately) and **code** (something that travels with the project and is the same everywhere).

---

## 11. Project Structure

```
wiremock-demo/
│
├── product-service/                    ← The consumer: Spring Boot aggregation API
│   ├── src/main/java/com/demo/wiremock/
│   │   ├── config/AppConfig.java        ← RestTemplate with 5-second timeout
│   │   ├── controller/ProductController.java
│   │   ├── service/ProductAggregatorService.java
│   │   └── model/                       ← PricingResponse, InventoryResponse, etc.
│   ├── src/main/resources/application.properties
│   ├── pom.xml
│   └── Dockerfile
│
├── chaos-server/                       ← The problem simulator
│   ├── server.js                        ← ~80 lines, zero dependencies
│   │                                      30% HTTP 500  |  25% delay  |  random data
│   ├── package.json
│   └── Dockerfile
│
├── wiremock-stubs/                     ← The solution: pre-packaged stubs in Git
│   ├── mappings/
│   │   ├── pricing.json                 ← Rule: GET /pricing/P001 → 200
│   │   ├── inventory.json               ← Rule: GET /inventory/P001 → 200
│   │   └── reviews.json                 ← Rule: GET /reviews/P001 → 200
│   └── __files/
│       ├── pricing-response.json         ← Body: { price: 26.99, discount: 10 }
│       ├── inventory-response.json       ← Body: { stockCount: 142, warehouse: London-UK }
│       └── reviews-response.json         ← Body: { averageRating: 4.5, reviewCount: 328 }
│
├── docker-compose.without-mock.yml     ← 🔴 World 1: product-service + chaos-server
├── docker-compose.with-mock.yml        ← 🟢 World 2: product-service + wiremock
├── test.sh                             ← Runs 15 calls, prints the comparison table
└── README.md                           ← You are here
```

---

## 12. Adding a New Product

To add support for product `P002`:

**1. Create the mapping rule for each API you want to stub:**

`wiremock-stubs/mappings/pricing-P002.json`
```json
{
  "request": { "method": "GET", "url": "/pricing/P002" },
  "response": {
    "status": 200,
    "bodyFileName": "pricing-P002-response.json",
    "headers": { "Content-Type": "application/json" }
  }
}
```

**2. Create the response body:**

`wiremock-stubs/__files/pricing-P002-response.json`
```json
{ "productId": "P002", "price": 49.99, "currency": "USD", "discount": 5, "finalPrice": 47.49 }
```

Repeat for inventory and reviews.

**3. Restart WireMock** — no rebuild needed, it re-reads the volume on startup:
```bash
docker compose -f docker-compose.with-mock.yml restart wiremock
```

**4. Test immediately:**
```bash
curl http://localhost:8080/products/P002
```

---

## 13. Taking This Further — From Demo to Production

This demo uses **volume-mounted stubs** — JSON files from your local filesystem are mounted into the WireMock container at runtime. This is ideal for local development: you edit a JSON file, restart WireMock, and the new stub is live.

The natural next step — taken by `boost-wiremockpod` at AstraZeneca — is to **bake the stubs into the Docker image itself**. Instead of mounting stubs from a volume, the `COPY` instruction in the Dockerfile puts the stubs permanently inside the image:

```dockerfile
FROM wiremock/wiremock:3.3.1
COPY wiremock-stubs/mappings /home/wiremock/mappings
COPY wiremock-stubs/__files  /home/wiremock/__files
```

Now the image *is* the mock server, complete and self-contained. Any environment — any developer, any CI pipeline, any Kubernetes cluster anywhere in the world — that pulls this image gets the exact same stub behaviour. No volume. No local files. No cloned repository. Just a Docker pull.

This is the difference between:

| Volume-mounted stubs (this demo) | Image-baked stubs (boost-wiremockpod) |
|---|---|
| Stubs load from local `wiremock-stubs/` folder | Stubs are inside the image — no local files needed |
| Easy to edit stubs without rebuilding | Requires a `docker build` to change a stub |
| Good for active development on your laptop | Good for shared, deployed, Kubernetes environments |
| Stubs travel with the repository | Stubs travel with the Docker image — usable anywhere |

`boost-wiremockpod` takes this further still — adding Nginx as a reverse proxy (to protect the admin API with basic auth and strip URL path prefixes), and Envoy as a sidecar (for mutual TLS within the Kubernetes service mesh). But the core idea is identical to what you have just run in this demo.

### The principle — applicable to any project

This demo is about e-commerce. `boost-wiremockpod` is about clinical trials. The technology is identical. The principle is universal:

| Domain | Your service | External APIs | Pain |
|---|---|---|---|
| E-commerce (this demo) | Product service | Pricing, inventory, reviews | Shared sandboxes, outages, random data |
| Clinical trials (AstraZeneca) | DMDP2 microservices | RTSM, CTMS, QualityMetric | Vendor downtime, regulatory data constraints |
| Banking | Transaction service | Payment gateway, fraud API, FX rates | Rate limits, cost-per-call, no sandbox |
| HR software | Onboarding service | Background check API, payroll system | Limited test access, PII constraints |
| IoT platform | Device manager | Telemetry vendor, firmware CDN | Hardware required, no simulation mode |

In every case, the solution is the same:

1. **Understand the contract** — what URL, what method, what does the response look like?
2. **Write the stub** — two JSON files per endpoint (mapping + response body)
3. **Commit to Git** — the stubs are now part of your project, not an afterthought
4. **Run WireMock** — as a Docker container, with the stubs auto-loaded
5. **Own your test environment** — no vendor dependency, no sandbox, no drift

> **Declare your stubs as files. Version-control them. Make them part of your project. Let the infrastructure load them automatically. Own your test environment.**

