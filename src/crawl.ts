import { JSDOM } from "jsdom";
import pLimit from "p-limit";

export type ExtractedPageData = {
  url: string;
  heading: string;
  first_paragraph: string;
  outgoing_links: string[];
  image_urls: string[];
};

export function normalizeURL(url: string): string {
  const urlObj = new URL(url);

  const hostPath = `${urlObj.hostname}${urlObj.pathname}`;

  if (hostPath.length > 0 && hostPath.endsWith("/")) {
    return hostPath.slice(0, -1);
  }

  return hostPath;
}

export function getHeadingFromHTML(html: string): string {
  const dom = new JSDOM(html);
  const document = dom.window.document;

  const h1 = document.querySelector("h1");
  if (h1?.textContent) {
    return h1.textContent.trim();
  }

  const h2 = document.querySelector("h2");
  if (h2?.textContent) {
    return h2.textContent.trim();
  }

  return "";
}

export function getFirstParagraphFromHTML(html: string): string {
  const dom = new JSDOM(html);
  const document = dom.window.document;

  const main = document.querySelector("main");
  const mainParagraph = main?.querySelector("p");

  if (mainParagraph?.textContent) {
    return mainParagraph.textContent.trim();
  }

  const firstParagraph = document.querySelector("p");
  if (firstParagraph?.textContent) {
    return firstParagraph.textContent.trim();
  }

  return "";
}

export function getURLsFromHTML(html: string, baseURL: string): string[] {
  const dom = new JSDOM(html);
  const document = dom.window.document;
  const anchors = document.querySelectorAll("a");
  const urls: string[] = [];

  for (const anchor of anchors) {
    const href = anchor.getAttribute("href");
    if (!href) {
      continue;
    }

    try {
      const url = new URL(href, baseURL);
      urls.push(url.href);
    } catch (err) {
      console.error(`invalid href: ${href}`, err);
    }
  }

  return urls;
}

export function getImagesFromHTML(html: string, baseURL: string): string[] {
  const dom = new JSDOM(html);
  const document = dom.window.document;
  const images = document.querySelectorAll("img");
  const imageURLs: string[] = [];

  for (const image of images) {
    const src = image.getAttribute("src");
    if (!src) {
      continue;
    }

    try {
      const url = new URL(src, baseURL);
      imageURLs.push(url.href);
    } catch (err) {
      console.error(`invalid image src: ${src}`, err);
    }
  }

  return imageURLs;
}

export function extractPageData(
  html: string,
  pageURL: string,
): ExtractedPageData {
  return {
    url: pageURL,
    heading: getHeadingFromHTML(html),
    first_paragraph: getFirstParagraphFromHTML(html),
    outgoing_links: getURLsFromHTML(html, pageURL),
    image_urls: getImagesFromHTML(html, pageURL),
  };
}

export class ConcurrentCrawler {
  private baseURL: string;
  private pages: Record<string, ExtractedPageData>;
  private limit: ReturnType<typeof pLimit>;
  private maxPages: number;
  private shouldStop: boolean;
  private allTasks: Set<Promise<void>>;

  constructor(baseURL: string, maxConcurrency: number, maxPages: number) {
    this.baseURL = baseURL;
    this.pages = {};
    this.limit = pLimit(maxConcurrency);
    this.maxPages = maxPages;
    this.shouldStop = false;
    this.allTasks = new Set();
  }

  private addPageVisit(normalizedURL: string): boolean {
    if (this.shouldStop) {
      return false;
    }

    if (this.pages[normalizedURL]) {
      return false;
    }

    if (Object.keys(this.pages).length >= this.maxPages) {
      this.shouldStop = true;
      console.log("Reached maximum number of pages to crawl.");
      return false;
    }

    return true;
  }

  private async getHTML(currentURL: string): Promise<string> {
    return await this.limit(async () => {
      try {
        const response = await fetch(currentURL, {
          headers: {
            "User-Agent": "BootCrawler/1.0",
          },
        });

        if (response.status >= 400) {
          console.error(
            `error fetching page: ${response.status} ${response.statusText}`,
          );
          return "";
        }

        const contentType = response.headers.get("content-type");
        if (!contentType || !contentType.includes("text/html")) {
          console.error(
            `non-html response: ${contentType ?? "unknown content type"}`,
          );
          return "";
        }

        return await response.text();
      } catch (err) {
        console.error("error fetching HTML:", err);
        return "";
      }
    });
  }

  private async crawlPage(currentURL: string): Promise<void> {
    if (this.shouldStop) {
      return;
    }

    const baseURLObj = new URL(this.baseURL);
    const currentURLObj = new URL(currentURL);

    if (baseURLObj.hostname !== currentURLObj.hostname) {
      return;
    }

    const normalizedCurrentURL = normalizeURL(currentURL);
    const isFirstVisit = this.addPageVisit(normalizedCurrentURL);

    if (!isFirstVisit) {
      return;
    }

    console.log(`actively crawling: ${currentURL}`);

    const html = await this.getHTML(currentURL);
    if (!html || this.shouldStop) {
      return;
    }

    const data = extractPageData(html, currentURL);
    this.pages[normalizedCurrentURL] = data;

    const crawlPromises: Promise<void>[] = [];

    for (const nextURL of data.outgoing_links) {
      if (this.shouldStop) {
        break;
      }

      const task = this.crawlPage(nextURL).finally(() => {
        this.allTasks.delete(task);
      });

      this.allTasks.add(task);
      crawlPromises.push(task);
    }

    await Promise.all(crawlPromises);
  }

  public async crawl(): Promise<Record<string, ExtractedPageData>> {
    const initialTask = this.crawlPage(this.baseURL).finally(() => {
      this.allTasks.delete(initialTask);
    });

    this.allTasks.add(initialTask);
    await initialTask;

    while (this.allTasks.size > 0) {
      await Promise.all([...this.allTasks]);
    }

    return this.pages;
  }
}

export async function crawlSiteAsync(
  baseURL: string,
  maxConcurrency: number = 3,
  maxPages: number = 50,
): Promise<Record<string, ExtractedPageData>> {
  const crawler = new ConcurrentCrawler(baseURL, maxConcurrency, maxPages);
  return await crawler.crawl();
}
