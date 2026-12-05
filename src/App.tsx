import { useEffect, useMemo, useState } from "react";

type Book = {
  id: string;
  title: string;
  author: string;
  genre: string;
  cover: string;
  coverTitle: string;
  coverNote: string;
};

const books: Book[] = [
  {
    id: "midnight-library",
    title: "The Midnight Library",
    author: "Matt Haig",
    genre: "Fiction",
    cover: "cover-moonlit",
    coverTitle: "The Midnight Library",
    coverNote: "A novel",
  },
  {
    id: "secret-garden",
    title: "The Secret Garden",
    author: "Frances Hodgson Burnett",
    genre: "Children's Book",
    cover: "cover-garden",
    coverTitle: "The Secret Garden",
    coverNote: "A timeless classic",
  },
  {
    id: "ocean-at-the-end",
    title: "The Ocean at the End of the Lane",
    author: "Neil Gaiman",
    genre: "Fantasy",
    cover: "cover-sea",
    coverTitle: "The Ocean at the End of the Lane",
    coverNote: "A novel",
  },
  {
    id: "silent-patient",
    title: "The Silent Patient",
    author: "Alex Michaelides",
    genre: "Horror",
    cover: "cover-amber",
    coverTitle: "The Silent Patient",
    coverNote: "A psychological thriller",
  },
  {
    id: "little-prince",
    title: "The Little Prince",
    author: "Antoine de Saint-Exupéry",
    genre: "Children's Book",
    cover: "cover-violet",
    coverTitle: "The Little Prince",
    coverNote: "A beloved story",
  },
  {
    id: "educated",
    title: "Educated",
    author: "Tara Westover",
    genre: "Non-Fiction",
    cover: "cover-sunrise",
    coverTitle: "Educated",
    coverNote: "A memoir",
  },
  {
    id: "project-hail-mary",
    title: "Project Hail Mary",
    author: "Andy Weir",
    genre: "Sci-Fi",
    cover: "cover-forest",
    coverTitle: "Project Hail Mary",
    coverNote: "A novel",
  },
  {
    id: "book-lovers",
    title: "Book Lovers",
    author: "Emily Henry",
    genre: "Romance",
    cover: "cover-sky",
    coverTitle: "Book Lovers",
    coverNote: "A novel",
  },
  {
    id: "six-of-crows",
    title: "Six of Crows",
    author: "Leigh Bardugo",
    genre: "Fantasy",
    cover: "cover-violet",
    coverTitle: "Six of Crows",
    coverNote: "A thrilling adventure",
  },
  {
    id: "good-omens",
    title: "Good Omens",
    author: "Terry Pratchett & Neil Gaiman",
    genre: "Fiction",
    cover: "cover-amber",
    coverTitle: "Good Omens",
    coverNote: "The nice and accurate prophecies",
  },
  {
    id: "brief-history",
    title: "A Brief History of Time",
    author: "Stephen Hawking",
    genre: "Educational",
    cover: "cover-moonlit",
    coverTitle: "A Brief History of Time",
    coverNote: "From the Big Bang to Black Holes",
  },
  {
    id: "hidden-figures",
    title: "Hidden Figures",
    author: "Margot Lee Shetterly",
    genre: "History",
    cover: "cover-sunrise",
    coverTitle: "Hidden Figures",
    coverNote: "The American dream",
  },
  {
    id: "hunger-games",
    title: "The Hunger Games",
    author: "Suzanne Collins",
    genre: "Action",
    cover: "cover-forest",
    coverTitle: "The Hunger Games",
    coverNote: "A novel",
  },
];

const categories = [
  "All",
  "Action",
  "Romance",
  "Horror",
  "Sci-Fi",
  "Fantasy",
  "Fiction",
  "Non-Fiction",
  "History",
  "Educational",
  "Children's Book",
];

function SearchIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="10.8" cy="10.8" r="6.3" />
      <path d="m15.4 15.4 4.1 4.1" />
    </svg>
  );
}

