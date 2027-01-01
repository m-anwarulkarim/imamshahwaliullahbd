import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { normalizeBulkSmsPhone, selectUniqueBulkSmsRecipients } from "./bulk-sms";

describe("bulk SMS recipients", () => {
  test("normalizes Bangladesh numbers and rejects invalid numbers", () => {
    assert.equal(normalizeBulkSmsPhone("+880 1712-345678"), "01712345678");
    assert.equal(normalizeBulkSmsPhone("০১৭১২৩৪৫৬৭৮"), "01712345678");
    assert.equal(normalizeBulkSmsPhone("12345"), null);
  });

  test("sends only once to a number registered more than once", () => {
    const result = selectUniqueBulkSmsRecipients([
      { id: "first", phone: "01712345678" },
      { id: "second", phone: "+8801712345678" },
      { id: "third", phone: "০১৮১২৩৪৫৬৭৮" },
      { id: "invalid", phone: "missing" },
    ]);
    assert.deepEqual(result.recipients, [
      { phone: "01712345678", bookingId: "first" },
      { phone: "01812345678", bookingId: "third" },
    ]);
    assert.equal(result.duplicatePhones, 1);
    assert.equal(result.invalidPhones, 1);
  });
});
