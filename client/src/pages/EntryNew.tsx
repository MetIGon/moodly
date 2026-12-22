import { useNavigate, useSearchParams } from 'react-router-dom';
import { api } from '../lib/api';
import { todayISO } from '../lib/dates';
import { EntryForm } from '../components/EntryForm';
import { PageHeader } from '../components/ui';
import { IconChevronLeft } from '../components/icons';
import { useToast } from '../context/ToastContext';
import type { Entry } from '../types';

export default function EntryNew() {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [params] = useSearchParams();
  const today = todayISO();
  const dateParam = params.get('date') || '';
  const initialDate = /^\d{4}-\d{2}-\d{2}$/.test(dateParam) && dateParam <= today ? dateParam : today;

  return (
    <div>
      <button
        type="button"
        onClick={() => navigate(-1)}
        className="mb-3 inline-flex items-center gap-1 rounded-full py-1 pl-1 pr-3 text-body-m font-semibold text-soft transition hover:bg-surface2 hover:text-ink"
      >
        <IconChevronLeft size={18} /> Назад
      </button>
      <PageHeader
        title="Новая запись"
        subtitle="Мысль, событие или просто пара слов о дне. Это твой дневник — пиши как удобно."
      />
      <EntryForm
        initial={{ date: initialDate }}
        submitLabel="Сохранить запись"
        onCancel={() => navigate(-1)}
        onSubmit={async (payload) => {
          const result = await api.post<{ entry: Entry }>('/entries', { ...payload, kind: 'note' });
          toast('Запись сохранена в дневник', 'success');
          navigate(`/diary/${result.entry.id}`, { replace: true });
        }}
      />
    </div>
  );
}
