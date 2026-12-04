import { describe, expect, it } from "vitest";
import { toggleTaskItem } from "@/lib/taskListHtml";
import { formatTicketDescriptionHtml } from "@/lib/ticketDescriptionHtml";

/** What the editor stores for a checklist with one item done and one to do. */
const stored =
  '<ul data-type="taskList">' +
  '<li data-checked="true" data-type="taskItem"><label><input type="checkbox" checked="checked"><span></span></label><div><p>Write it</p></div></li>' +
  '<li data-checked="false" data-type="taskItem"><label><input type="checkbox"><span></span></label><div><p>Ship it</p></div></li>' +
  "</ul>";

describe("a checklist in a description", () => {
  it("keeps its checkboxes and their state when it is rendered", () => {
    const html = formatTicketDescriptionHtml(stored);
    expect(html).toContain('<ul data-type="taskList">');
    expect(html).toContain('<li data-type="taskItem" data-checked="true"><label><input type="checkbox" checked />');
    expect(html).toContain('<li data-type="taskItem" data-checked="false"><label><input type="checkbox" />');
    expect(html).toContain("<p>Write it</p>");
  });

  it("takes the checked state from the item, not from what the checkbox claims", () => {
    const html = formatTicketDescriptionHtml('<ul data-type="taskList"><li data-type="taskItem" data-checked="false"><label><input type="checkbox" checked></label><div><p>x</p></div></li></ul>');
    expect(html).toContain('<input type="checkbox" />');
  });

  it("drops everything else a checkbox or its item could carry", () => {
    const html = formatTicketDescriptionHtml(
      '<ul data-type="taskList"><li data-type="taskItem" data-checked="true" onclick="alert(1)" style="x"><label onclick="x"><input type="checkbox" onfocus="alert(1)" name="n" value="v"></label><div class="a" onmouseover="b"><p>ok</p></div></li></ul>',
    );
    expect(html).not.toMatch(/onclick|onfocus|onmouseover|style=|name=|value=|class=/);
    expect(html).toContain("<p>ok</p>");
  });

  it("only lets a checkbox through, and only inside a task item", () => {
    expect(formatTicketDescriptionHtml('<ul><li><input type="text" value="x">a</li></ul>')).toBe("<ul><li>a</li></ul>");
    expect(formatTicketDescriptionHtml('<ul><li><input type="checkbox">a</li></ul>')).toBe("<ul><li>a</li></ul>");
    expect(formatTicketDescriptionHtml('<ul data-type="taskList"><li data-type="taskItem"><input type="text">a</li></ul>')).not.toContain("text");
  });

  it("leaves a description without a checklist exactly as it was", () => {
    const html = "<h3>✨ Summary</h3><div><p>Hi</p></div><label>x</label><ul><li>a</li><li data-type=\"other\">b</li></ul>";
    expect(formatTicketDescriptionHtml(html)).toBe(formatTicketDescriptionHtml(html.replace(/ data-type="other"/, "")));
    expect(formatTicketDescriptionHtml(html)).not.toContain("<label>");
  });
});

describe("toggleTaskItem", () => {
  it("flips the item and its checkbox, and nothing else", () => {
    const next = toggleTaskItem(stored, 1)!;
    expect(next).toContain('data-checked="true" data-type="taskItem"><label><input type="checkbox" checked="checked"><span></span></label><div><p>Ship it</p>');
    // Only that item changed: flipping it back gives the stored HTML byte for byte.
    expect(toggleTaskItem(next, 1)).toBe(stored);
    expect(next).toContain('data-checked="true" data-type="taskItem"><label><input type="checkbox" checked="checked"><span></span></label><div><p>Write it</p>');
  });

  it("unticks a done item and counts items in document order", () => {
    const next = toggleTaskItem(stored, 0)!;
    expect(next).toContain('data-checked="false" data-type="taskItem"><label><input type="checkbox"><span></span></label><div><p>Write it</p>');
    expect(toggleTaskItem(toggleTaskItem(stored, 0)!, 0)).toContain('data-checked="true"');
  });

  it("does not touch a plain list item, and answers null when there is no such item", () => {
    const mixed = "<ul><li>plain</li></ul>" + stored;
    expect(toggleTaskItem(mixed, 0)).toContain("<ul><li>plain</li></ul>");
    expect(toggleTaskItem(mixed, 2)).toBeNull();
    expect(toggleTaskItem("<p>none</p>", 0)).toBeNull();
    expect(toggleTaskItem(stored, -1)).toBeNull();
  });
});
