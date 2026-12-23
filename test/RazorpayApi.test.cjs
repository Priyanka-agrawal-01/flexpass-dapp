const assert = require("node:assert");
const crypto = require("node:crypto");
const { ethers, network } = require("hardhat");

const HOUR = 3600;
const KEY_ID = "rzp_test_key";
const KEY_SECRET = "test_key_secret";
const WEBHOOK_SECRET = "test_webhook_secret";

const hmac = (payload, secret) => crypto.createHmac("sha256", secret).update(payload).digest("hex");

// In-memory stand-in for the Razorpay SDK's orders and payments APIs
function fakeRazorpay() {
  const orders = new Map();
  const payments = new Map();
  let nextId = 0;
  const fake = {
    captures: [],
    refunds: [],
    orders: {
      create: async (params) => {
        const order = { id: `order_${++nextId}`, status: "created", ...params };
        orders.set(order.id, order);
        return order;
      },
      fetch: async (id) => orders.get(id),
    },
    payments: {
      fetch: async (id) => ({ ...payments.get(id) }),
      capture: async (id) => {
        fake.captures.push(id);
        payments.get(id).status = "captured";
        return { ...payments.get(id) };
      },
      refund: async (id, params) => {
        fake.refunds.push({ id, ...params });
        return { id: `rfnd_${++nextId}` };
      },
    },
    // Simulates the buyer paying in Razorpay Checkout; returns what the browser receives
    pay(orderId, status = "captured") {
      const id = `pay_${++nextId}`;
      payments.set(id, { id, order_id: orderId, status, amount: orders.get(orderId).amount, currency: "INR" });
      return {
        razorpay_order_id: orderId,
        razorpay_payment_id: id,
        razorpay_signature: hmac(`${orderId}|${id}`, KEY_SECRET),
      };
    },
  };
  return fake;
}

