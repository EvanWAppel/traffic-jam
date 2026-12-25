import { Page, type PageRecord } from "./page";
import type { PageScenario } from "./pageScenarios";

export interface PageTrace {
  id: string;
  static: ReturnType<Page["staticText"]>;
  records: PageRecord[];
}

/** Boot a page from `html` and play a scenario, recording after boot and after each step. */
export async function playPage(
  html: string,
  sc: PageScenario,
  onRecord?: (page: Page, rec: PageRecord) => void,
): Promise<PageTrace> {
  const page = new Page({ html, ...sc.options });
  try {
    const records: PageRecord[] = [];
    const take = (label: string) => {
      if (page.errors.length) throw new Error(`page error in ${sc.id}:\n${page.errors.join("\n")}`);
      const rec = page.record(label);
      records.push(rec);
      onRecord?.(page, rec);
    };
    take("boot");
    const stat = page.staticText();
    for (const [i, step] of sc.steps.entries()) {
      await page.act(step);
      take(`${i + 1}:${Object.keys(step)[0]}`);
    }
    return { id: sc.id, static: stat, records };
  } finally {
    page.close();
  }
}
