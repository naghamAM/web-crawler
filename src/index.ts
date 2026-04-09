import { crawlSiteAsync } from "./crawl";
import { writeJSONReport } from "./report";

async function main() {
  const args = process.argv.slice(2);

  if (args.length < 1) {
    console.error("no website provided");
    process.exit(1);
  }

  if (args.length > 3) {
    console.error("too many arguments provided");
    process.exit(1);
  }

  const baseURL = args[0];
  const maxConcurrency = args[1] ? Number(args[1]) : 3;
  const maxPages = args[2] ? Number(args[2]) : 50;

  if (Number.isNaN(maxConcurrency) || maxConcurrency < 1) {
    console.error("maxConcurrency must be a positive number");
    process.exit(1);
  }

  if (Number.isNaN(maxPages) || maxPages < 1) {
    console.error("maxPages must be a positive number");
    process.exit(1);
  }

  console.log(`starting crawl of: ${baseURL}`);
  console.log(`max concurrency: ${maxConcurrency}`);
  console.log(`max pages: ${maxPages}`);

  const pages = await crawlSiteAsync(baseURL, maxConcurrency, maxPages);

  console.log("Finished crawling.");
  const firstPage = Object.values(pages)[0];
  if (firstPage) {
    console.log(
      `First page record: ${firstPage["url"]} - ${firstPage["heading"]}`,
    );
  }

  writeJSONReport(pages, "report.json");
  console.log("JSON report written to report.json");
}

main();