function App() {
  const [activeCategory, setActiveCategory] = useState("All");
  const [searchTerm, setSearchTerm] = useState("");
  const [borrowedBooks, setBorrowedBooks] = useState<Set<string>>(() => new Set());

  const visibleBooks = useMemo(() => {
    const query = searchTerm.trim().toLocaleLowerCase();

    return books.filter((book) => {
      const matchesCategory = activeCategory === "All" || book.genre === activeCategory;
      const searchableText = `${book.title} ${book.author} ${book.genre}`.toLocaleLowerCase();
      return matchesCategory && (!query || searchableText.includes(query));
    });
  }, [activeCategory, searchTerm]);

  useEffect(() => {
    function focusSearch(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        document.querySelector<HTMLInputElement>("#searchInput")?.focus();
      }
    }

    document.addEventListener("keydown", focusSearch);
    return () => document.removeEventListener("keydown", focusSearch);
  }, []);

  function toggleBorrow(bookId: string) {
    setBorrowedBooks((currentBooks) => {
      const nextBooks = new Set(currentBooks);
      if (nextBooks.has(bookId)) {
        nextBooks.delete(bookId);
      } else {
        nextBooks.add(bookId);
      }
      return nextBooks;
    });
  }

  return (
    <>
      <header className="site-header">
        <div className="header-inner">
          <a className="brand" href="#" aria-label="Charissa Library home">
            <span className="brand-mark" aria-hidden="true">B</span>
            <span className="brand-copy">
              <span className="brand-name">Charissa Library</span>
              <span className="brand-tagline">The neighborhood library</span>
            </span>
          </a>

          <label className="search-box">
            <SearchIcon />
            <input
              id="searchInput"
              type="search"
              placeholder="Search books, authors, or genres"
              autoComplete="off"
              aria-label="Search books, authors, or genres"
              value={searchTerm}
              onChange={(event) => setSearchTerm(event.target.value)}
            />
            <kbd aria-hidden="true"><span>⌘</span> K</kbd>
          </label>

          <div className="welcome">
            <span className="welcome-copy">
              <span className="welcome-label">Welcome to</span>
              <span className="welcome-title">your next chapter</span>
            </span>
            <span className="profile-mark" aria-hidden="true">
              <svg viewBox="0 0 24 24">
                <circle cx="12" cy="7.5" r="2.4" />
                <path d="M7.5 19v-1.6a4.5 4.5 0 0 1 9 0V19zM12 10v4m-2-2h4" />
              </svg>
            </span>
          </div>
        </div>
      </header>

      <main className="page-shell">
        <section className="hero" aria-labelledby="hero-title">
          <div className="hero-rings" aria-hidden="true" />
          <div className="hero-copy">
            <p className="eyebrow-pill"><span />A little wonder, waiting on every shelf</p>
            <h1 id="hero-title">
              Find a story <span>worth<br className="desktop-break" /> staying up for.</span>
            </h1>
            <p className="hero-description">
              Browse the collection, discover a new favorite, and borrow a book to take home.
            </p>
          </div>
          <div className="hero-stats" aria-label="Collection summary">
            <div className="stat-card">
              <strong>{books.length}</strong>
              <span>Books to explore</span>
            </div>
            <div className="stat-card">
              <strong>{borrowedBooks.size}</strong>
              <span>On the shelf</span>
            </div>
          </div>
        </section>

        <nav className="category-list" aria-label="Filter books by category">
          {categories.map((category) => (
            <button
              className="category-chip"
              type="button"
              aria-pressed={category === activeCategory}
              key={category}
              onClick={() => setActiveCategory(category)}
            >
              {category}
            </button>
          ))}
        </nav>

        <section className="collection" aria-labelledby="collection-title">
          <div className="collection-heading">
            <div>
              <p className="section-kicker">The collection</p>
              <h2 id="collection-title">Picked for curious minds</h2>
            </div>
            <p className="results-count" aria-live="polite">
              {visibleBooks.length} {visibleBooks.length === 1 ? "book" : "books"} in this view
            </p>
          </div>

          <div className="book-grid">
            {visibleBooks.length === 0 ? (
              <div className="empty-state">
                <span className="empty-icon" aria-hidden="true"><SearchIcon /></span>
                <h3>No stories found just yet</h3>
                <p>Try a different title, author, or category.</p>
              </div>
            ) : (
              visibleBooks.map((book) => {
                const isBorrowed = borrowedBooks.has(book.id);
                return (
                  <article className="book-card" key={book.id}>
                    <div className={`book-cover ${book.cover}`} role="img" aria-label={`Illustrated cover for ${book.title}`}>
                      <span className="cover-decoration" aria-hidden="true" />
                      <div className="cover-label">
                        <span>{book.coverNote}</span>
                        <strong>{book.coverTitle}</strong>
                      </div>
                    </div>
                    <div className="book-info">
                      <div className="book-meta">
                        <span className="genre-label">{book.genre}</span>
                        <span className="availability">{isBorrowed ? "On your shelf" : "Available"}</span>
                      </div>
                      <h3 className="book-title" title={book.title}>{book.title}</h3>
                      <p className="book-author">{book.author}</p>
                      <button
                        className={`borrow-button${isBorrowed ? " is-borrowed" : ""}`}
                        type="button"
                        aria-pressed={isBorrowed}
                        onClick={() => toggleBorrow(book.id)}
                      >
                        {isBorrowed ? "On your shelf · Remove" : "Borrow this book"}
                      </button>
                    </div>
                  </article>
                );
              })
            )}
          </div>
        </section>

        <footer className="site-footer">
          <span className="footer-mark" aria-hidden="true">B</span>
          <p>A little more wonder, one page at a time.</p>
          <span className="footer-note">Charissa Library · Neighborhood library</span>
        </footer>
      </main>
    </>
  );
}

export default App;
