export default function Pagination({ pagination, onPage }) {
  if (!pagination || pagination.total === 0) return null;
  const { page, totalPages, total, limit } = pagination;
  const from = (page - 1) * limit + 1;
  const to = Math.min(page * limit, total);

  return (
    <div className="inv-pagination">
      <span>Hiển thị {from}–{to} / {total}</span>
      <div>
        <button disabled={page <= 1} onClick={() => onPage(page - 1)}>Trước</button>
        <b>{page} / {totalPages}</b>
        <button disabled={page >= totalPages} onClick={() => onPage(page + 1)}>Sau</button>
      </div>
    </div>
  );
}