describe("Razorpay payment API", function () {
  let server, baseUrl, razorpay, usdc, flex, alice, minter;

  async function post(path, body, headers = {}) {
    const res = await fetch(`${baseUrl}${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...headers },
      body: typeof body === "string" ? body : JSON.stringify(body),
    });
    return { status: res.status, body: await res.json() };
  }

  const orderFor = (wallet, providerId = 1, durationSeconds = 2 * HOUR) =>
    post("/api/razorpay/order", { providerId, durationSeconds, walletAddress: wallet });

  beforeEach(async function () {
    let owner;
    [owner, alice, , minter] = await ethers.getSigners();
    usdc = await ethers.deployContract("MockUSDC");
    flex = await ethers.deployContract("FlexPass", [await usdc.getAddress()]);
    await flex.connect(owner).setMinter(minter.address);
    await usdc.mint(alice.address, 10_000n * 10n ** 6n);
    await usdc.connect(alice).approve(await flex.getAddress(), ethers.MaxUint256);

    // Talk to the chain the way the server does in production: plain ethers over
    // JSON-RPC with the server's own ABI, so reverts surface as CALL_EXCEPTION
    const { createApp, parseInrRate } = await import("../server/app.js");
    const { FLEXPASS_ABI } = await import("../server/flexPassAbi.js");
    const rpc = new ethers.BrowserProvider(network.provider);
    const serverFlexPass = new ethers.Contract(await flex.getAddress(), FLEXPASS_ABI, await rpc.getSigner(minter.address));

    razorpay = fakeRazorpay();
    const app = createApp({
      razorpay,
      flexPass: serverFlexPass,
      keyId: KEY_ID,
      keySecret: KEY_SECRET,
      webhookSecret: WEBHOOK_SECRET,
      paisePerUsd: parseInrRate("84.50"),
    });
    server = app.listen(0);
    await new Promise((resolve) => server.once("listening", resolve));
    baseUrl = `http://127.0.0.1:${server.address().port}`;
  });

  afterEach(function () {
    server.close();
  });

  it("converts USDC prices to paise, rounding up", async function () {
    const { parseInrRate, usdcToPaise } = await import("../server/app.js");
    assert.equal(parseInrRate("84.5"), 8450n);
    assert.equal(parseInrRate("84.50"), 8450n);
    assert.throws(() => parseInrRate("abc"), /USD_INR_RATE/);
    assert.throws(() => parseInrRate("0"), /USD_INR_RATE/);
    assert.equal(usdcToPaise(10_000_000n, 8450n), 84500n); // $10 -> ₹845.00
    assert.equal(usdcToPaise(1n, 8450n), 1n); // never rounds down to free
  });

  it("creates an INR order priced from the contract", async function () {
    const { status, body } = await orderFor(alice.address.toLowerCase());
    assert.equal(status, 200);
    assert.deepEqual(body, { keyId: KEY_ID, orderId: "order_1", amount: 84500, currency: "INR" });
    const order = await razorpay.orders.fetch("order_1");
    assert.deepEqual(order.notes, { providerId: "1", durationSeconds: String(2 * HOUR), wallet: alice.address });
  });

  it("rejects invalid order requests", async function () {
    assert.equal((await post("/api/razorpay/order", { providerId: 1, durationSeconds: HOUR, walletAddress: "nope" })).status, 400);
    assert.equal((await orderFor(alice.address, 99)).status, 400);
    assert.equal((await orderFor(alice.address, 1, 31 * 24 * HOUR)).status, 400);
    assert.equal((await orderFor(alice.address, 1, 0)).status, 400);
    assert.equal((await post("/api/razorpay/order", "{not json")).status, 400);
  });

  it("refuses an order when the wallet already has an active pass", async function () {
    await flex.connect(alice).buyPass(1, HOUR);
    const { status, body } = await orderFor(alice.address);
    assert.equal(status, 409);
    assert.match(body.error, /already has an active pass/);
  });

  it("mints the pass to the buyer after a verified payment, exactly once", async function () {
    const usdcBefore = await usdc.balanceOf(alice.address);
    const { body: order } = await orderFor(alice.address);
    const payment = razorpay.pay(order.orderId);

    const first = await post("/api/razorpay/verify", payment);
    assert.equal(first.status, 200);
    assert.equal(first.body.tokenId, "1");
    assert.match(first.body.txHash, /^0x[0-9a-f]{64}$/);
    assert.equal(await flex.ownerOf(1), alice.address);
    assert.equal(await flex.hasActivePass(alice.address, 1), true);
    assert.equal(await usdc.balanceOf(alice.address), usdcBefore);

    const again = await post("/api/razorpay/verify", payment);
    assert.equal(again.status, 200);
    assert.equal(again.body.tokenId, "1");
    assert.equal(await flex.balanceOf(alice.address), 1n);
  });

  it("handles simultaneous verify calls for one order with a single mint", async function () {
    const { body: order } = await orderFor(alice.address);
    const payment = razorpay.pay(order.orderId);
    const results = await Promise.all([1, 2, 3].map(() => post("/api/razorpay/verify", payment)));
    assert.deepEqual(results.map((r) => r.body.tokenId), ["1", "1", "1"]);
    assert.equal(await flex.balanceOf(alice.address), 1n);
    assert.equal(razorpay.refunds.length, 0);
  });

  it("rejects a forged signature without minting", async function () {
    const { body: order } = await orderFor(alice.address);
    const payment = razorpay.pay(order.orderId);
    const { status, body } = await post("/api/razorpay/verify", { ...payment, razorpay_signature: "0".repeat(64) });
    assert.equal(status, 400);
    assert.match(body.error, /Invalid payment signature/);
    assert.equal(await flex.balanceOf(alice.address), 0n);
  });

  it("captures an authorized payment before minting", async function () {
    const { body: order } = await orderFor(alice.address);
    const payment = razorpay.pay(order.orderId, "authorized");
    const { status } = await post("/api/razorpay/verify", payment);
    assert.equal(status, 200);
    assert.deepEqual(razorpay.captures, [payment.razorpay_payment_id]);
    assert.equal(await flex.ownerOf(1), alice.address);
  });

  it("does not mint for a failed payment", async function () {
    const { body: order } = await orderFor(alice.address);
    const payment = razorpay.pay(order.orderId, "failed");
    const { status } = await post("/api/razorpay/verify", payment);
    assert.equal(status, 402);
    assert.equal(await flex.balanceOf(alice.address), 0n);
  });

  it("refunds the payment when the contract refuses the pass", async function () {
    const { body: order } = await orderFor(alice.address);
    const payment = razorpay.pay(order.orderId);
    await flex.connect(alice).buyPass(1, HOUR); // now the Razorpay pass would be a duplicate

    const { status, body } = await post("/api/razorpay/verify", payment);
    assert.equal(status, 409);
    assert.match(body.error, /Already have active pass.*refunded/);
    assert.deepEqual(razorpay.refunds, [{ id: payment.razorpay_payment_id, amount: 84500 }]);
    assert.equal(await flex.balanceOf(alice.address), 1n);
  });

  it("refunds the payment when the minter wallet has no gas money", async function () {
    const { body: order } = await orderFor(alice.address);
    const payment = razorpay.pay(order.orderId);

    // Same server, but minting fails the way an empty wallet does on a real node
    const { createApp, parseInrRate } = await import("../server/app.js");
    const brokeMinter = {
      passByPaymentRef: async () => 0n,
      issuePass: async () => { throw Object.assign(new Error("insufficient funds for gas * price + value"), { code: "INSUFFICIENT_FUNDS" }); },
    };
    const app = createApp({ razorpay, flexPass: brokeMinter, keyId: KEY_ID, keySecret: KEY_SECRET, paisePerUsd: parseInrRate("84.50") });
    const brokeServer = app.listen(0);
    await new Promise((resolve) => brokeServer.once("listening", resolve));
    const originalError = console.error;
    console.error = () => {}; // the server logs a warning about the empty wallet
    try {
      const res = await fetch(`http://127.0.0.1:${brokeServer.address().port}/api/razorpay/verify`, {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payment),
      });
      const body = await res.json();
      assert.equal(res.status, 409);
      assert.match(body.error, /out of gas.*refunded/);
      assert.deepEqual(razorpay.refunds, [{ id: payment.razorpay_payment_id, amount: 84500 }]);
    } finally {
      console.error = originalError;
      brokeServer.close();
    }
  });

  it("lets the deployed website call it from another origin (CORS)", async function () {
    const { createApp, parseInrRate } = await import("../server/app.js");
    const website = "https://flexpass.example";
    const app = createApp({ razorpay, flexPass: null, keyId: KEY_ID, keySecret: KEY_SECRET, paisePerUsd: parseInrRate("84"), corsOrigin: website });
    const corsServer = app.listen(0);
    await new Promise((resolve) => corsServer.once("listening", resolve));
    const url = `http://127.0.0.1:${corsServer.address().port}/api/razorpay`;
    try {
      const preflight = await fetch(`${url}/order`, { method: "OPTIONS" });
      assert.equal(preflight.status, 204);
      assert.equal(preflight.headers.get("access-control-allow-origin"), website);
      assert.match(preflight.headers.get("access-control-allow-headers"), /Content-Type/);
      const status = await fetch(`${url}/status`);
      assert.equal(status.headers.get("access-control-allow-origin"), website);
    } finally {
      corsServer.close();
    }
  });

  it("reports that it is up", async function () {
    const res = await fetch(`${baseUrl}/api/razorpay/status`);
    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), { ok: true });
  });

  it("explains Razorpay failures instead of a generic error", async function () {
    razorpay.orders.create = async () => { throw { statusCode: 401, error: { description: "Authentication failed" } }; };
    const badKeys = await orderFor(alice.address);
    assert.equal(badKeys.status, 502);
    assert.match(badKeys.body.error, /rejected the API keys/);

    razorpay.orders.create = async () => { throw new TypeError("fetch failed"); };
    const offline = await orderFor(alice.address);
    assert.equal(offline.status, 502);
    assert.match(offline.body.error, /Could not reach Razorpay/);
  });

  it("mints from a signed webhook when the browser never called verify", async function () {
    const { body: order } = await orderFor(alice.address);
    const { razorpay_payment_id: paymentId } = razorpay.pay(order.orderId);
    const event = JSON.stringify({
      event: "payment.captured",
      payload: { payment: { entity: { id: paymentId, order_id: order.orderId, status: "captured" } } },
    });

    const forged = await post("/api/razorpay/webhook", event, { "X-Razorpay-Signature": "bad" });
    assert.equal(forged.status, 400);
    assert.equal(await flex.balanceOf(alice.address), 0n);

    const signed = await post("/api/razorpay/webhook", event, { "X-Razorpay-Signature": hmac(event, WEBHOOK_SECRET) });
    assert.equal(signed.status, 200);
    assert.equal(signed.body.tokenId, "1");
    assert.equal(await flex.ownerOf(1), alice.address);
  });
});
