const assert = require("node:assert");
const { ethers, network } = require("hardhat");

const HOUR = 3600;
const DAY = 86400;

async function increaseTime(seconds) {
  await network.provider.send("evm_increaseTime", [seconds]);
  await network.provider.send("evm_mine");
}
async function now() {
  return (await ethers.provider.getBlock("latest")).timestamp;
}

describe("FlexPass", function () {
  let usdc, flex, owner, alice, bob, minter;

  beforeEach(async function () {
    [owner, alice, bob, minter] = await ethers.getSigners();
    usdc = await ethers.deployContract("MockUSDC");
    flex = await ethers.deployContract("FlexPass", [await usdc.getAddress()]);
    for (const u of [alice, bob]) {
      await usdc.mint(u.address, 10_000n * 10n ** 6n);
      await usdc.connect(u).approve(await flex.getAddress(), ethers.MaxUint256);
    }
  });

  it("starts token IDs at 1 and blocks a duplicate on the first pass", async function () {
    await flex.connect(alice).buyPass(1, HOUR);
    assert.equal(await flex.ownerOf(1), alice.address);
    assert.equal(await flex.activePassByProvider(alice.address, 1), 1n);
    await assert.rejects(flex.connect(alice).buyPass(1, HOUR), /Already have active pass/);
    assert.deepEqual(await flex.getPassesByOwner(alice.address), [1n]);
  });

  it("extends an active pass from its current expiry", async function () {
    await flex.connect(alice).buyPass(1, HOUR);
    const before = (await flex.passes(1)).expiryTimestamp;
    await flex.connect(alice).extendPass(1, HOUR);
    assert.equal((await flex.passes(1)).expiryTimestamp, before + BigInt(HOUR));
  });

  it("extends an expired pass from now, not from the old expiry", async function () {
    await flex.connect(alice).buyPass(1, HOUR);
    await increaseTime(10 * DAY);
    assert.equal(await flex.isValid(1), false);
    await flex.connect(alice).extendPass(1, HOUR);
    const expiry = (await flex.passes(1)).expiryTimestamp;
    assert.equal(expiry, BigInt((await now()) + HOUR));
    assert.equal(await flex.isValid(1), true);
  });

  it("frees the sender and records the recipient on transfer", async function () {
    await flex.connect(alice).buyPass(1, HOUR);
    await flex.connect(alice).transferFrom(alice.address, bob.address, 1);
    assert.equal(await flex.activePassByProvider(alice.address, 1), 0n);
    assert.equal(await flex.activePassByProvider(bob.address, 1), 1n);
    // Alice can buy again; Bob cannot hold a second active pass
    await flex.connect(alice).buyPass(1, HOUR);
    await assert.rejects(flex.connect(bob).buyPass(1, HOUR), /Already have active pass/);
  });

  it("rejects transferring an active pass to someone who already has one", async function () {
    await flex.connect(alice).buyPass(1, HOUR);
    await flex.connect(bob).buyPass(1, HOUR);
    await assert.rejects(
      flex.connect(alice).transferFrom(alice.address, bob.address, 1),
      /Recipient already has active pass/
    );
  });

  it("allows transferring an expired pass but blocks reviving it as a duplicate", async function () {
    await flex.connect(alice).buyPass(1, HOUR);
    await increaseTime(2 * HOUR);
    await flex.connect(bob).buyPass(1, HOUR);
    await flex.connect(alice).transferFrom(alice.address, bob.address, 1);
    assert.equal(await flex.activePassByProvider(bob.address, 1), 2n);
    await assert.rejects(flex.connect(bob).extendPass(1, HOUR), /Already have active pass/);
  });

  it("reviving a received expired pass makes it the recipient's active pass", async function () {
    await flex.connect(alice).buyPass(1, HOUR);
    await increaseTime(2 * HOUR);
    await flex.connect(alice).transferFrom(alice.address, bob.address, 1);
    await flex.connect(bob).extendPass(1, HOUR);
    assert.equal(await flex.activePassByProvider(bob.address, 1), 1n);
    await assert.rejects(flex.connect(bob).buyPass(1, HOUR), /Already have active pass/);
  });

  it("revoking an old pass does not clear the active one", async function () {
    await flex.connect(alice).buyPass(1, HOUR);
    await increaseTime(2 * HOUR);
    await flex.connect(alice).buyPass(1, HOUR); // token 2, now active
    await flex.connect(alice).revokePass(1);
    assert.equal(await flex.activePassByProvider(alice.address, 1), 2n);
    await assert.rejects(flex.connect(alice).buyPass(1, HOUR), /Already have active pass/);
  });

  it("revoking the active pass lets the owner buy again", async function () {
    await flex.connect(alice).buyPass(1, HOUR);
    await flex.connect(alice).revokePass(1);
    assert.equal(await flex.activePassByProvider(alice.address, 1), 0n);
    await flex.connect(alice).buyPass(1, HOUR);
  });

  it("returns real base64 JSON metadata", async function () {
    await flex.connect(alice).buyPass(2, 3 * HOUR);
    const uri = await flex.tokenURI(1);
    const prefix = "data:application/json;base64,";
    assert.ok(uri.startsWith(prefix));
    const json = JSON.parse(Buffer.from(uri.slice(prefix.length), "base64").toString("utf8"));
    assert.equal(json.name, "FlexPass #1");
    assert.equal(json.description, "Subscription pass for Spotify");
    const attrs = Object.fromEntries(json.attributes.map(a => [a.trait_type, a.value]));
    assert.equal(attrs.Provider, "Spotify");
    assert.equal(attrs.Duration, String(3 * HOUR));
    assert.equal(attrs.Expiry, String((await flex.passes(1)).expiryTimestamp));
  });

  it("refuses to update provider 0", async function () {
    await assert.rejects(flex.updateProvider(0, "X", "", 1, true), /Provider not found/);
    await flex.updateProvider(1, "ChatGPT", "", 6_000_000, true);
    assert.equal((await flex.providers(1)).hourlyRateUsdc, 6_000_000n);
  });

  describe("issuePass (off-chain payments)", function () {
    const ref = ethers.id("order_test_1");

    beforeEach(async function () {
      await flex.setMinter(minter.address);
    });

    it("lets the minter issue a pass without taking USDC", async function () {
      const balanceBefore = await usdc.balanceOf(alice.address);
      await flex.connect(minter).issuePass(alice.address, 1, 2 * HOUR, ref);
      assert.equal(await flex.ownerOf(1), alice.address);
      assert.equal(await flex.passByPaymentRef(ref), 1n);
      assert.equal(await flex.hasActivePass(alice.address, 1), true);
      assert.equal(await usdc.balanceOf(alice.address), balanceBefore);
      assert.equal(await flex.totalCollectedUsdc(), 0n);
      assert.equal((await flex.passes(1)).pricePaid, 10_000_000n);
    });

    it("only lets the minter or owner issue passes, and only the owner set the minter", async function () {
      await assert.rejects(flex.connect(alice).issuePass(alice.address, 1, HOUR, ref), /Not minter/);
      await assert.rejects(flex.connect(alice).setMinter(alice.address), /caller is not the owner/);
      await flex.issuePass(alice.address, 1, HOUR, ref); // owner
      assert.equal(await flex.ownerOf(1), alice.address);
    });

    it("never uses a payment reference twice", async function () {
      await flex.connect(minter).issuePass(alice.address, 1, HOUR, ref);
      await assert.rejects(flex.connect(minter).issuePass(bob.address, 2, HOUR, ref), /Payment already used/);
    });

    it("applies the one-active-pass rule to issued passes", async function () {
      await flex.connect(alice).buyPass(1, HOUR);
      await assert.rejects(
        flex.connect(minter).issuePass(alice.address, 1, HOUR, ref),
        /Already have active pass/
      );
      assert.equal(await flex.passByPaymentRef(ref), 0n);
    });
  });
});
