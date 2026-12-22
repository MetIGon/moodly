import { useState, type ReactNode } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ApiError } from '../lib/api';
import { Button, Card, PageHeader, Segmented } from '../components/ui';
import {
  CardSkeleton,
  EmptyState,
  ErrorState,
  InlineError,
  ListSkeleton,
  SuccessCheck,
} from '../components/States';
import { IconAlert, IconBook, IconChevronLeft, IconRefresh, IconSparkle } from '../components/icons';
import { useToast } from '../context/ToastContext';

type ErrorKind = 'network' | 'server';

function DemoSection({
  step,
  title,
  text,
  children,
}: {
  step: number;
  title: string;
  text: string;
  children: ReactNode;
}) {
  return (
    <Card as="section">
      <div className="mb-4 flex items-start gap-3">
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand-soft font-display text-caption font-bold text-ink">
          {step}
        </span>
        <div className="min-w-0">
          <h2 className="font-display text-h3 font-semibold text-brand">{title}</h2>
          <p className="mt-0.5 text-caption leading-snug text-soft">{text}</p>
        </div>
      </div>
      {children}
    </Card>
  );
}

export default function StatesGallery() {
  const { toast } = useToast();
  const navigate = useNavigate();
  const [replayKey, setReplayKey] = useState(0);
  const [errorKind, setErrorKind] = useState<ErrorKind>('network');
  const [skeletonKey, setSkeletonKey] = useState(0);
  const [savingError, setSavingError] = useState(true);

  const demoError =
    errorKind === 'network'
      ? new ApiError('Похоже, пропала связь. Проверь интернет и попробуй ещё раз.', 0, 'network')
      : new ApiError('Не получилось загрузить записи. Попробуй ещё раз чуть позже.', 500, 'http');

  return (
    <div className="space-y-5">
      <Link
        to="/settings"
        className="inline-flex items-center gap-1.5 rounded-full px-1 py-1 text-body-m font-semibold text-soft transition hover:text-ink"
      >
        <IconChevronLeft size={18} /> Назад в настройки
      </Link>

      <PageHeader
        title="Состояния интерфейса"
        subtitle="Пять состояний из ТЗ вживую: пустота, загрузка, ошибка сети, успех и ошибка сохранения. Всё можно потрогать."
      />

      <DemoSection
        step={1}
        title="Пустое состояние"
        text="Тёплое приглашение вместо сухого «нет данных» и мягкая ссылка на линию поддержки."
      >
        <EmptyState
          icon={<IconBook size={26} />}
          title="Здесь пока пусто — и это нормально"
          text="Первая запись появится, когда захочешь отметиться. Пара секунд — и уже есть с чего начать."
          action={
            <>
              <Button variant="accent" onClick={() => navigate('/checkin')}>
                <IconSparkle size={17} /> Отметить настроение
              </Button>
              <Button variant="outline" onClick={() => navigate('/diary/new')}>
                Записать мысль
              </Button>
            </>
          }
        />
      </DemoSection>

      <DemoSection
        step={2}
        title="Загрузка (скелетоны)"
        text="Мягкие пульсирующие заглушки повторяют форму будущих карточек — экран не «прыгает»."
      >
        <div key={skeletonKey} className="space-y-3">
          <ListSkeleton count={2} />
          <CardSkeleton lines={3} />
        </div>
        <Button
          variant="outline"
          size="sm"
          className="mt-4"
          onClick={() => {
            setSkeletonKey((value) => value + 1);
            toast('Скелетоны перезапущены', 'info');
          }}
        >
          <IconRefresh size={15} /> Показать ещё раз
        </Button>
      </DemoSection>

      <DemoSection
        step={3}
        title="Ошибка сети"
        text="Понятный текст без технических кодов и кнопка «Попробовать снова». Данные пользователя никуда не пропадают."
      >
        <Segmented<ErrorKind>
          ariaLabel="Тип ошибки"
          value={errorKind}
          onChange={setErrorKind}
          className="mb-3 max-w-xs"
          options={[
            { value: 'network', label: 'Нет сети' },
            { value: 'server', label: 'Сбой сервера' },
          ]}
        />
        <ErrorState key={errorKind} error={demoError} onRetry={() => toast('Связь восстановлена — данные на месте')} />
      </DemoSection>

      <DemoSection
        step={4}
        title="Успешное сохранение"
        text="Тёплая анимация: галочка с мягким «пружинным» появлением и разлетающимися искрами в цветах бренда."
      >
        <div className="rounded-card bg-surface2/50 px-4 pb-8 pt-12">
          <SuccessCheck size={112} replayKey={replayKey} />
          <p className="mt-6 text-center font-display text-h3 font-semibold text-ink">Записано — спасибо, что уделил(а) себе минутку</p>
          <p className="mx-auto mt-1 max-w-xs text-center text-body-m leading-snug text-soft">
            Пусть этот день запомнится чем-то тёплым.
          </p>
        </div>
        <div className="mt-4 flex justify-center">
          <Button variant="accent" onClick={() => setReplayKey((value) => value + 1)}>
            <IconSparkle size={17} /> Показать анимацию ещё раз
          </Button>
        </div>
      </DemoSection>

      <DemoSection
        step={5}
        title="Ошибка сохранения"
        text="Мягкий баннер прямо над формой: что случилось, что делать и кнопка повтора. Введённый текст остаётся на месте."
      >
        {savingError ? (
          <InlineError
            text="Запись осталась в форме — проверь связь и попробуй ещё раз. Ничего не потерялось."
            onRetry={() => {
              setSavingError(false);
              toast('Получилось! Запись сохранена');
            }}
          />
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-good/30 bg-good/10 px-4 py-3">
            <p className="text-body-m font-semibold text-ink">Сохранено — спасибо, что нашёл(ла) минутку для себя.</p>
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setSavingError(true);
                toast('Покажем ошибку сохранения ещё раз', 'info');
              }}
            >
              <IconAlert size={15} /> Показать ошибку снова
            </Button>
          </div>
        )}
      </DemoSection>

      <p className="px-1 text-center text-caption leading-snug text-soft">
        Эти же компоненты используются на всех экранах Moodly: в дневнике, аналитике, чек-ине и настройках.
      </p>
    </div>
  );
}
