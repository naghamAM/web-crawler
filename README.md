# Web Crawler

A TypeScript-based web crawler that:

- Crawls websites recursively
- Uses concurrency (p-limit)
- Extracts page data (heading, paragraph, links, images)
- Outputs results as JSON

## Usage

```bash
npm run start <URL> <maxConcurrency> <maxPages>
