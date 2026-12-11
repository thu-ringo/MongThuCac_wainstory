'use client';
export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <div className="empty-state page-narrow">
      <h1>Trang sách tạm khép lại</h1>
      <p>Đã có lỗi khi tải nội dung. Bạn có thể thử lại.</p>
      <button className="button" onClick={reset}>
        Thử lại
      </button>
    </div>
  );
}
