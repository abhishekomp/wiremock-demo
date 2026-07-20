// ============================================================
//  CHAOS SERVER — The Villain
//
//  Simulates three unreliable external vendor APIs:
//    GET /pricing/:productId
//    GET /inventory/:productId
//    GET /reviews/:productId
//
//  Deliberate chaos:
//    - 30% chance of HTTP 500 (vendor outage)
//    - 25% chance of 2–4 second delay (slow vendor)
//    - Random data on every call (unstable sandbox)
// ============================================================

const http = require('http');

const FAILURE_RATE  = 0.30;   // 30% chance of 500 error
const SLOWDOWN_RATE = 0.25;   // 25% chance of artificial delay
const MIN_DELAY_MS  = 2000;
const MAX_DELAY_MS  = 4000;
const PORT          = 3000;

function randomBetween(min, max) {
  return Math.random() * (max - min) + min;
}

function maybeFail(res) {
  if (Math.random() < FAILURE_RATE) {
    res.writeHead(500, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'Internal Server Error', message: 'Vendor service temporarily unavailable' }));
    return true;
  }
  return false;
}

function maybeDelay() {
  if (Math.random() < SLOWDOWN_RATE) {
    return Math.floor(randomBetween(MIN_DELAY_MS, MAX_DELAY_MS));
  }
  return 0;
}

function handlePricing(productId, res) {
  // Random price — notice the data changes every call!
  const basePrice = parseFloat(randomBetween(24.99, 39.99).toFixed(2));
  const discount  = [0, 5, 10, 15, 20][Math.floor(Math.random() * 5)];
  const finalPrice = parseFloat((basePrice * (1 - discount / 100)).toFixed(2));

  const body = {
    productId,
    price:      basePrice,
    currency:   'USD',
    discount,
    finalPrice
  };
  res.writeHead(200, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(body));
}

function handleInventory(productId, res) {
  // Random stock — could be 2 or 500 depending on the call
  const stockCount = Math.floor(randomBetween(2, 500));
  const warehouses = ['London-UK', 'Paris-FR', 'Berlin-DE', 'Madrid-ES', 'Warsaw-PL'];
  const warehouse  = warehouses[Math.floor(Math.random() * warehouses.length)];

  const body = {
    productId,
    stockCount,
    warehouse,
    available: stockCount > 0
  };
  res.writeHead(200, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(body));
}

function handleReviews(productId, res) {
  // Random rating — fluctuates with every call
  const averageRating = parseFloat(randomBetween(2.5, 5.0).toFixed(1));
  const reviewCount   = Math.floor(randomBetween(10, 1500));
  const reviews = [
    'Pretty good product overall.',
    'Not what I expected, somewhat disappointed.',
    'Absolutely love it! Best purchase this year.',
    'Decent quality for the price.',
    'Arrived late and packaging was damaged.',
    'Works fine but nothing special.'
  ];
  const topReview = reviews[Math.floor(Math.random() * reviews.length)];

  const body = { productId, averageRating, reviewCount, topReview };
  res.writeHead(200, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(body));
}

const server = http.createServer((req, res) => {
  const parts = req.url.split('/').filter(Boolean); // ['pricing', 'P001']
  const endpoint  = parts[0];
  const productId = parts[1] || 'unknown';

  const delayMs = maybeDelay();

  const respond = () => {
    if (maybeFail(res)) {
      console.log(`[CHAOS] ${req.method} ${req.url} -> 500 ERROR  (delay: ${delayMs}ms)`);
      return;
    }

    if (endpoint === 'pricing')   handlePricing(productId, res);
    else if (endpoint === 'inventory') handleInventory(productId, res);
    else if (endpoint === 'reviews')   handleReviews(productId, res);
    else {
      res.writeHead(404, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Not Found' }));
    }
    console.log(`[CHAOS] ${req.method} ${req.url} -> 200 OK    (delay: ${delayMs}ms)`);
  };

  if (delayMs > 0) {
    setTimeout(respond, delayMs);
  } else {
    respond();
  }
});

server.listen(PORT, () => {
  console.log('');
  console.log('  🔥 CHAOS SERVER RUNNING');
  console.log(`  Listening on port ${PORT}`);
  console.log(`  Failure rate:  ${FAILURE_RATE * 100}%`);
  console.log(`  Slowdown rate: ${SLOWDOWN_RATE * 100}% (${MIN_DELAY_MS}–${MAX_DELAY_MS}ms)`);
  console.log('  Every successful response returns RANDOM data.');
  console.log('');
});

