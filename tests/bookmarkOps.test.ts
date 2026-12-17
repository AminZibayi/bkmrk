import { describe, it, expect } from "vitest";
import type { Folder } from "../src/types.js";
import {
  cloneFolder,
  cleanFolderUrls,
  deduplicateFolder,
  getStats,
  getAllBookmarksWithPath,
} from "../web/src/utils/bookmarkOps.js";

function makeSampleTree(): Folder {
  return {
    type: "folder",
    title: "Bookmarks",
    children: [
      {
        type: "bookmark",
        title: "Example Tracked",
        url: "https://www.example.com/post?utm_source=x&fbclid=y&keep=1",
      },
      {
        type: "bookmark",
        title: "Invalid URL",
        url: "not-a-valid-url",
      },
      {
        type: "folder",
        title: "Dev",
        children: [
          {
            type: "bookmark",
            title: "Docs",
            url: "https://docs.example.com/guide#section-1",
          },
          {
            type: "bookmark",
            title: "Docs Duplicate",
            url: "  https://docs.example.com/guide#section-2  ",
          },
        ],
      },
    ],
  };
}

describe("bookmarkOps", () => {
  it("clones a folder tree deeply without mutating the source", () => {
    const original = makeSampleTree();
    const cloned = cloneFolder(original);

    expect(cloned).toEqual(original);
    expect(cloned).not.toBe(original);
    expect(cloned.children[2]).not.toBe(original.children[2]);

    (cloned.children[0] as { title: string }).title = "Modified";
    expect(original.children[0].title).toBe("Example Tracked");
  });

  it("strips tracking query parameters while keeping valid params and invalid URLs intact", () => {
    const original = makeSampleTree();
    const cleaned = cleanFolderUrls(original);

    expect((cleaned.children[0] as { url: string }).url).toBe(
      "https://www.example.com/post?keep=1"
    );
    expect((cleaned.children[1] as { url: string }).url).toBe("not-a-valid-url");
    expect(original.children[0]).toMatchObject({
      url: "https://www.example.com/post?utm_source=x&fbclid=y&keep=1",
    });
  });

  it("deduplicates bookmarks across nested folders using normalized URLs", () => {
    const original = makeSampleTree();
    const { cleanTree, removedCount } = deduplicateFolder(original);

    expect(removedCount).toBe(1);
    const devFolder = cleanTree.children[2] as Folder;
    expect(devFolder.children).toHaveLength(1);
    expect(devFolder.children[0].title).toBe("Docs");
  });

  it("computes accurate stats, domain counts, and invalid-url bucket", () => {
    const stats = getStats(makeSampleTree());

    expect(stats.totalBookmarks).toBe(4);
    expect(stats.totalFolders).toBe(1);
    expect(stats.duplicateCount).toBe(1);
    expect(stats.topDomains).toEqual([
      { domain: "docs.example.com", count: 2 },
      { domain: "example.com", count: 1 },
      { domain: "invalid-url", count: 1 },
    ]);
  });

  it("flattens bookmarks with their folder paths", () => {
    const flat = getAllBookmarksWithPath(makeSampleTree());

    expect(flat).toHaveLength(4);
    expect(flat[2].path).toEqual(["Bookmarks", "Dev"]);
  });
});
