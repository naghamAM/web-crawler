import { test, expect } from "vitest";
import {
  normalizeURL,
  getHeadingFromHTML,
  getFirstParagraphFromHTML,
  getURLsFromHTML,
  getImagesFromHTML,
  extractPageData,
} from "./crawl";

test("normalizeURL strips protocol", () => {
  const input = "https://blog.boot.dev/path";
  const actual = normalizeURL(input);
  const expected = "blog.boot.dev/path";
  expect(actual).toBe(expected);
});

test("normalizeURL strips trailing slash", () => {
  const input = "https://blog.boot.dev/path/";
  const actual = normalizeURL(input);
  const expected = "blog.boot.dev/path";
  expect(actual).toBe(expected);
});

test("normalizeURL handles http and https the same", () => {
  const input = "http://blog.boot.dev/path/";
  const actual = normalizeURL(input);
  const expected = "blog.boot.dev/path";
  expect(actual).toBe(expected);
});

test("normalizeURL lowercases hostname", () => {
  const input = "https://BLOG.boot.dev/path/";
  const actual = normalizeURL(input);
  const expected = "blog.boot.dev/path";
  expect(actual).toBe(expected);
});

test("normalizeURL keeps path", () => {
  const input = "https://www.boot.dev/blog/path";
  const actual = normalizeURL(input);
  const expected = "www.boot.dev/blog/path";
  expect(actual).toBe(expected);
});

test("getHeadingFromHTML basic h1", () => {
  const inputBody = `<html><body><h1>Test Title</h1></body></html>`;
  const actual = getHeadingFromHTML(inputBody);
  const expected = "Test Title";
  expect(actual).toEqual(expected);
});

test("getHeadingFromHTML fallback to h2", () => {
  const inputBody = `<html><body><h2>Fallback Title</h2></body></html>`;
  const actual = getHeadingFromHTML(inputBody);
  const expected = "Fallback Title";
  expect(actual).toEqual(expected);
});

test("getHeadingFromHTML returns empty when no heading", () => {
  const inputBody = `<html><body><p>No heading here</p></body></html>`;
  const actual = getHeadingFromHTML(inputBody);
  const expected = "";
  expect(actual).toEqual(expected);
});

test("getFirstParagraphFromHTML basic", () => {
  const inputBody = `<html><body><p>First paragraph.</p></body></html>`;
  const actual = getFirstParagraphFromHTML(inputBody);
  const expected = "First paragraph.";
  expect(actual).toEqual(expected);
});

test("getFirstParagraphFromHTML main priority", () => {
  const inputBody = `
    <html><body>
      <p>Outside paragraph.</p>
      <main>
        <p>Main paragraph.</p>
      </main>
    </body></html>
  `;
  const actual = getFirstParagraphFromHTML(inputBody);
  const expected = "Main paragraph.";
  expect(actual).toEqual(expected);
});

test("getFirstParagraphFromHTML returns empty when no p", () => {
  const inputBody = `<html><body><div>No paragraph</div></body></html>`;
  const actual = getFirstParagraphFromHTML(inputBody);
  const expected = "";
  expect(actual).toEqual(expected);
});

test("getURLsFromHTML absolute", () => {
  const inputURL = "https://crawler-test.com";
  const inputBody = `<html><body><a href="https://crawler-test.com/path/one"><span>Boot.dev</span></a></body></html>`;

  const actual = getURLsFromHTML(inputBody, inputURL);
  const expected = ["https://crawler-test.com/path/one"];

  expect(actual).toEqual(expected);
});

test("getURLsFromHTML relative", () => {
  const inputURL = "https://crawler-test.com";
  const inputBody = `<html><body><a href="/path/one"><span>Boot.dev</span></a></body></html>`;

  const actual = getURLsFromHTML(inputBody, inputURL);
  const expected = ["https://crawler-test.com/path/one"];

  expect(actual).toEqual(expected);
});

test("getURLsFromHTML gets all anchor tags", () => {
  const inputURL = "https://crawler-test.com";
  const inputBody = `
    <html><body>
      <a href="/path/one">One</a>
      <a href="https://crawler-test.com/path/two">Two</a>
      <a href="/path/three">Three</a>
    </body></html>
  `;

  const actual = getURLsFromHTML(inputBody, inputURL);
  const expected = [
    "https://crawler-test.com/path/one",
    "https://crawler-test.com/path/two",
    "https://crawler-test.com/path/three",
  ];

  expect(actual).toEqual(expected);
});

test("getImagesFromHTML relative", () => {
  const inputURL = "https://crawler-test.com";
  const inputBody = `<html><body><img src="/logo.png" alt="Logo"></body></html>`;

  const actual = getImagesFromHTML(inputBody, inputURL);
  const expected = ["https://crawler-test.com/logo.png"];

  expect(actual).toEqual(expected);
});

test("getImagesFromHTML absolute", () => {
  const inputURL = "https://crawler-test.com";
  const inputBody = `<html><body><img src="https://cdn.crawler-test.com/logo.png" alt="Logo"></body></html>`;

  const actual = getImagesFromHTML(inputBody, inputURL);
  const expected = ["https://cdn.crawler-test.com/logo.png"];

  expect(actual).toEqual(expected);
});

test("getImagesFromHTML ignores missing src", () => {
  const inputURL = "https://crawler-test.com";
  const inputBody = `<html><body><img alt="Logo"><img src="/real.png"></body></html>`;

  const actual = getImagesFromHTML(inputBody, inputURL);
  const expected = ["https://crawler-test.com/real.png"];

  expect(actual).toEqual(expected);
});

test("extractPageData basic", () => {
  const inputURL = "https://crawler-test.com";
  const inputBody = `
    <html><body>
      <h1>Test Title</h1>
      <p>This is the first paragraph.</p>
      <a href="/link1">Link 1</a>
      <img src="/image1.jpg" alt="Image 1">
    </body></html>
  `;

  const actual = extractPageData(inputBody, inputURL);
  const expected = {
    url: "https://crawler-test.com",
    heading: "Test Title",
    first_paragraph: "This is the first paragraph.",
    outgoing_links: ["https://crawler-test.com/link1"],
    image_urls: ["https://crawler-test.com/image1.jpg"],
  };

  expect(actual).toEqual(expected);
});

test("extractPageData handles fallback heading and main paragraph", () => {
  const inputURL = "https://crawler-test.com/page";
  const inputBody = `
    <html><body>
      <h2>Fallback Heading</h2>
      <p>Outside paragraph.</p>
      <main>
        <p>Main paragraph.</p>
      </main>
      <a href="/about">About</a>
      <img src="/cover.png" alt="Cover">
    </body></html>
  `;

  const actual = extractPageData(inputBody, inputURL);
  const expected = {
    url: "https://crawler-test.com/page",
    heading: "Fallback Heading",
    first_paragraph: "Main paragraph.",
    outgoing_links: ["https://crawler-test.com/about"],
    image_urls: ["https://crawler-test.com/cover.png"],
  };

  expect(actual).toEqual(expected);
});

test("extractPageData handles empty values", () => {
  const inputURL = "https://crawler-test.com/empty";
  const inputBody = `<html><body><div>No useful content</div></body></html>`;

  const actual = extractPageData(inputBody, inputURL);
  const expected = {
    url: "https://crawler-test.com/empty",
    heading: "",
    first_paragraph: "",
    outgoing_links: [],
    image_urls: [],
  };

  expect(actual).toEqual(expected);
});
