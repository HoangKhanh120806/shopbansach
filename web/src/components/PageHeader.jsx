import { useNavigate } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';

export default function PageHeader({ title, backTo, right }) {
  const navigate = useNavigate();

  return (
    <div className="page-header">
      <div className="page-title-wrap">
        <button
          type="button"
          className="icon-btn"
          title="Quay lại"
          onClick={() => (backTo ? navigate(backTo) : navigate(-1))}
        >
          <ArrowLeft size={18} />
        </button>
        <h1 className="page-title">{title}</h1>
      </div>
      {right && <div>{right}</div>}
    </div>
  );
}
