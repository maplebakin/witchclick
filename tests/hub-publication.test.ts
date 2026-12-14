import { expect, it } from "vitest";
import { HUB_DEFINITIONS } from "../src/data/hubs";
import { loadAllPosts } from "../src/utils/posts";

it("keeps every curated playlist connected to published articles", () => {
  const live = new Set(loadAllPosts().map(post => post.slug));
  for (const hub of Object.values(HUB_DEFINITIONS)) {
    for (const playlist of hub.playlists) {
      const label = `${hub.slug}/${playlist.key}`;
      expect(playlist.posts.filter(slug => !live.has(slug)), label).toEqual([]);
      expect(new Set(playlist.posts).size, label).toBe(playlist.posts.length);
    }
  }
});
