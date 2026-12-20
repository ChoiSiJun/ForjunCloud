package forjun.web.module.blog.domain;

import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;

class BlogPostPreviewTest {

    @Test
    void validatesAllowedThumbnailUrlPrefixesAndRejectsDangerousOrMalformedValues() {
        assertThat(BlogPostPreview.isValidThumbnailUrl("https://cdn.example.com/a.jpg")).isTrue();
        assertThat(BlogPostPreview.isValidThumbnailUrl("http://cdn.example.com/a.jpg")).isTrue();
        assertThat(BlogPostPreview.isValidThumbnailUrl("/api/files/download/blog/a.jpg")).isTrue();
        assertThat(BlogPostPreview.isValidThumbnailUrl("https://example.com/" + "a".repeat(980))).isTrue();

        assertThat(BlogPostPreview.isValidThumbnailUrl(null)).isFalse();
        assertThat(BlogPostPreview.isValidThumbnailUrl("")).isFalse();
        assertThat(BlogPostPreview.isValidThumbnailUrl("javascript:alert(1)")).isFalse();
        assertThat(BlogPostPreview.isValidThumbnailUrl("data:image/png;base64,AAAA")).isFalse();
        assertThat(BlogPostPreview.isValidThumbnailUrl("/uploads/blog/a.jpg")).isFalse();
        assertThat(BlogPostPreview.isValidThumbnailUrl("https://example.com/a b.jpg")).isFalse();
        assertThat(BlogPostPreview.isValidThumbnailUrl("https://example.com/a\nb.jpg")).isFalse();
        assertThat(BlogPostPreview.isValidThumbnailUrl("https://example.com/a\u0000b.jpg")).isFalse();
        assertThat(BlogPostPreview.isValidThumbnailUrl("https://example.com/" + "a".repeat(981))).isFalse();
        assertThat(BlogPostPreview.isValidThumbnailUrl("/api/files/download/")).isFalse();
        assertThat(BlogPostPreview.isValidThumbnailUrl("/api/files/download/../secret.txt")).isFalse();
        assertThat(BlogPostPreview.isValidThumbnailUrl("/api/files/download/blog/../../secret.txt")).isFalse();
        assertThat(BlogPostPreview.isValidThumbnailUrl("/api/files/download/%2e%2e/secret.txt")).isFalse();
        assertThat(BlogPostPreview.isValidThumbnailUrl("/api/files/download/%2E%2E/secret.txt")).isFalse();
        assertThat(BlogPostPreview.isValidThumbnailUrl("/api/files/download/blog\\a.jpg")).isFalse();
        assertThat(BlogPostPreview.isValidThumbnailUrl("https://")).isFalse();
        assertThat(BlogPostPreview.isValidThumbnailUrl("http://")).isFalse();
        assertThat(BlogPostPreview.isValidThumbnailUrl("https:///only-path")).isFalse();
        assertThat(BlogPostPreview.isValidThumbnailUrl("https://example.com\\a.jpg")).isFalse();
    }

    @Test
    void extractsFirstValidImageUrlAndSkipsDangerousSchemes() {
        String body = """
                ![bad](javascript:alert(1))
                ![inline](data:image/png;base64,AAAA)
                ![카페](/api/files/download/blog/first.jpg "오늘의 카페")
                ![둘째](https://cdn.example.com/second.jpg)
                """;
        assertThat(BlogPostPreview.extractFirstImageUrl(body))
                .isEqualTo("/api/files/download/blog/first.jpg");
        assertThat(BlogPostPreview.extractFirstImageUrl("이미지가 없는 본문")).isNull();
        assertThat(BlogPostPreview.extractFirstImageUrl(null)).isNull();
    }

    @Test
    void prefersStoredThumbnailUrlAndFallsBackToFirstBodyImage() {
        String body = "![카페](/api/files/download/blog/body.jpg)\n오늘의 기록";
        assertThat(BlogPostPreview.resolveThumbnailUrl("/api/files/download/blog/cover.jpg", body))
                .isEqualTo("/api/files/download/blog/cover.jpg");
        assertThat(BlogPostPreview.resolveThumbnailUrl(null, body))
                .isEqualTo("/api/files/download/blog/body.jpg");
        assertThat(BlogPostPreview.resolveThumbnailUrl(null, "텍스트만 있는 글")).isNull();
    }

    @Test
    void extractsPlainTextExcerptAndTruncatesAt160CharactersWithEllipsis() {
        String markdown = """
                # 주말 산책
                ![카페](/api/files/download/blog/a.jpg "사진")
                > **따뜻한** *커피*와 ~~피곤함~~을 내려놓은 [동네 카페](https://example.com)
                - 첫 번째 `기록`
                ```txt
                코드 메모
                ```
                """;
        assertThat(BlogPostPreview.extractExcerpt(markdown))
                .isEqualTo("주말 산책 따뜻한 커피와 피곤함을 내려놓은 동네 카페 첫 번째 기록 코드 메모");

        assertThat(BlogPostPreview.extractExcerpt("![only](/api/files/download/blog/a.jpg)\n   ")).isEmpty();
        assertThat(BlogPostPreview.extractExcerpt("")).isEmpty();
        assertThat(BlogPostPreview.extractExcerpt(null)).isEmpty();

        String longText = "가".repeat(200);
        String excerpt = BlogPostPreview.extractExcerpt(longText);
        assertThat(excerpt).hasSize(160);
        assertThat(excerpt).endsWith("…");
        assertThat(excerpt).startsWith("가".repeat(159));
    }
}
