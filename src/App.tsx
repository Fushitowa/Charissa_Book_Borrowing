import { useEffect, useMemo, useState, type FormEvent } from "react";
import type { Session } from "@supabase/supabase-js";
import type { Book, BorrowRequest } from "./lib/database.types";
import { supabase } from "./lib/supabase";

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

const coverIdsByTitle: Record<string, number> = {
  "The Midnight Library": 10313767,
  "The Secret Garden": 12622062,
  "The Ocean at the End of the Lane": 7258156,
  "The Silent Patient": 9407338,
  "The Little Prince": 10708272,
  Educated: 8314077,
  "Project Hail Mary": 11200092,
  "Book Lovers": 11567819,
  "Six of Crows": 12667417,
  "Good Omens": 10482258,
  "A Brief History of Time": 10432365,
  "Hidden Figures": 10661694,
  "The Hunger Games": 12646537,
};

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : "Something went wrong. Please try again.";
}

function SearchIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="10.8" cy="10.8" r="6.3" />
      <path d="m15.4 15.4 4.1 4.1" />
    </svg>
  );
}

function App() {
  const [books, setBooks] = useState<Book[]>([]);
  const [loadedCoverIds, setLoadedCoverIds] = useState<Set<string>>(() => new Set());
  const [borrowRequests, setBorrowRequests] = useState<BorrowRequest[]>([]);
  const [session, setSession] = useState<Session | null>(null);
  const [activeCategory, setActiveCategory] = useState("All");
  const [searchTerm, setSearchTerm] = useState("");
  const [isLoadingBooks, setIsLoadingBooks] = useState(true);
  const [isLoadingRequests, setIsLoadingRequests] = useState(false);
  const [isSubmittingAuth, setIsSubmittingAuth] = useState(false);
  const [isAuthDialogOpen, setIsAuthDialogOpen] = useState(false);
  const [authMode, setAuthMode] = useState<"signIn" | "signUp">("signIn");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [authMessage, setAuthMessage] = useState("");
  const [pageMessage, setPageMessage] = useState("");
  const [busyBookId, setBusyBookId] = useState<string | null>(null);

  const visibleBooks = useMemo(() => {
    const query = searchTerm.trim().toLocaleLowerCase();

    return books.filter((book) => {
      const matchesCategory = activeCategory === "All" || book.genre === activeCategory;
      const searchableText = `${book.title} ${book.author} ${book.genre}`.toLocaleLowerCase();
      return matchesCategory && (!query || searchableText.includes(query));
    });
  }, [activeCategory, books, searchTerm]);

  const requestByBook = useMemo(() => {
    const requests = new Map<string, BorrowRequest>();
    for (const request of borrowRequests) {
      if (!requests.has(request.book_id)) requests.set(request.book_id, request);
    }
    return requests;
  }, [borrowRequests]);

  const activeRequestCount = [...requestByBook.values()].filter(
    (request) => request.status === "pending" || request.status === "approved",
  ).length;

  useEffect(() => {
    const client = supabase;
    if (!client) {
      setIsLoadingBooks(false);
      return;
    }

    let active = true;

    async function loadBooks(database: NonNullable<typeof supabase>) {
      const { data, error } = await database.from("books").select("*").order("title");
      if (!active) return;

      if (error) {
        setPageMessage(`Couldn't load the book collection: ${error.message}`);
      } else {
        setBooks(data ?? []);
      }
      setIsLoadingBooks(false);
    }

    void loadBooks(client).catch((error: unknown) => {
      if (!active) return;
      setPageMessage(`Couldn't load the book collection: ${errorMessage(error)}`);
      setIsLoadingBooks(false);
    });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const client = supabase;
    if (!client) return;

    let active = true;
    const {
      data: { subscription },
    } = client.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
      setAuthMessage("");
    });

    void client.auth.getSession().then(({ data, error }) => {
      if (!active) return;
      if (error) setAuthMessage(`Couldn't check your sign-in: ${error.message}`);
      setSession(data.session);
    }).catch((error: unknown) => {
      if (active) setAuthMessage(`Couldn't check your sign-in: ${errorMessage(error)}`);
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    const client = supabase;
    const currentSession = session;
    if (!client || !currentSession) {
      setBorrowRequests([]);
      setIsLoadingRequests(false);
      return;
    }

    let active = true;
    setIsLoadingRequests(true);

    async function loadRequests(database: NonNullable<typeof supabase>, borrowerSession: Session) {
      const { data, error } = await database
        .from("borrow_requests")
        .select("*")
        .eq("borrower_id", borrowerSession.user.id)
        .order("requested_at", { ascending: false });

      if (!active) return;
      if (error) {
        setPageMessage(`Couldn't load your requests: ${error.message}`);
      } else {
        setBorrowRequests(data ?? []);
      }
      setIsLoadingRequests(false);
    }

    void loadRequests(client, currentSession).catch((error: unknown) => {
      if (!active) return;
      setPageMessage(`Couldn't load your requests: ${errorMessage(error)}`);
      setIsLoadingRequests(false);
    });

    return () => {
      active = false;
    };
  }, [session]);

  useEffect(() => {
    function focusSearch(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        document.querySelector<HTMLInputElement>("#searchInput")?.focus();
      }
      if (event.key === "Escape") setIsAuthDialogOpen(false);
    }

    document.addEventListener("keydown", focusSearch);
    return () => document.removeEventListener("keydown", focusSearch);
  }, []);

  async function handleAuthSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase) return;

    setIsSubmittingAuth(true);
    setAuthMessage("");

    try {
      const result =
        authMode === "signUp"
          ? await supabase.auth.signUp({ email, password })
          : await supabase.auth.signInWithPassword({ email, password });

      if (result.error) {
        setAuthMessage(result.error.message);
      } else if (authMode === "signUp" && !result.data.session) {
        setAuthMessage("Check your email to confirm your account, then sign in.");
      } else {
        setIsAuthDialogOpen(false);
        setPassword("");
      }
    } catch (error: unknown) {
      setAuthMessage(errorMessage(error));
    } finally {
      setIsSubmittingAuth(false);
    }
  }

  async function handleSignOut() {
    if (!supabase) return;

    const { error } = await supabase.auth.signOut();
    if (error) setPageMessage(`Couldn't sign out: ${error.message}`);
    else setPageMessage("");
  }

  async function handleBookAction(book: Book) {
    if (!supabase) return;
    if (!session) {
      setAuthMode("signIn");
      setAuthMessage("Sign in or create an account to request a book.");
      setIsAuthDialogOpen(true);
      return;
    }

    const request = requestByBook.get(book.id);
    if (request?.status === "approved") return;

    setBusyBookId(book.id);
    setPageMessage("");

    try {
      const result =
        request?.status === "pending"
          ? await supabase.rpc("cancel_borrow_request", { p_request_id: request.id })
          : await supabase.rpc("request_book", { p_book_id: book.id });

      if (result.error) {
        setPageMessage(result.error.message);
        return;
      }

      const [requestsResult, booksResult] = await Promise.all([
        supabase
          .from("borrow_requests")
          .select("*")
          .eq("borrower_id", session.user.id)
          .order("requested_at", { ascending: false }),
        supabase.from("books").select("*").order("title"),
      ]);

      if (requestsResult.error) {
        setPageMessage(`Your request was saved, but the list couldn't refresh: ${requestsResult.error.message}`);
      } else {
        setBorrowRequests(requestsResult.data ?? []);
      }
      if (booksResult.error) {
        setPageMessage(`Your request was saved, but book availability couldn't refresh: ${booksResult.error.message}`);
      } else {
        setBooks(booksResult.data ?? []);
      }
    } catch (error: unknown) {
      setPageMessage(errorMessage(error));
    } finally {
      setBusyBookId(null);
    }
  }

  function openAuthDialog() {
    setAuthMode("signIn");
    setAuthMessage("");
    setIsAuthDialogOpen(true);
  }

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <a className="brand" href="#" aria-label="Charissa Library home">
          <span className="brand-mark" aria-hidden="true">C</span>
          <span className="brand-copy">
            <span className="brand-name">Charissa Library</span>
            <span className="brand-tagline">Community collection</span>
          </span>
        </a>

        <div className="sidebar-section">
          <p className="sidebar-label">LIBRARY</p>
          <button
            className={`sidebar-link${activeCategory === "All" ? " active" : ""}`}
            type="button"
            aria-label="Discover books"
            onClick={() => setActiveCategory("All")}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M4 5.5A1.5 1.5 0 0 1 5.5 4H20v15H5.5A1.5 1.5 0 0 1 4 17.5zM4 16h16M8 8h8m-8 3h6" />
            </svg>
            <span>Discover books</span>
            <span className="sidebar-count">{books.length}</span>
          </button>
        </div>

        <div className="sidebar-section genre-section">
          <p className="sidebar-label">QUICK BROWSE</p>
          {["Fiction", "Fantasy", "Romance", "Non-Fiction"].map((category) => (
            <button
              className={`sidebar-link${activeCategory === category ? " active" : ""}`}
              type="button"
              key={category}
              aria-label={`Browse ${category}`}
              onClick={() => setActiveCategory(category)}
            >
              <span className="genre-dot" aria-hidden="true" />
              <span>{category}</span>
            </button>
          ))}
        </div>

        <div className="sidebar-note">
          <span className="sidebar-note-mark" aria-hidden="true">✦</span>
          <p>Good books make<br />good company.</p>
          <span>Find yours today.</span>
        </div>

        <div className="sidebar-bottom">
          <span className="sidebar-avatar" aria-hidden="true">
            {session?.user.email?.slice(0, 1).toUpperCase() ?? "R"}
          </span>
          <span className="sidebar-account">
            <strong>{session?.user.email ?? "Reader account"}</strong>
            <span>{session ? "Library member" : "Browse as a guest"}</span>
          </span>
        </div>
      </aside>

      <div className="workspace">
        <header className="topbar">
          <div className="mobile-brand">
            <span className="brand-mark" aria-hidden="true">C</span>
            <span>Charissa Library</span>
          </div>
          <div className="breadcrumbs" aria-label="Breadcrumb">
            <span>Borrower portal</span>
            <svg viewBox="0 0 16 16" aria-hidden="true"><path d="m6 3 5 5-5 5" /></svg>
            <strong>Discover</strong>
          </div>
          <div className="topbar-tools">
            <span className="online-status"><span />Collection open</span>
            <span className="topbar-divider" />
            <button
              className="account-button"
              type="button"
              aria-label={session ? "Sign out" : "Sign in"}
              onClick={session ? () => void handleSignOut() : openAuthDialog}
              disabled={!supabase}
            >
              <span className="account-copy">
                <span>{session ? "SIGNED IN" : "YOUR ACCOUNT"}</span>
                <strong>{session?.user.email ?? "Sign in"}</strong>
              </span>
              <span className="account-avatar" aria-hidden="true">
                {session?.user.email?.slice(0, 1).toUpperCase() ?? "R"}
              </span>
            </button>
          </div>
        </header>

        <main className="main-content">
          <section className="welcome-panel" aria-labelledby="hero-title">
            <div className="welcome-copy-main">
              <p className="welcome-kicker"><span />A COMMUNITY LIBRARY</p>
              <h1 id="hero-title">A good book<br /><em>changes everything.</em></h1>
              <p className="welcome-description">
                Browse a thoughtfully chosen collection and find a story that stays with you.
              </p>
            </div>
            <div className="welcome-stats" aria-label="Collection summary">
              <div className="welcome-stat">
                <strong>{books.length.toString().padStart(2, "0")}</strong>
                <span>Books to explore</span>
              </div>
              <div className="welcome-stat-separator" />
              <div className="welcome-stat">
                <strong>{activeRequestCount.toString().padStart(2, "0")}</strong>
                <span>My requests</span>
              </div>
            </div>
            <div className="welcome-art" aria-hidden="true">
              <span className="art-sun" />
              <span className="art-book art-book-one" />
              <span className="art-book art-book-two" />
              <span className="art-book art-book-three" />
              <span className="art-shelf" />
            </div>
          </section>

          {!supabase && (
            <div className="status-banner" role="alert">
              Supabase isn&apos;t configured. Copy <code>.env.example</code> to <code>.env.local</code>,
              add your project URL and public anon key, and restart the app.
            </div>
          )}
          {pageMessage && (
            <div className="status-banner" role="alert">
              {pageMessage}
              <button type="button" onClick={() => setPageMessage("")} aria-label="Dismiss message">
                Dismiss
              </button>
            </div>
          )}

          <section className="collection" id="collection" aria-labelledby="collection-title">
            <div className="catalog-toolbar">
              <div>
                <p className="section-kicker">THE CATALOG</p>
                <h2 id="collection-title">Explore the collection</h2>
                <p className="catalog-description">A story for every mood, season, and curious mind.</p>
              </div>
              <label className="search-box">
                <SearchIcon />
                <input
                  id="searchInput"
                  type="search"
                  placeholder="Search title, author, genre"
                  autoComplete="off"
                  aria-label="Search books, authors, or genres"
                  value={searchTerm}
                  onChange={(event) => setSearchTerm(event.target.value)}
                />
                <kbd aria-hidden="true">⌘ K</kbd>
              </label>
            </div>

            <nav className="category-list" aria-label="Filter books by category">
              {categories.map((category) => (
                <button
                  className="category-chip"
                  type="button"
                  aria-pressed={category === activeCategory}
                  key={category}
                  onClick={() => setActiveCategory(category)}
                >
                  {category === "All" ? "All titles" : category}
                </button>
              ))}
            </nav>

            <div className="collection-heading">
              <div>
                <h3>{activeCategory === "All" ? "All titles" : activeCategory}</h3>
                <p aria-live="polite">
                  {visibleBooks.length} {visibleBooks.length === 1 ? "book" : "books"} to browse
                </p>
              </div>
              <span className="sort-label">SORTED ALPHABETICALLY</span>
            </div>

            <div className="book-grid">
              {isLoadingBooks ? (
                <div className="empty-state">
                  <span className="loading-indicator" aria-hidden="true" />
                  <h3>Loading the collection</h3>
                  <p>Finding your next great read.</p>
                </div>
              ) : visibleBooks.length === 0 ? (
                <div className="empty-state">
                  <span className="empty-icon" aria-hidden="true"><SearchIcon /></span>
                  <h3>{searchTerm || activeCategory !== "All" ? "No titles found" : "The shelves are ready"}</h3>
                  <p>
                    {searchTerm || activeCategory !== "All"
                      ? "Try another search or choose a different category."
                      : "Books will appear here once they are added to the catalog."}
                  </p>
                </div>
              ) : (
                visibleBooks.map((book) => {
                  const request = requestByBook.get(book.id);
                  const isPending = request?.status === "pending";
                  const isApproved = request?.status === "approved";
                  const isBusy = busyBookId === book.id;
                  const isUnavailable = book.available_copies === 0;
                  const coverId = coverIdsByTitle[book.title];
                  const hasCoverPhoto = loadedCoverIds.has(book.id);
                  const requestStatus = request ? {
                    pending: "Request pending",
                    approved: "Borrowed",
                    rejected: "Not approved",
                    returned: "Returned",
                    cancelled: "Cancelled",
                  }[request.status] : null;

                  return (
                    <article className="book-card" key={book.id}>
                        <div className={`book-cover ${book.cover_theme}${hasCoverPhoto ? " photo-loaded" : ""}`}>
                          {coverId && (
                            <img
                              className="book-cover-image"
                              src={`https://covers.openlibrary.org/b/id/${coverId}-L.jpg?default=false`}
                              alt={`Cover of ${book.title}`}
                              loading="lazy"
                              decoding="async"
                              onLoad={() => {
                                setLoadedCoverIds((current) => new Set(current).add(book.id));
                              }}
                              onError={(event) => {
                                event.currentTarget.hidden = true;
                              }}
                            />
                          )}
                          {!hasCoverPhoto && (
                            <>
                              <span className="cover-decoration" aria-hidden="true" />
                              <div className="cover-label">
                                <span>{book.cover_note}</span>
                                <strong>{book.cover_title}</strong>
                              </div>
                              <span className="cover-edition">CHARISSA LIBRARY</span>
                            </>
                          )}
                      </div>
                      <div className="book-info">
                        <div className="book-meta">
                          <span className="genre-label">{book.genre}</span>
                          <span className={isUnavailable ? "availability unavailable" : "availability"}>
                            {requestStatus ?? `${book.available_copies} available`}
                          </span>
                        </div>
                        <h3 className="book-title" title={book.title}>{book.title}</h3>
                        <p className="book-author">{book.author}</p>
                        <button
                          className={`borrow-button${isPending || isApproved ? " is-borrowed" : ""}`}
                          type="button"
                          aria-pressed={isPending}
                          disabled={
                            !supabase ||
                            isBusy ||
                            isLoadingRequests ||
                            isApproved ||
                            (isUnavailable && !isPending)
                          }
                          onClick={() => void handleBookAction(book)}
                        >
                          {isBusy
                            ? "Saving request…"
                            : isPending
                              ? "Cancel request"
                              : isApproved
                                ? "Currently borrowed"
                                : isUnavailable
                                  ? "Currently unavailable"
                                  : session
                                    ? "Request this book"
                                    : "Sign in to request"}
                        </button>
                      </div>
                    </article>
                  );
                })
              )}
            </div>
          </section>

          <footer className="site-footer">
            <span>CHARISSA LIBRARY</span>
            <p>A little more wonder, one page at a time.</p>
            <span className="cover-credit">Book cover images via Open Library</span>
            <span>Borrower collection · {new Date().getFullYear()}</span>
          </footer>
        </main>
      </div>

      {isAuthDialogOpen && (
        <div
          className="modal-backdrop"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setIsAuthDialogOpen(false);
          }}
        >
          <section className="auth-dialog" role="dialog" aria-modal="true" aria-labelledby="auth-title">
            <button
              className="dialog-close"
              type="button"
              aria-label="Close sign-in dialog"
              onClick={() => setIsAuthDialogOpen(false)}
            >
              ×
            </button>
            <span className="dialog-brand-mark" aria-hidden="true">C</span>
            <p className="section-kicker">YOUR LIBRARY ACCOUNT</p>
            <h2 id="auth-title">{authMode === "signIn" ? "Welcome back" : "Join the library"}</h2>
            <p className="auth-description">
              {authMode === "signIn"
                ? "Sign in to request books and keep track of your shelf."
                : "Create an account to start requesting books."}
            </p>
            <form className="auth-form" onSubmit={(event) => void handleAuthSubmit(event)}>
              <label htmlFor="auth-email">Email address</label>
              <input
                id="auth-email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(event) => setEmail(event.target.value)}
              />
              <label htmlFor="auth-password">Password</label>
              <input
                id="auth-password"
                type="password"
                autoComplete={authMode === "signIn" ? "current-password" : "new-password"}
                minLength={6}
                required
                value={password}
                onChange={(event) => setPassword(event.target.value)}
              />
              {authMessage && <p className="auth-message" role="alert">{authMessage}</p>}
              <button className="borrow-button auth-submit" type="submit" disabled={isSubmittingAuth}>
                {isSubmittingAuth ? "Please wait…" : authMode === "signIn" ? "Sign in" : "Create account"}
              </button>
            </form>
            <p className="auth-switch">
              {authMode === "signIn" ? "New to the library?" : "Already have an account?"}
              <button
                type="button"
                onClick={() => {
                  setAuthMode(authMode === "signIn" ? "signUp" : "signIn");
                  setAuthMessage("");
                }}
              >
                {authMode === "signIn" ? "Create an account" : "Sign in"}
              </button>
            </p>
          </section>
        </div>
      )}
    </div>
  );
}

export default App;
