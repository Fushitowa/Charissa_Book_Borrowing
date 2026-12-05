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
              <span className="welcome-label">{session ? "Signed in as" : "Welcome to"}</span>
              <span className="welcome-title">{session?.user.email ?? "your next chapter"}</span>
            </span>
            <button
              className="profile-mark"
              type="button"
              aria-label={session ? "Sign out" : "Sign in"}
              onClick={session ? () => void handleSignOut() : openAuthDialog}
              disabled={!supabase}
            >
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <circle cx="12" cy="7.5" r="2.4" />
                <path d="M7.5 19v-1.6a4.5 4.5 0 0 1 9 0V19zM12 10v4m-2-2h4" />
              </svg>
            </button>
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
              <strong>{activeRequestCount}</strong>
              <span>My requests</span>
            </div>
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
            {isLoadingBooks ? (
              <div className="empty-state">
                <h3>Finding your next story…</h3>
                <p>Loading the collection from Charissa Library.</p>
              </div>
            ) : visibleBooks.length === 0 ? (
              <div className="empty-state">
                <span className="empty-icon" aria-hidden="true"><SearchIcon /></span>
                <h3>{searchTerm || activeCategory !== "All" ? "No stories found just yet" : "The shelves are waiting"}</h3>
                <p>
                  {searchTerm || activeCategory !== "All"
                    ? "Try a different title, author, or category."
                    : "Books will appear here once they are added to the Supabase catalog."}
                </p>
              </div>
            ) : (
              visibleBooks.map((book) => {
                const request = requestByBook.get(book.id);
                const isPending = request?.status === "pending";
                const isApproved = request?.status === "approved";
                const isBusy = busyBookId === book.id;
                const isUnavailable = book.available_copies === 0;
                const requestStatus = request ? {
                  pending: "Request pending",
                  approved: "Borrowed",
                  rejected: "Not approved",
                  returned: "Returned",
                  cancelled: "Cancelled",
                }[request.status] : null;

                return (
                  <article className="book-card" key={book.id}>
                    <div className={`book-cover ${book.cover_theme}`} role="img" aria-label={`Illustrated cover for ${book.cover_title}`}>
                      <span className="cover-decoration" aria-hidden="true" />
                      <div className="cover-label">
                        <span>{book.cover_note}</span>
                        <strong>{book.cover_title}</strong>
                      </div>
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
                          ? "Saving…"
                          : isPending
                            ? "Cancel request"
                            : isApproved
                              ? "Currently borrowed"
                              : isUnavailable
                                ? "Unavailable"
                                : session
                                  ? "Request a copy"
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
          <span className="footer-mark" aria-hidden="true">B</span>
          <p>A little more wonder, one page at a time.</p>
          <span className="footer-note">Charissa Library · Neighborhood library</span>
        </footer>
      </main>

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
            <p className="section-kicker">Your library account</p>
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
    </>
  );
}

export default App;
