import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import StoryBar from "../components/StoryBar";
import NewsFeed from "../components/NewsFeed";
import tetBanner from "../assets/tet2027-banner.jpg";

const MARQUEE_WISHES = [
  "🧧 Chúc Mừng Năm Mới 2027 • Đinh Ngọ",
  "✨ Vạn Sự Như Ý • An Khang Thịnh Vượng",
  "🏮 Học Tập Tấn Tới • Vạn Điều May Mắn",
  "🌸 Letters Social Mini 5.0",
  "🎆 Chào Đón Xuân Sang Rực Rỡ Cùng Bạn Bè",
];

export default function HomePage({
  posts,
  filteredPosts,
  currentUser,
  stories,
  selectedLocation,
  onAddStory,
  onMarkStoryViewed,
  onReactStory,
  showSearch,
  searchQuery,
  onSearchChange,
  showFeed,
  onShowFeed,
  topics,
  topic,
  setTopic,
  likedOnly,
  setLikedOnly,
  loading,
  reloading,
  error,
  onReloadApi,
  localPostsCount,
  apiPostsCount,
  activeFiltersLabel,
  hasActiveFilters,
  onResetFilters,
  onLike,
  onToggleSave,
  onAddComment,
  onEditPost,
  onDeletePost,
  onSharePost,
  onSelectTopic,
  onSelectAuthor,
}) {
  const likedCount = posts.filter((p) => p.liked).length;
  const [slideIndex, setSlideIndex] = useState(0);
  const [paused, setPaused] = useState(false);

  const slides = [
    {
      kicker: "🧧 Tết 2027 • Đinh Ngọ",
      titlePrefix: "Xin chào, ",
      titleHighlight: currentUser.name,
      titleSuffix: " ✨",
      subtitle:
        "Vạn sự như ý · An khang thịnh vượng — Chia sẻ khoảnh khắc đầu xuân cùng bạn bè.",
      bgPosition: "center 35%",
    },
    {
      kicker: "🎆 Xuân Sum Vầy 2027",
      titlePrefix: "Kết nối & ",
      titleHighlight: "Chia sẻ khoảnh khắc",
      titleSuffix: " 🎉",
      subtitle:
        "Đăng ảnh, cảm xúc và lưu giữ những kỷ niệm rực rỡ đầu năm mới cùng cả lớp.",
      bgPosition: "center 55%",
    },
    {
      kicker: "🗺️ Du Xuân Khám Phá",
      titlePrefix: "Check-in ",
      titleHighlight: "Bản đồ Tết 2027",
      titleSuffix: " 📍",
      subtitle:
        "Xem bản đồ vệ tinh, lấy địa chỉ cụ thể và đính kèm vị trí vào từng bài viết.",
      bgPosition: "center 20%",
    },
  ];

  useEffect(() => {
    if (paused) return;
    const timer = setInterval(() => {
      setSlideIndex((prev) => (prev + 1) % 3);
    }, 4500);
    return () => clearInterval(timer);
  }, [paused]);

  const currentSlide = slides[slideIndex];

  return (
    <section aria-label="Trang chủ" className="page-section">
      <div
        className="home-hero"
        onMouseEnter={() => setPaused(true)}
        onMouseLeave={() => setPaused(false)}
      >
        <div
          className="home-hero-bg"
          aria-hidden="true"
          style={{
            backgroundImage: `linear-gradient(110deg, rgba(12, 16, 32, 0.46) 0%, rgba(153, 27, 27, 0.20) 55%, rgba(12, 16, 32, 0.28) 100%), url(${tetBanner})`,
            backgroundPosition: currentSlide.bgPosition,
          }}
        />
        <div className="home-hero-glow" aria-hidden="true" />

        <div className="home-hero-main">
          <div className="home-hero-content">
            <div key={slideIndex} className="home-hero-slide">
              <span className="home-hero-kicker">{currentSlide.kicker}</span>
              <h1>
                {currentSlide.titlePrefix}
                <span>{currentSlide.titleHighlight}</span>
                {currentSlide.titleSuffix}
              </h1>
              <p>{currentSlide.subtitle}</p>
            </div>

            <div className="home-hero-controls-row">
              <div className="home-hero-actions">
                <Link to="/create" className="hero-btn hero-btn-light">
                  ✍️ Viết bài mới
                </Link>
                <Link to="/map" className="hero-btn hero-btn-ghost">
                  📍 Khám phá bản đồ
                </Link>
              </div>

              <div className="home-hero-dots" role="tablist" aria-label="Chọn banner">
                {slides.map((s, idx) => (
                  <button
                    key={s.kicker}
                    type="button"
                    role="tab"
                    aria-selected={slideIndex === idx}
                    aria-label={`Slide ${idx + 1}: ${s.kicker}`}
                    className={`home-hero-dot ${slideIndex === idx ? "active" : ""}`}
                    onClick={() => setSlideIndex(idx)}
                  />
                ))}
              </div>
            </div>
          </div>

          <div className="home-hero-stats">
            <div>
              <strong>{posts.length}</strong>
              <span>Bài viết</span>
            </div>
            <div>
              <strong>{stories.length}</strong>
              <span>Tin mới</span>
            </div>
            <div>
              <strong>{likedCount}</strong>
              <span>Đã thích</span>
            </div>
          </div>
        </div>

        <div className="home-hero-marquee" aria-hidden="true">
          <div className="home-hero-marquee-track">
            {[...MARQUEE_WISHES, ...MARQUEE_WISHES].map((wish, idx) => (
              <span key={`${wish}-${idx}`} className="home-hero-marquee-item">
                {wish}
              </span>
            ))}
          </div>
        </div>
      </div>

      {showSearch && (
        <div className="ig-search-bar card">
          <svg
            viewBox="0 0 24 24"
            width="16"
            height="16"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <circle cx="11" cy="11" r="8" />
            <line x1="21" y1="21" x2="16.65" y2="16.65" />
          </svg>
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Tìm bài viết, @username, #chủđề..."
            autoFocus
          />
          {searchQuery && (
            <button
              type="button"
              className="search-clear"
              onClick={() => onSearchChange("")}
              aria-label="Xóa tìm kiếm"
            >
              ×
            </button>
          )}
        </div>
      )}

      <StoryBar
        stories={stories}
        currentUser={currentUser}
        selectedLocation={selectedLocation}
        onAddStory={onAddStory}
        onMarkViewed={onMarkStoryViewed}
        onReactStory={onReactStory}
      />

      <div className="composer-toggle-bar">
        <Link to="/create" className="btn-primary router-btn-link">
          Tạo bài viết
        </Link>
        <button
          type="button"
          className="btn-secondary"
          onClick={onReloadApi}
          disabled={loading || reloading}
        >
          {reloading ? "Đang tải lại..." : "Tải lại từ API"}
        </button>
      </div>

      {loading && (
        <p className="api-status" role="status">
          Đang tải bài viết từ API...
        </p>
      )}
      {reloading && (
        <p className="api-status" role="status">
          Đang tải lại bài viết từ API...
        </p>
      )}
      {error && (
        <p className="api-error" role="alert">
          {error}. Đang dùng dữ liệu mẫu.
        </p>
      )}

      {showFeed ? (
        <>
          <div className="card feed-filter-bar filters">
            <div className="feed-filter-controls">
              <div className="topic-filter-group">
                <label htmlFor="topic-filter">Chủ đề: </label>
                <select
                  id="topic-filter"
                  value={topic}
                  onChange={(e) => setTopic(e.target.value)}
                >
                  <option value="Tất cả">Tất cả</option>
                  {topics.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                  <option value="Công nghệ">Công nghệ</option>
                </select>
              </div>

              <label className="liked-filter-label">
                <input
                  type="checkbox"
                  checked={likedOnly}
                  onChange={(e) => setLikedOnly(e.target.checked)}
                />
                <span>Chỉ xem bài đã thích</span>
              </label>
            </div>

            <div className="feed-filter-meta">
              <span className="filter-counter">
                Đang hiển thị {filteredPosts.length}/{posts.length} bài viết
                {localPostsCount > 0 && ` (Cục bộ: ${localPostsCount}`}
                {apiPostsCount > 0 && ` · API: ${apiPostsCount}`}
                {localPostsCount > 0 && ")"}
              </span>
              {hasActiveFilters && (
                <button
                  type="button"
                  className="btn-link"
                  onClick={onResetFilters}
                >
                  Xóa bộ lọc
                </button>
              )}
            </div>
          </div>

          <NewsFeed
            posts={filteredPosts}
            currentUser={currentUser}
            activeFiltersLabel={activeFiltersLabel}
            hasActiveFilters={hasActiveFilters}
            onResetFilters={onResetFilters}
            onToggleLike={onLike}
            onToggleSave={onToggleSave}
            onAddComment={onAddComment}
            onEditPost={onEditPost}
            onDeletePost={onDeletePost}
            onSharePost={onSharePost}
            onSelectTopic={onSelectTopic}
            onSelectAuthor={onSelectAuthor}
          />
        </>
      ) : (
        <div className="card empty-state">
          <p>Bảng tin đang được ẩn.</p>
          <button
            type="button"
            className="btn-primary"
            onClick={onShowFeed}
          >
            Hiện bảng tin
          </button>
        </div>
      )}
    </section>
  );
}
