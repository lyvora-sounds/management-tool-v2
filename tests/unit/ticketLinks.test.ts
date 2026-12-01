import { describe, expect, it } from "vitest";
import { extractTicketKeys, formatTicketKey, linkTicketKeys, normalizeTicketKey, type LinkableTicket } from "@/lib/ticketLinks";

const known = new Map<string, LinkableTicket>([["KI-00057", { id: "t57", boardId: "b1", title: 'Fix "login" <now>' }]]);

describe("ticket keys", () => {
  it("writes the key as the board shows it", () => {
    expect(formatTicketKey("ki", 57)).toBe("KI-00057");
    expect(normalizeTicketKey("ki-57")).toBe("KI-00057");
    expect(normalizeTicketKey("KI-00057")).toBe("KI-00057");
  });
});

describe("extractTicketKeys", () => {
  it("finds each #key once, however it was typed", () => {
    expect(extractTicketKeys("<p>See #KI-00057, #ki-57 and #QA-3.</p>")).toEqual(["KI-00057", "QA-00003"]);
  });

  it("needs the # and a key shape, and ignores words, addresses and entities that look alike", () => {
    expect(extractTicketKeys("<p>KI-00057 C#KI-5 https://x.dev/#KI-5 &#39; #KIX-5 #K-5 #KI- a-#KI-5</p>")).toEqual([]);
  });

  it("leaves out what is inside a link, a code span or a code block", () => {
    expect(extractTicketKeys('<p><a href="/x">#KI-1</a> <code>#KI-2</code></p><pre><code>#KI-3</code></pre><p>#KI-4</p>')).toEqual(["KI-00004"]);
  });
});

describe("linkTicketKeys", () => {
  it("turns a readable key into a chip that opens the ticket, with the title escaped", () => {
    const html = linkTicketKeys("<p>See #ki-57 now</p>", known);
    expect(html).toBe(
      '<p>See <a class="kiki-ticket-link" href="/board/b1?taskId=t57" data-ticket-id="t57" data-board-id="b1" title="Fix &quot;login&quot; &lt;now&gt;">KI-00057</a> now</p>',
    );
  });

  it("leaves a key that is not in the answer exactly as written, so nothing about it shows", () => {
    expect(linkTicketKeys("<p>#KI-00099 and #QA-1</p>", known)).toBe("<p>#KI-00099 and #QA-1</p>");
  });

  it("changes nothing without answers, and nothing inside a link or code", () => {
    expect(linkTicketKeys("<p>#KI-57</p>", new Map())).toBe("<p>#KI-57</p>");
    const protectedHtml = '<p><a href="/x">#KI-57</a> <code>#KI-57</code></p><pre>#KI-57</pre>';
    expect(linkTicketKeys(protectedHtml, known)).toBe(protectedHtml);
  });

  it("links the same key every time it appears", () => {
    expect((linkTicketKeys("<p>#KI-57</p><ul><li>#KI-57</li></ul>", known).match(/kiki-ticket-link/g) ?? []).length).toBe(2);
  });
});
