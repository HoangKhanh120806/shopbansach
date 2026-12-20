import { useEffect, useState } from 'react';
import BookCard from '../../components/BookCard';
import PageHeader from '../../components/PageHeader';
import { LoadingScreen } from '../../components/RouteGuards';
import { bookService } from '../../services/bookService';

export default function FeaturedBooksPage() {
  const [books, setBooks] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    bookService
      .getFeaturedBooks()
      .then(setBooks)
      .finally(() => setLoading(false));
  }, []);

  return (
    <div>
      <PageHeader title="Sách nổi bật" backTo="/" />
      {loading ? (
        <LoadingScreen />
      ) : books.length === 0 ? (
        <div className="empty-box">Chưa có sách nổi bật nào.</div>
      ) : (
        <div className="book-grid">
          {books.map((book) => (
            <BookCard key={book.id} book={book} />
          ))}
        </div>
      )}
    </div>
  );
}
